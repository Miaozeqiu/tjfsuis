// Run against Vite /game. Keep controller, contact, skeletal pose and
// the zero-dt camera pass together, with no GPU or frame timer involved.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { ArmInertia } = await import('/src/binhai3d/armInertia.ts')
    const bones = ['chest', 'head', 'ankle.L', 'ankle.R', 'wrist.L', 'wrist.R', 'tail.tip']
    // Durations are multiples of 1/15 s, shared by every render rate.
    const commands = [
      [12, 0, 2.66],
      [12, 0, 6.12],
      [8, -6.12, 0],
      [9, 6.12, 0],
      [7, 0, 0],
      [9, 0, -6.12],
      [6, 0, 0],
      [2, 2.66, 0],
      [2, 0, 0],
      [8, 2.66, 0],
      [10, 0, 0],
    ]
    function record(hz, kind) {
      const scene = new T.Scene()
      const party = companions(scene, { free: () => true })
      const actor = scene.getObjectByName('student-' + kind)
      const camera = new T.PerspectiveCamera(42, 1.67, 0.2, 160)
      const align = () => {
        const { x, y, z } = actor.position
        camera.position.set(x, y + 1.36, z + 4)
        camera.lookAt(x, y + 1.36, z)
        camera.updateMatrixWorld()
      }
      align()
      party.animate(0, camera)
      scene.updateMatrixWorld()
      if (!party.greet(new T.Vector2(0, 0), camera) || party.choice() !== ({ nemo: '尼莫', capy: '水豚', panda: '小熊猫', bunny: '垂耳兔', otter: '水獭' })[kind]) throw Error('pick')
      const location = party.take()
      const joints = bones.map((name) => actor.getObjectByName(name))
      const contact = actor.children[3].material.uniforms
      const samples = []
      const interval = hz / 15
      for (const [ticks, x, z] of commands) {
        for (let i = 1; i <= ticks * interval; i++) {
          party.walk(location, [x, z], 1 / hz)
          align()
          party.animate(1 / hz, camera)
          party.animate(0, camera)
          if (i % interval) continue
          const pose = Object.fromEntries(joints.map((o) => [o.name, o.getWorldPosition(new T.Vector3())]))
          for (const [index, ankle] of ['ankle.R', 'ankle.L'].entries()) {
            const pad = contact.pads.value[index].clone().applyMatrix4(actor.matrixWorld)
            if (pad.distanceTo(pose[ankle]) > 1e-5) throw Error('Detached contact patch ' + ankle)
          }
          samples.push(pose)
        }
      }
      return samples
    }
    const rates = ['capy', 'nemo', 'otter', 'bunny', 'panda'].flatMap((kind) => {
      const ref = record(120, kind)
      const split = ref.slice(13, 24).map((p) => p['ankle.L'].z - p['ankle.R'].z)
      // All students take short steps under the moving belly.
      const minLead = .2
      if (Math.min(...split) > -minLead || Math.max(...split) < minLead) throw Error('No alternating push-off ' + kind)
      if (Math.max(...split.map(Math.abs)) > .34) throw Error('Overextended sprint')
      return [15, 30, 60, 75, 90].map((hz) => {
        const track = record(hz, kind)
        if (track.length !== ref.length) throw Error('Missing samples')
        let maxError = 0
        track.forEach((pose, i) => {
          for (const name of bones) {
            const d = ref[i][name].distanceTo(pose[name])
            if (!Number.isFinite(d) || d > (120 % hz === 0 ? 0.001 : 0.04))
              throw Error([kind, hz, i, name, d].join(' '))
            maxError = Math.max(maxError, d)
          }
        })
        return { kind, hz, maxMillimetres: Math.round(maxError * 1000) }
      })
    })
    // Moving shoulders impart momentum. In constant motion, offset must
    // settle to zero. A pure pivot pulls left and right in opposite ways.
    const arms = [-1, 1].map((s) => new ArmInertia(s, 1))
    function advance(frames, speed, yaw = 0) {
      for (let frame = 0; frame < frames; frame++)
        for (const arm of arms) arm.move(speed, 0, yaw / 120, 1 / 120)
    }
    advance(10, 6)
    if (!arms.every((a) => a.z < -0.08)) throw Error('Missing lag')
    advance(120, 6)
    if (!arms.every((a) => Math.abs(a.z) < 0.001)) throw Error('Drifting at cruise')
    advance(10, 0)
    if (!arms.every((a) => a.z > 0.08)) throw Error('Missing follow-through')
    advance(120, 0)
    advance(8, 0, 8)
    if (arms[0].z * arms[1].z > -0.001) throw Error('Missing pivot response')
    return rates
  })
