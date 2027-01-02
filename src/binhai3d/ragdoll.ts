import { MathUtils, Vector3 } from 'three'
import { Combat } from './combat'
import type { HeadJoint } from './headJoint'

const { sin, cos, sqrt, max, exp } = Math
const { clamp, lerp } = MathUtils
const V = Vector3
const gravity = 21.6
export const bellyOffset = 0.21
export const rollRadius = 0.458

// Velocities are inertial vectors expressed on the current heading axes.
// Translating or rotating the controller changes the coordinate frame,
// never the momentum of a hand, the nose or the centre of the head.
class Mass {
  readonly p: Vector3
  readonly v = new V()
  private previous = new V()
  readonly inverse: number
  radius: number
  constructor(x: number, y: number, z: number, kg: number, radius: number) {
    this.p = new V(x, y, z)
    this.inverse = 1 / kg
    this.radius = radius
  }
  begin(c: number, s: number, dx: number, dz: number) {
    const { p, v } = this
    p.set(c * p.x - s * p.z - dx, p.y, s * p.x + c * p.z - dz)
    this.previous.copy(p)
    v.set(c * v.x - s * v.z, v.y, s * v.x + c * v.z)
  }
  motor(goal: Vector3, velocity: Vector3, frequency: number, damping: number, h: number) {
    // The goal is muscle equilibrium, not a replacement position.
    const f = frequency * frequency
    const drag = 2 * frequency * damping
    this.v.addScaledVector(error.subVectors(goal, this.p), f * h)
    this.v.addScaledVector(error.subVectors(velocity, this.v), drag * h)
  }
  move(h: number, friction: number) {
    this.v.y -= gravity * h
    this.v.multiplyScalar(exp(-friction * h)).clampLength(0, 22)
    this.p.addScaledVector(this.v, h)
  }
  floor() {
    if (this.p.y < this.radius) this.p.y = this.radius
  }
  finish(h: number) {
    const { v, p } = this
    v.subVectors(p, this.previous).multiplyScalar(1 / h)
    if (p.y <= this.radius + 0.0001) {
      // Friction opposes sliding, including the end of a dive.
      const drag = exp(-h * 17)
      v.x *= drag
      v.z *= drag
      v.y = max(0, v.y)
    }
    v.clampLength(0, 22)
  }
}
const error = new V(),
  line = new V(),
  point = new V()
const target = new V(),
  speed = new V(),
  center = new V()
const rel = new V()
const swingGoal = new V()
const reachAxis = new V(), reachPole = new V(), reachEnd = new V()

// Aim the two links in a plane which lets each elbow open outwards.
// Put the solution through the usual joint motors so a moving load can
// pull against the shoulder without changing either bone's length.
function reachFor(
  shoulder: Mass, elbow: Mass, wrist: Mass, pad: Mass, side: number, goal: Vector3, h: number,
) {
  const axis = reachAxis.subVectors(goal, shoulder.p)
  const length = clamp(axis.length(), .35, .641)
  axis.normalize()
  const pole = reachPole.set(side, -1, -.36)
  pole.addScaledVector(axis, -axis.dot(pole)).normalize()
  const along = (length ** 2 + .313 ** 2 - .332 ** 2) / (2 * length)
  const offset = sqrt(max(0, .313 ** 2 - along ** 2))
  reachEnd.copy(shoulder.p).addScaledVector(axis, length)
  swingGoal.copy(shoulder.p).addScaledVector(axis, along).addScaledVector(pole, offset)
  swingArm(elbow, shoulder, swingGoal, shoulder.v, 2050, 52, h)
  swingGoal.lerp(reachEnd, .247 / .332)
  swingArm(wrist, shoulder, swingGoal, shoulder.v, 1720, 46, h)
  pad.motor(reachEnd, shoulder.v, 49, .78, h)
}

// Length is constrained in solve(). Only apply the tangential component.
function axisSpring(offset: Vector3, velocity: Vector3, axis: Vector3, length: number, rate: number) {
  error.copy(axis).multiplyScalar(length).sub(offset).multiplyScalar(rate * rate)
  error.addScaledVector(velocity, -2 * 0.65 * rate)
  line.copy(offset).normalize()
  return error.addScaledVector(line, -error.dot(line))
}

// Pull tangentially around the socket. The radial component is already
// handled by the bone length constraints and mustn't lift the entire body.
function swingArm(
  p: Mass, socket: Mass, goal: Vector3, speed: Vector3, stiffness: number, damping: number, amount: number,
) {
  line.subVectors(p.p, socket.p).normalize()
  error.subVectors(goal, p.p).multiplyScalar(stiffness)
  error.addScaledVector(rel.subVectors(speed, p.v), damping)
  error.addScaledVector(line, -line.dot(error))
  p.v.addScaledVector(error.clampLength(0, 136), amount)
  // Return the opposing impulse through the moving socket.
  socket.v.addScaledVector(error, -amount * socket.inverse / p.inverse)
}

