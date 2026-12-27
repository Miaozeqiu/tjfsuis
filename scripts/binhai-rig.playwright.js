// Run on a local Vite /game page. Exercise the actual vertices as well as control transforms.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const { Stride } = await import('/src/binhai3d/stride.ts')
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    const position = new T.Vector3()
    const result = []
    for (const kind of ['capy', 'bunny', 'panda', 'otter']) {
      const template = student(kind, new T.MeshLambertMaterial({ vertexColors: true }))
      const root = template.clone(),
        copy = template.clone()
      const puppet = rig(root, kind)
      rig(copy, kind)
      let draws = 0
      root.traverse((o) => {
        if (o.isMesh) draws++
      })
      const skin = root.getObjectByName('plush-' + kind)
      const other = copy.getObjectByName('plush-' + kind)
      check(draws === 1 && skin?.isSkinnedMesh, 'expected one animated mesh for ' + kind)
      check(skin.geometry === other.geometry, 'duplicate body buffers')
      check(
        skin.skeleton !== other.skeleton && skin.skeleton.bones[0] !== other.skeleton.bones[0],
        'shared pose',
      )
      const { skinIndex: ids, skinWeight: w, position: pos } = skin.geometry.attributes
      let flexible = 0
      const moving = new Set()
      for (let i = 0; i < pos.count; i++) {
        const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
        check(Math.abs(sum - 1) < 1e-6, 'weight sum')
        // The continuous shell can share up to four joints. The knee
        // and pad are in the distal slots, never assume a two-bone seam.
        const shared = []
        for (let slot = 0; slot < 4; ++slot) {
          if (w.getComponent(i, slot) > .05) shared.push(skin.skeleton.bones[ids.getComponent(i, slot)].name)
        }
        if (shared.length > 1) {
          flexible++
          for (const name of shared) moving.add(name)
        }
      }
      for (const joint of [
        'pelvis',
        'tail.tip',
        ...(template.children[0].children[4].isMesh ? ['scarf.tip'] : []),
        'knee.L',
        'toes.R',
        'elbow.R',
        'ear.tip.R',
        'wrist.L',
        'muzzle',
        'brow.L',
        'brow.R',
      ])
        check(moving.has(joint), 'unpainted ' + joint)
      const mask = skin.geometry.getAttribute('plushSurface')
      check(mask.count === pos.count, 'lost surface mask')
      const drawn = new Set(skin.geometry.index.array)
      let probes = 0
      for (let i = 0; i < mask.count; i++) {
        const surface = mask.getX(i)
        if (surface <= 1 || surface >= 1.5) continue
        check(!drawn.has(i), 'contact probe rendered as hair ' + kind)
        probes++
      }
      check(probes > 100, 'missing skinned contact samples ' + kind)
      root.updateMatrixWorld(true)
      const camera = new T.PerspectiveCamera(35, 1, 0.1, 200)
      const ranges = [5, 15, 60].map((distance) => {
        camera.position.z = distance
        camera.updateMatrixWorld(true)
        skin.onBeforeRender({ domElement: { height: 700 } }, null, camera)
        const count = Math.min(skin.geometry.drawRange.count, skin.geometry.index.count)
        skin.onAfterRender()
        check(other.geometry.drawRange.count === Infinity, 'shared draw range')
        return count
      })
      // Only the instanced coat changes with distance. The plain rig
      // must have a complete, invariant skin at every zoom level.
      check(ranges.every((n) => n === skin.geometry.index.count && n > 0), 'partial skin ' + ranges)
      check(puppet.query().action === undefined, 'unexpected action')
      const ankle = root.getObjectByName('ankle.L')
      const dt = 1 / 60
      const chest = root.getObjectByName('chest')
      let width = 0,
        lean = 0,
        walkLean = 0,
        stopLean = 0
      let minimum = Infinity,
        sliding = 0,
        locked = 0,
        last,
        phase,
        owner
      for (let i = 0; i < 288; i++) {
        const speed = i < 84 ? 2.66 : i < 164 ? 6.12 : 0
        if (i === 164) {
          check(puppet.trigger('jump') && !puppet.trigger('roll'), 'action overlap')
          check(puppet.query().action === 'jump', 'incorrect state')
        }
        if (i === 222) puppet.trigger('roll')
        root.position.z += speed * dt
        puppet.advance(speed * dt, dt, 0)
        puppet.pose(i * dt, dt, 0, false, false)
        root.updateMatrixWorld(true)
        if (i > 35 && i < 84) {
          width = Math.max(width, Math.abs(chest.position.x))
          walkLean = Math.max(walkLean, chest.rotation.x)
        }
        if (i > 119 && i < 164) lean = Math.max(lean, chest.rotation.x)
        const p = ankle.getWorldPosition(position)
        if (Math.abs(p.y - 0.135) < 0.00001 && ((i > 35 && i < 84) || (i > 119 && i < 164))) {
          if (last !== undefined) {
            locked++
            sliding = Math.max(sliding, Math.abs(p.z - last))
          }
          last = p.z
        } else last = undefined
        // Sample through the actual weighted surface, including whiskers,
        // fur tips and toes, throughout running, jumping and somersault.
        for (let k = i % 61; k < pos.count; k += 61) {
          skin.getVertexPosition(k, position).applyMatrix4(skin.matrixWorld)
          if (position.y < minimum) {
            minimum = position.y
            phase = i
            owner = skin.skeleton.bones[ids.getX(k)].name
          }
        }
      }
      check(locked > 20 && sliding < 0.001, 'sliding ' + kind + ' ' + sliding)
      check(
        Number.isFinite(minimum) && minimum > -0.001,
        'buried ' + kind + ' ' + owner + ' ' + minimum + ' @' + phase,
      )
      // Propel the actor round a bend, brake, and check the actual paw
      // surface on the loaded side. This catches wrist / terrain clipping
      // that a test of the ankle controls alone would miss.
      const wrists = new Set(['wrist.R', 'wrist.L'])
      const wristPoints = []
      for (let k = 0; k < pos.count; k += 11) {
        for (let slot = 0; slot < 4; ++slot)
          if (w.getComponent(k, slot) > .5 && wrists.has(skin.skeleton.bones[ids.getComponent(k, slot)].name))
            wristPoints.push(k)
      }
      check(wristPoints.length > 20, 'insufficient paw samples')
      let clearance = Infinity
      for (let i = 0; i < 114; i++) {
        puppet.advance((i < 75 ? 6.12 : 0) * dt, dt, 0, {
          turnRate: i < 34 ? 2.45 : 0,
          braking: i >= 75 && i < 82 ? 1 : 0,
        })
        puppet.pose(i * dt, dt, 0, false, false)
        if (i >= 75) stopLean = Math.min(stopLean, chest.rotation.x)
        root.rotation.y += i < 34 ? 2.45 * dt : 0
        if (i < 75) root.translateZ(dt * 6.12)
        root.updateMatrixWorld(true)
        for (const k of wristPoints) {
          skin.getVertexPosition(k, position).applyMatrix4(skin.matrixWorld)
          clearance = Math.min(clearance, position.y)
        }
      }
      check(
        width > 0.088 && lean > walkLean + 0.24 && stopLean < -0.07,
        'weight shift ' + [width, lean, walkLean, stopLean],
      )
      check(clearance > 0, 'paw through ground ' + kind + ' ' + clearance)
      // Use the real acceleration curve, model scale and yaw changes. A
      // constant speed check alone misses sliding during starts and stops.
      const scale = { capy: 1.06, bunny: 0.94, panda: 1, otter: 0.91 }[kind]
      const feet = [ankle, root.getObjectByName('ankle.R')]
      const drive = new Stride()
      for (const fps of [30, 60]) {
        const dt = 1 / fps
        const location = [0, 0]
        const grounded = [null, null]
        let time = 0,
          slip = 0,
          contacts = 0
        root.scale.setScalar(scale)
        root.rotation.y = 0
        root.position.set(0, 0, 0)
        puppet.reset()
        drive.reset(0, kind)
        function move(seconds, x = 0, z = 0) {
          let strikes = 0
          for (let i = 0; i < Math.round(seconds * fps); i++) {
            drive.move(location, [x, z], dt, () => true)
            const dx = location[0] - root.position.x,
              dz = location[1] - root.position.z
            const distance = Math.hypot(dx, dz)
            const angle = distance ? Math.atan2(dx, dz) - drive.facing : 0
            puppet.advance(distance / scale, dt, Math.atan2(Math.sin(angle), Math.cos(angle)), drive)
            root.rotation.y = drive.facing
            root.position.set(location[0], 0, location[1])
            time += dt
            puppet.pose(time, dt, 0, false, false)
            if (puppet.query().contact) strikes++
            for (const [side, foot] of feet.entries()) {
              const p = foot.getWorldPosition(new T.Vector3())
              const down = Math.abs(p.y - 0.135 * scale) < 1e-5
              const prev = grounded[side]
              if (down && prev) {
                contacts++
                slip = Math.max(slip, Math.hypot(p.x - prev.x, p.z - prev.z))
              }
              grounded[side] = down ? p : null
            }
          }
          return strikes
        }
        move(0.8, 0, 2.66)
        move(0.9, 0, 6.12)
        move(0.6)
        check(grounded.every(Boolean), 'sprint stop ' + kind)
        move(0.1, 0, 2.66)
        move(0.1)
        check(move(2.8, 0, 0.35) >= 3, 'slow steps ' + kind)
        move(0.6, 2.66)
        move(0.9, -2.66)
        move(0.6)
        check(grounded.every(Boolean), 'turn stop ' + kind)
        check(contacts > fps && slip < 0.002, 'plant ' + [kind, fps, slip, contacts])
      }
      // Launch from both sides of the stride and from the passing
      // poses. At contact the same leading foot must take the weight.
      const leads = new Set()
      root.rotation.y = 0
      root.scale.setScalar(1)
      root.position.set(0, 0, 0)
      for (let initial = 0; initial < 46; initial++) {
        const dt = 1 / 240
        puppet.reset()
        let lead
        for (let i = -210 - 4 * initial; i < 173; i++) {
          if (i === 0) puppet.trigger('jump')
          puppet.advance(5.87 * dt, dt, 0)
          puppet.pose(i * dt, dt, 0, false, false)
          if (i !== 28 && i !== 95 && i < 163) continue
          const [a, b] = puppet.pads
          const distance = a.z - b.z
          if (i === 95) {
            check(Math.abs(distance) > 0.54, 'lost running silhouette')
            lead = Math.sign(distance)
            leads.add(lead)
          } else {
            check(Math.abs(Math.min(a.y, b.y) - 0.135) < 0.013, 'missing contact ' + [kind, initial, i])
            if (i === 163) check(lead === Math.sign(distance), 'legs swapped before landing')
          }
        }
      }
      check(leads.size === 2, 'always leads with the same foot')
      const item = {
        clearance,
        width,
        lean,
        stopLean,
        kind,
        bones: skin.skeleton.bones.length,
        flexible,
        vertices: pos.count,
        probes,
        ranges,
        locked,
        sliding,
        minimum,
        phase,
        owner,
      }
      result.push(item)
    }
    return result
  })
