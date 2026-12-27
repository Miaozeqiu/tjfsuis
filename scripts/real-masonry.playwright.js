// Run on the Vite /game route. Check the rendered solids, not just panel counts.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      model.finish()
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const tower = scene.getObjectByName('recesses-surveyed-walls-tower')
      const glass = tower.getObjectByName('glass'),
        brick = tower.getObjectByName('brick')
      const metal = tower.getObjectByName('metal')
      if (!brick.material.normalMap || !brick.material.roughnessMap || !brick.material.aoMap)
        throw Error('Missing brick layers')
      const pieces = []
      scene.traverseVisible((o) => {
        if (o.isMesh) pieces.push(o)
      })
      const ray = new T.Raycaster()
      let hits = 0
      const sample = (x, y, z, sign, expected, depth) => {
        ray.set(new T.Vector3(x, y, z + sign * 1.4), new T.Vector3(0, 0, -sign))
        ray.far = 2
        const nearest = ray.intersectObjects(pieces, false)[0]
        if (!nearest || nearest.object !== expected || Math.abs(nearest.distance - 1.4 - depth) > 0.015)
          throw Error(
            'At ' +
              [x, y, z] +
              ' expected ' +
              expected.name +
              ' got ' +
              (nearest?.object.name || nearest?.object.userData.surface) +
              ' offset ' +
              (nearest?.distance - 1.4),
          )
        hits++
      }
      for (const s of [-1, 1]) {
        for (const x of [-35 / 4.5, 0, 35 / 4.5]) {
          sample(x + 0.29, 33.5, s > 0 ? 10.36 : -9, s, glass, 0.36)
          sample(x + 0.29, 24.36, s > 0 ? 10.36 : -9, s, glass, 0.36)
        }
        // Check clearance through the attic course, then the head of the arch.
        for (const y of [20.05, 22.74]) sample(s * 34 + 0.29, y, 29, 1, glass, 0.36)
        sample(s * 38, 11.18, 29, 1, glass, 0.295)
        sample(s * 38, 10.46, 29, 1, glass, 0.295)
        sample(s * 38 + 0.34, 10.46, 29, 1, metal, 0.233)
        sample(s * 39, 10.46, 29, 1, brick, 0)
        sample(s * 38, 3.43, 29, 1, metal, 0.29)
        sample(s * 34 + 0.4, 24.39, 29, 1, glass, -0.118)
      }
      const pos = glass.geometry.getAttribute('position')
      let front = 0,
        back = 0
      for (let i = 0; i < pos.count; i += 4) {
        if (pos.getY(i) < 8.94 || Math.abs(pos.getX(i)) > 11.68) continue
        if (Math.abs(pos.getZ(i) - 10) < 0.001) front++
        if (Math.abs(pos.getZ(i) + 8.64) < 0.001) back++
      }
      if (front !== 21 || back !== front) throw Error('Arched window stacks ' + [front, back])
      // A08 shows five windows on each storey of the tower ends.
      const ends = [new Map(), new Map()]
      for (let i = 0; i < pos.count; i += 4) {
        const x = pos.getX(i),
          y = pos.getY(i)
        if (Math.abs(Math.abs(x) - 34.705) > 0.001 || y < 5) continue
        const rows = ends[Number(x > 0)]
        rows.set(y, (rows.get(y) ?? 0) + 1)
      }
      for (const rows of ends) {
        if (rows.size !== 9 || [...rows.values()].some((n) => n !== 5))
          throw Error('End bays ' + JSON.stringify([...rows]))
      }
      for (const s of [-1, 1]) {
        ray.set(new T.Vector3(13 * s, 23.31, 9.61), new T.Vector3(-s, 0, 0))
        ray.far = 2
        const cheek = ray.intersectObjects(pieces, false)[0]
        if (cheek?.object !== brick || Math.abs(cheek.distance - 4 / 3) > 0.002)
          throw Error('Open return ' + cheek?.distance)
      }
      return { hits, front, back, panes: pos.count / 4, endRows: ends[0].size }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
