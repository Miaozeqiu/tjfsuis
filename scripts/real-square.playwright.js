// Verify real geometry, leaf cutouts and visibility of the sky below each canopy.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { arbour } = await import('/src/binhai3d/arbour.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const m = new Model(true, photo.windows)
    const renderer = new T.WebGLRenderer()
    const target = new T.WebGLRenderTarget(480, 240)
    try {
      buildAxis(m)
      ground(m)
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
      m.finish()
      const roofs = m.scene.getObjectByName('square-canvas')
      const vines = m.scene.children.filter((o) => o.name === 'arbour-leaves')
      if (roofs?.count !== 16 || vines.length !== 2 || !roofs.castShadow || !roofs.receiveShadow)
        throw Error('Shelters')
      for (const vine of vines)
        if (!vine.material.map || !vine.material.alphaTest || !vine.castShadow || !vine.receiveShadow)
          throw Error('Opaque foliage')
      const pos = roofs.geometry.getAttribute('position')
      const normal = roofs.geometry.getAttribute('normal')
      const seam = new Map()
      for (let i = 0; i < pos.count; i++) {
        const x = Math.abs(pos.getX(i)),
          z = Math.abs(pos.getZ(i)),
          y = pos.getY(i)
        if (!Number.isFinite(normal.getY(i))) throw Error('Normal')
        if (Math.abs(x - z) > 0.00001 || y < 2.2) continue
        const k = x.toFixed(4)
        if (seam.has(k) && Math.abs(seam.get(k) - y) > 0.0001) throw Error('Open seam')
        seam.set(k, y)
      }
      if (seam.size < 15) throw Error('Missing panels')
      const fill = new T.HemisphereLight(),
        sun = new T.DirectionalLight()
      photo.apply(m.scene, new T.Mesh(), sun, fill, m.blocks)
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
      const open = value(21.6, 60.2),
        under = value(27.7, 60.2),
        adjacent = value(26.286, 61.24),
        foot = value(26.286, 61.614)
      s.add(roofs, ...vines)
      renderer.render(s, camera)
      m.scene.add(floor, roofs, ...vines)
      if (errors.length || !(under < open * 0.79 && foot < adjacent * 0.55 && foot > 0))
        throw Error(JSON.stringify({ errors, open, under, adjacent, foot }))
      return { open, under, adjacent, foot, seams: seam.size, clusters: vines.map((v) => v.count) }
    } finally {
      target.dispose()
      renderer.dispose()
      m.dispose()
      photo.dispose()
    }
  })
