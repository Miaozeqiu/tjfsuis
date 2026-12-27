// Vite. Check the built planting plan against both the path grid and
// the stone surfaces that a walking player can see.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const { walkRadius } = await import('/src/campus/entranceGarden.ts')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const m = new Model(true, photo.windows)
    try {
      buildAxis(m)
      buildings(m)
      const map = ground(m)
      const trees = garden(m, map)
      const paths = new Paths(m, map)
      const stones = m.scene.getObjectByName('garden-stone-walks')
      if (!stones) throw Error('Missing garden stone')
      const ray = new T.Raycaster()
      const blocked = new Set()
      let hits = 0,
        sampled = 0
      const check = (x, z) => {
        sampled++
        if (!paths.free(x, z)) blocked.add([Math.round(x), Math.round(z)].join(','))
      }
      for (const s of [-1, 1]) {
        if (paths.free(s * 27, 125) || paths.free(s * 10.88, 136.1)) throw Error('Tree or display not solid')
        const board = m.scene.getObjectByName('garden-prints-' + s)
        if (board.material.map.image.width < 1400 || s * board.rotation.y > -0.44)
          throw Error('Display orientation')
        for (const [cx, cz, r, n] of [
          [27, 125, walkRadius, 56],
          [41, 76, 3.23, 44],
        ]) {
          for (let i = 0; i < 360; i++) {
            const a = (i * Math.PI) / 180
            check(cx * s + r * Math.cos(a), cz + r * Math.sin(a))
          }
          for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) * 2 * Math.PI) / n
            ray.set(
              new T.Vector3(cx * s + (r + 0.14) * Math.cos(a), 2, cz + (r + 0.14) * Math.sin(a)),
              new T.Vector3(0, -1, 0),
            )
            const h = ray.intersectObject(stones)[0]
            if (!h || Math.abs(h.point.y - 0.066) > 0.001) throw Error('Sunken paving ' + [s, cx, i])
            hits++
          }
        }
        for (let x = 8; x <= 44; x++) if (Math.abs(x - 27) > 3.9) check(s * x, 125)
        for (let z = 101; z <= 148; z++) if (Math.abs(z - 125) > 3.9) check(s * 27, z)
        for (let z = 41; z <= 76; z++) check(s * 41, z)
        for (let z = 90; z <= 179; z++) check(s * 8, z)
        const route = paths.route([s * 9, 125], [s * 43, 125])
        if (!route.length || route.some(([x, z]) => Math.abs(z - 125) > 6))
          throw Error('Ring detour ' + s + ' ' + JSON.stringify(route))
      }
      if (blocked.size) throw Error('Blocked paving ' + [...blocked].join(' / '))
      return { sampled, hits, trees: trees.length }
    } finally {
      photo.dispose()
      m.dispose()
    }
  })
