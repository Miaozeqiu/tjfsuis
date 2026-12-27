// View offsets are separate from the player's mouse angles. The two
// exponentials give the kick a short rise and a longer recovery, integrated
// exactly even when several frames fall between shots.
export type KickProfile = {
  seed: number
  angle: number
  angleVariance: number
  magnitude: number
  magnitudeVariance: number
  standing: [number, number]
  crouching: [number, number]
  transition: [number, number]
}

const { PI, sin, cos, exp, min, max, abs } = Math
const radians = PI / 180
const rise = 30

export class ViewPunch {
  pitch = 0
  yaw = 0
  private vertical = 0
  private horizontal = 0
  private decay = 6
  private age = Infinity
  private count = 0
  private random = 0
  private angle = 0
  private profile?: KickProfile

  get active() {
    return !!(this.pitch || this.yaw || this.vertical || this.horizontal)
  }
  private signed() {
    this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0
    return this.random / 0x80000000 - 1
  }
  step(dt: number) {
    this.age += dt
    if (!this.active) return
    const slow = exp(-this.decay * dt),
      fast = exp(-rise * dt)
    const travel = (slow - fast) / (rise - this.decay)
    this.pitch = this.pitch * slow + this.vertical * travel
    this.yaw = this.yaw * slow + this.horizontal * travel
    this.vertical *= fast
    this.horizontal *= fast
    if (abs(this.pitch) + abs(this.yaw) + abs(this.vertical) + abs(this.horizontal) < 0.000025)
      this.pitch = this.yaw = this.vertical = this.horizontal = 0
  }
  add(p: KickProfile, crouched: boolean, automatic: boolean) {
    if (this.profile !== p || this.age >= Math.log(10) / this.decay) {
      this.profile = p
      this.random = p.seed
      this.count = this.angle = 0
    }
    this.age = 0
    const [start, end] = p.transition
    const [base, last] = crouched ? p.crouching : p.standing
    const weight = min(1, max(0, (this.count - start) / max(1, end - start)))
    this.decay = Math.log(10) / (base + ((last > 0 ? last : base) - base) * weight)
    // Each uninterrupted burst uses a repeatable sequence. Smooth the
    // rifle's horizontal drift and ease into it over the first four shots.
    const direction = p.angle + p.angleVariance * this.signed()
    this.angle = automatic ? 0.63 * this.angle + 0.37 * direction : 0.61 * direction
    const magnitude = (p.magnitude + p.magnitudeVariance * this.signed()) * radians
    const strength = automatic ? min(1, 0.72 + this.count * 0.095) : 1
    const impulse = magnitude * strength * 2.05
    this.vertical += cos(this.angle * radians) * impulse
    this.horizontal += sin(this.angle * radians) * impulse
    this.count++
  }
}
