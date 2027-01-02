import type { XZ } from './model'
import type { Friend } from './plush'

const { abs, sin, cos, atan2, hypot, exp, min, max } = Math
// Keep the thrust curve independent of the selected cruising speed.
const baseWalkSpeed = 2.66
const walkingSpeed = 4.2
const runSpeed = 6.12
const ramp = (n: number) => {
  const t = min(1, max(0, n))
  return t * t * (3 - 2 * t)
}
const difference = (a: number, b: number) => atan2(sin(a - b), cos(a - b))

function pressure(input: number, incoming: number, previous: number, ramp: number) {
  const effort = min(abs(input), max(abs(incoming), abs(previous)) + abs(input) * ramp)
  return Math.sign(input) * effort
}

// The stick has a centre dead zone, a walking range and a running rim.
// Keyboard and touch use the same metres per second, also on diagonals.
export function avatarInput(
  u: number,
  v: number,
  stick: XZ,
  yaw: number,
  boost: boolean,
  walkSpeed = baseWalkSpeed,
): XZ {
  const r = hypot(...stick)
  const travel = walkSpeed * ramp((r - 0.13) / 0.53) + (runSpeed - walkSpeed) * ramp((r - 0.68) / 0.31)
  const force = r ? travel / r : 0
  const keys = (boost ? runSpeed : walkSpeed) / max(1, hypot(u, v))
  const x = u * keys + stick[0] * force
  const z = v * keys - stick[1] * force
  const scale = min(1, runSpeed / max(0.01, hypot(x, z)))
  return [(cos(yaw) * x + sin(yaw) * z) * scale, (sin(yaw) * x - cos(yaw) * z) * scale]
}

type Free = (x: number, z: number) => boolean

// The camera and the belly follow collision-limited velocity. Keep the
// effort against a wall separate so it cannot launch the player on release.
export class Stride {
  x = 0
  z = 0
  pushX = 0
  pushZ = 0
  facing = 0
  turnRate = 0
  braking = 0
  private weight = 1
  private pivotLoad = 0
  private target = 0
  private readonly displacement: XZ = [0, 0]

