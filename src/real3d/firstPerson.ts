import type { XZ } from '../binhai3d/model'
import { Strafe, type Handling, type Motion } from './strafe'
import { SourceMotion } from './sourceMotion'
import { ViewBob } from './viewBob'

export type KitMode = 'cod' | 'cs2'
export type Weapon = 'HK416' | 'MP9'
export type FootAction = 'jump' | 'slide' | 'run' | 'burst' | 'aim' | 'inspect' | 'swap' | Weapon | Handling
export type Pace = 'still' | 'walk' | 'run' | 'sprint' | 'crouch' | 'slide' | 'jump'
type Input = {
  side: number
  forward: number
  yaw: number
  run: boolean
  crouching?: boolean
  manualHop?: boolean
  touches?: (reach: number) => boolean
  guided: boolean
  reduced: boolean
}
const { abs, sin, cos, max, min, hypot, exp } = Math
const movementClips = new Set<Motion>(['walk', 'run', 'crouch', 'jump', 'land'])
const clamp = (v: number, limit = 1) => max(-limit, min(v, limit))
const damp = (v: number, target: number, k: number, dt: number) => {
  const d = (v - target) * exp(-k * dt)
  return abs(d) < 0.0005 ? target : target + d
}

// All modes use the navigation grid for walls and campus boundaries.
export class FirstPerson {
  kit: KitMode | false = false
  preview?: { left: number; top: number; side: boolean } = undefined
  match = new Strafe()
  motion = new SourceMotion()
  viewBob = new ViewBob()
  get tactical() {
    return !!this.kit
  }
  get selected() {
    return this.kit === 'cs2' ? this.match.item : this.weapon
  }
  weapon: Weapon = 'HK416'
  pace: Pace = 'still'
  aim = 0
  inspect = 0
  swap = 0
  run = 0
  burst = 0
  slide = 0
  crouch = 0
  stride = 0
  phase = 0
  height = 0
  roll = 0
  landing = 0
  chained = false
  swayX = 0
  swayY = 0
  drift = 0
  speed = 0
  lift = 0
  private floor: number | undefined = undefined
  private velocity = { x: 0, z: 0 }
  private vy = 0
  private jumpQueued = false
  private slideQueued = false
  private duck = false
  private slideTime = 0
  private slideDelay = 0
  private burstTime = 0
  private cooldown = 0
  private lastRun = -Infinity
  private wantAim = false
  private next: Weapon | undefined = undefined
  private switching = 0
  private checking = 0
  private gazeX = 0
  private gazeY = 0
  private moving = false

  reset(kit: boolean | KitMode = this.kit) {
    const { weapon, match } = this
    Object.assign(this, new FirstPerson())
    this.weapon = weapon
    this.kit = kit === true ? 'cod' : kit
    this.match.item = match.item
    this.match.last = match.last
    this.match.tracks = match.tracks
    this.match.variants = match.variants
    this.match.sequence = match.sequence
    this.match.magazines = match.magazines
    this.match.equipped = match.equipped
    this.match.reserves = match.reserves
    this.match.recharge = match.recharge
    this.match.unsilenced = match.unsilenced
    this.match.bursts = match.bursts
  }

  look(dx: number, dy: number) {
    if (this.kit !== 'cod') return
    this.gazeX = clamp(this.gazeX + dx * 0.008)
    this.gazeY = clamp(this.gazeY + dy * 0.008)
  }

  focus(down: boolean) {
    if (this.kit !== 'cod') return
    this.wantAim = down
    if (down) {
      this.checking = 0
      this.burstTime = 0
    }
  }

