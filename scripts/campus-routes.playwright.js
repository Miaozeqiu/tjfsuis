// Playwright CLI run-code against a Vite dev server, on /game.
;async (page) =>
  page.evaluate(async () => {
    const { buildCampus, campuses } = await import('/src/campus/maps.ts')
    const { walkingPath, instructions } = await import('/src/campus/directions.ts')
    const { isFarmerCollidingAt, GROUND_GRASS } = await import('/src/gameContent.ts')
    const results = []
    for (const { mapKey } of campuses) {
      const campus = buildCampus(mapKey)
      const { ground, width, height } = campus.data
      const gates = campus.spots.filter((s) => s.group === '校门' && !s.destination)
      const lookup = (name) => campus.spots.find((s) => s.name === name)
      if (mapKey === 'binhai') {
        const x = lookup('学府路门').x
        if (
          lookup('一号教学楼').x >= x ||
          lookup('二号教学楼').x <= x ||
          lookup('三号教学楼').y >= lookup('二号教学楼').y
        )
          throw Error('教学楼方位')
        for (let n = 1; n <= 14; n++) if (!lookup('第' + n + '学生公寓')) throw Error('缺少公寓 ' + n)
      } else if (lookup('马场道门').y >= lookup('钟楼').y || lookup('逸夫教学楼').x <= lookup('体育场').x)
        throw Error('马场道校区方位')
      if (mapKey === 'machangdao') {
        const { adminCars } = await import('/src/campus/cityParking.ts')
        for (const [x, y] of adminCars) if (ground[y][x] === GROUND_GRASS) throw Error('行政楼停车区车辆碰撞')
        const track = campus.track
        for (let j = track.y; j < track.y + track.h; j++)
          for (let i = track.x; i < track.x + track.w; i++) {
            if (campus.streets[j][i] || campus.terrain[j][i] !== 'track')
              throw Error('马场道跑道与道路重叠 ' + [i, j])
          }
        const { cityOval: oval } = await import('/src/campus/cityTrack.ts')
        const checkLane = (dx, dy) => {
          const x = (oval.x + 0.5) * 64 + dx * 4,
            y = (oval.y + 0.625) * 64 + dy * 4
          if (isFarmerCollidingAt(x, y, ground, [], width, height, [], new Set(), 64))
            throw Error('2D 跑道被挡 ' + [dx, dy])
        }
        for (let index = 0; index < oval.count; index++) {
          const r = (index + 0.5) * oval.lane
          for (const sign of [-1, 1]) {
            for (let i = -oval.straight; i <= oval.straight; i++) checkLane(sign * (oval.rx - r), i)
            for (let j = 0; j <= 512; j++) {
              const a = (Math.PI * j) / 512
              checkLane(Math.cos(a) * (oval.rx - r), sign * (oval.straight + Math.sin(a) * (oval.rz - r)))
            }
          }
        }
        const through = walkingPath(campus, lookup('第5学生公寓'), lookup('体育场主席台'))
        if (!through.some(({ x, y }) => x === 70 && Math.abs(y - 76) < 2)) throw Error('体育场入口')
        for (const item of campus.props)
          for (let j = item.y - item.depth; j < item.y; j++)
            for (let i = item.x - (item.width >> 1); i <= item.x + (item.width >> 1); i++)
              if (ground[j][i] === GROUND_GRASS) throw Error('马场道路线穿越建筑 ' + [item.name, i, j])
        const roads = new Set(campus.streets.flat())
        for (const name of [
          '长江道',
          '长城路',
          '汉江路',
          '牛津路',
          '爱丽舍路',
          '樱花路',
          '伏尔加路',
          '奥林匹亚路',
        ])
          if (!roads.has(name)) throw Error('校内道路 ' + name)
        const north = lookup('北疆博物院'),
          south = lookup('博物院南楼'),
          fountain = lookup('钟楼前喷泉')
        const ab = walkingPath(campus, north, south)
        if (north.y >= south.y || !ab.length || !ab.some(({ x }) => x <= 34 || x >= 44))
          throw Error('博物院南北楼绕行')
        if (fountain.x < 48 || fountain.y < 11) throw Error('喷泉边停留位置')
        if (lookup('体育馆西侧门').x >= lookup('体育馆').x || lookup('体育馆西侧门').y >= lookup('体育馆').y)
          throw Error('体育馆出入口')
      }
      let tested = 0
      for (const gate of gates)
        for (const stop of campus.spots) {
          const path = walkingPath(campus, gate, stop)
          const label = gate.name + ' → ' + stop.name
          if (!path.length || (path.length > 4 && !instructions(campus, path).length))
            throw Error('无法导航 ' + label)
          let prev = gate
          for (const p of path) {
            if (Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) > 1) throw Error('路线不连续 ' + label)
            for (let i = 0; i <= 4; i++)
              if (
                isFarmerCollidingAt(
                  64 * (prev.x + 0.5) + 16 * i * (p.x - prev.x),
                  64 * (prev.y + 0.625) + 16 * i * (p.y - prev.y),
                  ground,
                  [],
                  width,
                  height,
                  [],
                  new Set(),
                  64,
                )
              )
                throw Error('碰撞 ' + label + ' ' + JSON.stringify(p))
            prev = p
          }
          if (prev.x !== stop.x || prev.y !== stop.y) throw Error('目的地错误 ' + label)
          tested++
        }
      results.push({ mapKey, gates: gates.length, stops: campus.spots.length, tested })
    }
    return results
  })
