// Run with Playwright on the Vite development server.
;async (page) =>
  page.evaluate(async () => {
    const { buildCampus } = await import('/src/campus/maps.ts')
    const { walkingPath } = await import('/src/campus/directions.ts')
    const { GROUND_GRASS } = await import('/src/gameContent.ts')
    const { project } = await import('/src/campus/binhaiLayout.ts')
    const { dorms } = await import('/src/campus/binhaiPlan.ts')
    const { places } = await import('/src/binhai3d/routes.ts')
    const { tourName, pixelName } = await import('/src/campus/views.ts')
    const m = buildCampus('binhai')
    const find = (name) => m.spots.find((s) => s.name === name)
    const check = (ok, label) => {
      if (!ok) throw Error(label)
    }
    for (const p of places) {
      const spot = find(pixelName(p.name))
      check(spot && tourName(spot.name) === p.name, p.name)
    }
    for (const [id, x, z] of dorms) {
      const dorm = find('第' + id + '学生公寓')
      const [u, v] = project([x, z])
      check(dorm.x === u && dorm.y === v + 2, 'dorm ' + id)
    }
    const compass = {
      一号教学楼: 'east',
      二号教学楼: 'west',
      三号教学楼: 'west',
      滨海图书馆: 'north',
      滨海主楼: 'south',
      报告厅: 'west',
      一食堂: 'east',
      二食堂: 'east',
      网球馆: 'west',
      快递站: 'south',
      学生浴室: 'west',
      开水房: 'south',
      教工餐厅: 'south',
      招待所: 'west',
      专家楼: 'east',
      教师公寓1: 'south',
      教师公寓2: 'south',
      教师公寓3: 'south',
      教师公寓4: 'south',
    }
    for (const [name, facing] of Object.entries(compass)) {
      const building = m.props.find((p) => p.name === name && p.entrance)
      const door = building.entrance
      check(door.facing === facing && door.x === find(name).x && door.y === find(name).y, name)
    }
    for (const n of ['一', '二', '三']) {
      const gate = find(n + '号教学楼')
      const path = walkingPath(m, gate, find(n + '教内院'))
      check(path.length > 1 && path.length < 15, n + '教门廊')
    }
    const track = m.track
    for (let y = track.y; y < track.y + track.h; y++) {
      for (let x = track.x; x < track.x + track.w; x++) {
        check(m.terrain[y][x] === 'track' && !m.streets[y][x], 'Road overlaps track ' + [x, y])
      }
    }
    const delivery = walkingPath(m, find('老北门'), find('快递站'))
    check(delivery.length > 1 && delivery.length < 12, '老北门至快递站')
    const pathToLake = (from) => walkingPath(m, find(from), find('映清湖')).map((p) => m.streets[p.y][p.x])
    check(pathToLake('映清湖南岸').includes('映清湖南桥'), '南桥')
    check(pathToLake('报告厅').includes('映清湖东桥'), '东桥')
    const free = (x, y) => m.data.ground[y]?.[x] === GROUND_GRASS
    check(!free(47, 147), 'Auditorium car')
    for (const x of [44, 65]) for (let y = 141; y < 148; y++) check(free(x, y), 'Auditorium apron')
    for (let x = 50; x <= 62; x++) check(free(x, 133), 'Library forecourt')
    check(places.length >= 60, 'tour locations')
    const { teachingBays } = await import('/src/campus/thirdCollege.ts')
    const { gatewayBays } = await import('/src/campus/forecourts.ts')
    for (const b of [...teachingBays, ...gatewayBays])
      if (b.paint || b.color) check(!free(b.tileX, b.tileY), 'classroom car')
    for (let x = 44; x <= 56; x++) check(free(x, 37), '14 east entrance ' + x)
    for (let y = 159; y <= 164; y++) check(free(76, y), 'parking aisle ' + y)
    check(!free(35, 37), '14 west link')

    const deck = find('映清湖观景台')
    const access = walkingPath(m, find('第1学生公寓'), deck)
    check(
      access.some(({ x, y }) => m.streets[y][x] === '北岸栈桥'),
      '观景台入口',
    )
    check(
      m.terrain[deck.y + 1][deck.x] === 'lake' && m.terrain[deck.y][deck.x + 2] === 'lake',
      '观景台和对岸分隔',
    )
    const { lotCars } = await import('/src/campus/lakeParking.ts')
    for (const { x, y } of lotCars) check(!free(x, y), 'parked car ' + [x, y])
    check(!free(31, 105) && free(28, 105), 'lake parking')
    check(!free(77, 77) && !free(77, 99) && !free(85, 81) && !free(69, 95), 'goal nets')
    check(free(77, 88) && free(77, 104) && free(65, 88) && free(89, 88), 'pitch entrances')
    check(!free(62, 88) && !free(91, 88), 'seating')
    const clinic = find('医务室')
    check(clinic.y > find('看台商铺').y && clinic.x < track.x, '医务室位置')
    const market = find('浴室楼超市')
    check(market.y > find('学生浴室').y && market.x > find('学生浴室').x, '浴室楼南侧入口')
    check(
      walkingPath(m, find('一食堂'), clinic).every((p) => m.terrain[p.y][p.x] !== 'track'),
      '医务室需从街边到达',
    )
    const terrace = walkingPath(m, find('看台商铺'), find('体育场主席台'))
    check(terrace.length > 20 && terrace.some(({ y }) => y <= 73 || y >= 103), 'route through stand')
    const van = m.props.find((p) => p.kind === 'courier')
    check(
      van && !free(van.x - 1, van.y - 1) && !free(van.x, van.y - 1) && free(van.x + 1, van.y - 1),
      'courier bay',
    )
    for (const prop of m.props) {
      const left = prop.x - (prop.width >> 1)
      for (let y = prop.y - prop.depth; y < prop.y; y++)
        for (let x = left; x < left + prop.width; x++) {
          if (prop.kind === 'tower' && y >= 152 && y <= 157 && x >= 50 && x <= 62) {
            const expected = y === 157 ? x === 56 : !(y === 154 && (x === 53 || x === 59))
            check(free(x, y) === expected, 'Lobby or columns ' + [x, y])
            continue
          }
          if (prop.kind === 'tower' && Math.abs(x - prop.x) <= 5 && y >= prop.entrance.y) continue
          check(!free(x, y), 'building overlap ' + [prop.name, x, y])
        }
    }
    const entrance = walkingPath(m, find('滨海主楼'), find('主楼大厅'))
    check(entrance.some((p) => p.x === 56 && p.y === 157) && entrance.length <= 3, 'Lobby entrance')
    const seen = new Set(),
      todo = [m.spawn]
    while (todo.length) {
      const { x, y } = todo.pop(),
        key = x + ',' + y
      if (!free(x, y) || seen.has(key)) continue
      seen.add(key)
      todo.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 })
    }
    m.data.ground.forEach((row, y) =>
      row.forEach((v, x) => {
        if (v === GROUND_GRASS) check(seen.has(x + ',' + y), 'disconnected ' + [x, y])
      }),
    )
    return {
      connected: seen.size,
      shared: places.length,
      doors: Object.keys(compass).length,
      dorms: dorms.length,
    }
  })
