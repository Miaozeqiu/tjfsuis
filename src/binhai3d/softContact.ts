import * as T from 'three'
import type { bindStudent } from './plushSkin'
import type { ContactPlane } from './ragdoll'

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
  const best = new Float64Array(groups.length)
  const index = new Uint32Array(groups.length)
  const above = new T.Vector3(0, 1, 0),
    localUp = new T.Vector3()
  const normal = new T.Vector3(),
    offset = new T.Vector3(),
    world = new T.Vector3()
  const q = new T.Quaternion(),
    parentFrame = new T.Matrix4()
  // All nearby surfaces share one skinned pose. Only the flat-floor
  // solver needs the denser set of tips, and only their Y coordinates.
  // Allow for the unmeasured fibres between successive skin probes.
  const pile = .015
  let vertices: Float32Array | undefined
  let bottom = 0, radius = 0
  function scan(ids: Uint32Array, points?: Float32Array) {
    for (let j = 0; j < bones.length; j++) {
      const b = bones[j]!,
        m = objects[j]!,
        k = parent[j]!
      m.compose(b.position, b.quaternion, b.scale)
      if (k >= 0) m.premultiply(objects[k]!)
      matrices[j]!.multiplyMatrices(m, boneInverses[j]!)
    }
    best.fill(0.01)
    bottom = Infinity
    let cursor = 0, squared = 0
    for (const i of ids) {
      const j = i * 4,
        k = i * 3
      const x = pos[k]!,
        y = pos[k + 1]!,
        z = pos[k + 2]!
      // Use all four weights for height, including the far ankle on
      // a shared underside. The first two slots identify the contact.
      let h = 0, u = 0, v = 0
      for (let n = j; n < j + 4; ++n) {
        const w = weights[n]!
        if (!w) continue
        const e = matrices[indices[n]!]!.elements
        h += (e[1] * x + e[5] * y + e[9] * z + e[13]) * (w / 255)
        if (points) {
          u += (e[0] * x + e[4] * y + e[8] * z + e[12]) * (w / 255)
          v += (e[2] * x + e[6] * y + e[10] * z + e[14]) * (w / 255)
        }
      }
      const part = branch[indices[weights[j]! >= 128 ? j : j + 1]!]!
      if (points) {
        points[cursor++] = u
        points[cursor++] = h
        points[cursor++] = v
        points[cursor++] = part
        bottom = min(bottom, h)
        squared = max(squared, u * u + v * v)
      } else if (h < best[part]!) {
        best[part] = h
        index[part] = i
      }
    }
    radius = Math.sqrt(squared)
  }

  function project() {
    vertices ??= new Float32Array(samples.regular.length * 4)
    scan(samples.regular, vertices)
  }
  function measure(wall?: ContactPlane, steps?: ContactPlane[]) {
    best.fill(pile)
    const p = vertices!
    for (let i = 0; i < p.length; i += 4) {
      const h = p[i + 1]!
      let clearance = Infinity
      if (wall) {
        if (h > wall.top + pile) continue
        clearance = wall.x * p[i]! + wall.z * p[i + 2]! + wall.gap
      } else if (steps && h < .48) {
        for (const step of steps) {
          const gap = step.gap + step.x * p[i]! + step.z * p[i + 2]!
          // The 78 mm bevel drops at 45°. Use a smaller inset so even
          // the largest actor still clears the lip between sample points.
          if (gap < .09) clearance = min(clearance, h - step.top + max(0, gap + .058))
        }
      }
      const part = p[i + 3]!
      if (clearance < best[part]!) {
        best[part] = clearance
        index[part] = samples.regular[i / 4]!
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
  // Tilt a free appendage out of a contact plane about its attachment.
  function fold(part: number, pivot = groups[part]!, limit = 1.4, axis = above, gap = 0) {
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
    const angle = asin(clamp((.009 - gap - world.dot(axis)) / length, -1, 1)) -
      asin(clamp(offset.dot(axis) / length, -1, 1))
    normal.crossVectors(offset, axis)
    if (normal.lengthSq() < 0.0001 || angle <= 0) return
    parentFrame.extractRotation(objects[parent[k]!]!)
    normal.normalize().applyQuaternion(q.setFromRotationMatrix(parentFrame).normalize().invert())
    // Close to the dock the contact normal can swap sides of the
    // cylinder in a single frame. Prefer compression over a long lever.
    const leverage = part === 2 ? smoothstep(length, .24, .47) : 1
    b.quaternion.premultiply(q.setFromAxisAngle(normal, leverage * min(limit, angle)))
  }
  function floor(refit: (index: number) => void, released = false) {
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

  const inward = new T.Vector3()
  function translate(axis: T.Vector3, amount: number) {
    torso.position.addScaledVector(axis, amount)
    for (let i = 0; i < sides.length; i++) {
      sides[i]!.leg.position.addScaledVector(axis, amount)
      pads[i]!.addScaledVector(axis, amount)
    }
  }

  function contact(planes: ContactPlane[], steps: ContactPlane[], refit: (index: number) => void) {
    if (!planes.length && !steps.length) return
    project()
    let changed = false
    for (const wall of planes) {
      // The solver constrains joint centres. Check the sewn silhouette
      // after ear flex, wrist roll, attacks and the neck spring too.
      if (changed) {
        project()
        changed = false
      }
      if (wall.gap > radius + pile || wall.top + pile < bottom) continue
      measure(wall)
      const gap = min(...best)
      if (gap >= pile) continue
      inward.set(wall.x, 0, wall.z)
      if (gap < -.002) {
        if (joints.longTail) fold(2, tail, 1.3, inward, wall.gap)
        for (let i = 0; i < sides.length; i++) {
          const { ear, arm } = sides[i]!
          const part = 3 + 3 * i
          fold(part, arm, .33, inward, wall.gap)
          fold(part + 2, ear, .54, inward, wall.gap)
        }
        if (best[1]! < -.002) {
          fold(1, neck, .23, inward, wall.gap)
          joints.fitCollar()
        }
        project()
        measure(wall)
        if (!steps.length && bottom < 0) {
          translate(above, -bottom)
          changed = true
        }
      }
      // Move the three root bones together to preserve the stitched pelvis.
      const amount = pile - min(...best)
      if (amount > 0) {
        translate(inward, amount)
        changed = true
      }
    }
    if (!steps.length) return
    // Recheck the underside against the stone, including the lowered
    // wrist and a loose foot after a fall. Leave the road-side pad alone.
    if (changed) project()
    measure(undefined, steps)
    const trunk = max(0, pile - min(best[0]!, best[1]!, best[2]!, best[5]!, best[8]!))
    shift(torso, trunk)
    for (let i = 0; i < sides.length; i++) {
      const arm = 3 + i * 3
      shift(sides[i]!.arm, max(0, pile - best[arm]! - trunk))
      const foot = max(0, pile - best[arm + 1]!)
      pads[i]!.y += foot
      if (foot || trunk) refit(i)
    }
  }
  return { floor, contact }
}
