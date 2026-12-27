// Run against Vite. Check the final instanced geometry, including the direction
// of the actual lenses on both sides of each road.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { roadMargin, floorHeight } = await import('/src/binhai3d/roads.ts')
    const { Matrix4, Vector3 } = await import('/node_modules/three/build/three.module.js')
    const m = new Model(true, undefined, true)
    try {
      buildAxis(m)
      buildings(m)
      garden(m, ground(m))
      m.finish()
      const bases = m.obstacles.filter((o) => o.w === 0.45 && o.d === 0.45 && o.h === 4.4)
      const lights = m.scene.children.filter((o) => o.userData.surface?.startsWith('streetlight:'))
      const counts = {}
      const transform = new Matrix4()
      const a = new Vector3(),
        b = new Vector3(),
        c = new Vector3(),
        n = new Vector3()
      const onCampus = ['lantern', 'garden', 'street']
      for (const mesh of lights) {
        const kind = mesh.userData.surface.split(':')[1]
        if (
          !mesh.isInstancedMesh ||
          !mesh.material.vertexColors ||
          !mesh.castShadow ||
          !mesh.receiveShadow ||
          counts[kind]
        )
          throw Error('Unexpected streetlight batch ' + kind)
        counts[kind] = mesh.count
        const {
          attributes: { position, normal, color },
          index,
        } = mesh.geometry
        // A reversed bend or a lathe with the wrong winding disappears from one side.
        for (let i = 0; i < index.count; i += 3) {
          const j = index.getX(i)
          a.fromBufferAttribute(position, j)
          b.fromBufferAttribute(position, index.getX(i + 1)).sub(a)
          c.fromBufferAttribute(position, index.getX(i + 2)).sub(a)
          n.fromBufferAttribute(normal, j)
          if (!(b.cross(c).normalize().dot(n) > 0.15)) throw Error(kind + ' inverted face ' + i / 3)
        }
        // Use the centre of the main pale diffuser, not a nominal arm length.
        let lens = 0,
          samples = 0
        const road = ['street', 'avenue', 'boulevard'].includes(kind)
        if (road) {
          for (let i = 0; i < position.count; i++) {
            if (position.getX(i) > 1 && normal.getY(i) < -0.7 && color.getX(i) > 0.8) {
              lens += position.getX(i)
              samples++
            }
          }
          if (!samples) throw Error('Missing lens on ' + kind)
          lens /= samples
        }
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, transform)
          const { x, z } = a.setFromMatrixPosition(transform)
          if (onCampus.includes(kind)) {
            const idx = bases.findIndex((o) => Math.hypot(x - o.x, z - o.z) < 0.001)
            if (idx < 0) throw Error('Unmatched lamp ' + [x, z])
            bases.splice(idx, 1)
          }
          if (road) {
            const head = b.set(lens, 0, 0).applyMatrix4(transform)
            const margin = roadMargin(head.x, head.z)
            if (!(margin < 0 && margin < roadMargin(x, z)))
              throw Error(kind + ' head misses road at ' + [x, z, margin, roadMargin(x, z), lens])
          }
        }
      }
      if (bases.length || ![...onCampus, 'shore', 'avenue', 'boulevard'].every((kind) => counts[kind] > 0))
        throw Error('Missing fixtures ' + JSON.stringify({ counts, bases }))
      const cloth = m.scene.children.find((o) => o.userData.surface === 'book-banner').geometry.attributes
        .position
      const flags = new Set()
      let clearance = Infinity
      for (let i = 0; i < cloth.count; i++) {
        const { x, y, z } = a.fromBufferAttribute(cloth, i)
        clearance = Math.min(clearance, y - floorHeight(x, z))
        if (Math.abs(x) < 7.4) throw Error('Banner facing traffic')
        flags.add([Math.sign(x), Math.round(z)].join())
      }
      if (flags.size !== 4 || clearance < 2.6) throw Error('Check flags ' + [flags.size, clearance])
      return { counts, banners: flags.size, clearance }
    } finally {
      m.dispose()
    }
  })