  action(key: FootAction, now: number) {
    if (key === 'jump') {
      if (this.kit === 'cs2') this.motion.jump('tap')
      else if (this.lift <= 0 && this.vy === 0) this.jumpQueued = true
      return
    }
    if (!this.tactical) return
    if (this.kit === 'cs2') {
      if (
        key === 'run' ||
        key === 'burst' ||
        key === 'slide' ||
        key === 'aim' ||
        key === 'HK416' ||
        key === 'MP9'
      )
        return
      this.match.action(key)
      return
    }
    if (key === 'run') {
      if (now - this.lastRun < 360) this.action('burst', now)
      this.lastRun = now
      this.duck = false
    } else if (key === 'burst') {
      if (this.cooldown <= 0 && this.burstTime <= 0 && !this.aiming && !this.slideTime) {
        this.burstTime = 1.55
        this.duck = false
        this.checking = 0
      }
    } else if (key === 'slide') {
      if (!this.slideTime && !this.lift) this.slideQueued = true
    } else if (key === 'aim') this.focus(!this.wantAim)
    else if (key === 'inspect') {
      if (this.slideTime || this.next || this.lift > 0) return
      this.focus(false)
      this.burstTime = 0
      this.checking = this.checking ? 0 : this.inspectionDuration
    } else if (key === 'swap' || key === 'HK416' || key === 'MP9') {
      const choice = key === 'swap' ? (this.weapon === 'HK416' ? 'MP9' : 'HK416') : key
      if (choice === this.weapon || this.next) return
      this.focus(false)
      this.checking = 0
      this.next = choice
      this.switching = 0.46
    }
  }

  private get inspectionDuration() {
    return this.weapon === 'HK416' ? 3.62 : 3.13
  }
  get inspecting() {
    return this.kit === 'cs2' ? this.match.playing === 'inspect' : this.checking > 0
  }
  // Holding the button through a slide or weapon change queues the
  // sight. Keep the reticle visible until the sight actually comes up.
  get aiming() {
    if (this.kit === 'cs2') return this.match.spec.group === 'rifle' && !!this.match.scope
    return this.wantAim && !this.next && !this.slideTime
  }
  get zoom() {
    if (this.kit === 'cs2') {
      const spec = this.match.spec
      if (spec.group === 'rifle' && spec.scope) return 1 - this.aim * (1 - spec.scope[0]! / 90)
      return this.match.zoom
    }
    return 1 - this.aim * (this.weapon === 'HK416' ? 0.38 : 0.29)
  }
  get widen() {
    if (this.kit === 'cs2') return 0
    return this.run * 3.5 + this.burst * 3.5 + this.slide * 4
  }
  ground(y: number) {
    return this.floor ?? y
  }

