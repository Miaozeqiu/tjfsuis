import { jumpSpeed, type SourceMotion } from './sourceMotion'

const { abs, cos, exp, max, min, sin } = Math
function follow(value: number, target: number, decay: number) {
  const delta = (value - target) * decay
  return abs(delta) < 0.0005 ? target : target + delta
}

// Eye-space offsets in centimetres and radians. Advance with the player,
// never on redraws of the foreground or while scrubbing a clip.
export class ViewBob {
  x = 0
  y = 0
  z = 0
  pitch = 0
  roll = 0
  private gait = 0
  private side = 0
  private forward = 0
  private slowSide = 0
  private slowForward = 0
  private rise = 0
  private impact = 0
  private age = 0

  get active() {
    return !!(
      this.gait || this.side || this.forward || this.slowSide || this.slowForward || this.rise || this.impact
    )
  }

  advance(dt: number, motion: SourceMotion, yaw: number, limit: number, phase: number) {
    const { x, z } = motion.velocity
    const speed = motion.speed
    const scale = 1 / max(limit, speed)
    const c = cos(yaw),
      s = sin(yaw)
    const side = (c * x + s * z) * scale
    const forward = (s * x - c * z) * scale
    // Two response times give a short lag on acceleration and follow-through
    // on braking, with no derivative spike on collision or direction changes.
    const quick = exp(-32 * dt),
      slow = exp(-11 * dt)
    this.side = follow(this.side, side, quick)
    this.forward = follow(this.forward, forward, quick)
    this.slowSide = follow(this.slowSide, side, slow)
    this.slowForward = follow(this.slowForward, forward, slow)
    const lateral = this.slowSide - this.side
    const depth = this.forward - this.slowForward

    // Only the part of a landing frame after contact is grounded (or
    // rising again). This keeps slow frames from starting recovery early.
    const elapsed = motion.impact?.age ?? dt
    if (motion.impact) {
      const downward = motion.impact.speed / jumpSpeed
      this.gait = follow(this.gait, 0, exp(-13 * (dt - elapsed)))
      this.rise = follow(this.rise, -min(1, downward), exp(-18 * (dt - elapsed)))
      this.impact = min(1.25, downward)
      this.age = elapsed
    } else if (this.impact) this.age += dt
    this.gait = follow(this.gait, motion.airborne ? 0 : 1.4 * speed * scale, exp(-13 * elapsed))
    this.rise = follow(this.rise, max(-1, motion.verticalSpeed / jumpSpeed), exp(-18 * elapsed))
    // A late re-jump can follow contact on the next frame. Soften the
    // existing pulse once instead of kicking the hands a second time.
    if (motion.chained) this.impact *= 0.32
    if (this.age > 0.55) this.impact = 0
    const dip = this.impact && 1.9 * this.impact * exp(-14 * this.age) * sin(28 * this.age)
    const swing = sin(phase) * this.gait
    this.x = 0.4 * swing + 0.95 * lateral - 0.12 * this.side
    this.y = 0.3 * cos(2 * phase) * this.gait - 0.55 * this.rise - dip
    this.z = 0.9 * depth
    this.pitch = 0.006 * depth - 0.004 * dip
    this.roll = 0.005 * swing + 0.008 * lateral - 0.01 * this.side
  }
}
