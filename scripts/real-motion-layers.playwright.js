// A one-pixel grating in the lens must neither pass through the smaller
// campus target nor linger in its history. Also cover additive-only light.
;async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { daylightPass } = await import('/src/real3d/daylight.ts')
  const { motionResolve } = await import('/src/real3d/reconstruct.ts')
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
  // Changing MSAA at a fixed size replaces renderbuffers without
  // changing the texture count exposed by Three. Track this canvas only.
  const live = ['Framebuffer', 'Renderbuffer', 'Texture'].map(kind => {
    const objects = new Set()
    const create = gl['create' + kind], release = gl['delete' + kind]
    gl['create' + kind] = function () {
      const item = create.call(this)
      if (item) objects.add(item)
      return item
    }
    gl['delete' + kind] = function (item) {
      objects.delete(item)
      release.call(this, item)
    }
    return objects
  })
  const lens = new T.PerspectiveCamera(62, w / h, 0.1, 160)
  const sun = new T.DirectionalLight()
  const scene = new T.Scene()
  // A neutral wall keeps the horizon and the sun out of the test pattern.
  const wall = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: 0x343434 }))
  wall.position.z = -4
  scene.add(wall)
  const pass = daylightPass(true)
  let samples
  wall.onBeforeRender = () => { samples = renderer.getRenderTarget()?.samples }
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
    return { row, width, samples, constrained: pass.constrained() }
  }
  try {
    pass.street(true)
    for (let i = 0; i < 64; i++) pixels.set(i % 2 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4)
    pixels.set([81, 0, 0, 128], 66 * 4)
    pixels.set([0, 240, 0, 0], 68 * 4)
    colour.needsUpdate = true
    const native = frame(0, false)
    const moving = frame(0.03, true)
    if (moving.samples !== native.samples || moving.constrained) throw Error('Unloaded motion lost coverage')
    const supportsPair = [gl.RGBA16F, gl.DEPTH_COMPONENT24].every(format =>
      gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES).includes(2))
    const budget = supportsPair ? Math.min(2, native.samples) : native.samples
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
    // Same resolution before and after the sample change. Reallocating
    // the framebuffer must not detach the depth texture or blur the lens.
    for (let i = 0; i < 14; i++) frame(0.03, true, true, 23)
    const busy = frame(0.03, true, true, 23)
    if (!busy.constrained || busy.width !== moving.width || busy.samples !== budget)
      throw Error('Wrong dense screen sample budget')
    for (let i = 0; i < 64 * 4; i++)
      if (busy.row[i] !== moving.row[i]) throw Error('Foreground followed the world sample count')
    const scoped = frame(0.03, false, false)
    if (scoped.samples !== native.samples || scoped.constrained) throw Error('Scope retained motion settings')
    frame(0.03, false, true, 1400)
    if (frame(0.03, true).samples !== native.samples) throw Error('Pressure leaked across an idle gap')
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
    if (light.samples !== budget || !light.constrained) throw Error('Wrong 1x motion samples')
    if (frame(0.02, true).width !== light.width) throw Error('Changed level partway through a move')
    if (frame(0, false).samples !== native.samples || pass.constrained()) throw Error('Stop did not restore native')
    // Step every interval, drawing only at the end of each pressure window.
    function streak(count, dt) {
      for (let i = 1; i < count; i++) {
        ms += dt
        lens.position.x += 0.004
        pass.frameHeight(renderer, lens, true)
      }
      return frame(0.004, true, true, dt)
    }
    const overload = streak(16, 33)
    if (light.width <= overload.width || overload.width < w * 0.82 - 1)
      throw Error('Incorrect adaptive scaling ' + [light.width, overload.width])
    // A busy streak after changing coverage must last another full
    // measurement window. Most devices settle well before this point.
    const single = streak(32, 27)
    if (single.samples !== 0 || single.width !== overload.width)
      throw Error('Persistent overload left MSAA active or shrank the world')
    if (frame(0, false).samples !== native.samples) throw Error('Lost full coverage on recovery')
    // Alternate resize and same-size sample changes. Pressure, recovery
    // and an immediate scope draw must reuse the same set of textures.
    let retained
    for (let round = 0; round < 5; round++) {
      if (streak(16, 20).width !== light.width || streak(32, 20.5).width !== overload.width)
        throw Error('Motion scale stopped adapting')
      if (streak(32, 27).samples !== 0 || streak(120, 16).samples !== budget)
        throw Error('Missed live coverage recovery')
      const reset = frame(0, false, false)
      if (reset.samples !== native.samples || reset.constrained) throw Error('History leaked into sight')
      frame(0, false)
      const allocated = [renderer.info.memory.textures, ...live.map(items => items.size)].join('/')
      if (round && allocated !== retained) throw Error('Leaked motion target ' + [retained, allocated])
      retained = allocated
    }
    // Exercise a driver that only supports 4x and a driver with a 2x
    // intermediate step. No fake GL state or sample counts on live draws.
    for (const pair of [4, 2]) {
      const motion = motionResolve(4, pair, {})
      const step = dt => {
        ms += dt
        lens.position.z += 0.01
        motion.prepare(renderer, lens, 0.82, false, true)
        return motion.target.samples
      }
      try {
        step(17)
        for (let i = 0; i < 15; i++) if (step(22) !== 4 || motion.active) throw Error('Premature pressure')
        for (let i = 0; i < 32; i++) if (step(22) !== pair) throw Error('Premature fallback')
        if (step(22) !== (pair === 4 ? 0 : 2)) throw Error('Incorrect fallback on ' + pair + 'x')
        if (pair === 4) {
          for (let i = 0; i < 119; i++) if (step(16) !== 0) throw Error('Premature retry')
          if (step(16) !== pair) throw Error('Did not recover coverage during a long move')
          for (let i = 0; i < 32; i++) step(30)
          for (let i = 0; i < 150; i++) if (step(16) !== 0) throw Error('Coverage oscillation')
        }
        motion.invalidate()
        step(17)
        if (motion.active || motion.constrained) throw Error('Stale motion after reset')
      } finally {
        motion.dispose()
      }
    }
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
