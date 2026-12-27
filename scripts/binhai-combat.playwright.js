// Playwright CLI run-code on the campus Vite server. Observe contacts
// through the skinned actors and prop trajectories at several frame rates.
;async (page) =>
  page.evaluate(async () => {
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const idle = [0, 0], run = [0, -6.12]
    const check = (value, message) => {
      if (!value) throw Error(message)
    }
    const at = (root, bone) => root.getObjectByName(bone).getWorldPosition(new T.Vector3())
    function setup(hz, obstacles = []) {
      const scene = new T.Scene()
      const camera = new T.PerspectiveCamera(55, 1.4, .18, 400)
      const actors = companions(scene, { free: () => true, obstacles })
      const player = scene.getObjectByName('student-nemo')
      const panda = scene.getObjectByName('student-panda')
      const local = (key) => player.worldToLocal(at(player, key))
      const height = () => at(panda, 'head').y - surfaceHeight(panda.position.x, panda.position.z)
      let pos
      function step(seconds, v = idle, sample) {
        for (let i = 0; i < Math.round(seconds * hz); ++i) {
          actors.walk(pos, v, 1 / hz)
          camera.position.set(pos[0] + 5, 2.1, pos[1] + 3)
          camera.lookAt(pos[0], 1.25, pos[1])
          camera.updateMatrixWorld()
          actors.animate(1 / hz, camera)
          sample?.()
        }
      }
      function start(distance = 1.16, offset = 0, yaw = Math.PI) {
        actors.leave()
        actors.select('nemo')
        pos = actors.take()
        actors.practice(pos, 'attack')
        pos[0] += offset
        pos[1] = panda.position.z + distance
        actors.stride.reset(yaw, 'nemo')
        actors.follow(pos, 0)
        step(.5)
        return pos
      }
      return { scene, actors, player, panda, local, height, start, step }
    }

    function round(hz) {
      const { actors, player, panda, local, height, start, step } = setup(hz)
      const results = []
      start()
      check(actors.attack('punch') && !actors.attack('punch'), 'repeat cancelled the opening punch')
      let right = 0, left = 0, low = 3, hits = 0, struck = false
      function sample() {
        const hit = actors.motion().hit
        if (hit && !struck) ++hits
        struck = hit
        right = Math.max(right, local('wrist.R').z)
        left = Math.max(left, local('wrist.L').z)
        low = Math.min(low, height())
      }
      step(.3, idle, sample)
      check(hits === 1 && right > .6 && left < .54 && low > 1.18, 'first fist or balance ' + hz)
      check(actors.attack('punch') && !actors.attack('kick'), 'missing buffer or interrupted punch')
      step(.8, idle, sample)
      check(hits === 2 && left > .61 && low < .8 && !actors.motion().attack, 'second fist or fall ' + hz)
      results.push(panda.position.z, height())
      step(4)
      check(height() > 1.22, 'did not get up ' + hz)

      // Two separate taps can arrive during the first wind-up. Queue at
      // most one follow-up without advancing the stroke or skipping contact.
      start()
      hits = 0
      struck = false
      actors.attack('punch')
      step(2 / 30, idle, sample)
      check(actors.attack('punch') && !actors.attack('punch'), 'quick double tap ' + hz)
      step(.9, idle, sample)
      check(hits === 2 && !actors.motion().attack, 'extra or missing buffered strike ' + hz)

      start()
      actors.attack('kick')
      let reach = 0, support = 0
      step(.43, idle, () => {
        const toe = local('ankle.L')
        reach = Math.max(reach, toe.z)
        if (toe.z > .47) support = Math.max(support, local('ankle.R').y)
      })
      check(reach > .54 && reach < .78 && support < .18 && panda.position.z < 77.7, 'kick support ' + hz)
      results.push(panda.position.z, height())

      start(1.66)
      actors.trick('jump')
      step(.2)
      actors.attack('kick')
      check(actors.motion().attack === 'dropkick', 'airborne kick')
      let feet = 0, heightAtImpact = 0
      step(.6, idle, () => {
        feet = Math.max(feet, Math.min(local('ankle.L').z, local('ankle.R').z))
        if (!heightAtImpact && actors.motion().hit) heightAtImpact = local('ankle.L').y
      })
      check(feet > .42 && heightAtImpact > 1 && !actors.motion().air, 'dropkick missed ' + hz)
      check(panda.position.z < 76.55 && !actors.motion().attack, 'no airborne impulse or landing')
      results.push(panda.position.z, height())

      start(5.3)
      step(.8, run)
      actors.attack('punch')
      check(actors.motion().attack === 'heavy', 'did not use a running punch')
      step(1)
      check(panda.position.z < 76.3 && height() < .88, 'no heavy impact ' + hz)
      results.push(panda.position.z, height())

      start()
      actors.attack('headbutt')
      step(.2)
      check(!actors.motion().hit && local('head').z < .05, 'hit during head wind-up')
      step(.7)
      check(panda.position.z < 77.2 && height() < .89, 'no headbutt')
      results.push(panda.position.z, height())

      start()
      actors.grab(true)
      step(.5)
      check(actors.holding && !actors.attack('punch') && actors.attack('headbutt'), 'grip priority')
      step(.3)
      check(actors.motion().hit && actors.grabbing, 'headbutt in a hold')
      actors.grab(false)
      step(.6)
      check(!actors.holding && player.position.distanceTo(panda.position) < 3, 'unexpected throw')
      actors.leave()
      return results
    }
    const runs = [30, 60, 120].map(round)
    const spread = Math.max(...runs.flatMap(r => r.map((p, i) => Math.abs(p - runs[0][i]))))
    check(spread < .03, 'frame rate changed the outcome ' + spread)

    const { actors, scene, panda, height, start, step } = setup(60)
    for (const [distance, offset, yaw] of [[2.7, 0, Math.PI], [1.16, 1.1, Math.PI], [1.16, 0, 0]]) {
      start(distance, offset, yaw)
      const origin = panda.position.clone()
      actors.attack('punch')
      step(.5, idle, () => check(!actors.motion().hit, 'hit outside the fist path'))
      check(origin.distanceTo(panda.position) < .005, 'whiff moved a bystander')
    }
    for (const kind of ['ball', 'box']) {
      const pos = start(5)
      const prop = scene.getObjectByName('carry-' + kind)
      const z = pos[1] - .98, x = pos[0] - .18
      prop.position.set(x, surfaceHeight(x, z), z)
      actors.attack('kick')
      step(.45)
      check(prop.position.z < z - .6, 'no impulse on ' + kind)
      step(1.6)
    }

    start()
    actors.attack('punch')
    step(.25)
    actors.grab(true)
    step(.75, [0, -1.42])
    check(actors.holding === '小熊猫', 'lost a held grab during punch recovery')
    start()
    actors.attack('punch')
    step(.15)
    actors.grab(true)
    step(.05)
    actors.grab(false)
    step(.6, [0, -1.42])
    check(!actors.grabbing && !actors.holding, 'grab fired after releasing during recovery')

    // A loose ball should reach the student before the reaction begins.
    const ball = scene.getObjectByName('carry-ball')
    const spot = start()
    actors.practice(spot, 'attack-ball')
    step(.45)
    actors.attack('kick')
    step(.33)
    check(ball.position.z < 80.6 && Math.abs(panda.position.z - 78) < .001, 'premature ball impact')
    let nearest = Infinity
    step(.68, idle, () => { nearest = Math.min(nearest, ball.position.z) })
    check(nearest > 78.4 && ball.position.z > nearest + .8 && height() < .9, 'ball passed through student')
    const box = scene.getObjectByName('carry-box')
    const throwAt = start(3.5)
    box.position.set(throwAt[0], surfaceHeight(12, 80.5), 80.5)
    actors.grab(true)
    step(.6)
    check(actors.holding === '纸箱', 'missed box')
    actors.toss()
    step(.87)
    check(box.position.z > 78 && panda.position.z < 77.5 && height() < .9, 'thrown box missed')

    const floor = start()
    actors.practice(floor, 'feet')
    step(.4)
    actors.attack('kick')
    step(.26)
    check(actors.motion().hit, 'missed a prone student')
    start()
    actors.trick('jump')
    actors.attack('kick')
    step(.3)
    check(actors.motion().attack === 'dropkick' && actors.motion().air, 'kick during take-off')
    actors.trick('drop')
    check(!actors.motion().attack, 'attack survived loss of balance')
    start()
    actors.trick('drop')
    check(!actors.attack('punch'), 'punched from a fall')
    start()
    actors.trick('roll')
    check(!actors.attack('kick'), 'kicked from a roll')
    start(5.3)
    step(.65, run)
    actors.attack('headbutt')
    check(actors.motion().action === 'roll', 'running headbutt must roll')
    actors.leave()

    const barrier = setup(60, [{ x: 12, z: 78.58, w: 5, d: .12, h: 3 }])
    for (const key of ['kick', 'headbutt', 'punch']) {
      const pos = barrier.start()
      barrier.actors.attack(key)
      barrier.step(.8, idle, () => {
        check(!barrier.actors.motion().hit, 'hit through a wall ' + key)
        check(at(barrier.player, 'ankle.L').z > 78.74, 'toe passed through wall')
      })
      check(Math.abs(pos[1] - 79.16) < .001, 'lunged through the wall')
    }
    barrier.actors.leave()
    return { spread, knockback: runs[1].filter((_, i) => !(i % 2)).map(z => 78 - z) }
  })