// Restore only the fore-aft swing relative to the shoulder. As with
// swingArm, apply the force tangentially to avoid stretching the arm.
function restoreSwing(p: Mass, shoulder: Mass, forward: Vector3, rest: number, h: number) {
  line.subVectors(p.p, shoulder.p)
  const displacement = line.dot(forward) - rest
  const velocity = rel.subVectors(p.v, shoulder.v).dot(forward)
  const pull = clamp(-165 * displacement - 7 * velocity, -71, 71)
  line.normalize()
  rel.copy(forward).addScaledVector(line, -line.dot(forward))
  p.v.addScaledVector(rel, h * pull)
}

const upper = new V(), lower = new V(), elbowAxis = new V()

// The forearm can lag the upper arm without folding backwards like a
// second knee. Measure flexion in the moving sagittal plane. Share the
// torque among all three masses, so it cannot propel the character.
function bendArm(
  shoulder: Mass, elbow: Mass, wrist: Mass, axis: Vector3, fold: number, amount: number, tuck: number,
) {
  upper.subVectors(elbow.p, shoulder.p).cross(axis)
  lower.subVectors(wrist.p, elbow.p).cross(axis)
  const a = upper.lengthSq(), b = lower.lengthSq()
  if (a < .004 || b < .004) return
  const bend = Math.atan2(line.crossVectors(lower, upper).dot(axis), upper.dot(lower))
  upper.multiplyScalar(1 / a)
  lower.multiplyScalar(1 / b)
  elbowAxis.addVectors(upper, lower).negate()
  const rate = upper.dot(shoulder.v) + elbowAxis.dot(elbow.v) + lower.dot(wrist.v)
  const inverse = shoulder.inverse / a + elbow.inverse * elbowAxis.lengthSq() + wrist.inverse / b
  // Low drag in mid-swing, with resistance near extension and full flexion.
  const flexion = 1.31 + .86 * tuck
  const limit = clamp(bend, .018, flexion) - bend
  const drag = MathUtils.smoothstep(rate < 0 ? .27 - bend : bend - (flexion - .45), 0, .31)
  const impulse = amount * (345 * (fold - bend) + 6550 * limit - (9.6 + 60 * drag) * rate) / inverse
  shoulder.v.addScaledVector(upper, shoulder.inverse * impulse)
  elbow.v.addScaledVector(elbowAxis, elbow.inverse * impulse)
  wrist.v.addScaledVector(lower, wrist.inverse * impulse)
}

// Two-way position constraints. Recompute velocity after projection so
// an impulse to the end of a chain can also move the other end.
function span(a: Mass, b: Mass, lo: number, hi = lo) {
  line.subVectors(b.p, a.p)
  const d2 = line.lengthSq()
  if ((d2 >= lo * lo && d2 <= hi * hi) || d2 < 1e-14) return
  const d = sqrt(d2)
  const amount = (d - clamp(d, lo, hi)) / (d * (a.inverse + b.inverse))
  a.p.addScaledVector(line, amount * a.inverse)
  b.p.addScaledVector(line, -amount * b.inverse)
}
function radius(p: Vector3, origin: Vector3, lo: number, hi = lo) {
  line.subVectors(p, origin)
  const d = line.length()
  if (d > 1e-7) p.addScaledVector(line, clamp(d, lo, hi) / d - 1)
}
function limit(p: Vector3, origin: Vector3, axis: Vector3, lo: number, hi: number) {
  const d = line.subVectors(p, origin).dot(axis)
  p.addScaledVector(axis, clamp(d, lo, hi) - d)
}
export type Support = {
  hip: Vector3
  belly?: Vector3
  up: Vector3
  right: Vector3
  forward: Vector3
  look: Vector3
  headUp: Vector3
  headTurn?: number
  liftSpeed: number
  spin: number
  balance: number
  run: number
  compression: number
  brace?: number
  swing?: number
  corner?: number
  jumpArms?: { weight: number, raise: number, flight: number }
  armDrive?: number
  followThrough?: number
  brakeFold?: number
  walkCurl?: number
  gather?: number
}

export type ContactPlane = { x: number; z: number; gap: number; top: number }

