// The two permanent vine arbours flank an open, unobstructed forecourt.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { arbour } = await import('/src/binhai3d/arbour.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const T = await import('/scripts/graphics.mjs')
    const photo = await loadScene(false)
    const m = new Model(true, photo.windows)
    const renderer = new T.WebGLRenderer()
    const target = new T.WebGLRenderTarget(480, 240)
    try {
      buildAxis(m)
      const nav = ground(m)
      for (const s of [-1, 1])
        arbour(
          m,
          {
            contact() {
              throw Error('Duplicate arbour contact')
            },
          },
          s,
        )
      const paths = new Paths(m, nav)
      m.finish()
      for (const side of [-1, 1]) {
        for (let z = 10; z <= 20; z++) {
          if (paths.free(side * (z < 17 ? 11 : 12), z)) throw Error('Walk through platform edge at ' + z)
          if (!paths.free(side * 13, z) || !paths.free(side * 7, z)) throw Error('Blocked approach at ' + z)
        }
        if (paths.free(side * 9, 17) || !paths.free(side * 11, 20)) throw Error('Incorrect plinth footprint')
      }
      for (let z = 6; z <= 22; z++) if (!paths.free(0, z)) throw Error('Blocked path to lobby at ' + z)
      const vines = m.scene.children.filter((o) => o.name === 'arbour-leaves')
      if (m.scene.getObjectByName('square-canvas') || vines.length !== 2) throw Error('Square layout')
      for (const vine of vines)
        if (!vine.material.map || !vine.material.alphaTest || !vine.castShadow || !vine.receiveShadow)
          throw Error('Opaque foliage')
      const fill = new T.HemisphereLight(),
        sun = new T.DirectionalLight()
      photo.apply(m.scene, new T.Mesh(), sun, fill, m.blocks)
      m.scene.updateMatrixWorld(true)
      const sites = [
        [16.9, 12.2],
        [19.96, 12.2],
      ]
      for (const x of [-27.7, 27.7]) for (let i = 0; i < 7; i++) sites.push([x, 41.6 + 3.1 * i])
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 3.8)
      const blocked = (x, z) =>
        m.obstacles.some((o) => Math.abs(o.x - x) <= o.w / 2 && Math.abs(o.z - z) <= o.d / 2)
      for (const [x, z] of sites) {
        ray.ray.origin.set(x, 4, z)
        if (ray.intersectObject(m.scene)[0] || blocked(x, z) || !paths.free(x, z))
          throw Error('Covered paving at ' + [x, z])
        for (const dx of [-1.414, 1.414])
          for (const dz of [-1.414, 1.414])
            if (blocked(x + dx, z + dz)) throw Error('Orphan post at ' + [x + dx, z + dz])
      }
      const floor = m.scene.children.find((o) => o.userData.surface === 'squarePavers')
      const s = new T.Scene()
      sun.intensity = 0
      s.add(fill, sun, floor)
      const camera = new T.OrthographicCamera(-6, 6, 3, -3, 0.1, 50)
      camera.position.set(25, 14, 60.2)
      camera.rotation.x = -Math.PI / 2
      const errors = []
      renderer.debug.onShaderError = (gl, program, v, f) =>
        errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
      renderer.setRenderTarget(target)
      renderer.render(s, camera)
      const value = (x, z) => {
        const rgba = new Uint8Array(4 * 4 * 4)
        renderer.readRenderTargetPixels(
          target,
          Math.round((x - 19) * 40) - 2,
          Math.round((63.2 - z) * 40) - 2,
          4,
          4,
          rgba,
        )
        return rgba.filter((_, i) => i % 4 === 1).reduce((a, b) => a + b, 0) / 16
      }
      const paving = {
        open: value(21.6, 60.2),
        formerRoof: value(27.7, 60.2),
        adjacent: value(26.286, 61.24),
        formerPost: value(26.286, 61.614),
        pillar: value(29.84, 58.88),
        between: value(29.84, 59.43),
      }
      s.add(...vines)
      renderer.render(s, camera)
      m.scene.add(floor, ...vines)
      const { open, formerRoof, formerPost, adjacent, pillar, between } = paving
      if (
        errors.length ||
        !(open > 0 && formerRoof > open * 0.8 && formerPost > adjacent * 0.8 && pillar < between * 0.8)
      )
        throw Error(JSON.stringify({ errors, paving }))
      return { ...paving, clear: sites.length, clusters: vines.map((v) => v.count) }
    } finally {
      target.dispose()
      renderer.dispose()
      m.dispose()
      photo.dispose()
    }
  })
