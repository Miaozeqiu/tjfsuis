// Vite development server, no renderer needed for geometry checks.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { stairHeight } = await import('/src/binhai3d/details.ts')
    const T = await import('/scripts/graphics.mjs')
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
      const normal = glass.geometry.getAttribute('normal')
      const panes = pos.count / 4
      if (panes !== 40) throw Error('Door leaves, sidelights or upper windows missing')
      let open = 0
      for (let i = 0; i < pos.count; i += 4) {
        if (Math.abs(pos.getZ(i) - pos.getZ(i + 1)) < 0.001) {
          if (normal.getZ(i) < 0.99) throw Error('Reversed entrance glazing')
        } else {
          if (normal.getX(i) * Math.sign(pos.getX(i)) < 0.99) throw Error('Reversed open leaf')
          open++
        }
      }
      if (open !== 2) throw Error('Missing open pair')
      const sign = scene.getObjectByName('main-inscription')
      const face = sign?.material.map?.image
      const panel = sign?.geometry.parameters
      if (!face || Math.abs(face.width / face.height - panel.width / panel.height) > 0.2)
        throw Error('Stretched inscription')
      const plaques = scene.children.find((o) => o.userData.surface === 'lobby-lacquer')
      if (!plaques?.material.isMeshStandardMaterial || plaques.material.map)
        throw Error('Lacquer mapped as masonry')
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
      const lintel = sightline(1, 4.4, 0.8, forward, 1)
      if (
        lintel.length < 2 ||
        lintel[0].object.userData.surface !== 'veined-marble' ||
        lintel[1].distance - lintel[0].distance < 0.008
      )
        throw Error('Lobby lintel overlaps the marble facing')
      let sideLeaves = 0
      for (const side of [-1, 1]) {
        const out = new T.Vector3(side, 0, 0)
        for (const z of [-3.25, 3.91]) {
          for (const dir of [-1, 1]) {
            const hit = (y, dz) => sightline(side * 8.6, y, z + dir * dz, out, 1)[0]
            const paint = hit(2.877, 0.25)
            const pane = hit(2.877, 0.538)
            const handle = hit(2.219, 0.126)
            if (
              paint?.object !== plaques ||
              pane?.object.userData.surface !== 'lobby-door-glass' ||
              pane.distance - paint.distance < 0.012
            )
              throw Error('Missing recessed door glass')
            if (
              handle?.object.userData.surface !== 'lobby-hardware' ||
              paint.distance - handle.distance < 0.07
            )
              throw Error('Missing handle clearance')
            sideLeaves++
          }
        }
      }
      for (const x of [-0.93, 0, 0.93]) {
        for (const y of [1.43, 2.24, 2.8]) {
          const hits = sightline(x, y, y < 2.8 ? 11 : 21, forward, y < 2.8 ? 4 : 14)
          if (hits.length || ray.intersectObject(glass).length)
            throw Error('Blocked entrance ' + [x, y] + ' ' + hits[0]?.object.name)
        }
      }
      const basement = scene.getObjectByName('basement-hoppers')
      let hoppers = 0
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          for (const offset of [-0.45, 0.45]) {
            const x = side * (35 / 3 + ((i + 0.5) * 35) / 9) + offset
            for (const y of [0.53, 0.65]) {
              if (sightline(x, y, 10, forward, 1.1)[0]?.object !== basement)
                throw Error('Occluded basement pane ' + [x, y])
            }
            hoppers++
          }
        }
      }
      if (!basement || basement.material.map) throw Error('Duplicate window frame')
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
      for (const x of [-11.45, 11.45]) {
        ray.set(eye.set(x, 1, 20.1), down)
        if (Math.abs((ray.intersectObject(pcs)[0]?.point.y ?? 0) - 1.14 / 7) > 0.002)
          throw Error('Gap between tread and cheek at ' + x)
        if (stairHeight(x, 19.8, true) !== stairHeight(0, 19.8, true))
          throw Error('Walking surface ends before outer tread at ' + x)
      }
      return { panes, open, sideLeaves, risers, hoppers, passage: true }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
