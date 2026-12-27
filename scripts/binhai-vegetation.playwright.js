// Run against Vite. A contrasting wall behind the actual cutout geometry
// exposes holes through the hedge, including at the joins between instances.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Grove } = await import('/src/binhai3d/grove.ts')
    const { windShrubs } = await import('/src/binhai3d/windShrubs.ts')
    const { createWind } = await import('/src/vegetation/wind.ts')
    const { leafPrint } = await import('/src/vegetation/crown.ts')
    const { miniature } = await import('/src/binhai3d/portrait.ts')
    const { lightCampus } = await import('/src/binhai3d/daylight.ts')
    const scene = new T.Scene()
    const grove = new Grove(true)
    grove.hedge(0, 0, 5, 1, 0.93)
    grove.finish(scene)
    const wind = createWind()
    const shoots = leafPrint()
    windShrubs({ scene, grove, daylight: true }, wind, shoots)
    const hedge = scene.getObjectByName('grove-hedge-leaves').material
    scene.background = new T.Color('#fb14dc')
    const floor = new T.Mesh(new T.BoxGeometry(8, 0.2, 6), new T.MeshLambertMaterial({ color: '#b89267' }))
    floor.position.y = -0.1
    // A translucent foreground layer like the fountain spray must leave
    // coverage and the material classification of the hedge intact.
    const spray = new T.Mesh(
      new T.PlaneGeometry(5, 3),
      new T.MeshBasicMaterial({ color: '#d7e5fc', transparent: true, depthWrite: false, opacity: 0.12 }),
    )
    spray.position.set(0, 0.5, 1)
    const sun = new T.DirectionalLight()
    const sky = new T.HemisphereLight()
    const rim = new T.DirectionalLight()
    lightCampus(true, sun, sky, rim)
    sun.position.set(4, 5, 2)
    scene.add(floor, sun, sky, rim, spray)
    wind.uniforms.uSun.value.copy(sun.position).normalize()
    const w = 480,
      h = 288
    const camera = new T.PerspectiveCamera(42, w / h, 0.18, 3800)
    const renderer = new T.WebGLRenderer()
    renderer.setSize(w, h)
    const gl = renderer.getContext()
    const samples = renderer.capabilities.maxSamples
    const results = []
    // Compare the upper edges of the same hedge on two backgrounds.
    // A strip must be half covered, so one stray leaf cannot hide a flat top.
    const outline = (front, back) => {
      const edges = []
      for (let start = 0; start < w; start += 12) {
        let y = h - 1
        for (; y > h / 2; y--) {
          let covered = 0
          for (let x = start; x < start + 12; x++) {
            const i = 4 * (y * w + x) + 1
            if (Math.abs(front[i] - back[i]) < 8) covered++
          }
          if (covered >= 6) break
        }
        edges.push(y)
      }
      edges.sort((a, b) => a - b)
      return edges[edges.length - 5] - edges[4]
    }
    try {
      for (const limit of new Set([samples, 0])) {
        renderer.capabilities.maxSamples = limit
        const finish = miniature(renderer, scene)
        const tag = hedge.blendAlpha
        try {
          const render = (alpha) => {
            // Vary the stored tag after sample coverage, keeping the same
            // camera, leaves, colours, depth buffer and light direction.
            hedge.blendAlpha = alpha
            finish.render(scene, camera, 3, sun)
            const pixels = new Uint8Array(w * h * 4)
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
            if (gl.getError() !== gl.NO_ERROR) throw Error('Foliage render failed')
            return pixels
          }
          // Compare the same pixels over two opposing backdrops. Dark teal
          // leaves seen through blue spray can have more blue than green.
          const backdrop = () => {
            scene.background.set('#00ff00')
            const pixels = render(tag)
            scene.background.set('#fb14dc')
            return pixels
          }
          camera.position.set(0, 0.56, 3.1)
          camera.rotation.set(0, 0, 0)
          wind.uniforms.uClock.value = 0
          wind.uniforms.uFoot.value.set(1e4, 1e4, 0)
          const plain = render(1)
          const tagged = render(tag)
          const control = backdrop()
          let leaks = 0,
            lifted = 0,
            floorChanges = 0
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = 4 * (y * w + x)
              const delta = tagged[i + 1] - plain[i + 1]
              if (y < h * 0.15 && Math.abs(delta) > 1) floorChanges++
              if (y < h * 0.32 || y > h * 0.58) continue
              if (Math.abs(tagged[i + 1] - control[i + 1]) > 1) leaks++
              if (delta > 3) lifted++
            }
          }
          if (leaks || floorChanges || lifted < w * h * 0.01)
            throw Error('Check foliage mask ' + JSON.stringify({ limit, leaks, lifted, floorChanges }))
          const relief = outline(tagged, control)
          if (relief < 12) throw Error('Flat hedge silhouette ' + JSON.stringify({ limit, relief }))
          // Expose the seams in wind and during contact, including when
          // the neighbouring instances are planted in opposite directions.
          let flutter = 0
          for (const time of [1.27, 2.65, 4.3]) {
            wind.uniforms.uClock.value = time
            if (time > 4) wind.uniforms.uFoot.value.set(0.7, 0.46, 0.84)
            const gust = render(tag)
            const behind = backdrop()
            for (let i = 0; i < gust.length; i += 4) {
              const row = Math.floor(i / 4 / w) / h
              if (row > 0.58 && row < 0.82 && Math.abs(gust[i + 1] - tagged[i + 1]) > 8) flutter++
              if (row > 0.32 && row < 0.58 && Math.abs(gust[i + 1] - behind[i + 1]) > 1) leaks++
            }
          }
          if (leaks || flutter < 100) throw Error('Wind ' + JSON.stringify({ leaks, flutter, limit }))
          wind.uniforms.uFoot.value.set(1e4, 1e4, 0)
          // Looking down the row, a protruding lining replaces the leaves
          // with a flat rectangle. Sample horizontal detail away from edges.
          camera.position.set(3.85, 0.5, 0)
          camera.lookAt(2.5, 0.5, 0)
          const end = render(tag)
          let texturedRows = 0
          for (let y = h / 3; y < (2 * h) / 3; y++) {
            let lo = 255,
              hi = 0
            for (let x = w / 3; x < (2 * w) / 3; x++) {
              const green = end[4 * (y * w + x) + 1]
              lo = Math.min(lo, green)
              hi = Math.max(hi, green)
            }
            if (hi - lo > 8) texturedRows++
          }
          if (texturedRows < h / 6) throw Error('Flat hedge end at ' + limit + ' samples')
          // From above check the outer edge of the planting as well.
          floor.visible = spray.visible = false
          camera.position.set(0, 3.6, 0)
          camera.rotation.set(-Math.PI / 2, 0, 0)
          const spread = outline(render(tag), backdrop())
          floor.visible = spray.visible = true
          if (spread < 7) throw Error('Straight hedge sides ' + JSON.stringify({ limit, spread }))
          results.push({ limit, leaks, lifted, floorChanges, flutter, texturedRows, relief, spread })
        } finally {
          hedge.blendAlpha = tag
          finish.dispose()
        }
      }
      return results
    } finally {
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        o.geometry?.dispose()
        o.material?.dispose()
      })
      hedge.map.dispose()
      shoots.dispose()
      wind.dispose()
      grove.atlas.dispose()
      renderer.dispose()
    }
  })
