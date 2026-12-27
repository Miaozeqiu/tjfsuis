// Run in a Vite page. Test the same angled gatehouse openings from both
// sides and verify clearances against the complete campus scene.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { southGate } = await import('/src/binhai3d/southGate.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const m = new Model(true, photo.windows)
    try {
      const control = new Model(true),
        sample = new Model(true, photo.windows)
      southGate(control)
      southGate(sample)
      if (
        control.rand() !== sample.rand() ||
        JSON.stringify(control.obstacles) !== JSON.stringify(sample.obstacles)
      )
        throw Error('Entrance positions or seed changed')
      if (control.scene.getObjectByName('south-college')) throw Error('Classic intervention')
      buildAxis(m)
      buildings(m)
      const terrain = ground(m)
      garden(m, terrain)
      const paths = new Paths(m, terrain)
      m.finish()
      photo.apply(m.scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), m.blocks)
      m.scene.updateMatrixWorld(true)
      const objects = []
      m.scene.traverseVisible((o) => {
        if (o.isMesh && o.name !== 'binhai-outskirts') objects.push(o)
      })
      const ray = new T.Raycaster()
      const result = { panes: 0, depths: [], passages: 0, peaks: 0 }
      const glazing = objects.filter((o) => o.name.startsWith('gatehouse-glass'))
      if (!glazing.length || glazing.some((o) => !o.material.transparent))
        throw Error('Gatehouse glass missing')
      function testBay(x, z, yaw, u, y) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw)
        ray.set(new T.Vector3(x + c * u + 1.23 * s, y, z - s * u + 1.23 * c), new T.Vector3(-s, 0, -c))
        ray.far = 5
        const hit = ray.intersectObjects(objects, false)[0]
        if (!glazing.includes(hit?.object) || Math.abs(hit.distance - 1.23 - 0.253) > 0.005)
          throw Error(
            'Glazing blocked ' + [x, z, u, y, hit?.distance, hit?.object.name, hit?.object.userData.surface],
          )
        result.panes++
      }
      for (const s of [-1, 1]) {
        const a = -s * 0.34,
          x = s * 35
        for (const side of [-1, 1]) {
          const c = Math.cos(a),
            t = Math.sin(a)
          for (let i = 0; i < 4; i++) {
            const u = (i - 1.5) * 3.325
            const door = side === 1 && s * u < -4
            testBay(
              x + t * side * 3.6,
              186 + c * side * 3.6,
              a + (side === 1 ? 0 : Math.PI),
              u + (door ? 0.436 : 0.043),
              1.85,
            )
          }
          for (const v of [-1.8, 1.8])
            if (side === s || side * v > 0)
              testBay(x + c * side * 6.65, 186 - t * side * 6.65, a + (side * Math.PI) / 2, v, 1.83)
        }
        const plaque = m.scene.getObjectByName(s === 1 ? 'south-college' : 'south-university')
        const bounds = new T.Box3().setFromObject(plaque)
        if (
          !plaque.material.metalness ||
          bounds.min.z < 186.391 ||
          bounds.max.z - bounds.min.z < 0.071 ||
          bounds.min.x < s * 19.69 - 7.57 ||
          bounds.max.x > s * 19.69 + 7.57
        )
          throw Error('Metal letters outside the plaque')
        result.depths.push(bounds.max.z - bounds.min.z)
        for (const u of [6.51, 9.53]) {
          ray.set(new T.Vector3(s * u + 0.073, 6, 186), new T.Vector3(0, -1, 0))
          ray.far = 3
          const hit = ray.intersectObject(m.scene.getObjectByName('south-fabric'))[0]
          if (!hit || hit.point.y < 4.8) throw Error('Missing roof point')
          result.peaks++
        }
        for (let i = 0; i <= 12; i++) if (!paths.free(s * 8, 180 + i)) throw Error('Blocked passage ' + i)
        for (const j of [-0.727, 0, 0.727]) {
          ray.set(new T.Vector3(s * 8 + j, 1.59, 191), new T.Vector3(0, 0, -1))
          ray.far = 10
          const hit = ray.intersectObjects(objects, false)[0]
          if (hit) throw Error('Entrance geometry obstruction ' + hit.object.name)
        }
        result.passages++
      }
      return result
    } finally {
      photo.dispose()
      m.dispose()
    }
  })
