// Playwright CLI run-code on the campus Vite server. Observe the skinned
// actor through public controls, without reading the solver's grab labels.
;async (page) =>
  page.evaluate(async () => {
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const camera = new T.PerspectiveCamera(55, 1.4, .18, 400)
    const idle = [0, 0]
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    const at = (root, key) => root.getObjectByName(key).getWorldPosition(new T.Vector3())
    const floor = (root) => surfaceHeight(root.position.x, root.position.z)
    function start(hz, obstacles = []) {
      const scene = new T.Scene()
      const actors = companions(scene, { free: () => true, obstacles })
      actors.select('nemo')
      const pos = actors.take()
      const player = scene.getObjectByName('student-nemo')
      const panda = scene.getObjectByName('student-panda')
      function step(seconds, input = idle, sample) {
        for (let i = 0; i < Math.round(seconds * hz); ++i) {
          actors.walk(pos, input, 1 / hz)
          camera.position.set(pos[0] + 5, 2.1, pos[1] + 3)
          camera.lookAt(pos[0], 1.25, pos[1])
          camera.updateMatrixWorld()
          actors.animate(1 / hz, camera)
          sample?.()
        }
      }
      function measure() {
        const feet = at(panda, 'ankle.L').lerp(at(panda, 'ankle.R'), .5)
        const head = at(panda, 'head'), hip = at(panda, 'pelvis')
        const y = floor(panda)
        return [head.y - y, hip.y - y, feet.y - y, player.worldToLocal(head).z]
      }
      return { actors, pos, scene, player, panda, step, measure }
    }

    function lift(end, hz) {
      const { actors, pos, player, panda, step, measure } = start(hz)
      const label = end + ' at ' + hz + 'Hz'
      actors.practice(pos, end)
      step(.5)
      const rest = measure()
      check(!actors.holding && rest[0] < .72, 'bad starting pose ' + label)
      actors.grab(true)
      step(.4)
      const first = measure()
      const lead = (first[0] - rest[0]) - (first[2] - rest[2])
      check(actors.holding === '小熊猫', 'missed ' + label)
      check((end === 'head' ? lead : -lead) > .32, 'wrong end lifted first ' + label)
      let arc = 0
      step(1.8, idle, () => {
        check(actors.holding === '小熊猫', 'lost the load during lift ' + label)
        if (end === 'feet') arc = Math.max(arc, Math.abs(player.worldToLocal(at(panda, 'head')).x))
      })
      const held = measure()
      check(actors.holding && held[0] > 1.36, 'lost grip ' + label)
      let swing = 0
      if (end === 'head') {
        check(held[2] < .8 && held[3] > .23, 'legs did not hang in front ' + label)
        function observeTurn() {
          const head = at(panda, 'head')
          const gap = Math.min(...['wrist.L', 'wrist.R'].map(k => at(player, k).distanceTo(head)))
          check(actors.holding && gap < .85, 'both wrists missed the turning head ' + label)
          const axis = head.sub(at(panda, 'pelvis')).normalize()
          swing = Math.max(swing, Math.hypot(axis.x, axis.z))
        }
        step(.4, [4.2, 0], observeTurn)
        step(.6, [-4.2, 0], observeTurn)
        check(swing > .73, 'torso locked upright ' + label)
      } else {
        const face = panda.getObjectByName('chest').getWorldDirection(new T.Vector3())
        check(arc > .55 && face.y < -.55, 'flipped straight up or landed on back ' + label)
        check(held[2] > 1.4 && held[0] > 2.1 && held[3] < -.2, 'weight never rolled over the shoulder ' + label)
      }
      actors.grab(false)
      step(.1)
      const free = measure()
      check(!actors.holding && !actors.grabbing, 'stuck grip ' + label)
      if (end === 'feet') check(free[1] > 1.6, 'no support on release ' + label)
      step(1.5)
      const down = measure()
      check(down[0] < .85 && down[1] < .72, 'never landed ' + label)
      step(2.75)
      const up = measure()
      check(up[0] > 1.19 && up[2] < .26, 'never recovered ' + label)
      actors.leave()
      return { samples: [...first, ...held, ...free, ...down], lead, swing, arc }
    }

    const results = {}
    for (const end of ['head', 'feet']) {
      const runs = [30, 60, 120].map(hz => lift(end, hz))
      const spread = Math.max(...runs.flatMap(r => r.samples.map((p, i) => Math.abs(p - runs[0].samples[i]))))
      check(spread < .025, 'display rate changed the lift ' + end + ' by ' + spread)
      results[end] = { lead: runs[1].lead, swing: runs[1].swing, arc: runs[1].arc, spread }
    }

    // A passenger can swing behind the neck on a reversal. A deliberate
    // throw must clear the thrower's shoulders, even from that position.
    const pivot = start(60)
    pivot.actors.practice(pivot.pos, 'feet')
    pivot.step(40 / 60)
    pivot.actors.grab(true)
    pivot.step(1.4)
    pivot.step(32 / 60, [4.2, 0])
    pivot.step(28 / 60, [-4.2, 0])
    pivot.actors.charge()
    pivot.step(28 / 60)
    check(pivot.actors.holding === '小熊猫', 'lost passenger while winding up')
    const facing = pivot.actors.stride.facing
    const forward = new T.Vector3(Math.sin(facing), 0, Math.cos(facing))
    const center = () => at(pivot.panda, 'pelvis').lerp(at(pivot.panda, 'head'), .5)
    const before = center()
    pivot.actors.toss(1)
    pivot.step(.8)
    const distance = center().sub(before).dot(forward)
    check(!pivot.actors.holding && distance > 1, 'throw blocked after reversal ' + distance)
    results.throwAfterTurn = distance
    pivot.actors.leave()

    // Also start from an ordinary standing pedestrian. Release, approach
    // the new foot position on the ground, then catch and lift again.
    const { actors, pos, player, panda, step, measure } = start(60)
    pos[0] = panda.position.x
    pos[1] = panda.position.z + 3
    actors.stride.reset(Math.PI, 'nemo')
    actors.follow(pos, 0)
    step(25 / 60)
    actors.grab(true)
    step(80 / 60, [0, -4.2])
    step(50 / 60)
    check(actors.holding, 'missed a standing classmate')
    actors.grab(false)
    step(1.3)
    const axis = at(panda, 'head').sub(at(panda, 'pelvis')).setY(0).normalize()
    const startAt = at(panda, 'ankle.L').lerp(at(panda, 'ankle.R'), .5).addScaledVector(axis, -.81)
    pos[0] = startAt.x
    pos[1] = startAt.z
    actors.stride.reset(Math.atan2(axis.x, axis.z), 'nemo')
    actors.follow(pos, 0)
    step(.2)
    actors.grab(true)
    step(.4)
    const [head, , feet] = measure()
    check(actors.holding && feet > head + .18, 'second catch ignored the fallen pose')
    step(1)
    check(at(panda, 'pelvis').y > at(player, 'head').y, 'failed to raise after a second catch')
    actors.toss()
    step(.4)
    check(!actors.grabbing && !actors.holding, 'throw left hands attached')
    actors.leave()

    // Both paws can close in the same tick without attracting two
    // different props to a common midpoint.
    const pair = start(60)
    const ball = pair.scene.getObjectByName('carry-ball'), box = pair.scene.getObjectByName('carry-box')
    pair.pos[0] = 12
    pair.pos[1] = 78
    pair.actors.stride.reset(Math.PI, 'nemo')
    pair.actors.follow(pair.pos, 0)
    for (const [object, x] of [[ball, 12.47], [box, 11.53]]) {
      object.position.set(x, surfaceHeight(x, 77.06), 77.06)
    }
    pair.step(1 / 3)
    pair.actors.grab(true)
    pair.step(.75)
    pair.step(.7, [4.2, 0], () => {
      check(pair.actors.holding === '篮球和纸箱', 'lost a prop during pivot')
      check(ball.position.distanceTo(box.position) > .68, 'props overlapped')
      check([ball, box].every(p => p.position.y - floor(p) > .25), 'prop dragged on ground')
    })
    pair.actors.grab(false)
    pair.step(1.7)
    check(!pair.actors.holding && [ball, box].every(p => p.position.y === floor(p)), 'incomplete drop')
    pair.actors.leave()
    // A real trellis column can take the load without following either
    // hand. An ordinary wall must still let the player run alongside it.
    const post = { x: 12, z: 73, w: .36, d: .36, h: 3.35 }
    const fixed = start(60, [post, { x: 20, z: 73, w: 8, d: .16, h: 4 }])
    function face(x, z) {
      fixed.pos[0] = x
      fixed.pos[1] = z
      fixed.actors.stride.reset(Math.PI, 'nemo')
      fixed.actors.follow(fixed.pos, 0)
      fixed.step(.5)
    }
    face(12, 75.5)
    fixed.actors.grab(true)
    fixed.step(1.3, [0, -4.2])
    check(fixed.actors.anchored && !fixed.actors.holding, 'no fixed support')
    fixed.actors.toss()
    fixed.step(.6, [3, 0])
    check(fixed.actors.anchored && fixed.pos[0] < 12.68 && post.x === 12 && post.z === 73, 'post moved')
    fixed.actors.grab(false)
    fixed.step(.9, [0, 4.2])
    check(!fixed.actors.anchored && fixed.pos[1] > 75.5, 'still tethered to the post')
    const hidden = fixed.scene.getObjectByName('carry-ball')
    hidden.position.set(20, surfaceHeight(20, 72.64), 72.64)
    face(20, 73.92)
    fixed.actors.grab(true)
    fixed.step(.75)
    check(!fixed.actors.anchored && !fixed.actors.holding, 'latched to wall or caught through it')
    fixed.step(.7, [3, -3])
    check(fixed.pos[0] > 21 && fixed.pos[1] > 73.88, 'wall interrupted tangential motion')
    fixed.actors.leave()
    return results
  })
