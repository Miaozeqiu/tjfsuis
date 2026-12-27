// Real clip boundaries, input cancellation, alternating cuts and independent
// camera recovery. All clock values come from the game or the supplied kit.
async page =>
  page.evaluate(async () => {
    const { Strafe, belt } = await import('/src/real3d/strafe.ts')
    const { loadProjectRig, projectURL } = await import('/src/real3d/kit/projectRig.ts')
    const { projectAudio } = await import('/src/real3d/kit/projectAudio.ts')
    if (!projectURL) return { available: false }
    const rig = await loadProjectRig(projectURL)
    const check = (ok, note) => {
      if (!ok) throw Error(note)
    }
    const near = (x, y, note, epsilon = 1e-6) => check(Math.abs(x - y) < epsilon, note + ' ' + x + ' vs ' + y)
    const make = (slot = 0, random = () => 0) => {
      const w = new Strafe(random)
      w.item = belt[slot]
      for (const item of belt) {
        const { timing, variants, profile } = rig.forItem(item)
        w.tracks.set(item, timing)
        w.variants.set(item, variants)
        if (profile) w.magazines.set(item, { ...profile, rounds: profile.capacity })
      }
      return w
    }
    const played = []
    const bank = projectAudio(buf => {
      played.push(buf.length)
      return Object.assign(new EventTarget(), { stop() {} })
    })
    bank.bind(rig.clipName)
    const camera = { updateProjectionMatrix() {} }
    const draw = w => {
      rig.draw(w, camera, 1.66)
      rig.scene.updateMatrixWorld(true)
    }
    const find = name => rig.scene.getObjectByName(name)
    try {
      await bank.prepare()
      const intervals = [10, 24, 30, 60, 75, 90, 120, 144, 165, 240]
      let loops = 0,
        strokes = 0
      for (const item of belt) {
        const { timing, clips } = rig.forItem(item)
        for (let i = 0; i < clips.inspect.length; i++) {
          const w = make(belt.indexOf(item))
          w.holdInspect(true)
          w.play('inspect', i)
          const [start, end] = timing.markers.inspect[i].loop
          w.advance(end - 0.02)
          bank.stop()
          bank.update(w)
          const count = played.length
          w.advance(0.04)
          near(w.seconds, start + 0.02, 'Inspect boundary')
          bank.update(w)
          bank.update(w)
          check(played.length === count, 'Intro replayed at loop ' + rig.clipName(w))
          w.advance((end - start) * 3)
          near(w.seconds, start + 0.02, 'Hold drift')
          bank.update(w)
          check(played.length === count, 'Intro replayed across several loops ' + rig.clipName(w))
          w.advance(end - start - 0.04)
          draw(w)
          bank.update(w)
          const beforeRelease = played.length
          // The release can arrive after the loop boundary, but before
          // the next visible frame. Releasing F must not restart the take.
          w.sampleInspectInput(0.025)
          w.holdInspect(false)
          w.advance(0.04)
          bank.update(w)
          near(w.seconds, start + 0.02, 'Release drift')
          check(played.length === beforeRelease, 'Intro replayed on release ' + rig.clipName(w))
          w.advance(clips.inspect[i].duration - start)
          check(w.playing !== 'inspect', 'Stuck in inspection')
          loops++
        }
        // Take a known branch so this assertion detects a lost restart
        // without relying on a fixed order of inspect variants.
        const rolls = [0, item === belt[0] ? 0.9 : 0.7]
        const w = make(belt.indexOf(item), () => rolls.shift() ?? 0)
        w.holdInspect(true)
        w.advance(0.36)
        w.holdInspect(false)
        w.action('reload')
        check(!w.playing || w.playing === 'idle', 'R did not cancel ' + item)
        w.advance(0.019)
        w.holdInspect(true)
        check(w.playing === 'inspect' && w.variant === 1, 'F/R did not restart ' + item)
        w.holdInspect(false)
        w.action('reload')
        w.action('reload')
        check(w.playing !== 'reload', 'Knife or full magazine reloaded')
        if (w.magazine) {
          w.magazine.rounds--
          w.action('inspect')
          w.advance(0.49)
          w.action('reload')
          check(
            w.playing === 'reload' && w.fade === 0.2 && w.outgoing[0]?.linear,
            'Partial reload transition',
          )
          w.holdInspect(true)
          w.holdInspect(false)
          check(w.playing === 'reload', 'F interrupted reload')
          w.advance(w.magazine.reloadAt[0] - 0.01)
          check(w.magazine.rounds === w.magazine.capacity - 1, 'Early reload')
          w.advance(0.02)
          check(w.magazine.rounds === w.magazine.capacity, 'Reload missed magazine event')
        }
      }
      for (const [at, take] of [
        [0.1, 'lookat01_draw_ak'],
        [0.29, 'lookat01_transfix_ak'],
        [0.76, 'lookat01_ak'],
      ]) {
        const w = make()
        w.play('draw')
        w.advance(at)
        w.action('inspect')
        check(rig.clipName(w) === take, 'Missing draw transition ' + take)
      }

      // Rapid cancellation must start on exactly the last displayed pose,
      // including the wrist, handle and blade, even halfway through a fade.
      let worst = 0
      for (const slot of [0, 1, 2]) {
        const w = make(slot)
        const nodes = [
          'hand_L',
          'hand_R',
          'wpn',
          'arm_lower_R_TWIST1',
          ...(slot === 2 ? ['slot2_blade'] : []),
        ].map(find)
        function checkSwitch(f) {
          const start = nodes.map(n => n.matrixWorld.clone())
          f()
          draw(w)
          nodes.forEach((n, i) =>
            n.matrixWorld.elements.forEach((v, j) => {
              worst = Math.max(worst, Math.abs(start[i].elements[j] - v))
            }),
          )
        }
        w.advance(0.02)
        draw(w)
        for (const [i, marker] of rig.forItem(w.item).timing.markers.inspect.entries()) {
          w.holdInspect(true)
          w.play('inspect', i)
          w.advance(marker.loop[1] - 0.01)
          draw(w)
          w.advance(0.03)
          draw(w)
          checkSwitch(() => w.action('reload'))
          w.advance(0.32)
          draw(w)
        }
        for (const dt of [0.16, 0.04, 0.53, 1.53, 0.14, 0.09, 0.29, 0.033]) {
          checkSwitch(() => w.action('inspect'))
          w.advance(dt)
          draw(w)
          checkSwitch(() => w.action('reload'))
          w.advance(0.035)
          draw(w)
        }
      }
      check(worst < 0.005, 'Pose popped on F/R ' + worst)
      // The second hit and miss use different socket offsets for the
      // same physical grip. Alternate them and cut directly to inspect
      // during the backhand return or the second draw.
      const palm = find('hand_R'),
        handle = find('slot2_weapon_offset')
      const grip = () => palm.matrixWorld.clone().invert().multiply(handle.matrixWorld)
      const roll = find('arm_lower_R_TWIST')
      let rollStep = 0,
        gripError = 0
      for (const [from, variant, time, to, take] of [
        ['slash', 3, 0.51, 'slash', 0],
        ['slash', 3, 0.33, 'inspect', 0],
        ['draw', 1, 7 / 30, 'inspect', 1],
        ['draw', 1, 7 / 30, 'inspect', 2],
      ]) {
        const w = make(2)
        w.play(from, variant)
        w.advance(time)
        draw(w)
        const previous = roll.quaternion.clone()
        const start = grip()
        w.play(to, take, to === 'slash' ? 0.076 : 0.082)
        for (let i = 0; i < 8; i++) {
          draw(w)
          rollStep = Math.max(rollStep, previous.angleTo(roll.quaternion) * 2)
          previous.copy(roll.quaternion)
          if (to === 'slash') {
            const local = grip()
            const dist = start.clone().invert().multiply(local)
            gripError = Math.max(gripError, Math.hypot(...dist.elements.slice(12, 15)) * 1000)
          }
          w.advance(1 / 60)
        }
      }
      check(rollStep < 1.1, 'Wrist flipped between takes ' + rollStep)
      // Between two source frames a fast cut used to slip by as much
      // as 18 mm. Check half frames in both directions, hit and miss.
      for (let variant = 0; variant < 4; variant++) {
        const w = make(2)
        w.play('slash', variant)
        draw(w)
        const inverse = grip().invert()
        while (w.playing === 'slash') {
          draw(w)
          const dist = inverse.clone().multiply(grip())
          gripError = Math.max(gripError, Math.hypot(...dist.elements.slice(12, 15)) * 1000)
          w.advance(1 / 60)
        }
      }
      check(gripError < 1, 'Butterfly handle slipped by ' + gripError + ' mm')
      // Low frame rates can keep the draw on screen longer than a
      // wall-clock delay. Only a new press held through that draw fires.
      for (const ticks of intervals) {
        for (const slot of [0, 1, 2]) {
          for (const hold of [false, true]) {
            const w = make(slot)
            w.play('draw', 0)
            const dt = w.tracks.get(w.item).draw / ticks
            for (let i = 0; i < ticks - 2; i++) w.advance(dt)
            w.trigger(true, slot === 2)
            w.advance(dt)
            check(w.playing === 'draw' && !w.shot && !w.swing, 'Attack before draw completed')
            if (!hold) w.trigger(false)
            w.advance(dt)
            const action = slot === 2 ? 'stab' : 'shoot'
            check(
              w.playing !== 'draw' && (w.playing === action) === hold,
              'Wrong draw edge ' + [ticks, slot, hold],
            )
          }
        }
      }
      // If a shot interrupts a sideways inspection, the first flash and
      // casing must be at the same anchors as an ordinary first shot.
      for (const slot of [0, 1]) {
        const anchors = ['muzzle', 'eject'].map(s => find('slot' + slot + '_' + s))
        const shot = inspecting => {
          const w = make(slot)
          if (inspecting) w.action('inspect')
          w.advance(1.22)
          draw(w)
          w.trigger(true)
          w.trigger(false)
          w.advance(1 / 60)
          draw(w)
          return anchors.map(n => n.matrixWorld.clone())
        }
        const rest = shot(false)
        shot(true).forEach((m, i) =>
          m.elements.forEach((v, j) => near(v, rest[i].elements[j], 'Firing from inspect', 1e-4)),
        )
      }
      let rifle, pistol
      for (const fps of intervals) {
        for (const hit of [false, true])
          for (const heavy of [false, true]) {
            const w = make(2)
            w.action('inspect')
            w.advance(0.8)
            w.trigger(true, heavy)
            let swing, contact
            const series = []
            let contacts = 0
            for (let i = 0; i < 3 * fps; i++) {
              w.advance(1 / fps, 'idle', false, () => hit)
              if (w.swing && w.swing !== swing) {
                swing = w.swing
                check(rig.clipName(w).includes(hit ? '_hit' : '_miss'), 'Wrong surface take')
                check(w.playing === (heavy ? 'stab' : 'slash'), 'Missing knife motion')
                series.push(w.variant)
                strokes++
              }
              if (w.contact && w.contact !== contact) {
                contact = w.contact
                contacts++
              }
              check(!w.shot && !w.magazine && !w.punch.active, 'Knife spawned firearm effects')
            }
            const expected = heavy ? (hit ? '111' : '000') : hit ? '232323' : '01010101'
            check(series.join('') === expected, 'Melee cadence ' + [fps, hit, heavy, series])
            check(contacts === (hit ? series.length : 0), 'Missing contact')
            w.trigger(false)
            w.advance(1.7)
            check(!w.swing && !w.contact, 'Held after release')
            w.trigger(true, true)
            w.advance(0.01)
            w.action(belt[0])
            w.advance(1.2)
            check(!w.swing && !w.shot && w.magazine.rounds === 30, 'Held cut transferred to gun')
          }
        function burst(slot, low = false, hold = false) {
          const w = make(slot)
          const step = t => w.advance(t, 'idle', low)
          w.trigger(true)
          step(0.001)
          if (!hold) w.trigger(false)
          check(w.shot && !w.shot.dry, 'No live shot')
          near(w.punch.pitch, 0, 'Displaced first shot')
          for (let i = 0; i < fps; i++) step(1 / fps)
          const result = [w.punch.pitch, w.punch.yaw]
          w.trigger(false)
          for (let i = 0; i < 4 * fps; i++) step(1 / fps)
          check(!w.punch.active, 'Recoil never settled')
          w.magazine.rounds = 0
          w.trigger(true)
          step(1 / fps)
          check(w.shot?.dry && !w.punch.active, 'Dry recoil')
          return result
        }
        const a = burst(0, false, true),
          b = burst(1)
        rifle ??= a
        pistol ??= b
        near(rifle[0], a[0], 'Pitch at ' + fps)
        near(rifle[1], a[1], 'Yaw at ' + fps)
        near(pistol[0], b[0], 'Pistol pitch')
        check(a[0] > 0.04 && Math.abs(a[1]) > 0.003, 'No sustained climb')
        check(b[0] > burst(1, true)[0] && burst(0, true, true)[0] < a[0], 'No stance difference')
      }
      return { loops, strokes, worst, rollStep, gripError, frequencies: intervals.length, rifle, pistol }
    } finally {
      bank.dispose()
      rig.dispose()
    }
  })
