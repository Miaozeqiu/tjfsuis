// Inspect the actual buffers before the display filter. A post-process
// blur must not be able to pass this test in place of edge coverage.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    const w = 1600, h = 900
    renderer.setSize(w, h)
    document.body.append(renderer.domElement)
    const scene = new T.Scene()
    scene.background = new T.Color(0)
    const sun = new T.DirectionalLight()
    const camera = new T.PerspectiveCamera(65, w / h, 0.12, 120)
    const pass = daylightPass(true)
    const plane = new T.PlaneGeometry(8, 0.14)
    const paint = new T.MeshBasicMaterial({ color: 0xffffff })
    const seen = new Map()
    for (const y of [1.4, -1.4]) {
      const rail = new T.Mesh(plane, paint)
      rail.name = y > 0 ? 'stone-ledge' : 'south-fabric'
      rail.position.set(0, y, -5)
      rail.rotation.z = 0.17
      rail.onBeforeRender = () => {
        const target = renderer.getRenderTarget()
        const actual = gl.getParameter(gl.SAMPLES)
        if (actual !== target.samples) throw Error('Incorrect sample count ' + actual + '/' + target.samples)
        seen.set(y > 0 ? 'background' : 'live', target)
      }
      scene.add(rail)
    }
    let now = 1000
    const clock = Object.getOwnPropertyDescriptor(performance, 'now')
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
    function frame(profile, expected, move = true, dt = 1000 / 60) {
      now += dt
      if (move) camera.position.x += 0.03
      seen.clear()
      pass.frameHeight(renderer, camera, true, false, profile)
      const action = pass.widen(renderer, scene, camera, true)
      if (action) pass.narrow(camera)
      if (action !== expected) throw Error(profile + ' drew ' + action + ', expected ' + expected)
      pass.draw(renderer, scene, camera, sun, () => undefined)
      if (gl.isContextLost() || gl.getError()) throw Error('Invalid draw ' + profile)
      return [seen.get('background'), seen.get('live')]
    }
    // A white rectangle on black can produce fractional red only along
    // its silhouette. Read linear RGBA16F, between 1/16 and 31/32.
    function partial(target, top) {
      const data = new Uint16Array(1000 * 256 * 4)
      renderer.readRenderTargetPixels(target, target.width / 2 - 500,
        target.height / 2 + (top ? 64 : -320), 1000, 256, data)
      let count = 0
      for (let i = 0; i < data.length; i += 4) if (data[i] > 0x2c00 && data[i] < 0x3bc0) count++
      if (gl.getError() || count < 500) throw Error('Lost fractional coverage on ' + (top ? 'scene' : 'live') + ': ' + count)
      return count
    }
    try {
      if (!renderer.extensions.has('EXT_color_buffer_float')) return { hdr: false }
      pass.street(true)
      const [native] = frame('balanced', false)
      if (native.samples < 2) return { msaa: false }
      const [back, front] = frame('balanced', 'capture')
      if (back.width <= w || back.samples < 2 || front !== native || front.width !== w)
        throw Error('Missing moving coverage or redundant full-size surface')
      const background = partial(back, true)
      const live = partial(front, false)
      const [cached, current] = frame('balanced', 'reuse')
      if (cached || current !== native) throw Error('Lost background reuse or redrew the live layer into the cache')
      partial(current, false)
      frame('speed', false)
      const [fast, light] = frame('speed', 'capture')
      if (fast.samples || light.samples || light.width >= w) throw Error('Speed inherited the balanced surfaces')
      frame('balanced', false)
      const [again, moving] = frame('balanced', 'capture')
      if (moving !== native || again.samples < 2) throw Error('Coverage not restored after preset switch')
      partial(again, true)
      if (frame('balanced', false, false)[0] !== native || pass.pending()) throw Error('Stale moving image at rest')
      const samples = [again.samples, native.samples]
      if (again.samples === 2 && native.samples === 4) {
        for (let i = 0; i < 4; i++) {
          frame('balanced', 'capture')
          frame('balanced', false, true, 50)
        }
        const [saved, direct] = frame('balanced', 'capture')
        if (saved.samples !== 2 || direct.samples || direct.width !== w) throw Error('Lost full-width 2x backdrop')
        partial(saved, true)
        const [cache, layer] = frame('balanced', 'reuse')
        if (cache || layer !== direct) throw Error('Direct surface disabled background reuse')
        if (frame('balanced', false, false)[0] !== native) throw Error('Direct surface survived a stop')
      }
      return { samples, background, live }
    } finally {
      if (clock) Object.defineProperty(performance, 'now', clock)
      else delete performance.now
      pass.dispose()
      paint.dispose()
      plane.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  })
