// Exercise the exact exported skeleton and mesh, without depending on what
// happens to be visible inside the first-person crop at a given instant.
async page =>
  page.evaluate(async () => {
    const { loadProjectRig, projectURL } = await import('/src/real3d/kit/projectRig.ts')
    if (!projectURL) return { available: false }
    const { cuffContact } = await import('/scripts/cuff-contact.mjs')
    const { belt, Strafe } = await import('/src/real3d/strafe.ts')
    const { weapons, arsenalURL } = await import('/src/real3d/arsenal.ts')
    const assert = (value, message) => {
      if (!value) throw Error(message)
    }
    const rig = await loadProjectRig(projectURL)
    const w = new Strafe()
    const camera = { updateProjectionMatrix() {} }
    const root = rig.scene
    const metal = rig.effects?.scene.getObjectByName('spent-casing')?.material
    assert(metal?.map && metal.normalMap && metal.roughnessMap && metal.aoMap, 'Missing casing surfaces')
    const hands = root.getObjectByName('view_hands')
    const find = name => root.getObjectByName(name)
    const skin = hands.getObjectByProperty('isSkinnedMesh', true)
    const vec = () => root.position.clone().setScalar(0)
    const arm = hands.children.find(o => o.material?.name.startsWith('bare_arm'))
    const glove = hands.children.find(o => o.material?.name === 'glove_fingerless')
    const bindPosition = bone =>
      vec().setFromMatrixPosition(
        skin.skeleton.boneInverses[skin.skeleton.bones.indexOf(bone)].clone().invert(),
      )
    const wrists = ['L', 'R'].map(side => {
      const bone = skin.skeleton.getBoneByName('hand_' + side)
      assert(bone.parent.name === 'arm_lower_' + side, 'Broken wrist chain ' + side)
      const wrist = bindPosition(bone)
      const length = wrist.distanceTo(bindPosition(bone.parent)) * root.scale.x
      const contact = glove ? cuffContact(arm, glove, wrist) : undefined
      const middle = find('arm_lower_' + side + '_TWIST')
      const cuff = find('arm_lower_' + side + '_TWIST1')
      const bind = bone.quaternion.clone().invert()
      const delta = bind.clone()
      const half = bind.clone()
      function checkRoll(clip, time) {
        delta.multiplyQuaternions(bone.quaternion, bind).premultiply(half.copy(cuff.quaternion).invert())
        const double = half.copy(middle.quaternion).multiply(middle.quaternion)
        const residual = Math.abs(delta.x) + Math.abs(cuff.quaternion.y) + Math.abs(cuff.quaternion.z)
        assert(residual < 0.00001, 'Wrist roll left in the glove ' + clip + ' ' + side + ' ' + time)
        assert(double.angleTo(cuff.quaternion) < 0.001, 'Uneven roll along forearm ' + side)
        if (side === 'R' && clip === 'idle1_butterfly') {
          const angle = (Math.abs(2 * Math.atan2(cuff.quaternion.x, cuff.quaternion.w)) * 180) / Math.PI
          assert(angle > 78 && angle < 82, 'Twisted full-finger cuff in butterfly idle')
        }
      }
      return { bone, length, contact, checkRoll }
    })
    const uniformContacts = []
    for (const name of ['hands_bureau', 'hands_field', 'hands_diver', 'hands_full']) {
      const outfit = find(name)
      if (!outfit) continue
      const forearm = outfit.children.find(o => o.material?.name.startsWith('bare_arm'))
      const fingers = outfit.children.find(o => o.material?.name.startsWith('glove_'))
      for (const { bone } of wrists) {
        const sk = forearm.skeleton
        const index = sk.bones.indexOf(bone)
        assert(index >= 0 && fingers.skeleton.bones.includes(bone), name + ' missing ' + bone.name)
        const wrist = vec().setFromMatrixPosition(sk.boneInverses[index].clone().invert())
        uniformContacts.push({ name: name + ' ' + bone.name, test: cuffContact(forearm, fingers, wrist) })
      }
    }
    const a = vec(),
      b = vec(),
      origin = vec()
    let frames = 0,
      clips = 0,
      channels = 0,
      contacts = 0,
      maxLengthError = 0,
      magTravel = 0,
      bladeAngle = 0
    try {
      // Keep the same pair of arms across replacements. Rebinding the
      // unkeyed roll bones in the previous weapon's pose compounds the twist.
      const replacements = ['m4a4', 'm4a1_silencer', 'awp', 'm4a4']
        .filter(key => arsenalURL(key + '.glb'))
        .map(key => weapons.find(w => w.key === key).id)
      const { signal } = new AbortController()
      for (const id of [...belt.keys(), ...replacements]) {
        const slot = weapons[id].slot
        const item = belt[slot]
        const extra = id >= belt.length
        const data = extra ? (await rig.prepareWeapon(id, signal)).apply() : rig.forItem(item)
        const { choices, timing, variants, clips: table } = data
        const weapon = find(extra ? 'armory' + id + '_mount' : item)
        assert(weapon.parent === find('wpn'), 'Equipment is detached')
        w.equip(id, data.profile)
        w.drawEquipped(item)
        w.tracks.set(item, timing)
        w.variants.set(item, variants)
        const mag = find('slot' + slot + '_clip')
        const blade = find('slot2_blade')
        for (const { motion, variant, duration } of choices) {
          w.play(motion, variant)
          const clip = table[motion][variant]
          clips++
          channels += clip.tracks.length
          const times = clip.tracks.reduce((r, t) => (t.times.length > r.length ? t.times : r), [])
          assert(clip.duration === duration && times.length, 'Bad time range')
          for (const t of times) {
            w.seconds = t
            rig.draw(w, camera, 1.6)
            root.updateMatrixWorld(true)
            assert(weapon.visible && belt.filter(id => find(id).visible).length === (extra ? 0 : 1), 'Mixed slots')
            for (const { bone, length, contact, checkRoll } of wrists) {
              checkRoll(clip.name, t)
              const actual = bone.getWorldPosition(a).distanceTo(bone.parent.getWorldPosition(b))
              maxLengthError = Math.max(maxLengthError, Math.abs(actual - length))
              if (contact) {
                assert(contact(), 'Detached ' + bone.name + ' during ' + clip.name + ' at ' + t)
                contacts++
              }
            }
            for (const { name, test } of uniformContacts) {
              assert(test(), 'Detached ' + name + ' during ' + clip.name + ' at ' + t)
            }
            if (!extra && motion === 'reload') {
              if (t === 0) origin.copy(mag.position)
              magTravel = Math.max(magTravel, mag.position.distanceTo(origin))
            }
            if (slot === 2 && motion === 'inspect')
              bladeAngle = Math.max(bladeAngle, Math.abs(blade.quaternion.y))
            assert(root.getObjectByName('wpn').matrixWorld.elements.every(Number.isFinite), 'Non-finite wpn')
            frames++
          }
        }
        if (id === belt.length - 1)
          assert(clips >= 32 && frames >= 2732 && channels >= 4070, 'Missing project takes')
      }
      assert(maxLengthError < 0.02, 'Broken forearm ' + maxLengthError)
      if (glove) assert(contacts === 2 * frames, 'Incomplete wrist checks')
      assert(magTravel > 0.15 && bladeAngle > 0.6, 'Equipment track did not move')
      return {
        replacements,
        frames,
        clips,
        channels,
        contacts,
        uniformContacts: uniformContacts.length * frames,
        maxLengthErrorMm: maxLengthError * 10,
        magTravel,
        bladeAngle,
      }
    } finally {
      rig.dispose()
    }
  })
