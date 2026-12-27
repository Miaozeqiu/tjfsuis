// Playwright CLI run-code on Vite. The flecks only appeared after the
// campus depth pass, so measure the final canvas at close-up scale.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { fleece } = await import('/src/binhai3d/fleece.ts')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const { miniature, castLayer } = await import('/src/binhai3d/portrait.ts')
    const { lightCampus, sunOffset, shadowFilter } = await import('/src/binhai3d/daylight.ts')
    const scene = new T.Scene()
    const material = fleece()
    const actor = student('nemo', material).clone()
    rig(actor, 'nemo').pose(0, 0, 0, false, true)
    actor.userData.classmate = true
    actor.traverse((part) => {
      if (part.isMesh) part.layers.enable(castLayer)
    })
    const sun = new T.DirectionalLight()
    sun.position.copy(sunOffset).setLength(20)
    sun.castShadow = true
    const rim = new T.DirectionalLight()
    const fill = new T.HemisphereLight()
    // The wall is outside the camera frustum and the moving cast layer.
    // It can only affect the belly through the sun's shadow map.
    const wall = new T.Mesh(new T.BoxGeometry(5, 5, 0.1), new T.MeshBasicMaterial())
    wall.position.copy(sun.position).setLength(7)
    wall.lookAt(0, 0, 0)
    wall.castShadow = true
    scene.add(actor, sun, rim, fill, wall)
    const lens = new T.PerspectiveCamera(29.7, 1, 0.18, 3800)
    lens.position.set(0, 0.61, 1.64)
    const n = 448
    const renderer = new T.WebGLRenderer()
    renderer.setSize(n, n)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = shadowFilter
    const gl = renderer.getContext()
    const pixels = new Uint8Array(n * n * 4)
    const at = (x, y) => ((n - y - 1) * n + x) * 4
    const luma = (i) => 0.213 * pixels[i] + 0.715 * pixels[i + 1] + 0.072 * pixels[i + 2]

    // Compare to neighbours 3 px away. A gradual change in illumination
    // across the belly cancels out, but a dark strand does not.
    function patch(x0, y0, x1, y1) {
      let dark = 0,
        light = 0,
        warmth = 0,
        energy = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = at(x, y)
          const value = luma(i)
          const mean = (luma(i - 12) + luma(i + 12) + luma(i - 12 * n) + luma(i + 12 * n)) / 4
          if (mean - value > 16) dark++
          light += value
          warmth += pixels[i] - pixels[i + 2]
          energy += (mean - value) ** 2
        }
      }
      const count = (x1 - x0) * (y1 - y0)
      return {
        dark: dark / count,
        light: light / count,
        warmth: warmth / count,
        rms: Math.sqrt(energy / count),
      }
    }

    const maxSamples = renderer.capabilities.maxSamples
    const results = []
    try {
      for (const limit of new Set([maxSamples, 0])) {
        renderer.capabilities.maxSamples = limit
        const finish = miniature(renderer)
        try {
          function draw(blocked, distance = 1.64) {
            wall.visible = blocked
            lens.position.z = distance
            finish.render(scene, lens, lens.position.z, sun)
            gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
            if (gl.getError()) throw Error('WebGL error rendering the belly')
          }
          for (const autumn of [false, true]) {
            lightCampus(!autumn, sun, fill, rim)
            draw(false)
            const lit = patch(182, 114, 310, 260)
            const shade = patch(64, 72, 116, 150)
            draw(true)
            const covered = patch(182, 114, 310, 260)
            // Frame the bib and right paw together. This catches a yellow
            // base colour even when it stays constant in building shade.
            draw(false, 3.2)
            const bib = patch(196, 201, 252, 263)
            const paw = patch(353, 274, 379, 306)
            results.push({ limit, autumn, shade, lit, covered, bib, paw })
            for (const sample of [shade, lit, covered]) {
              if (sample.dark > 0.005) throw Error('black flecks ' + JSON.stringify(sample))
              if (sample.rms < 1) throw Error('lost hair texture')
            }
            if (shade.warmth < 12 || lit.light - shade.light < 20) throw Error('cold or flat belly shadow')
            if (lit.light - covered.light < 10) throw Error('missing building shadow')
            if (Math.abs(lit.warmth - covered.warmth) > 10 || lit.warmth > shade.warmth + 3)
              throw Error('belly colour shifts in sunlight ' + JSON.stringify({ autumn, lit, shade, covered }))
            if (Math.abs(bib.warmth - paw.warmth) > 8)
              throw Error('belly and paw colour mismatch ' + JSON.stringify({ autumn, bib, paw }))
          }
        } finally {
          finish.dispose()
        }
      }
      return results
    } finally {
      renderer.capabilities.maxSamples = maxSamples
      wall.geometry.dispose()
      wall.material.dispose()
      sun.shadow.dispose()
      material.undercoat.dispose()
      material.dispose()
      renderer.dispose()
    }
  })
