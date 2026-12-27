import { MathUtils } from 'three'
import type { Friend } from './plush'

const { clamp, lerp, smoothstep } = MathUtils
const { PI, abs, sin, cos, hypot, min, max } = Math

// Cycles per second, one contact on each side per cycle. Short legs
// spend less time on the ground at speed instead of stretching farther.
const controlledCadence = {
  nemo: [1.72, 2.15],
  capy: [1.61, 2.04],
  panda: [1.69, 2.14],
  otter: [1.78, 2.24],
  bunny: [1.84, 2.29],
} as const
const cadence = {
  nemo: [2.26, 2.58],
  capy: [1.52, 2.04],
  panda: [1.59, 2.16],
  otter: [1.71, 2.32],
  bunny: [1.75, 2.24],
} as const

// Longitudinal offset of the neutral ankle from the model origin.
export const ankleZ = 0.008
type Load = { x: number; z: number }

// Only catch momentum beyond the normal weight transfer of a short stride.
function correction(offset: number, margin: number, limit: number) {
  return Math.sign(offset) * min(limit, 0.55 * max(0, abs(offset) - margin))
}

class Paw {
  readonly compact: boolean
  side: number
  home: number
  x: number
  z = 0
  y = 0
  yaw = 0
  pitch = 0
  private aimX = 0
  private aimZ = 0
  private aimYaw = 0
  private peak = 0
  private tangentX = 0
  private tangentZ = 0
  private release = 0
  private land = 0
  private fromX = 0
  private fromZ = 0
  private fromY = 0
  private fromYaw = 0
  private fromPitch = 0
  constructor(side: number, compact: boolean) {
    this.compact = compact
    this.side = side
    this.x = this.home = side * (compact ? 0.204 : 0.232)
  }
  get swinging() {
    return this.land > this.release
  }
  get offset() {
    return hypot(this.x - this.home, this.z) + 0.14 * abs(this.yaw)
  }
  reset() {
    this.x = this.home
    this.z = this.yaw = 0
    this.stand()
  }
  stand() {
    this.y = this.pitch = this.land = this.release = 0
  }
  lift(start: number, end: number) {
    this.peak = this.tangentX = this.tangentZ = 0
    this.release = start
    this.land = end
    this.fromX = this.x
    this.fromZ = this.z
    this.fromY = this.y
    this.fromYaw = this.yaw
    this.fromPitch = this.pitch
  }
  // Transform the last grounded paw into the new local frame. This
  // preserves its world position through changes of stride and heading.
  plant(dx: number, dz: number, angle: number) {
    const x = this.x,
      z = this.z + ankleZ
    this.x = cos(angle) * x - sin(angle) * z - dx
    this.z = sin(angle) * x + cos(angle) * z - dz - ankleZ
    this.yaw = clamp(this.yaw - angle, -0.64, 0.64)
  }
  swing(clock: number, reach: number, height: number, lead: number, turn: number) {
    const u = clamp((clock - this.release) / (this.land - this.release), 0, 1)
    const t = smoothstep(u, 0, 1)
    const up = sin(PI * u)
    // Trail the foot along the direction of travel (also on sidesteps)
    // and bring it round the outside of the belly before landing.
    const kick = ((1 - t) * up * up * this.tangentZ) / (this.compact ? 3.4 : 1.84)
    // Preserve velocity at contact but shorten the arc of a stubby leg.
    const tangent = u * (1 - u) * (1 - 2 * u) * (this.compact ? (1 - up) ** 2 : 1)
    this.z = lerp(this.fromZ, reach, t) - this.tangentZ * tangent - height * kick
    this.x = lerp(this.fromX, this.home + lead, t) - this.tangentX * tangent +
      this.side * height * (this.compact ? 0.34 * up : 0.52) * up
    const lift = this.compact ? (.71 + .29 * up) * (1 + .38 * cos(PI * u)) : 1 + .47 * cos(PI * u)
    this.y = this.fromY * (1 - t) + height * up * lift
    // The toe is longer than the heel. Limit roll by the available
    // clearance on the first and last few millimetres of each step.
    const roll = this.fromPitch * (1 - t) + up * min(1, height * 4.35) *
      (this.compact ? 1.04 * cos(PI * u) + 0.27 : 1.44 * cos(PI * u) + 0.57)
    this.pitch = clamp(roll, -5.6 * this.y, 4.12 * this.y)
    this.yaw = lerp(this.fromYaw, turn, t) + this.side * 0.09 * up
    if (u < 1) return false
    this.stand()
    return true
  }
  stride(
    clock: number,
    stance: number,
    length: number,
    run: number,
    dx: number,
    dz: number,
    angle: number,
    turn: number,
    pivot: number,
    response: number,
    load?: Load,
  ) {
    const local = clock + (this.side < 0 ? 0.5 : 0)
    const cycle = local - Math.floor(local)
    if (!this.swinging) {
      this.plant(dx, dz, angle)
      if (cycle >= stance || this.z < (this.compact ? -0.339 : -0.45) ||
          abs(this.x - this.home) > 0.195 || abs(this.yaw) > 0.59) {
        // A pivot can force an early toe-off. Never send a paw around
        // another full cycle just because it crossed a phase boundary.
        this.lift(local, Math.floor(local) + 1)
        return 'push'
      }
      return
    }
    const u = (local - this.release) / (this.land - this.release)
    // Predict the next strike early in swing. Commit before the pad
    // touches down, even if the player releases Shift on the last frame.
    const k = this.peak === 0 ? 1 : (1 - smoothstep(u, 0.35, 0.85)) * response
    // Let the round belly pass above the paw before pushing off.
    // The rear part of a short step can be longer than the forward reach.
    const reach = (this.compact ? 0.447 : 0.5) * min(length * stance, 0.753 - 0.113 * run)
    const clearance = this.compact ? 0.088 + 0.082 * run : 0.123 + 0.12 * run
    const height = clearance * max(0.58 * abs(pivot), min(1, 0.28 + length * 0.48))
    const lateral = load ? correction(load.x, 0.115, 0.078) : 0
    const ahead = load ? correction(load.z, 0.125, 0.072) : 0
    const z = reach * cos(turn) - this.side * 0.087 * pivot + ahead
    const x = clamp(reach * sin(turn), -0.112, 0.112) + lateral
    this.aimZ = lerp(this.aimZ, this.compact ? clamp(z, -0.294, 0.271) : z, k)
    this.aimX = lerp(this.aimX, clamp(x, -0.14, 0.14), k)
    this.aimYaw = lerp(this.aimYaw, pivot * 0.27, k)
    this.peak = lerp(this.peak, height, k)
    const travel = length * (this.land - this.release)
    this.tangentZ = lerp(this.tangentZ, min(1.48, travel) * cos(turn), k)
    this.tangentX = lerp(this.tangentX, min(0.49, travel) * sin(turn), k)
    const over = max(0, local - this.land)
    const landed = this.swing(local, this.aimZ, this.peak, this.aimX, this.aimYaw)
    if (landed) this.plant(over * length * sin(turn), over * length * cos(turn), 0)
    if (landed) return 'land'
  }
}

