// A remote update must clear the last pose and respect the cached wall.
// Exercise actual GPU depth, then invalidate the cache independently for
// a resize, camera movement, a shadow update, a timeout and a normal draw.
;async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { daylightPass } = await import('/src/real3d/daylight.ts')
  const renderer = new T.WebGLRenderer()
  const gl = renderer.getContext()
  const w = 800, h = 450
  renderer.setSize(w, h)
  document.body.append(renderer.domElement)
  const pass = daylightPass(true)
  const camera = new T.PerspectiveCamera(63, w / h, .18, 620)
  const world = new T.Scene()
  const sun = new T.DirectionalLight()
  sun.position.set(10,14,3)
  world.add(sun, sun.target)
  const plane = new T.PlaneGeometry(1, 1)
  const box = new T.Mesh(plane, new T.MeshBasicMaterial({color:0x227b34}))
  box.position.z = -3
  box.scale.set(1.5, 1.8, 1)
  const root = new T.Group()
  const body = new T.Mesh(plane,new T.MeshBasicMaterial({color:0xdf2c1c}))
  root.position.z = -4
  root.add(body)
  world.add(root,box)
  const players = root
  let buildings = 0, bodies = 0
  box.onBeforeRender = () => buildings++
  body.onBeforeRender = () => bodies++
  const original = renderer.autoClear
  let now=2500
  Object.defineProperty(performance, 'now', { configurable:true, value:()=>now })
  const can = () => pass.cached(renderer, camera, now, 'balanced')
  function draw(group, cached = false) {
    if (!cached) pass.frameHeight(renderer, camera, true, false, 'balanced')
    pass.draw(renderer, world, camera, sun, undefined, -1, group, cached)
    if (!root.visible || root.parent !== world || renderer.autoClear !== original ||
        renderer.getRenderTarget() !== null) throw Error('Field scene state leaked')
    const pixels = new Uint8Array(4)
    gl.readPixels(w/2, h/2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (gl.isContextLost() || gl.getError()) throw Error('WebGL failure')
    return Array.from(pixels)
  }
  try {
    if (!gl.getExtension('EXT_color_buffer_float')) return {hdr:false}
    const plain = draw()
    now += 16
    const back = draw(players)
    now += 16
    if (!can()) throw Error('Expected a valid stationary view')
    if (plain.join() !== back.join() || back[1] <= back[0]) throw Error('Visible through wall '+[plain,back])
    root.position.z = -2
    const front = draw(players,true)
    if (front[0] <= front[1]) throw Error('Near actor is hidden '+front)
    root.position.x=1.2
    now += 10
    const moved = draw(players,true)
    if (moved.join() !== plain.join()) throw Error('Previous actor silhouette remained '+[moved,plain])
    if (buildings!==2 || bodies!==4) throw Error('Unnecessary redraw or missing actor '+[buildings,bodies])
    now+=70
    if (can()) throw Error('Old environmental pass reused')
    draw(players)
    if (!can()) throw Error('Missing recapture')
    renderer.shadowMap.needsUpdate = true
    if (can()) throw Error('Stale shadow')
    renderer.shadowMap.needsUpdate = false
    camera.position.x = .001
    if (can()) throw Error('Stale camera')
    camera.position.x = 0
    camera.fov=48
    camera.updateProjectionMatrix()
    if (can()) throw Error('Stale zoom')
    camera.fov=63
    camera.updateProjectionMatrix()
    renderer.setSize(w+20,h)
    if (can()) throw Error('Stale canvas')
    renderer.setSize(w,h)
    draw()
    if (can()) throw Error('Stale normal pass')
    draw(players)
    if (!can()) throw Error('Missing room capture')
    const resident = renderer.info.memory.textures
    pass.releaseRoom()
    pass.releaseRoom()
    if (can() || renderer.info.memory.textures >= resident) throw Error('Room buffers retained after exit')
    const next = draw(players)
    if (!can() || next.join() !== moved.join() || renderer.info.memory.textures !== resident)
      throw Error('Incorrect background or retained buffers on rejoin')
    return {buildings,bodies,back,front,moved}
  } finally {
    delete performance.now
    plane.dispose()
    box.material.dispose()
    body.material.dispose()
    pass.dispose()
    renderer.domElement.remove()
    renderer.dispose()
  }
})
