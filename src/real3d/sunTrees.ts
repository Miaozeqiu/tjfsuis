import * as T from 'three'

type Tree = {
  matrix: T.Matrix4
  centre: T.Vector3
  radius: number
  site: { form?: { coverage: number } }
}

// Use one fixed set of shoots for both the orthographic map and the distant
// bake. Keep every fourth socket, including its fold, alpha mask and seed.
// At 24 sun samples/m a spread of 1.63 matches the integrated shade of the
// full crown to within 0.5 percentage points on the six reference patches.
export function sunTrees(scene: T.Scene, levels: T.InstancedMesh[][], trees: Tree[], spread: number) {
  // Three uploads instances at most once per renderer frame. Its depth
  // traversal and the *next* colour traversal share a frame number. A
  // separate transform stream avoids drawing the light's trees in that
  // first colour frame. All three parts share it, and no vertices are copied.
  const group = new T.Group()
  group.name = 'tree-sun-projections'
  group.visible = false
  scene.add(group)
  const matrices = new T.InstancedBufferAttribute(new Float32Array(trees.length * 16), 16)
  const mask = new T.InstancedBufferAttribute(new Float32Array(trees.length * 4), 4)
  const thin = new T.InstancedBufferAttribute(new Float32Array([1, 1]), 2, false, trees.length)
  // Shader warmup traverses hidden objects too. Use the same attribute
  // layout as the colour material, with one white value for every row.
  const white = new T.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3, false, trees.length)
  const envelope = new T.Sphere()
  const sphere = new T.Sphere()
  for (const tree of trees) envelope.union(sphere.set(tree.centre, tree.radius))
  const parts = [levels[2][0], levels[1][1], levels[2][1]].map((source, i) => {
    const shape = new T.BufferGeometry()
    const original = source.geometry
    for (const [key, attr] of Object.entries(original.attributes)) shape.setAttribute(key, attr)
    shape.setAttribute(i ? 'treeMask' : 'thinning', i ? mask : thin)
    shape.setIndex(original.index)
    shape.boundingBox = original.boundingBox
    const part = new T.InstancedMesh(shape, source.material, 0)
    part.name = source.name.replace('-lod', '-sun-lod')
    // Reject the off-campus scratch camera's colour list.
    part.boundingSphere = envelope
    part.instanceMatrix = matrices
    part.instanceColor = white
    part.castShadow = true
    part.customDepthMaterial = source.customDepthMaterial
    group.add(part)
    return part
  })
  // Keep a stable planting order even when the eye sorts its opaque rows.
  const sites = trees.slice()
  const last: Tree[] = []
  const hidden: T.InstancedMesh[] = []
  return {
    project(light: T.Frustum) {
      for (const pair of levels) for (const mesh of pair) {
        if (!mesh.visible) continue
        hidden.push(mesh)
        mesh.visible = false
      }
      let count = 0, changed = false
      for (const tree of sites) {
        if (!light.intersectsSphere(sphere.set(tree.centre, tree.radius))) continue
        if (last[count] !== tree) {
          last[count] = tree
          tree.matrix.toArray(matrices.array, count * 16)
          mask.setW(count, 1.63 * spread * (tree.site.form?.coverage ?? 1))
          changed = true
        }
        count++
      }
      if (changed) {
        matrices.needsUpdate = true
        mask.needsUpdate = true
      }
      for (const part of parts) part.count = count
      group.visible = count > 0
    },
    restore() {
      group.visible = false
      for (const mesh of hidden) mesh.visible = true
      hidden.length = 0
    },
  }
}
