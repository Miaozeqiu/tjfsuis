// Run from /game on Vite. Check the shared plan against the physical track
// and goal frames, including both changes from a straight to a semicircle.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { track } = await import('/src/campus/binhaiPlan.ts')
    const { roadMargin } = await import('/src/binhai3d/roads.ts')
    const { field, goals } = await import('/src/binhai3d/field.ts')
    const { stands } = await import('/src/binhai3d/grandstands.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    const old = new Model()
    try {
      for (const m of [model, old]) {
        field(m, document.createElement('canvas').getContext('2d'))
        goals(m)
        stands(m)
        if (m.boxBatch !== 'box') throw Error('Stand finish leaked')
        m.finish()
      }
      const scene = model.scene
      scene.updateMatrixWorld(true)
      const floor = scene.getObjectByName('stadium-floor')
      if (!floor?.material.isMeshStandardMaterial || !floor.receiveShadow) throw Error('Field material')
      if (
        !old.scene.children.some((o) => o.userData.surface === 'runningTrack') ||
        old.scene.getObjectByName('stadium-floor')
      )
        throw Error('Classic pitch')
      const { x, z, r, straight, lanes, laneWidth } = track
      let samples = 0
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
      function check(a, b) {
        ray.ray.origin.set(x + a, 1, z + b)
        if (roadMargin(x + a, z + b) < 3 || ray.intersectObject(floor).length === 0)
          throw Error('Broken lane ' + a + ' ' + b)
        samples++
      }
      for (let i = 0; i <= lanes; i++) {
        const radius = r - i * laneWidth
        for (const s of [-1, 1]) {
          for (let t = -straight; t < straight; t += 0.5) check(radius * s, t)
          for (let a = 0; a <= 360; a++)
            check(
              radius * Math.cos((a * Math.PI) / 360),
              s * (straight + radius * Math.sin((a * Math.PI) / 360)),
            )
        }
      }
      const parts = (name) => scene.children.filter((o) => o.name === name)
      const posts = parts('stadium-goal')
      const nets = parts('stadium-net')
      if (posts.length !== 6 || nets.length !== 6) throw Error('Goals')
      for (const frame of posts) {
        const n = nets.find((o) => o.position.equals(frame.position))
        const f = frame.position.clone().sub(floor.position)
        const side = Math.abs(f.x) > 1
        const dir = frame.getWorldDirection(new T.Vector3())
        if (
          !n ||
          frame.count !== 11 ||
          n.geometry.attributes.position.count !== 4 * 17 * 9 ||
          (side ? Math.abs(f.x) !== 30.5 || Math.abs(f.z) !== 23.25 : Math.abs(f.z) !== 46.5) ||
          f.dot(dir) < 30
        )
          throw Error('Misaligned frame')
      }
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      const banks = scene.children.find((o) => o.userData.surface === 'stand-paint')
      if (!banks?.material.isMeshStandardMaterial) throw Error('Paint finish')
      // Trace the exposed upper treads. Colour order is north to south,
      // independent of which bank faces the camera.
      const c = new T.Color()
      let treads = 0
      for (const x of [15.54, 144])
        for (const s of [-1, 0, 1]) {
          ray.ray.origin.set(x, 14, -296 + s * 39)
          const hit = ray.intersectObject(banks)[0]
          if (!hit) throw Error('Missing bank')
          banks.getColorAt(hit.instanceId, c)
          const matches =
            s === 0 ? c.r > c.b && c.b > c.g : s < 0 ? c.g > c.b && c.b > c.r : c.b > c.g && c.g > c.r
          if (!matches) throw Error('Paint order ' + [x, s, c.getHexString()])
          treads++
        }
      return { lanes, samples, frames: posts.length, nets: nets.length, treads }
    } finally {
      model.dispose()
      old.dispose()
      photo.dispose()
    }
  })
