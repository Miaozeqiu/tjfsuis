// Exercise the real batch builders without loading the rest of the campus.
// The positions and walk obstacles must still agree with the illustrated map.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { basketball } = await import('/src/binhai3d/courts.ts')
    const { courtEquipment } = await import('/src/real3d/basketball.ts')
    const { parkedCars } = await import('/src/real3d/parkedCars.ts')
    const { axle, track, wheelRadius } = await import('/src/real3d/roadWheel.ts')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { makeCart } = await import('/src/binhai3d/cart.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')
    const { sports, parked, hardcourt } = await import('/src/campus/sports.ts')
    const camera = new T.PerspectiveCamera(56, 1.5, 0.1, 800)
    const goals = courtEquipment()
    const cars = parkedCars({})
    const m = new Model(true, { basketball: goals, car: cars.add })
    const classic = new Model(true)
    const ctx = document.createElement('canvas').getContext('2d')
    const get = (name) => m.scene.getObjectByName(name)
    const subset = (prefix) => m.scene.children.filter((o) => o.name.startsWith(prefix))
    const total = (prefix) => subset(prefix).reduce((n, mesh) => n + mesh.count, 0)
    const matrix = new T.Matrix4()
    const near = (x, y, tolerance = 0.0001) => Math.abs(x - y) < tolerance
    const box = (mesh) => {
      mesh.geometry.computeBoundingBox()
      return mesh.geometry.boundingBox
    }
    const move = (x, y, z) => {
      camera.position.set(x, y, z)
      goals.update(camera)
      cars.update(camera)
    }
    try {
      basketball(m, ctx)
      basketball(classic, ctx)
      if (JSON.stringify(m.obstacles) !== JSON.stringify(classic.obstacles))
        throw Error('Equipment no longer matches walk obstacles')
      m.finish()
      goals.finish(m.scene)
      cars.finish(m.scene)
      const frames = get('basket-supports'),
        pane = get('basket-glass'),
        net = get('basket-cord')
      const count = 2 * (sports.basketball.cols + hardcourt.cols * hardcourt.rows)
      const bays = get('bay-stops').count
      if (count !== 20 || [frames, pane, net, get('basket-contact')].some((mesh) => mesh.count !== count))
        throw Error('Incomplete basket equipment')
      if (!pane.material.transparent || pane.material.depthWrite || !near(box(pane).max.x, 0.9, 0.002))
        throw Error('Backboard dimensions or depth')
      const bounds = box(net)
      if (!(bounds.min.y > 2.54 && bounds.min.y < 2.64 && near(bounds.max.y, 3.04, 0.015)))
        throw Error('Net height')
      // The twelve hanging hooks share the same radius and sit below a 3.05 m rim.
      const position = net.geometry.attributes.position
      const hooks = new Set()
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < 3.03) continue
        const x = position.getX(i),
          z = position.getZ(i) - 1.91
        if (!near(Math.hypot(x, z), 0.237, 0.02)) throw Error('Detached hook')
        hooks.add((12 + Math.round((Math.atan2(z, x) * 6) / Math.PI)) % 12)
      }
      if (hooks.size !== 12) throw Error('Missing hanging loop')
      const direction = new Set()
      for (let i = 0; i < count; i++) {
        frames.getMatrixAt(i, matrix)
        direction.add([Math.round(matrix.elements[8]), Math.round(matrix.elements[10])].join())
        for (const mesh of [pane, net]) {
          const pose = new T.Matrix4()
          mesh.getMatrixAt(i, pose)
          if (!pose.equals(matrix)) throw Error('Misaligned hoop')
        }
      }
      if (direction.size !== 4 || bays !== 150 || get('bay-contact').count !== bays)
        throw Error('Court layout')
      if (
        total('parked-body-') !== parked.length ||
        total('parked-glass-') !== parked.length ||
        !subset('parked-body-').some((o) => o.name.endsWith('-sedan')) ||
        !subset('parked-body-').some((o) => o.name.endsWith('-cross'))
      )
        throw Error('Fleet distribution')
      move(-21, 1.6, -129)
      const close = total('parked-trim-')
      if (!close || !net.count || !get('basket-cord-distant').count || !get('bay-stops').count)
        throw Error('Missing near geometry')
      const detail = subset('parked-body-').reduce((n, m) => n + m.geometry.index.count, 0)
      for (const body of subset('parked-body-')) {
        if (!near(box(body).min.y, 0, 0.001)) throw Error('Parked wheel contact')
      }
      move(0, 180, 50)
      const distant = subset('parked-body-').reduce((n, m) => n + m.geometry.index.count, 0)
      if (total('basket-cord') || total('parked-trim-') || get('bay-stops').count || distant >= detail)
        throw Error('Distant equipment detail')
      move(-21, 1.6, -129)
      if (total('parked-trim-') !== close) throw Error('Unstable equipment after return')

      const cart = makeCart(m.scene, () => 0.17, true, undefined, cars.drive)
      const car = new Driving({ free: () => true }, [], undefined, true)
      const wheels = cart.root.children.filter((n) => n.name.endsWith('-wheel'))
      if (wheels.length !== 4 || !get('rover-coach').isMesh || !get('rover-glass').material.transparent)
        throw Error('Missing drivable car')
      for (const sign of [-1, 0, 1]) {
        Object.assign(car, { pos: [-37, -125], speed: sign, steer: sign, spin: 1.1, braking: sign < 0 })
        cart.pose(car, 1 / 60)
        for (const pivot of wheels) {
          const { x, y, z } = pivot.position
          if (
            !near(Math.abs(x), track) ||
            !near(Math.abs(z), axle) ||
            !near(y + cart.root.position.y, 0.17 + wheelRadius(true)) ||
            !near(pivot.children[0].rotation.x, (-car.spin * 0.424) / wheelRadius(true))
          )
            throw Error('Wheelbase or rolling radius')
          if (Math.sign(pivot.rotation.y) !== (z < 0 ? -sign : 0)) throw Error('Steering')
        }
        if (
          get('stop-lights').material.emissive.r > 1 !== car.braking ||
          get('reverse-lights').material.emissive.g > 1 !== sign < 0
        )
          throw Error('Lamp state')
      }
      return { goals: count, hooks: hooks.size, bays, parked: parked.length, wheels: wheels.length }
    } finally {
      cars.dispose()
      classic.dispose()
      m.dispose()
    }
  })
