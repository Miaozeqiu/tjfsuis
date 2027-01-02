// Run with the Vite game fixtures. Check the animated skin against the
// actual curb mesh and lobby wall, independently of the controller origin.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { Chase } = await import('/src/binhai3d/chase.ts')
    const { wallContact } = await import('/src/binhai3d/wallContact.ts')
    const check = (pass, why) => { if (!pass) throw Error(why) }
    const model = new Model(true, undefined, true)
    buildAxis(model)
    buildings(model)
    const nav = ground(model)
    garden(model, nav)
    const paths = new Paths(model, nav, true)
    const actors = companions(model.scene, paths)
    const kerbs = model.scene.getObjectByName('campus-kerbs')
    const point = new T.Vector3()
    const matrix = new T.Matrix4()
    let frames = 0, inspected = 0, maxRise = 0, worst = 0
    const round = n => +n.toFixed(5)
    function skin(root, kind, depth) {
      const mesh = root.getObjectByName('plush-' + kind)
      root.updateMatrixWorld(true)
      const count = mesh.geometry.attributes.position.count
      // Vary the sample phase so a single fibre cannot alias every frame.
      for (let i = frames % 13; i < count; i += 13) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
        const overlap = depth(point)
        check(Number.isFinite(overlap) && overlap < .005, [kind, frames, overlap, ...point.toArray()].join(' '))
        worst = Math.max(worst, overlap)
        inspected++
      }
      frames++
    }
    function start(kind, x, z, direction) {
      actors.leave()
      actors.select(kind)
      const pos = actors.take()
      pos[0] = x
      pos[1] = z
      actors.stride.reset(Math.atan2(...direction), kind)
      actors.follow(pos, 0)
      for (let i = 0; i < 15; i++) actors.walk(pos, [0, 0], 1 / 60)
      return pos
    }
    try {
      check(kerbs.count > 3000 && model.kerbs.length === kerbs.count, 'Curb layout and contacts diverged')
      kerbs.geometry.computeBoundingBox()
      const half = kerbs.geometry.boundingBox.max
      const top = kerbs.geometry.attributes.position
      let flat = 0
      for (let i = 0; i < top.count; i++) if (top.getY(i) === 0) flat = Math.max(flat, Math.abs(top.getZ(i)))
      // Across the stones at the south edge of the square, both ways.
      // Walk parallel as well, letting the hanging wrist skim the lip.
      const index = model.kerbs.findIndex(k => Math.abs(k.z - 87.829) < .01 && Math.abs(k.x - 27.48) < .1)
      check(index >= 0, 'Missing square curb')
      kerbs.getMatrixAt(index, matrix)
      const { x, y, z } = point.setFromMatrixPosition(matrix)
      const depth = p => {
        const offset = Math.abs(p.z - z)
        return offset > half.z ? 0 : y - Math.max(0, offset - flat) - p.y
      }
      for (const kind of ['nemo', 'capy', 'otter', 'bunny', 'panda']) {
        const root = model.scene.getObjectByName('student-' + kind)
        for (const direction of [-1, 0, 1]) {
          const speed = direction ? [0, direction * 4.2] : [3.8, 0]
          const pos = start(kind, x, z + (direction ? -direction * 1.67 : .72), speed)
          let last = root.position.y
          for (let i = 0; i < 60; i++) {
            actors.walk(pos, speed, 1 / 60)
            maxRise = Math.max(maxRise, Math.abs(root.position.y - last))
            last = root.position.y
            if (Math.abs(pos[1] - z) < 1.05 && i % 2 === 0) skin(root, kind, depth)
          }
          check(direction ? (pos[1] - z) * direction > .9 : pos[0] > x + 2, 'Curb became impassable ' + kind + ' ' + direction)
        }
        // The red wall panel projects into the room from the original
        // floor-plan wall. Its outer face is at -7.014 + 0.284 / 2.
        const sprint = [0, -6.12]
        const pos = start(kind, 2.2, -3.1, sprint)
        for (let i = 0; i < 114; i++) {
          if (i === 58) actors.trick('jump')
          actors.walk(pos, sprint, 1 / 60)
          if (i >= 30 && i % 2 === 0) skin(root, kind, p => -6.872 - p.z)
        }
        check(pos[1] > -6.2 && pos[1] < -5.8 && actors.stride.pushZ < -5, 'Lost wall pressure')
      }
      // The adjoining notice board is a real obstruction beyond the curb.
      // The actor must climb the stone and then stop before the board.
      const north = [0, -4.2]
      const sign = start('nemo', 23.16, z + 1.67, north)
      for (let i = 0; i < 90; i++) actors.walk(sign, north, 1 / 60)
      check(sign[1] > 87 && sign[1] < 87.3, 'Clipped the board or stopped before the curb')

      // Sprint over the joint between two stones on a diagonal street.
      const tilted = model.kerbs.find(k => Math.abs(k.x - 35.872) < .02 && Math.abs(k.z + 484.089) < .02)
      check(tilted && Math.abs(Math.sin(tilted.yaw * 2)) > .1, 'Missing diagonal curb')
      const a = Math.cos(tilted.yaw), b = Math.sin(tilted.yaw)
      const jointX = tilted.x + (half.x + .012) * a, jointZ = tilted.z - (half.x + .012) * b
      const velocity = [6.12 * b, 6.12 * a]
      const crossing = start('otter', jointX - 1.7 * b, jointZ - 1.7 * a, velocity)
      const otter = model.scene.getObjectByName('student-otter')
      for (let i = 0; i < 60; i++) {
        actors.walk(crossing, velocity, 1 / 60)
        const d = (crossing[0] - jointX) * b + (crossing[1] - jointZ) * a
        if (Math.abs(d) < 1) skin(otter, 'otter', p => {
          const offset = Math.abs((p.x - jointX) * b + (p.z - jointZ) * a)
          return offset > half.z ? 0 : tilted.h - Math.max(0, offset - flat) - p.y
        })
      }
      check((crossing[0] - jointX) * b + (crossing[1] - jointZ) * a > 1, 'Blocked at diagonal curb')
      check(maxRise < .125, 'Abrupt curb step ' + maxRise)
      check(!paths.walkable(-36.7, 30.34) && !paths.walkable(-54, 87), 'Walked through a pillar or a sign')
      const entrance = paths.nearest([0, 76])
      for (const place of places) {
        const at = place.companion?.stand ?? place.stand
        const line = paths.route(entrance, paths.nearest(at))
        check(line.length, 'Unreachable ' + place.name)
        if (place.name === '主楼大厅') check(line.some(([u, v]) => Math.abs(u) < 1 && v === 9), 'Door closed')
      }
      // Slide along a rotated wall and stop at an inside corner.
      const angle = .61, c = Math.cos(angle), s = Math.sin(angle)
      const diagonal = wallContact([{ x: 0, z: 0, yaw: angle, w: 10, d: .1, h: 3 }])
      const delta = [c - s, -c - s]
      diagonal.slide([s, c], delta, .83)
      check(Math.abs(c * delta[0] - s * delta[1] - 1) < 1e-6 &&
        Math.abs(s * delta[0] + c * delta[1] + .12) < 1e-6, 'Rotated wall stopped a slide')
      const corner = wallContact([{ x: 0, z: 0, w: 10, d: .1, h: 4 }, { x: 0, z: 0, w: .1, d: 10, h: 4 }])
      const step = [-1, -1]
      corner.slide([1, 1], step, .83)
      check(step.every(value => Math.abs(value + .12) < 1e-6), 'Slid through second wall')
      const long = [0, -40]
      corner.slide([3, 3], long, .83)
      check(Math.abs(long[1] + 2.12) < 1e-6, 'Swept past a thin wall outside the midpoint bucket')
      // Settle on the far side even if the player releases the keys on the
      // kerb. Changing the landmark must not ease in from the old ground.
      const view = new Chase(), camera = new T.PerspectiveCamera()
      const boom = { cameraSpace: () => 1 }
      const track = (height, still = false) => {
        view.advance(actors.stride, 1 / 60, still)
        view.set(camera, boom, [x, z], height, 0, 0, 8, still)
        return camera.position.y
      }
      view.begin(camera, true, actors.belly)
      check(track(.86) === .86 && track(1.198) < .93, 'Abrupt curb camera')
      for (let i = 0; i < 45; i++) track(1.198)
      check(Math.abs(track(1.198) - 1.198) < .001, 'Camera stayed below the curb')
      check(track(.86, true) === .86, 'Reduced motion ignored')
      view.begin(camera, true, actors.belly)
      check(track(1.198) === 1.198, 'Camera carried curb height across a teleport')
      return { frames, inspected, worst: round(worst), maxRise: round(maxRise), destinations: places.length }
    } finally {
      actors.leave()
      model.dispose()
    }
  })
