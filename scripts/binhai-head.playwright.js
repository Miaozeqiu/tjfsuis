// Run on /game via Vite. The same controls must give different reactions
// after a lateral impulse, without letting the head separate from the body.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const { activeRig } = await import('/src/binhai3d/activeRig.ts')
    const { Stride } = await import('/src/binhai3d/stride.ts')
    const { Footwork } = await import('/src/binhai3d/footwork.ts')
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    const root = student('nemo', new T.MeshLambertMaterial({ vertexColors: true }))
    const puppet = rig(root, 'nemo')
    puppet.pose(0, 0, 0, false, true)
    const sim = activeRig(root, 'nemo', puppet.pads)
    const { joint, skull, nose, gaze } = sim.body
    const stride = new Stride()
    stride.reset(0, 'nemo')
    const neck = root.getObjectByName('neck')
    const collar = root.getObjectByName('collar')
    const head = root.getObjectByName('head')
    // Measure the rendered profile in skull space, including the fibre tips.
    // A lifted chin and a slight turn used to hide the nose behind the pads.
    function checkProfile() {
      const skin = root.getObjectByName('plush-nemo')
      const { position, plushSurface, skinIndex } = skin.geometry.attributes
      const { bones, boneInverses } = skin.skeleton
      const toHead = boneInverses[bones.indexOf(head)].clone().multiply(skin.bindMatrix)
      const tilt = new T.Quaternion().setFromEuler(new T.Euler(-0.2, -0.16, 0, 'YXZ'))
      const bandId = bones.indexOf(collar)
      const toBand = boneInverses[bandId].clone().multiply(skin.bindMatrix)
      const edge = new T.Box3()
      const leather = new T.Box3()
      const upper = new T.Vector3(0, -1, 0), lower = new T.Vector3(0, 1, 0)
      const p = new T.Vector3()
      let brow = -Infinity, bridge = -Infinity, tip = -Infinity, fur = -Infinity
      for (let i = 0; i < position.count; i++) {
        const surface = plushSurface.getX(i)
        const isNose = surface === 5
        const isEye = surface === 6
        if (!isNose && !isEye && (surface < 1 || surface >= 2)) continue
        p.fromBufferAttribute(position, i).applyMatrix4(toHead)
        if (p.z < 0.24 || p.y < -0.38) continue
        if (isEye) {
          if (p.y > upper.y) upper.copy(p)
          if (p.y < lower.y) lower.copy(p)
          continue
        }
        if (isNose) leather.expandByPoint(p)
        if (surface === 1 && Math.abs(p.x) < 0.04) {
          if (Math.abs(p.y - 0.13) < 0.013) brow = Math.max(brow, p.z)
          if (Math.abs(p.y - 0.055) < 0.013) bridge = Math.max(bridge, p.z)
        }
        // Horizontal projection from the side at the closest chase distance.
        p.applyQuaternion(tilt)
        const edge = p.z / (4.8 - p.x)
        if (isNose) tip = Math.max(tip, edge)
        else fur = Math.max(fur, edge)
      }
      // Check the exposed edge of the band outside the fur. A round
      // tube can have the same total width but a much thinner edge.
      for (let i = 0; i < position.count; ++i) {
        if (skinIndex.getX(i) !== bandId) continue
        p.fromBufferAttribute(position, i).applyMatrix4(toBand)
        if (Math.abs(p.z) < .02 && p.x > .295) edge.expandByPoint(p)
      }
      const width = edge.max.y - edge.min.y
      check(width > .07 && width < .13, 'Unexpected collar width ' + width)
      const offset = leather.getCenter(p).add(joint.crown).distanceTo(joint.tip)
      const eyeDepth = Math.abs(upper.z - lower.z)
      check(upper.y - lower.y > 0.1 && eyeDepth < 0.012, 'Eyes missing or leaning back')
      check(Math.abs(bridge - brow) < 0.035, 'Forehead slopes into the muzzle')
      check(tip - fur > 0.003 && tip - fur < 0.016, 'Nose hidden or protruding in profile')
      check(offset < 0.008, 'Nose missed its contact mass')
      return { eyeDepth, slope: bridge - brow, projection: tip - fur, offset, width }
    }
    const profile = checkProfile()
    const point = new T.Vector3(), base = new T.Vector3()
    const radius = head.position.length()
    const rest = collar.quaternion.clone()
    let bandTilt = 0
    const dt = 1 / 240
    let time = 0
    function ticks(count, speed = 0) {
      for (let i = 0; i < count; ++i) {
        time += dt
        sim.advance(speed * dt, dt, 0, stride, time, true, i % 4 === 0)
        if (i % 4 !== 0) continue
        collar.getWorldPosition(base)
        bandTilt = Math.max(bandTilt, collar.quaternion.angleTo(rest))
        check(neck.getWorldPosition(point).distanceTo(base) < 1e-6, 'Socket detached')
        check(Math.abs(head.getWorldPosition(point).distanceTo(base) - radius) < 1e-6, 'Skull drift')
        check(Math.abs(nose.p.distanceTo(skull.p) - joint.snout) < 0.01, 'Snout stretch')
        check(nose.p.y >= nose.radius - 1e-6, 'Nose below floor')
      }
    }
    ticks(240)
    const neutral = gaze.clone()
    nose.v.x += 5
    ticks(16)
    const deflection = gaze.angleTo(neutral)
    check(deflection > 0.12 && deflection < 0.66, 'Missing or excessive neck response')
    ticks(220)
    check(gaze.angleTo(neutral) < 0.01, 'Neck did not settle')
    ticks(240, 6.12)
    ticks(150)
    sim.trigger('jump')
    ticks(96)
    check(bandTilt > .04 && bandTilt < .6, 'Collar locked or over-rotated ' + bandTilt)
    sim.trigger('drop')
    ticks(210)
    check(sim.query().down && skull.p.y < 0.75, 'No landing after release')
    ticks(320)
    check(!sim.query().down && skull.p.y > 1.3, 'Did not recover')

    // Use the same turn and acceleration controller as the campus. A turn
    // should lead the shoulders and ease back without hitting a hard stop.
    const pos = [0, 0]
    const local = new T.Euler(0, 0, 0, 'YXZ')
    const previous = new T.Quaternion()
    let lead = 0, peakRoll = 0, fastest = 0
    for (let i = 0; i < 880; ++i) {
      const x = pos[0], z = pos[1]
      const velocity = i < 240 ? [0, 6.12] : i < 450 ? [6.12, 0] : [0, 0]
      stride.move(pos, velocity, dt, () => true)
      const dx = pos[0] - x, dz = pos[1] - z
      const distance = Math.hypot(dx, dz)
      const angle = distance > 1e-5 ? Math.atan2(dx, dz) - stride.facing : 0
      time += dt
      sim.advance(distance, dt, angle, stride, time, true)
      root.rotation.y = stride.facing
      local.setFromQuaternion(neck.quaternion, 'YXZ')
      if (i >= 240 && i < 350) {
        lead = Math.max(lead, local.y)
        peakRoll = Math.max(peakRoll, Math.abs(local.z))
        fastest = Math.max(fastest, previous.angleTo(neck.quaternion))
      }
      previous.copy(neck.quaternion)
    }
    check(lead > .18 && lead < .659, 'Head did not steer independently')
    check(peakRoll < .499 && fastest < .13, 'Abrupt neck stop')
    check(gaze.angleTo(neutral) < .01, 'Head did not settle after braking')

    // Glancing around in place should carry the shoulders and hands
    // a little, with no controller input and no extra step.
    const { arms, forward } = sim.body
    const contacts = arms.map(({ foot }) => foot.p.clone())
    const wrist = arms[0].wrist.p.clone()
    let glance = 0, follow = 0, swing = 0
    for (let i = 0; i < 1200; ++i) {
      time += dt
      sim.advance(0, dt, 0, stride, time, false, i % 4 === 0)
      glance = Math.max(glance, Math.abs(gaze.x))
      follow = Math.max(follow, Math.abs(forward.x))
      swing = Math.max(swing, wrist.distanceTo(arms[0].wrist.p))
      arms.forEach(({ foot }, j) => check(foot.p.distanceTo(contacts[j]) < 1e-5, 'Idle step'))
    }
    check(glance > .18 && follow > .03 && follow < .5 * glance, 'Missing independent glance')
    check(swing > .01 && swing < .13, 'Unbalanced resting arm')

    // Keep cadence and speed identical. Only the expected load changes.
    function firstLanding(x) {
      const planner = new Footwork('nemo')
      for (let i = 0; i < 180; ++i) {
        planner.advance(2.66 * dt, dt, 0, 0, 0, { x, z: 0 })
        if (planner.contact) {
          const sole = planner.feet.find((f) => f.side === planner.contact)
          const displacement = sole.x - sole.home
          for (let k = 0; k < 150; k++) planner.advance(0, dt, 0, 0, 0, { x, z: 0.3 })
          check(!planner.active && planner.feet.every((f) => f.offset < 1e-6), 'Unfinished catch step')
          return displacement
        }
      }
      throw Error('Missing foot contact')
    }
    const span = firstLanding(0.32) - firstLanding(-0.32)
    check(span > 0.1, 'Foot placement ignored the load')

    function player() {
      const actor = student('nemo', root.getObjectByName('plush-nemo').material)
      const pose = rig(actor, 'nemo')
      pose.pose(0, 0, 0, false, true)
      const live = activeRig(actor, 'nemo', pose.pads)
      const motion = new Stride()
      motion.reset(0, 'nemo')
      return { actor, live, motion }
    }
    // Release the keys after a corner with normal animation enabled.
    // Once the torso settles, the neck should still cross neutral and
    // produce a smaller second swing before the next idle glance.
    const turnAndStop = (side) => {
      const { actor, live, motion } = player()
      const neck = actor.getObjectByName('neck')
      const pos = [0, 0]
      let low = 0, high = 0, late = 0, chest = 0, minimum = Infinity, maximum = -Infinity
      const stop = 501
      for (let i = 0; i <= stop + 404; i++) {
        const x = pos[0], z = pos[1]
        const intent = i < 95 || i >= stop ? [0, 0] : i < 418 ? [0, 6.12] : [side * 6.12, 0]
        motion.move(pos, intent, dt, () => true)
        const dx = pos[0] - x, dz = pos[1] - z
        const distance = Math.hypot(dx, dz)
        const turn = distance > 1e-5 ? Math.atan2(dx, dz) - motion.facing : 0
        const after = (i - stop) * dt
        const draw = (i - stop) % 4 === 0
        live.advance(distance, dt, turn, motion, (i + 1) * dt, false, draw)
        actor.rotation.y = motion.facing
        if (!draw || after < .51) continue
        const lean = local.setFromQuaternion(neck.quaternion, 'YXZ').z
        if (after < 1.27) {
          low = Math.min(low, lean)
          high = Math.max(high, lean)
          chest = Math.max(chest, Math.abs(live.body.up.x))
          minimum = Math.min(minimum, live.body.nose.p.y)
          maximum = Math.max(maximum, live.body.nose.p.y)
        } else if (after > 1.45) late = Math.max(late, Math.abs(lean))
      }
      const peak = Math.max(high, -low)
      check(low < -.065 && high > .065 && peak > .15, 'Head stopped with the feet')
      check(chest < .5 * peak, 'Head rocked in lockstep with the chest')
      check(late < .72 * peak && maximum - minimum > .105, 'Neck failed to damp or nod')
      return { low, high, late, chest, nod: maximum - minimum }
    }
    const braking = [-1, 1].map(turnAndStop)

    function turnTrial() {
      const { actor, live, motion } = player()
      const head = actor.getObjectByName('head')
      const pos = [0, 0], free = () => true
      function step(velocity, clock, still, draw) {
        const x = pos[0], z = pos[1]
        if (live.query().down) {
          motion.stop()
          live.carry(pos, motion.facing, dt, free)
        } else motion.move(pos, velocity, dt, free, false, undefined, live.body.bellyVelocity)
        const dx = pos[0] - x, dz = pos[1] - z
        const distance = Math.hypot(dx, dz)
        const angle = distance > 1e-5 ? Math.atan2(dx, dz) - motion.facing : 0
        live.advance(distance, dt, angle, motion, clock, still, draw)
        actor.rotation.y = motion.facing
      }
      return { actor, head, live, speed: motion.walkSpeed, step }
    }

    // At a short stop both elbows should come back before the paws
    // drop. Releasing the fold for another move must not pop a wrist.
    function stopAndJump() {
      const { live, speed, step } = turnTrial()
      for (let i = -240; i <= 200; i++) {
        const walk = i >= 0 && i < 128
        step([0, walk ? speed : 0], 1 + i * dt, false, i % 4 === 0)
      }
      const spans = () => live.body.arms.map(({ shoulder, wrist }) => shoulder.p.distanceTo(wrist.p))
      const before = spans()
      check(before.every(d => d > .27 && d < .39), 'Hands did not tuck after a short walk ' + before)
      live.trigger('jump')
      step([0, 0], 1 + 201 * dt, false, true)
      check(live.query().action === 'jump' && spans().every((d, i) => Math.abs(d - before[i]) < .025),
        'Releasing the stop into a jump snapped the elbow')
      return before
    }
    const folded = stopAndJump()

    // Approach along world +Z, reverse, and measure in that original
    // direction. Local forward flips with the actor halfway through.
    function reverse(side, still = false) {
      const { actor, head, live, speed, step } = turnTrial()
      const belly = actor.getObjectByName('chest')
      const collar = actor.getObjectByName('collar')
      let upright = 0, trail = Infinity, lift = 0, rebound = 0, stretch = 0, held = 0
      for (let i = -480; i <= 240; ++i) {
        const t = i * dt
        // A tiny lateral component chooses either side of the half-turn.
        const velocity = t < -1.5 ? [0, 0] : t < 0 ? [0, speed] : [side * 1e-6, -speed]
        step(velocity, 2 + t, still, i % 4 === 0)
        if (i < 0 || i % 4) continue
        // Slowing through a half-turn must leave room for a wide swing.
        for (const { shoulder, wrist } of live.body.arms) {
          check(shoulder.p.distanceTo(wrist.p) > .4, 'Reversal misread as a stop')
        }
        head.getWorldPosition(point)
        const offset = point.z - belly.getWorldPosition(base).z
        stretch = Math.max(stretch, Math.abs(point.distanceTo(collar.getWorldPosition(base)) - radius))
        if (t >= .25 && t <= .35) upright = Math.max(upright, live.body.up.y)
        if (t >= .43 && t <= .55) trail = Math.min(trail, offset)
        if (t >= .4 && t < .65) lift = Math.max(lift, live.body.gaze.y)
        if (offset > .1 && t < .8) held = t
        if (t >= .8) rebound = Math.min(rebound, offset)
      }
      check(stretch < 1e-6, 'Skull left the collar during reversal')
      if (still) check(trail < .1 && lift < .5, 'Turn swing leaked into reduced motion')
      else {
        check(upright > .94, 'Shoulders collapsed before the head swung back')
        check(trail > .26 && lift > .6 && held >= .63, 'Head followed the new heading too early')
        check(rebound < -.16, 'Head failed to swing back past the belly')
      }
      return { upright, trail, lift, held, rebound, stretch }
    }
    const reversals = [reverse(-1), reverse(1), reverse(1, true)]

    // Release while the shoulders are turning and the neck is near its
    // twist limit. Re-engaging the muscles must not whip the head round.
    function recoverTurn() {
      const { head, live, speed, step } = turnTrial()
      const old = new T.Quaternion(), current = new T.Quaternion()
      let peak = 0
      for (let i = -428; i <= 528; ++i) {
        if (i === 0) check(live.trigger('drop'), 'Could not release mid-turn')
        const intent = i < -92 ? [0, speed] : i < 0 ? [1e-5, -speed] : [0, 0]
        step(intent, 2.84 + (i + 92) * dt, false, i % 4 === 0)
        if (i < 0 || i % 4) continue
        head.getWorldQuaternion(current)
        if (i * dt > 1) peak = Math.max(peak, current.angleTo(old))
        old.copy(current)
      }
      check(!live.query().down && peak < .4, 'Neck snapped while standing up')
      return peak
    }
    const recovery = recoverTurn()

    // A short walk, release, then a sustained walk on level ground. Use
    // full motion here: reduced motion intentionally omits the rebound.
    function walkAndStop() {
      const { actor, live, motion } = player()
      const { up, forward, gaze, arms, hips, shoulders } = live.body
      const belly = actor.getObjectByName('chest').position
      let drift = 0, rock = 0, steadyReach = 0
      const pos = [0, 0]
      const free = () => true
      let first = 0, firstAt = 0, nod = 0, nodAt = 0, back = 0, second = 0
      let bend = 0, brakingBend = 0, gather = 0, trail = 0, reach = 0, followThrough = 0
      let late = 0, low = Infinity, high = -Infinity
      const release = .35
      for (let i = -240; i <= 1200; i++) {
        const t = i * dt, after = t - release
        const walking = (t >= 0 && after < 0) || t >= 2.5
        const z = pos[1]
        motion.move(pos, [0, walking ? 2.66 : 0], dt, free)
        live.advance(pos[1] - z, dt, 0, motion, 1 + t, false, i % 4 === 0)
        if (i % 4 || t < 0) continue
        const chest = Math.atan2(up.z, up.y)
        const head = Math.atan2(-gaze.y, gaze.z)
        const palm = arms.reduce((sum, a) => sum + a.pad.p.z - a.shoulder.p.z, 0) / arms.length
        // After the restart the chest rebounds again at constant speed.
        // Both hands gathering on that rebound would cut a stroke short.
        if (t >= 3.5) steadyReach = Math.max(steadyReach, palm)
        if (after < 0) {
          gather = Math.max(gather, palm)
          continue
        }
        // After the feet brake the shoulder line should pass the belly,
        // and the hips should counterbalance on the other side.
        if (after > .12 && after < .45) {
          drift = Math.max(drift, Math.abs(belly.z))
          rock = Math.max(rock, Math.min(shoulders.z - belly.z, belly.z - hips.p.z))
        }
        if (after < .45) {
          if (chest > first) {
            first = chest
            firstAt = after
          }
          if (head > nod) {
            nod = head
            nodAt = after
          }
        } else if (after < .98) back = Math.min(back, chest)
        else if (after < 1.45) second = Math.max(second, chest)
        if (after < .08 || (after > .24 && after < .32)) {
          for (const { shoulder, elbow, wrist } of arms) {
            const upper = Math.atan2(elbow.p.z - shoulder.p.z, shoulder.p.y - elbow.p.y)
            const lower = Math.atan2(wrist.p.z - elbow.p.z, elbow.p.y - wrist.p.y)
            if (after < .08) bend = Math.max(bend, lower - upper)
            else brakingBend = Math.max(brakingBend, lower - upper)
          }
        }
        if (after > .28 && after < .56) trail = Math.min(trail, palm)
        if (after > .62 && after < 1) reach = Math.max(reach, palm)
        if (after > 1.65 && t < 2.5) late = Math.max(late, Math.abs(chest))
        if (t > 4) {
          // Over the last second of walking, count the frames on each
          // side where the elbow retreats while the forearm still swings
          // forward. Subtract the parent velocity to remove body motion.
          for (const { shoulder, elbow, wrist } of arms) {
            const speed = elbow.v.dot(forward)
            if (speed - shoulder.v.dot(forward) < -.1 && wrist.v.dot(forward) - speed > .1) followThrough++
          }
          low = Math.min(low, chest)
          high = Math.max(high, chest)
        }
      }
      check(drift < .022 && rock > .04, 'Torso did not pivot around the belly')
      check(first > .24 && first < .5 && nod > first && nodAt > firstAt, 'Missing chest-led braking')
      check(back < -.075 && second > .07 && second < first && late < .08, 'Undamped or missing rebound')
      check(bend > .3 && gather > .12 && gather < .44, 'Stiff elbows or missing hand swing on push-off')
      check(trail < -.04 && reach > .085, 'Hands stopped with the shoulders')
      check(steadyReach < .22, 'Hands gathered again at constant speed ' + steadyReach)
      check(brakingBend > .4 && brakingBend < 1.4, 'Elbows straightened too early or folded on braking ' + brakingBend)
      check(followThrough >= 6 && followThrough < 36, 'Forearm follow-through missing or late ' + followThrough)
      check(high - low > .07 && high - low < .32, 'Lost steady walking response')
      return { drift, rock, first, back, second, late, headDelay: nodAt - firstAt, bend, brakingBend, gather, steadyReach, trail, reach, followThrough, walking: high - low }
    }
    const spring = walkAndStop()

    // Use the belly feedback and the ordinary walking speed from the campus.
    // Compare the timing of both rebounds against the same reduced-motion walk.
    function coast(still) {
      const { live, motion } = player()
      const { bellyVelocity, up, joint } = live.body
      const pos = [0, 0]
      const free = () => true
      const stop = 576
      let chest = 0, dip = 0, lift = 0, echo = 0, roll = 0, late = 0
      let chestAt = 0, dipAt = 0, liftAt = 0, echoAt = 0
      for (let i = -192; i < stop + 432; i++) {
        const speed = i >= 0 && i < stop ? motion.walkSpeed : 0
        const z = pos[1]
        motion.move(pos, [0, speed], dt, free, false, undefined, bellyVelocity)
        live.advance(pos[1] - z, dt, 0, motion, 2.84 + i * dt, i < 0 || still, i % 4 === 0)
        if (i % 4) continue
        const t = (i - stop) * dt
        const { x: pitch, z: bank } = local.setFromQuaternion(joint.rotation, 'YXZ')
        const lean = Math.atan2(up.z, up.y)
        if (t < 0) {
          if (t > -1) roll = Math.max(roll, Math.abs(bank))
        } else if (t < .64) {
          if (lean > chest) { chest = lean; chestAt = t }
          if (pitch > dip) { dip = pitch; dipAt = t }
        } else if (t < 1.1) {
          if (pitch < lift) { lift = pitch; liftAt = t }
        } else if (t < 1.55) {
          if (pitch > echo) { echo = pitch; echoAt = t }
        } else if (t >= 1.65) late = Math.max(late, Math.abs(pitch))
      }
      return { roll, dip, lift, echo, late, lag: dipAt - chestAt, back: liftAt - dipAt, forward: echoAt ? echoAt - liftAt : null }
    }
    const walk = coast(false), quiet = coast(true)
    check(walk.roll > .35 && walk.roll < .5 && walk.roll > quiet.roll + .05, 'Missing lateral head swing')
    check(walk.dip > .54 && walk.dip < .85 && walk.lag > .07 && walk.lag < .22, 'Stiff neck under braking')
    check(walk.lift < -.36 && walk.echo > .21 && walk.echo < .7 * walk.dip, 'Missing or growing rebound')
    check([walk.back, walk.forward].every(t => t > .4 && t < .65), 'Abrupt or slow head reversal')
    check(walk.late < .14 && quiet.echo < .07 && quiet.lift > -.09, 'Lingering or reduced-motion rebound')
    return { walk, quiet, spring, folded, profile, bandTilt, deflection, span, lead, peakRoll, fastest, glance, follow, swing, braking, reversals, recovery }
  })
