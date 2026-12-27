import type { XZ } from '../binhai3d/model'
import { strafeStep, unit } from './strafe'

// The campus is in metres, the movement settings in units per second.
// Integrate position continuously between fixed velocity updates, including
// at high refresh rates. Timestamped button edges can split a step.
const tick = 1 / 128
const gravity = 800 * unit
export const jumpSpeed = Math.sqrt(2 * gravity * 57 * unit)
const epsilon = 1e-9
const preciseWindow = 1 / 256
const { cos, sin, min, max, hypot, sqrt } = Math

export type JumpInput = 'press' | 'release' | 'tap'
type Wish = {
  forward: number
  side: number
  yaw: number
  speed: number
  limit: number
  manual: boolean
}
type Floor = (x: number, z: number) => number
type Free = (x: number, z: number) => boolean

export class SourceMotion {
  readonly velocity = { x: 0, z: 0 }
  private vertical = 0
  private previousYaw?: number
  private held = false
  private inputs: { edge: JumpInput; offset: number }[] = []
  private time = 0
  private nextStep = 0
  private lastPress = -Infinity
  private expires = -Infinity
  private grace = -Infinity
  airborne = false
  launched = false
  chained = false
  hops = 0
  lift = 0
  groundDistance = 0
  impact?: { speed: number; age: number }

  get speed() {
    return hypot(this.velocity.x, this.velocity.z)
  }
  get verticalSpeed() {
    return this.vertical
  }
  get landed() {
    return !!this.impact
  }
  get active() {
    return this.airborne || this.inputs.length > 0 || this.hops > 0 || this.speed > 0
  }

  jump(edge: JumpInput, offset = 0) {
    this.inputs.push({ edge, offset: max(0, offset) })
  }

  private takeOff(chain: boolean) {
    this.launched = true
    this.chained = chain && this.hops > 0
    this.hops = this.chained ? this.hops + 1 : 1
    this.airborne = true
    this.vertical = jumpSpeed
    this.expires = this.grace = -Infinity
    this.nextStep = this.time
  }

  private button(edge: JumpInput, manual: boolean) {
    if (edge === 'release') {
      this.held = false
      return
    }
    if (edge === 'press') this.held = true
    if (manual && this.time - this.lastPress < 1 / 64) return
    this.lastPress = this.time
    if (!this.airborne) this.takeOff(this.time <= this.grace + epsilon)
    else if (this.vertical < 0) this.expires = this.time + (manual ? preciseWindow : 0.075)
  }

  private touchDown(manual: boolean, age: number) {
    this.impact = { speed: -this.vertical, age }
    this.airborne = false
    this.lift = this.vertical = 0
    if ((!manual && this.held) || this.time <= this.expires + epsilon) {
      this.takeOff(true)
      return
    }
    // Delay the first ground friction step until the late half of the
    // landing window has elapsed. A late tap can still preserve momentum.
    this.grace = this.time + (manual ? preciseWindow : 1 / 64)
    this.nextStep = this.grace
  }

  advance(dt: number, wish: Wish, eye: XZ, free: Free, floor: Floor) {
    this.launched = this.chained = false
    this.groundDistance = 0
    this.impact = undefined
    const start = this.time
    // While resting the camera may turn without running the controller.
    // Start the first step in the new direction, not the stale one.
    const from = this.airborne || this.speed > 0 ? (this.previousYaw ?? wish.yaw) : wish.yaw
    const delta = wish.yaw - from
    const turn = Math.atan2(sin(delta), cos(delta))
    this.previousYaw = wish.yaw
    let support = floor(...eye)
    const integrate = (end: number) => {
      while (this.time < end - epsilon) {
        if (this.time + epsilon >= this.nextStep) {
          if (!this.airborne) this.hops = 0
          // Spread a mouse turn across the simulation ticks in a slow frame.
          const yaw = from + turn * ((this.time - start) / dt)
          const c = cos(yaw),
            s = sin(yaw)
          strafeStep(
            this.velocity,
            (c * wish.side + s * wish.forward) * wish.speed,
            (s * wish.side - c * wish.forward) * wish.speed,
            wish.limit,
            this.airborne,
            tick,
          )
          this.nextStep = this.time + tick
        }
        let span = min(this.nextStep, end) - this.time
        if (this.airborne && this.vertical < 0) {
          // Exact positive root of the ballistic arc over the current
          // surface. Continue with the unused part of the frame on contact.
          const finish = sqrt(this.vertical ** 2 + 2 * gravity * this.lift)
          span = min(span, (2 * this.lift) / (finish - this.vertical))
        }
        this.time += span
        const v = this.velocity
        const x = eye[0] + v.x * span,
          z = eye[1] + v.z * span
        if (v.x && free(x, eye[1])) eye[0] = x
        else v.x = 0
        if (v.z && free(eye[0], z)) eye[1] = z
        else v.z = 0
        // Count only resolved ground travel, including partial steps on
        // either side of a timestamped jump. Sliding along a wall counts.
        if (!this.airborne) this.groundDistance += hypot(v.x, v.z) * span

        // Height is measured from the current floor. Stepping off a ledge
        // or jumping across stairs must not move the entire arc vertically.
        const next = floor(...eye)
        const drop = support - next
        support = next
        if (!this.airborne && drop > 18 * unit) this.airborne = true
        if (this.airborne) {
          this.lift += drop + (this.vertical - (gravity * span) / 2) * span
          this.vertical -= gravity * span
          if (this.lift <= epsilon && this.vertical <= 0) {
            this.touchDown(wish.manual, max(0, start + dt - this.time))
          } else this.lift = max(0, this.lift)
        }
      }
    }
    for (const { edge, offset } of this.inputs) {
      integrate(start + min(offset, dt))
      this.button(edge, wish.manual)
    }
    this.inputs.length = 0
    integrate(start + dt)
  }
}
