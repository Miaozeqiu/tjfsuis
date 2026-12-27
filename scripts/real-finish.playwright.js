// Look over a floor at a wall six metres away. Only the receiver roughness
// changes between draws. Separate glossy colour transfer from diffuse bounce.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { createBounce } = await import('/src/real3d/bounce.ts')
    const renderer = new T.WebGLRenderer()
    const w = 256,
      h = 160,
      near = 0.1,
      far = 200,
      focal = 140
    const tex = () => new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType)
    const depth = tex(),
      colour = tex()
    const pass = createBounce({
      colour: { value: colour },
      depth: { value: depth },
      clipping: { value: new T.Vector2(near, far) },
      size: { value: new T.Vector2(w, h) },
      focal: { value: focal },
      lightView: { value: new T.Vector3(0, -1, 0) },
    })
    try {
      function measure(rough, blue) {
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = 4 * (y * w + x)
            const z = y < h / 2 ? Math.min(6, focal / (h / 2 - y - 0.5)) : 6
            depth.image.data[i] = (1 - near / z) / (1 - near / far)
            colour.image.data.set(
              z < 6 ? [0.16, 0.16, 0.16, rough] : blue ? [0.06, 0.06, 1.12, 1] : [1.12, 0.06, 0.06, 1],
              i,
            )
          }
        colour.needsUpdate = depth.needsUpdate = true
        pass.draw(renderer)
        const data = new Uint16Array(40 * 8 * 4)
        renderer.readRenderTargetPixels(renderer.getRenderTarget(), 44, 14, 40, 8, data)
        const channels = [0, 0, 0]
        for (let i = 0; i < data.length; i += 4)
          for (let j = 0; j < 3; j++) channels[j] += T.DataUtils.fromHalfFloat(data[i + j]) / 320
        return channels.map((n) => +n.toFixed(3))
      }
      const matte = measure(0.9, false),
        glass = measure(0.26, false),
        mid = measure(0.53, false),
        blue = measure(0.26, true)
      const result = { matte, glass, mid, blue }
      if (
        !(
          glass[0] > mid[0] &&
          mid[0] > matte[0] + 0.025 &&
          blue[2] > glass[2] + 0.14 &&
          glass[0] > blue[0] + 0.14 &&
          matte[0] < 1.05 &&
          matte[0] > 0.91
        )
      )
        throw Error(JSON.stringify(result))
      return result
    } finally {
      renderer.setRenderTarget(null)
      pass.dispose()
      colour.dispose()
      depth.dispose()
      renderer.dispose()
    }
  })
