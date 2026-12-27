import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Vector3Like } from 'three'

const { clamp } = MathUtils
// A full fore-aft swing takes about a second, with the chest leading.
const pitchFrequency = 2 * Math.PI
// Horizontal deflection of the upper body relative to the moving belly.
const swingFrequency = 5.05
const chinDownLimit = .78
const x = new Vector3(1, 0, 0)
const upAxis = new Vector3(0, 1, 0)
const delta = new Vector3()
const side = new Vector3()
const up = new Vector3()
const forward = new Vector3()
const frame = new Matrix4()
const chest = new Quaternion()
const local = new Quaternion()
const angles = new Euler(0, 0, 0, 'YXZ')
const impulse = new Vector3()

// An idle glance has a short acquisition, a hold, then a slower release.
// Use the same attention target during selection and after taking control.
export function glance(out: Vector3, time: number, weight: number) {
  if (!weight) return out.setScalar(0)
  const t = time + .28 * Math.sin(.83 * time)
  const beat = Math.floor(t / 4.23)
  const phase = t - 4.23 * beat
  const side = beat % 2 ? -1 : 1
  const interest = .86 + .14 * Math.cos(beat * 4.3)
  const focus = (delay: number) =>
    MathUtils.smootherstep(phase - delay, .32, .78) *
    (1 - MathUtils.smootherstep(phase - delay, 1.56 + .48 * interest, 3.02))
  const lift = Math.sin(1.82 * time)
  return out.set(
    .045 * lift + .031 * Math.sin(time * 3.92) - .167 * focus(.12) * Math.cos(beat * 2.3),
    .063 * Math.sin(1.31 * time) + side * .404 * interest * focus(0),
    .063 * Math.cos(1.86 * time) - side * .207 * interest * focus(.32),
  ).multiplyScalar(weight)
}

type Particle = { p: Vector3; v: Vector3; inverse: number; radius: number }
type Trunk = {
  shoulders: Vector3
  right: Vector3
  up: Vector3
  forward: Vector3
  skull: Particle
  nose: Particle
  arms: { shoulder: Particle }[]
}

// Three non-collinear points fix the orientation of a rigid head. Its
// angular momentum lives in the velocities of the two off-axis masses.
// The third point is the moving collar socket, shared with the torso.
export class HeadJoint {
  readonly rotation = new Quaternion()
  readonly pivot = new Vector3()
  readonly crown: Vector3
  readonly tip: Vector3
  readonly snout: number
  pitchLoad = 0
  give = 0
  private readonly origin: Vector3
  private readonly rest: Quaternion
  private readonly crownRadius: number
  private readonly tipRadius: number
  private readonly bend = new Vector3()
  private readonly previous = new Vector3()
  private readonly travel = new Vector3()
  private readonly rate = new Vector3()
  private readonly lean = new Vector3()
  private readonly offset = new Vector3()
  private readonly relativeVelocity = new Vector3()
  private corner = 0
  private yawLimit = .66
  private rise = 0
  private depth = 0

  constructor(socket: Vector3, offset: Vector3, nose: Vector3Like) {
    this.origin = socket.clone()
    this.crown = offset.clone()
    this.tip = offset.clone().add(nose)
    this.snout = this.crown.distanceTo(this.tip)
    this.crownRadius = this.crown.length()
    this.tipRadius = this.tip.length()
    this.rest = new Quaternion().setFromAxisAngle(x, -Math.atan2(offset.z, offset.y))
  }

  // Lead the slower nod by a fraction of a cycle. The collar takes
  // the load first, then the nose swings past it.
  get chestPitch() {
    return this.lean.x + this.rate.x / pitchFrequency
  }

  // The turn drive yields immediately to jumps, falls and reduced motion.
  // The joint limits close gradually so they don't snap the neck back.
  get turnWeight() {
    return this.give * this.corner
  }

  private get chinUpLimit() { return .62 + .23 * this.corner }
  private get rollLimit() { return .5 + .23 * this.corner }

