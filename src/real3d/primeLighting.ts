import * as T from 'three'

// Moving the light to a new spawn can reveal casters behind the lens.
// Depth programs have different keys from the same meshes in the colour pass.
export function primeShadows(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  mode: 'desktop' | 'respawn',
) {
  const shadow = new T.Group()
  const depths = new Map<string, T.MeshDepthMaterial>()
  const borrowed = new Set<T.MeshDepthMaterial>()
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || !mesh.castShadow) return
    // The library depth tiles start just outside the plaza's sun frustum.
    // Compile their real depth shader before the first 19 m recenter.
    if (mesh.name === 'library-sun' && mesh.customDepthMaterial instanceof T.ShaderMaterial) {
      shadow.add(new T.Mesh(mesh.geometry, mesh.customDepthMaterial))
      return
    }
    const mat = mesh.material
    if (!(mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshLambertMaterial)) return
    const instanced = mesh instanceof T.InstancedMesh
    // The folded crowns use Lambert while the library uses Standard.
    // Warm the actual wind shaders, including casters outside this view.
    const custom = mesh.customDepthMaterial
    if (instanced && mat.userData.grove && custom instanceof T.MeshDepthMaterial && !borrowed.has(custom)) {
      borrowed.add(custom)
      // WebGLShadowMap copies these fields from the colour material just
      // before drawing. A front-sided, untextured placeholder would miss
      // both the back-facing bark and the double-sided cutout program.
      custom.side = mat.shadowSide ?? (mat.side === T.DoubleSide ? T.DoubleSide :
        mat.side === T.FrontSide ? T.BackSide : T.FrontSide)
      custom.map = mat.map
      custom.alphaMap = mat.alphaMap
      custom.alphaTest = mat.alphaToCoverage ? 0.5 : mat.alphaTest
      const crown = new T.InstancedMesh(mesh.geometry, custom, 0)
      crown.instanceColor = mesh.instanceColor
      shadow.add(crown)
    }
    if (custom) return
    // The hedge cores use a front-facing Lambert texture. They share
    // the plain instanced depth key but can be absent from the first
    // sun frustum. Keep the smaller respawn pass unchanged.
    if (mode === 'respawn' && (!(mat instanceof T.MeshStandardMaterial) || instanced || mat.map)) return
    const layout = instanced ? (mesh.instanceColor ? 'tinted' : 'instanced') : 'plain'
    // A desktop turn can bring a plain wall, its textured trim and the
    // instanced railings into the sun pass together. The shadow renderer
    // flips the front-facing materials, independently of their UV layout.
    const back = mode === 'desktop' && mat.side === T.FrontSide
    if (
      (!back && mat.side !== T.DoubleSide) ||
      mat.shadowSide !== null ||
      mat.alphaTest ||
      mat.alphaMap ||
      mat.alphaToCoverage ||
      mat.displacementMap
    )
      return
    const key = `${layout}:${back ? 'back' : 'both'}:${mat.map?.channel ?? 'solid'}`
    if (depths.has(key)) return
    const depth = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: back ? T.BackSide : T.DoubleSide,
      map: mat.map,
    })
    depths.set(key, depth)
    if (instanced) {
      const copy = new T.InstancedMesh(mesh.geometry, depth, 0)
      copy.instanceColor = mesh.instanceColor
      shadow.add(copy)
    } else shadow.add(new T.Mesh(mesh.geometry, depth))
  })
  // The shadow renderer passes a null scene for depth draws. Fog presence
  // is part of the program key even for a shader that never reads the fog.
  const fog = scene.fog
  try {
    scene.fog = null
    if (shadow.children.length) renderer.compile(shadow, camera, scene)
  } finally {
    scene.fog = fog
  }
  return () => {
    for (const depth of depths.values()) depth.dispose()
  }
}

// A pan across the lake can reveal the library, its windows and its grove
// together. Pre-stage their static attributes only. Do not warm the whole
// campus or update the original batches' visibility, wind or draw ranges.
function warmApproaches(renderer: T.WebGLRenderer, scene: T.Scene) {
  const prepared = new Set<T.BufferGeometry>()
  let remaining = 22 * 1024 * 1024
  scene.traverse(item => {
    if (!(item instanceof T.Mesh)) return
    const recess = item.parent?.name === 'recesses-surveyed-walls-library' &&
      (item.name === 'stone' || item.name === 'metal')
    if (!recess && !/^(library-(clay|tree|limbs|stone|frames)|garden-stone-walks)$/.test(item.name)) return
    const geometry = item.geometry as T.BufferGeometry
    if (prepared.has(geometry) || (geometry.index && geometry.index.usage !== T.StaticDrawUsage)) return
    let bytes = geometry.index?.array.byteLength ?? 0
    for (const a of Object.values(geometry.attributes)) {
      if (!(a instanceof T.BufferAttribute) || a.usage !== T.StaticDrawUsage) return
      bytes += a.array.byteLength
    }
    if (bytes > remaining) return
    remaining -= bytes
    prepared.add(geometry)
  })
  if (!prepared.size) return
  // In r180 the renderer updates geometry before testing material visibility.
  // An empty camera array and a hidden material submit no views or draws.
  const stage = new T.Scene()
  const hidden = new T.MeshBasicMaterial({ visible: false })
  for (const geometry of prepared) {
    const mesh = new T.Mesh(geometry, hidden)
    mesh.frustumCulled = false
    stage.add(mesh)
  }
  const clear = renderer.autoClear, sort = renderer.sortObjects
  const target = renderer.getRenderTarget()
  const face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel()
  try {
    renderer.autoClear = renderer.sortObjects = false
    renderer.setRenderTarget(null)
    renderer.render(stage, new T.ArrayCamera([]))
  } finally {
    renderer.setRenderTarget(target, face, level)
    renderer.autoClear = clear
    renderer.sortObjects = sort
    hidden.dispose()
  }
}

// The desktop scene may open facing a small stand of trees. Submit all
// campus programs together before the first draw, including the buildings
// behind the camera. No off-screen geometry needs to be drawn.
export function primeLighting(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  motion?: {
    compose: T.ShaderMaterial
    backdrop?: T.ShaderMaterial
    direct?: T.ShaderMaterial
    resolve?: T.ShaderMaterial
    edges?: T.ShaderMaterial
  },
  textures: readonly T.Texture[] = [],
) {
  const programs = renderer.info.programs
  const start = programs?.length ?? 0
  renderer.compile(scene, camera)
  const releaseShadows = primeShadows(renderer, scene, camera, 'desktop')
  // On large screens continuous camera movement replaces the final pass
  // with linear composition followed by reconstruction on the display.
  if (motion) {
    const proxy = new T.Mesh(undefined, motion.compose)
    renderer.compile(proxy, camera)
    if (motion.backdrop) {
      proxy.material = motion.backdrop
      renderer.compile(proxy, camera, scene)
    }
    const target = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(null)
      for (const display of [motion.compose, motion.direct, motion.resolve, motion.edges]) {
        if (!display) continue
        proxy.material = display
        renderer.compile(proxy, camera)
      }
    } finally {
      renderer.setRenderTarget(target)
    }
  }
  // These shared images can otherwise block a turn while the browser
  // decodes and uploads them. Overlap the uploads with the pending links.
  for (const texture of textures) renderer.initTexture(texture)
  warmApproaches(renderer, scene)
  // r180 defers link status and uniform lookup to the first draw. Submit
  // all links together before resolving the newly added programs.
  for (const program of programs?.slice(start) ?? []) program.getUniforms()
  return releaseShadows
}
