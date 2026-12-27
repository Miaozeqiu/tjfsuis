// Playwright CLI run-code against the Vite dev server on /game.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const model = new Model()
    buildAxis(model)
    buildings(model)
    const terrain = ground(model)
    garden(model, terrain)
    const paths = new Paths(model, terrain)
    const { Driving, plaza } = await import('/src/binhai3d/drive.ts')
    const car = new Driving(paths, model.blocks)
    const assert = (v, msg) => {
      if (!v) throw Error(msg)
    }
    const { roads, roadPaint } = await import('/src/binhai3d/roads.ts')
    const { lanes } = await import('/src/campus/binhaiPlan.ts')
    let roadSamples = 0
    // The divided entrance has two usable lanes around a central gate.
    // Use the cart footprint, including overhang, on all campus roads.
    for (const [i, { drive, points }] of roads.entries()) {
      if (!drive || i >= lanes.length) continue
      for (let j = 1; j < points.length; j++) {
        const [a, b] = points[j - 1],
          [c, d] = points[j]
        const length = Math.hypot(c - a, d - b)
        if (length < 4) continue
        for (let t = 2; t <= length - 2; t++) {
          const x = a + ((c - a) * t) / length,
            z = b + ((d - b) * t) / length
          // Each gate ends at its playable approach. The exterior avenue is scenery.
          if ((i === 0 && z > 196) || (i === 7 && x > 81) || (i === 8 && x > 192) || (i === 10 && x > 203))
            continue
          for (const offset of i === 0 ? [-2.65, 2.65] : [0]) {
            assert(car.fits(x + offset, z, Math.atan2(c - a, b - d)), 'Road blocked ' + [i, x + offset, z])
            roadSamples++
          }
        }
      }
    }
    assert(!car.fits(0, 181, 0) && !car.fits(0, 133, 0), 'Gate or median missing')
    for (const p of roadPaint)
      if (p.kind === 'main' || p.kind === 'line') {
        for (let i = 0; i <= p.length; i += 0.5) {
          const x = p.x + p.dx * i,
            z = p.z + p.dz * i
          assert(!(Math.abs(x) < 0.4 && z > 109 && z < 189), 'Line on gate divider')
          for (const [a, b] of [
            [0, -387],
            [0, -207],
            [0, -90],
            [-60, 93],
            [60, 93],
            [160, 165],
            [0, 165],
          ]) {
            assert(Math.hypot(x - a, z - b) > 3.8, 'Line through junction ' + [a, b])
          }
        }
      }
    const { lakeDeck, lakeApproach } = await import('/src/campus/binhaiPlan.ts')
    assert(!car.fits(lakeDeck.x, lakeDeck.z, 0), 'Vehicle on pedestrian pier')
    const input = { gas: 1, turn: 0, brake: false, boost: false }
    let largest = 0
    for (const place of places) {
      const [x, z] = place.stand
      car.place(place.stand, place.parking?.heading ?? Math.atan2(place.at[0] - x, z - place.at[1]))
      const pier = place.name === '映清湖观景台'
      const [cx, cz] = pier ? lakeApproach[0] : place.stand
      const d = Math.hypot(car.pos[0] - cx, car.pos[1] - cz)
      if (pier) {
        assert(
          d < 2 && paths.route(car.pos, place.stand).length > 40,
          'Pier pickup must be at the footpath entrance',
        )
      }
      largest = Math.max(d, largest)
      assert(d < 31 && car.fits(...car.pos, car.heading), 'Unsafe placement ' + place.name + ' ' + d)
      assert(paths.route(car.pos, places[1].stand).length, 'No exit on foot ' + place.name)
      const start = [...car.pos]
      car.update(0.42, input)
      assert(car.speed > 1, 'Blocked on departure ' + place.name)
      car.reset()
      assert(car.speed === 0 && car.pos.join() === start.join(), 'Reset ' + place.name)
    }
    assert(!car.fits(-157, -17, 0), 'island')
    for (const sign of [-1, 1]) {
      car.place(plaza, 0)
      car.update(1, { ...input, turn: sign })
      assert(car.heading * sign > 0.4 && car.roll * sign > 0, 'steering')
      car.update(0.5, { ...input, brake: true })
      assert(car.braking && car.speed === 0, 'braking')
      car.update(0.45, { ...input, gas: -1 })
      assert(car.speed < 0, 'reverse')
    }
    car.place(plaza, 0.47)
    const { makeCart } = await import('/src/binhai3d/cart.ts')
    const cart = makeCart(model.scene)
    const cones = model.scene.getObjectByName('plaza-cones')
    const tilted = () => cones.children.some((c) => c.isGroup && c.children[0].rotation.x > 0.1)
    for (let i = 0; i < 102; i++) {
      car.update(1 / 60, { ...input, boost: true })
      cart.pose(car, 1 / 60)
    }
    assert(tilted(), 'cone impact')
    cart.clear()
    assert(!tilted(), 'cone reset')
    assert(car.speed > 16, 'boost')
    // Sample actual mesh triangles as well as the gameplay height function.
    const { floorHeight, streetHeight } = await import('/src/binhai3d/roads.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const terrainMesh = model.scene.getObjectByName('campus-terrain')
    const { Raycaster, Vector3 } = await import('/node_modules/.vite/deps/three.js')
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
    for (const [x, z] of [
      [0, 186],
      [4.8, 186],
      [5.2, 186],
      [6.4, 186],
      [0, 177],
      [9, 165],
      [-9, 93],
      [9, 89.3],
      [0, 180],
      [0, 165],
      [0, -149],
      [0, -322],
      [84, -227],
      [-60, 27],
      [44, 93],
      [135, -207],
      [0, -387],
    ]) {
      ray.ray.origin.set(x, 4, z)
      const hit = ray.intersectObject(terrainMesh)[0]
      assert(
        hit && Math.abs(hit.point.y - streetHeight(x, z)) < 0.025,
        'Road mesh mismatch ' + [x, z, hit?.point.y, streetHeight(x, z)],
      )
      assert(Math.abs(surfaceHeight(x, z) - floorHeight(x, z)) < 0.001, 'Walking elevation')
    }
    assert(floorHeight(5.2, 186) - floorHeight(4.8, 186) > 0.18, 'kerb')
    assert(floorHeight(0, 186) > floorHeight(4.8, 186) + 0.04, 'camber')
    assert(floorHeight(9, 165) > floorHeight(14, 165) + 0.1, 'crosswalk')
    assert(floorHeight(0, 61) > floorHeight(26, 61) + 0.1, 'plaza')
    assert(floorHeight(0, 189.5) > streetHeight(0, 189.5) + 0.1, 'rubber hump')
    const wheel = (name) => cart.root.getObjectByName(name).position.y + cart.root.position.y - 0.432
    let rise = 0,
      drop = 0
    car.place(places[1].stand, 0)
    assert(car.pos[0] > 1.8 && car.pos[0] < 3.6 && !car.fits(0, 185, 0), 'Gate divider')
    const tyreX = car.pos[0] - 0.951
    for (let i = 0; i < 175; i++) {
      car.update(1 / 60, input)
      cart.pose(car, 1 / 60)
      const front = wheel('front-wheel'),
        rear = wheel('rear-wheel')
      assert(Math.abs(front - floorHeight(tyreX, car.pos[1] - 1.093)) < 0.052, 'tyre contact')
      rise = Math.max(rise, front - rear)
      drop = Math.max(drop, rear - front)
    }
    assert(rise > 0.08 && drop > 0.08 && car.pos[1] < 177, 'suspension travel')
    const wall = new Driving({ free: (x, z) => z > 30 }, [{ x: 0, z: 26, w: 20, h: 12, d: 8 }])
    wall.place([0, 80], 0)
    for (let i = 0; i < 60; i++) {
      wall.update(0.1, { ...input, boost: true })
      assert(wall.pos[1] > 31.57, 'skipped wall')
    }
    assert(wall.pos[1] < 31.9 && Math.abs(wall.speed) < 0.2, 'wall stop')
    assert(wall.cameraSpace(0, 6, -13) < 0.2, 'camera occlusion')
    wall.reset()
    assert(wall.pos[1] > 34 && wall.pos[1] < 80, 'checkpoint')
    return {
      starts: places.length,
      maxSpawnOffset: Math.round(largest),
      road: true,
      roadSamples,
      suspension: true,
      cones: true,
      steering: true,
      brakes: true,
      reverse: true,
      boost: true,
      wall: true,
      reset: true,
    }
  })
