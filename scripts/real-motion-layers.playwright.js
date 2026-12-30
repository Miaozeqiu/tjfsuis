// A one-pixel grating in the lens must neither pass through the smaller
// campus target nor linger in its history. Also cover additive-only light.
;async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { daylightPass } = await import('/src/real3d/daylight.ts')
  const renderer = new T.WebGLRenderer()
  const canvas = renderer.domElement
  document.body.append(canvas)
  renderer.setPixelRatio(1.75)
  renderer.setSize(960, 576)
  const w = canvas.width, h = canvas.height
  const gl = renderer.getContext()
  if (!gl.getExtension('EXT_color_buffer_float')) {
    renderer.dispose()
    canvas.remove()
    return { hdr: false }
  }
  const lens = new T.PerspectiveCamera(62, w / h, 0.1, 160)
  const sun = new T.DirectionalLight()
  const scene = new T.Scene()
  // A neutral wall keeps the horizon and the sun out of the test pattern.
  const wall = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: 0x343434 }))
  wall.position.z = -4
  scene.add(wall)
  const pass = daylightPass(true)
  const pixels = new Uint8Array(w * 4)
  const colour = new T.DataTexture(pixels, w, 1)
  colour.minFilter = colour.magFilter = T.LinearFilter
  const depth = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  depth.needsUpdate = true
  const layer = { colour, depth, projection: new T.Vector3(0.35, 0.99, h), focus: 0, detail: 0 }
  let ms = performance.now()
  Object.defineProperty(performance, 'now', { configurable: true, value: () => ms })
  function frame(x, active, enabled = true, dt = 17) {
    ms += dt
    lens.position.x += x
    pass.frameHeight(renderer, lens, enabled)
    let width
    pass.draw(renderer, scene, lens, sun, () => {
      width = pass.sceneDepth.image.width
      if (active !== !!pass.sampleShift || (active ? width >= canvas.width || width < 960 : width !== canvas.width))
        throw Error('Incorrect background depth or jitter ' + [active, width, canvas.width])
      return layer
    })
    if (pass.pending() !== active) throw Error('Unexpected temporal frame')
    const row = new Uint8Array(128 * 4)
    gl.readPixels(0, canvas.height / 2, 128, 1, gl.RGBA, gl.UNSIGNED_BYTE, row)
    if (gl.getError() || gl.isContextLost()) throw Error('Invalid WebGL frame')
    return { row, width }
  }
  try {
    pass.street(true)
    for (let i = 0; i < 64; i++) pixels.set(i % 2 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4)
    pixels.set([81, 0, 0, 128], 66 * 4)
    pixels.set([0, 240, 0, 0], 68 * 4)
    colour.needsUpdate = true
    const native = frame(0, false)
    const moving = frame(0.03, true)
    for (let x = 0; x < 64; x++) {
      const k = x * 4
      const c = moving.row[k] - moving.row[k + 2]
      if ((x % 2 ? c : -c) < 135) throw Error('Blurred lens stripe ' + x)
      for (const channel of [0, 1, 2])
        if (Math.abs(native.row[k + channel] - moving.row[k + channel]) > 2)
          throw Error('Lens changed during movement')
    }
    if (moving.row[68 * 4 + 1] < moving.row[69 * 4 + 1] + 80)
      throw Error('Additive foreground lost ' + moving.row.slice(68 * 4, 70 * 4))
    for (const channel of [0, 1, 2]) {
      const at = 66 * 4 + channel
      if (Math.abs(moving.row[at] - native.row[at]) > 4)
        throw Error('Partial foreground coverage changed ' + [native.row[at], moving.row[at]])
    }
    pixels.fill(0)
    colour.needsUpdate = true
    const clear = frame(0.03, true).row
    for (let x = 0; x < 72; x++)
      if (Math.abs(clear[4 * x] - clear[4 * x + 2]) > 15)
        throw Error('Foreground left a trail')
    frame(0, false)
    frame(0.03, true)
    frame(0.03, false, false)
    frame(0.03, false)
    frame(0.03, true)
    frame(4, false)
    frame(0.03, true)
    frame(0.03, false, true, 320)
    frame(0.03, true)
    lens.fov = 40
    lens.updateProjectionMatrix()
    frame(0.03, false)
    frame(0.03, true)
    pass.street(false)
    frame(0.03, false)
    // Keep the same drawing buffer, now displayed at 1x. A single stall
    // cannot reduce quality. Sustained load may, but never across a stop.
    renderer.setPixelRatio(1)
    renderer.setSize(w, h)
    frame(0, false)
    for (let i = 0; i < 16; i++) frame(0.02, false, true, i === 2 ? 150 : 16)
    for (let i = 0; i < 15; i++) frame(0.02, false, true, 20)
    const light = frame(0.02, true, true, 20)
    if (frame(0.02, true).width !== light.width) throw Error('Changed level partway through a move')
    frame(0, false)
    for (let i = 0; i < 15; i++) frame(0.02, false, true, 33)
    const overload = frame(0.02, true, true, 33)
    if (light.width <= overload.width || overload.width < w * 0.82 - 1)
      throw Error('Incorrect adaptive scaling ' + [light.width, overload.width])
    frame(0.02, true)
    frame(0, false)
    frame(0.02, false)
    renderer.setSize(960, 576)
    for (let i = 0; i < 18; i++) frame(0.02, false, true, 33)
    return { native: native.width, moving: moving.width, light: light.width, overload: overload.width }
  } finally {
    delete performance.now
    colour.dispose()
    depth.dispose()
    wall.material.dispose()
    wall.geometry.dispose()
    pass.dispose()
    renderer.dispose()
    canvas.remove()
  }
})
