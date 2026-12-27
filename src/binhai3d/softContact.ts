import * as T from 'three'
import type { bindStudent } from './plushSkin'

type Joints = ReturnType<typeof bindStudent>
const { max, min, asin } = Math
const { clamp, smoothstep } = T.MathUtils

// The mass model has simple collision volumes. Measure the actual lowest
// point of each soft part too: a rabbit's bent ear and a long ringed tail
// can touch the ground while their joints are still well clear of it.
const hulls = new WeakMap<T.BufferGeometry, { regular: Uint32Array; full: Uint32Array }>()
function probes(geo: T.BufferGeometry) {
  const cached = hulls.get(geo)
  if (cached) return cached
  const pos = geo.getAttribute('position'),
    surface = geo.getAttribute('plushSurface')
  const result: number[] = []
  const extra: number[] = []
  // Sample the skin and the tips of the pile. Neighbouring fibres are
  // stratified by surface area. Their roots need no second contact test.
  let fur = 0
  for (let i = 0; i < pos.count; i++) {
    if (surface.getX(i) > 1 && surface.getX(i) < 1.5) {
      if ((fur++ & 3) === 0) result.push(i)
      else extra.push(i)
    } else if (i % 7 === 0) result.push(i)
  }
  // Keep one buffer. Walking uses the sparse prefix. On release the
  // feet, wrists and ears can all roll onto the unsampled side.
  const full = new Uint32Array(result.length + extra.length)
  full.set(result)
  full.set(extra, result.length)
  const ids = { regular: full.subarray(0, result.length), full }
  hulls.set(geo, ids)
  return ids
}

