import * as T from 'three'
import type { Floor } from './players'

// The supplied character pack rotates the world basis at the root. Local
// PHYS frames already use each skin bone's axes. Only distances need scaling.
export const inch = .0254
type Body = {
  bone: string; centers: number[]; radius: number; mass: number
  inertia: number; linear: number; angular: number
}
type Joint = {
  parent: number; child: number; a: number[]; b: number[]
  hinge: boolean; min: number; max: number; swing: number; friction: number
}
export type SkeletonSpec = { bodies: Body[]; joints: Joint[]; root: number }

const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
const offset = (a: number[], i = 0) => new T.Vector3().fromArray(a, i).multiplyScalar(inch)
const rotation = (a: number[]) => new T.Quaternion().fromArray(a, 4).normalize()

function segment(spec: Body, node: T.Bone) {
  const a = offset(spec.centers)
  const b = spec.centers.length === 3 ? a : offset(spec.centers, 3)
  const centre = a.clone().lerp(b, .5)
  const half = a.distanceTo(b) / 2
  const axis = new T.Quaternion()
  if (half) axis.setFromUnitVectors(Y, b.clone().sub(a).normalize())
  const inverse = axis.clone().invert()
  const p = node.getWorldPosition(new T.Vector3())
  const q = node.getWorldQuaternion(new T.Quaternion()).normalize()
  return {
    spec, node, centre, half, axis, inverse, radius: spec.radius * inch, p, q,
    startP: p.clone(), startQ: q.clone(), pads: [] as T.Vector3[],
  }
}
export type Segment = ReturnType<typeof segment>
export const padRadius = .064

// PHYS is shared by all uniforms. Preserve its pivots and masses and
// support the pouches that project beyond the torso with a few small
// contacts fitted to the actual skinned vertices at release.
export type Padding = { point: T.Vector3; bone: string }[]
export function fitOutfit(parts: Segment[], padding: Padding) {
  for (const { bone, point } of padding) {
    const part = parts.find(p => p.spec.bone === bone)!
    const pt = point.clone().sub(part.startP).applyQuaternion(part.startQ.clone().invert())
      .sub(part.centre).applyQuaternion(part.inverse)
    const normal = pt.clone()
    normal.y -= T.MathUtils.clamp(normal.y, -part.half, part.half)
    if (normal.length() < part.radius + .025) continue
    pt.addScaledVector(normal.normalize(), -padRadius - .012)
    if (!part.pads.some(p => p.distanceToSquared(pt) < .065 ** 2)) part.pads.push(pt)
  }
}

// Joint frames are bone-local, Jolt's anchors are relative to the centre
// of mass of its Y-aligned capsules. Both use radians.
export function anchor(part: Segment, frame: number[]) {
  const axis = part.inverse.clone().multiply(rotation(frame))
  return {
    point: offset(frame).sub(part.centre).applyQuaternion(part.inverse),
    twist: Z.clone().applyQuaternion(axis), normal: X.clone().applyQuaternion(axis),
  }
}

// Animation may intentionally exceed a physical limit (especially wrists
// holding a rifle). Project the relative rotation once, before enabling
// contacts, rather than making the solver correct it with a violent impulse.
function fit(parent: Segment, child: Segment, joint: Joint) {
  const a = parent.q.clone().multiply(rotation(joint.a))
  const b = rotation(joint.b)
  const delta = a.clone().invert().multiply(child.q).multiply(b).normalize()
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w)
  const twist = new T.Quaternion(0, 0, delta.z, delta.w).normalize()
  const angle = T.MathUtils.clamp(2 * Math.atan2(twist.z, twist.w), joint.min, joint.max)
  const swing = delta.multiply(twist.invert()).normalize()
  const arc = 2 * Math.acos(T.MathUtils.clamp(swing.w, -1, 1))
  if (joint.hinge) swing.identity()
  else if (arc > joint.swing) swing.slerp(new T.Quaternion(), 1 - joint.swing / arc)
  child.q.copy(a).multiply(swing).multiply(twist.setFromAxisAngle(Z, angle)).multiply(b.invert()).normalize()
  child.p.copy(parent.p).add(offset(joint.a).applyQuaternion(parent.q)).sub(offset(joint.b).applyQuaternion(child.q))
}

export function fitSkeleton(spec: SkeletonSpec, nodes: Map<string, T.Bone>, floor: Floor) {
  const parts = spec.bodies.map(s => segment(s, nodes.get(s.bone)!))
  const order = [parts[spec.root]!]
  for (const joint of spec.joints) {
    const child = parts[joint.child]!
    fit(parts[joint.parent]!, child, joint)
    order.push(child)
  }
  // Start with both capsule ends above the surface. Resolve the entire
  // articulated shape together, keeping the authored joint pivots coincident.
  let lift = 0
  for (const part of parts) {
    part.p.add(part.centre.clone().applyQuaternion(part.q))
    part.q.multiply(part.axis)
    const end = Y.clone().applyQuaternion(part.q)
    for (const sign of [-1, 1]) {
      const v = part.p.clone().addScaledVector(end, sign * part.half)
      lift = Math.max(lift, floor(v.x, v.z) + part.radius - v.y)
    }
  }
  if (lift > 0) for (const part of parts) part.p.y += lift
  return { parts, order }
}

