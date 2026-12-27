// Compare the GPU response to a subpixel track across the western roof.
// Interior samples exclude the gable trim and the high-contrast silhouette.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const engine = performance.getEntriesByType('resource').find((e) => /\/three\.js(\?|$)/.test(e.name))
    const T = await import(engine.name)
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    const renderer = new T.WebGLRenderer({ antialias: true })
    const errors = []
    renderer.debug.onShaderError = (gl, p, v, f) =>
      errors.push(gl.getProgramInfoLog(p), gl.getShaderInfoLog(f))
    try {
      buildAxis(model)
      model.finish()
      const scene = model.scene
      const sun = new T.DirectionalLight(),
        sky = new T.HemisphereLight()
      photo.apply(scene, new T.Mesh(), sun, sky, model.blocks)
      const roof = scene.children.find((m) => m.userData.surface === 'roof')
      if (!roof?.material.isMeshStandardMaterial || !roof.material.normalMap) throw Error('Roof PBR')
      const ray = new T.Raycaster()
      const y = (x) => {
        ray.set(new T.Vector3(x, 31, 17), new T.Vector3(0, -1, 0))
        const hit = ray.intersectObject(roof, false)[0]
        if (!hit) throw Error('Roof gap ' + x)
        return hit.point.y
      }
      let steps = 0
      for (const side of [-1, 1])
        for (const pitch of [-1, 1]) {
          for (let i = 1; i < 32; i++) {
            const x = side * 34 + pitch * 10.45 * (1 - i / 32)
            const step = y(x - pitch * 0.002) - y(x + pitch * 0.002)
            if (step < 0.033 || step > 0.047) throw Error('Tile lip ' + [x, step])
            steps++
          }
        }
      for (const node of scene.children) node.visible = node === roof
      scene.add(sun, sky, sun.target)
      sun.position.copy(photo.sunOffset)
      const gl = renderer.getContext()
      const w = 256,
        h = 128
      renderer.setSize(w, h)
      const response = []
      for (const span of [14, 48, 112]) {
        const cam = new T.OrthographicCamera(-span, span, span / 2, -span / 2, 0.18, 240)
        const draw = (offset) => {
          const x = -39 + offset
          cam.position.set(x - 26, 77, 17)
          cam.lookAt(x, 25, 17)
          renderer.render(scene, cam)
          const pixels = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          if (errors.length || gl.getError()) throw Error(errors.join(' ') || 'GPU')
          return pixels
        }
        const a = draw(0),
          b = draw((0.18 * span) / h)
        let sum = 0,
          brightness = 0,
          count = 0
        for (let dx = -Math.floor((7 * h) / span); dx < (7 * h) / span; dx++)
          for (let dy = -Math.floor((3 * h) / span); dy < (3 * h) / span; dy++) {
            const k = 4 * ((h / 2 + dy) * w + w / 2 + dx)
            sum += Math.abs(a[k] - b[k])
            brightness += a[k]
            count++
          }
        response.push([span, Number((sum / count).toFixed(2)), Number((brightness / count).toFixed(2))])
      }
      if (response.some(([, change, red]) => red < 35 || red > 250 || change > 16))
        throw Error(JSON.stringify(response))
      return { steps, response }
    } finally {
      model.dispose()
      photo.dispose()
      renderer.dispose()
    }
  })
