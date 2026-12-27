// Run on the local Vite server. Verify the art, collision and shared route graph together.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')
    const { city } = await import('/src/machang3d/index.ts')
    const { town, coords } = await import('/src/machang3d/layout.ts')
    const model = new Model()
    const { nav, refresh } = city.build(model)
    const dial = model.materials.get('dial')
    if (!dial || !refresh) throw Error('Clock face unavailable')
    const minute = Date.UTC(2026, 0, 1, 0, 15)
    refresh(minute)
    const dialPixels = () => dial.image.getContext('2d').getImageData(398, 256, 1, 1).data[0]
    const v = dial.version
    const before = dialPixels()
    if (refresh(minute + 59999) || dial.version !== v || !refresh(minute + 60000) || dial.version === v)
      throw Error('Dial refresh')
    if (before >= 100 || dialPixels() < 160) throw Error('Minute hand')
    if (!refresh(minute + 30 * 60000)) throw Error('Clock jump')
    const paths = new Paths(model, nav)
    const car = new Driving(paths, model.blocks, city.driving)
    const failures = new Set()
    const { places } = city
    let routes = 0
    const gates = town.spots.filter((s) => s.group === '校门' && !s.destination)
    if (gates.length !== 3 || places.length !== town.spots.length) throw Error('Check guide coverage')
    for (const { x, y, name } of town.spots) {
      const p = places.find((p) => p.name === name)
      const marker = coords(x, y),
        stand = p.stand
      const arrival = paths.route(marker, stand)
      if (!arrival.length || arrival.some((point) => !paths.free(...point)))
        failures.add('last steps ' + name)
      const tilt = (p.tilt * Math.PI) / 180
      const heading = (p.angle * Math.PI) / 180
      for (let j = 100; j >= 46; j--) {
        const d = (p.distance * j) / 100,
          y = p.elevation + d * Math.sin(tilt)
        const x = p.at[0] + Math.sin(heading) * d * Math.cos(tilt),
          z = p.at[1] + Math.cos(heading) * d * Math.cos(tilt)
        if (model.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2 && b.h > y))
          failures.add('view ' + name)
      }
      if (
        !p ||
        !paths.free(...stand) ||
        !paths.free(...marker) ||
        Math.hypot(stand[0] - marker[0], stand[1] - marker[1]) > 10 ||
        arrival.length > 13
      )
        failures.add('arrival ' + name)
      for (const gate of gates) {
        if (gate.name === name) continue
        const route = paths.route(coords(gate.x, gate.y), stand)
        if (!route.length || route.some((point) => !paths.free(...point)))
          failures.add('disconnected ' + name)
        routes++
      }
      const aim = p.lookAt ?? p.at
      car.place(stand, Math.atan2(aim[0] - stand[0], stand[1] - aim[1]))
      const [u, v] = car.pos
      if (!car.fits(u, v, car.heading) || Math.hypot(stand[0] - u, stand[1] - v) > 56)
        failures.add('pickup ' + name)
    }
    const { neighbours } = await import('/src/campus/cityContext.ts')
    const { walk } = await import('/src/machang3d/layout.ts')
    for (const [i, j, w, d] of neighbours) {
      for (let x = Math.ceil(i - w / 2); x < i + w / 2; x++)
        for (let y = Math.ceil(j - d / 2); y < j + d / 2; y++)
          if (walk(x, y)) failures.add('Background building covers open road ' + x + ',' + y)
    }
    const { speedHumps } = await import('/src/campus/cityRoads.ts')
    for (const [i, j, v] of speedHumps) {
      const [x, z] = coords(i, j)
      if (city.height(x, z) - city.height(x + (v ? 0 : 0.5), z + (v ? 0.5 : 0)) < 0.06)
        failures.add('speed hump height')
    }
    const { oval } = await import('/src/machang3d/stadium.ts')
    let samples = 0
    const [a, b] = coords(59, 76.5)
    for (let lane = 0; lane < oval.count; lane++) {
      const rx = oval.rx - oval.lane * (lane + 0.5),
        rz = oval.rz - oval.lane * (lane + 0.5)
      const check = (dx, dz) => {
        const x = a + dx,
          z = b + dz
        if (!paths.free(x, z)) failures.add('lane ' + lane + ' at ' + Math.round(dx) + ',' + Math.round(dz))
        if (city.driving.allows(x, z)) failures.add('road crosses track')
        samples++
      }
      for (const s of [-1, 1]) {
        for (let k = -oval.straight; k <= oval.straight; k += 0.21) check(s * rx, k)
        for (let i = 0; i < 512; i++) {
          const t = (i * Math.PI) / 512
          check(rx * Math.cos(t), s * (oval.straight + rz * Math.sin(t)))
        }
      }
    }
    const { gardenSign } = await import('/src/campus/cityGarden.ts')
    const { poolRow } = await import('/src/campus/clockGarden.ts')
    const [ax, az] = coords(gardenSign.x, gardenSign.y)
    const [px, pz] = coords(45, poolRow)
    if (paths.free(ax, az) || city.height(ax, az) < 0.12) failures.add('South garden sign')
    for (const x of [-6.42, 0, 6.42]) if (paths.free(px + x, pz)) failures.add('Clock fountain')
    const spray = model.scene.getObjectByName('clock-court-spray')
    if (
      !spray?.count ||
      spray.geometry.getAttribute('pulse').count !== spray.count ||
      spray.geometry.getAttribute('origin').count !== spray.count
    )
      failures.add('Water jets')
    const { building } = await import('/src/machang3d/layout.ts')
    const halls = town.props.filter((p) => p.kind === 'museum')
    const gallery = building(halls.find((p) => p.section === 'side'))
    if (paths.free(gallery.x, gallery.z) || paths.free(gallery.x, gallery.z - 1.5))
      failures.add('Unverified museum shortcut')
    model.finish()
    const panes = model.scene.getObjectByName('campus-windows')
    const opening = panes?.geometry.getAttribute('opening')
    if (!panes?.count || panes.count !== opening?.count) throw Error('Unbuilt windows')
    const levels = new Set()
    for (let i = 0; i < panes.count; i++) {
      const [x, y, z] = panes.instanceMatrix.array.subarray(i * 16 + 12, i * 16 + 15)
      const w = opening.getX(i),
        h = opening.getY(i)
      if (!Number.isFinite(x + y + z + w + h) || w <= 0 || h <= 0 || y < 0 || y > 85)
        failures.add('Window geometry ' + [x, y, z, w, h])
      if (Math.abs(x - gallery.x) < gallery.w / 2 + 0.35 && Math.abs(z - gallery.z) < gallery.d / 2) {
        levels.add(y > 4 ? 'upper' : 'lower')
      }
    }
    if (levels.size !== 2) failures.add('Missing corridor or ground-level glazing')
    for (const block of halls.filter((p) => p.section !== 'side')) {
      const { x, z } = building(block)
      const b = model.blocks.find((o) => o.x === x && o.z === z)
      if (!b || Math.round(b.h / 3.95) !== (block.section === 'north' ? 3 : 2))
        failures.add('Museum floor count')
    }
    model.dispose()
    if (failures.size) throw Error([...failures].join(', '))
    return {
      places: places.length,
      routes,
      samples,
      blocks: model.blocks.length,
      panes: panes.count,
      droplets: spray.count,
    }
  })
