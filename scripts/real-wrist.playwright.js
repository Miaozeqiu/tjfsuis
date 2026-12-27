// The wrist problem is easiest to miss from the player camera. Sample the
// deformed glove itself in sleeve space, including frames below the screen.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const { loadField } = await import('/src/real3d/kit/rack.ts')
    const { competition } = await import('/src/real3d/kit/competition.ts')
    const { arms } = await import('/src/real3d/kit/arms.ts')
    const { choreography } = await import('/src/real3d/kit/motion.ts')
    const { belt } = await import('/src/real3d/strafe.ts')
    let frames = 0,
      worst = 0,
      calls = 0,
      peakBend = 0,
      bladeChecks = 0,
      minOverlap = Infinity,
      radialMargin = Infinity
    const assert = (flag, msg) => {
      if (!flag) throw Error(msg)
    }
    for (const mode of ['cod', 'cs2']) {
      const kit = await loadField(mode)
      const scene = kit.hand.clone(false),
        rig = kit.hand.clone(false)
      scene.add(rig)
      const camera = { updateProjectionMatrix() {} }
      const magazine = kit.hand.clone(false)
      const place = mode === 'cod' ? arms(scene, kit, magazine) : undefined
      const animate = mode === 'cs2' ? competition(scene, rig, camera, kit) : choreography(rig, camera)
      const samples = ['rear', 'support'].map(side => {
        const wrist = scene.getObjectByName(side + '-glove')
        const glove = wrist.getObjectByProperty('isSkinnedMesh', true)
        const cloth = scene.getObjectByName(side + '-sleeve')
        const lower = cloth.skeleton.bones[0]
        const cuff = glove.skeleton.bones.findIndex(b => b.name === 'Cuff')
        assert(cuff > 0 && glove.skeleton.bones[cuff].parent === lower, 'Cuff independent of sleeve')
        const { skinIndex, skinWeight } = glove.geometry.attributes
        const q = wrist.position.clone(),
          a = q.clone(),
          b = q.clone()
        const ring = []
        for (let i = 0; i < skinIndex.count; i++) {
          if (skinIndex.getX(i) === cuff && skinWeight.getX(i) > 0.99999) ring.push(i)
        }
        assert(ring.length >= 64, 'Too few vertices tied to sleeve')
        // Divide the actual seam into sectors. Measure from the first
        // row of the sleeve to the farthest covered point on the cuff.
        const ids = [],
          inset = q.clone()
        const local = (mesh, index, out) => {
          mesh.getVertexPosition(index, out).applyMatrix4(mesh.matrixWorld)
          return lower.worldToLocal(out)
        }
        function selectSeam() {
          const depth = Array(16).fill(-Infinity)
          for (const id of ring) {
            local(glove, id, q)
            const sector = (16 + Math.round((Math.atan2(q.y - 0.15, q.x) * 8) / Math.PI)) % 16
            if (q.z > depth[sector]) {
              depth[sector] = q.z
              ids[sector] = id
            }
          }
          assert(depth.every(Number.isFinite), 'Uncovered cuff sector')
        }
        const rest = []
        return () => {
          a.set(0, 0, 1).applyQuaternion(wrist.quaternion)
          b.set(0, 0, 1).applyQuaternion(lower.quaternion)
          peakBend = Math.max(peakBend, (a.angleTo(b) * 180) / Math.PI)
          if (!ids.length) selectSeam()
          for (const [i, index] of ids.entries()) {
            local(glove, index, q)
            local(cloth, 4 * i, inset)
            minOverlap = Math.min(minOverlap, q.z - inset.z)
            radialMargin = Math.min(
              radialMargin,
              Math.hypot(q.x, q.y - 0.15) - Math.hypot(inset.x, inset.y - 0.15),
            )
            assert(
              minOverlap > 1.25 && radialMargin > 0.15,
              'Exposed wrist in ' + mode + ' / ' + side + ' overlap ' + minOverlap + ' margin ' + radialMargin,
            )
            if (!rest[i]) rest[i] = q.clone()
            worst = Math.max(worst, q.distanceTo(rest[i]))
            assert(Number.isFinite(worst) && worst < 0.002, 'Cuff drift ' + worst + ' in ' + mode + ' / ' + side)
            calls++
          }
        }
      })
      const w = new FirstPerson()
      w.reset(mode)
      for (const aspect of [1.78, 1, 0.46]) {
        for (const item of mode === 'cod' ? ['HK416', 'MP9'] : belt) {
          let still
          if (mode === 'cod') w.weapon = item
          else w.match.item = item
          const keys = mode === 'cod' ? ['inspect', 'aim', 'burst', 'slide', 'swap'] : ['static']
          for (const key of keys) {
            for (let step = 0; step <= 60; step++) {
              if (mode === 'cod') w[key] = step / 60
              else {
                w.action(step % 2 ? 'inspect' : 'reload', 0)
                w.match.advance(1 / 60, ['run', 'walk', 'jump', 'crouch', 'idle'][step % 5])
                w.gazeX = step / 12
                w.gazeY = -step / 17
                w.crouch = step / 60
              }
              w.phase = step * 0.24
              w.run = w.stride = key === 'burst' ? 1 : 0
              const result = animate(w, aspect, false, 1000 + step * 16, 0)
              if (place) place(rig, item, w.inspect, w.burst, w.phase, result.blend, result.narrow)
              scene.updateMatrixWorld(true)
              if (mode === 'cs2') {
                const matrices = [
                  rig,
                  ...['rear-glove', 'support-glove', 'blade', 'free-handle', 'rifle-magazine', 'slide'].map(n =>
                    scene.getObjectByName(n),
                  ),
                ].flatMap(o => o.matrixWorld.toArray())
                if (!still) still = matrices
                assert(
                  matrices.every((v, i) => Math.abs(v - still[i]) < 1e-8),
                  'Hand or equipment moved without a clip',
                )
              }
              for (const sample of samples) sample()
              frames++
            }
            if (mode === 'cod') w[key] = 0
          }
        }
      }
      if (mode === 'cs2') {
        const glove = scene.getObjectByName('rear-glove').getObjectByProperty('isSkinnedMesh', true)
        const blade = scene.getObjectByName('blade')
        const transform = blade.matrixWorld.clone(),
          p = rig.position.clone()
        // A guard volume enclosing the exposed grind (exclude the pivot).
        // This tests the animated skin in blade space, independent of FOV.
        w.match.item = belt[2]
        for (const aspect of [1.78, 1, 0.46]) {
          for (const side of [true, false]) {
            w.preview = { left: 0, top: 0, side }
            animate(w, aspect)
            scene.updateMatrixWorld(true)
            transform.copy(blade.matrixWorld).invert().multiply(glove.matrixWorld)
            for (let v = 0; v < glove.geometry.attributes.position.count; v++) {
              glove.getVertexPosition(v, p).applyMatrix4(transform)
              if (Math.abs(p.x) < 0.21 && p.y > 1.1 && p.y < 11.81 && p.z > -1.27 && p.z < 1.12)
                throw Error('Blade through glove at aspect ' + aspect + ' side ' + side)
            }
            bladeChecks++
          }
        }
      }
      kit.dispose()
    }
    assert(peakBend < 90, 'Wrist overextended at ' + peakBend)
    return { frames, vertices: calls, bladeChecks, maxDrift: worst, peakBend, minOverlap, radialMargin }
  })