  // Carry the slower weight shift through a turn. The target yields to
  // a change of velocity, then rocks about the socket while the planted
  // feet and the faster joint solver are already settling.
  shiftWeight(
    dt: number, turn: number, vx: number, vz: number, step: number, supported: boolean, quietTime: number,
  ) {
    const { travel, rate, lean, offset, relativeVelocity } = this
    // Keep the old world-space motion when the local axes turn.
    if (turn) {
      travel.applyAxisAngle(upAxis, -turn)
      rate.applyAxisAngle(upAxis, -turn)
      lean.applyAxisAngle(upAxis, -turn)
      offset.applyAxisAngle(upAxis, -turn)
      relativeVelocity.applyAxisAngle(upAxis, -turn)
    }
    // Pick up a sharp turn quickly and release over the following step.
    const target = supported ? MathUtils.smoothstep(Math.abs(turn) / dt, 2.2, 6.2) : 0
    const response = target > this.corner ? 26 : 3.85
    this.corner += (target - this.corner) * (1 - Math.exp(-response * dt))
    if (!target && this.corner < 1e-5) this.corner = 0
    if (supported) {
      // Forward braking pitches the head. A footfall and banking into
      // a corner load the roll axis in opposite directions on each side.
      rate.x -= .42 * (vz - travel.z)
      rate.z += .45 * (vx - travel.x) + 1.14 * step - 1.5 * turn

      // Charge the spring with the actual change in belly velocity, even
      // before the turn starts. A second reversal inherits the first swing.
      relativeVelocity.x += travel.x - vx
      relativeVelocity.z += travel.z - vz
      relativeVelocity.addScaledVector(offset, -(swingFrequency ** 2) * dt)
        .multiplyScalar(Math.exp(-3.65 * dt)).clampLength(0, 10)
      offset.addScaledVector(relativeVelocity, dt).clampLength(0, 1.75)
    } else {
      offset.setScalar(0)
      relativeVelocity.setScalar(0)
    }
    travel.set(vx, 0, vz)
    // Include kinetic energy so rapid stop/start inputs stay damped
    // even when the spring crosses neutral. Let the first rebound finish
    // before increasing the damping at rest.
    const amplitude = Math.hypot(lean.x, rate.x / pitchFrequency)
    this.pitchLoad = MathUtils.smoothstep(amplitude, .24, .5)
    // Let the neck finish a smaller second swing as the trunk settles.
    // Recovery, airborne actions and reduced motion use the normal joint.
    const rest = MathUtils.smoothstep(quietTime, 1.02, 1.32)
    this.give = supported ? 1 - MathUtils.smoothstep(quietTime, 1.1, 1.42) : 0
    const drag = 1.82 + 9 * this.pitchLoad + 7.35 * rest
    rate.x -= dt * (pitchFrequency ** 2 * lean.x + drag * rate.x)
    rate.z -= dt * (5.71 ** 2 * lean.z + 2.3 * rate.z)
    rate.clampLength(0, 3.6)
    lean.addScaledVector(rate, dt)
    return lean
  }

  // Tilt the drive about the horizontal axis perpendicular to the lag.
  // Only the target changes. The skull still pivots on the collar.
  swing(target: Quaternion, maxAngle: number) {
    const weight = this.turnWeight
    if (!weight) return
    const { offset } = this
    const distance = offset.length()
    if (distance < 1e-6) return
    delta.set(offset.z / distance, 0, -offset.x / distance)
    // At the plant the head is still ahead of the belly. Let the shoulders
    // straighten, then take the full load as the belly passes underneath.
    const load = .12 + .88 * MathUtils.smoothstep(-offset.z, 0, .51)
    const angle = maxAngle * weight * load * Math.tanh(2.6 * distance)
    target.premultiply(local.setFromAxisAngle(delta, angle))
  }

  prepare(length: number, compression: number, balance = 1) {
    // Narrow the turn range continuously as the animal stands up. An
    // abrupt stop here feeds a large false velocity into the next step.
    this.yawLimit = MathUtils.lerp(1.03, .66 + .28 * this.corner, balance)
    // Same chest squash and bind offsets used by the skinned mesh.
    this.rise = (0.21 + this.origin.y) * (1 - compression) - length
    this.depth = this.origin.z * (1 + 0.411 * compression)
  }

  locate(t: Trunk) {
    return this.pivot.copy(t.shoulders).addScaledVector(t.up, this.rise).addScaledVector(t.forward, this.depth)
  }

