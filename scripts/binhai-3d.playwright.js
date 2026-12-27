// Playwright CLI run-code against the Vite dev server on /game.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground, left, top, width, depth } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const model = new Model()
    buildAxis(model)
    buildings(model)
    const terrain = ground(model)
    const trees = garden(model, terrain)
    const paths = new Paths(model, terrain)
    const { floweringTrees } = await import('/src/campus/binFlowers.ts')
    for (const [x, z] of floweringTrees) {
      if (!trees.some(([u, v]) => x === u && z === v)) throw Error('Missing tree near ' + [x, z])
    }
    for (const side of [-1, 1]) {
      if (paths.free(side * 29.84, 42)) throw Error('Pergola column')
      for (let z = 40; z < 82; z++) if (!paths.free(side * 28, z)) throw Error('Plaza edge ' + z)
    }
    const { lotusBed } = await import('/src/campus/lotus.ts')
    const { lotus } = await import('/src/binhai3d/lotus.ts')
    const pads = lotusBed()
    const shore = new Path2D((await import('/src/campus/binhaiPlan.ts')).lake)
    const ctx = terrain.getContext('2d')
    ctx.save()
    ctx.resetTransform()
    for (const { x, z, r } of pads) {
      for (const [i, j] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ])
        if (!ctx.isPointInPath(shore, x + i, z + j)) throw Error('Lotus outside pond')
    }
    ctx.restore()
    const padCount = (m) => m.scene.getObjectByName('lotus-leaves').count
    const bloomCount = (m) => m.scene.getObjectByName('lotus-flowers').count
    const late = new Model(false)
    lotus(late)
    if (
      !pads.length ||
      padCount(model) !== pads.length ||
      bloomCount(model) !== pads.filter((p) => p.bloom).length ||
      !bloomCount(model) ||
      bloomCount(late) ||
      padCount(late) >= pads.length ||
      padCount(late) === 0
    )
      throw Error('Lotus seasonal display')
    late.dispose()
    const gates = ['学府路南门', '东门', '新北门', '老北门'].map((name) =>
      places.find((p) => p.name === name),
    )
    if (places.length < 62 || new Set(places.map((p) => p.name)).size !== places.length)
      throw Error('Missing or duplicate destinations')
    for (const s of [-1, 1]) {
      for (const off of [3.67, 5.27, 6.87])
        if (paths.free(32.12, -126 + s * off)) throw Error('Tennis entrance columns')
      if (paths.free(s * 5, 24)) throw Error('Main portico bollards')
    }
    if (!paths.free(33, -126) || paths.free(36, -126)) throw Error('Tennis entrance threshold')
    if (paths.free(41, 174) || !paths.free(41, 180)) throw Error('Shuttle bay')
    const { contains } = await import('/src/binhai3d/footprint.ts')
    const { yardPoint, yards, yardAngle } = await import('/src/campus/northYard.ts')
    for (const b of yards) {
      const block = model.blocks.find((o) => o.x === b.x && o.z === b.z)
      if (!block || block.yaw !== yardAngle) throw Error('Yard orientation ' + b.index)
      for (const s of [-1, 1]) {
        const inner = yardPoint(b.u + s * (b.w / 2 - 1.7), b.v + b.d / 2 - 1.7)
        const outer = yardPoint(b.u + s * (b.w / 2 + 1.7), b.v + b.d / 2 - 1.7)
        if (!contains(block, ...inner) || contains(block, ...outer) || paths.free(...inner))
          throw Error('Yard corner ' + b.index)
      }
    }
    for (const [x, z] of [
      [-69, -565],
      [-47, -535],
      [-170, -200.47],
      [-137, -200.44],
    ]) {
      if (paths.free(x, z)) throw Error('Missing cycle row ' + [x, z])
    }
    for (let x = -180; x <= -125; x++) if (!paths.free(x, -195)) throw Error('Blocked lakeside path ' + x)
    if (paths.free(-82, -550)) throw Error('14 west link')
    for (let x = -70; x <= -33; x++) if (!paths.free(x, -550)) throw Error('14 east courtyard ' + x)
    const { teachingBays } = await import('/src/campus/thirdCollege.ts')
    const { gatewayBays } = await import('/src/campus/forecourts.ts')
    for (const b of [...teachingBays, ...gatewayBays])
      if ((b.paint || b.color) && paths.free(b.x, b.z)) throw Error('Classroom car')
    for (let z = 24; z < 56; z++) if (!paths.free(82, z)) throw Error('Teaching aisle ' + z)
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
        if (!line.length || line[0].join() !== gate.stand.join() || line.at(-1).join() !== place.stand.join())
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
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    for (const side of [-1, 1]) {
      if (!paths.free(side * 41, -50) || paths.free(side * 41, -54) || paths.free(side * 36, -50))
        throw Error('Library return')
      if (paths.free(side * 36, -34) || paths.free(side * 36, -23)) throw Error('Auditorium portico')
      let previous = 0
      for (let x = 38; x >= 32; x -= 0.5) {
        const y = surfaceHeight(side * x, -28.5)
        if (!paths.free(side * x, -28.5) || y < previous || y - previous > 0.29)
          throw Error('Auditorium stair ' + [x, y])
        previous = y
      }
      if (previous < 0.79) throw Error('Auditorium threshold')
    }
    if (trees.some(([x, z]) => Math.abs(x) < 54.7 && Math.abs(x) > 27 && z >= -48 && z <= -9))
      throw Error('Auditorium paving')
    const between = (a, b) => paths.route(...[a, b].map((name) => places.find((p) => p.name === name).stand))
    const inside = between('主楼', '主楼大厅')
    const outside = between('主楼大厅', '主楼')
    for (const p of [inside, outside])
      if (!p.some(([x, z]) => Math.abs(x) < 1.2 && z === 9)) throw Error('Main door')
    for (let z = 14; z >= -6; z -= 0.25) {
      if (!paths.free(0, z) || Math.abs(surfaceHeight(0, z) - 1.14) > 0.06)
        throw Error('Lobby threshold ' + z)
    }
    if (!model.scene.getObjectByName('main-lobby-floor') || paths.free(0, -8)) throw Error('Lobby boundary')
    for (const s of [-1, 1]) {
      if (
        paths.free(s * 4.37, 0) ||
        paths.free(s * 4.37, -4.75) ||
        paths.free(s * 3, 9) ||
        paths.free(s * 10, 0)
      )
        throw Error('Lobby column or wall')
    }
    const deck = between('一宿东侧停车区', '映清湖观景台')
    const { lakeDeck, jetty } = await import('/src/campus/binhaiPlan.ts')
    if (!deck.some(([x, z]) => z === -112 && Math.abs(x + 149) < 2 && surfaceHeight(x, z) > 0.24))
      throw Error('North deck not reached over the pier')
    if (paths.free(lakeDeck.x, lakeDeck.z + 8) || paths.free(lakeDeck.x + 9, lakeDeck.z))
      throw Error('Deck touches shore')
    for (const [x, z] of jetty)
      if (!paths.free(x, z) || surfaceHeight(x, z) < 0.25) throw Error('Broken jetty at ' + [x, z])
    const east = between('报告厅', '映清湖')
    const south = between('映清湖南岸', '映清湖')
    if (!east.some(([x, z]) => Math.abs(z + 40) < 2 && surfaceHeight(x, z) > 1))
      throw Error('East bridge bypassed')
    if (!south.some(([x, z]) => Math.abs(x + 159) < 3 && z === 0 && surfaceHeight(x, z) > 0.2))
      throw Error('South bridge bypassed')
    for (const x of [-150, -140]) if (paths.free(x, -7)) throw Error('Walkable lake')
    for (const n of ['一', '二', '三']) {
      const approach = between(n + '号教学楼', n + '教内院')
      if (!approach.length || approach.length > 47) throw Error('Courtyard detour ' + n)
    }
    for (const [x, z] of [
      [0, 12],
      [0, -68],
      [-34, 31],
      [34, 31],
    ]) {
      if (!paths.free(x, z) || surfaceHeight(x, z) < 0.8) throw Error('Entrance landing ' + x + ',' + z)
    }

    // Check both the rendered terrain under the detailed field and the field
    // texture. Passability alone cannot distinguish a road from a running lane.
    const { track: t, lanes } = await import('/src/campus/binhaiPlan.ts')
    const { beds, spaces, residentsCars } = await import('/src/campus/lakeParking.ts')
    if (paths.free(beds.x + 2, beds.z + 2) || !paths.free(-114, -210)) throw Error('Parking aisle')
    for (const [i] of residentsCars) if (paths.free(spaces[i].x, spaces[i].z)) throw Error('Bay ' + i)
    const { dorms, dormProfile, grandstands, flagBase } = await import('/src/campus/binhaiPlan.ts')
    // Decorative crowns must not obstruct the road through either gate.
    const crowns = model.scene.getObjectByName('distant-trees')
    const matrix = crowns.instanceMatrix.array
    for (let i = 0; i < crowns.count; i++) {
      const o = 16 * i
      const x = matrix[o + 12],
        z = matrix[o + 14]
      const width = Math.hypot(matrix[o], matrix[o + 1], matrix[o + 2])
      if (x > 155 && x < 200 && Math.abs(z + 490) < width + 4) throw Error('Old north gate foliage')
      if (x >= 0 && x <= 115 && Math.abs(z + 674 + (x * 39) / 115) < width + 4)
        throw Error('New north gate foliage')
    }
    for (const [id, x, z] of dorms) {
      if (trees.some(([u, v]) => Math.abs(x - u) < 5.55 && v > z + 7 && v < z + 17))
        throw Error('Dorm doorway ' + id)
      const stop = places.find((p) => p.name === id + ' 号宿舍')
      if (stop.stand[1] - z < 14) throw Error('Under canopy ' + id)
      const block = model.blocks.find((b) => b.x === x && b.z === z)
      const expected = id === 2 || id === 7 ? 5 : 6
      if (!block || Math.round(block.h / 3.26) !== expected || dormProfile(id).floors !== expected)
        throw Error('Floors ' + id)
    }
    for (const { x, z } of [...grandstands, flagBase])
      if (paths.free(x, z)) throw Error('Stadium obstacle ' + x)
    const { sports } = await import('/src/campus/sports.ts')
    if (
      sports.basketball.cols !== 4 ||
      sports.tennis.cols !== 6 ||
      sports.volleyball.rows * sports.volleyball.cols !== 6
    )
      throw Error('Court layout')
    for (const c of Object.values(sports))
      if (c.z < t.z + t.r + t.straight) throw Error('Court overlaps track')
    const { x: cx, z: cz, r, straight, laneWidth } = t
    const extent = straight + r
    const [northRoad, , southRoad] = lanes[9]
    const clearance = Math.min(cz - extent - northRoad[1], southRoad[1] - cz - extent) - 7
    if (clearance < 3) throw Error('Road too close to bend ' + clearance)
    function sample(key, x0, z0, w, d) {
      const image = model.materials.get(key).image
      const pixels = image.getContext('2d').getImageData(0, 0, image.width, image.height).data
      return (x, z) => {
        const u = Math.floor(((x - x0) * image.width) / w),
          v = Math.floor(((z - z0) * image.height) / d)
        const i = 4 * (v * image.width + u)
        return [pixels[i], pixels[i + 1], pixels[i + 2]]
      }
    }
    const layers = [
      sample('terrain', left, top, width, depth),
      sample('runningTrack', cx - 44, cz - 82, 88, 164),
    ]
    let samples = 0
    // Both straights and both semicircles, at < 0.5 m intervals on every lane.
    for (let lane = 0; lane < t.lanes; lane++) {
      const radius = r - (lane + 0.5) * laneWidth
      const check = (x, z) => {
        if (!paths.free(x, z)) throw Error('Blocked lane ' + [lane, x, z])
        for (const color of layers) {
          const [red, g, b] = color(x, z)
          // White finish stripes and lane numbers are painted over the red surface.
          if (x > cx && Math.abs(Math.abs(z - cz) - straight) < 1.4 && red > 215 && g > 179 && b > 165)
            continue
          if (red < 145 || red - g < 32 || red - b < 32) throw Error('Broken lane ' + [lane, x, z, red, g, b])
        }
        samples++
      }
      for (let j = 0; j <= 320; j++) {
        const a = (j * Math.PI) / 320
        for (const s of [-1, 1]) {
          check(cx + s * radius, cz + straight * (j / 160 - 1))
          check(cx + radius * Math.cos(a), cz + s * (straight + radius * Math.sin(a)))
        }
      }
    }
    const delivery = between('老北门', '快递站')
    if (!delivery.length || delivery.length > 60) throw Error('Parcel detour')
    const shops = places.find((p) => p.name === '看台商铺')
    const glazing = model.scene.getObjectByName('shop-glass')
    if (!shops || !glazing?.children.length || !paths.free(...shops.stand) || paths.free(9, -288))
      throw Error('West stand shop frontage')
    const signs = [...model.materials.keys()].filter((k) => k.startsWith('shop-'))
    if (signs.length !== 12 || !signs.includes('shop-移动营业厅') || !signs.includes('shop-看台超市'))
      throw Error('Missing shop signs')
    const { clinicZ, bath } = await import('/src/campus/services.ts')
    if (
      !paths.free(6, clinicZ) ||
      paths.free(10, clinicZ) ||
      between('一食堂', '医务室').some(([x]) => x > 7)
    )
      throw Error('Clinic not accessible from the main street')
    if (between('二食堂', '浴室楼超市').some(([x, z]) => x > bath.west && z < bath.south))
      throw Error('Bathhouse shortcut')
    model.finish()
    const windows = model.scene.getObjectByName('campus-windows')
    const profile = windows?.geometry.getAttribute('opening')
    if (!profile || !windows.count || profile.count !== windows.count) throw Error('Missing window geometry')
    const { dining, diningBays } = await import('/src/campus/dining.ts')
    const facadeCounts = dining.map(() => 0)
    for (let k = 0; k < windows.count; k++) {
      const [x, y, z] = windows.instanceMatrix.array.subarray(k * 16 + 12, k * 16 + 15)
      if (!Number.isFinite(x + y + z) || y < 0 || y > 115) throw Error('Window height ' + [x, y, z])
      dining.forEach((h, j) => {
        if (Math.abs(x + 14.91) < 0.04 && Math.abs(z - h.z) < 7 && profile.getY(k) > 5.5) facadeCounts[j]++
      })
    }
    if (facadeCounts.some((n) => n !== 8)) throw Error('Dining facade ' + facadeCounts)
    for (const b of diningBays) if (b.color && paths.free(b.x, b.z)) throw Error('Dining bay ' + [b.x, b.z])
    for (const hall of dining) {
      for (let x = -13; x <= 0; x++) if (!paths.free(x, hall.z)) throw Error('Dining approach ' + [x, hall.z])
    }
    const sky = windows.material.map
    if (!sky?.isCanvasTexture || glazing.children.some((sheet) => sheet.material.map !== sky))
      throw Error('Missing shared glass reflection')
    const families = windows.geometry.getAttribute('family')
    if (families?.count !== windows.count || new Set(families.array).size !== 4)
      throw Error('Missing window styles')
    const brightness = windows.geometry.getAttribute('skyExposure')
    if (
      !brightness ||
      brightness.count !== windows.count ||
      !brightness.array.some((v) => v < 0.3) ||
      brightness.array.some((v) => v <= 0 || v > 1)
    )
      throw Error('Porch glazing')
    let arches = 0
    for (let i = 0; i < profile.count; i++) {
      if (profile.getZ(i) > 0) arches++
      if (!(profile.getX(i) > 0 && profile.getY(i) > 0 && profile.getW(i) >= 1))
        throw Error('Bad window dimensions')
    }
    if (!arches) throw Error('No arched windows')
    model.dispose()
    return {
      shops: signs.length,
      panes: windows.count,
      arches,
      viewpoints: places.length,
      pads: pads.length,
      blooms: pads.filter((p) => p.bloom).length,
      routes,
      clearance,
      samples,
      delivery: delivery.length,
    }
  })
