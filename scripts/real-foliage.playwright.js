// Render the same real foliage twice at each crossover. Moving the
// projection by an integer pixel offset should translate the silhouette,
// with no new screen-space holes. Wind and camera distance stay fixed.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { photoTrees } = await import('/src/real3d/trees.ts')
    const [{ scene: model }, maps] = await Promise.all([
      new T.GLTFLoader().loadAsync('/game/real/campus-trees.glb'),
      T.treeTextures(),
    ])
    const { branchlets } = maps
    const scene = new T.Scene()
    const trees = photoTrees(model, maps, true)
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
                    !o.customDepthMaterial ||
                    o.material.map !== branchlets ||
                    o.customDepthMaterial.map !== branchlets,
                )
              )
                throw Error('Missing crossover at ' + d)
              renderer.setRenderTarget(target)
              renderer.render(scene, camera)
              renderer.setRenderTarget(null)
              const a = new Uint8Array(size * size * 4)
              renderer.readRenderTargetPixels(target, 0, 0, size, size, a)
              if (errors.length) throw Error(errors.join(' '))
              if (!target.samples) {
                for (let k = 3; k < a.length; k += 4)
                  if (a[k] && a[k] !== 255) throw Error('Partial alpha wrote single-sample depth')
              }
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
      const pairs = [0, 2].map(level => ['','-inner'].map(layer =>
        scene.getObjectByName('foliage-0' + layer + '-lod' + level).geometry))
      const sunGeometry = scene.getObjectByName('foliage-0-sun-lod2').geometry
      for (const [shell, inside] of pairs) {
        if (shell.index !== inside.index || shell.attributes.position !== inside.attributes.position ||
            inside.drawRange.start + inside.drawRange.count !== shell.index.count)
          throw Error('Duplicate tree buffers or a missing range')
        const a = new Set(shell.index.array.subarray(0, inside.drawRange.start))
        for (const i of shell.index.array.subarray(inside.drawRange.start))
          if (a.has(i)) throw Error('Duplicate socket in two crown layers')
      }
      if (sunGeometry.index !== pairs[1][0].index) throw Error('Shadow buffers duplicated')
      for (const profile of ['quality', 'balanced', 'speed']) {
        let last = [0, 0, 0, 0, 0], previous = [0, 0], drops = 0
        for (let i = 8; i <= 250 * 8; i++) {
          const d = i / 8
          camera.position.z = d
          trees.update(camera, 0, 720, { profile })
          const weights = [0, 0, 0, 0, 0]
          const bark = scene.children.filter(o => o.visible && o.name.startsWith('bark-'))
          if (bark.length !== 1 || !bark[0].customDepthMaterial) throw Error('Stem depth at ' + d)
          const fade = bark[0].geometry.attributes.thinning
          const pair = [fade.getX(0), fade.getY(0)]
          for (const obj of scene.children) {
            if (!obj.visible || !obj.name.startsWith('foliage-')) continue
            const level = Number(obj.name.slice(-1))
            const group = obj.name.includes('-inner-') ? 3 + level / 2 : level
            weights[group] = obj.geometry.attributes.treeMask.getW(0)
          }
          const [shell, inside] = pairs[1]
          const end = profile === 'quality' ? Infinity : inside.drawRange.start
          if (sunGeometry.drawRange.count !== Infinity || shell.drawRange.count !== end ||
              pairs[0][0].drawRange.count !== pairs[0][1].drawRange.start)
            throw Error('Camera LOD leaked into the sun or overlapping draw ranges')
          if (i > 8) {
            for (let j = 0; j < weights.length; j++) {
              if (Math.abs(last[j] - weights[j]) > 0.025) throw Error('Frond scale discontinuity ' + [profile, j, d])
              if (!weights[j] && last[j]) {
                drops++
                if (j < 2 && pair[j] !== 1) throw Error('Early branch removal ' + d)
              }
            }
            if (pair.some((w, j) => w < previous[j] || w - previous[j] > (profile === 'quality' ? 0.006 : 0.017)))
              throw Error('Branch discontinuity ' + [profile, d])
          }
          last = weights
          previous = pair
        }
        if (drops !== (profile === 'quality' ? 3 : 4)) throw Error('Missing branch transition ' + [profile, drops])
      }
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
      Object.values(maps).forEach((map) => map.dispose())
      renderer.dispose()
    }
  })
