// Reproduce short F/R edges and spinning hinges on the actual GLB, with
// controlled variation inputs so the same sequence runs at every rate.
async page =>
  page.evaluate(async () => {
    const { Strafe, belt } = await import('/src/real3d/strafe.ts')
    const { loadProjectRig, projectURL } = await import('/src/real3d/kit/projectRig.ts')
    const { projectAudio } = await import('/src/real3d/kit/projectAudio.ts')
    if (!projectURL) return { available: false }
    const rig = await loadProjectRig(projectURL)
    const camera = { updateProjectionMatrix() {} }
    const draw = w => {
      rig.draw(w, camera, 1.6)
      rig.scene.updateMatrixWorld(true)
    }
    const check = (condition, msg) => {
      if (!condition) throw Error(msg)
    }
    const make = (slot, random) => {
      const w = new Strafe(random)
      w.item = belt[slot]
      const { timing, variants, profile } = rig.forItem(w.item)
      w.tracks.set(w.item, timing)
      w.variants.set(w.item, variants)
      if (profile) w.magazines.set(w.item, { ...profile, rounds: profile.capacity })
      w.advance(0.01)
      return w
    }
    let cues = 0
    const bank = projectAudio(() => {
      cues++
      return Object.assign(new EventTarget(), { stop() {} })
    })
    bank.bind(rig.clipName)
    try {
      await bank.prepare()
      const weights = [
        [5, 1],
        [2, 1],
        [2, 1, 1],
      ]
      for (const [slot, item] of belt.entries()) {
        const { timing, clips } = rig.forItem(item)
        const config = timing.inspection
        check(String(config.weights) === String(weights[slot]), 'Weights ' + item)
        const samples = []
        for (let i = 0; i < 12; i++) {
          let draws = 0
          const w = make(slot, () => {
            draws++
            return i / 12
          })
          w.play('inspect', clips.inspect.length - 1)
          check(draws === 0 && w.variant === clips.inspect.length - 1, 'Preview consumed a roll')
          w.play()
          w.holdInspect(true)
          samples[w.variant] = (samples[w.variant] || 0) + 1
          const clip = rig.clipName(w)
          check(w.seconds === 0 && w.fade === (slot === 2 ? 0.2 : 0.4), 'Initial inspect ' + clip)
          w.advance(0.48)
          w.holdInspect(false)
          w.action('reload')
          check(w.fade === 0.3 && w.playing !== 'inspect', 'No R release ' + clip)
          w.advance(0.028)
          w.holdInspect(true)
          const intro = timing.markers.inspect[w.variant].loop[0]
          const start = slot === 2 ? 0.071 * intro : 0
          check(w.fade === (slot === 2 ? 0.2 : 0.3) && Math.abs(w.seconds - start) < 1e-7, 'Restart ' + clip)
          check(draws === 2 && rig.clipName(w) === clip, 'Lost same-take restart ' + clip)
          w.action('reload')
          w.advance(0.3)
          w.holdInspect(true)
          check(w.seconds === 0 && !w.outgoing[1], 'Stale restart ' + clip)
        }
        check(String(samples) === ['10,2', '8,4', '6,3,3'][slot], 'Wrong distribution ' + item)
      }
      const knife = make(2, () => 0)
      for (let i = 0; i < 6; i++) {
        if (i) knife.action('reload')
        knife.holdInspect(true)
        knife.advance(0.11)
        bank.update(knife)
        bank.update(knife)
        check(cues === (i + 1) * 3, 'Lost or doubled flip cue')
      }
      // R and F are 8 ms apart on one restart, then 0 ms on another.
      const events = [0.017, 0.172, 0.18, 0.41, 0.41, 0.532, 0.598, 0.921, 0.957]
      const rates = [10, 20, 30, 60, 90, 120, 144, 240]
      let maxDrift = 0,
        maxLayers = 0
      for (let slot = 0; slot < 3; slot++) {
        const nodes = ['hand_R', 'hand_L', slot === 2 ? 'slot2_blade' : 'slot' + slot + '_weapon_offset'].map(
          name => rig.scene.getObjectByName(name),
        )
        const reference = []
        for (const fps of rates) {
          const rolls = [0.55, 0.98, 0.1, 0.6, 0.99]
          const w = make(slot, () => rolls.shift())
          let cursor = 0
          for (let frame = 1; frame <= 1.5 * fps; frame++) {
            while (events[cursor] <= frame / fps) {
              w.sampleInspectInput(events[cursor] - (frame - 1) / fps)
              if (cursor % 2) w.action('reload')
              else {
                w.holdInspect(true)
                w.holdInspect(false)
              }
              cursor++
            }
            w.advance(1 / fps)
            draw(w)
            maxLayers = Math.max(maxLayers, w.outgoing.length)
            const index = (frame * 10) / fps
            if (!Number.isInteger(index)) continue
            const pose = nodes.flatMap(n => n.matrixWorld.elements)
            reference[index] ??= pose
            pose.forEach((n, j) => (maxDrift = Math.max(maxDrift, Math.abs(n - reference[index][j]))))
          }
          check(!rolls.length && w.playing === 'inspect' && !w.outgoing.length, 'Dropped input at ' + fps)
          check(!w.magazine || w.magazine.rounds === w.magazine.capacity, 'Full magazine changed')
        }
      }
      check(maxDrift < 0.001, 'Frame-dependent inspect pose ' + maxDrift)
      const turns = []
      // Previously the shortest-arc choice could reverse by 180 degrees
      // while the two clips crossed in the middle of a spin.
      for (const [slot, part, roll, next, start, gap] of [
        [2, 'slot2_blade', 0.8, 0.55, 56, 6],
        [2, 'slot2_rear', 0.55, 0.55, 70, 0],
        [2, 'slot2_weapon_offset', 0.8, 0, 56, 6],
        [1, 'slot1_weapon_offset', 0.95, 0.95, 150, 15],
      ]) {
        let pick = roll,
          peak = 0
        const w = make(slot, () => pick)
        const node = rig.scene.getObjectByName(part)
        w.action('inspect')
        w.advance(start / 120)
        draw(w)
        const q = node.getWorldQuaternion(node.quaternion.clone()),
          previous = q.clone()
        w.action('reload')
        pick = next
        for (let i = 0; i < 60; i++) {
          if (i === gap) w.action('inspect')
          w.advance(1 / 120)
          draw(w)
          node.getWorldQuaternion(q)
          peak = Math.max(peak, (previous.angleTo(q) * 180) / Math.PI)
          previous.copy(q)
        }
        check(peak < 55 && peak > 1, 'Discontinuous spin ' + part + ' ' + peak)
        turns.push([part, peak])
      }
      return { weights, cues, rates, maxDrift, maxLayers, turns }
    } finally {
      bank.dispose()
      rig.dispose()
    }
  })
