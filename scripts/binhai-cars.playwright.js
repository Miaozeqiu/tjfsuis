// Playwright CLI run-code on the Vite dev server. Exercise the rendered
// steering linkage, signals and parked-car batches independently of routes.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')
    const { makeCart } = await import('/src/binhai3d/cart.ts')
    const { displayCar, saloon } = await import('/src/binhai3d/saloon.ts')
    const check = (value, message) => {
      if (!value) throw Error(message)
    }
    const m = new Model(true, undefined, true)
    try {
      // Check both parking orientations and a non-colliding car on a banked street.
      const level = (x, z) => 0.09 + 0.026 * x - 0.042 * z
      saloon(m, 0, 0, '#df8c44', false, false, level)
      saloon(m, 5, 0, '#65a092', true, true, level)
      displayCar(m, 14, 1, '#536679', Math.PI / 2, level)
      check(m.obstacles.length === 2, 'Street scenery must not block campus movement')
      check(m.obstacles[0].d === 4.56 && m.obstacles[1].w === 4.56, 'Parking footprint orientation')
      m.finish()
      const parked = m.scene.children.filter((o) => o.userData.surface?.startsWith('saloon-'))
      check(parked.length === 2, 'Parked cars should share body and trim batches')
      for (const mesh of parked) {
        check(mesh.isInstancedMesh && mesh.count === 3, 'Missing vehicle instance')
        for (let i = 0; i < mesh.count; i++) {
          const matrix = mesh.matrix.clone()
          mesh.getMatrixAt(i, matrix)
          for (const x of [-0.881, 0.881])
            for (const z of [-1.385, 1.385]) {
              const p = mesh.position.clone().set(x, 0, z).applyMatrix4(matrix)
              check(Math.abs(level(p.x, p.z) - p.y) < 0.001, 'Parked wheel misses inclined pavement')
            }
        }
      }
      const car = new Driving({ free: () => true }, [])
      const { root, pose } = makeCart(m.scene, undefined, false, m.reflection)
      const wheels = root.children.filter((o) => o.name.endsWith('-wheel'))
      const front = wheels.filter((o) => o.name === 'front-wheel')
      const rear = wheels.filter((o) => o.name === 'rear-wheel')
      check(front.length === 2 && rear.length === 2, 'Four articulated wheels')
      check(new Set(wheels.map((w) => w.children[0].geometry)).size === 1, 'Shared tyre geometry')
      const shell = root.getObjectByName('rover-shadow')
      const coach = root.getObjectByName('rover-coach')
      const tyres = root.getObjectByName('tyre-shadows')
      check(!shell.layers.test(coach.layers) && shell.layers.test(tyres.layers), 'Isolate the shadow pass')
      check(
        shell.geometry.attributes.position === coach.geometry.attributes.position,
        'Duplicate body positions',
      )
      check(shell.geometry.index.count < coach.geometry.index.count, 'Reduce shadow geometry')
      const brake = root.getObjectByName('stop-lights').material.emissive
      const reverse = root.getObjectByName('reverse-lights').material.color
      pose(car, 0)
      const red = brake.r,
        white = reverse.r
      for (const sign of [-1, 1]) {
        car.steer = sign
        car.roll = sign * 0.154
        car.pitch = -0.096
        pose(car, 1 / 60)
        wheels.forEach((wheel, i) => {
          const matrix = wheel.matrix.clone()
          tyres.getMatrixAt(i, matrix)
          check(
            matrix.elements.every((x, j) => Math.abs(x - wheel.matrix.elements[j]) < 1e-6),
            'Detached tyre shadow',
          )
        })
        const angle = (side) => -sign * front.find((w) => w.position.x * side > 0).rotation.y
        check(angle(sign) > angle(-sign) && angle(-sign) > 0, 'Inside wheel must turn more')
        check(
          rear.every((w) => w.rotation.y === 0),
          'Rear wheels should track straight',
        )
      }
      car.braking = true
      pose(car, 1 / 60)
      check(brake.r > red && reverse.r === white, 'Stop light')
      car.braking = false
      car.speed = -2
      pose(car, 1 / 60)
      check(reverse.r > white && brake.r === red, 'Reverse light')
      car.reset()
      pose(car, 0)
      check(reverse.r === white && brake.r === red && front.every((w) => w.rotation.y === 0), 'Reset')
      return {
        wheels: wheels.length,
        shellTriangles: shell.geometry.index.count / 3,
        signals: true,
        parkingBatches: parked.length,
        parkingSlope: true,
      }
    } finally {
      m.dispose()
    }
  })
