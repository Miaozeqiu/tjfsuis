import * as T from 'three'
import type { Footprint } from '../binhai3d/model'

// A campus-wide batch touches the frustum even when the entire street is
// behind the camera. Partition the indices, keeping the original vertices,
// normals, UVs and all boundary triangles. No LOD or distance cut-off.
function partition(mesh: T.Mesh, size: number, group: T.Group) {
  const cells = new Map<number, { indices: number[]; box: T.Box3 }>()
  function cell(x: number, z: number) {
    const key = Math.floor(x / size) * 4096 + Math.floor(z / size)
    let c = cells.get(key)
    if (!c) {
      c = { indices: [], box: new T.Box3() }
      cells.set(key, c)
    }
    return c
  }
  const geo = mesh.geometry
  const matrix = new T.Matrix4()
  const color = new T.Color()
  if (mesh instanceof T.InstancedMesh) {
    geo.computeBoundingBox()
    const box = new T.Box3()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const c = cell(matrix.elements[12], matrix.elements[14])
      c.indices.push(i)
      c.box.union(box.copy(geo.boundingBox!).applyMatrix4(matrix))
    }
  } else {
    const index = geo.index!.array
    const p = geo.attributes.position
    const v = new T.Vector3()
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        d = index[i + 2]
      const c = cell(p.getX(a), p.getZ(a))
      c.indices.push(a, b, d)
      c.box.expandByPoint(v.fromBufferAttribute(p, a))
      c.box.expandByPoint(v.fromBufferAttribute(p, b))
      c.box.expandByPoint(v.fromBufferAttribute(p, d))
    }
  }
  for (const { indices, box } of cells.values()) {
    let part: T.Mesh
    if (mesh instanceof T.InstancedMesh) {
      const row = new T.InstancedMesh(geo, mesh.material, indices.length)
      indices.forEach((id, i) => {
        mesh.getMatrixAt(id, matrix)
        row.setMatrixAt(i, matrix)
        if (mesh.instanceColor) {
          mesh.getColorAt(id, color)
          row.setColorAt(i, color)
        }
      })
      row.boundingBox = box
      row.boundingSphere = box.getBoundingSphere(new T.Sphere())
      part = row
    } else {
      const chunk = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(geo.attributes)) chunk.setAttribute(name, attr)
      chunk.setIndex(indices)
      chunk.boundingBox = box
      chunk.boundingSphere = box.getBoundingSphere(new T.Sphere())
      part = new T.Mesh(chunk, mesh.material)
    }
    part.name = mesh.name
    part.castShadow = mesh.castShadow
    part.receiveShadow = mesh.receiveShadow
    group.add(part)
  }
}

// The original instance buffers remain intact for mirrors, shadows and
// aerial views. Reuse the same near-view buffers; store surviving instances
// in source order so equal-depth leaves still resolve in the same order.
type VisibilityTest = (x: number, y: number, z: number, r: number) => boolean
function foliageSubset(source: T.InstancedMesh, chunks: T.Group) {
  const { geometry, material } = source
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const max = source.instanceMatrix.count
  const view = new T.InstancedMesh(geometry, material, max)
  view.name = source.name
  view.frustumCulled = false
  view.matrixAutoUpdate = false
  view.matrix.copy(source.matrixWorld)
  view.castShadow = source.castShadow
  view.receiveShadow = source.receiveShadow
  view.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const tint = source.instanceColor
  if (tint)
    view.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  chunks.add(view)
  const m = new T.Matrix4(),
    sphere = new T.Sphere()
  const centres = new Float32Array(max * 4),
    sequence = new Int32Array(max).fill(-1)
  let version = -1
  return (accept: VisibilityTest) => {
    view.count = 0
    if (!source.visible || !source.count) return false
    const dirty = version !== source.instanceMatrix.version
    if (dirty) {
      sequence.fill(-1)
      for (let i = 0; i < source.count; i++) {
        source.getMatrixAt(i, m)
        sphere.copy(geometry.boundingSphere!).applyMatrix4(m).applyMatrix4(source.matrixWorld)
        sphere.center.toArray(centres, i * 4)
        centres[i * 4 + 3] = sphere.radius + 0.25
      }
      version = source.instanceMatrix.version
    }
    let first = max
    for (let i = 0; i < source.count; i++) {
      const k = i * 4
      if (!accept(centres[k], centres[k + 1], centres[k + 2], centres[k + 3])) continue
      const at = view.count++
      if (!dirty && sequence[at] === i) continue
      first = Math.min(first, at)
      sequence[at] = i
      view.instanceMatrix.copyAt(at, source.instanceMatrix, i)
      if (tint) view.instanceColor!.copyAt(at, tint, i)
    }
    if (first < view.count) {
      for (const a of [view.instanceMatrix, view.instanceColor]) {
        if (!a) continue
        a.clearUpdateRanges()
        a.addUpdateRange(first * a.itemSize, (view.count - first) * a.itemSize)
        a.needsUpdate = true
      }
    }
    return true
  }
}

