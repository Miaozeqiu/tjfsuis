import * as T from 'three'

// Read the actual eyepiece, including the SG's indexed submesh (its shared
// position buffer also contains the rest of the weapon). Both lenses are
// rigidly attached to one bone. No weapon- or aspect-specific screen offsets.
export function rifleSight(mount: T.Object3D) {
  let lens: T.SkinnedMesh | undefined
  mount.traverse(node => {
    if (node instanceof T.SkinnedMesh && node.material.name === 'shared_scope_lens') lens = node
  })
  if (!lens) return
  const { geometry, skeleton, bindMatrix } = lens
  const index = geometry.index
  const position = geometry.getAttribute('position')
  const skin = geometry.getAttribute('skinIndex')
  const joint = skin.getX(index?.getX(0) ?? 0)
  const box = new T.Box3(), point = new T.Vector3()
  for (let i = 0; i < (index?.count ?? position.count); i++)
    box.expandByPoint(point.fromBufferAttribute(position, index?.getX(i) ?? i))
  const centre = box.getCenter(new T.Vector3())
  const radius = (box.max.x - box.min.x) / 2
  const bind = skeleton.boneInverses[joint]!.clone().multiply(bindMatrix)
  const transform = new T.Matrix4()
  const axis = new T.Vector3(), forward = new T.Vector3(0, 0, -1)
  const correction = new T.Quaternion(), turn = new T.Quaternion()
  const target = new T.Vector3()

  return (root: T.Object3D, camera: T.PerspectiveCamera, focus: number, aperture: T.Vector4) => {
    transform.copy(bind)
    let node: T.Object3D | null = skeleton.bones[joint]!
    while (node && node !== root.parent) {
      node.updateMatrix()
      transform.premultiply(node.matrix)
      node = node.parent
    }
    point.copy(centre).applyMatrix4(transform)
    axis.set(0, 0, 1).transformDirection(transform)
    const t = T.MathUtils.smootherstep(focus, 0, 1)
    correction.setFromUnitVectors(axis, forward)
    turn.identity().slerp(correction, t)
    root.quaternion.premultiply(turn)

    // Interpolate apparent size, not distance. Keep the whole authored
    // hand/weapon hierarchy together even during a shot or a cancelled ADS.
    const f = camera.projectionMatrix.elements[5]!
    const r = radius * transform.getMaxScaleOnAxis()
    const end = .32 * Math.min(1, camera.aspect)
    const start = .5 * f * r / Math.max(.5, -point.z)
    const size = T.MathUtils.lerp(start, end, t)
    const depth = .5 * f * r / size
    target.copy(point).multiplyScalar((1 - t) * depth / Math.max(.5, -point.z))
    target.z = -depth
    point.sub(root.position).applyQuaternion(turn)
    root.position.copy(target).sub(point)
    aperture.set(.5 + .5 * f * target.x / (camera.aspect * depth), .5 + .5 * f * target.y / depth,
      size, T.MathUtils.smoothstep(focus, .23, .67))
  }
}
