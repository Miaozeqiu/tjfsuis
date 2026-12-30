import * as T from 'three'
import type { Footprint } from '../binhai3d/model'
import { dorms } from '../campus/binhaiPlan'

type Blocker = T.Box3 & { continuous?: boolean }

// Only enclosed, opaque volumes can hide another object. The walkable
// footprint alone isn't sufficient (for example, the open tennis hall).
export function masonry(scene: T.Scene, blocks: Footprint[]) {
  const solids: Blocker[] = []
  for (const b of blocks) {
    if (b.x === 0 && b.z === 0 && b.w === 70) {
      // The centre door is open. The hall runs all the way to the
      // marble wall at z = -7.34. Preserve that sightline in both directions.
      const top = b.h - 1
      const rear: Blocker = new T.Box3(new T.Vector3(-34, 0.045, -8.3), new T.Vector3(34, top, -7.6))
      rear.continuous = true
      solids.push(
        rear,
        new T.Box3(new T.Vector3(-34, 0.045, -8), new T.Vector3(-10, top, 8)),
        new T.Box3(new T.Vector3(10, 0.045, -8), new T.Vector3(34, top, 8)),
        new T.Box3(new T.Vector3(-34, 5.1, -8), new T.Vector3(34, top, 8)),
      )
      continue
    }
    // Only the central library block is continuous. Through the stepped
    // returns of the two north wings the rear elevation is still visible.
    const axis = (Math.abs(b.x) === 34 && b.z === 19 && b.w === 20) || (b.x === 0 && b.z === -57 && b.d === 18)
    // Stay inside the recessed balconies and below the stepped top floor.
    const dorm = b.d === 14 && dorms.some(([, x, z, w]) => x === b.x && z === b.z && w === b.w)
    if (!axis && !dorm) continue
    const x = b.w / 2 - (dorm ? 1.6 : 1)
    const z = b.d / 2 - (dorm ? 2.5 : 1)
    solids.push(
      new T.Box3(new T.Vector3(b.x - x, 0.045, b.z - z), new T.Vector3(b.x + x, b.h - (dorm ? 3.7 : 1), b.z + z)),
    )
  }
  // The teaching wings and smaller buildings have actual opaque cores.
  // Read their final transforms, ignoring tilted props and facade trim.
  const pose = new T.Matrix4()
  for (const mesh of scene.children) {
    if (!(mesh instanceof T.InstancedMesh) || !mesh.visible || !mesh.userData.surface?.startsWith('box:')) continue
    if (!(mesh.geometry instanceof T.BoxGeometry) || Array.isArray(mesh.material)) continue
    if (mesh.material.transparent || !mesh.material.depthWrite || mesh.material.alphaTest) continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, pose)
      const a = pose.premultiply(mesh.matrixWorld).elements
      if (a[0] < 4 || a[5] < 5 || a[10] < 4 || a[13] - a[5] / 2 > 0.1) continue
      if (a[1] || a[2] || a[4] || a[6] || a[8] || a[9]) continue
      const x = a[0] / 2 - 0.12,
        y = a[5] / 2 - 0.05,
        z = a[10] / 2 - 0.12
      const core: Blocker = new T.Box3(
        new T.Vector3(a[12] - x, a[13] - y, a[14] - z),
        new T.Vector3(a[12] + x, a[13] + y, a[14] + z),
      )
      core.continuous = true
      solids.push(core)
    }
  }
  return solids
}

// Project each front face into a pyramid once per view. Test the two
// extremes of each box in that pyramid, including boxes crossing the
// eye's horizontal or vertical axis. No depth history or GPU readback.
export function sightlines(solids: Blocker[]) {
  const eye = new T.Vector3()
  const spans = solids.flatMap(box =>
    [false, true].map(across => ({
      box,
      across,
      sign: 0,
      distance: 0,
      left: 0,
      right: 0,
      low: 0,
      high: 0,
      weight: 0,
    })),
  )
  const active: typeof spans = []
  function update(camera: T.PerspectiveCamera, frustum: T.Frustum) {
    eye.setFromMatrixPosition(camera.matrixWorld)
    active.length = 0
    const near = frustum.planes[5]
    const { x, y, z } = near.normal
    for (const span of spans) {
      const { box, across } = span
      const { min, max } = box
      const axis = across ? eye.x : eye.z
      const a = (across ? min.x : min.z) - axis
      const b = (across ? max.x : max.z) - axis
      if (a < 0.5 && b > -0.5) continue
      if (!frustum.intersectsBox(box)) continue
      // A window probe can be many metres behind its near clip plane.
      // Never use a building clipped away on the camera side of the glass.
      if (
        near.constant + x * (x > 0 ? min.x : max.x) + y * (y > 0 ? min.y : max.y) + z * (z > 0 ? min.z : max.z) <
        0.05
      )
        continue
      const distance = a > 0 ? a : -b
      // At long range, samples along the joins in a panel facade can
      // reveal foliage behind the wall. Beyond two building heights only
      // the hall's back wall and actual solid box meshes are reliable.
      if (!box.continuous && distance > 2 * (max.y - min.y)) continue
      span.sign = a > 0 ? 1 : -1
      span.distance = distance
      span.left = (across ? min.z - eye.z : min.x - eye.x) / distance
      span.right = (across ? max.z - eye.z : max.x - eye.x) / distance
      span.low = (min.y - eye.y) / distance
      span.high = (max.y - eye.y) / distance
      span.weight =
        ((span.right - span.left) * (span.high - span.low)) / (1 + ((span.left + span.right) * 0.5) ** 2)
      active.push(span)
    }
    active.sort((a, b) => b.weight - a.weight)
    // Ignoring a small occluder only costs a draw. Bound the CPU work
    // even for the high panorama where the entire campus is in frame.
    if (active.length > 16) active.length = 16
  }
  function behind(minX: number, maxX: number, low: number, high: number, minZ: number, maxZ: number) {
    minX -= eye.x
    maxX -= eye.x
    minZ -= eye.z
    maxZ -= eye.z
    low -= eye.y
    high -= eye.y
    for (let i = 0; i < active.length; i++) {
      const s = active[i]
      const front = s.across ? minX : minZ,
        back = s.across ? maxX : maxZ
      const near = s.sign > 0 ? front : -back
      if (near <= s.distance + 0.05) continue
      const far = s.sign > 0 ? back : -front
      if (
        (s.across ? minZ : minX) <= s.left * (s.left < 0 ? near : far) ||
        (s.across ? maxZ : maxX) >= s.right * (s.right > 0 ? near : far)
      )
        continue
      if (low > s.low * (s.low < 0 ? near : far) && high < s.high * (s.high > 0 ? near : far)) return true
    }
    return false
  }
  return { update, behind }
}
