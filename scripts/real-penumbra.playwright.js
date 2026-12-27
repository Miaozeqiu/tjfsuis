// Check the complete Standard material hook: the same strip moved away
// from a receiver casts a wider penumbra. No colour writes by the strip.
;async (page) =>
  page.evaluate(async () => {
    const { applySky } = await import('/src/real3d/irradiance.ts')
    const src = performance.getEntriesByType('resource').find((e) => /\/three\.js(\?|$)/.test(e.name))
    const T = await import(src.name)
    const renderer = new T.WebGLRenderer()
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    const s = new T.Scene(),
      camera = new T.OrthographicCamera(-2, 2, 0.5, -0.5, 0.1, 100)
    camera.position.z = 44
    const sun = new T.DirectionalLight(0xffffff, 2.5)
    sun.position.z = 44
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 90 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(256, 256)
    sun.shadow.bias = -0.00004
    const floor = new T.Mesh(new T.PlaneGeometry(5, 2), new T.MeshStandardMaterial({ roughness: 0.37 }))
    floor.receiveShadow = true
    const mask = new T.Mesh(
      new T.BoxGeometry(1, 2, 0.1),
      new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    )
    mask.castShadow = true
    s.add(floor, mask, sun, sun.target)
    const target = new T.WebGLRenderTarget(512, 128)
    const outer = new T.DataTexture(new Uint8Array(4), 1, 1)
    const volume = new T.Data3DTexture(new Uint8Array([0, 128, 128, 0]), 1, 1, 1)
    outer.needsUpdate = volume.needsUpdate = true
    applySky(floor.material, volume, true, outer, { value: new T.Vector2(64, 89.9) })
    try {
      function measure(separation) {
        mask.position.z = separation
        renderer.setRenderTarget(target)
        renderer.render(s, camera)
        const buf = new Uint8Array(512 * 128 * 4)
        renderer.readRenderTargetPixels(target, 0, 0, 512, 128, buf)
        const at = (x, y, channel = 0) => buf[(y * 512 + x) * 4 + channel]
        const bright = at(145, 64),
          dark = at(256, 64),
          alpha = at(210, 64, 3)
        let count = 0
        for (let y = 8; y < 120; y++)
          for (let x = 158; x < 225; x++) {
            const value = (at(x, y) - dark) / (bright - dark)
            if (value > 0.1 && value < 0.9) count++
          }
        return { bright, dark, alpha, width: count / 112 }
      }
      const near = measure(0.22),
        far = measure(18)
      if (!(far.width > near.width + 4 && near.bright > near.dark + 80 && Math.abs(far.alpha - 94) < 2))
        throw Error(JSON.stringify({ near, far }))
      return { near, far }
    } finally {
      for (const obj of [
        target,
        mask.geometry,
        floor.geometry,
        mask.material,
        floor.material,
        sun.shadow,
        volume,
        outer,
        renderer,
      ])
        obj.dispose()
    }
  })
