// Cast through the assembled scene. A correct glass position on its own
// doesn't rule out an old wall or a second window in front of the pane.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { auditorium, auditoriumHeight } = await import('/src/binhai3d/auditorium.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const m = new Model(true, photo.windows)
    try {
      const classic = new Model(true),
        surveyed = new Model(true, photo.windows)
      auditorium(classic)
      auditorium(surveyed)
      const collision = (o) => JSON.stringify([o.blocks, o.obstacles])
      if (collision(classic) !== collision(surveyed) || classic.scene.getObjectByName('auditorium-glass'))
        throw Error('Map drift')
      buildAxis(m)
      m.finish()
      const scene = m.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), m.blocks)
      scene.updateMatrixWorld(true)
      const parts = []
      // Raycaster cannot see the discarded centre of the 6.3 km background
      // plane. Its shader cuts out the entire campus in district.ts.
      scene.traverseVisible((o) => {
        if (o.isMesh && o.name !== 'binhai-outskirts') parts.push(o)
      })
      const windows = scene.getObjectByName('auditorium-glass'),
        doors = scene.getObjectByName('auditorium-doors')
      if (!doors.material.transparent || doors.geometry.attributes.position.count !== 96)
        throw Error('Expected six doors and six transoms per entrance')
      let discs = 0,
        lights = 0,
        leaves = 0,
        risers = 0,
        wing = 0
      const ray = new T.Raycaster()
      for (const side of [-1, 1]) {
        function hit(u, y, depth = 2.8, range = 6) {
          ray.set(new T.Vector3(side * (31 + depth), y, -28.5 - u * side), new T.Vector3(-side, 0, 0))
          ray.far = range
          return ray.intersectObjects(parts, false)[0]
        }
        const check = (o, x, u, y) => {
          const first = hit(u, y, 2.8, 8)
          if (first?.object !== o || Math.abs(first.point.x - side * x) > 0.003)
            throw Error(
              [side, u, y, o.name, first?.object.name, first?.object.userData.surface, first?.point.x].join(
                ' ',
              ),
            )
          if (first.face.normal.x * side < 0.99) throw Error('Inverted pane')
        }
        for (const u of [-7.03, 7.03]) {
          for (const a of [0.38, 1.91, 3.63, 5.51])
            check(windows, 30.669, u + Math.cos(a) * 0.96, 7.11 + Math.sin(a) * 0.96)
          const lip = hit(u + 1.415, 7.11)
          if (lip?.object.name !== 'auditorium-stone' || lip.point.x * side < 31.14)
            throw Error('Missing stone ring')
          discs++
        }
        for (const u of [-17.525, -13.575, 13.575, 17.525]) {
          check(windows, 26.63, u + 0.161, 2.61)
          check(windows, 26.705, u + 0.161, 7.15)
          wing += 2
        }
        for (let i = -4; i < 4; i++) {
          check(windows, 30.628, (i + 0.5) * 0.734, 7.11)
          lights++
        }
        for (let i = -3; i < 3; i++) {
          const u = (i + 0.5) * 1.08
          for (const y of [2.59, 3.67]) {
            check(doors, 30.565, u, y)
            if (hit(u, y, -0.47, 2.92)) throw Error('Vestibule blocked')
          }
          leaves++
        }
        for (let i = 0; i < 5; i++) {
          const x = side * (37.79 - i * 0.425),
            z = -28.19
          ray.set(new T.Vector3(x, 1.35, z), new T.Vector3(0, -1, 0))
          ray.far = 2
          const h = ray.intersectObjects(parts, false)[0]?.point.y
          if (!h || Math.abs(h - (i + 1) * 0.16) > 0.016 || Math.abs(h - auditoriumHeight(x, z)) > 0.09)
            throw Error('Stair profile ' + [side, i, h, auditoriumHeight(x, z)])
          risers++
        }
      }
      // A perspective varying can deviate by a few ulps even if each
      // corner stores exactly the same glass type. Check an oblique view
      // for leakage of the square backing outside the circular opening.
      const renderer = new T.WebGLRenderer({ antialias: false })
      const target = new T.WebGLRenderTarget(320, 320)
      let leaks = 0,
        misses = 0,
        samples = 0
      try {
        const probe = new T.Scene()
        probe.add(new T.Mesh(windows.geometry, windows.material))
        const eye = new T.PerspectiveCamera(42, 1, 0.1, 40)
        eye.position.set(-35.72, 7.73, -37.19)
        eye.lookAt(-30.669, 7.11, -35.53)
        renderer.setRenderTarget(target)
        renderer.setClearColor(0xff00ff)
        renderer.render(probe, eye)
        const pixels = new Uint8Array(320 * 320 * 4)
        renderer.readRenderTargetPixels(target, 0, 0, 320, 320, pixels)
        const plane = new T.Plane(new T.Vector3(1, 0, 0), 30.669)
        const point = new T.Vector3(),
          ndc = new T.Vector2()
        for (let y = 0; y < 320; y++)
          for (let x = 0; x < 320; x++) {
            ray.setFromCamera(ndc.set((x + 0.5) / 160 - 1, (y + 0.5) / 160 - 1), eye)
            if (!ray.ray.intersectPlane(plane, point)) continue
            const r = Math.hypot(point.z + 35.53, point.y - 7.11)
            if (Math.abs(point.z + 35.53) > 1.18 || Math.abs(point.y - 7.11) > 1.18) continue
            const i = (y * 320 + x) * 4
            const empty = pixels[i] === 255 && pixels[i + 1] === 0 && pixels[i + 2] === 255
            if (r > 1.224) {
              samples++
              if (!empty) leaks++
            }
            if (r < 1.163 && empty) misses++
          }
        if (samples < 1000 || leaks || misses)
          throw Error('Oculus mask ' + JSON.stringify({ samples, leaks, misses }))
      } finally {
        target.dispose()
        renderer.dispose()
      }
      return { discs, lights, leaves, risers, wing, samples, leaks, misses }
    } finally {
      photo.dispose()
      m.dispose()
    }
  })
