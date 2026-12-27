;async (page) =>
  page.evaluate(async () => {
    const { routeGuide, streetAt } = await import('/src/binhai3d/navigation.ts')
    const { town, coords } = await import('/src/machang3d/layout.ts')
    const path = [
      [0, 23],
      [0, 12],
      [0, 10],
      [13, 10],
      [13, -10],
      [13, -20],
    ]
    const guide = routeGuide(path)
    if (guide.total !== 56 || guide.turns.map((t) => t.action).join('/') !== '右转/左转')
      throw Error('orientation or length')
    if (guide.next([0, 18], 5).text !== '8 米后右转') throw Error('interpolated distance')
    if (guide.next([0, 10], 3).text !== '13 米后左转') throw Error('passed corner')
    if (guide.next(path[5], 0).progress !== 100) throw Error('arrival')
    const turn = routeGuide([
      [0, 0],
      [0, -22],
      [10, -32],
      [52, -32],
    ])
    if (turn.turns.length !== 1 || turn.turns[0].action !== '右转') throw Error('clipped junction')
    if (
      routeGuide([
        [0, 0],
        [1, 1],
        [2, 12],
        [1, 13],
        [0, 28],
      ]).turns.length
    )
      throw Error('jitter')
    if (streetAt(coords(90, 66), town) !== '奥林匹亚路') throw Error('street')
    if (streetAt([0, -323]) !== '生活区主路') throw Error('Binhai street')
    return { turns: guide.turns.length, campuses: 2 }
  })