type Dropped = { position: T.Vector3; q: T.Quaternion; half: T.Vector3; axis: number }

// Set physical bones parent first. Preserve all authored non-physical
// descendants (fingers, twist and accessory bones) and never scale a joint.
export function skinPose(order: Segment[], shadow: T.InstancedMesh, floor: Floor) {
  const inverse = new T.Matrix4(), local = new T.Matrix4()
  const parent = new T.Quaternion(), world = new T.Quaternion(), v = new T.Vector3()
  const patch = new T.Matrix4(), color = new T.Color()
  // requestAnimationFrame can predate the WebSocket event that occurred
  // during this frame. Give the camera a valid focus before the first tick.
  const centre = order[0]!.p.clone().lerp(order.find(p => p.spec.bone === 'spine_2')!.p, .57)
  // Blend out only the initial animation-to-constraint error. Blending
  // against a fixed pose instead erases the first 100 ms of the hit and
  // makes the head and torso race to catch up on the following frame.
  for (const part of order) {
    world.copy(part.q).multiply(part.inverse)
    v.copy(part.centre).applyQuaternion(world).negate().add(part.p)
    part.startP.sub(v).applyQuaternion(world.invert())
    part.startQ.premultiply(world).normalize()
  }
  const correction = new T.Quaternion(), origin = new T.Vector3()
  shadow.position.set(0, 0, 0)
  shadow.scale.set(1, 1, 1)
  shadow.updateWorldMatrix(true, false)
  inverse.copy(shadow.matrixWorld).invert()
  function apply(time: number, drops: Dropped[]) {
    const blend = T.MathUtils.smoothstep(time, 0, 6 / 64)
    shadow.count = 0
    centre.set(0, 0, 0)
    for (const part of order) {
      const { node, q, p, spec, radius, half } = part
      world.copy(q).multiply(part.inverse)
      v.copy(part.centre).applyQuaternion(world).negate().add(p)
      if (blend < 1) {
        v.addScaledVector(origin.copy(part.startP).applyQuaternion(world), 1 - blend)
        world.multiply(correction.identity().slerp(part.startQ, 1 - blend))
      }
      const base = node.parent!
      base.updateWorldMatrix(true, false)
      local.copy(base.matrixWorld).invert()
      parent.setFromRotationMatrix(local)
      node.position.copy(v).applyMatrix4(local)
      node.quaternion.copy(parent).multiply(world).normalize()
      const y = floor(p.x, p.z)
      let gap = Math.max(0, p.y - radius - half * Math.abs(1 - 2 * (q.x * q.x + q.z * q.z)) - y)
      for (const pt of part.pads) {
        v.copy(pt).applyQuaternion(q).add(p)
        gap = Math.min(gap, Math.max(0, v.y - padRadius - floor(v.x, v.z)))
      }
      if (spec.bone === 'pelvis' || spec.bone === 'spine_2') {
        centre.addScaledVector(p, spec.bone === 'pelvis' ? .43 : .57)
      }
      if (gap > .62) continue
      v.set(p.x, y + .017, p.z).applyMatrix4(inverse)
      const size = radius * 5 + half * 1.8 + gap * .7
      shadow.setMatrixAt(shadow.count, patch.makeScale(size, 1, size).setPosition(v))
      shadow.setColorAt(shadow.count++, color.setScalar(.41 / (1 + 10 * gap)))
    }
    // Project each prop's longest axis onto the pavement and reuse the
    // actor's instanced contact pass. The weapon can land metres away.
    for (const { position: p, q, half, axis } of drops) {
      const y = floor(p.x, p.z)
      v.copy(Y).applyQuaternion(world.copy(q).invert())
      const bottom = p.y - Math.abs(v.x) * half.x - Math.abs(v.y) * half.y - Math.abs(v.z) * half.z
      const gap = Math.max(0, bottom - y)
      if (gap > .42) continue
      v.setScalar(0).setComponent(axis, 1).applyQuaternion(q).setY(0)
      const length = v.length() * half.getComponent(axis)
      const width = .16 + Math.min(half.x, half.y, half.z) * 3 + gap
      patch.makeRotationY(Math.atan2(-v.z, v.x))
        .scale(v.set(width + length * 3.8, 1, width)).setPosition(p.x, y + .014, p.z).premultiply(inverse)
      shadow.setMatrixAt(shadow.count, patch)
      shadow.setColorAt(shadow.count++, color.setScalar(.42 / (1 + 16 * gap)))
    }
    shadow.instanceMatrix.needsUpdate = true
    shadow.instanceColor!.needsUpdate = true
  }
  return { centre, apply }
}
