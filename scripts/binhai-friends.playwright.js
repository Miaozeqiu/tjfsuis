// Run on Vite. Reuse a single campus to catch swaps, practice sessions
// and transient physics state leaking into the next player's portrait.
;async (page) =>
  page.evaluate(async () => {
    const { companions, encounters, nemoView } = await import('/src/binhai3d/companions.ts')
    const { names } = await import('/src/binhai3d/plush.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const scene = new T.Scene()
    const actors = companions(scene, { free: () => true, obstacles: [] })
    const camera = new T.PerspectiveCamera(55, 1.4, .18, 400)
    const check = (ok, label) => {
      if (!ok) throw Error(label)
    }
    const portraits = encounters.filter(e => e.solo)
    const players = portraits.map(({ solo }) => scene.getObjectByName('student-' + solo))
    const homes = players.map(p => p.position.clone())
    check(new Set(players).size === 5 && players.every(Boolean), 'Missing partner or repeated portrait')
    const actions = ['punch', 'kick', 'headbutt', 'dropkick', 'heavy']
    const results = []
    for (const { solo: kind, view } of portraits) {
      const player = scene.getObjectByName('student-' + kind)
      const other = kind === 'panda' ? 'nemo' : 'panda'
      const mate = scene.getObjectByName('student-' + other)
      const local = key => player.worldToLocal(mate.getObjectByName(key).getWorldPosition(new T.Vector3()))
      let pos
      function start(scenario) {
        check(actors.select(kind, true) === names[kind], 'Wrong portrait for ' + kind)
        pos = actors.take()
        check(!actors.holding && !actors.grabbing && !actors.motion().attack, 'Stale action ' + kind)
        check(pos.every((v, i) => v === view.at[i] && v === nemoView.at[i]), 'Wrong spawn for ' + kind)
        actors.practice(pos, scenario)
      }
      function tick(frames, velocity = [0, 0], sample) {
        for (let i = 0; i < frames; ++i) {
          actors.walk(pos, velocity, 1 / 60)
          camera.position.set(pos[0] + 5, 2.1, pos[1] + 3)
          camera.lookAt(pos[0], 1.25, pos[1])
          camera.updateMatrixWorld()
          actors.animate(1 / 60, camera)
          sample?.()
        }
      }
      function leave() {
        actors.leave()
        players.forEach((root, i) => {
          check(root.position.distanceTo(homes[i]) < 1e-5, root.name + ' out of place after ' + kind)
        })
      }
      for (const move of actions) {
        start(move === 'heavy' ? 'attack-run' : 'attack')
        tick(24)
        if (move === 'heavy') tick(45, [0, -6.12])
        if (move === 'dropkick') {
          actors.trick('jump')
          tick(12)
        }
        const button = move === 'heavy' ? 'punch' : move === 'dropkick' ? 'kick' : move
        check(actors.attack(button), kind + ' did not start ' + move)
        let hit = false
        tick(43, [0, 0], () => {
          const current = actors.motion()
          if (current.attack === move && current.hit) hit = true
        })
        check(hit, kind + ' missed ' + move)
        leave()
      }
      start('feet')
      tick(30)
      actors.grab(true)
      tick(130)
      const lifted = local('head')
      check(actors.holding === names[other] && lifted.z < -.15 && lifted.y > 1.9, 'Foot lift failed ' + kind)
      actors.toss(1)
      tick(20)
      check(!actors.holding && !actors.grabbing, 'Failed to release ' + kind)
      leave()
      results.push({ kind, moves: actions.length, lifted: lifted.y })
    }
    return results
  })