  update(
    dt: number,
    input: Input,
    eye: XZ,
    free: (x: number, z: number) => boolean,
    ground: (x: number, z: number) => number,
  ) {
    this.chained = false
    const { yaw, guided, reduced } = input
    const length = hypot(input.side, input.forward)
    const power = length <= 0.08 ? 0 : min(1, (length - 0.08) / 0.92)
    const side = length ? input.side / length : 0
    const forward = length ? input.forward / length : 0
    const moving = power > 0 && !guided
    const cs = this.kit === 'cs2'
    const recovering = cs && this.match.punch.active
    const quiet = cs && (input.run || this.match.quiet)
    if (cs) this.duck = this.match.low || !!input.crouching
    const noMotion =
      !recovering &&
      !(cs && (this.match.busy || this.motion.active)) &&
      !moving &&
      !guided &&
      !this.jumpQueued &&
      !this.slideQueued &&
      !this.next &&
      !this.checking &&
      this.aim === +this.aiming &&
      !this.gazeX &&
      !this.gazeY &&
      !this.burstTime
    if (noMotion && !this.moving && this.floor === ground(...eye) && this.crouch === +this.duck) {
      this.cooldown = max(0, this.cooldown - dt)
      this.slideDelay = max(0, this.slideDelay - dt)
      return false
    }
    const elevation = (this.floor ?? 0) + this.height
    const roll = this.roll,
      zoom = this.zoom,
      widen = this.widen
    // Resolve C together with this frame's movement. A quick Shift + C
    // should slide even during the first few frames of acceleration.
    if (this.slideQueued) {
      this.slideQueued = false
      const starting = moving && forward > 0 && (input.run || this.burstTime > 0)
      if (!guided && !this.duck && !this.aiming && !this.slideDelay && (starting || this.speed >= 5.4)) {
        const v = hypot(this.velocity.x, this.velocity.z)
        const impulse = max(9.2, v)
        this.velocity.x = (v > 1 ? this.velocity.x / v : cos(yaw) * side + sin(yaw) * forward) * impulse
        this.velocity.z = (v > 1 ? this.velocity.z / v : sin(yaw) * side - cos(yaw) * forward) * impulse
        this.slideTime = 0.76
        this.slideDelay = 1.15
        this.burstTime = this.checking = 0
      } else if (!this.slideDelay || this.speed < 3) this.duck = !this.duck
    }
    const dash = moving && this.burstTime > 0 && forward > 0.32 && !this.aiming
    const run = cs
      ? !guided && !quiet && !this.duck
      : moving &&
        !this.aiming &&
        !this.duck &&
        !this.slideTime &&
        (dash || (input.run && (!this.tactical || forward > 0)))
    if (run || this.jumpQueued) this.checking = 0
    const speed = cs
      ? power * this.match.limit * (this.duck ? 0.34 : quiet ? 0.46 : 1)
      : power * (this.aiming ? 2.15 : this.duck ? 2.25 : dash ? 10.8 : run ? 7.9 : 5)
    if (this.jumpQueued) {
      this.jumpQueued = false
      this.duck = false
      this.slideTime = 0
      this.vy = 4.35
    }
    if (this.burstTime > 0) {
      this.burstTime = max(0, this.burstTime - dt)
      if (this.burst && !dash) this.burstTime = 0
      if (!this.burstTime) this.cooldown = 1.05
    }
    this.cooldown = max(0, this.cooldown - dt)
    this.slideDelay = max(0, this.slideDelay - dt)
    if (cs) {
      if (guided) {
        if (this.motion.active) this.motion = new SourceMotion()
      } else {
        this.motion.advance(
          dt,
          { side, forward, yaw, speed, limit: this.match.limit, manual: !!input.manualHop },
          eye,
          free,
          ground,
        )
      }
      this.lift = this.motion.lift
      this.chained = this.motion.chained
      this.speed = guided ? 5 : this.motion.speed
    } else {
      // Ordinary walking and tactical slides keep their own response curves.
      const dx = (cos(yaw) * side + sin(yaw) * forward) * speed
      const dz = (sin(yaw) * side - cos(yaw) * forward) * speed
      const gravity = 15.2
      const n = max(1, Math.ceil(dt * 100))
      const step = dt / n
      const [x, z] = eye
      for (let i = 0; i < n; i++) {
        if (this.slideTime > 0) {
          this.velocity.x *= exp(-1.76 * step)
          this.velocity.z *= exp(-1.76 * step)
          this.slideTime = max(0, this.slideTime - step)
        } else {
          const k = this.lift > 0 ? 3.5 : !moving ? 22 : this.tactical ? 16 : 12
          this.velocity.x = damp(this.velocity.x, moving ? dx : 0, k, step)
          this.velocity.z = damp(this.velocity.z, moving ? dz : 0, k, step)
        }
        if (!guided) {
          const tx = eye[0] + this.velocity.x * step
          const tz = eye[1] + this.velocity.z * step
          if (this.velocity.x && free(tx, eye[1])) eye[0] = tx
          else this.velocity.x = 0
          if (this.velocity.z && free(eye[0], tz)) eye[1] = tz
          else this.velocity.z = 0
        }
        if (this.vy || this.lift) {
          this.lift += (this.vy - 0.5 * gravity * step) * step
          this.vy -= gravity * step
          if (this.lift <= 0) {
            this.lift = this.vy = 0
            this.landing = 1
          }
        }
      }
      this.speed = guided ? 5 : hypot(eye[0] - x, eye[1] - z) / max(dt, 0.0001)
    }
    const floor = ground(...eye)
    this.floor = cs && this.motion.airborne ? floor : damp(this.floor ?? floor, floor, 16, dt)
    if (cs && this.motion.landed) this.landing = this.chained ? 0.38 : 1
    if (this.speed < 0.2) this.slideTime = 0
    const slide = this.slideTime > 0
    // A chained jump may hit the ground on the last substep. Its height
    // is still zero for that frame but the next impulse is already active.
    const airborne = cs ? this.motion.airborne : this.lift > 0 || this.vy > 0
    const stride = !slide && !airborne ? min(1, this.speed / 4) : 0
    this.pace = airborne
      ? 'jump'
      : slide
        ? 'slide'
        : this.duck
          ? 'crouch'
          : !stride || this.speed < 0.18
            ? 'still'
            : dash
              ? 'sprint'
              : run
                ? 'run'
                : 'walk'
    this.run = damp(this.run, run && stride ? 1 : 0, 13, dt)
    this.burst = damp(this.burst, dash && stride ? 1 : 0, 14, dt)
    this.stride = damp(this.stride, stride, 15, dt)
    this.crouch = damp(this.crouch, this.duck ? 1 : 0, 15, dt)
    this.slide = damp(this.slide, slide ? 1 : 0, slide ? 19 : 11, dt)
    this.landing = damp(this.landing, 0, 14, dt)
    if (cs) {
      const target = +this.aiming
      const duration = target ? .135 : .105
      this.aim = reduced || !this.match.spec.scope || this.match.spec.group !== 'rifle'
        ? target
        : this.aim + clamp(target - this.aim, dt / duration)
    } else this.aim = damp(this.aim, +this.aiming, this.weapon === 'MP9' ? 25 : 20, dt)
    this.checking = max(0, this.checking - dt)
    if (cs) {
      // One half-cycle per footfall. Keep the audio clock running even
      // when the visual motion is disabled or supplied by a local file.
      if (!guided) this.phase += (Math.PI * this.motion.groundDistance) / (run ? 1.93 : 1.61)
      this.match.advance(
        dt,
        this.pace === 'still' || this.pace === 'slide' || this.pace === 'sprint' ? 'idle' : this.pace,
        this.duck,
        input.touches,
      )
      const clip = this.match.playing
      if (reduced || guided || this.preview || (clip && movementClips.has(clip))) {
        if (this.viewBob.active) this.viewBob = new ViewBob()
      } else this.viewBob.advance(dt, this.motion, yaw, this.match.limit, this.phase)
    } else this.phase += dt * (4.1 + 1.03 * min(9, this.speed)) * this.stride
    this.inspect = cs
      ? this.inspecting
        ? this.match.progress
        : 0
      : this.checking
        ? 1 - this.checking / this.inspectionDuration
        : 0
    this.switching = max(0, this.switching - dt)
    if (this.next && this.switching <= 0.23) this.weapon = this.next
    if (!this.switching) this.next = undefined
    this.swap = cs ? 0 : sin((Math.PI * this.switching) / 0.46)
    const sway = reduced || cs ? 0 : 1 - this.aim
    this.gazeX = damp(this.gazeX, 0, 11, dt)
    this.gazeY = damp(this.gazeY, 0, 11, dt)
    this.swayX = damp(this.swayX, this.gazeX * sway, 22, dt)
    this.swayY = damp(this.swayY, this.gazeY * sway, 22, dt)
    this.drift = damp(this.drift, side * stride * sway, 9, dt)
    const bob = this.stride * sway * (0.012 + this.run * 0.012)
    this.height =
      this.lift -
      0.57 * this.crouch -
      0.91 * this.slide +
      bob * sin(this.phase * 2) -
      0.074 * this.landing * sway
    this.roll = cs ? 0 : sway * (this.slide * 0.069 - 0.012 * this.drift + bob * 0.21 * sin(this.phase))
    // Keep rendering only until the damped tail reaches its rest values.
    this.moving =
      !noMotion ||
      !!(
        this.velocity.x ||
        this.velocity.z ||
        this.lift ||
        this.slide ||
        this.landing ||
        this.stride ||
        this.run ||
        this.burst ||
        (cs && this.viewBob.active) ||
        this.drift ||
        this.swayX ||
        this.swayY
      )
    // An inspection or weapon change alone doesn't move the world lens.
    if (
      this.tactical &&
      !this.speed &&
      !(cs && this.motion.groundDistance) &&
      (reduced || !recovering) &&
      elevation === this.floor + this.height &&
      roll === this.roll &&
      zoom === this.zoom &&
      (reduced || widen === this.widen)
    )
      return 'hands'
    return 'camera'
  }
}
