// Run on Vite. Check the data behind the close and distant shots, then
// exercise actual WebGL programs, including the autumn street surface.
;async (page) => {
  const geometry = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { cedar } = await import('/src/binhai3d/cedar.ts')
    const { terrainPatches } = await import('/src/binhai3d/terrainPatches.ts')
    const { closeView } = await import('/src/binhai3d/closeView.ts')
    const check = (ok, message) => { if (!ok) throw Error(message) }

    // Turn the board through 90 degrees, then cross a patch boundary.
    const m = new Model(true, undefined, true)
    cedar(m, [[93, 0, 1], [97, 0, 1], [97, 0, 0], [93, 0, 0]], 0)
    cedar(m, [[-2, 0, 2], [-2, 0, 6], [-1, 0, 6], [-1, 0, 2]], 1)
    m.finish()
    const deck = m.scene.children.find(o => o.userData.surface === 'cedar')
    const { position, uv } = deck.geometry.attributes
    for (const i of [0, 4]) {
      const span = Math.abs(uv.getX(i + 1) - uv.getX(i))
      check(Math.abs(span * 4.4 - 4) < 1e-5, 'Timber grain scale')
      check(uv.getY(i) === uv.getY(i + 1) && uv.getX(i) === uv.getX(i + 3), 'Grain direction')
      check(Math.floor(4 * uv.getY(i)) === Math.floor(4 * uv.getY(i + 3)), 'Grain crossed an atlas row')
    }
    const triangles = mesh => {
      const a = mesh.geometry.index.array
      return Array.from({ length: a.length / 3 }, (_, i) => a.slice(3 * i, 3 * i + 3).join(','))
    }
    const original = triangles(deck).sort()
    deck.name = 'campus-terrain'
    terrainPatches(m.scene)
    const patches = [deck, ...deck.children]
    check(patches.length > 1 && original.join('|') === patches.flatMap(triangles).sort().join('|'), 'Terrain faces')
    for (const patch of patches) {
      const g = patch.geometry
      check(g.attributes.position === position && g.attributes.uv === uv, 'Shared terrain attributes')
      for (const i of g.index.array) {
        const point = new T.Vector3().fromBufferAttribute(position, i)
        check(g.boundingBox.containsPoint(point), 'Cropped edge triangle')
      }
    }

    // Split a batch, then look away. Both levels must keep the original
    // instance-to-colour mapping, including after the shadow/reflection pass.
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(50, 1.6, 0.1, 500)
    const shape = new T.SphereGeometry(1, 16, 12)
    for (const name of ['grove-bloom-flowers', 'grove-shrub-leaves', 'grove-hedge-leaves']) {
      const plants = new T.InstancedMesh(shape, new T.MeshLambertMaterial(), 24)
      plants.name = name
      plants.userData.grove = true
      scene.add(plants)
      for (let i = 0; i < plants.count; i++) {
        plants.setMatrixAt(i, new T.Matrix4().makeTranslation(i / 16, 0, [-5, -260, 10][i % 3]))
        plants.setColorAt(i, new T.Color(i / 32, 0, 0))
      }
    }
    const originals = scene.children.map(m => [m, m.instanceMatrix.array, m.instanceColor.array])
    const detail = closeView(scene, { getDrawingBufferSize: v => v.set(1280, 800) })
    for (const yaw of [0, Math.PI, 0]) {
      camera.rotation.y = yaw
      try {
        detail.cull(camera)
        for (const [near] of originals) {
          const far = scene.getObjectByName(near.name + '-distant')
          check(near.visible && near.count === 8 && far.visible === !yaw, 'Plants lost or doubled ' + near.name)
          if (!yaw) check(far.count === 8, 'Distant instance count')
          for (const mesh of [near, far]) {
            if (!mesh.visible) continue
            for (let i = 0; i < mesh.count; i++) {
              const x = mesh.instanceMatrix.array[16 * i + 12]
              check(x === 2 * mesh.instanceColor.getX(i), 'Plant colour changed with distance')
            }
          }
        }
      } finally {
        detail.restore()
      }
      for (const [mesh, matrices, colours] of originals) {
        check(mesh.count === 24 && mesh.visible && mesh.instanceMatrix.array === matrices &&
          mesh.instanceColor.array === colours && !scene.getObjectByName(mesh.name + '-distant').visible,
          'A temporary batch leaked into the next view')
      }
    }
    // The walking marker can be under the roof of an arcade. Inspect
    // the actual route, the whole car footprint and the chase arm independently.
    const { city } = await import('/src/machang3d/index.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const { Driving, streetCameraBlocks } = await import('/src/binhai3d/drive.ts')
    const campus = new Model(true, undefined, true)
    const { nav } = city.build(campus)
    const paths = new Paths(campus, nav)
    const car = new Driving(paths, streetCameraBlocks(campus.obstacles), city.driving)
    let approaches = 0
    for (const p of city.places) {
      for (const pt of [p.animatedWalk?.stand, p.animatedWalk?.portraitStand]) {
        if (!pt) continue
        const route = paths.route(p.stand, pt)
        check(paths.free(...pt) && route.length && route.every(r => paths.free(...r)), 'Walk approach ' + p.name)
        approaches++
      }
      const [x, z] = p.stand
      const [tx, tz] = p.lookAt ?? p.at
      car.place(p.stand, Math.atan2(tx - x, z - tz))
      const [u, v] = car.pos, s = Math.sin(car.heading), c = Math.cos(car.heading)
      check(Math.hypot(x - u, z - v) <= 56, 'Pickup distance ' + p.name)
      for (let d = 0; d <= 7.5; d += 0.25)
        check(car.fits(u + d * s, v - d * c, car.heading), 'Clear start ' + p.name)
      check(car.cameraSpace(-13 * s, 6.9, 13 * c) >= 0.73, 'Chase camera blocked ' + p.name)
    }
    campus.dispose()
    return { patches: patches.length, levels: originals.length, approaches, vehicles: city.places.length }
  })

  const check = await page.context().browser().newPage({ reducedMotion: 'reduce' })
  const errors = []
  check.on('pageerror', e => errors.push(e.message))
  check.on('console', m => {
    if (m.type() === 'error' && /Shader Error|VALIDATE_STATUS|GL_INVALID|WebGLProgram/.test(m.text()))
      errors.push(m.text().slice(0, 460))
  })
  try {
    await check.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype
      const getActiveAttrib = gl.getActiveAttrib
      window.streetShader = false
      gl.getActiveAttrib = function (program, i) {
        const a = getActiveAttrib.call(this, program, i)
        if (a?.name === 'laneDistance') window.streetShader = true
        return a
      }
    })
    const url = new URL('/game/3d?map=machangdao&scene=autumn&at=逸夫楼北侧&mode=drive', page.url())
    await check.goto(url.href, { waitUntil: 'domcontentloaded' })
    await check.locator('.tour.driving:not(:has(.loading)) .meter').waitFor({ timeout: 90000 })
    await check.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    if (errors.length) throw Error(errors.join('\n'))
    if (!(await check.evaluate(() => window.streetShader))) throw Error('Autumn street not rendered')
    return { ...geometry, autumnDrive: true }
  } finally {
    await check.close()
  }
}
