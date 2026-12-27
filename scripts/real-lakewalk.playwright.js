// Sample actual stepping slabs and lake seats against walking and routing.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const { lakeSteps, lakeSeats } = await import('/src/campus/lakeWalk.ts')
    const { lake, bridges } = await import('/src/campus/binhaiPlan.ts')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const m = new Model(true, photo.windows)
    try {
      buildAxis(m)
      buildings(m)
      const nav = ground(m)
      const trees = garden(m, nav)
      const paths = new Paths(m, nav)
      const crossing = paths.route([-158, -29], [-82, -25])
      if (
        crossing.length < 75 ||
        crossing.length > 92 ||
        !crossing.some(([x, z]) => x === -141 && Math.abs(z + 40) < 2)
      )
        throw Error('Bridge route ' + crossing.length)
      m.finish()
      photo.apply(m.scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), m.blocks)
      m.scene.updateMatrixWorld(true)
      const stones = m.scene.getObjectByName('lake-stone-walk')
      const ray = new T.Raycaster(),
        down = new T.Vector3(0, -1, 0)
      function slab(x, z) {
        ray.set(new T.Vector3(x, 2, z), down)
        return ray.intersectObject(stones)[0]?.point.y ?? -1
      }
      const survey = document.createElement('canvas').getContext('2d'),
        pond = new Path2D(lake)
      const blocked = new Set()
      const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
      const decks = ['bridge-boards', 'bridge-granite'].map((s) =>
        m.scene.children.find((mesh) => mesh.userData.surface === s),
      )
      let maxGap = 0,
        deckSamples = 0
      for (const [k, route] of bridges.entries()) {
        if (!decks[k]?.material.isMeshStandardMaterial) throw Error('Deck shader ' + k)
        for (let i = 1; i < route.length; i++) {
          const [a, b] = route[i - 1],
            [u, v] = route[i]
          for (let j = 0; j < 50; j++) {
            const t = (j + 0.5) / 50,
              x = a + (u - a) * t,
              z = b + (v - b) * t
            ray.set(new T.Vector3(x, 2, z), down)
            const hit = ray.intersectObject(decks[k])[0]
            if (!paths.free(x, z) || !hit) throw Error('Deck gap ' + [x, z])
            maxGap = Math.max(maxGap, Math.abs(hit.point.y - surfaceHeight(x, z, true)))
            deckSamples++
          }
        }
      }
      if (maxGap > 0.02) throw Error('Deck height ' + maxGap)
      let samples = 0,
        tiles = 0,
        min = 100
      for (const line of lakeSteps) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.setAttribute('d', line)
        const length = path.getTotalLength(),
          n = Math.round(length / 0.553)
        for (let i = 0; i < n; i++) {
          const d = (length * (i + 0.5)) / n,
            pt = path.getPointAtLength(d)
          const a = path.getPointAtLength(d - 0.16),
            b = path.getPointAtLength(d + 0.16),
            theta = Math.atan2(b.y - a.y, b.x - a.x)
          for (const shift of [-0.33, 0.33]) {
            const y = slab(pt.x - shift * Math.sin(theta), pt.y + shift * Math.cos(theta))
            if (y < 0.035 || y > 0.046) throw Error('Missing slab ' + [i, y, pt.x, pt.y])
            tiles++
          }
        }
        for (let d = 0; d < length; d += 0.06) {
          const a = path.getPointAtLength(d - 0.025),
            b = path.getPointAtLength(d + 0.025),
            pt = path.getPointAtLength(d)
          const theta = Math.atan2(b.y - a.y, b.x - a.x)
          for (const side of [-0.46, 0, 0.46]) {
            const x = pt.x - side * Math.sin(theta),
              z = pt.y + side * Math.cos(theta)
            if (!paths.free(x, z) || survey.isPointInPath(pond, x, z))
              blocked.add([Math.round(x), Math.round(z)].join(','))
            if (!side) for (const [u, v] of trees) min = Math.min(min, Math.hypot(x - u, z - v))
            samples++
          }
        }
      }
      if (blocked.size || min < 1.35) throw Error('Footway ' + [...blocked].join(' ') + ' clearance ' + min)
      for (const { x, z, yaw, h } of lakeSeats) {
        if (Math.abs(slab(x, z) - h) > 0.005 || paths.free(x, z)) throw Error('Bench geometry ' + [x, z])
        const flank = [-1, 1].some((s) => {
          const a = x + s * Math.sin(yaw) * 1.48,
            b = z + s * Math.cos(yaw) * 1.48
          return paths.free(a, b) && !survey.isPointInPath(pond, a, b)
        })
        if (!flank) throw Error('Blocked promenade')
      }
      return {
        tiles,
        deckSamples,
        maxGap,
        samples,
        clearance: min,
        trees: trees.length,
        bridge: crossing.length,
        seats: lakeSeats.length,
      }
    } finally {
      m.dispose()
      photo.dispose()
    }
  })
