// Playwright, against the Vite development server.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { teaching, roundWing } = await import('/src/binhai3d/teaching.ts')
    const { thirdCollege } = await import('/src/binhai3d/thirdCollege.ts')
    const { thirdFaces } = await import('/src/campus/thirdCollege.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      for (const side of [-1, 1]) {
        teaching(model, side)
        roundWing(model, side)
      }
      thirdCollege(model)
      model.finish()
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      // A18 and A26. Check both ends of the deck against its centre, and
      // count the clerestory windows separately from the courtyard arcade.
      const coat = scene.children.find((o) => o.userData.surface === 'third-hall-coat')
      const probe = new T.Raycaster()
      const deck = [
        [77, -63],
        [82, -47],
        [82, -31],
      ].map(([x, z]) => {
        probe.set(new T.Vector3(x, 30, z), new T.Vector3(0, -1, 0))
        const hit = probe.intersectObject(coat)[0]
        const tint = new T.Color()
        coat.getColorAt(hit.instanceId, tint)
        return { y: hit.point.y, grey: tint.b > tint.r }
      })
      if (!deck[0].grey || deck.slice(1).some((p) => p.grey || Math.abs(p.y - deck[0].y) > 0.001))
        throw Error('West hall deck ' + JSON.stringify(deck))
      const frames = scene.getObjectByName('campus-windows')
      const transform = new T.Matrix4()
      const clerestory = [0, 0]
      for (let i = 0; i < frames.count; i++) {
        frames.getMatrixAt(i, transform)
        const p = new T.Vector3().setFromMatrixPosition(transform)
        if (
          p.y > 17 &&
          p.z > -68 &&
          p.z < -26 &&
          Math.abs(Math.abs(p.x - 82) - 9.5) < 0.25 &&
          frames.geometry.attributes.opening.getZ(i) > 0
        )
          clerestory[Number(p.x > 82)]++
      }
      if (clerestory.some((n) => n !== 6)) throw Error('Upper arch count ' + clerestory)
      // B10: the curved wings have straight backs. A point inside the old
      // courtyard cutout must have both roof cover and collision, with a
      // clear lane behind the arcade on each side of the entrance.
      const { contains } = await import('/src/binhai3d/footprint.ts')
      const wing = scene.children.filter((o) => o.userData.surface === 'teaching-deck')
      const blocked = (x, z) => model.obstacles.some((o) => contains(o, x, z, 0.48))
      for (const s of [-1, 1]) {
        for (let z = 127; z <= 138; z++)
          for (let x = 86; x <= 102; x++) {
            probe.set(new T.Vector3(s * x, 15, z), new T.Vector3(0, -1, 0))
            const hit = probe.intersectObjects(wing, false)[0]
            if (!hit || hit.point.y < 8.3 || hit.point.y > 9.4 || !blocked(s * x, z))
              throw Error('Wing roof/collision ' + [s * x, z, hit?.point.y])
          }
        for (let x = 72; x <= 107; x++)
          if (blocked(s * x, 124)) throw Error('Blocked rear lane ' + [s * x, 124])
      }
      const parts = (key) => scene.children.filter((o) => o.name.startsWith('classroom-' + key + '-'))
      const glass = parts('glass')
      const east = scene.getObjectByName('recesses-surveyed-walls-east')
      const brick = east.getObjectByName('brick')
      const third = east.getObjectByName('glass')
      const skin = [
        ...parts('shell'),
        brick,
        ...scene.children.filter(
          (o) =>
            o.userData.surface?.startsWith('box:') ||
            o.userData.surface === 'classroom-tile' ||
            o.userData.surface === 'disc',
        ),
      ]
      let panes = 0,
        entries = 0,
        landings = 0,
        arcs = 0,
        curved = 0,
        inspected = 0
      const ray = new T.Raycaster()
      ray.far = 1.05
      const v = new T.Vector3()
      const sideRooms = [0, 0]
      for (const mesh of [...glass, third]) {
        const { position, normal, room, paneRoom } = mesh.geometry.attributes
        if (!mesh.material.uniforms.roomAtlas?.value || !paneRoom || paneRoom.count !== room.count)
          throw Error('Missing classroom window bindings')
        for (let i = 0; i < position.count; i += 4) {
          const teaching = room.getW(i) >= 0 && room.getX(i) >= 1.24 && room.getY(i) >= 1.64
          if (teaching !== (paneRoom.getZ(i) > 0) || paneRoom.getW(i) >= 2)
            throw Error('Classroom sheet assigned to wrong opening ' + [mesh.name, i])
          const mid = new T.Vector3()
            .fromBufferAttribute(position, i)
            .lerp(v.fromBufferAttribute(position, i + 2), 0.5)
          const n = new T.Vector3().fromBufferAttribute(normal, i)
          const thirdWing = mesh === third
          if (!thirdWing && paneRoom.getZ(i) > 0) {
            if (Math.abs(Math.abs(mid.x - 82) - 9.569) < 0.01 && mid.z < -26 && mid.z > -68) sideRooms[0]++
            if (Math.abs(mid.x - 146.096) < 0.01 && mid.z < 0 && mid.z > -42) sideRooms[1]++
          }
          if (thirdWing && mid.z > 20) throw Error('Arched glazing on second college')
          if (!thirdWing && Math.abs(n.x * n.z) > 0.001) curved++
          if (room.getW(i) === -7) {
            if (paneRoom.getZ(i) || Math.abs(room.getX(i) - 1.72) > 0.001)
              throw Error('Furnished teaching wing end ' + mid.toArray())
            landings++
          }
          if (room.getW(i) === -1) {
            const dir = new T.Vector3(n.z, 0, -n.x)
            for (const y of [0.37, 1.5, 2.94]) {
              ray.set(
                mid.clone().setY(y).addScaledVector(dir, 0.65).addScaledVector(n, 0.81),
                n.clone().negate(),
              )
              const hit = ray.intersectObjects(skin, false)[0]
              if (hit?.distance < 0.805) throw Error('Blocked classroom door ' + mid.toArray())
            }
            entries++
            continue
          }
          panes++
          if (thirdWing && mid.z > 17 && mid.z < 18 && n.z > 0.99 && room.getW(i) > 0) {
            const index = Math.floor(((mid.x - 74) * thirdFaces.south.length) / 72)
            if (thirdFaces.south[index] !== 'a') throw Error('Arch order ' + mid.toArray())
            arcs++
          }
          // Look perpendicular to selected panes, through the recess, then
          // move the ray sideways to locate the actual face of the jamb.
          if (
            thirdWing
              ? mid.z < 17 || n.z < 0.99 || mid.y < 12
              : !(
                  (mid.z > 74 && mid.z < 75 && n.z > 0.99 && mid.y > 4) ||
                  (mid.z > 121 && mid.z < 122 && n.z > 0.99 && mid.y > 4) ||
                  (Math.abs(n.x * n.z) > 0.001 && mid.y > 5)
                )
          )
            continue
          const dir = new T.Vector3(n.z, 0, -n.x)
          ray.set(mid.clone().addScaledVector(n, 0.81).addScaledVector(dir, 0.14), n.clone().negate())
          const pane = ray.intersectObject(mesh, false)[0]
          const hit = ray.intersectObjects(skin, false)[0]
          if (!pane || hit?.distance < pane.distance - 0.002)
            throw Error('Occluded ' + mid.toArray() + ' ' + hit?.object.name)
          ray.ray.origin.addScaledVector(dir, room.getX(i) / 2 - 0.05)
          const jamb = ray.intersectObjects(skin, false)[0]
          if (!jamb || pane.distance - jamb.distance < 0.21) throw Error('Flush ' + mid.toArray())
          inspected++
        }
      }
      if (entries !== 6 || arcs !== 8 || curved !== 36 || inspected < 175 || panes < 900)
        throw Error(JSON.stringify({ panes, arcs, curved, inspected, entries }))
      if (landings !== 32) throw Error('Teaching wing end windows ' + landings)
      if (sideRooms.some(count => count !== 48)) throw Error('Missing third building windows ' + sideRooms)
      const camera = new T.PerspectiveCamera()
      camera.position.set(-115, 3, 81)
      photo.windows.school.update(camera)
      if (!parts('details').some((o) => o.visible)) throw Error('Missing nearby sashes')
      camera.position.set(0, 12, -510)
      photo.windows.school.update(camera)
      if (parts('details').some((o) => o.visible)) throw Error('Remote sashes not culled')
      return { panes, arcs, curved, inspected, entries, landings, clerestory, sideRooms, deck }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
