// Vite development server, no renderer needed for geometry checks.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { stairHeight } = await import('/src/binhai3d/details.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      model.finish()
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const glass = scene.getObjectByName('lobby-glazing')
      const pcs = scene.getObjectByName('entrance-stone')
      if (!glass?.material.transparent || glass.material.depthWrite || !pcs) throw Error('Entrance missing')
      const pos = glass.geometry.getAttribute('position')
      const panes = pos.count / 4
      if (panes !== 40) throw Error('Door leaves, sidelights or upper windows missing')
      const eye = new T.Vector3(),
        ray = new T.Raycaster()
      const pieces = []
      scene.traverseVisible((o) => {
        if (o.isMesh) pieces.push(o)
      })
      const sightline = (x, y, z, direction, reach) => {
        ray.set(eye.set(x, y, z), direction)
        ray.far = reach
        return ray.intersectObjects(pieces, false).filter((h) => h.object !== glass)
      }
      const forward = new T.Vector3(0, 0, -1)
      for (const x of [-0.93, 0, 0.93]) {
        const hits = sightline(x, 2.8, 21, forward, 14)
        if (hits.length)
          throw Error('Blocked entrance ' + x + ' ' + hits[0].point.toArray() + ' ' + hits[0].object.name)
      }
      for (const x of [-3.31, -1.73, 1.73, 3.31]) {
        const hits = sightline(x, 2.9, 10.8, forward, 3)
        if (hits.length) throw Error('Wall behind glass ' + x + ' ' + hits[0].point.toArray())
      }
      const down = new T.Vector3(0, -1, 0)
      let last = 0,
        risers = 0
      for (let j = 0; j < 7; j++) {
        const z = 20.3 - j * 0.45 - 0.22
        ray.set(eye.set(0.32, 2, z), down)
        ray.far = 2
        const top = ray.intersectObject(pcs)[0]?.point.y
        if (
          !top ||
          Math.abs(top - last - 1.14 / 7) > 0.002 ||
          Math.abs(top - stairHeight(0.32, z, true)) > 0.1
        )
          throw Error('Mismatched step ' + j + ' ' + top)
        last = top
        risers++
      }
      return { panes, risers, passage: true }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