  get walkSpeed() {
    return walkingSpeed
  }
  get anticipation() {
    return difference(this.target, this.facing)
  }
  reset(facing: number, kind: Friend) {
    this.facing = this.target = facing
    this.weight = { nemo: 1.08, capy: 1.14, bunny: 0.88, otter: 0.96, panda: 1.03 }[kind]
    this.stop()
  }
  stop() {
    this.x = this.z = this.turnRate = this.braking = this.pivotLoad = 0
    this.pushX = this.pushZ = 0
    this.target = this.facing
  }
  steer(angle: number, dt: number, air = false) {
    this.target = angle
    const arc = difference(angle, this.facing)
    // On an exact reversal, round-off must not choose a different side
    // of the carried load at different display rates.
    const delta = Math.PI - abs(arc) < 1e-9
      ? (abs(this.turnRate) > 1e-4 ? Math.sign(this.turnRate) : 1) * Math.PI : arc
    // The belly turns before the shoulder line catches up. Carry angular
    // momentum into a change of direction and widen the arc at speed.
    const grounded = !air
    const turn = grounded ? 9.2 - ramp(hypot(this.x, this.z) / runSpeed) : 13.2
    const limit = (air ? 6.8 : turn) / this.weight
    const wanted = Math.sign(delta) * min(limit, abs(delta) * (grounded ? 14 : 19))
    this.turnRate += (wanted - this.turnRate) * (1 - exp(-dt * (grounded ? 10 : 32)))
    const step = this.turnRate * dt
    if (abs(step) >= abs(delta) && step * delta >= 0) {
      this.facing += delta
      this.turnRate = 0
    } else this.facing += step
    return delta
  }
  move(
    pos: XZ,
    velocity: XZ,
    dt: number,
    free: Free,
    air = false,
    roll?: XZ,
    bellyVelocity?: { x: number; z: number },
    forward = 0,
    slide?: (pos: XZ, delta: XZ) => void,
  ) {
    if (dt <= 0) return
    const [tx, tz] = velocity
    const demand = hypot(tx, tz)
    const grounded = !air
    const bellySpeed = grounded && bellyVelocity ? hypot(bellyVelocity.x, bellyVelocity.z) : Infinity
    const count = Math.ceil(dt * 120)
    const h = dt / count
    let braking = 0
    for (let i = 0; i < count; i++) {
      // Face the requested direction even during the plant before a reversal.
      // A release in mid-pivot should settle, not finish the turn on rails.
      if (!roll) {
        if (demand > 0.01) this.steer(atan2(tx, tz), h, air)
        else {
          this.turnRate *= exp(-31 * h)
          this.facing += this.turnRate * h
          this.target = this.facing
        }
      }
      const speed = hypot(this.x, this.z)
      const dot = demand > 0.01 && speed > 0.01 ? (this.x * tx + this.z * tz) / (speed * demand) : 1
      const oppose = ramp((0.65 - dot) / 1.5)
      const decel = speed > demand + 0.02 || dot < 0.4
      const grip = air ? 0.16 : 1
      const acceleration = (grip * (decel ? 32 + 9 * oppose : 24)) / this.weight
      // At first the feet have to plant. Once the body is turning, the
      // belly can travel across the shoulder line before the turn ends.
      const carry = min(speed, bellySpeed)
      const pivot = grounded ? ramp((abs(this.turnRate) - 4) / 3) : 0
      const facing = cos(this.target - this.facing)
      const align = air ? 1 : pivot + (1 - pivot) * ramp((facing + 0.84) / 1.64)

      // Store the incoming stride briefly through the zero-speed crossing.
      // A turn from rest or a blocked step cannot charge a push-off.
      if (grounded && !roll && demand > 0.01) {
        this.pivotLoad = max(oppose * ramp(carry / baseWalkSpeed), this.pivotLoad * exp(-3 * h))
      } else this.pivotLoad = 0
      const dx = tx * align - this.x,
        dz = tz * align - this.z
      let step = min(1, (h * acceleration) / max(0.000001, hypot(dx, dz)))
      // Project the requested change onto the direction of travel. A turn
      // or a blocked axis at a wall shouldn't restart the speed ramp.
      const gain = demand * align * dot - speed
      if (grounded && !decel && gain > 0) {
        const thrust = 7.5 + 9 * ramp(carry / baseWalkSpeed)
        const rebound = pivot * ramp(3 * this.pivotLoad)
        const push = thrust + (24 - thrust) * rebound
        const limit = min(push, (11 + 7 * rebound) * Math.sqrt(gain))
        step = min(step, (h * limit) / (this.weight * gain))
      }
      const oldX = this.x,
        oldZ = this.z
      if (roll) {
        this.x = this.z = this.turnRate = 0
      } else {
        this.x += dx * step
        this.z += dz * step
        if (decel) braking = max(braking, grip * ramp(speed / 4.9))
      }
      const sx = roll ? roll[0] / count : (oldX + this.x) * h * 0.5 + forward * sin(this.facing) / count
      const sz = roll ? roll[1] / count : (oldZ + this.z) * h * 0.5 + forward * cos(this.facing) / count
      let intoX = 0, intoZ = 0
      const delta = this.displacement
      delta[0] = sx
      delta[1] = sz
      if (slide && (sx || sz)) {
        slide(pos, delta)
        // Only the rejected displacement should feed the pushing pose.
        // On an angled facade both world axes can still be moving.
        const bx = sx - delta[0], bz = sz - delta[1]
        const blocked = hypot(bx, bz)
        if (blocked > 1e-10) {
          const nx = bx / blocked, nz = bz / blocked
          const speedIn = max(0, this.x * nx + this.z * nz)
          const force = max(0, tx * nx + tz * nz) * align
          braking = max(braking, ramp(speedIn / 4))
          intoX = nx * force
          intoZ = nz * force
          this.x -= nx * speedIn
          this.z -= nz * speedIn
        }
      }
      if (slide && free(pos[0] + delta[0], pos[1] + delta[1])) {
        pos[0] += delta[0]
        pos[1] += delta[1]
      } else {
        // Terrain boundaries and a grip can also limit the move.
        if (delta[0] && free(pos[0] + delta[0], pos[1])) pos[0] += delta[0]
        else if (delta[0]) {
          braking = max(braking, ramp(abs(this.x) / 4))
          if (tx * delta[0] > 0) intoX = tx * align
          this.x = 0
        }
        if (delta[1] && free(pos[0], pos[1] + delta[1])) pos[1] += delta[1]
        else if (delta[1]) {
          braking = max(braking, ramp(abs(this.z) / 4))
          if (tz * delta[1] > 0) intoZ = tz * align
          this.z = 0
        }
      }
      // A glancing hit removes only the blocked component. Ramp into
      // pressure from rest, but keep an incoming stride through contact.
      if (!air && !roll && (intoX || intoZ)) {
        const k = 1 - exp(-h * 21)
        this.pushX = pressure(intoX, oldX, this.pushX, k)
        this.pushZ = pressure(intoZ, oldZ, this.pushZ, k)
      } else this.pushX = this.pushZ = 0
    }
    this.braking = max(braking, this.braking * exp(-dt * 14))
  }
}
