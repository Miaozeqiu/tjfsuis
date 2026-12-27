// Run in Playwright on the local Vite server.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { apartments } = await import('/src/binhai3d/apartments.ts')
    const { dorms, dormProfile } = await import('/src/campus/binhaiPlan.ts')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      apartments(model, () => {})
      model.finish()
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const parts = (name) => scene.children.filter((o) => o.name.startsWith('residence-' + name + '-'))
      const glass = parts('glass')
      const opaque = parts('shell').concat(parts('frames'))
      const panes = glass.reduce((sum, m) => sum + m.geometry.attributes.position.count / 4, 0)
      const fans = parts('fans').reduce((sum, m) => sum + m.count, 0)
      if (!glass.length || fans < 1000 || panes < 2000) throw Error(JSON.stringify({ fans, panes }))
      const openings = new Set()
      for (const mesh of opaque) {
        const a = mesh.geometry.getAttribute('opening')
        if (!a || a.count !== mesh.count) throw Error('Missing opening data')
        for (let i = 0; i < a.count; i++) {
          if (!a.getW(i)) continue
          const x = a.getX(i),
            z = a.getZ(i),
            y = a.getY(i)
          const p = new T.Vector3().setFromMatrixPosition(
            new T.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16),
          )
          if (
            Math.abs(p.x - x) > a.getW(i) + 0.226 ||
            p.y < y - 0.08 ||
            p.y > y + 3.27 ||
            p.z < z - 1.71 ||
            p.z > z + 0.06
          )
            throw Error('Outside recess ' + JSON.stringify({ x, y, z, p }))
          openings.add([x, y, z].join())
        }
      }
      if (openings.size < 900) throw Error('Balcony count ' + openings.size)
      let checked = 0
      // Shoot just off the central muntin from outside each rear elevation.
      // The pane must be behind the painted wall and open to the camera.
      for (const [id, x, z, w] of dorms) {
        const { floors } = dormProfile(id)
        const pitch = w / Math.round(w / 3.45)
        const u = x + w / 2 - 2.5 * pitch
        const y = (floors - 2) * 3.26 + 1.68
        const cast = (x) => new T.Raycaster(new T.Vector3(x, y, z - 7.65), new T.Vector3(0, 0, 1), 0, 1.2)
        const hit = cast(u).intersectObjects(glass, false)[0]
        const obstruction = cast(u).intersectObjects(opaque, false)[0]
        const side = cast(u + pitch * 0.385).intersectObjects(opaque, false)[0]
        if (
          !hit ||
          hit.face.normal.z > -0.99 ||
          !side ||
          hit.distance - side.distance < 0.14 ||
          obstruction?.distance < hit.distance
        )
          throw Error('Blocked or flat window at ' + id)
        checked++
      }
      const camera = new T.PerspectiveCamera()
      camera.position.set(-105, 3, -304)
      photo.windows.residence.update(camera)
      const close = parts('details').filter((o) => o.visible).length
      camera.position.set(0, 4, 136)
      photo.windows.residence.update(camera)
      if (!close || parts('details').some((o) => o.visible)) throw Error('Detail culling')
      return { checked, panes, fans, close, openings: openings.size }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
