// Count live GPU resources while smoke groups split, merge and expire. Do
// not include campus assets, post-processing or the weapon in this bound.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { smokeBank } = await import('/src/real3d/smokeScreen.ts')
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    const scene = new T.Scene()
    const sun = new T.DirectionalLight()
    sun.position.set(1, 1, 0)
    const size = [325, 183]
    const camera = new T.PerspectiveCamera(65, size[0] / size[1], 0.08, 100)
    const panel = new T.WebGLRenderTarget(...size, {
      depthTexture: new T.DepthTexture(...size, T.UnsignedIntType),
    })
    const counts = () => {
      const { textures, geometries } = renderer.info.memory
      if (gl.getError() || gl.isContextLost()) throw Error('Invalid smoke pass')
      return [textures, geometries, renderer.info.programs.length]
    }
    const identical = (a, b) => {
      if (a.some((v, i) => v !== b[i])) throw Error('GPU counts ' + a + ' expected ' + b)
    }
    const runs = []
    camera.position.set(0, 1.5, 10)
    function frame(bank, visible = true) {
      const prev = renderer.getRenderTarget()
      camera.updateMatrixWorld(true)
      bank.draw(renderer, camera, sun, panel.depthTexture, panel.width, panel.height)
      if (renderer.getRenderTarget() !== prev) throw Error('Smoke left a framebuffer bound')
      if (visible !== bank.uniforms.smoking.value) throw Error('Wrong smoke coverage')
      return counts()
    }
    try {
      renderer.setRenderTarget(panel)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      const start = counts()
      for (const mobile of [false, true]) {
        const bank = smokeBank(mobile)
        try {
          await bank.prepare()
          const create = id => {
            const field = bank.create({ id, x: ((id % 3) - 1) * 0.5, y: 0.084, z: -3 }, 0)
            field.advance(5.2, 12.8)
            return field
          }
          const steady = []
          let peak = 0
          for (const mode of ['balanced', 'speed', 'quality', 'balanced']) {
            bank.quality(mode)
            const list = []
            let first
            for (const n of [1, 5, 8, 9, 16, 24, 22, 9, 8, 4, 1]) {
              while (list.length < n) list.push(create(list.length + 1))
              while (list.length > n) list.pop().dispose()
              const live = frame(bank)
              first ??= live
              const groups = Math.ceil(n / 8)
              // One arrival texture and one illumination texture per group.
              // The two geometries and the output are shared by all groups.
              identical(live.slice(0, 2), [first[0] + 2 * (groups - 1), first[1]])
              peak = Math.max(peak, live[0] - start[0])
            }
            for (const field of list) field.dispose()
            const clean = frame(bank, false)
            if (steady.length) identical(steady, clean)
            else steady.push(...clean)
            if (clean[0] !== start[0] + 2) throw Error('Retained volume or light map')
          }
          runs.push({ mobile, peak, idle: steady[0] - start[0] })
        } finally {
          bank.dispose()
        }
        identical(counts(), start)
      }
      return runs
    } finally {
      renderer.setRenderTarget(null)
      panel.dispose()
      renderer.dispose()
    }
  })
