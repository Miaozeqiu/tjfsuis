// Isolate one neutral wall and change only the diffuse radiance of the return.
// Read the actual half-resolution pass on the GPU before tone mapping.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { createBounce } = await import('/src/real3d/bounce.ts')
    const renderer = new T.WebGLRenderer({ antialias: false })
    const errors = []
    renderer.debug.onShaderError = (gl, p, v, f) => {
      errors.push(gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
    }
    const width = 257,
      height = 129
    const rgba = new Float32Array(width * height * 4)
    const range = new Float32Array(width * height * 4)
    const colour = new T.DataTexture(rgba, width, height, T.RGBAFormat, T.FloatType)
    const depth = new T.DataTexture(range, width, height, T.RGBAFormat, T.FloatType)
    const near = 0.18,
      far = 620,
      focal = 152
    const size = new T.Vector2(width, height)
    const sunDirection = new T.Vector3()
    const bounce = createBounce({
      lightView: { value: sunDirection },
      colour: { value: colour },
      depth: { value: depth },
      size: { value: size },
      focal: { value: focal },
      clipping: { value: new T.Vector2(near, far) },
    })
    try {
      const test = (shape, light) => {
        for (let i = 0; i < width; i++)
          for (let j = 0; j < height; j++) {
            const pos = (j * width + i) * 4
            const x = (i + 0.5 - width / 2) / focal,
              receiver = x < 0
            const z =
              shape === 'slope'
                ? 3 / (1 + 0.25 * x)
                : receiver
                  ? 3
                  : shape === 'lip'
                    ? 2.86
                    : shape === 'foreground'
                      ? 1.85
                      : shape === 'far'
                        ? 12
                        : shape === 'near'
                          ? 3 / (1 + 2.4 * x)
                          : shape === 'sky'
                            ? far
                            : 3
            rgba.set([...(receiver ? [0.36, 0.36, 0.36] : light), 1], pos)
            range[pos] = (1 - near / z) / (1 - near / far)
          }
        colour.needsUpdate = depth.needsUpdate = true
        bounce.draw(renderer)
        const target = renderer.getRenderTarget()
        if (target.width !== 129 || target.height !== 65) throw Error('Odd size')
        const data = new Uint16Array(129 * 65 * 4)
        renderer.readRenderTargetPixels(target, 0, 0, 129, 65, data)
        if (errors.length) throw Error(errors.join(' '))
        const average = [0, 0, 0]
        for (let x = 56; x < 63; x++)
          for (let y = 12; y < 53; y++)
            for (let c = 0; c < 3; c++)
              average[c] += T.DataUtils.fromHalfFloat(data[(y * 129 + x) * 4 + c]) / (7 * 41)
        return average.map((v) => Number(v.toFixed(4)))
      }
      const red = [1.8, 0.05, 0.05],
        blue = [0.05, 0.05, 1.8]
      const flat = test('flat', red),
        slope = test('slope', red),
        farPlane = test('far', red),
        sky = test('sky', red)
      const warm = test('near', red),
        cool = test('near', blue),
        dark = test('near', [0, 0, 0])
      for (const sample of [flat, slope, farPlane, sky])
        if (sample.some((v) => !Number.isFinite(v) || Math.abs(v - 1) > 0.003))
          throw Error('Light leaking through geometry ' + sample)
      if (
        !(
          warm[0] > warm[2] + 0.03 &&
          cool[2] > cool[0] + 0.03 &&
          dark[0] < 0.95 &&
          dark[0] > 0.34 &&
          Math.abs(warm[0] - cool[2]) < 0.001
        )
      )
        throw Error(JSON.stringify({ warm, cool, dark }))
      // Light from the right should cast the shadow of a 14 cm lip
      // onto the wall on its left. Reversing the light clears the shadow.
      const grey = [0.36, 0.36, 0.36]
      sunDirection.set(1, 0, 0.32).normalize()
      const lip = test('lip', grey)
      const flatSun = test('flat', grey),
        slopeSun = test('slope', grey)
      const foreground = test('foreground', grey)
      sunDirection.x *= -1
      const away = test('lip', grey)
      const opposite = test('foreground', grey)
      if (
        !(
          away[0] - lip[0] > 0.08 &&
          Math.abs(foreground[0] - opposite[0]) < 0.005 &&
          Math.abs(flatSun[0] - 1) < 0.003 &&
          Math.abs(slopeSun[0] - 1) < 0.003
        )
      )
        throw Error(JSON.stringify({ lip, away, foreground, opposite, flatSun, slopeSun }))
      size.set(192, 96)
      bounce.draw(renderer)
      if (renderer.getRenderTarget().width !== 96 || renderer.getRenderTarget().height !== 48)
        throw Error('Resize')
      renderer.setRenderTarget(null)
      const { daylightPass } = await import('/src/real3d/daylight.ts')
      const modes = []
      const scene = new T.Scene()
      scene.background = new T.Color(0.28, 0.31, 0.26)
      const camera = new T.PerspectiveCamera(60, 2, 0.18, 620),
        sun = new T.DirectionalLight()
      const has = renderer.extensions.has.bind(renderer.extensions)
      const canvas = renderer.domElement
      document.body.appendChild(canvas)
      const gl = renderer.getContext()
      for (const [width, floating, passes] of [
        [381, true, 1],
        [803, false, 1],
        [803, true, 2],
      ]) {
        renderer.extensions.has = (k) => (k === 'EXT_color_buffer_float' ? floating && has(k) : has(k))
        renderer.setSize(width, 71)
        const pass = daylightPass()
        renderer.info.autoReset = false
        renderer.info.reset()
        const initial = renderer.info.memory.textures
        try {
          pass.draw(renderer, scene, camera, sun)
          const pixel = new Uint8Array(4)
          gl.readPixels(100, 30, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          if (
            errors.length ||
            gl.getError() !== gl.NO_ERROR ||
            renderer.info.render.calls !== passes ||
            pixel[0] < 40
          )
            throw Error(
              JSON.stringify({
                width,
                floating,
                errors,
                calls: renderer.info.render.calls,
                pixel: [...pixel],
              }),
            )
          modes.push({ width, floating, passes })
        } finally {
          pass.dispose()
        }
        if (renderer.info.memory.textures > initial) throw Error('Render target leak')
      }
      canvas.remove()
      return { flat, slope, farPlane, sky, warm, cool, dark, modes, lip, away, flatSun, slopeSun }
    } finally {
      renderer.setRenderTarget(null)
      bounce.dispose()
      colour.dispose()
      depth.dispose()
      renderer.dispose()
    }
  })
