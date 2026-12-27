// Vite /game. Check the skin seam as well as the live contact and arm phase.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const { activeRig } = await import('/src/binhai3d/activeRig.ts')
    const { jumpApex } = await import('/src/binhai3d/stridePoses.ts')
    const { followPitch } = await import('/src/binhai3d/chase.ts')
    const { Stride } = await import('/src/binhai3d/stride.ts')
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    // All partners must have the same two connected surfaces and
    // independent joints, regardless of ear shape and colour patches.
    function inspect(kind) {
      const root = student(kind, new T.MeshLambertMaterial({ vertexColors: true }))
      const puppet = rig(root, kind)
      puppet.pose(0, 0, 0, false, true)
      const skin = root.getObjectByName('plush-' + kind)
      const hip = root.getObjectByName('pelvis')
      const { skinIndex, skinWeight, plushSurface } = skin.geometry.attributes
      const pelvisId = skin.skeleton.bones.indexOf(hip)
      const sides = ['L', 'R'].map((suffix) => {
        const thigh = root.getObjectByName('thigh.' + suffix)
        const id = skin.skeleton.bones.indexOf(thigh)
        let seam = 0
        for (let i = 0; i < skinIndex.count; i++) {
          if (plushSurface.getX(i) !== 1 || skinIndex.getX(i) !== pelvisId || skinIndex.getY(i) !== id) continue
          if (skinWeight.getX(i) > 0.1 && skinWeight.getY(i) > 0.1) seam++
        }
        check(seam > 20, 'Missing pelvis blend on ' + suffix)
        return {
          thigh,
          shoulder: root.getObjectByName('shoulder.' + suffix),
          wrist: root.getObjectByName('wrist.' + suffix),
          ankle: root.getObjectByName('ankle.' + suffix),
        }
      })
      // Bone weights alone do not rule out two overlapping closed meshes.
      // Check each skin by walking its oriented triangle edges.
      const edges = new Map()
      const faces = skin.geometry.index.array
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i], b = faces[i + 1], c = faces[i + 2]
        // Each loose fibre has a tip with a different surface mask.
        if (plushSurface.getX(a) !== 1 || plushSurface.getX(b) !== 1 || plushSurface.getX(c) !== 1) continue
        for (const [from, to] of [[a, b], [b, c], [c, a]]) {
          if (!edges.has(from)) edges.set(from, [])
          edges.get(from).push(to)
        }
      }
      const bones = skin.skeleton.bones
      function closedSurface(seed, required) {
        const id = bones.findIndex(b => b.name === seed)
        const start = [...edges.keys()].find((i) =>
          [0, 1, 2, 3].some((k) => skinIndex.getComponent(i, k) === id && skinWeight.getComponent(i, k) > 0.9),
        )
        check(start !== undefined, 'Missing skin at ' + seed)
        const connected = new Set()
        const shell = new Set([start])
        for (const a of shell) {
          let sum = 0
          for (let k = 0; k < 4; ++k) {
            const w = skinWeight.getComponent(a, k)
            if (w > 0.9) connected.add(bones[skinIndex.getComponent(a, k)].name)
            sum += w
          }
          check(Math.abs(sum - 1) < 1e-6, 'Unnormalised skin weights')
          const adjacent = edges.get(a)
          check(new Set(adjacent).size === adjacent.length, 'Overlapping skin faces')
          for (const b of adjacent) {
            check(edges.get(b)?.includes(a), 'Open skin edge or reversed triangle')
            shell.add(b)
          }
        }
        for (const name of required) check(connected.has(name), 'Disconnected surface at ' + name)
        return shell
      }
      const shell = closedSurface('ankle.L', [
        'ankle.R', 'pelvis', 'chest', 'shoulder.L', 'shoulder.R', 'wrist.L', 'wrist.R',
      ])
      // A single, closed skin must extend from one ear tip through the
      // skull to the other. Each temple also needs mixed skin weights.
      const scalp = closedSurface('ear.tip.L', ['ear.L', 'head', 'ear.R', 'ear.tip.R'])
      for (const side of ['L', 'R']) {
        const ear = root.getObjectByName('ear.' + side)
        let blend = 0
        for (const i of scalp) {
          if (bones[skinIndex.getX(i)].name !== 'head' || bones[skinIndex.getY(i)] !== ear) continue
          if (skinWeight.getX(i) > .1 && skinWeight.getY(i) > .1) blend++
        }
        check(blend > 20, 'Hard edge at ear root ' + side)
      }
      return { root, puppet, hip, skin, sides, bones, shell, scalp, edges }
    }

    for (const kind of ['capy', 'bunny', 'panda', 'otter']) {
      const { root, puppet, skin, sides, hip } = inspect(kind)
      const sim = activeRig(root, kind, puppet.pads)
      const stride = new Stride()
      stride.reset(0, kind)
      const fixed = ['ear.L', 'ear.R', 'tail'].map(name => {
        const joint = root.getObjectByName(name)
        return { joint, origin: joint.position.clone() }
      })
      const pins = sides.map(({ thigh }) => hip.worldToLocal(thigh.getWorldPosition(new T.Vector3())))
      const tail = root.getObjectByName('tail')
      const previous = tail.quaternion.clone()
      const point = new T.Vector3()
      const mask = skin.geometry.getAttribute('plushSurface')
      const fibres = []
      for (let i = 0; i < mask.count; ++i) {
        if (mask.getX(i) > 1 && mask.getX(i) < 1.5) fibres.push(i)
      }
      let clock = 0
      function tick(speed) {
        clock += 1 / 60
        sim.advance(speed / 60, 1 / 60, 0, stride, clock, true)
        root.updateMatrixWorld(true)
        for (const { joint, origin } of fixed)
          check(joint.position.distanceTo(origin) < 1e-6, kind + ' slipped at ' + joint.name)
        sides.forEach(({ thigh, ankle }, j) => {
          const socket = hip.worldToLocal(thigh.getWorldPosition(point))
          check(socket.distanceTo(pins[j]) < 1e-5, kind + ' detached thigh')
          check(ankle.getWorldPosition(point).distanceTo(puppet.pads[1 - j]) < 1e-5, kind + ' detached sole')
        })
        check(previous.angleTo(tail.quaternion) < .48, kind + ' tail snapped')
        previous.copy(tail.quaternion)
      }
      for (let i = 0; i < 70; ++i) tick(6.12)
      for (const action of ['jump', 'roll', 'drop']) {
        check(sim.trigger(action), kind + ' missing ' + action)
        // Force a backwards fall, loading the thick base of each tail.
        if (action === 'drop') {
          for (const mass of [sim.body.skull, sim.body.nose]) mass.v.set(.1, 1.2, -4.5)
          sim.body.hips.v.set(-.045, .3, 2.025)
        }
        let minimum = Infinity
        for (let i = 0; i < (action === 'drop' ? 160 : 80); ++i) {
          tick(action === 'drop' ? 0 : 6.12)
          if (i % 4 === 0) {
            for (const id of fibres) minimum = Math.min(minimum, skin.getVertexPosition(id, point).y)
          }
        }
        check(minimum >= -1e-5, kind + ' buried fur during ' + action + ' by ' + -minimum)
        check(!sim.query().down && !sim.query().action, kind + ' unfinished ' + action)
        check(Math.abs(tail.scale.lengthSq() - 3) < 1e-5, kind + ' tail stayed flattened')
      }
    }
    const { root, puppet, hip, skin, sides, bones, shell, scalp, edges } = inspect('nemo')
    const { skinIndex, skinWeight, plushSurface } = skin.geometry.attributes
    const sim = activeRig(root, 'nemo', puppet.pads)
    const stride = new Stride()
    stride.reset(0, 'nemo')
    const { position, color } = skin.geometry.attributes
    const arms = bones.map(b => /^(shoulder|elbow|wrist)\./.test(b.name))
    const palmPads = []
    for (const sign of [-1, 1]) {
      let blended = 0
      const pink = new Set()
      const patches = { heel: [], sole: [], toe: [], outer: [] }
      for (const i of shell) {
        const x = sign * position.getX(i), y = position.getY(i), z = position.getZ(i)
        if (x <= 0) continue
        let influence = 0
        for (let k = 0; k < 4; k++) {
          if (arms[skinIndex.getComponent(i, k)]) influence += skinWeight.getComponent(i, k)
        }
        if (influence > 0 && influence < 1) {
          const contact = skinIndex.getComponent(i, skinWeight.getX(i) > .5 ? 0 : 1)
          check(arms[contact] === (influence > .5), 'Contact follows the wrong part of the shoulder')
        }
        if (x < .46 && y < .64) check(!influence, 'Raising the arm also pulls the waist')
        if (y > .85 && influence > .1 && influence < .9) blended++
        if (influence > .95 && color.getZ(i) > .29 && color.getX(i) > 1.9 * color.getY(i)) pink.add(i)
        // In the spread bind pose the feet point down +Z. Keep the
        // pale patch on the sole and heel, clear of the toe and outside.
        if (x < .06 && y < .2 && z < -.04) {
          check(color.getX(i) > 3 * color.getY(i) && color.getZ(i) < .02, 'Pale patch between the heels')
        }
        if (x > .16 && x < .315 && y >= -.01 && y < .054) {
          if (z < -.109) patches.heel.push(i)
          if (z > .174) patches.toe.push(i)
        }
        if (x > .2 && x < .31 && y < -.041 && z < -.022) patches.sole.push(i)
        if (x > .37 && y > .05 && y < .17 && Math.abs(z) < .09) patches.outer.push(i)
      }
      check(blended > 20, 'Missing soft shoulder transition on side ' + sign)
      // Find the two separate patches on this side of the continuous skin.
      const count = palmPads.length
      while (pink.size) {
        const pad = new Set([pink.values().next().value])
        for (const i of pad) {
          pink.delete(i)
          for (const j of edges.get(i)) if (pink.has(j)) pad.add(j)
        }
        if (pad.size >= 4) palmPads.push(pad)
      }
      check(palmPads.length === count + 2, 'Expected two pads on palm ' + sign)
      for (const [area, ids] of Object.entries(patches)) {
        const pale = area === 'sole' || area === 'heel'
        const correct = ids.filter(i => pale
          ? color.getY(i) > .31 && color.getZ(i) > .22
          : color.getX(i) > 2 * color.getY(i) && color.getZ(i) < .08)
        check(ids.length && correct.length > ids.length * .9, 'Unexpected ' + area + ' colour on side ' + sign)
      }
    }
    // The heel blend must end above the contact plane, including the pile.
    const soleY = new T.Box3().setFromBufferAttribute(position).min.y
    for (let i = 0; i < position.count; ++i) {
      if (position.getY(i) > soleY + 1e-4) continue
      const side = position.getX(i) < 0 ? 'R' : 'L'
      for (let k = 0; k < 4; ++k) {
        if (!skinWeight.getComponent(i, k)) continue
        const joint = bones[skinIndex.getComponent(i, k)].name
        check(joint === 'ankle.' + side || joint === 'toes.' + side, 'Sole pulled off its own foot')
      }
    }
    // Also sample attachments. A separate ball below the spine can
    // protrude past a perfectly watertight rump.
    for (let i = 0; i < position.count; ++i) {
      if (Math.abs(position.getX(i)) > .08 || position.getY(i) < .38 || position.getY(i) > .64) continue
      check(position.getZ(i) > -.46, 'Unexpected projection at the back of the pelvis')
    }
    const v = new T.Vector3()
    // A watertight belly can still project below the heels like a third
    // paw. Compare the lower silhouette at the closest chase distance.
    root.updateMatrixWorld(true)
    const camera = new T.PerspectiveCamera(35.5, 1, 0.18, 620)
    const setPitch = pitch => {
      camera.position.set(0, 1.06 + 4.8 * Math.sin(pitch), -4.8 * Math.cos(pitch))
      camera.lookAt(0, 1.06, 0)
      camera.updateMatrixWorld()
    }
    for (const pitch of [0.2, followPitch, followPitch + 0.12]) {
      setPitch(pitch)
      let left = Infinity, right = Infinity, middle = Infinity
      for (const i of shell) {
        skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld).project(camera)
        if (v.x < -0.08) left = Math.min(left, v.y)
        if (v.x > 0.08) right = Math.min(right, v.y)
        if (Math.abs(v.x) < 0.032) middle = Math.min(middle, v.y)
      }
      check(Number.isFinite(middle) && middle > Math.max(left, right) + 0.015,
        'Centre of the belly projects below the heel arch at pitch ' + pitch)
      check(middle < Math.min(left, right) + .079, 'Deep notch between heels at pitch ' + pitch)
    }
    // At ankle height one heel may be higher than the other. Sample
    // the moving outline across the pelvis: a drop between two peaks
    // is an extra lobe, even if it never touches the ground.
    const underside = [...shell].filter(i => position.getY(i) < .28 && Math.abs(position.getX(i)) < .35)
    const lowViews = [-.08, .12].map(pitch => {
      setPitch(pitch)
      return new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    })
    // At the nearest zoom these columns span the inside edges of the heels.
    const outline = new Float32Array(13)
    const project = new T.Matrix4()
    const checkStep = (speed, frame) => {
      root.updateMatrixWorld(true)
      for (const view of lowViews) {
        const centre = hip.getWorldPosition(v).applyMatrix4(view).x
        project.multiplyMatrices(view, skin.matrixWorld)
        outline.fill(Infinity)
        for (const i of underside) {
          skin.getVertexPosition(i, v).applyMatrix4(project)
          const j = Math.floor(outline.length / 2) + Math.round((v.x - centre) / .018)
          if (j >= 0 && j < outline.length) outline[j] = Math.min(outline[j], v.y)
        }
        check(outline.every(Number.isFinite), 'Gap in the stepping silhouette')
        for (let j = 1; j < outline.length - 1; j++) {
          const left = Math.max(...outline.subarray(0, j))
          const right = Math.max(...outline.subarray(j + 1))
          check(outline[j] + .0025 >= Math.min(left, right), 'Bulge between heels at speed ' + speed + ', frame ' + frame)
        }
      }
    }
    const separation = (name) => sides[0][name].getWorldPosition(v).z - sides[1][name].getWorldPosition(v).z
    let time = 0
    const dt = 1 / 60
    const results = []
    // Capture the selection pose before handing control to the player.
    const pins = sides.map(({ thigh }) => hip.worldToLocal(thigh.getWorldPosition(new T.Vector3())))
    const socketError = () => Math.max(...sides.map(({ thigh }, k) => {
      hip.worldToLocal(thigh.getWorldPosition(v))
      return pins[k].distanceTo(v)
    }))
    let walkArc = 0
    const range = (values) => Math.max(...values) - Math.min(...values)
    for (const speed of [2.66, stride.walkSpeed, 6.12]) {
      const feet = []
      const stanceZ = []
      let pawTravel = 0, bodyTravel = 0
      const reach = sides.map(() => [])
      const paws = sides.map(() => [])
      const pitch = [], muzzle = []
      let cross = 0, arms = 0, legs = 0, drift = 0
      let shoulders = 0, opposingLegs = 0, opposition = 0
      for (let i = 0; i < 180; i++) {
        time += dt
        sim.advance(speed * dt, dt, 0, stride, time, true)
        drift = Math.max(drift, socketError())
        if (i < 60) continue
        checkStep(speed, i)
        sides.forEach(({ wrist, shoulder, ankle }, j) => {
          reach[j].push(wrist.getWorldPosition(v).z - shoulder.getWorldPosition(v).z)
          // In this test the root stays at the origin. A world-locked paw
          // would move back by the full speed * dt on every stance frame.
          const { y, z } = ankle.getWorldPosition(v)
          const grounded = y <= .13501
          if (grounded && stanceZ[j] !== undefined) {
            pawTravel += stanceZ[j] - z
            bodyTravel += speed * dt
          }
          stanceZ[j] = grounded ? z : undefined
        })
        sim.body.arms.forEach(({ pad, shoulder, s }, j) => {
          const { x, y, z } = v.subVectors(pad.p, shoulder.p)
          paws[j].push({ out: s * x, y, z })
        })
        const { gaze, nose } = sim.body
        pitch.push(Math.atan2(-gaze.y, gaze.z))
        muzzle.push(nose.p.y)
        feet.push(separation('ankle'))
        if (feet.length <= 3) continue
        const lead = feet.at(-4), follow = separation('wrist')
        const shoulder = separation('shoulder'), step = feet.at(-2)
        shoulders += shoulder * shoulder
        opposingLegs += step * step
        opposition += shoulder * step
        legs += lead * lead
        arms += follow * follow
        cross += lead * follow
      }
      const correlation = cross / Math.sqrt(legs * arms)
      const counterTurn = opposition / Math.sqrt(opposingLegs * shoulders)
      check(drift < 1e-5, 'Thigh sliding out of pelvis ' + drift)
      const span = Math.max(...feet.map(Math.abs))
      const steps = feet.filter((z, i) => i > 0 && (z < 0) !== (feet[i - 1] < 0)).length
      const coverage = pawTravel / bodyTravel
      check(span < .34 && Math.min(...feet) < -.14 && Math.max(...feet) > .14, 'Unexpected ankle span ' + span)
      const contacts = speed > stride.walkSpeed ? 9 : 7
      check(Math.abs(steps - contacts) <= 1, 'Unexpected step count over two seconds ' + steps)
      check(coverage > .25 && coverage < .65, 'Unexpected fraction of travel covered by the paws ' + coverage)
      check(counterTurn < -0.7, 'Shoulders turning with the stepping leg ' + counterTurn)
      check(correlation < -0.65 && arms > 0.5, 'Missing opposite arm swing ' + correlation)
      // A good correlation can still hide a tiny or entirely trailing swing.
      for (const path of reach) {
        check(Math.min(...path) < -.2 && Math.max(...path) > .2, 'Wrist never passed its shoulder')
        check(range(path) > .43 && range(path) < .87, 'Implausible wrist excursion')
      }
      // As it passes the shoulder in profile the paw must take two
      // distinct routes. Swing low on the way out, fold high and wide
      // on the return. Check both sides across complete cycles.
      for (const path of paws) {
        const front = [], back = []
        for (let i = 1; i < path.length; i++) {
          const prev = path[i - 1], hand = path[i]
          if (prev.z < 0 && hand.z >= 0) front.push({ ...hand, time: i * dt })
          if (prev.z >= 0 && hand.z < 0) back.push(hand)
        }
        check(front.length >= 3 && back.length >= 3, 'Incomplete hand cycles')
        const height = Math.min(...back.map(p => p.y)) - Math.max(...front.map(p => p.y))
        const width = Math.min(...back.map(p => p.out)) - Math.max(...front.map(p => p.out))
        check(height > .07 && width > .12, 'The hand retraced its forward swing')
        if (speed === stride.walkSpeed) {
          for (let i = 1; i < front.length; i++) {
            const period = front[i].time - front[i - 1].time
            check(period > .51 && period < .61, 'Unexpected hand swing period ' + period)
          }
        }
      }
      const arc = Math.min(...reach.map(range))
      if (!walkArc) walkArc = arc
      else check(arc > walkArc + .065 && arc > results.at(-1).arc, 'Faster gait lost its arm swing')
      // A compensating pitch can keep the muzzle fixed while the pelvis bobs.
      check(range(pitch) > .085 && range(pitch) < .31, 'Missing or excessive head pitch')
      check(range(muzzle) > .066 && range(muzzle) < .24, 'Muzzle height locked or unstable')
      results.push({ speed, span, steps, coverage, drift, correlation, counterTurn, arc, nod: range(pitch), bob: range(muzzle) })
    }
    // The torso and the two soles can hit the floor on different ticks.
    // Reuse the same pins through take-off, compression and recovery.
    for (const action of ['jump', 'roll', 'drop']) {
      check(sim.trigger(action), 'Cannot start ' + action)
      let drift = 0, placement = 0
      for (let i = 0; i < (action === 'drop' ? 160 : 80); i++) {
        time += dt
        sim.advance(action === 'drop' ? 0 : 6.12 * dt, dt, 0, stride, time, true)
        if (action === 'drop' && sim.query().down && i % 8 === 0) {
          // Check the rendered fur on impact, including strands missed
          // by the sparse samples used during regular locomotion.
          root.updateMatrixWorld(true)
          let lowest = Infinity
          for (let j = 0; j < position.count; ++j) {
            const tip = plushSurface.getX(j)
            if (tip <= 1 || tip >= 1.5) continue
            skin.getVertexPosition(j, v).applyMatrix4(skin.matrixWorld)
            lowest = Math.min(lowest, v.y)
          }
          check(lowest >= -1e-5, 'Fur below ground during recovery at frame ' + i + ' / ' + lowest)
        }
        if (action !== 'drop') {
          for (const { pad, foot } of sim.body.arms) {
            check(pad.p.distanceTo(foot.p) > .273, 'Paw folded through ankle during ' + action)
          }
        }
        drift = Math.max(drift, socketError())
        sides.forEach(({ ankle }, k) => {
          // Bone labels are anatomical. The planner orders right before left.
          placement = Math.max(placement, ankle.getWorldPosition(v).distanceTo(puppet.pads[1 - k]))
          // In pelvis space each sole should clear the centreline by
          // at least half its socket offset, even with the motors off.
          const lateral = hip.worldToLocal(ankle.getWorldPosition(v)).x
          check(lateral / pins[k].x > 0.5, action + ' folded an ankle across the belly')
        })
      }
      check(drift < 1e-5, action + ' separated the hip socket by ' + drift)
      check(placement < 1e-5, action + ' detached the foot from its contact by ' + placement)
      check(!sim.query().down && !sim.query().action, 'Unfinished ' + action)
      results.push({ action, drift, placement })
    }
    // Reorient the controller while the body is still on the ground.
    // The two paws must not swap sides as the pelvis catches up.
    check(sim.trigger('drop'), 'Cannot fall again')
    let clearance = Infinity
    for (let i = 0; i < 160; i++) {
      time += dt
      if (i === 48) stride.facing = Math.PI * .94
      sim.advance(0, dt, 0, stride, time, true)
      root.rotation.y = stride.facing
      const [left, right] = sides.map(({ ankle }) => hip.worldToLocal(ankle.getWorldPosition(v)).x)
      clearance = Math.min(clearance, left, -right)
    }
    check(clearance > .095 && !sim.query().down, 'Crossed feet or unfinished recovery after turning ' + clearance)
    results.push({ action: 'turn while down', clearance })

    // Check the actual line of sight from high behind the player. Even
    // a fully bent elbow can leave the pads facing the belly.
    const visiblePads = () => {
      root.updateMatrixWorld(true)
      setPitch(.62)
      const eye = camera.position.clone()
      eye.y += sim.query().height
      root.localToWorld(eye)
      const ray = new T.Raycaster()
      return palmPads.filter(pad => {
        const centre = new T.Vector3()
        for (const i of pad) centre.add(skin.getVertexPosition(i, v))
        centre.divideScalar(pad.size).applyMatrix4(skin.matrixWorld)
        ray.set(eye, v.subVectors(centre, eye).normalize())
        const hit = ray.intersectObject(skin, false)[0]
        return hit && hit.point.distanceTo(centre) < .025
      }).length
    }
    // Measure flexion in 3D. A straight arm pointing at the camera can
    // look just as short as a folded arm in a side view.
    const { arms: limbs, up, right, forward } = sim.body
    const upper = new T.Vector3(), lower = new T.Vector3()
    const tick = speed => {
      time += dt
      sim.advance(speed * dt, dt, 0, stride, time, false)
    }
    for (const speed of [0, stride.walkSpeed, 6.12]) {
      for (let i = 0; i < 60; i++) tick(speed)
      if (!speed) check(visiblePads() === 0, 'Palm pads exposed from behind at rest')
      check(sim.trigger('jump'), 'Cannot jump at speed ' + speed)
      let minFlex = Infinity, maxFlex = 0
      const sweep = limbs.map(() => [])
      const recovered = limbs.map(() => false)
      for (let i = 0; i < 60; i++) {
        tick(speed)
        const { air, height, elapsed } = sim.query()
        if (i + 1 === Math.round(jumpApex / dt)) {
          check(visiblePads() === 4, 'Jumping palm hidden from behind at speed ' + speed)
        }
        // The moving arms resume alternating after impact. Each should
        // extend within the final 150 ms, but not necessarily together.
        if (!air && (i + 1) * dt >= .85) {
          limbs.forEach(({ shoulder, wrist }, j) => {
            if (shoulder.p.distanceTo(wrist.p) > .5) recovered[j] = true
          })
        }
        if (!air) continue
        limbs.forEach(({ shoulder, elbow, wrist, pad }, j) => {
          const palm = v.subVectors(pad.p, shoulder.p)
          sweep[j].push(palm.dot(forward))
          if (elapsed > jumpApex) check(palm.dot(up) > -.29, 'Paw dropped before landing')
          if (height < .94) return
          upper.subVectors(elbow.p, shoulder.p)
          lower.subVectors(wrist.p, elbow.p)
          const flex = upper.angleTo(lower)
          minFlex = Math.min(minFlex, flex)
          maxFlex = Math.max(maxFlex, flex)
          check(upper.dot(up) > 0 && lower.dot(up) < -.12, 'Elbow did not lead the hanging wrist')
          check(palm.dot(up) > -.32 && Math.abs(palm.dot(right)) < .4, 'Jumping paw too low or wide')
        })
      }
      check(minFlex > 1.5 && maxFlex < 2.35, 'Missing or excessive elbow bend at the apex')
      for (const path of sweep) {
        check(range(path) > .11, 'Hand locked to shoulder in flight')
        // With no running swing, the paw starts forward, trails the
        // shoulder near the apex and swings forward again on descent.
        if (!speed) {
          const back = Math.min(...path)
          check(back < -.03 && path[0] > back + .1 && path.at(-1) > back + .08, 'Missing return swing')
        }
      }
      check(recovered.every(Boolean), 'A hand stayed folded after landing at speed ' + speed)
      if (!speed) check(limbs.every(({ shoulder, wrist }) => shoulder.p.distanceTo(wrist.p) > .5),
        'Arms did not settle after a standing jump')
      results.push({ action: 'jump arms', speed, minFlex, maxFlex })
    }
    // Dropping at the apex must release both the bend and the twist gradually.
    check(sim.trigger('jump'), 'Cannot jump before release')
    for (let i = 0; i < Math.round(jumpApex / dt); i++) tick(6.12)
    const palms = limbs.map(({ pad }) => pad.p.clone())
    const rotations = sides.map(({ wrist }) => wrist.getWorldQuaternion(new T.Quaternion()))
    check(sim.trigger('drop'), 'Cannot release in flight')
    tick(0)
    check(limbs.every(({ pad }, i) => pad.p.distanceTo(palms[i]) < .14), 'Paw snapped on mid-air release')
    const after = new T.Quaternion()
    check(sides.every(({ wrist }, i) => wrist.getWorldQuaternion(after).angleTo(rotations[i]) < .5),
      'Wrist snapped back on mid-air release')
    // Releasing a roll can land the player on one ear. The shared skin
    // may bend and compress, but the ear pivots must stay in skull space.
    const ears = ['L', 'R'].map(s => root.getObjectByName('ear.' + s))
    const sockets = ears.map(ear => ear.position.clone())
    for (let i = 0; i < 160; ++i) tick(0)
    for (let i = 0; i < 70; ++i) tick(6.12)
    check(sim.trigger('roll'), 'Cannot begin roll')
    for (let i = 0; i < 18; ++i) tick(6.12)
    check(sim.trigger('drop'), 'Cannot release a roll')
    let compression = 0, lowest = Infinity
    for (let i = 0; i < 150; ++i) {
      tick(0)
      ears.forEach((ear, j) => {
        check(ear.position.distanceTo(sockets[j]) < 1e-6, 'Ear root slipped on impact')
        compression = Math.max(compression, 1 - ear.scale.y)
      })
      if (ears.some(ear => ear.scale.y < .999)) {
        root.updateMatrixWorld(true)
        for (const i of scalp) lowest = Math.min(lowest, skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld).y)
      }
    }
    check(compression > .03 && compression < .4, 'Missing or excessive ear compression')
    check(lowest >= -1e-5, 'Head went below the floor during a roll ' + lowest)
    check(ears.every(ear => Math.abs(ear.scale.y - 1) < 1e-6), 'Ear stayed squashed after recovery')
    results.push({ action: 'released roll', compression, lowest })
    return results
  })
