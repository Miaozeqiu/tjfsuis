// Playwright CLI run-code against the Vite dev server on /game.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const { places } = photo
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      buildings(model)
      const terrain = ground(model)
      const trees = garden(model, terrain)
      const paths = new Paths(model, terrain)
      for (const side of [-1, 1]) {
        if (paths.free(side * 29.84, 42)) throw Error('Pergola column')
        for (let z = 40; z < 82; z++) if (!paths.free(side * 28, z)) throw Error('Plaza edge ' + z)
      }
      const gates = ['学府路南门', '东门', '新北门', '老北门'].map((name) =>
        places.find((p) => p.name === name),
      )
      if (places.length < 63 || new Set(places.map((p) => p.name)).size !== places.length)
        throw Error('Missing or duplicate destinations')
      const { contains } = await import('/src/binhai3d/footprint.ts')
      let routes = 0
      for (const place of places) {
        if (!paths.free(...place.stand)) throw Error('Blocked viewpoint ' + place.name)
        const tilt = (place.tilt * Math.PI) / 180
        const angle = (place.angle * Math.PI) / 180
        // The approach to the focus should be clear of foreground buildings.
        for (let i = 0; i < 55; i++) {
          const distance = place.distance * (1 - i / 100)
          const y = place.elevation + distance * Math.sin(tilt)
          const x = place.at[0] + Math.sin(angle) * distance * Math.cos(tilt)
          const z = place.at[1] + Math.cos(angle) * distance * Math.cos(tilt)
          if (model.blocks.some((b) => contains(b, x, z) && b.h > y))
            throw Error('Obstructed camera ' + place.name)
        }
        for (const gate of gates) {
          if (gate === place) continue
          const line = paths.route(gate.stand, place.stand)
          const fail = () => {
            throw Error(gate.name + ' → ' + place.name)
          }
          if (
            !line.length ||
            line[0].join() !== gate.stand.join() ||
            line.at(-1).join() !== place.stand.join()
          )
            fail()
          for (let i = 1; i < line.length; i++) {
            const [a, b] = line[i - 1]
            const [x, z] = line[i]
            if (
              Math.hypot(a - x, b - z) > Math.SQRT2 ||
              !paths.free(x, z) ||
              !paths.free(a, z) ||
              !paths.free(x, b)
            )
              fail()
          }
          routes++
        }
      }
      const { surfaceHeight: measure } = await import('/src/binhai3d/lakeside.ts')
      const surfaceHeight = (x, z) => measure(x, z, true)
      const { jetsPlan, bridges } = await import('/src/campus/binhaiPlan.ts')
      const { squareLevel } = await import('/src/binhai3d/roads.ts')
      const atPlace = (name) => places.find((p) => p.name === name).stand
      const crossing = paths.route(atPlace('映清湖南岸'), atPlace('映清湖'))
      if (
        crossing.length > 44 ||
        !bridges[0].every(([u, v]) =>
          crossing.some(([x, z]) => Math.hypot(x - u, z - v) < 1.6 && surfaceHeight(x, z) > 0.2),
        )
      )
        throw Error('South footbridge detour')
      const collars = model.scene.getObjectByName('fountain-collars')
      if (collars?.count !== jetsPlan.rows ** 2 || collars.geometry.attributes.normal.getY(1) <= 0)
        throw Error('Fountain hardware')
      for (let i = 0; i < collars.count; i++) {
        const [x, y, z] = collars.instanceMatrix.array.subarray(i * 16 + 12, i * 16 + 15)
        if (Math.abs(y - surfaceHeight(x, z)) > 0.001 || surfaceHeight(x, z) !== squareLevel)
          throw Error('Floating nozzle ' + i)
      }
      if (surfaceHeight(0, 78.6) !== squareLevel) throw Error('Plaza south apron')
      const { Driving, plaza: start } = await import('/src/binhai3d/drive.ts')
      const car = new Driving(paths, model.blocks, undefined, true)
      car.place(start, 0.47)
      for (let i = 0; i < 102; i++) car.update(1 / 60, { gas: 1, turn: 0, brake: false, boost: true })
      if (car.speed < 16) throw Error('Slalom approach blocked')
      let prev = 0
      for (let z = 20.3; z > 9; z -= 0.1) {
        const v = surfaceHeight(0, z)
        if (v < prev || v - prev > 0.06 || !paths.free(0, z)) throw Error('porch ' + z)
        prev = v
      }
      const { bakeSky } = await import('/src/real3d/irradiance.ts')
      const t = performance.now()
      const tex = bakeSky(model.blocks, [], photo.sunOffset)
      const elapsed = performance.now() - t
      const px = tex.image.data,
        at = (x, z, i) => px[((i * 256 + Math.floor((z + 768) / 4)) * 224 + Math.floor((x + 280) / 2.5)) * 4]
      const corner = at(21, 12, 0),
        plaza = at(0, 56, 0),
        roof = at(0, 0, 8)
      if (corner <= plaza || roof > 0) throw Error(JSON.stringify({ corner, plaza, roof }))
      tex.dispose()

      return {
        routes,
        crossing: crossing.length,
        nozzles: collars.count,
        trees: trees.length,
        skyBakeMs: elapsed,
        corner,
        plaza,
        roof,
        porch: prev,
      }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