// A triangular trunk, suspended skull and weighted snout form the central
// frame. The arms each have a free elbow, carpus and end mass. Facing is
// solved from the mass positions, including when the body is upside down.
export class RagBody {
  readonly combat = new Combat()
  readonly walls: ContactPlane[] = []
  readonly steps: ContactPlane[] = []
  readonly reach = {
    weight: 0, low: 0, load: 0, windup: 0, palms: [new V(), new V()],
    contacts: [{ center: new V(), radius: 0 }, { center: new V(), radius: 0 }],
    grip: 0, raise: [0, 0], strain: new V(),
  }
  passenger = false
  readonly bellyVelocity = new V()
  readonly hips = new Mass(0, 0.466, 0, 4.2, 0.277)
  readonly joint?: HeadJoint
  readonly skull: Mass
  readonly nose: Mass
  readonly shoulders = new V()
  readonly up = new V(0, 1, 0)
  readonly right = new V(1, 0, 0)
  readonly forward = new V(0, 0, 1)
  readonly gaze = new V(0, 0, 1)
  readonly arms
  readonly masses: Mass[]
  private readonly shoulderWidth: number
  private readonly neck: number
  private readonly lever: number
  private readonly weight: number
  readonly mass: number
  private readonly cuff: number
  private readonly centroid = new V()
  private kinetic() {
    let sum = 0
    for (const p of this.masses) sum += p.v.lengthSq() / p.inverse
    return sum
  }
  private centre(out: Vector3) {
    out.setScalar(0)
    for (const m of this.masses) out.addScaledVector(m.p, 1 / m.inverse)
    return out.multiplyScalar(1 / this.mass)
  }
  // Predict where the supported mass will be relative to the next stance.
  // Ignore the feet themselves: the swing target must not feed back into
  // the estimate. Velocities are inertial, so remove controller travel.
  predictLoad(out: Vector3, vx: number, vz: number) {
    let mass = 0
    out.setScalar(0)
    speed.setScalar(0)
    for (const m of this.masses) {
      if (m === this.arms[0]!.foot || m === this.arms[1]!.foot) continue
      const weight = 1 / m.inverse
      mass += weight
      out.addScaledVector(m.p, weight)
      speed.addScaledVector(m.v, weight)
    }
    out.multiplyScalar(1 / mass)
    speed.multiplyScalar(1 / mass)
    speed.set(speed.x - vx, 0, speed.z - vz)
    const horizon = sqrt(clamp(out.y, 0.3, 1.1) / gravity)
    out.addScaledVector(speed, horizon)
  }
  constructor(
    clavicle: number, headY: number, snout: number, weight: number, cuff = 0.461,
    joint?: HeadJoint,
  ) {
    this.joint = joint
    this.cuff=cuff
    this.shoulderWidth = clavicle * 2
    this.neck = headY - 0.324
    this.lever = snout
    this.weight = weight
    this.skull = new Mass(0, headY + 0.676, 0.1, 1.67 * weight, 0.437)
    this.nose = new Mass(0, headY + 0.61, 0.1 + snout, 0.41 * weight, 0.085)
    this.arms = [-1, 1].map((s) => ({
      s,
      shoulder: new Mass(clavicle * s, 1, 0, 1.65, 0.244),
      elbow: new Mass(0.438 * s, 0.713, 0, 0.285, 0.145),
      wrist: new Mass(cuff * s, 0.469, 0, 0.24, 0.15),
      pad: new Mass((cuff+.003) * s, 0.387, 0.018, 0.196, 0.147),
      foot: new Mass(0.223 * s, 0.135, 0.008, 0.41, 0.143),
    }))
    this.masses = [
      this.hips,
      this.skull,
      this.nose,
      ...this.arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist, a.pad, a.foot]),
    ]
    this.mass = this.masses.reduce((sum, m) => sum + 1 / m.inverse, 0)
    this.basis()
    if (joint) {
      joint.prepare(0.534, 0)
      const pin = joint.locate(this)
      this.skull.p.addVectors(pin, joint.crown)
      this.nose.p.addVectors(pin, joint.tip)
      this.basis()
    }
  }
  private basis() {
    const a = this.arms[0]!.shoulder.p,
      b = this.arms[1]!.shoulder.p
    this.shoulders.addVectors(a, b).multiplyScalar(0.5)
    this.up.subVectors(this.shoulders, this.hips.p).normalize()
    this.right.subVectors(b, a).normalize()
    this.forward.crossVectors(this.right, this.up).normalize()
    this.right.crossVectors(this.up, this.forward).normalize()
    this.gaze.subVectors(this.nose.p, this.skull.p).normalize()
  }
  // Switch off the balancing muscles. Give a little push at chest height
  // so even a standing still character can topple without a canned pose.
  release(direction: number) {
    this.skull.v.z += 1.42
    this.skull.v.x += direction * 0.72
    this.nose.v.z += 1.63
    this.hips.v.z -= 0.74
    for (const a of this.arms) {
      a.shoulder.v.x += direction * 0.46
      a.shoulder.v.z += 1.04
      a.elbow.v.x += a.s * 0.46
      a.pad.v.z += 0.82
      a.foot.v.z -= 0.5
    }
  }
  block(x: number, z: number) {
    for (const m of this.masses) {
      const speed = m.v.x * x + m.v.z * z
      if (speed <= 0) continue
      m.v.x -= x * speed
      m.v.z -= z * speed
    }
  }
  toss(power: number, heavy: boolean) {
    // Throw from the shoulder, returning the recoil through the pelvis.
    this.hips.v.z -= power * (heavy ? 1.6 : .85)
    for (const a of this.arms) {
      a.shoulder.v.z += .94 * power
      a.elbow.v.z += 2.1 * power
      a.wrist.v.y += 2.7 * power
      a.pad.v.y += 3.4 * power
      a.pad.v.z += 4.1 * power
    }
    for (const goal of this.reach.palms) {
      goal.z += .18 * power
      goal.y += .2 * power
    }
  }
  private solve(length: number, loose: boolean, fold: number) {
    const { hips, skull, nose, arms } = this
    const l = arms[0]!.shoulder,
      r = arms[1]!.shoulder
    const diagonal = sqrt(length * length + 0.25 * this.shoulderWidth ** 2)
    span(hips, l, diagonal)
    span(hips, r, diagonal)
    span(l, r, this.shoulderWidth)
    this.basis()
    if (this.joint) {
      span(skull, nose, this.joint.snout)
      this.joint.solve(this)
    } else if (loose && this.passenger) {
      // With the snout pointing into the floor it must be possible to
      // turn the head. Do not use the muzzle as a lever that can lift
      // the whole torso on every constraint iteration.
      const neckSpan = sqrt(this.neck ** 2 + this.shoulderWidth ** 2 * .25)
      span(hips, skull, length + this.neck - .054, length + this.neck + .005)
      span(skull, l, neckSpan - .045, neckSpan + .045)
      span(skull, r, neckSpan - .045, neckSpan + .045)
      limit(nose.p, skull.p, this.forward, this.lever * .54, this.lever)
      limit(nose.p, skull.p, this.up, -this.lever * .72, this.lever * .69)
      radius(nose.p, skull.p, this.lever)
    } else {
      // Distribute the neck reaction over both clavicles.
      line.subVectors(skull.p, this.shoulders)
      const d = max(1e-7, line.length())
      const q = (d - this.neck) / (d * (skull.inverse + 0.25 * (l.inverse + r.inverse)))
      skull.p.addScaledVector(line, -q * skull.inverse)
      l.p.addScaledVector(line, q * 0.5 * l.inverse)
      r.p.addScaledVector(line, q * 0.5 * r.inverse)
      // Neck flexion and lateral bend limits. A second, anterior mass
      // supplies the gravitational torque about the base of the skull.
      span(hips, skull, length + this.neck - 0.061, Infinity)
      limit(skull.p, this.shoulders, this.right, -0.17, 0.17)
      limit(skull.p, this.shoulders, this.forward, -0.172, 0.278)
      span(skull, nose, this.lever)
      limit(nose.p, skull.p, this.forward, this.lever * (loose ? 0.218 : 0.541), this.lever)
      limit(nose.p, skull.p, this.up, -this.lever * 0.731, this.lever * 0.697)
      span(skull, nose, this.lever)
    }
    for (const a of arms) {
      const { s, shoulder, elbow, wrist, pad, foot } = a
      // Resolve the soft palm against its own support surface. Work
      // before the length constraints so the wrist cannot get longer
      // when the two bodies turn away from one another.
      const touch = this.reach.contacts[s < 0 ? 0 : 1]!
      if (touch.radius) {
        line.subVectors(touch.center, pad.p)
        const distance = max(.001, line.length())
        const gap = distance - touch.radius
        const correction = clamp((gap - clamp(gap, .054, .13)) * .24, -.003, .006)
        pad.p.addScaledVector(line, correction / distance)
      }
      span(shoulder, elbow, 0.313)
      span(elbow, wrist, 0.247)
      span(wrist, pad, 0.085)
      // A deep fold shortens the shoulder–wrist span while keeping both
      // segments at their rest lengths. Take-off uses the full range.
      span(shoulder, wrist, lerp(this.joint && !loose ? .447 : .425, .256, fold), .56)
      span(elbow, pad, this.joint && !loose ? 0.314 : 0.292, 0.332)
      // A capsule from the pelvis to the shoulder line excludes the belly.
      // The inner surface of each cuff is offset outward in the bind mesh.
      for (const part of [elbow, wrist, pad]) {
        const along = rel.subVectors(part.p, hips.p).dot(this.up)
        const belly = clamp(along, 0, 0.43)
        center.copy(hips.p).addScaledVector(this.up, belly)
        radius(part.p, center, part === elbow ? this.cuff-.044 : this.cuff, Infinity)
        limit(part.p, hips.p, this.right, s < 0 ? -1.1 : 0.153, s < 0 ? -0.153 : 1.1)
        if (loose && this.passenger) radius(part.p, skull.p, .54, Infinity)
        else span(skull, part, 0.54, Infinity)
      }
      // The normal stride has a low stop. Open only the shoulder bearing
      // the load, so its palm can pass the chin without lengthening the arm.
      const raise = loose && this.passenger ? .92 : max(this.reach.raise[s < 0 ? 0 : 1]!, this.combat.weight)
      limit(elbow.p, shoulder.p, this.up, -.314, .076 + .1 * fold + .15 * raise)
      limit(pad.p, shoulder.p, this.up, -0.646, .049 + .61 * raise)
      if (this.joint && !loose) {
        // The ankle has predicted its next contact. Redirect the soft
        // mitt around the rising foot without pushing the foot off course.
        radius(pad.p, foot.p, .302, Infinity)
      }
      if (loose) {
        // Passive hind legs remain attached to the pelvis when there is
        // no longer a support-foot target. They slide and fold on impact.
        point.copy(hips.p).addScaledVector(this.right, s * 0.21)
        radius(foot.p, point, 0.285, 0.456)
        // Keep the sewn thighs on their own side of the belly as the body rolls.
        if (this.joint || this.passenger) {
          limit(foot.p, hips.p, this.right, s < 0 ? -0.378 : 0.164, s < 0 ? -0.164 : 0.378)
          limit(foot.p, hips.p, this.forward, -0.331, 0.331)
        }
        limit(foot.p, hips.p, this.up, -0.476, this.joint || this.passenger ? -0.227 : 0.012)
        span(skull, foot, 0.617, Infinity)
      }
    }
    // Support of the stuffed, pear-shaped trunk along the floor normal.
    // A character lying on its belly needs more room than a seated one.
    const tilt = 1 - this.up.y ** 2
    hips.radius = loose ? 0.448 : 0.243 + 0.198 * tilt
    const floor = 0.237 + 0.158 * tilt - 0.116 * this.right.y ** 2
    l.radius = r.radius = floor
    skull.radius = 0.456
    nose.radius = 0.164
    for (const a of arms) {
      a.foot.radius = loose ? 0.135 + 0.076 * tilt : 0.135
      a.elbow.radius = 0.164
      a.wrist.radius = 0.178
      a.pad.radius = 0.181
    }
    for (const p of this.masses) p.floor()
    this.projectWalls()
  }
  private projectWalls() {
    // Project contacts inside the solver. Stopping the root alone lets
    // the spring-loaded snout carry on through a wall after an impact.
    for (const w of this.walls) {
      for (const m of this.masses) {
        if (m.p.y > w.top + m.radius) continue
        const radius = m === this.hips ? max(.436, m.radius) : m.radius
        const depth = radius - (w.gap + w.x * m.p.x + w.z * m.p.z)
        if (depth <= 0) continue
        m.p.x += depth * w.x
        m.p.z += depth * w.z
      }
    }
    // A low ledge supports the outside hand and any loose limbs, while
    // the driven feet follow their own landing targets after the solve.
    for (const step of this.steps) {
      for (const { p, radius } of this.masses) {
        if (p.y >= step.top + radius) continue
        const gap = step.gap + step.x * p.x + step.z * p.z
        const contact = 1 - MathUtils.smoothstep(gap, radius - .035, radius + .19)
        p.y = max(p.y, radius + step.top * contact)
      }
    }
  }
  // The torso origin is inside the triangle formed by the hips and
  // shoulders. Apply one external impulse at this point. Its barycentric
  // weights give both the effective inverse mass and the impulse shares.
  private supportBelly(goal: Vector3, velocity: Vector3, drive: Support, length: number, h: number) {
    const hip = this.hips, l = this.arms[0]!.shoulder, r = this.arms[1]!.shoulder
    const height = bellyOffset * (1 - drive.compression)
    const b = 0.5 * height / length
    const a = 1 - 2 * b
    const inverse = a * a * hip.inverse + b * b * (l.inverse + r.inverse)
    const strength = sqrt(drive.balance)
    const rate = 35 * strength
    velocity.z -= drive.spin * (rollRadius - height) * drive.up.y
    center.copy(hip.p).multiplyScalar(a).addScaledVector(l.p, b).addScaledVector(r.p, b)
    this.measureBellyVelocity(b)
    error.subVectors(goal, center).multiplyScalar(rate * rate)
    error.addScaledVector(velocity.sub(this.bellyVelocity), 2 * 0.71 * rate)
    error.y += gravity * drive.balance
    error.multiplyScalar(h / inverse)
    hip.v.addScaledVector(error, a * hip.inverse)
    l.v.addScaledVector(error, b * l.inverse)
    r.v.addScaledVector(error, b * r.inverse)

    // Bend and twist are internal spring forces. Each reaction is equal
    // and opposite, so neither spring can propel the whole character.
    point.addVectors(l.p, r.p).multiplyScalar(0.5).sub(hip.p)
    rel.addVectors(l.v, r.v).multiplyScalar(0.5).sub(hip.v)
    rel.y += drive.spin * point.z
    rel.z -= drive.spin * point.y
    const bend = axisSpring(point, rel, drive.up, length, 25 * strength)
    bend.multiplyScalar(h / (hip.inverse + 0.25 * (l.inverse + r.inverse)))
    hip.v.addScaledVector(bend, -hip.inverse)
    l.v.addScaledVector(bend, 0.5 * l.inverse)
    r.v.addScaledVector(bend, 0.5 * r.inverse)

    point.subVectors(r.p, l.p)
    rel.subVectors(r.v, l.v)
    const twist = axisSpring(point, rel, drive.right, this.shoulderWidth, 33 * strength)
    twist.multiplyScalar(h / (l.inverse + r.inverse))
    l.v.addScaledVector(twist, -l.inverse)
    r.v.addScaledVector(twist, r.inverse)
  }
  private measureBellyVelocity(b: number) {
    this.bellyVelocity.copy(this.hips.v).multiplyScalar(1 - 2 * b)
      .addScaledVector(this.arms[0]!.shoulder.v, b).addScaledVector(this.arms[1]!.shoulder.v, b)
  }
  step(h: number, dx: number, dz: number, yaw: number, drive: Support) {
    const { hips, skull, nose, arms } = this
    const { balance, hip, run, spin, compression, brace=0, jumpArms } = drive
    const reach = balance && !spin ? this.reach.weight : 0
    const freeSwing = (1 - reach) * (1 - this.combat.weight)
    const jumpWeight = (jumpArms?.weight ?? 0) * freeSwing
    const c = cos(yaw),
      s = sin(yaw)
    const length = 0.534 * (1 - 0.56 * compression)
    this.joint?.prepare(length, compression, balance)
    const strength = sqrt(balance)
    for (const p of this.masses) p.begin(c, s, dx, dz)
    const vx = dx / h,
      vz = dz / h
    speed.set(vx, drive.liftSpeed, vz)
    if (balance > 0) {
      if (drive.belly) this.supportBelly(drive.belly, speed, drive, length, h)
      else {
        // Ground reaction through the pelvis and the shoulder girdle.
        target.copy(hip)
        target.y += gravity / 37 ** 2
        hips.motor(target, speed, 37 * strength, 0.76, h)
        for (const a of arms) {
          const w = this.shoulderWidth * 0.5 * a.s
          target.copy(hip).addScaledVector(drive.up, length).addScaledVector(drive.right, w)
          target.y += gravity / 26 ** 2
          speed.set(vx, drive.liftSpeed - spin * length * drive.up.z, vz + spin * length * drive.up.y)
          a.shoulder.motor(target, speed, 26 * strength, 0.674, h)
        }
      }
      this.basis()
      speed.addVectors(arms[0]!.shoulder.v, arms[1]!.shoulder.v).multiplyScalar(0.5)
      if (this.joint) {
        // The cranium balances about the moving socket. The snout turns
        // about the actual skull, so a sideways sway needn't steer the face.
        const pin = this.joint.locate(this)
        this.joint.aim(rel, drive.look, drive.headUp)
        target.copy(rel).multiplyScalar(this.joint.crown.y).addScaledVector(drive.look, this.joint.crown.z)
        speed.y -= spin * target.z
        speed.z += spin * target.y
        target.add(pin)
        // Motor stiffness scales with frequency squared. Soften both
        // springs together and retain some damping through the rebound.
        const give = this.joint.give
        const headStrength = strength * (1 - give / 6)
        skull.motor(target, speed, 14.4 * headStrength / this.weight, MathUtils.lerp(.369, .44, give), h)
        target.copy(drive.look).multiplyScalar(this.lever)
        target.addScaledVector(rel, this.joint.tip.y - this.joint.crown.y)
        speed.copy(skull.v)
        const turn = drive.headTurn ?? 0
        speed.x += turn * target.z
        speed.y -= spin * target.z
        speed.z += spin * target.y - turn * target.x
        target.add(skull.p)
        nose.motor(target, speed, 15.62 * headStrength, MathUtils.lerp(.414, .44, give), h)
        if (balance === 1 && !spin) this.joint.cushion(this, h)
      } else {
        const k = 16.6 / this.weight
        target.copy(this.shoulders).addScaledVector(drive.up, this.neck).addScaledVector(drive.forward, 0.082)
        // Follow the moving neck, with enough give to trail an abrupt turn.
        speed.y -= spin * this.neck * drive.up.z
        speed.z += spin * this.neck * drive.up.y
        skull.motor(target, speed, k * strength, 0.583, h)
        target.copy(skull.p).addScaledVector(drive.look, this.lever)
        speed.copy(skull.v)
        speed.y -= spin * this.lever * drive.look.z
        speed.z += spin * this.lever * drive.look.y
        nose.motor(target, speed, 13.9 * strength, 0.518, h)
      }
    }
    if (this.passenger && !this.joint && !balance) {
      // Low neck tone keeps the muzzle following the free skull.
      target.copy(skull.p).addScaledVector(this.forward, this.lever)
      nose.motor(target, skull.v, 14, .73, h)
    }
    const tuck = drive.brakeFold ?? 0
    const stroke = balance && !spin ? (drive.armDrive ?? 0) * freeSwing : 0
    const gather = drive.gather ?? 0
    const travel = 1 - .86 * gather
    const swing = (drive.swing ?? 0) * travel
    const curl = drive.walkCurl ?? 0
    const flexion = max(tuck, .27 * stroke * curl)
    const sprint = stroke ? MathUtils.smoothstep(run, .23, 1) : 0
    // Sample the moving support once, before either arm reacts on it.
    if (stroke) center.addVectors(arms[0]!.shoulder.v, arms[1]!.shoulder.v).multiplyScalar(.5)
    for (const a of arms) {
      // Passive tissue damping relative to the shoulder, plus a little
      // drag on the soft mitts. Gravity provides the restoring torque.
      for (const p of [a.elbow, a.wrist, a.pad]) {
        rel.subVectors(a.shoulder.v, p.v)
        p.v.addScaledVector(rel, h * (p === a.elbow ? 5.6 : 3.7))
        const drag = balance * (0.27 + 0.76 * run) * (1 - reach)
        p.v.x -= h * drag * (this.joint ? this.bellyVelocity.x : vx)
        p.v.z -= h * drag * (this.joint ? this.bellyVelocity.z : vz)
      }
      if (stroke) {
        // Catch the returning elbow while the paw still travels forward.
        // Measure both position and velocity relative to this shoulder so
        // a change of heading or a blocked step changes the arc immediately.
        const driveZ = -a.s * swing
        const reachZ = clamp((a.elbow.p.z - a.shoulder.p.z) * 4.2, -.98, .98)
        const lag = driveZ - reachZ
        const retreat = Math.tanh((a.shoulder.v.z - a.elbow.v.z) * .61)
        const returning = clamp(.53 * retreat - .63 * lag, 0, 1)
        const forward = max(0, reachZ)
        // Let the paw trail while the upper arm accelerates. The elbow
        // can then fold quickly without lifting the whole forward stroke.
        const lift = max(0, reachZ + .7 * Math.min(0, retreat))
        const catchUp = returning * MathUtils.smoothstep(reachZ, -.94, .31)
        const scoop = (.57 * lift + 2.58 * catchUp) * curl * travel * (1 - .07 * sprint)
        // Brake by shifting reach into the elbow. Let the arm open out
        // past the flank on the way back and drop low for the next step.
        const outside = max(0, -a.s * (drive.corner ?? 0))
        const transfer = 1.6 * gather * tuck
        const arc = driveZ * (driveZ > 0 ? 1.16 + .41 * sprint : .69 - .08 * sprint)
          + .04 * lag - .43 * returning - .33 * this.up.z + .48 * gather - transfer - .2 * outside
        const flare = .22 + .14 * run + .04 * (1 - driveZ * driveZ) + .34 * outside + .38 * returning
        const reach = .313 * cos(flare)
        const fold = .04 + .16 * outside + scoop + 1.08 * gather + transfer
        // Limit the target before it can wrap around the elbow.
        const forearmAngle = Math.min(2.58, arc + 1.43 * fold - .38 * lag)
        const weight = h * balance * stroke
        speed.lerpVectors(center, a.shoulder.v, 0.57)
        swingGoal.set(a.s * .313 * sin(flare), -reach * cos(arc), reach * sin(arc)).add(a.shoulder.p)
        swingArm(a.elbow, a.shoulder, swingGoal, speed, 800 + 1050 * sprint, 37 - 10 * sprint, weight)
        const inward = .2 * forward - .39 * returning + .12 * lag - .15 - .3 * outside
        const forearm = .247 * cos(inward)
        swingGoal.x -= a.s * .247 * sin(inward)
        swingGoal.y -= forearm * cos(forearmAngle)
        swingGoal.z += forearm * sin(forearmAngle)
        swingArm(a.wrist, a.shoulder, swingGoal, speed, 360 + 110 * run, 21.5, weight)
        const bendWeight = weight * (2 + .43 * returning + .58 * gather)
        bendArm(a.shoulder, a.elbow, a.wrist, this.right, fold, bendWeight, flexion)
      }
      if (jumpArms && jumpWeight && balance) {
        // Both elbows lift together. Drive the wrist about its moving
        // elbow so the paw sweeps forward, then hangs under the elbow.
        const { raise, flight } = jumpArms
        const weight = h * jumpWeight
        swingGoal.copy(a.shoulder.p)
          .addScaledVector(this.right, a.s * lerp(.133, .26, raise))
          .addScaledVector(this.up, lerp(-.281, .132, raise))
          .addScaledVector(this.forward, lerp(.075, -.015 - .145 * flight, raise))
        swingArm(a.elbow, a.shoulder, swingGoal, a.shoulder.v, 1920, 51, weight)
        swingGoal.copy(a.elbow.p)
          .addScaledVector(this.right, -a.s * .01)
          .addScaledVector(this.up, lerp(-.241, -.175 - .06 * flight, raise))
          .addScaledVector(this.forward, .17 - .12 * flight)
        swingArm(a.wrist, a.elbow, swingGoal, a.elbow.v, 1330, 38, weight)
      }
      if (drive.followThrough) {
        const weight = h * drive.followThrough
        // On braking the elbow comes back first. Keep the forearm
        // curled while the heavier end of the paw swings past it.
        const back = clamp(-this.up.z, 0, .2)
        const reach = .05 + .55 * back + .19 * tuck
        const fold = .16 + 2.1 * back + 2.46 * tuck
        bendArm(a.shoulder, a.elbow, a.wrist, this.right, fold, weight * (1.2 + 1.62 * tuck), tuck)
        restoreSwing(a.elbow, a.shoulder, this.forward, -.05 - .08 * tuck, weight)
        restoreSwing(a.wrist, a.shoulder, this.forward, reach, weight * (1 + .85 * tuck))
        restoreSwing(a.pad, a.shoulder, this.forward, 1.34 * reach, weight * .45)
      }
      // Near a sudden stop the elbow yields before the paw does.
      if (balance>0 && !spin) {
        const arm=line.subVectors(a.pad.p,a.shoulder.p)
        const out=clamp(1 + arm.dot(this.up) / .59,0,1)
        const pull = balance * out * out * (1 - .69 * jumpWeight) * (1 - reach)
        a.elbow.v.addScaledVector(this.up,-h*pull*9)
        a.wrist.v.addScaledVector(this.up,-h*pull*17)
        a.pad.v.addScaledVector(this.up,-h*pull*23)
        rel.subVectors(a.shoulder.v,a.pad.v)
        a.pad.v.addScaledVector(rel,h*pull*3.1)
      }
      if(brace>0){
        // Find purchase under the chest before transferring load to the
        // hind legs. The two paws keep their own lateral impact offsets.
        target.copy(this.shoulders).addScaledVector(this.right,a.s*.448)
        target.y=a.pad.radius
        target.z+=.037
        speed.set(0,0,0)
        a.pad.motor(target,speed,18*brace,.78,h)
        a.elbow.v.y+=h*brace*5.6
      }
      // The short wrist has a weak torsional rest direction along the
      // forearm. Its bend is still resolved by the end mass and contact.
      target.subVectors(a.wrist.p, a.elbow.p).multiplyScalar(0.344).add(a.wrist.p)
      a.pad.motor(target, a.wrist.v, 14 + 12 * stroke, .47 + .09 * stroke, h * (1 - reach))
      if (reach) {
        reachFor(a.shoulder, a.elbow, a.wrist, a.pad, a.s, this.reach.palms[a.s < 0 ? 0 : 1]!, h * reach)
      }
      if (this.combat.weight && reach < 1) {
        const weight = this.combat.arm(target, a.s) * (1 - reach)
        target.add(a.shoulder.p)
        reachFor(a.shoulder, a.elbow, a.wrist, a.pad, a.s, target, h * weight)
      }
    }
    for (const p of this.masses) p.move(h, 0.052 + 1.85 * (1 - balance))
    const budget = balance < 1 ? this.kinetic() : 0
    if (balance < 1) this.centre(this.centroid)
    const passes = this.joint && balance < 0.88 ? 10 : 6
    // Relax the minimum span during the return stroke and braking.
    // Jump flexion takes over as the walking drive fades.
    const fold = this.passenger ? .86 : max(jumpWeight, .78 * flexion, reach, this.combat.weight)
    for (let i = 0; i < passes; i++) this.solve(length, balance < 0.88, fold)
    if (balance < 1) {
      // One-sided angular limits and the floor cannot push the whole
      // loose body along the ground. Conserve horizontal momentum across
      // projection; contact friction is applied separately afterwards.
      const drift = this.centre(rel).sub(this.centroid)
      drift.y = 0
      for (const p of this.masses) p.p.addScaledVector(drift, balance - 1)
      // The wall supplies an external impulse. Restoring free-flight
      // momentum must not move the released joints back through it.
      this.projectWalls()
    }
    for (const p of this.masses) p.finish(h)
    if (balance < 1) {
      const energy = this.kinetic()
      if (energy > budget) {
        // Projecting out of overlapping volumes cannot add energy to
        // a ragdoll. Keep the separation, discard the artificial bounce.
        const k = balance + (1 - balance) * sqrt(budget / energy)
        for (const p of this.masses) p.v.multiplyScalar(k)
      }
    }
    this.basis()
    if (this.joint) {
      this.measureBellyVelocity(0.5 * bellyOffset * (1 - compression) / length)
      this.joint.locate(this)
      this.joint.orient(this)
      this.gaze.set(0, 0, 1).applyQuaternion(this.joint.rotation)
    }
  }
}
