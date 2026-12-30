;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { clippedHedges } = await import('/src/real3d/hedges.ts')
    const { gardenPlants } = await import('/src/real3d/shrubForm.ts')
    const { shrubLeaves } = await import('/src/real3d/shrub.ts')
    const { lawnField } = await import('/src/real3d/lawn.ts')
    const { rootBeds } = await import('/src/real3d/roots.ts')
    const scene = new T.Scene()
    const hedges = clippedHedges(new T.Texture())
    hedges.add(-46, 112, 1.67, 0.88, 2.71, 0.554)
    hedges.add(48, 62, 1.63, 0.77, 42)
    hedges.add(40, 150, 3.37, 0.37, 0.47, 0, false, 0.45)
    hedges.finish(scene)
    const core = scene.children.filter((o) => o.name === 'hedge-core')
    if (core.reduce((n, m) => n + m.count, 0) !== 49 || core.some((o) => !o.castShadow))
      throw Error('Incomplete hedge or missing shadow')
    const camera = new T.PerspectiveCamera()
    const [leaves, fringe] = scene.children.filter((o) => o.name === 'hedge-shoots')
    const pose = new T.Matrix4()
    function at(x, y, z, count) {
      camera.position.set(x, y, z)
      hedges.update(camera)
      if (leaves.count !== count) throw Error('Unexpected shoot count: ' + leaves.count)
      if (count) leaves.getMatrixAt(0, pose)
      return pose
    }
    const height = at(-46, 1.6, 112, 3).elements[5]
    if (!(at(-46, 20, 112, 3).elements[5] < height)) throw Error('Missing distance transition')
    at(-46, 32, 112, 0)
    if (fringe.count !== 3) throw Error('Premature removal of leaf fringe')
    at(-46, 46, 112, 0)
    if (fringe.count) throw Error('Distant foliage is still active')
    if (!core.every((o) => o.visible)) throw Error('Missing distant foliage')
    if (Math.abs(at(40, 1, 150, 4).elements[13] - 0.45) > 0.001) throw Error('Recessed planter')
    const pos = leaves.geometry.attributes.position
    const normal = leaves.geometry.attributes.normal
    const faces = new Set()
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0 || !Number.isFinite(normal.getY(i))) throw Error('Invalid sprig')
      if (pos.getY(i) > 1) faces.add('top')
      if (pos.getX(i) > 0.47) faces.add('right')
      if (pos.getX(i) < -0.47) faces.add('left')
      if (pos.getZ(i) > 0.55) faces.add('front')
      if (pos.getZ(i) < -0.55) faces.add('back')
    }
    if (faces.size !== 5) throw Error('Bare hedge faces')
    // A clipped row, a raised planter, a ball on its own trunk, a low
    // spreading shrub and a red flower sharing the same instance batch.
    const maps = { branchlets: await new T.TextureLoader().loadAsync('/game/real/branchlets-v1.png') }
    const wind = { value: 0 }
    const sizes = []
    const sample = new T.Scene()
    for (const budget of [undefined, { lite: false }, { lite: true }]) {
      const garden = gardenPlants(maps, wind, { value: new T.Vector2(128, 20) }, budget)
      const plot = budget ? new T.Scene() : sample
      const h = clippedHedges(new T.Texture(), garden, budget)
      h.add(0, 0, 1, 0.8, 1)
      h.add(7, 0, 1.2, 0.5, 1.2, 0, false, 0.45)
      h.topiary(5, 0)
      h.topiary(-70, 0)
      h.finish(plot)
      const spheres = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial(), 3)
      spheres.userData.surface = 'leaves:1'
      for (const [i, x] of [3, 5, 9].entries()) {
        spheres.setColorAt(i, new T.Color(i === 2 ? '#bd3425' : '#395921'))
        spheres.setMatrixAt(i, pose.makeScale(0.7, 0.46, 0.62).setPosition(x, i === 1 ? 0.85 : 0.44, 0))
      }
      plot.add(spheres)
      const update = shrubLeaves(plot, new T.Texture(), garden)
      const near = () => {
        camera.position.set(0, 1, 2)
        h.update(camera)
        update(camera.position)
      }
      near()
      const [fine, rim, ball] = plot.children.filter((m) => m.name === 'hedge-shoots')
      const bush = plot.getObjectByName('shrub-sprigs')
      const mass = plot.getObjectByName('hedge-core')
      camera.lookAt(0, 0.5, 0)
      camera.updateMatrixWorld()
      if (!garden.inView(camera)) throw Error('Missing foreground shrub animation')
      camera.lookAt(0, 1, 10)
      camera.updateMatrixWorld()
      if (garden.inView(camera)) throw Error('Offscreen shrubs kept animation running')
      if (bush.count !== 1 || ball.count !== 1 || garden.beds.length !== 2)
        throw Error('Duplicate crown, buried planter or flower classified as a shrub')
      if (fine.castShadow !== !budget || !rim.castShadow || rim.customDepthMaterial !== garden.depth)
        throw Error('Incorrect foliage shadow tier')
      const layers = [fine, rim, ball, bush]
      const sockets = new Set()
      const rowIds = new Set()
      for (const { geometry: g } of layers) {
        const { growth, twig, span, position, skyAccess } = g.attributes
        if (!position.array.every(Number.isFinite) || !g.attributes.normal.array.every(Number.isFinite))
          throw Error('Invalid branch frame')
        let darkest = 1,
          brightest = 0
        for (let i = 0; i < position.count; i++) {
          const socket = [twig.getX(i), twig.getY(i), twig.getZ(i), growth.getX(i)].join(',')
          const row = Math.abs(span.getW(i))
          if (row === 0) sockets.add(socket)
          else if (!sockets.has(socket)) throw Error('Shoot detached from wood')
          else {
            rowIds.add(row)
            darkest = Math.min(darkest, skyAccess.getX(i))
            brightest = Math.max(brightest, skyAccess.getX(i))
          }
        }
        if (!skyAccess.normalized || brightest - darkest < 0.2) throw Error('Flat shoot lighting')
      }
      if (rowIds.size !== 3) throw Error('Plant types share the same leaf shape')
      const triangles = layers.map((m) => m.geometry.index.count / 3)
      if (sizes.length && triangles.some((n, i) => n >= sizes.at(-1)[i])) throw Error('Detail budget did not decrease')
      sizes.push(triangles)
      mass.getMatrixAt(0, pose)
      const width = new T.Vector3().setFromMatrixScale(pose).x
      ball.getMatrixAt(0, pose)
      const centre = pose.elements[13] + pose.elements[5] * 0.5
      camera.position.set(5, 1, 28)
      h.update(camera)
      ball.getMatrixAt(0, pose)
      if (
        ball.count !== 1 ||
        pose.elements[5] >= 0.9 ||
        Math.abs(centre - pose.elements[13] - pose.elements[5] * 0.5) > 1e-5
      )
        throw Error('Clipped crown moved or was culled as a group')
      camera.position.set(0, 80, 0)
      h.update(camera)
      update(camera.position)
      mass.getMatrixAt(0, pose)
      if (new T.Vector3().setFromMatrixScale(pose).x <= width || fine.count || rim.count || ball.visible || bush.count)
        throw Error('Invalid distant shrub LOD')
      near()
      if (budget) continue
      const grass = document.createElement('canvas')
      grass.width = grass.height = 32
      const ctx = grass.getContext('2d')
      ctx.fillStyle = '#74b840'
      ctx.fillRect(0, 0, 32, 32)
      const lawn = lawnField(grass, [], [], false, garden.beds)
      const shade = (x) => lawn.field[lawn.offset(x, 0) + 1]
      if (shade(0) <= 173 || shade(3) <= 173 || shade(7) || shade(9))
        throw Error('Ground contact leaked beyond planting beds')
      const pits = new T.Scene()
      const showBeds = rootBeds(pits, maps, [], lawn, false, garden.crowns)
      showBeds(camera.position)
      const soil = pits.getObjectByName('tree-pit-soil')
      const litter = pits.getObjectByName('leaf-litter')
      if (soil.count !== 1 || litter.count !== 1 || pits.getObjectByName('tree-pit-grate').count)
        throw Error('Incorrect topiary planting pit')
      showBeds(new T.Vector3(5, 1, 40))
      if (soil.count || litter.count) throw Error('Distant planting pit still active')
    }

    // Read the packed sun map. Solid wood must retain the opaque tag,
    // and the leaf silhouette should change when a new gust is captured.
    const r = new T.WebGLRenderer()
    r.shadowMap.enabled = true
    r.shadowMap.type = T.BasicShadowMap
    const sun = new T.DirectionalLight(0xffffff, 3)
    sun.castShadow = true
    sun.position.set(1, 5, 2)
    sun.shadow.mapSize.set(256, 256)
    Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 20 })
    sun.shadow.camera.updateProjectionMatrix()
    sample.add(sun, sun.target)
    camera.lookAt(0, 0.4, 0)
    const snapshot = () => {
      r.render(sample, camera)
      const pixels = new Uint8Array(256 * 256 * 4)
      r.readRenderTargetPixels(sun.shadow.map, 0, 0, 256, 256, pixels)
      return pixels.filter((_, i) => i % 4 === 3).map((n) => +(n >= 78 && n <= 92))
    }
    try {
      const still = snapshot()
      wind.value = 0.94
      const moving = snapshot()
      wind.value = 0
      const repeat = snapshot()
      const tagged = still.filter(Boolean).length
      const change = moving.filter((v, i) => v !== still[i]).length
      if (
        tagged < 1000 ||
        tagged > 50000 ||
        change < 100 ||
        repeat.some((v, i) => v !== still[i]) ||
        r.getContext().getError()
      )
        throw Error(JSON.stringify({ tagged, change }))
      return { faces: faces.size, batches: core.length, sizes, tagged, change }
    } finally {
      sun.shadow.dispose()
      r.dispose()
    }
  })
