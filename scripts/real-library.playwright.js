// Vite development server, geometry and walk surface checks.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { stairHeight, libraryPlan } = await import('/src/binhai3d/details.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      model.finish()
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const glass = scene.getObjectByName('library-glazing')
      const stone = scene.getObjectByName('library-stone')
      const panes = glass?.geometry.attributes.position.count / 4
      if (panes !== 16 || !glass?.material.transparent || glass.material.depthWrite || !stone)
        throw Error('Missing glazed doors')
      if (glass.geometry.attributes.normal.getZ(0) > -0.99) throw Error('Reversed reflection')
      const pieces = []
      scene.traverseVisible((o) => {
        if (o.isMesh) pieces.push(o)
      })
      const ray = new T.Raycaster()
      const toward = new T.Vector3(0, 0, 1)
      function first(x, y, z, distance) {
        ray.set(new T.Vector3(x, y, z), toward)
        ray.far = distance
        return ray.intersectObjects(pieces, false)[0]
      }
      for (let i = 0; i < 8; i++) {
        const x = ((i - 3.5) * 8.26) / 8
        for (const y of [2.94, 3.98]) {
          if (first(x, y, -69, 5)?.object !== glass || first(x, y, -65.58, 3))
            throw Error('View through pane blocked ' + i + ' ' + y)
        }
      }
      const down = new T.Vector3(0, -1, 0)
      for (let i = 0; i < 7; i++) {
        const z = -72.8 + 0.45 * (i + 0.5)
        ray.set(new T.Vector3(0.42, 2, z), down)
        ray.far = 2
        const y = ray.intersectObject(stone)[0]?.point.y
        if (
          !y ||
          Math.abs(y - (1.11 * (i + 1)) / 7) > 0.002 ||
          Math.abs(y - stairHeight(0.42, z, true)) > 0.085
        )
          throw Error('Stair mismatch ' + i)
      }
      const { center, eaves } = libraryPlan(true)
      for (const side of [-1, 1]) {
        const hit = first(center * side + 0.31, eaves - 3.45, -80, 3)
        if (hit?.object.name !== 'glass')
          throw Error(
            'Course blocks arch ' +
              hit?.object.name +
              ' ' +
              hit?.object.userData.surface +
              ' ' +
              hit?.point.toArray(),
          )
      }
      for (const x of [-7.45, 0, 7.45]) {
        if (first(x + 0.28, 7.16, -68, 4)?.object.name !== 'brick') throw Error('Window below sill')
        for (const y of [9.43, 13.52])
          if (first(x + 0.28, y, -68, 4)?.object.name !== 'glass') throw Error('Missing arch ' + x + ' ' + y)
      }
      return { panes, risers: 7, arches: 5 }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
