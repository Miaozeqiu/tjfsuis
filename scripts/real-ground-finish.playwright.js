// Inspect the actual shader response. The same draw can contain both a
// dry walk and a drain cover, or road paint and metal grates.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { lanePaint } = await import('/src/binhai3d/roads.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { lakeside } = await import('/src/binhai3d/lakeside.ts')
    const { landscape } = await import('/src/binhai3d/landscape.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    const renderer = new T.WebGLRenderer()
    const target = new T.WebGLRenderTarget(8, 8)
    const pixels = new Uint8Array(8 * 8 * 4)
    const camera = new T.OrthographicCamera(-0.008, 0.008, 0.008, -0.008, 0.01, 5)
    const patch = new T.Scene()
    const shaders = new Set()
    const errors = []
    renderer.debug.onShaderError = (gl, program, v, f) =>
      errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
    try {
      buildAxis(model)
      buildings(model)
      ground(model)
      lakeside(model)
      landscape(model)
      model.finishMaps.forecourt(model)
      model.finish()
      photo.apply(model.scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      const meshes = model.scene.children
      const results = {}
      function probe(name, surface, x, z, metal = false) {
        const mesh = meshes.find(o => o.name === surface || o.userData.surface === surface)
        if (!mesh) throw Error('Missing ' + surface)
        const mat = mesh.material
        if (!shaders.has(mat)) {
          shaders.add(mat)
          const original = mat.onBeforeCompile
          mat.onBeforeCompile = (shader, r) => {
            original.call(mat, shader, r)
            // Keep the original alpha channel read by the glossy trace.
            // Report grazing and head-on reflectance before tone mapping.
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <dithering_fragment>',
              'gl_FragColor.rgb=vec3(material.specularF90,16.*material.specularColor.g,1.);',
            )
          }
        }
        patch.children = [mesh]
        camera.position.set(x, 2.5, z)
        camera.up.set(0, 0, -1)
        camera.lookAt(x, 0, z)
        renderer.setRenderTarget(target)
        renderer.render(patch, camera)
        renderer.readRenderTargetPixels(target, 0, 0, 8, 8, pixels)
        let low = 1,
          high = 0,
          grazing = 0,
          direct = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 2] !== 255) throw Error('Missing coverage at ' + name + ' ' + errors)
          const roughness = pixels[i + 3] / 255
          low = Math.min(low, roughness)
          high = Math.max(high, roughness)
          grazing = Math.max(grazing, pixels[i] / 255)
          direct = Math.max(direct, pixels[i + 1] / (16 * 255))
        }
        results[name] = { low, high, grazing, direct }
        // Dry areas must clear the local light / glossy trace thresholds
        // and scatter direct sunlight. The metal controls must still shine.
        if (metal) {
          if (high > 0.8 || grazing < 0.8 || direct < 0.02) errors.push(name)
        } else if (low < 0.79 || grazing < 0.03 || grazing > 0.25 || direct > 0.01) errors.push(name)
      }
      function firstInstance(name) {
        const matrix = new T.Matrix4()
        model.scene.getObjectByName(name).getMatrixAt(0, matrix)
        return new T.Vector3().setFromMatrixPosition(matrix)
      }
      const road = 'campus-terrain'
      probe('carriageway', road, -24, -88.5)
      probe('gate bricks', road, -7.5, 185)
      probe('access cover', road, -39.03, -45.19, true)
      probe('basketball', road, -38.25, -177)
      probe('centre stripe', road, -38.25, -173)
      probe('parking', road, -60.625, -140.5)
      probe('forecourt', 'forecourt', 1.7, 23.5)
      probe('square', 'yuexin-paving', 11.5, 71)
      const rim = firstInstance('fountain-collars')
      probe('steel collar', 'fountain-collars', rim.x + 0.08, rim.z, true)
      const kerb = firstInstance('cut-kerbs')
      probe('kerb', 'cut-kerbs', kerb.x, kerb.z)
      const paver = firstInstance('library-pavers')
      probe('library pavers', 'library-pavers', paver.x, paver.z)
      probe('arch bridge', 'bridge-granite', -141.8, -40)
      probe('lake path', 'lake-stone-walk', -134.35, -39.65)
      probe('west shore walk', 'solid', -199.875, -111.375)
      probe('north road', 'solid', -82, -676.5)
      probe('garden', 'garden-stone-walks', 41.3, 53.3)
      probe('granite band', 'solid', 18, 22)
      probe('rubber ramp', 'solid', 0.13, 189.39)
      const stripe = lanePaint(model).find(p => p.kind === 'crossing')
      probe('zebra', 'solid', stripe.x + stripe.dx * stripe.length / 2, stripe.z + stripe.dz * stripe.length / 2)
      probe('teaching court', 'class-pavers', 77, 69)
      probe('drain grate', 'solid', 93.4, 81, true)
      probe('tree pit edging', 'box:1:1', 106.67, 130)
      probe('main steps', 'entrance-stone', 1.1, 15)
      probe('side steps', 'box:0:0', 38.18, 30.72)
      probe('side landing', 'box:-1:0', -34.1, 30.8)
      probe('library landing', 'library-stone', 1.1, -69)
      probe('auditorium landing', 'auditorium-entry-stone', 34.3, -28.5)
      probe('track stripe', 'stadium-floor', 118.5, -286)
      probe('track paving', 'stadium-floor', 130.5, -295.5)
      probe('track cover', 'stadium-floor', 132, -295.5, true)
      probe('tennis baseline', 'tennis-court', 23, -171.4)
      probe('volleyball', 'volleyball-court', 120, -127)
      if (errors.length || renderer.getContext().getError()) {
        const failed = Object.fromEntries(errors.map(name => [name, results[name]]))
        throw Error(JSON.stringify({ errors, failed }))
      }
      return Object.keys(results)
    } finally {
      renderer.setRenderTarget(null)
      target.dispose()
      renderer.dispose()
      model.dispose()
      photo.dispose()
    }
  })