export function walkVisibility(scene: T.Scene, blocks: Footprint[]) {
  // Leave the complete meshes available for raycasts, aerial views,
  // shadows and secondary cameras. The chunks share their attributes.
  const chunks = new T.Group()
  chunks.visible = false
  const whole = new Set<T.Mesh>()
  for (const name of ['campus-terrain', 'distant-trees', 'distant-trunks', 'cut-kerbs']) {
    const mesh = scene.getObjectByName(name)
    if (!(mesh instanceof T.Mesh)) continue
    whole.add(mesh)
    partition(mesh, name.startsWith('distant') ? 120 : 64, chunks)
  }
  scene.add(chunks)
  // Only use the enclosed masonry on the central axis. Map footprints
  // alone aren't proof of opacity (e.g. the walk-through tennis hall).
  const walls = blocks.filter(
    b =>
      (b.x === 0 && b.z === 0 && b.w === 70) ||
      (Math.abs(b.x) === 34 && b.z === 19 && b.w === 20) ||
      (b.x === 0 && b.z === -57 && b.d === 18),
  )
  const foliage = new Map<T.InstancedMesh, ReturnType<typeof foliageSubset>>()
  const statics: { mesh: T.Mesh; box: T.Box3 }[] = []
  scene.updateMatrixWorld()
  scene.traverse(o => {
    if (
      o instanceof T.InstancedMesh &&
      o.parent !== chunks &&
      (/^(arbour-leaves|hedge-shoots|lotus-leaves|lotus-flowers|shrub-sprigs|plaza-flowers)$/.test(o.name) ||
        o.userData.surface?.startsWith('leaves:'))
    ) {
      foliage.set(o, foliageSubset(o, chunks))
      return
    }
    if (!(o instanceof T.Mesh) || !o.frustumCulled || whole.has(o)) return
    const batch = o.userData.surface
    const fixed =
      /^(campus-terrain|cut-kerbs|distant-|library-|residence-|parked-|auditorium-|arbour-|lotus-|teaching-|binhai-district-|plaza-flowers|hedge-core)/.test(
        o.name,
      )
    if (!fixed && (!batch || o.userData.sprays || /^(leaves:|water|grass)/.test(batch))) return
    const bounds = o instanceof T.InstancedMesh ? o : o.geometry
    if (!bounds.boundingBox) bounds.computeBoundingBox()
    if (!bounds.boundingBox || bounds.boundingBox.isEmpty()) return
    const box = bounds.boundingBox.clone().applyMatrix4(o.matrixWorld)
    // The shader can move the tips of a spray outside the rest pose.
    if (o.name.includes('leaves')) box.expandByScalar(0.25)
    statics.push({ mesh: o, box })
  })
  const hidden: T.Mesh[] = []
  const eye = new T.Vector3()
  const frustum = new T.Frustum()
  const pv = new T.Matrix4()
  const tree = new T.Box3()
  let mirror: T.Frustum | undefined

  // Project both depth faces of the bounding box onto the inner wall.
  // Reject only if the entire silhouette falls strictly inside one wall.
  function behind(minX: number, maxX: number, low: number, high: number, minZ: number, maxZ: number) {
    for (const wall of walls) {
      const dz = wall.z - eye.z
      if (Math.abs(dz) < wall.d / 2 + 1 || (dz < 0 ? maxZ >= wall.z : minZ <= wall.z)) continue
      const near = dz / ((dz < 0 ? maxZ : minZ) - eye.z)
      const far = dz / ((dz < 0 ? minZ : maxZ) - eye.z)
      const left = eye.x + (minX - eye.x) * (minX < eye.x ? near : far)
      const right = eye.x + (maxX - eye.x) * (maxX > eye.x ? near : far)
      if (left < wall.x - wall.w / 2 + 1 || right > wall.x + wall.w / 2 - 1) continue
      const bottom = eye.y + (low - eye.y) * (low < eye.y ? near : far)
      const top = eye.y + (high - eye.y) * (high > eye.y ? near : far)
      if (bottom > 0.03 && top < wall.h - 1) return true
    }
    return false
  }
  const sphere = new T.Sphere()
  const visible: VisibilityTest = (x, y, z, r) => {
    sphere.center.set(x, y, z)
    sphere.radius = r
    return (
      (frustum.intersectsSphere(sphere) && !behind(x - r, x + r, y - r, y + r, z - r, z + r)) ||
      !!mirror?.intersectsSphere(sphere)
    )
  }
  return {
    skipTree(visible: boolean, x: number, z: number, r: number, height: number) {
      if (visible && !behind(x - r, x + r, -0.12, height, z - r, z + r)) return false
      if (!mirror) return true
      tree.min.set(x - r, -0.12, z - r)
      tree.max.set(x + r, height, z + r)
      return !mirror.intersectsBox(tree)
    },
    hide(camera: T.PerspectiveCamera, reflection?: T.Frustum | null) {
      mirror = reflection ?? undefined
      chunks.visible = true
      for (const mesh of whole) {
        mesh.visible = false
        hidden.push(mesh)
      }
      eye.copy(camera.position)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const [source, filter] of foliage) {
        if (!filter(visible)) continue
        source.visible = false
        hidden.push(source)
      }
      for (const { mesh, box } of statics) {
        if (!mesh.visible) continue
        const { min, max } = box
        if (frustum.intersectsBox(box) && !behind(min.x, max.x, min.y, max.y, min.z, max.z)) continue
        if (mirror?.intersectsBox(box)) continue
        mesh.visible = false
        hidden.push(mesh)
      }
    },
    restore() {
      mirror = undefined
      chunks.visible = false
      for (const mesh of hidden) mesh.visible = true
      hidden.length = 0
    },
  }
}
