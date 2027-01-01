// Turning a corner must not synchronously link a new depth program just
// when a new caster enters the sun pass, even if it is behind the eye.
async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { primeLighting, primeShadows } = await import('/src/real3d/primeLighting.ts')
  const renderer = new T.WebGLRenderer()
  // The campus colour pass and its preflight both use a linear offscreen
  // target. Compiling against the sRGB canvas selects a different program.
  const frame = new T.WebGLRenderTarget(64, 64)
  renderer.setRenderTarget(frame)
  const scene = new T.Scene()
  const fog = scene.fog = new T.FogExp2(0x91a4ab, .01)
  const camera = new T.PerspectiveCamera(65, 1, .1, 60)
  camera.position.z = 5
  const sun = new T.DirectionalLight()
  sun.position.set(2, 4, 2)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(64)
  scene.add(sun, sun.target)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const geometry = new T.BoxGeometry()
  const map = new T.DataTexture(new Uint8Array([172, 195, 72, 255]), 1, 1)
  map.needsUpdate = true
  const trunk = new T.MeshStandardMaterial({ map })
  const crown = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: .37, alphaToCoverage: true })
  const casters = [trunk, crown].map((mat, i) => {
    mat.userData.grove = true
    const part = new T.InstancedMesh(geometry, mat, 1)
    part.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
    part.setColorAt(0, new T.Color())
    part.position.y = i
    part.visible = false
    part.castShadow = true
    scene.add(part)
    return part
  })
  // The lake and gate approaches switch between all three variants.
  for (const part of [
    new T.Mesh(geometry, new T.MeshStandardMaterial()),
    new T.Mesh(geometry, new T.MeshStandardMaterial({ map })),
    new T.InstancedMesh(geometry, new T.MeshLambertMaterial({ map }), 1),
  ]) {
    part.visible = false
    part.castShadow = true
    scene.add(part)
    casters.push(part)
  }
  let release
  try {
    renderer.compile(scene, camera)
    release = primeShadows(renderer, scene, camera, 'desktop')
    if (scene.fog !== fog || casters.some(p => p.visible)) throw Error('Preparation changed the scene')
    const [bark, leaves] = casters.map(p => p.customDepthMaterial)
    if (bark.side !== T.BackSide || leaves.side !== T.DoubleSide || leaves.alphaTest !== .5 ||
        leaves.map !== map || bark.map !== map) throw Error('Incorrect shadow variants')
    const gl = renderer.getContext()
    const link = gl.linkProgram
    let links = 0
    gl.linkProgram = function (p) {
      links++
      return link.call(this, p)
    }
    try {
      for (const part of casters) {
        part.visible = true
        renderer.render(scene, camera)
      }
    } finally {
      gl.linkProgram = link
    }
    if (!sun.shadow.map || links || gl.isContextLost() || gl.getError()) throw Error('Late shadow links ' + links)
    // The large library blocks should only upload once, without drawing
    // into the active frame or admitting unrelated and dynamic geometry.
    const approach = new T.Scene()
    const block = new T.Mesh(geometry.clone(), trunk)
    const other = new T.Mesh(geometry.clone(), trunk)
    const moving = new T.Mesh(geometry.clone(), trunk)
    block.name = moving.name = 'library-clay'
    moving.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
    block.visible = moving.visible = other.visible = false
    approach.add(block, other, moving)
    const upload = gl.bufferData
    const clear = renderer.autoClear, order = renderer.sortObjects
    let uploads = 0, unexpected = 0, dispose
    gl.bufferData = function (target, data, ...args) {
      if (data === block.geometry.attributes.position.array) uploads++
      if (data === moving.geometry.attributes.position.array || data === other.geometry.attributes.position.array)
        unexpected++
      return upload.call(this, target, data, ...args)
    }
    try {
      dispose = primeLighting(renderer, approach, camera)
      if (uploads !== 1 || unexpected || renderer.info.render.calls || renderer.getRenderTarget() !== frame ||
          renderer.autoClear !== clear || renderer.sortObjects !== order || approach.children.some(o => o.visible))
        throw Error('Unexpected static upload or render state change')
      block.visible = true
      renderer.render(approach, camera)
      if (uploads !== 1 || !renderer.info.render.calls || gl.isContextLost() || gl.getError())
        throw Error('Prepared geometry was not reused')
    } finally {
      gl.bufferData = upload
      dispose?.()
      for (const mesh of approach.children) mesh.geometry.dispose()
    }
    return { casters: casters.length, links, uploads }
  } finally {
    release?.()
    for (const part of casters) {
      part.dispose?.()
      part.material.dispose()
      part.customDepthMaterial?.dispose()
    }
    geometry.dispose()
    map.dispose()
    sun.shadow.dispose()
    renderer.setRenderTarget(null)
    frame.dispose()
    renderer.dispose()
  }
})