export function softContact(joints: Joints, pads: T.Vector3[]) {
  const { torso, head, tail, neck, sides, skin } = joints
  const { bones, boneInverses } = skin.skeleton
  const geo = skin.geometry
  const pos = geo.getAttribute('position').array
  const weights = geo.getAttribute('skinWeight').array,
    indices = geo.getAttribute('skinIndex').array
  const samples = probes(geo)
  // Group by the joint at the base of a branch. All math is relative to
  // campus ground at the actor's feet, irrespective of world scale or yaw.
  const groups = [torso, head, tail, ...sides.flatMap((l) => [l.arm, l.leg, l.ear])]
  const branch = bones.map((b) => {
    let node: T.Object3D = b
    while (node.parent && !groups.includes(node as T.Bone)) node = node.parent
    return groups.indexOf(node as T.Bone)
  })
  const parent = bones.map((b) => bones.indexOf(b.parent as T.Bone))
  const objects = bones.map(() => new T.Matrix4())
  const matrices = bones.map(() => new T.Matrix4())
  const best = new Float32Array(groups.length)
  const index = new Uint32Array(groups.length)
  const above = new T.Vector3(0, 1, 0),
    localUp = new T.Vector3()
  const normal = new T.Vector3(),
    offset = new T.Vector3(),
    world = new T.Vector3()
  const q = new T.Quaternion(),
    parentFrame = new T.Matrix4()
  function scan(ids: Uint32Array) {
    for (let j = 0; j < bones.length; j++) {
      const b = bones[j]!,
        m = objects[j]!,
        k = parent[j]!
      m.compose(b.position, b.quaternion, b.scale)
      if (k >= 0) m.premultiply(objects[k]!)
      matrices[j]!.multiplyMatrices(m, boneInverses[j]!)
    }
    best.fill(0.01)
    for (const i of ids) {
      const j = i * 4,
        k = i * 3
      const x = pos[k]!,
        y = pos[k + 1]!,
        z = pos[k + 2]!
      // Use all four weights for height, including the far ankle on
      // a shared underside. The first two slots identify the contact.
      let h = 0
      for (let n = j; n < j + 4; ++n) {
        const w = weights[n]!
        if (!w) continue
        const e = matrices[indices[n]!]!.elements
        h += (e[1] * x + e[5] * y + e[9] * z + e[13]) * (w / 255)
      }
      const part = branch[indices[weights[j]! >= 128 ? j : j + 1]!]!
      if (h < best[part]!) {
        best[part] = h
        index[part] = i
      }
    }
  }
  function shift(b: T.Bone, h: number) {
    if (Math.abs(h) < 1e-6) return
    const p = parent[bones.indexOf(b)]!
    if (p < 0) b.position.y += h
    else {
      // World up in the parent frame, including any squash of the belly.
      const e = parentFrame.copy(objects[p]!).invert().elements
      localUp.set(e[4], e[5], e[6])
      b.position.addScaledVector(localUp, h)
    }
  }
  // Tilt a free appendage out of the floor about its own attachment.
  function fold(part: number, pivot = groups[part]!, limit = 1.4) {
    const h = best[part]!
    if (h >= -0.002) return
    const b = pivot,
      k = bones.indexOf(b),
      i = index[part]!
    const w = weights[4 * i]! / 255
    world.fromArray(pos, 3 * i)
    offset
      .copy(world)
      .applyMatrix4(matrices[indices[4 * i]!]!)
      .multiplyScalar(w)
      .addScaledVector(world.applyMatrix4(matrices[indices[4 * i + 1]!]!), 1 - w)
    offset.sub(world.setFromMatrixPosition(objects[k]!))
    const length = max(0.0001, offset.length())
    const angle = asin(clamp((0.009 - world.y) / length, -1, 1)) - asin(clamp(offset.y / length, -1, 1))
    normal.crossVectors(offset, above)
    if (normal.lengthSq() < 0.0001 || angle <= 0) return
    parentFrame.extractRotation(objects[parent[k]!]!)
    normal.normalize().applyQuaternion(q.setFromRotationMatrix(parentFrame).normalize().invert())
    // Close to the dock the contact normal can swap sides of the
    // cylinder in a single frame. Prefer compression over a long lever.
    const leverage = part === 2 ? smoothstep(length, .24, .47) : 1
    b.quaternion.premultiply(q.setFromAxisAngle(normal, leverage * min(limit, angle)))
  }
  return (refit: (index: number) => void, released = false) => {
    const ids = released ? samples.full : samples.regular
    scan(ids)
    if (best[1]! < -0.002) {
      // Let the muzzle roll away from the ground at its real pivot
      // before using a vertical correction for the whole body.
      fold(1, neck, 0.57)
      joints.fitCollar()
      scan(ids)
    }
    if (best[2]! < 0 || best[5]! < 0 || best[8]! < 0) {
      if (joints.longTail) fold(2)
      // A shared ear root cannot slide independently across the scalp.
      // Fold the loaded joints, then compress the ear along its own axis.
      sides.forEach(({ ear, earTip }, i) => {
        const slot = 5 + 3 * i
        const depth = max(0, -best[slot]!)
        if (depth < 0.002) return
        fold(slot, ear, 0.3)
        const tip = indices[4 * index[slot]! + 1]!
        if (bones[tip] === earTip) fold(slot, earTip, 0.32)
        ear.scale.y = 1 - min(0.26, 2 * depth)
      })
      scan(ids)
      // Let the neck yield to the lower ear before lifting the torso.
      const lowEar = best[5]! < best[8]! ? 5 : 8
      if (best[lowEar]! < min(best[1]!, -0.002)) {
        fold(lowEar, neck, 0.18)
        joints.fitCollar()
        scan(ids)
      }
    }
    if (best[2]! < -0.002) {
      // The length has swung clear but the thick base can still be
      // trapped under the rump. Flatten the pile along the ground
      // normal in the tail frame without moving its attachment.
      const e = objects[bones.indexOf(tail)]!.elements
      localUp.set(e[1], e[5], e[9]).normalize()
      const amount = min(.62, -best[2]! * 3.2)
      tail.scale.setScalar(1).addScaledVector(localUp.multiply(localUp), -amount)
      scan(ids)
    }
    // Resolve any remaining contact through the whole trunk. Ears, the
    // muzzle and the tail must never slide away from their sockets.
    const low = min(best[1]!, best[2]!, best[5]!, best[8]!)
    const trunk = max(0, 0.004 - best[0]!, 0.003 - low)
    shift(torso, trunk)
    sides.forEach((limb, i) => {
      const arm = 3 + 3 * i
      shift(limb.arm, max(-trunk * 0.68, 0.004 - best[arm]! - trunk))
      const foot = max(0, 0.003 - best[arm + 1]!)
      // A sewn thigh follows the lifted pelvis, even when the sole was
      // already clear. Resolve the distance to the corrected contact point.
      pads[i]!.y += foot
      if (foot || trunk) refit(i)
    })
  }
}
