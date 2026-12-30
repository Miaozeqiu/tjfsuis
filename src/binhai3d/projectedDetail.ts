import * as T from 'three'

// The modeller knows which vertices share a crease or a UV seam. Store
// that topology here, without changing the geometry used by baking or 2D.
const profiles = new WeakMap<T.BufferGeometry, { error: number; indices: () => number[] }>()

export function distantProfile(geometry: T.BufferGeometry, error: number, indices: () => number[]) {
  profiles.set(geometry, { error, indices })
  return geometry
}

// Append just the alternate indices before the first GPU upload. The main
// batch and its visible subset then share normals, UVs, lighting and range.
export function projectedDetail(scene: T.Scene) {
  const meshes: { geometry: T.BufferGeometry; bounds: T.Box3; error: number; near: number; far: number }[] = []
  scene.traverse(o => {
    if (!(o instanceof T.InstancedMesh)) return
    const geometry = o.geometry
    const profile = profiles.get(geometry)
    if (!profile || !geometry.index) return
    const full = geometry.index.array
    const coarse = profile.indices()
    const count = full.length + coarse.length
    const data = full instanceof Uint32Array ? new Uint32Array(count) : new Uint16Array(count)
    data.set(full)
    data.set(coarse, full.length)
    geometry.setIndex(new T.BufferAttribute(data, 1))
    geometry.setDrawRange(0, full.length)
    profiles.delete(geometry)
    if (!o.boundingBox) o.computeBoundingBox()
    const bounds = o.boundingBox!.clone().applyMatrix4(o.matrixWorld)
    meshes.push({ geometry, bounds, error: profile.error, near: full.length, far: coarse.length })
  })
  return (camera: T.PerspectiveCamera, height: number) => {
    const focal = height * camera.projectionMatrix.elements[5] * 0.5
    for (const { geometry, error, bounds, near, far } of meshes) {
      // Compare against the nearest part of the entire batch. Zooming in
      // restores the fine surface. A small dead band prevents oscillation.
      const threshold = error * focal * (geometry.drawRange.start ? 1 : 1.12)
      if (bounds.distanceToPoint(camera.position) > threshold) geometry.setDrawRange(near, far)
      else geometry.setDrawRange(0, near)
    }
  }
}
