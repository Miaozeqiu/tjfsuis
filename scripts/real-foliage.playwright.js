// Render the same real foliage twice at each crossover. Moving the
// projection by an integer pixel offset should translate the silhouette,
// with no new screen-space holes. Wind and camera distance stay fixed.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const { photoTrees } = await import('/src/real3d/trees.ts')
    const asset = '/game/real/'
    const tex = new T.TextureLoader()
    const [{ scene: model }, ash, branches, bark] = await Promise.all([
      new GLTFLoader().loadAsync(asset + 'campus-trees.glb'),
      tex.loadAsync(asset + 'ash.png'),
      tex.loadAsync(asset + 'binhai-branches.webp'),
      tex.loadAsync(asset + 'bark_platanus.jpg'),
    ])
    const scene = new T.Scene()
    const trees = photoTrees(model, { ash, oak: ash, branches, bark }, true)
    trees.plant(scene, [{ x: 0, z: 0, h: 8, width: 8, angle: 0.54, index: 0 }])
    const size = 256
    const renderer = new T.WebGLRenderer({ alpha: true })
    const targets = [0, Math.min(renderer.capabilities.maxSamples, 4)].map(
      (samples) => new T.WebGLRenderTarget(size, size, { samples }),
    )
    renderer.setClearColor(0, 0)
    const camera = new T.PerspectiveCamera(12, 1, 0.1, 190)
    const light = new T.DirectionalLight(0xffffff, 3)
    light.position.set(2, 3, 4)
    scene.add(light, new T.HemisphereLight())
    const errors = []
    renderer.debug.onShaderError = (gl, p, v, f) =>
      errors.push(gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f))
    try {
      const results = []
      for (const target of targets)
        for (const d of [53, 132])
          for (const shift of [5, 6]) {
            camera.position.set(0, 4, d)
            camera.fov = (Math.atan(6 / d) * 360) / Math.PI
            camera.updateMatrixWorld(true)
            function sample(offset) {
              camera.setViewOffset(size, size, -offset, 0, size, size)
              trees.update(camera, 0)
              const layers = scene.children.filter((o) => o.visible && o.name.startsWith('foliage-'))
              if (
                layers.length !== (d === 53 ? 3 : 2) ||
                layers.some(
                  (o) =>
                    !o.customDepthMaterial || o.material.map !== ash || o.customDepthMaterial.map !== ash,
                )
              )
                throw Error('Missing crossover at ' + d)
              renderer.setRenderTarget(target)
              renderer.render(scene, camera)
              renderer.setRenderTarget(null)
              const a = new Uint8Array(size * size * 4)
              renderer.readRenderTargetPixels(target, 0, 0, size, size, a)
              if (errors.length) throw Error(errors.join(' '))
              return a
            }
            const a = sample(0),
              b = sample(shift)
            let count = 0,
              changed = 0
            for (let y = 0; y < size; y++)
              for (let x = 0; x < size - shift; x++) {
                const j = (x + y * size) * 4 + 3
                if (a[j] > 127) count++
                if (a[j] > 0.5 * 255 !== b[j + 4 * shift] > 0.5 * 255) changed++
              }
            // Allow a few scan-conversion and mip rounding differences at tips.
            if (count < 3000 || changed > count * 0.004)
              throw Error('Unstable leaf edges ' + [d, shift, count, changed])
            results.push({ samples: target.samples, d, shift, count, changed })
          }
      // Sample the whole projected-size range, including the exact points
      // where the renderer stops submitting a fully collapsed generation.
      camera.clearViewOffset()
      camera.fov = 44
      camera.far = 400
      camera.updateProjectionMatrix()
      let last = [0, 0, 0],
        previous = [0, 0],
        drops = 0
      for (let i = 25 * 4; i <= 205 * 4; i++) {
        const d = i / 4
        camera.position.z = d
        trees.update(camera, 0, 720)
        const weights = [0, 0, 0]
        const bark = scene.children.filter((o) => o.visible && o.name.startsWith('bark-'))
        if (bark.length !== 1 || !bark[0].customDepthMaterial) throw Error('Stem depth at ' + d)
        const fade = bark[0].geometry.attributes.thinning
        const pair = [fade.getX(0), fade.getY(0)]
        for (const obj of scene.children) {
          if (!obj.visible || !obj.name.startsWith('foliage-')) continue
          const group = Number(obj.name.slice(-1))
          weights[group] = obj.geometry.attributes.treeMask.getW(0)
        }
        if (i > 100) {
          for (let j = 0; j < 3; j++) {
            if (Math.abs(last[j] - weights[j]) > 0.025) throw Error('Frond scale discontinuity ' + d)
            if (!weights[j] && last[j]) {
              drops++
              if (pair[j] !== 1) throw Error('Early branch removal ' + d)
            }
          }
          if (pair.some((w, j) => w < previous[j] || w - previous[j] > 0.011))
            throw Error('Branch discontinuity ' + d)
        }
        last = weights
        previous = pair
      }
      if (drops !== 2) throw Error('Missing branch transition')
      camera.position.z = 100
      const detail = (height, fov) => {
        camera.fov = fov
        camera.updateProjectionMatrix()
        trees.update(camera, 0, height)
        return scene.children.filter((o) => o.visible && o.name.startsWith('foliage-')).length
      }
      if (detail(720, 44) !== 2 || detail(720, 22) !== 3 || detail(1440, 44) !== 3)
        throw Error('Projected detail')
      return results
    } finally {
      targets.forEach((t) => t.dispose())
      scene.traverse((o) => {
        if (o.isMesh) {
          o.customDepthMaterial?.dispose()
          o.material.dispose()
          o.geometry.dispose()
          o.dispose?.()
        }
      })
      bark.dispose()
      ash.dispose()
      branches.dispose()
      renderer.dispose()
    }
  })
