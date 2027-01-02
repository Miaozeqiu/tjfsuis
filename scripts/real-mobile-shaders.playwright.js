// The loader should compile only the first view. Later room entry may
// prepare the reverse view without drawing it or disturbing the live target.
async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { prepareView } = await import('/src/real3d/mobileShaders.ts')
  const renderer = new T.WebGLRenderer({ depth: false })
  const gl = renderer.getContext()
  const target = new T.WebGLRenderTarget(8, 8)
  const live = new T.WebGLRenderTarget(4, 4)
  const scene = new T.Scene()
  const fog = scene.fog = new T.FogExp2(0x998877, .01)
  const camera = new T.PerspectiveCamera(50, 1, .1, 50)
  const geometry = new T.BoxGeometry()
  const session = new AbortController()
  const batches = []
  const depths = []
  const compile = renderer.compile
  renderer.compile = function (batch, eye, world) {
    if (this.getRenderTarget() !== target || world !== scene) throw Error('Wrong shader target')
    if (world.fog === null) depths.push(...batch.children.map(mesh => mesh.material))
    else batches.push(batch.children.length)
    return compile.call(this, batch, eye, world)
  }
  const add = z => {
    const m = new T.MeshBasicMaterial({ color: 0x574933 })
    m.defines = { SECTION: scene.children.length }
    const mesh = new T.Mesh(geometry, m)
    mesh.position.z = z
    scene.add(mesh)
    return mesh
  }
  try {
    const front = add(-3)
    const behind = Array.from({ length: 9 }, () => add(3))
    const hidden = add(4)
    hidden.visible = false
    const has = mesh => renderer.properties.has(mesh.material)
    const prepare = (phase, current = session.signal) => prepareView(renderer, target, scene, camera, current, phase)
    renderer.setRenderTarget(live)
    await prepare('initial')
    if (!gl.getExtension('KHR_parallel_shader_compile')) {
      await prepare('respawn')
      if (batches.length) throw Error('Synchronous warmup without parallel compilation')
      return { onDemand: true }
    }
    if (!has(front) || behind.some(has) || has(hidden)) throw Error('Offscreen programs at startup')
    const cancelled = new AbortController()
    const queued = prepare('respawn', cancelled.signal)
    cancelled.abort()
    await queued
    if (batches.length !== 1) throw Error('Cancelled shader queue continued')
    const memory = { ...renderer.info.memory }
    await prepare('respawn')
    await prepare('respawn')
    if (batches.join(',') !== '1,4,4,1' || !behind.every(has) || has(hidden)) throw Error('Unexpected batches ' + batches)
    const foliage = add(5), facade = add(6)
    foliage.visible = facade.visible = false
    foliage.userData.plant = true
    facade.userData.surface = 'surveyed-walls-library'
    const roof = new T.Mesh(geometry, new T.MeshStandardMaterial({ side: T.DoubleSide }))
    const tree = new T.InstancedMesh(geometry, new T.MeshStandardMaterial(), 1)
    tree.material.userData.grove = true
    tree.customDepthMaterial = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.RGBADepthPacking })
    const stamp = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    stamp.visible = false
    stamp.name = 'library-sun'
    stamp.customDepthMaterial = new T.ShaderMaterial({ side: T.DoubleSide })
    roof.castShadow = tree.castShadow = stamp.castShadow = true
    scene.add(roof, tree, stamp)
    await prepare('respawn')
    if (!has(foliage) || !has(facade) || has(hidden)) throw Error('Missing range-dependent material')
    const borrowed = [tree.customDepthMaterial, stamp.customDepthMaterial]
    if (depths.length !== 3 || !borrowed.every(m => depths.includes(m))) throw Error('Missing shadow variant')
    const owned = depths.find(m => !borrowed.includes(m))
    session.abort()
    if (renderer.properties.has(owned) || borrowed.some(m => !renderer.properties.has(m)))
      throw Error('Wrong shadow program ownership')
    if (renderer.getRenderTarget() !== live || scene.fog !== fog || scene.children.some(mesh => mesh.parent !== scene))
      throw Error('Scene changed by shader warmup')
    if (renderer.info.memory.textures !== memory.textures || renderer.info.memory.geometries !== memory.geometries ||
        renderer.info.render.calls || gl.getError() !== gl.NO_ERROR)
      throw Error('Shader warmup rendered or uploaded resources')
    return { batches, shadows: depths.length, textures: memory.textures }
  } finally {
    session.abort()
    for (const mesh of scene.children) {
      mesh.customDepthMaterial?.dispose()
      mesh.material.dispose()
      if (mesh.isInstancedMesh) mesh.dispose()
    }
    geometry.dispose()
    renderer.setRenderTarget(null)
    live.dispose()
    target.dispose()
    renderer.dispose()
  }
})
