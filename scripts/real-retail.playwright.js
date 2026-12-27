// Compare the street with the classic collision envelope, then check the
// actual height and depth of every west-facing pane in the shop row.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { shops } = await import('/src/binhai3d/shops.ts')
    const { parcelStation } = await import('/src/binhai3d/parcel.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(false)
    const classic = new Model(),
      model = new Model(true, photo.windows)
    try {
      for (const m of [classic, model]) {
        shops(m)
        parcelStation(m)
        m.finish()
      }
      for (const key of ['blocks', 'obstacles']) {
        if (model[key].length !== classic[key].length) throw Error('Changed count ' + key)
        for (const [i, item] of classic[key].entries()) {
          if (key === 'obstacles' && Math.abs(item.z + 285.19) < 1e-4) {
            const board = model.obstacles[i]
            if (
              Math.abs(board.z + 286.73) > 1e-4 ||
              board.z + board.d / 2 > -285.9 ||
              Math.abs(board.x - 7.86) > 0.001 ||
              board.w !== item.w ||
              board.h !== item.h ||
              board.d !== item.d
            )
              throw Error('Kiosk obstruction')
            continue
          }
          for (const field of ['x', 'z', 'h', 'w', 'd']) {
            if (Math.abs(item[field] - model[key][i][field]) > 1e-6) throw Error(key + ' ' + i + ' ' + field)
          }
        }
      }
      const scene = model.scene
      photo.apply(scene, new T.Mesh(), new T.DirectionalLight(), new T.HemisphereLight(), model.blocks)
      scene.updateMatrixWorld(true)
      const parts = (prefix) => scene.children.filter((o) => o.name.startsWith('retail-' + prefix + '-'))
      const glass = parts('glass'),
        walls = parts('shell')
      const ray = new T.Raycaster()
      ray.far = 1.3
      const v = new T.Vector3()
      let band = 0,
        doors = 0,
        display = 0,
        clinic = 0,
        station = 0,
        barred = 0,
        kiosk = 0
      for (const mesh of glass) {
        if (!mesh.material.transparent) throw Error('Opaque pane')
        const { position, normal, room } = mesh.geometry.attributes
        for (let i = 0; i < position.count; i += 4) {
          const mid = new T.Vector3()
            .fromBufferAttribute(position, i)
            .lerp(v.fromBufferAttribute(position, i + 2), 0.5)
          const outward = new T.Vector3().fromBufferAttribute(normal, i)
          const plane = room.getW(i)
          if (mid.z < -480) {
            if (plane !== -2) throw Error('Station glass')
            station++
          } else {
            if (outward.x > -0.999 || mid.x < 9.14)
              throw Error('Shop orientation or setback ' + mid.toArray())
            if (mid.y > 4) band++
            else if (plane !== -2) throw Error('Store glass')
            else if (mid.z > -260) clinic++
            else if (Math.abs(mid.z + 291.23) < 0.01 && room.getX(i) < 1.3) barred++
            else if (room.getX(i) < 2) {
              doors++
              if (Math.abs(mid.z + 284.627) < 0.01 && room.getX(i) > 1) kiosk++
            } else display++
          }
          const dir = new T.Vector3(outward.z, 0, -outward.x)
          ray.set(
            mid.clone().addScaledVector(dir, 0.19).addScaledVector(outward, 0.87),
            outward.clone().negate(),
          )
          const pane = ray.intersectObject(mesh, false)[0]
          if (!pane || ray.intersectObjects(walls, false)[0]?.distance < pane.distance - 0.004)
            throw Error('Blocked ' + mid.toArray())
          if (mid.y > 4) {
            ray.ray.origin.addScaledVector(dir, -0.19 + 120 / 90)
            const reveal = ray.intersectObjects(walls, false)[0]
            if (!reveal || pane.distance - reveal.distance < 0.21)
              throw Error('Missing reveal ' + mid.toArray())
          }
        }
      }
      if (
        band !== 45 ||
        kiosk !== 1 ||
        barred !== 1 ||
        doors !== 12 ||
        display !== 11 ||
        clinic !== 7 ||
        station !== 5
      )
        throw Error(JSON.stringify({ band, doors, display, clinic, station }))
      for (const key of ['P41', 'G05', 'G06', 'shopSigns', 'parcelLabels']) {
        const mesh = scene.getObjectByName('retail-print-' + key)
        const uv = mesh.geometry.attributes.uv.array
        if (!mesh.material.map.image.width || uv.some((q) => !(q >= 0 && q <= 1)))
          throw Error(key + ' mapping')
      }
      const robot = new T.Box3().setFromObject(scene.getObjectByName('parcel-robot'))
      const obstacle = model.obstacles.at(-1)
      const span = robot.getSize(v)
      if (span.x > obstacle.w || span.z > obstacle.d || span.y > obstacle.h || span.x < 2)
        throw Error('Cart ' + span.toArray())
      const camera = new T.PerspectiveCamera()
      const goods = scene.children.filter((o) => o.name.startsWith('shop-stock-'))
      if (goods.length !== 4) throw Error('Missing retail displays')
      let stock = 0
      for (const batch of goods) {
        stock += batch.count
        const bounds = batch.boundingBox
        if (
          bounds.min.x < 9.55 ||
          bounds.max.x > 10.12 ||
          bounds.min.y < 0.53 ||
          bounds.max.y > 2.41 ||
          !batch.count
        )
          throw Error('Shelf clipping ' + batch.name + JSON.stringify(bounds))
        const label = batch.geometry.getAttribute('labelRect')
        if (label) {
          const rects = new Set()
          for (let j = 0; j < batch.count; j++) {
            const x = label.getX(j),
              y = label.getY(j),
              w = label.getZ(j),
              h = label.getW(j)
            if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1024 || y + h > 1024)
              throw Error('Design outside sheet')
            rects.add(x + ',' + y)
          }
          if (rects.size < 6) throw Error('Repeated design')
        }
        batch.computeBoundingSphere()
        camera.position.copy(batch.boundingSphere.center)
        photo.windows.retail.update(camera)
        if (!batch.visible) throw Error('Missing near goods')
      }
      camera.position.set(142, 1.7, -495)
      photo.windows.retail.update(camera)
      if (!parts('details').some((mesh) => mesh.visible)) throw Error('Missing close range detail')
      camera.position.set(0, 6, 34)
      photo.windows.retail.update(camera)
      if (parts('details').some((mesh) => mesh.visible)) throw Error('Remote detail')
      if (goods.some((o) => o.visible)) throw Error('Remote goods')
      return {
        stock,
        band,
        kiosk,
        barred,
        doors,
        display,
        clinic,
        station,
        cart: span.toArray(),
        obstacles: model.obstacles.length,
      }
    } finally {
      model.dispose()
      classic.dispose()
      photo.dispose()
    }
  })
