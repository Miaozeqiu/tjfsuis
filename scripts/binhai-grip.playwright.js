// Playwright CLI run-code on the Vite game page. A short clear lane lets
// the tests move the wall without changing the campus or its nav raster.
;async (page) =>
  page.evaluate(async () => {
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(55, 1.4, .18, 400)
    const wall = { x: 11, z: 70, w: 12, d: .24, h: 4 }
    let divider = 0
    const actors = companions(scene, {
      obstacles: [wall],
      free: (x, z) => !divider || Math.abs(z - divider) > .075,
    })
    const assert = (value, message) => {
      if (!value) throw Error(message + ' at ' + pos + ' holding ' + actors.holding)
    }
    const ball = scene.getObjectByName('carry-ball')
    const box = scene.getObjectByName('carry-box')
    const panda = scene.getObjectByName('student-panda')
    const origin = ball.position.clone()
    const boxStart = box.position.clone()
    const idle = [0, 0], walk = [0, -4.2]
    let pos, root
    const step = (frames, v = idle, fps = 60, still = false) => {
      for (let i = 0; i < frames; ++i) {
        actors.walk(pos, v, 1 / fps)
        camera.position.set(pos[0], 1.8, pos[1] + 5)
        camera.lookAt(pos[0], .7, pos[1])
        camera.updateMatrixWorld()
        actors.animate(still ? 0 : 1 / fps, camera, still)
      }
    }
    function place(x, z, angle = Math.PI, kind = 'nemo') {
      actors.leave()
      actors.select(kind)
      pos = actors.take()
      root = scene.getObjectByName('student-' + kind)
      pos[0] = x
      pos[1] = z
      actors.stride.reset(angle, kind)
      actors.follow(pos, 0)
      step(25)
    }
    function lift(object) {
      const { x, y, z } = object.position
      return y - surfaceHeight(x, z)
    }

    place(10, 74)
    step(100, walk)
    const stop = pos[1], start = actors.motion().phase
    assert(stop > 70.94 && stop < 70.99 && !actors.stride.z, 'wall clearance')
    const ankle = root.getObjectByName('ankle.L'), point = new T.Vector3()
    const heights = []
    for (let i = 0; i < 44; ++i) {
      step(1, walk)
      heights.push(ankle.getWorldPosition(point).y)
    }
    const bob = Math.max(...heights) - Math.min(...heights)
    assert(pos[1] === stop && actors.motion().pace > .8 && start !== actors.motion().phase && bob > .02, 'feet stopped at wall')
    step(33, [3, -3])
    assert(pos[0] > 11 && pos[1] >= 70.95 && pos[1] <= stop && actors.stride.pushZ < -2.9, 'no slide')
    const edge = pos[1]
    step(40)
    assert(!actors.stride.pushZ && actors.motion().pace < .01 && pos[1] === edge, 'pressure after key up')

    // A carried load contacts the wall before the student's own feet do.
    place(10, 75)
    ball.position.set(10, surfaceHeight(10, 74), 74)
    actors.grab(true)
    step(45)
    step(125, walk)
    assert(actors.holding === '篮球' && ball.position.z > 70.45 && pos[1] > 71.2, 'crushed ball into wall')
    step(45, [3, -3])
    assert(actors.holding && pos[0] > 11, 'stuck carrying along wall')
    actors.toss()
    step(35)
    assert(ball.position.z > 70.45, 'threw through wall')
    actors.leave()
    ball.position.copy(origin)

    place(origin.x, origin.z + 1.02, 0)
    actors.grab(true)
    step(32)
    assert(!actors.holding, 'caught a target behind the back')
    divider = origin.z + .5
    place(origin.x, origin.z + 1.02)
    actors.grab(true)
    step(42)
    assert(!actors.holding && !lift(ball), 'caught through barrier')
    divider = 0
    step(35)
    assert(actors.holding === '篮球' && lift(ball) > .31, 'failed to lift')
    actors.grab(false)
    step(110)
    assert(!actors.grabbing && !actors.holding && !lift(ball), 'failed to put down')

    // Start each display on the same clock. Reusing an actor here would
    // begin each trial on another breathing and idle head-motion phase.
    function carryAt(hz) {
      const stage = new T.Scene()
      const group = companions(stage, { free: () => true })
      const load = stage.getObjectByName('carry-ball')
      group.select('nemo')
      const xy = group.take()
      function run(seconds, input = idle) {
        for (let i = 0; i < hz * seconds; ++i) {
          group.walk(xy, input, 1 / hz)
          group.animate(1 / hz, camera)
        }
      }
      run(.5)
      group.grab(true)
      run(1.5, walk)
      assert(group.holding === '篮球', 'missed while moving at ' + hz)
      run(.5, [0, 4.2])
      assert(group.holding && load.position.z > xy[1], 'lost in pivot at ' + hz)
      group.trick('jump')
      run(.5)
      assert(lift(load) > 1 && group.holding, 'jump dropped load at ' + hz)
      const sample = [...xy, ...load.position.toArray()]
      run(1)
      const level = lift(load)
      group.charge()
      run(.5)
      assert(lift(load) > level + .055, 'no wind-up at ' + hz)
      group.toss()
      const releaseZ = load.position.z
      run(.5)
      assert(!group.grabbing && !group.holding && load.position.z > releaseZ + 4, 'no throw impulse at ' + hz)
      group.leave()
      return [...sample, ...load.position.toArray()]
    }
    const samples = [30, 60, 120].map(carryAt)
    const drift = Math.max(...samples.flatMap(a => a.map((v, i) => Math.abs(v - samples[0][i]))))
    assert(drift < 1e-6, 'frame-dependent carry ' + drift)

    place(box.position.x, box.position.z + 1.06)
    actors.grab(true)
    step(50, idle, 60, true)
    assert(actors.holding === '纸箱' && lift(box) > .3, 'box under reduced motion')
    actors.trick('roll')
    assert(!actors.grabbing && !actors.holding, 'roll grip')
    step(80)
    assert(!lift(box), 'box did not settle')
    // Rolling through the carton pushes it directly into the next
    // approach lane. Clear the lane before testing a classmate alone.
    box.position.copy(boxStart)

    place(panda.position.x, panda.position.z + 3)
    actors.grab(true)
    step(80, walk)
    const speed = Math.abs(actors.stride.z)
    assert(actors.holding === '小熊猫' && speed > 2 && speed < 3 && lift(panda) > .01, 'no drag resistance')
    step(25, walk)
    actors.grab(false)
    step(95)
    const landing = panda.position.clone()
    step(30)
    assert(!lift(panda) && landing.z < 67 && landing.distanceTo(panda.position) < .04, 'tether after drop')

    place(10, 75)
    panda.position.set(10, surfaceHeight(10, 74), 74)
    actors.grab(true)
    // Step just the fixed physics ticks until contact so the autonomous
    // walker does not try to return to its previous social spot.
    actors.walk(pos, idle, .45)
    step(118, walk)
    assert(actors.holding === '小熊猫' && panda.position.z >= 70.79 && pos[1] > 71.7, 'lost friend at wall')
    step(50, [3, -3])
    step(48, [0, 4.2])
    assert(actors.holding && pos[0] > 11 && panda.position.z > pos[1], 'lost friend leaving wall')

    for (const kind of ['capy', 'panda', 'otter', 'bunny', 'nemo']) {
      place(.26, 74.68, Math.PI, kind)
      ball.position.copy(origin)
      actors.grab(true)
      step(65)
      assert(actors.holding === '篮球', kind + ' reach')
      actors.trick('drop')
      assert(!actors.grabbing && !actors.holding, kind + ' kept grip while down')
    }
    actors.leave()
    return { stop, bob, drift, dragSpeed: speed, landing: landing.toArray() }
  })
