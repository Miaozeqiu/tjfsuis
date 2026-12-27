// Run on the Vite origin. Inspect the assembled geometry, including the
// negative space inside the wheel wells and the parts hidden by the stairs.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { OBB } = await import('/node_modules/three/examples/jsm/math/OBB.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { shuttle } = await import('/src/binhai3d/shuttle.ts')
    const { parkCycles } = await import('/src/binhai3d/cycles.ts')
    const { dormitories } = await import('/src/machang3d/residences.ts')
    const { gym } = await import('/src/machang3d/gym.ts')
    const { height } = await import('/src/machang3d/surface.ts')
    const check = (ok, msg) => {
      if (!ok) throw Error(msg)
    }
    const near = (a, b) => Math.abs(a - b) < 0.0001
    const m = new Model(true, undefined, true)
    try {
      shuttle(m, 0, 0, true)
      parkCycles(m)
      dormitories(m)
      gym(m)
      m.finish()
      const pieces = []
      const transform = new T.Matrix4()
      for (const mesh of m.scene.children) {
        const key = mesh.userData.surface?.split(':')[0]
        if (!mesh.isInstancedMesh || !['box', 'mould', 'fitting'].includes(key)) continue
        const geo = mesh.geometry
        geo.computeBoundingBox()
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, transform)
          const color = new T.Color()
          mesh.getColorAt(i, color)
          pieces.push({
            key: mesh.userData.surface,
            color: color.getHexString(),
            p: new T.Vector3().setFromMatrixPosition(transform),
            size: new T.Vector3().setFromMatrixScale(transform),
            box: geo.boundingBox.clone().applyMatrix4(transform),
            obb: new OBB().fromBox3(geo.boundingBox).applyMatrix4(transform),
          })
        }
      }

      const tyres = pieces.filter((a) => a.key === 'fitting:shuttle-wheel')
      const skirt = m.scene.children.find((a) => a.userData.surface === 'fitting:shuttle-skirt')
      const step = pieces.find((a) => a.color === 'adb1af' && a.p.z > 1.3 && a.p.x < 0 && a.p.x > -5)
      check(tyres.length === 4 && skirt && step, 'Missing wheel, skirt or boarding step')
      const ray = new T.Raycaster()
      for (const { p, box } of tyres) {
        check(near(box.min.y, 0), 'Shuttle tyre off the road')
        if (p.z > 0 && p.x < 0) check(step.box.min.x > box.max.x, 'Boarding step intersects front tyre')
        // A box test would see the entire body as solid. Sample the actual
        // arch from each side, down to the inboard face of the tread.
        const side = Math.sign(p.z),
          radius = box.max.y - p.y
        ray.far = 1.6 - Math.min(Math.abs(box.min.z), Math.abs(box.max.z))
        for (let i = 0; i <= 16; i++) {
          const a = (i * Math.PI) / 16
          ray.set(
            new T.Vector3(p.x + radius * Math.cos(a), p.y + radius * Math.sin(a), side * 1.6),
            new T.Vector3(0, 0, -side),
          )
          check(!ray.intersectObject(skirt).length, 'Body intrudes into wheel opening')
        }
      }

      // Follow the actual bars to the steering tube in either direction.
      // A sloped fork's axis-aligned bounding box alone can touch a floating tray.
      const trays = pieces.filter((a) => near(a.size.x, 0.36) && near(a.size.z, 0.28) && near(a.size.y, 0.04))
      check(trays.length === 18, 'Missing cycle baskets')
      for (const tray of trays) {
        const bars = pieces.filter(
          (a) => near(a.p.x, tray.p.x) && Math.abs(a.p.z - tray.p.z) < 0.38 && a.p.y < 1 && a.size.x < 0.14,
        )
        const connected = new Set([tray])
        for (const part of connected)
          for (const bar of bars) if (part.obb.intersectsOBB(bar.obb)) connected.add(bar)
        check(
          [...connected].some((a) => a.box.max.y > 1.05),
          'Basket detached from fork at ' + tray.p.x,
        )
      }

      const posts = pieces.filter(
        (a) => near(a.size.x, 0.34) && near(a.size.z, 0.34) && near(a.box.max.y, 3.84),
      )
      const ribs = pieces.filter((a) => a.color === 'a65546' && near(a.size.y, 6.1))
      check(posts.length === 12 && ribs.length === 20, 'Missing entrance posts or gym piers')
      for (const { p, box } of [...posts, ...ribs]) {
        const floor = height(p.x, p.z)
        let y = box.min.y
        while (y > floor + 0.001) {
          const support = pieces.find(
            (a) => a.box.min.y < y && a.box.containsPoint(new T.Vector3(p.x, y, p.z)),
          )
          check(support, 'Gap under masonry at ' + [p.x, y, p.z])
          y = support.box.min.y
        }
      }
      return { wheels: tyres.length, baskets: trays.length, entrances: posts.length / 2, piers: ribs.length }
    } finally {
      m.dispose()
    }
  })