// Phase moves only with actual movement or a pivot. After a stop, finish
// the raised foot and, if necessary, make a short second settling step.
export class Footwork {
  readonly feet: readonly [Paw, Paw]
  private clock = 0
  private moving = false
  private rest = 0
  private catchSide = 0
  private catchX = 0
  private catchZ = 0
  private readonly walkRate: number
  private readonly runRate: number
  private readonly accelerateAt: number
  contact = 0
  push = 0
  constructor(kind: Friend, controlled = false) {
    // The same short step keeps the limbs under the moving belly. Leave
    // enough time for a full arm swing at each animal's own cadence.
    const compact = controlled || kind === 'nemo'
    this.feet = [new Paw(-1, compact), new Paw(1, compact)]
    const [walk, run] = (controlled ? controlledCadence : cadence)[kind]
    this.walkRate = walk
    this.runRate = run
    this.accelerateAt = controlled ? 3.6 : 2.53
  }
  get phase() {
    return 2 * PI * (this.clock % 1)
  }
  get active() {
    return this.moving || this.feet[0].swinging || this.feet[1].swinging
  }
  reset() {
    this.catchSide = 0
    this.clock = this.contact = this.push = this.rest = 0
    this.moving = false
    for (const f of this.feet) f.reset()
  }
  // At the apex the flight pose has full weight. From there, blend into
  // a known support pose, with the leading foot about to plant. Resume
  // the clock on touchdown, even if airborne steering changed the speed.
  prepareLanding(lead: number, speed: number, turn: number, run: number) {
    this.clock = lead > 0 ? 0 : 0.5
    this.contact = this.push = this.rest = 0
    this.moving = speed > 0.018
    const stride = smoothstep(speed, 0.06, 2.62)
    for (const f of this.feet) {
      f.stand()
      const front = f.side === lead
      const reach = (front ? 0.309 : -0.354) * stride * (f.compact ? 0.81 : 1)
      f.z = reach * cos(turn)
      f.x = f.home + clamp(reach * sin(turn), -0.106, 0.106)
      f.yaw = 0
      if (!front && this.moving) {
        f.y = (0.086 + 0.094 * run) * stride
        f.pitch = 3.8 * f.y
        f.lift(0.5, 1)
      }
    }
  }
  advance(travel: number, dt: number, turn: number, angle: number, run: number, load?: Load) {
    this.contact = this.push = 0
    const speed = travel / dt
    const pivot = clamp(angle / dt / 9, -1, 1)
    const effort = max(speed, abs(pivot) * 2.2)
    const [a, b] = this.feet
    if (effort < 0.018) {
      if (this.moving) {
        this.moving = false
        this.rest = 0
        this.catchX = load ? correction(load.x, 0.105, 0.089) : 0
        this.catchZ = load ? correction(load.z, 0.101, 0.158) : 0
        const preferLeft = this.catchX ? this.catchX < 0 : a.offset > b.offset
        const first = a.y > b.y || (a.y === b.y && preferLeft) ? a : b
        this.catchSide = this.catchX || this.catchZ ? first.side : 0
        const duration = load ? 0.126 + 0.052 * min(1, first.offset * 3) : 0.116
        for (const f of this.feet) {
          if (f.offset < 0.006 && !f.swinging && f.side !== this.catchSide) continue
          const wait = f === first || f.y > 0.001 ? 0 : duration
          f.lift(wait, wait + 0.126 + 0.052 * min(1, f.offset * 3))
        }
      }
      this.rest += dt
      for (const f of this.feet) {
        if (!f.swinging) continue
        const catchStep = f.side === this.catchSide
        f.swing(this.rest, catchStep ? this.catchZ : 0, 0.058, catchStep ? this.catchX : 0, 0)
      }
      if (this.catchSide && !a.swinging && !b.swinging) {
        // Keep the catch foot planted until the other one can take over.
        const foot = this.catchSide === a.side ? a : b
        foot.lift(this.rest, this.rest + 0.145)
        this.catchSide = 0
      }
      return
    }
    if (!this.moving) {
      // Start with one foot already beneath the centre of mass. The
      // other foot takes a half step away from the relaxed stance.
      this.moving = true
      const first = a.y > b.y || (a.y === b.y && a.z <= b.z) ? a : b
      this.clock = first === a ? 0.265 : 0.765
      for (const f of this.feet) {
        const local = this.clock + (f.side < 0 ? 0.5 : 0)
        // A queued settling step may still be waiting on the ground
        // when movement resumes. Keep that paw planted as support.
        if (f === first || f.y > 0.001) f.lift(local, Math.floor(local) + 1)
        else f.stand()
      }
    }
    const walk = lerp(0.86, this.walkRate, min(1, effort / 2.66))
    const faster = smoothstep(effort, this.accelerateAt, 5.9)
    const rate = max(lerp(walk, this.runRate, faster), abs(pivot) * 2.45)
    const length = speed / rate
    const span = a.compact ? 0.598 - 0.047 * run : 0.79 - 0.106 * run
    const stance = min(lerp(0.527, 0.25, run), span / max(length, 0.01))
    const n = Math.ceil(dt * 120)
    const response = 1 - Math.exp((-33 * dt) / n)
    // Rotate each subdivision's displacement into its instantaneous
    // frame. The sum reproduces the original collision-limited movement.
    for (let i = 1; i <= n; i++) {
      this.clock += (rate * dt) / n
      const dir = turn + angle * (1 - i / n)
      for (const f of this.feet) {
        const step = f.stride(
          this.clock,
          stance,
          length,
          run,
          (travel * sin(dir)) / n,
          (travel * cos(dir)) / n,
          angle / n,
          turn,
          pivot,
          response,
          load,
        )
        if (step === 'land') this.contact = f.side
        if (step === 'push') this.push = f.side
      }
    }
  }
}
