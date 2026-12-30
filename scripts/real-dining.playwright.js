// Vite development server. Compare the entire navigation envelope as well
// as checking the position of the glass relative to the brick reveals.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { diningHalls } = await import('/src/binhai3d/dining.ts')
    const { boyuSquare } = await import('/src/binhai3d/boyu.ts')
    const { saloon } = await import('/src/binhai3d/saloon.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows),
      classic = new Model()
    try {
      for (const m of [model, classic]) {
        diningHalls(m)
        boyuSquare(m)
        saloon(m, -9.81, -243, '#454853', false, true)
        m.finish()
      }
      // The surveyed outer porch, stair and two posts extend the first
      // hall. Every other original obstacle and building must still match.
      if (JSON.stringify(model.blocks) !== JSON.stringify(classic.blocks))
        throw Error('Building footprint changed')
      const existing = classic.obstacles.map((o) => JSON.stringify(o))
      const extra = []
      let next = 0
      for (const obstacle of model.obstacles) {
        if (JSON.stringify(obstacle) === existing[next]) next++
        else extra.push(obstacle)
      }
      if (next !== existing.length || extra.length !== 5) throw Error('Unexpected collision changes')
      const { contains } = await import('/src/binhai3d/footprint.ts')
      for (const [x, z] of [
        [-12.1, -246],
        [-12.1, -253],
        [-13.5, -260.7],
        [-4.53, -254.86],
        [-4.47, -253.19],
      ])
        if (extra.filter((o) => contains(o, x, z)).length !== 1) throw Error('Missing barrier ' + [x, z])
      for (const x of [-11.3, -11.94, -12.6, -13.25])
        for (const z of [-250.17, -249.68, -249.14])
          if (model.obstacles.some((o) => contains(o, x, z, 0.36))) throw Error('Blocked doorway ' + [x, z])
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const parts = (key) => scene.children.filter((o) => o.name.startsWith(key))
      const rooms = parts('dining-interior-')
      const walls = parts('dining-shell-')
      const vehicles = parts('parked-')
      if (
        vehicles.length !== 3 ||
        !parts('parked-glass-').some((o) => o.material.transparent && o.count === 1) ||
        rooms.length !== 2 ||
        rooms.some((o) => o.count < 1000)
      )
        throw Error('Missing layers')
      const ray = new T.Raycaster(),
        v = new T.Vector3()
      ray.far = 1
      let clear = 0,
        clerestories = 0,
        curtains = 0,
        windows = 0,
        doors = 0
      for (const mesh of parts('dining-glass-')) {
        const { position, normal, room } = mesh.geometry.attributes
        if (!mesh.material.transparent) throw Error('Opaque dining room')
        for (let i = 0; i < position.count; i += 4) {
          const kind = room.getW(i)
          if (kind === -5) curtains++
          if (kind !== -2 && kind !== -6) continue
          clear++
          const mid = new T.Vector3()
            .fromBufferAttribute(position, i)
            .lerp(v.fromBufferAttribute(position, i + 2), 0.5)
          const n = new T.Vector3().fromBufferAttribute(normal, i)
          const across = new T.Vector3(n.z, 0, -n.x)
          const width = room.getX(i)
          if (kind === -6) {
            clerestories++
            ray.set(mid.clone().addScaledVector(n, 0.79), n.clone().negate())
            if (ray.intersectObjects(walls, false)[0]?.distance < 0.79) throw Error('Blocked clerestory')
          }
          if (width > 5) doors++
          if (width < 4.4) continue
          for (const s of [-1, 1]) {
            ray.set(
              mid
                .clone()
                .addScaledVector(n, 0.79)
                .addScaledVector(across, s * (width * 0.5 - 0.119)),
              n.clone().negate(),
            )
            const glass = ray.intersectObject(mesh, false)[0]
            if (!glass || ray.intersectObjects(walls, false)[0]?.distance < glass.distance - 0.003)
              throw Error('Blocked ' + mid.toArray())
            ray.ray.origin.addScaledVector(across, s * 0.206)
            const jamb = ray.intersectObjects(walls, false)[0]
            if (!jamb || glass.distance - jamb.distance < 0.2) throw Error('Missing return ' + mid.toArray())
          }
          if (width < 5) windows++
        }
      }
      if (clear !== 92 || doors !== 2 || windows !== 72 || clerestories !== 8 || curtains !== 18)
        throw Error(JSON.stringify({ clear, doors, windows, clerestories, curtains }))
      const cam = new T.PerspectiveCamera()
      cam.position.set(-8, 2, -251)
      photo.windows.dining.update(cam)
      if (rooms.filter((o) => o.visible).length !== 1) throw Error('Interior distance')
      cam.position.set(-12, 4, 18)
      photo.windows.dining.update(cam)
      if (rooms.some((o) => o.visible) || parts('dining-details-').some((o) => o.visible))
        throw Error('Remote detail')
      return {
        windows,
        clear,
        clerestories,
        curtains,
        doors,
        interiors: rooms.length,
        obstacles: model.obstacles.length,
        vehicles: vehicles.length,
      }
    } finally {
      classic.dispose()
      model.dispose()
      photo.dispose()
    }
  })
