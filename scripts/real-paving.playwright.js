// Cross every edge and mitre of the former raised pad with both the
// collision surface and a ray. Check the real car against the same levels.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const { squareLevel, fountainLevel } = await import('/src/binhai3d/roads.ts')
    const { jetsPlan } = await import('/src/campus/binhaiPlan.ts')
    const { makeCart } = await import('/src/binhai3d/cart.ts')
    const { wheelRadius } = await import('/src/real3d/roadWheel.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const m = new Model(true, photo.windows)
    try {
      ground(m)
      m.finish()
      m.scene.updateMatrixWorld(true)
      const mesh = m.scene.getObjectByName('yuexin-paving')
      if (
        !mesh?.receiveShadow ||
        !mesh.material.isMeshStandardMaterial ||
        m.scene.children.some((o) => o.userData.surface === 'fountain')
      )
        throw Error('Overlapping plaza meshes')
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
      const old = m.scene.children.find((o) => o.userData.surface === 'solid')
      let samples = 0,
        maxDelta = 0
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ]) {
        for (let i = -8; i <= 25; i++) {
          const d = jetsPlan.half + i * 0.049
          const x = u * d,
            z = jetsPlan.z + v * d
          ray.ray.origin.set(x, 2, z)
          const hit = ray.intersectObject(mesh)[0]
          if (!hit) throw Error('Missing paving ' + [x, z])
          const walk = surfaceHeight(x, z, true)
          const delta = Math.max(Math.abs(hit.point.y - squareLevel), Math.abs(hit.point.y - walk))
          maxDelta = Math.max(maxDelta, delta)
          if (delta > 0.0001) throw Error('Paving level ' + [x, z, hit.point.y, walk])
          if (i === 7 && old && ray.intersectObject(old).some((h) => h.point.y >= squareLevel - 0.001))
            throw Error('Exposed wall batch ' + [x, z])
          samples++
        }
      }
      const car = new Driving({ free: () => true }, [], undefined, true)
      const cart = makeCart(m.scene, undefined, true, undefined, photo.vehicle)
      let poses = 0
      for (const heading of [0, Math.PI / 2, Math.PI / 4]) {
        for (let i = 0; i <= 56; i++) {
          const d = 0.5 * i - 14
          car.pos = [d * Math.sin(heading), jetsPlan.z - d * Math.cos(heading)]
          car.heading = heading
          cart.pose(car, 1 / 60)
          for (const o of cart.root.children.filter((o) => o.name.endsWith('-wheel'))) {
            const y = cart.root.position.y + o.position.y - wheelRadius(true)
            if (Math.abs(y - squareLevel) > 0.001) throw Error('Tyre contact ' + [y, d, heading])
          }
          poses++
        }
      }
      if (surfaceHeight(0, jetsPlan.z, false) !== fountainLevel || fountainLevel <= squareLevel)
        throw Error('Illustrated fountain changed')
      return { samples, maxDelta, poses }
    } finally {
      m.dispose()
      photo.dispose()
    }
  })
