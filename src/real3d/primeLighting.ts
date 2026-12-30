import * as T from 'three'

// The desktop scene may open facing a small stand of trees. Submit all
// campus programs together before the first draw, including the buildings
// behind the camera. No off-screen geometry needs to be drawn or uploaded.
export function primeLighting(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  motion?: { compose: T.ShaderMaterial; resolve: T.ShaderMaterial },
  textures: readonly T.Texture[] = [],
) {
  const shadow = new T.Group()
  const depths = new Map<string, T.MeshDepthMaterial>()
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const mat = mesh.material
    if (!(mat instanceof T.MeshStandardMaterial)) return
    const instanced = mesh instanceof T.InstancedMesh
    const layout = instanced ? (mesh.instanceColor ? 'tinted' : 'instanced') : 'plain'
    // The sun sees both sides of the roofs, but only the back faces of
    // solid instanced trim. These variants can enter on a shadow refresh.
    const solid = instanced && mat.side === T.FrontSide && !mat.map
    if (
      !mesh.castShadow ||
      mesh.customDepthMaterial ||
      (!solid && mat.side !== T.DoubleSide) ||
      mat.shadowSide !== null ||
      mat.alphaTest ||
      mat.alphaMap ||
      mat.alphaToCoverage ||
      mat.displacementMap
    )
      return
    const key = layout + (solid ? 'back' : mat.map ? 'uv' + mat.map.channel : 'solid')
    if (depths.has(key)) return
    const depth = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: solid ? T.BackSide : T.DoubleSide,
      map: mat.map,
    })
    depths.set(key, depth)
    if (instanced) {
      const copy = new T.InstancedMesh(mesh.geometry, depth, 0)
      copy.instanceColor = mesh.instanceColor
      shadow.add(copy)
    } else shadow.add(new T.Mesh(mesh.geometry, depth))
  })
  const programs = renderer.info.programs
  const start = programs?.length ?? 0
  renderer.compile(scene, camera)
  // The shadow renderer passes a null scene for depth draws. Fog presence
  // is part of the program key even for a shader that never reads the fog.
  const fog = scene.fog
  try {
    scene.fog = null
    renderer.compile(shadow, camera, scene)
  } finally {
    scene.fog = fog
  }
  // On large screens continuous camera movement replaces the final pass
  // with linear composition followed by reconstruction on the display.
  if (motion) {
    const proxy = new T.Mesh(undefined, motion.compose)
    renderer.compile(proxy, camera)
    const target = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(null)
      proxy.material = motion.resolve
      renderer.compile(proxy, camera)
    } finally {
      renderer.setRenderTarget(target)
    }
  }
  // These shared images can otherwise block a turn while the browser
  // decodes and uploads them. Overlap the uploads with the pending links.
  for (const texture of textures) renderer.initTexture(texture)
  // r180 defers link status and uniform lookup to the first draw. Submit
  // all links together before resolving the newly added programs.
  for (const program of programs?.slice(start) ?? []) program.getUniforms()
  return () => {
    for (const depth of depths.values()) depth.dispose()
  }
}
