// Run on /game through Vite. A unilateral impulse distinguishes the wrist
// simulation from a time-indexed swing, even when the actor is stationary.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { RagBody } = await import('/src/binhai3d/ragdoll.ts')
    const { companions } = await import('/src/binhai3d/companions.ts')
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    const body = new RagBody(0.333, 0.8, 0.588, 1.12)
    const support = {
      hip: new T.Vector3(0, 0.466, 0),
      up: new T.Vector3(0, 1, 0),
      right: new T.Vector3(1, 0, 0),
      forward: new T.Vector3(0, 0, 1),
      look: new T.Vector3(0, 0, 1),
      liftSpeed: 0,
      spin: 0,
      balance: 1,
      run: 0,
      compression: 0,
    }
    function solve(n) {
      for (let i = 0; i < n; i++) body.step(1 / 240, 0, 0, 0, support)
    }
    solve(240)
    check(
      body.arms.every((a) => a.shoulder.p.y - a.pad.p.y > 0.55),
      'Hanging arms',
    )
    check(body.skull.p.y - body.nose.p.y > 0.04, 'Neck bears no load')
    const [left, right] = body.arms
    const separation = () => left.pad.p.z - right.pad.p.z
    left.wrist.v.z += 4
    solve(40)
    check(separation() > 0.15, 'No independent response to impulse')
    solve(160)
    check(separation() < -0.02, 'Missing follow through')
    solve(360)
    check(Math.abs(separation()) < 0.02, 'Undamped wrist')

    // Exercise the actual player, including heading, world-space travel,
    // a second camera render and reselecting the same character mid-fall.
    const scene = new T.Scene()
    let wall = Infinity
    const party = companions(scene, { free: (x, z) => z <= wall })
    const actor = scene.getObjectByName('student-capy')
    const camera = new T.PerspectiveCamera(42, 1.67, 0.2, 160)
    const { x, y, z } = actor.position
    camera.position.set(x, y + 1.36, z + 4)
    camera.lookAt(x, y + 1.36, z)
    camera.updateMatrixWorld()
    const shoulder = actor.getObjectByName('shoulder.R')
    const width = shoulder.position.x
    const joint = (name) => actor.getObjectByName(name).getWorldPosition(new T.Vector3())
    const height = () => (joint('head').y - actor.position.y) / actor.scale.y
    // Keep ambient breathing and looking around disabled across retakes.
    // All motion here comes from the same live input and starting pose.
    function record(action, hz, blocked = false) {
      wall = Infinity
      party.animate(0, camera, true)
      scene.updateMatrixWorld()
      check(party.greet(new T.Vector2(0, 0), camera) && party.choice() === '水豚', 'Cannot retake actor')
      const pos = party.take()
      const tick = (n, speed = 0) => {
        for (let i = 0; i < n; i++) {
          party.walk(pos, [0, speed], 1 / hz)
          party.animate(1 / hz, camera, true)
          check(pos[1] <= wall && Number.isFinite(pos[0] + pos[1]), 'Out of bounds')
        }
      }
      const run = action === 'rest' ? 0 : 6.12
      tick(hz, run)
      if (action === 'jump' || action === 'roll') {
        check(party.trick(action), 'Cannot trigger ' + action)
        tick(hz / 3, run)
        check(party.motion().air, 'Expected airborne actor')
      }
      const start = pos[1]
      if (blocked) wall = start + 0.23
      const launchHeight = height()
      check(party.trick('drop'), 'Cannot release ' + action)
      check(!party.trick('jump') && !party.trick('roll'), 'Actions overlap')
      const poses = []
      for (let i = 1; i <= 36; i++) {
        tick(hz / 15)
        const head = joint('head')
        const ankle = joint('ankle.L')
        const sole = actor.children[3].material.uniforms.pads.value[1].clone().applyMatrix4(actor.matrixWorld)
        check(ankle.distanceTo(sole) < 1e-5, 'Ankle detached from contact patch')
        poses.push(head, joint('wrist.R'), ankle)
        party.animate(0, camera, true)
        check(head.distanceTo(joint('head')) < 1e-6, 'Second render advanced pose')
        if (i === 12)
          check(party.motion().down && height() < 0.65, 'No floor contact ' + action + ' ' + height())
      }
      check(!party.motion().down && height() > 1.32, 'Failed to stand up')
      const travel = pos[1] - start
      check(party.trick('drop'), 'Cannot release again')
      tick((hz * 2) / 3)
      party.leave()
      check(Math.abs(width - shoulder.position.x) < 1e-6, 'Shoulder drift after leaving')
      return { launchHeight, travel, poses }
    }
    const rest = record('rest', 60)
    const run = record('run', 60)
    const jump = record('jump', 60)
    const roll = record('roll', 60)
    check(run.travel > rest.travel + 0.6, 'Lost momentum')
    check(jump.launchHeight > run.launchHeight + 0.4, 'Jump cancelled early')
    const slow = record('jump', 15)
    const fast = record('jump', 90)
    for (const sample of [slow, fast])
      check(
        sample.poses.every((p, i) => p.distanceTo(jump.poses[i]) < 0.001),
        'Frame-rate-dependent fall',
      )
    const stop = record('run', 60, true)
    check(stop.travel > 0 && stop.travel <= 0.23 + 1e-6, 'Wall crossing')
    return {
      travel: [rest, run, jump, roll, stop].map((r) => +r.travel.toFixed(3)),
      frames: jump.poses.length / 3,
    }
  })
