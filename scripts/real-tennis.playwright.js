// Physical access, geometry and both rendering paths. Run on a Vite game page.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { hallLight } = await import('/src/real3d/gymLight.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const photo = await loadScene(false)
    const gym = photo.windows.gym
    const m = new Model(true, photo.windows),
      classic = new Model()
    const grid = hallLight()
    try {
      const [paths, original] = [m, classic].map((world) => {
        buildings(world)
        const nav = ground(world)
        if (world.boxBatch !== 'box') throw Error('batch')
        garden(world, nav)
        const paths = new Paths(world, nav)
        world.finish()
        return paths
      })
      gym.finish(m.scene)
      const find = (name) => m.scene.getObjectByName(name)
      if (original.free(47, -108) || classic.scene.getObjectByName('indoor-tennis'))
        throw Error('classic interior')
      for (const kind of ['tennis', 'volleyball', 'inside'])
        if (!find(kind + '-court')?.material.isMeshStandardMaterial) throw Error(kind)
      if (
        find('gym-lamp').count !== 68 ||
        !find('gym-weave') ||
        !find('outdoor-weave') ||
        !find('tennis-vault')
      )
        throw Error('fixtures')
      const T = await import('/node_modules/three/build/three.module.js')
      m.scene.updateMatrixWorld(true)
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(1, 0, 0), 0, 16)
      const building = [find('gym-lining'), find('gym-coat'), find('gym-glass')]
      for (const offset of [-0.48, 0, 0.48])
        for (const y of [0.35, 1, 1.85, 2.34]) {
          ray.ray.origin.set(30, y, -126 + offset)
          const hit = ray.intersectObjects(building)[0]
          if (hit) throw Error('Blocked entrance ' + hit.point.toArray())
        }
      const boxes = find('gym-coat'),
        transform = new T.Matrix4(),
        bounds = new T.Box3(),
        unit = new T.Box3().setFromBufferAttribute(boxes.geometry.attributes.position)
      let blades = 0
      for (let i = 0; i < boxes.count; i++) {
        boxes.getMatrixAt(i, transform)
        bounds.copy(unit).applyMatrix4(transform)
        if (bounds.max.z - bounds.min.z > 22 && bounds.min.y > 7 && bounds.max.x - bounds.min.x < 0.24) {
          if (bounds.max.y - bounds.min.y > 0.15) throw Error('Blade out of frame')
          blades++
        }
      }
      if (blades !== 44) throw Error('High louvres ' + blades)
      const place = places.find((p) => p.name === '网球馆')
      const from = place.stand
      const car = new Driving(paths, m.blocks, undefined, true)
      for (let x = 17; x <= 47; x += 0.25) {
        if (!paths.free(x, -126)) throw Error('obstruction ' + x)
        if (x > 31 && car.fits(x, -126, Math.PI / 2)) throw Error('vehicle ' + x)
        if (x > 31 && surfaceHeight(x, -126, true) !== 0.11) throw Error('level ' + x)
      }
      for (const [x, z] of [
        [68, -126],
        [85, -120],
        [59, -126],
        [76, -126],
        [93, -126],
        [108, -126],
        [88, -103],
        [81, -149],
        [63, -183],
        [132, -138.5],
        [73, -190],
      ])
        if (paths.free(x, z)) throw Error('walk-through ' + x + ',' + z)
      const routes = []
      for (const key of ['inside', 'baseline', 'chairs', 'truss', 'curtain', 'return', 'portal']) {
        const point = gym.arrival(place, key)
        if (!gym.contains(...point.stand) || !paths.free(...point.stand)) throw Error(key + ' landing')
        const route = paths.route(from, point.stand)
        if (
          !route.length ||
          !paths.route(point.stand, from).length ||
          !route.some(([x, z]) => x === 35 && Math.abs(z + 126) <= 1)
        )
          throw Error(key + ' route')
        routes.push(route.length)
      }
      gym.update({ x: 0, y: 91, z: 0 })
      if (find('indoor-tennis').visible) throw Error('hidden')
      gym.update({ x: 17, y: 2, z: -126 })
      if (!find('indoor-tennis').visible) throw Error('door vista')
      const { data, width, height, depth } = grid.image
      const read = (x, y, z, channel = 0) => data[4 * ((z * height + y) * width + x) + channel]
      if (read(13, 0, 12) <= read(17, 0, 12) || read(34, 4, 12, 2) <= read(0, 4, 12, 2))
        throw Error('light gradient')
      return {
        routes,
        blades,
        lamps: find('gym-lamp').count,
        lightGrid: [width, height, depth],
        interiorBoxes: find('gym-lining').count,
      }
    } finally {
      grid.dispose()
      photo.dispose()
      m.dispose()
      classic.dispose()
    }
  })
