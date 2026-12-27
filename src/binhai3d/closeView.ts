import * as T from 'three'
import { distantHerb } from './flowers'
import { distantShrub } from './grove'

// Batches can span a whole block. A ground-level lens often sees just
// one window or flower from a batch of hundreds. Compact only the static
// instance attributes, keeping matrix and colour order identical.
function stream(attribute: T.InstancedBufferAttribute, original = attribute.array) {
  const size = attribute.itemSize
  let packed: Float32Array | undefined
  return {
    select(indices: Uint32Array, count: number) {
      packed ??= new Float32Array(original.length)
      let out = 0
      for (let i = 0; i < count; i++) {
        let src = indices[i]! * size
        for (let j = 0; j < size; j++) packed[out++] = original[src++]!
      }
      attribute.array = packed
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, out)
      attribute.needsUpdate = true
    },
    restore() {
      attribute.array = original
      attribute.clearUpdateRanges()
      attribute.needsUpdate = true
    },
  }
}

type Group = {
  mesh: T.InstancedMesh
  bounds: Float32Array
  count: number
  matrices: ReturnType<typeof stream>
  colours?: ReturnType<typeof stream>
  distant?: {
    mesh: T.InstancedMesh
    matrices: ReturnType<typeof stream>
    colours: ReturnType<typeof stream>
    small: Uint8Array
    pixels: number
  }
}

export function closeView(scene: T.Scene, renderer?: T.WebGLRenderer) {
  const size = new T.Vector2()
  const shapes = new Map<string, T.BufferGeometry>()
  // Use the original matrices and colours as the source for both detail
  // levels. Never sort the beds or overwrite the original instance order.
  function distant(source: T.InstancedMesh) {
    if (!renderer || !source.instanceColor) return
    const bush = /^grove-(shrub|hedge)-leaves$/.test(source.name)
    if (!bush && !/^grove-(bloom|foliage)-flowers$/.test(source.name)) return
    let shape = shapes.get(source.name)
    if (!shape) {
      shape = bush ? distantShrub(source.name.includes('hedge')) : distantHerb(source.name.includes('foliage'))
      shapes.set(source.name, shape)
    }
    const mesh = new T.InstancedMesh(shape, source.material, source.count)
    mesh.name = source.name + '-distant'
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(source.count * 3), 3)
    mesh.castShadow = source.castShadow
    mesh.receiveShadow = source.receiveShadow
    mesh.visible = mesh.frustumCulled = false
    scene.add(mesh)
    return {
      mesh,
      matrices: stream(mesh.instanceMatrix, source.instanceMatrix.array),
      colours: stream(mesh.instanceColor, source.instanceColor.array),
      small: new Uint8Array(source.count),
      pixels: bush ? 16 : 7,
    }
  }
  const groups: Group[] = []
  const matrix = new T.Matrix4()
  const sphere = new T.Sphere()
  const frustum = new T.Frustum()
  const hidden: T.InstancedMesh[] = []
  const compacted: Group[] = []
  let capacity = 0
  for (const child of scene.children.slice()) {
    const mesh = child as T.InstancedMesh
    if (!mesh.isInstancedMesh || !mesh.frustumCulled) continue
    if (!mesh.userData.grove && !mesh.userData.surface && mesh.name !== 'distant-trees') continue
    const geometry = mesh.geometry
    if ((geometry.index?.count ?? geometry.getAttribute('position').count) * mesh.count < 4500) continue
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    if (!mesh.boundingSphere) mesh.computeBoundingSphere()
    mesh.updateWorldMatrix(true, false)
    const bounds = new Float32Array(mesh.count * 4)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      sphere.copy(geometry.boundingSphere!).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld)
      sphere.center.toArray(bounds, 4 * i)
      // Allow wind and the deformation of grass around a moving paw.
      bounds[i * 4 + 3] = sphere.radius + (mesh.userData.sprays ? 0.95 : 0.12)
    }
    capacity = Math.max(capacity, mesh.count)
    groups.push({
      mesh,
      bounds,
      count: mesh.count,
      distant: distant(mesh),
      matrices: stream(mesh.instanceMatrix),
      colours: mesh.instanceColor ? stream(mesh.instanceColor) : undefined,
    })
  }
  const indices = new Uint32Array(capacity)
  const reduced = new Uint32Array(capacity)
  // Petals are smaller and more numerous than the surrounding props.
  // Compact their shared batches in orbit and on foot as well.
  const plants = groups.filter(({ mesh, distant }) => mesh.userData.flower || distant)
  const batches = { all: groups, plants, flowers: plants.filter(({ mesh }) => mesh.userData.flower) }
  function cull(camera: T.PerspectiveCamera, sun?: T.DirectionalLight, scope: keyof typeof batches = 'all') {
    camera.updateMatrixWorld()
    const focal = (renderer?.getDrawingBufferSize(size).y ?? 0) * camera.projectionMatrix.elements[5] * 0.5
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    // On a cache refresh retain the union of the lens and the light's
    // entire frustum. Casters behind the player can shade the next bend.
    if (sun) {
      sun.updateMatrixWorld()
      sun.target.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
    }
    for (const group of batches[scope]) {
      const { mesh, bounds, count, distant } = group
      if (!mesh.visible) continue
      const light = mesh.castShadow && sun?.shadow.getFrustum()
      if (!frustum.intersectsObject(mesh) && !(light && light.intersectsObject(mesh))) continue
      let kept = 0, far = 0
      for (let i = 0; i < count; i++) {
        sphere.center.fromArray(bounds, i * 4)
        sphere.radius = bounds[i * 4 + 3]!
        if (!frustum.intersectsSphere(sphere) && !(light && light.intersectsSphere(sphere))) continue
        if (distant) {
          // Subtract the motion allowance. Two thresholds keep a plant
          // at the same detail level as a walking camera bobs up and down.
          const depth = -sphere.center.applyMatrix4(camera.matrixWorldInverse).z
          const radius = (sphere.radius - 0.12) * focal
          const tiny = radius < Math.abs(depth) * (distant.pixels + 2 * distant.small[i]!)
          distant.small[i] = +tiny
          if (tiny) {
            reduced[far++] = i
            continue
          }
        }
        indices[kept++] = i
      }
      if (distant && far) {
        distant.matrices.select(reduced, far)
        distant.colours.select(reduced, far)
        distant.mesh.count = far
        distant.mesh.visible = true
      }
      if (kept === count) continue
      if (!kept) {
        hidden.push(mesh)
        mesh.visible = false
      } else {
        compacted.push(group)
        group.matrices.select(indices, kept)
        group.colours?.select(indices, kept)
        mesh.count = kept
      }
    }
  }
  function restore() {
    for (const { distant } of plants) if (distant) distant.mesh.visible = false
    for (const mesh of hidden) mesh.visible = true
    for (const group of compacted) {
      group.mesh.count = group.count
      group.matrices.restore()
      group.colours?.restore()
    }
    hidden.length = compacted.length = 0
  }
  return { cull, restore }
}
