// Damped motion about a moving shoulder. Position is an offset from
// the driven pose. Velocity is inertial, expressed in the body's frame.
// This keeps momentum through a pivot without needing world coordinates
// or differencing two large, occasionally teleported world positions.
export class ArmInertia {
  x = 0
  z = 0
  private vx = 0
  private vz = 0
  private shoulder: number
  private stiffness: number
  private drag: number

  constructor(side: number, mass: number) {
    this.shoulder = side * 0.36
    const frequency = 15 / Math.sqrt(mass)
    this.stiffness = frequency * frequency
    this.drag = 1.08 * frequency
  }

  reset() {
    this.x = this.z = this.vx = this.vz = 0
  }

  move(speed: number, direction: number, angle: number, dt: number) {
    const count = Math.ceil(dt * 120)
    const h = dt / count
    const s = Math.sin(angle / count),
      c = Math.cos(angle / count)
    const angular = angle / dt
    for (let i = 1; i <= count; i++) {
      const heading = direction + angle * (1 - i / count)
      const ux = speed * Math.sin(heading)
      const uz = speed * Math.cos(heading) - angular * this.shoulder
      const x = c * this.x - s * this.z,
        z = s * this.x + c * this.z
      const vx = c * this.vx - s * this.vz - ux,
        vz = s * this.vx + c * this.vz - uz
      this.vx = ux + vx - h * (this.stiffness * x + this.drag * vx)
      this.vz = uz + vz - h * (this.stiffness * z + this.drag * vz)
      this.x = x + h * (this.vx - ux)
      this.z = z + h * (this.vz - uz)
    }
  }
}