  // Resist motion into the stop, leaving motion back to neutral free.
  // A shared angular impulse keeps the skull and the snout rigid. The
  // final projection below remains the safety limit after an impact.
  cushion(t: Trunk, dt: number) {
    // Ease into the same angular limits used by the constraint solver.
    const anticipation = MathUtils.lerp(.042, .03, this.give)
    const onset = MathUtils.lerp(.44, .54, this.give)
    function brake(angle: number, previous: number, range: number) {
      const sign = Math.sign(angle)
      const outward = Math.max(0, sign * (angle - previous))
      const distance = Math.abs(angle)
      // Start absorbing a fast turn before it reaches the usual limit.
      const approach = distance + anticipation * outward / dt
      const drag = MathUtils.smoothstep(approach / range, onset, 1.02)
      const stretch = Math.max(0, distance - .48 * range)
      const spring = MathUtils.smoothstep(distance / range, .48, .94)
      return -sign * (spring * stretch * 1510 * dt + drag * 46 * outward)
    }
    const a = this.bend, b = this.previous
    const pitch = brake(a.x, b.x, a.x < 0 ? this.chinUpLimit : chinDownLimit)
    const yaw = brake(a.y, b.y, this.yawLimit)
    const roll = brake(a.z, b.z, this.rollLimit)
    if (!(pitch || yaw || roll)) return
    // Intrinsic YXZ axes in the current frame.
    side.copy(t.right).applyAxisAngle(t.up, a.y)
    forward.crossVectors(side, t.up).applyAxisAngle(side, a.x)
    impulse.copy(t.up).multiplyScalar(yaw).addScaledVector(side, pitch).addScaledVector(forward, roll)
    for (const part of [t.skull, t.nose]) {
      part.v.add(delta.subVectors(part.p, this.pivot).cross(impulse).negate())
    }
  }

  private constrain(t: Trunk, part: Particle, radius: number) {
    const a = t.arms[0]!.shoulder, b = t.arms[1]!.shoulder
    delta.subVectors(part.p, this.pivot)
    const d = delta.length()
    if (d < 1e-7) return
    // Project the radial impulse onto the two supporting shoulders.
    // Tangential velocity remains free to move the head about the socket.
    const w = (a.inverse + b.inverse) * 0.25
    delta.multiplyScalar((d - radius) / (d * (part.inverse + w)))
    part.p.addScaledVector(delta, -part.inverse)
    a.p.addScaledVector(delta, 0.5 * a.inverse)
    b.p.addScaledVector(delta, 0.5 * b.inverse)
    this.pivot.addScaledVector(delta, w)
  }

  solve(t: Trunk) {
    this.locate(t)
    this.constrain(t, t.skull, this.crownRadius)
    this.constrain(t, t.nose, this.tipRadius)
    this.orient(t, true)
  }

  orient(t: Trunk, project = false) {
    up.subVectors(t.skull.p, this.pivot).normalize()
    forward.subVectors(t.nose.p, t.skull.p)
    side.crossVectors(up, forward)
    if (side.lengthSq() < 1e-10) return
    side.normalize()
    forward.crossVectors(side, up)
    this.rotation.setFromRotationMatrix(frame.makeBasis(side, up, forward)).multiply(this.rest)
    chest.setFromRotationMatrix(frame.makeBasis(t.right, t.up, t.forward))
    local.copy(chest).invert().multiply(this.rotation)
    angles.setFromQuaternion(local, 'YXZ')
    const pitch = clamp(angles.x, -this.chinUpLimit, chinDownLimit)
    const turn = clamp(angles.y, -this.yawLimit, this.yawLimit)
    const roll = clamp(angles.z, -this.rollLimit, this.rollLimit)
    if (!project) {
      this.previous.copy(this.bend)
      this.bend.set(pitch, turn, roll)
    }
    if (pitch === angles.x && turn === angles.y && roll === angles.z) return
    this.rotation.copy(chest).multiply(local.setFromEuler(angles.set(pitch, turn, roll)))
    if (!project) return
    // Joint stops act on the particles before velocities are recovered.
    t.skull.p.copy(this.crown).applyQuaternion(this.rotation).add(this.pivot)
    t.nose.p.copy(this.tip).applyQuaternion(this.rotation).add(this.pivot)
    // Once the neck has reached its stop the ground must support the
    // shoulder line too. Otherwise the tip keeps driving through the floor.
    const lift = Math.max(0, t.skull.radius - t.skull.p.y, t.nose.radius - t.nose.p.y)
    if (lift > 0) {
      t.skull.p.y += lift
      t.nose.p.y += lift
      for (const arm of t.arms) arm.shoulder.p.y += lift
    }
  }

  // Project the desired up direction into the plane normal to the gaze.
  aim(out: Vector3, look: Vector3, vertical: Vector3) {
    side.crossVectors(vertical, look).normalize()
    return out.crossVectors(look, side)
  }
}
