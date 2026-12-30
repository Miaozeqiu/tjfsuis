// Vite /game. Check the built geometry, routes and sightlines in both scenes.
// Correspondences use the source frame sizes, with M56 scaled to width 1200.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const { lanePaint, squareLevel } = await import('/src/binhai3d/roads.ts')
    const { city } = await import('/src/machang3d/index.ts')
    const { clockFront: front } = await import('/src/machang3d/clockFront.ts')
    const { eastShrubs } = await import('/src/real3d/clockGarden.ts')
    const { X, Z } = await import('/src/machang3d/projection.ts')
    const { poolRow } = await import('/src/campus/clockGarden.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { squareInlays: inlay } = await import('/src/real3d/plaza.ts')
    const { Driving } = await import('/src/binhai3d/drive.ts')

    function check(test, message) {
      if (!test) throw Error(message)
    }
    function project(view, w, h) {
      const camera = new T.PerspectiveCamera(view.fov, w / h, 0.18, 3800)
      const t = (view.tilt * Math.PI) / 180,
        a = (view.angle * Math.PI) / 180
      const r = view.distance * Math.cos(t)
      camera.position.set(
        view.at[0] + r * Math.sin(a),
        view.elevation + view.distance * Math.sin(t),
        view.at[1] + r * Math.cos(a),
      )
      camera.rotation.set(-t, a, 0, 'YXZ')
      camera.updateMatrixWorld()
      return (x, y, z) => {
        const p = new T.Vector3(x, y, z).project(camera)
        return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2]
      }
    }
    function checkPlaza(m, photo, trees, paths) {
      const car = new Driving(paths, m.blocks, undefined, true)
      for (let z = -50; z <= 55; z += 0.5)
        for (const offset of [-2.42, 2.42]) check(car.fits(60 + offset, z, 0), 'Teaching road ' + [offset, z])
      const ratio = [inlay.outerX, inlay.outerZ].map((n) => (n * 2) / 88)
      check(Math.abs(ratio[0] - 0.349) < 0.006 && Math.abs(ratio[1] - 0.274) < 0.006, 'A15–17 frame ' + ratio)
      const collars = m.scene.getObjectByName('fountain-collars')
      check(collars?.count === 169 && collars.count === inlay.rows ** 2, 'Collar count')
      const matrix = new T.Matrix4(),
        mid = (inlay.rows - 1) / 2
      for (let i = 0; i < collars.count; i++) {
        collars.getMatrixAt(i, matrix)
        const [x, y, z] = matrix.elements.slice(12, 15)
        const dx = x - (Math.floor(i / inlay.rows) - mid) * inlay.pitchX
        const dz = z - inlay.centreZ - ((i % inlay.rows) - mid) * inlay.pitchZ
        check(Math.hypot(dx, y - squareLevel, dz) < 0.00001 && paths.free(x, z), 'Displaced nozzle ' + i)
      }
      const eave = project(photo.viewpoint(places[1], 'P36'), 1596, 451)
      const span = (eave(35.45, 37.97, 9.46)[0] - eave(-35.45, 37.97, 9.46)[0]) / 1596
      check(Math.abs(span - 268 / 998) < 0.012, 'South approach framing ' + span)
      const court = photo.windows.westCourt
      const wall = m.scene.getObjectByName('west-court-wall')
      const letters = m.scene.getObjectByName('west-court-letters')
      check(wall?.castShadow && wall.receiveShadow && !paths.free(-87, 38), 'Unprotected wall')
      check(letters?.castShadow && !paths.free(-85.3, 41), 'Missing or unprotected sculpture')
      check(m.scene.getObjectByName('west-court-standing-seam'), 'Missing shelter')
      check(m.scene.getObjectByName('classroom-shell-north-gallery'), 'Missing gallery')
      const history = photo.places.find((p) => p.name === '校史墙')
      check(history && !places.some((p) => p.name === history.name), 'Real campus destination')
      const lens = project(photo.viewpoint(history, 'history'), 1440, 1080)
      const [sx, sy] = lens(-86.6, 2.18, 38)
      check(Math.abs(sx - 814) < 26 && Math.abs(sy - 658) < 26, 'Seal out of frame ' + [sx, sy])
      check(!trees.some(([x, z]) => court.paved(x, z)), 'Tree in west court')
      for (let z = 34; z <= 42; z++)
        for (let x = -84; x <= -67; x++) check(paths.free(x, z), 'Court obstructed ' + [x, z])
      const paint = lanePaint(m)
      for (const z of [-19.6, -7.8]) {
        check(
          paint.filter(
            (p) => p.kind === 'crossing' && Math.abs(p.x - 60) < 5 && Math.abs(p.z + 1.84 - z) < 0.01,
          ).length === 13,
          'A13 crossing ' + z,
        )
        for (let x = 55; x <= 68; x++) check(paths.free(x, z), 'Crossing obstructed ' + [x, z])
      }
      return { ratio, collars: collars.count, span }
    }
    function checkClock(m, photo, paths) {
      const { data, width, height } = photo.windows.sky.image
      let peak = 0
      for (let i = 4; i < 2 * width * height; i += 4) if (data[i] > data[peak]) peak = i
      const skyAngle = ((((peak / 4) % width) + 0.5) / width - 0.5) * 2 * Math.PI
      const sunAngle = Math.atan2(photo.sunOffset.z, photo.sunOffset.x)
      check(Math.cos(skyAngle - sunAngle) > Math.cos((2 * Math.PI) / width), 'Clock garden sun and sky')
      const car = new Driving(paths, m.blocks, city.driving, true)
      for (let u = X(39); u <= X(51); u += 0.5) check(car.fits(u, Z(9), Math.PI / 2), 'Clock court road ' + u)
      const tower = city.places.find((v) => v.name === '钟楼')
      const x = X(45),
        z = Z(poolRow)
      check(m.scene.getObjectByName('museum-inscription')?.geometry, 'Museum stone missing')
      for (const [dx, dz] of eastShrubs) check(!paths.free(x + dx, z + dz), 'East foundation planting')
      const jets = m.scene.getObjectByName('clock-court-jets')
      const drops = m.scene.getObjectByName('clock-court-spray')
      check(jets.count === 178 && jets.material.uniforms.time === drops.material.uniforms.time, 'Jet timing')
      const { origin, jet } = jets.geometry.attributes
      for (let i = 0; i < jets.count; i++) {
        const flight = jet.getX(i)
        const level = origin.getY(i) + flight * (jet.getY(i) - 4.905 * flight)
        const bowl = Math.hypot(origin.getZ(i), origin.getW(i)) < 0.75
        const height = bowl ? (origin.getX(i) ? 1.21 : 2.445) : 0.501
        check(Math.abs(height - level) < 0.00001, 'Jet misses water ' + i)
      }
      check(
        !paths.free(x, front.upper - front.stepOut) && !paths.free(x, front.upper - front.frontEdge),
        'Steps open to traffic',
      )
      for (let i = -48; i <= -42; i++) check(paths.free(i, -364) && paths.free(i, -363), 'Basin access ' + i)
      const shift = {}
      for (const [id, w, h, ref] of [
        ['M60', 1200, 799, 0.402],
        ['M05', 1080, 736, 0.414],
        ['M56', 1200, 798, 0.456],
        ['M61', 500, 299],
      ]) {
        const at = project(photo.viewpoint(tower, id), w, h)
        const arch = at(x, 12.63, front.upper - 0.39)[0],
          bowl = at(x, 2.45, z)[0]
        const [a, b] = [1, -1].map((k) =>
          at(x + k * front.halfSpan, front.shaft, front.upper - front.frontEdge),
        )
        if (id === 'M61') {
          // Independent frontal view. Check the corners that were excluded from camera registration.
          for (const [corner, u] of [
            [a, 179],
            [b, 329],
          ])
            check(Math.hypot(corner[0] - u, corner[1] - 207) < 5, 'M61 balcony ' + corner)
        } else {
          shift[id] = ((a[0] + b[0]) / 2 - arch) / (bowl - arch)
          check(Math.abs(shift[id] - ref) < 0.027, 'Portico projection ' + id + ' ' + shift[id])
        }
      }
      return shift
    }
    const result = []
    for (const machang of [false, true]) {
      const photo = await loadScene(machang)
      const m = new Model(true, photo.windows)
      try {
        const targets = machang ? city.places : photo.places
        const { trees, nav } = machang
          ? city.build(m)
          : (() => {
              buildAxis(m)
              buildings(m)
              const nav = ground(m)
              return { nav, trees: garden(m, nav) }
            })()
        const paths = new Paths(m, nav)
        const origin = targets[1].stand
        for (const place of targets) {
          const stand = photo.walkView(place).stand
          check(paths.free(...stand) && paths.free(...place.stand), 'Blocked ' + place.name)
          for (const start of stand === place.stand ? [origin] : [origin, stand]) {
            const path = paths.route(start, place.stand)
            const [x, z] = path.at(-1) ?? []
            check(Math.hypot(x - place.stand[0], z - place.stand[1]) < 0.71, 'Unreachable ' + place.name)
            for (let i = 1; i < path.length; i++) {
              const [a, b] = path[i - 1].map(Math.round),
                [c, d] = path[i]
              check(
                Math.hypot(a - c, b - d) <= Math.SQRT2 &&
                  paths.free(c, d) &&
                  paths.free(a, d) &&
                  paths.free(c, b),
                'Shortcut through obstacle ' + place.name,
              )
            }
          }
        }
        const geometry = machang ? checkClock(m, photo, paths) : checkPlaza(m, photo, trees, paths)
        result.push({ targets: targets.length, geometry })
      } finally {
        m.dispose()
        photo.dispose()
      }
    }
    return result
  })
