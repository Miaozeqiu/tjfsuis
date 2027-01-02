import * as T from 'three'
import { contains } from '../binhai3d/footprint'
import type { Footprint } from '../binhai3d/model'
import { utility, weapons } from '../real3d/arsenal'
import type { Defeat } from './defeat'
import type { Floor } from './players'
import type { Pose } from './protocol'

// A local visual simulation. Nothing from the ragdoll is sent back to the
// room or used for hit detection. Both rigs keep their original skin/bind.
export type FallRig = {
  pelvis: T.Bone
  chest: T.Bone
  neck: T.Bone
  head?: T.Bone
  legs: T.Bone[][]
  arms: T.Bone[][]
  padding?: { point: T.Vector3; upper: boolean }[]
}
type Particle = {
  p: T.Vector3
  old: T.Vector3
  rest: T.Vector3
  radius: number
  ground: number
  mobility: number
}
type Link = { a: Particle; b: Particle; low: number; high: number; slack: number }
type Knee = { start: Particle; hinge: Particle; wrist: Particle; outward: T.Vector3 }
type Bend = { bone: T.Bone; end: Particle; axis: T.Vector3; original: T.Quaternion }
const step = 1 / 80

export function ragdoll(
  pose: Pose, hit: Defeat, rig: FallRig, shadow: T.InstancedMesh, floor: Floor, obstacles: Footprint[],
) {
  const particles: Particle[] = [], torso: Particle[] = [], links: Link[] = [], bends: Bend[] = []
  const { dx, dz, headshot } = hit
  const gun = weapons[hit.weapon]
  const scale = hit.weapon >= utility.id ? 1.56 : gun?.group === 'sniper' ? 1.32 : gun?.slot === 2 ? .78 : 1
  const side = ((pose.id * 17 + pose.life * 37) % 13 - 6) * .1
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw)
  // Small off-centre impacts keep a pack or two knees from balancing
  // upright. Derive the torque from the life, not the render frame.
  const roll = (side < 0 ? -1 : 1) * (.53 + Math.abs(side) * .52)
  const walls = obstacles.filter(b => contains(b, pose.x, pose.z, 6) && !contains(b, pose.x, pose.z))
    .map(b => ({ ...b, c: Math.cos(b.yaw ?? 0), s: Math.sin(b.yaw ?? 0) }))
  const centre = new T.Vector3(), spin = new T.Vector3(), v = new T.Vector3(), d = new T.Vector3()
  const rotation = new T.Quaternion(), q = new T.Quaternion()
  function point(bone: T.Bone | T.Vector3, radius: number, push: number, lift: number, lateral = 0) {
    const p = bone instanceof T.Vector3 ? bone : bone.getWorldPosition(new T.Vector3())
    const drift = side * push * .28
    const speed = new T.Vector3(
      hit.vx * .46 + dx * push * scale - dz * drift - c * lateral,
      hit.vy + lift,
      hit.vz * .46 + dz * push * scale + dx * drift - s * lateral,
    )
    const part = {
      p, old: p.clone().addScaledVector(speed, -step), rest: p.clone(),
      radius, ground: floor(p.x, p.z), mobility: 1,
    }
    particles.push(part)
    return part
  }
  function core(bone: T.Bone | T.Vector3, r: number, push: number, lift: number) {
    const a = point(bone, r, push, lift, roll * (push - .6) * .49)
    torso.push(a)
    centre.add(a.p)
    return a
  }
  function limit(a: Particle, b: Particle, low: number, high = Infinity) {
    const slack = Math.max(0, low - a.p.distanceTo(b.p))
    links.push({ a, b, low, high, slack })
  }
  function joint(bone: T.Bone, a: Particle, b: Particle) {
    const length = a.p.distanceTo(b.p)
    limit(a, b, length, length)
    const axis = b.p.clone().sub(a.p).normalize()
      .applyQuaternion(bone.parent!.getWorldQuaternion(q).invert())
    bends.push({ bone, end: b, axis, original: bone.quaternion.clone() })
    return length
  }
  const pelvis = core(rig.pelvis, .207, headshot ? .25 : .8, -.45)
  const chest = core(rig.chest, .238, headshot ? 2.1 : 1.85, headshot ? .32 : -.15)
  const neck = core(rig.neck, .166, headshot ? 3.8 : 1.54, headshot ? .75 : -.26)
  const head = rig.head ? point(rig.head, .171, headshot ? 6.4 : .94, headshot ? 1.15 : -.4) : neck
  for (const pad of rig.padding ?? []) {
    const pivot = pad.upper ? chest : pelvis
    const p = pad.point.addScaledVector(d.subVectors(pivot.p, pad.point).normalize(), .083)
    core(p, .076, pad.upper ? (headshot ? 2.88 : 1.67) : .44, pad.upper ? .13 : -.3)
  }
  if (rig.head) {
    joint(rig.neck, neck, head)
    limit(chest, head, chest.p.distanceTo(head.p) * .92)
  }
  const legs: Knee[] = [], elbows: Particle[] = [], hands: Particle[] = []
  function limb(bones: T.Bone[], sign: number, arm: boolean) {
    const [base, middle, tip, end] = bones
    if (!base || !middle || !tip) return
    const start = core(base, arm ? .136 : .154, arm ? (headshot ? 2.74 : 1.48) : .46, arm ? .2 : -.44)
    const hinge = point(middle, arm ? .11 : .12, arm ? .87 : -.5, -.72, sign * (arm ? 1.29 : .32))
    const wrist = point(tip, arm ? .09 : .11, arm ? .12 : -1.14, arm ? -.67 : .09, sign * (arm ? 1.82 : .28))
    hinge.mobility = arm ? 2.2 : 1.35
    wrist.mobility = arm ? 3.5 : 1.9
    const span = joint(base, start, hinge) + joint(middle, hinge, wrist)
    // A small bend at full extension avoids the straight-limb singularity.
    limit(start, wrist, span * (arm ? .32 : .44), span * .997)
    if (end) {
      const toe = point(end, arm ? .081 : .078, arm ? .05 : -1.18, -.33, sign * .6)
      toe.mobility = arm ? 4 : 2
      joint(tip, wrist, toe)
      const reach = hinge.p.distanceTo(toe.p)
      limit(hinge, toe, reach * .87, reach * 1.15)
    }
    if (arm) {
      elbows.push(hinge)
      hands.push(wrist)
      limit(hinge, chest, .295)
      limit(wrist, head, .245)
      limit(wrist, chest, .315)
      limit(wrist, pelvis, .295)
    } else {
      const outward = new T.Vector3(s - c * sign * .35, 0, -c - s * sign * .35).normalize()
      legs.push({ start, hinge, wrist, outward })
      limit(hinge, chest, .58)
      limit(hinge, neck, .75)
      limit(wrist, neck, 1.04)
    }
  }
  rig.legs.forEach((leg, i) => limb(leg, i ? -1 : 1, false))
  rig.arms.forEach((arm, i) => limb(arm, i ? -1 : 1, true))
  if (legs.length === 2) {
    limit(legs[0]!.hinge, legs[1]!.hinge, .215, .68)
    limit(legs[0]!.wrist, legs[1]!.wrist, .175, .92)
  }
  if (elbows.length === 2) {
    limit(elbows[0]!, elbows[1]!, .39)
    limit(hands[0]!, hands[1]!, .27)
  }
  centre.multiplyScalar(1 / torso.length)
  for (const a of torso) a.rest.sub(centre)
  const parent = rig.pelvis.parent!
  const origin = parent.matrixWorld.clone().invert()
  const inverse = parent.getWorldQuaternion(new T.Quaternion()).invert()
  const start = rig.pelvis.getWorldQuaternion(new T.Quaternion())
  const shadowSpace = shadow.parent!.matrixWorld.clone().invert()
  const patch = new T.Matrix4(), ink = new T.Color()
  const contacts = [pelvis, chest, head, ...elbows, ...hands]
  for (const leg of legs) contacts.push(leg.hinge, leg.wrist)
  shadow.position.setScalar(0)
  shadow.scale.setScalar(1)

  // Shape matching preserves the shoulder/hip frame without stretching
  // the spine. Refine last step's rigid rotation with the angular residual.
  function fit() {
    centre.set(0, 0, 0)
    for (const a of torso) centre.add(a.p)
    centre.multiplyScalar(1 / torso.length)
    spin.set(0, 0, 0)
    let norm = 0
    for (const a of torso) {
      v.copy(a.rest).applyQuaternion(rotation)
      d.subVectors(a.p, centre)
      norm += v.dot(d)
      spin.add(v.cross(d))
    }
    const size = spin.length()
    if (size > .000001) {
      const angle = Math.min(.32, size / Math.max(.01, norm))
      rotation.premultiply(q.setFromAxisAngle(spin.multiplyScalar(1 / size), angle)).normalize()
    }
    for (const a of torso) a.p.copy(a.rest).applyQuaternion(rotation).add(centre)
  }

  function contact(a: Particle, last: boolean) {
    const { p, old, radius } = a
    for (const b of walls) {
      if (p.y - radius >= b.h) continue
      const x = p.x - b.x, z = p.z - b.z
      const u = x * b.c - z * b.s, w = x * b.s + z * b.c
      const du = b.w * .5 + radius - Math.abs(u), dw = b.d * .5 + radius - Math.abs(w)
      if (du <= 0 || dw <= 0) continue
      const mx = du < dw ? Math.sign(u || 1) * du : 0
      const mz = du < dw ? 0 : Math.sign(w || 1) * dw
      p.x += mx * b.c + mz * b.s
      p.z += mz * b.c - mx * b.s
    }
    const y = a.ground + radius
    if (p.y > y) return
    p.y = y
    if (last) {
      const friction = .33 / a.mobility
      old.x += (p.x - old.x) * friction
      old.z += (p.z - old.z) * friction
      old.y = y + Math.min(.012, Math.max(0, old.y - y - .014) * .12)
    }
  }
  function simulate() {
    const age = integrated * step
    const tilt = T.MathUtils.smoothstep(neck.p.y - pelvis.p.y, .085, .23)
    const settle = landed === undefined ? 0 : T.MathUtils.smoothstep(age - landed, .31 + .42 * tilt, .87 + .42 * tilt)
    const damping = .99 - settle * .64
    for (const a of particles) {
      v.subVectors(a.p, a.old).multiplyScalar(damping).clampLength(0, .124)
      a.old.copy(a.p)
      a.p.add(v)
      a.p.y -= (a === head || a === neck ? 18.5 : 13.5) * step * step
      a.ground = floor(a.p.x, a.p.z)
    }
    // As the pelvis takes weight, a limp body tips onto one shoulder.
    // Apply torque only while the torso is upright and allow walls and
    // steps to arrest the fall. There is no target animation or end pose.
    const load = (1 - settle) * tilt * (1 - T.MathUtils.smoothstep(pelvis.p.y - pelvis.ground, .44, .69))
    if (load > 0) {
      d.subVectors(neck.p, pelvis.p)
      const lean = Math.sign((d.x * dz - d.z * dx) || roll)
      v.set(d.x + dz * lean * .17, 0, d.z - dx * lean * .17).normalize()
      v.y = -.8
      v.multiplyScalar(load * step * step * 23)
      chest.p.add(v)
      neck.p.add(v)
      pelvis.p.sub(v)
      for (const leg of legs) leg.start.p.addScaledVector(v, -.5)
    }
    // Let a crouching pose unfold over time instead of projecting it
    // straight to a standing pose on the first simulation step.
    const relax = 1 - T.MathUtils.smoothstep(integrated, 0, 21)
    for (let i = 0; i < 5; i++) {
      for (const link of links) {
        const { a, b, high } = link
        const low = link.low - link.slack * relax
        d.subVectors(b.p, a.p)
        const length = d.length()
        if (length < .000001 || (length >= low && length <= high)) continue
        const delta = (1 - (length < low ? low : high) / length) / (a.mobility + b.mobility)
        a.p.addScaledVector(d, delta * a.mobility)
        b.p.addScaledVector(d, -delta * b.mobility)
      }
      // Limit backward knee bends in the rotating body frame. The pole
      // can still move sideways when the leg slides along a wall.
      for (const { start, hinge, wrist, outward } of legs) {
        v.subVectors(wrist.p, start.p).normalize()
        d.copy(outward).applyQuaternion(rotation)
        d.addScaledVector(v, -d.dot(v))
        if (d.lengthSq() < .04) continue
        d.normalize()
        const projection = v.subVectors(hinge.p, start.p).dot(d)
        if (projection < -.012) {
          const amount = Math.min(.012, (-.012 - projection) * .28)
          hinge.p.addScaledVector(d, amount)
          wrist.p.addScaledVector(d, -amount * .5)
          start.p.addScaledVector(d, -amount * .5)
        }
      }
      fit()
      for (const a of particles) contact(a, i === 4)
    }
  }

  function poseBones() {
    rig.pelvis.position.copy(pelvis.p).applyMatrix4(origin)
    rig.pelvis.quaternion.copy(inverse).multiply(rotation).multiply(start)
    // Apply only rotations below the pelvis. The animated twist bones,
    // fingers and equipment keep their local transforms and parent lengths.
    for (const { bone, axis, end, original } of bends) {
      bone.getWorldPosition(v)
      d.subVectors(end.p, v).normalize().applyQuaternion(bone.parent!.getWorldQuaternion(q).invert())
      bone.quaternion.setFromUnitVectors(axis, d).multiply(original)
    }
    shadow.count = 0
    for (const a of contacts) {
      const gap = Math.max(0, a.p.y - a.radius - a.ground)
      if (gap > .65) continue
      const width = a.radius * 5.2 + gap * .72
      const density = .44 / (1 + 11 * gap)
      v.set(a.p.x, a.ground + .018, a.p.z).applyMatrix4(shadowSpace)
      shadow.setMatrixAt(shadow.count, patch.makeScale(width, 1, width).setPosition(v))
      shadow.setColorAt(shadow.count++, ink.setScalar(density))
    }
    shadow.instanceMatrix.needsUpdate = true
    shadow.instanceColor!.needsUpdate = true
  }
  let integrated = 0, still = 0, landed: number | undefined
  return {
    centre,
    get landed() { return landed },
    advance(age: number) {
      const steps = Math.min(195, Math.floor(Math.max(0, age) / step))
      if (steps <= integrated || still >= 12) return false
      while (integrated < steps && still < 12) {
        simulate()
        integrated++
        if (landed === undefined && (torso.some(a => a.p.y - a.ground < a.radius + .025)
          || (pelvis.p.y - pelvis.ground < .53 && legs.some(l => l.hinge.p.y - l.hinge.ground < .14))))
          landed = integrated * step
        // Stop residual constraint creep once supported. Require a whole
        // quiet interval so the first bounce cannot put a limb to sleep.
        const resting = landed === undefined ? 0 : integrated * step - landed
        const threshold = .000006 + .000022 * T.MathUtils.smoothstep(resting, .68, 1.2)
        if (resting > .33 && particles.every(a => a.p.distanceToSquared(a.old) < threshold))
          still++
        else still = 0
      }
      poseBones()
      return true
    },
  }
}
