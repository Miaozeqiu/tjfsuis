import * as T from 'three'

// A vertex can be influenced by several bones. Include it in the local
// bounds of every contributing bone. A normalised, nonnegative blend
// stays in the same half-space when all its contributions do.
function jointBounds(mesh: T.SkinnedMesh) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  if (!position || !skinIndex || !skinWeight) return
  const joints = new Map<number, T.Box3>()
  const rest = mesh.skeleton.boneInverses.map(b => new T.Matrix4().multiplyMatrices(b, mesh.bindMatrix))
  const point = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    let sum = 0
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j)
      if (w === 0) continue
      const index = skinIndex.getComponent(i, j)
      if (!(w > 0) || !rest[index]) return
      sum += w
      let box = joints.get(index)
      if (!box) joints.set(index, box = new T.Box3())
      box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(rest[index]))
    }
    if (Math.abs(sum - 1) > 0.0001) return
  }
  return joints
}

// Only for the isolated near scene. Keep the projection and viewport
// unchanged. Its upper rows may be omitted if we can prove they are all
// transparent, including a guard row for filtering and the depth taps.
export function lowerLens() {
  const cache = new WeakMap<T.SkinnedMesh, {
    geometry: T.BufferGeometry
    skeleton: T.Skeleton
    joints: ReturnType<typeof jointBounds>
  }>()
  const projection = new T.Matrix4(), local = new T.Matrix4(), clip = new T.Matrix4()
  let margin = 0
  function below(box: T.Box3, matrix: T.Matrix4) {
    // Maximise clip.y + margin * clip.w over the box without dividing
    // by w. This also covers triangles crossing the near plane.
    const a = matrix.elements
    const x = a[1] + margin * a[3], y = a[5] + margin * a[7], z = a[9] + margin * a[11]
    return (x > 0 ? box.max.x : box.min.x) * x + (y > 0 ? box.max.y : box.min.y) * y +
      (z > 0 ? box.max.z : box.min.z) * z + a[13] + margin * a[15] < -0.01
  }
  function check(node: T.Object3D): boolean {
    if (!node.visible) return true
    if (node instanceof T.Sprite || node instanceof T.Points || node instanceof T.Line) return false
    if (node instanceof T.Mesh) {
      const geometry = node.geometry
      if (node instanceof T.InstancedMesh || node.morphTargetInfluences?.length ||
          Array.isArray(node.material) || node.material.isShaderMaterial || node.material.displacementMap)
        return false
      local.multiplyMatrices(projection, node.matrixWorld)
      if (node instanceof T.SkinnedMesh) {
        let entry = cache.get(node)
        if (!entry || entry.geometry !== geometry || entry.skeleton !== node.skeleton) {
          entry = { geometry, skeleton: node.skeleton, joints: jointBounds(node) }
          cache.set(node, entry)
        }
        if (!entry.joints) return false
        local.multiply(node.bindMatrixInverse)
        for (const [index, box] of entry.joints) {
          const bone = node.skeleton.bones[index]
          if (!bone || !below(box, clip.multiplyMatrices(local, bone.matrixWorld))) return false
        }
      } else {
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        if (!geometry.boundingBox || !below(geometry.boundingBox, local)) return false
      }
    }
    for (const child of node.children) if (!check(child)) return false
    return true
  }
  return (scene: T.Scene, camera: T.PerspectiveCamera, height: number) => {
    if (height % 2 !== 0 || camera.view?.enabled) return false
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    margin = 6 / height
    return check(scene)
  }
}
