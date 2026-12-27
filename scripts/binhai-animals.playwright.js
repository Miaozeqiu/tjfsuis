// Playwright CLI run-code against the Vite dev server on /game.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground, left, top, width, depth } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { Paths } = await import('/src/binhai3d/routes.ts')
    const model = new Model(true, undefined, true)
    buildAxis(model)
    buildings(model)
    const terrain = ground(model)
    garden(model, terrain)
    const paths = new Paths(model, terrain)
    const { companions } = await import('/src/binhai3d/companions.ts')
    const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
    const { roadMargin } = await import('/src/binhai3d/roads.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const camera = new T.PerspectiveCamera(55, 1.76, 0.18, 400)
    const students = companions(model.scene, paths)
    const agents = model.scene.children.filter((obj) => obj.name.startsWith('student-'))
    if (agents.length < 22 || new Set(agents.map((obj) => obj.name)).size < 4) throw Error('missing friend')
    let wave = false,
      blink = false,
      walk = false
    let minClearance = Infinity
    for (const root of agents) {
      const { x, y, z } = root.position
      const eyes = root.getObjectByName('eyes')
      if (!eyes || !root.getObjectByName('neck.socket')) throw Error('missing facial controls')

      camera.position.set(x, y + 1.8, z + 5)
      camera.lookAt(x, y + 1.1, z)
      camera.updateMatrixWorld()
      for (let frame = 0; frame < 125; frame++) {
        students.animate(0.04, camera)
        if (!root.visible) throw Error('Missing ' + root.name)
        const torso = root.children[0]
        if (torso.children[1].rotation.z < -1.62) wave = true
        if (eyes.scale.y < 0.24) blink = true
        if (Math.abs(root.children[1].rotation.x) > 0.24) walk = true
        const p = root.position
        minClearance = Math.min(minClearance, roadMargin(p.x, p.z))
        if (minClearance < 0.94) throw Error('in road ' + [x, z, p.x, p.z])
        if (!paths.free(Math.round(p.x), Math.round(p.z))) throw Error('Off path ' + [x, z, p.x, p.z])
        if (Math.abs(p.y - surfaceHeight(p.x, p.z)) > 1e-5) throw Error('Floating')
      }
    }
    if (!(wave && blink && walk)) throw Error('Motion ' + [wave, blink, walk])
    const first = agents[0]
    camera.position.copy(first.position).add(new T.Vector3(0, 1.36, 4))
    camera.lookAt(first.position.clone().add(new T.Vector3(0, 1.36, 0)))
    camera.updateMatrixWorld()
    students.animate(0.04, camera)
    model.scene.updateMatrixWorld()
    if (!students.greet(new T.Vector2(0, 0), camera)) throw Error('tap missed')
    students.reaction(camera, false)
    if (!model.scene.getObjectByName('greeting-heart').visible) throw Error('missing heart')
    students.animate(0, camera)
    const particles = model.scene.getObjectByName('paw-effects')
    if (!particles?.visible || particles.count !== 7) throw Error('Missing greeting glints')
    const origin = first.position.clone()
    const initialYaw = first.rotation.y
    if (students.choice() !== '水豚' || !students.take()) throw Error('Did not take over selected student')
    students.follow([origin.x, origin.z], 0)
    if (Math.abs(first.rotation.y - initialYaw) > 0.0001) throw Error('Selection snapped avatar backwards')
    let oldYaw = initialYaw
    for (let frame = 1; frame <= 36; frame++) {
      const z = origin.z - frame * 0.12
      students.follow([origin.x, z], 0.025)
      students.animate(0.025, camera)
      if (
        Math.abs(first.position.z - z) > 0.001 ||
        Math.abs(first.position.y - surfaceHeight(origin.x, z)) > 0.001
      )
        throw Error('Avatar drift')
      if (Math.abs(first.rotation.y - oldYaw) > 0.43) throw Error('Instant turn')
      oldYaw = first.rotation.y
      if (!first.visible || (frame >= 26 && Math.cos(first.rotation.y) > -0.99))
        throw Error('Avatar did not turn to follow heading')
    }
    const stationary = [first.position.x, first.position.z]
    const torso = first.children[0]
    let rollDistance = 0
    const ticks = (n) => {
      for (let i = 0; i < n; ++i) {
        const displacement = students.tumble(1 / 60)
        if (displacement) rollDistance += Math.hypot(...displacement)
        students.follow(stationary, 1 / 60)
        students.animate(1 / 60, camera)
        first.updateMatrixWorld()
        if (first.children[3].position.y > 0.03) throw Error('Airborne shadow')
      }
    }
    ticks(36)
    students.trick('jump')
    ticks(4)
    if (torso.scale.y > 0.91) throw Error('Missing anticipation')
    students.trick('roll') // no second action until landing
    ticks(20)
    const apex = torso.position.y
    if (apex < 1.54 || Math.abs(torso.rotation.x) > 1) throw Error('Jump interrupted')
    ticks(21)
    if (torso.scale.y > 0.94) throw Error('Missing landing compression')
    const landingParticles = particles.count
    if (!particles.visible || landingParticles < 16) throw Error('Missing landing particles')
    ticks(21)
    students.trick('roll')
    ticks(27)
    const somersault = torso.rotation.x
    if (Math.abs(somersault - Math.PI) > 0.36) throw Error('No somersault')
    ticks(55)
    if (Math.abs(rollDistance - 2.94) > 1e-5) throw Error('Unexpected roll distance ' + rollDistance)
    ticks(8)
    if (particles.visible || particles.count) throw Error('Particles survived recovery')
    if (Math.abs(torso.position.y - 0.676) > 0.02 || Math.abs(torso.rotation.x) > 0.07)
      throw Error('Unstable recovery')
    const sole = first.children[1].children[0]
    const soleHeight = sole.getWorldPosition(new T.Vector3()).y - first.position.y
    if (Math.abs(soleHeight / first.scale.y - 0.135) > 0.004) throw Error('Foot hovering after landing')
    // Ambient time can be paused while the player still controls a student.
    students.animate(0, camera, true)
    const shoulder = first.getObjectByName('shoulder.L')
    const resting = shoulder.rotation.x
    let swing = 0
    for (let i = 0; i < 42; i++) {
      students.walk(stationary, [0, -2.66], 1 / 60)
      students.animate(0, camera, true)
      swing = Math.max(swing, Math.abs(shoulder.rotation.x - resting))
    }
    if (swing < 0.25 || particles.visible) throw Error('Reduced motion ' + swing)
    students.leave()
    if (first.position.distanceTo(origin) > 0.001) throw Error('Student left its assigned location')
    camera.position.set(0, 440, 0)
    students.animate(0.01, camera)
    if (agents.some((a) => a.visible)) throw Error('Aerial cull')
    const map = document.createElement('canvas')
    map.width = width
    map.height = depth
    const ctx = map.getContext('2d')
    ctx.drawImage(model.materials.get('terrain').image, 0, 0, width, depth)
    const groundColor = ctx.getImageData(0, 0, width, depth).data
    let measured = 0
    model.finish()
    const { closeView } = await import('/src/binhai3d/closeView.ts')
    const detail = closeView(model.scene)
    camera.position.set(-6.05, 6.35, 78.2)
    camera.lookAt(-4.91, 1.06, 69.28)
    camera.fov = 36
    camera.updateProjectionMatrix()
    const seen = model.scene.children.filter((o) => o.visible && o.isInstancedMesh)
    detail.cull(camera)
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const matrix = new T.Matrix4()
    const sphere = new T.Sphere()
    let skipped = 0
    for (const mesh of seen) {
      if (mesh.visible) continue
      for (let i = 0; i < mesh.count; ++i) {
        mesh.getMatrixAt(i, matrix)
        sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld)
        if (frustum.intersectsSphere(sphere)) throw Error('Visible geometry missing ' + mesh.name)
      }
      skipped++
    }
    detail.restore()
    if (skipped === 0 || seen.some((o) => !o.visible)) throw Error('Campus visibility after close view')
    // Mixed visible and off-camera instances. A caster at x=20 is only
    // needed during a light refresh. Keep colours paired while packing.
    const batch = new T.InstancedMesh(new T.SphereGeometry(0.35, 16, 12), new T.MeshBasicMaterial(), 5)
    batch.userData.surface = 'test'
    batch.castShadow = true
    batch.position.x = 4
    const xs = [56, -4, -3, 16, -44]
    xs.forEach((x, i) => {
      batch.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, 0))
      batch.setColorAt(i, new T.Color(i / 8, 0, 0))
    })
    const matrices = batch.instanceMatrix.array,
      colours = batch.instanceColor.array
    const batchView = closeView(new T.Scene().add(batch))
    const lens = new T.PerspectiveCamera(45, 1, 0.1, 50)
    lens.position.set(0, 0, 5)
    const light = new T.DirectionalLight()
    light.position.set(20, 8, 2)
    light.target.position.set(20, 0, 0)
    function checkOrder(expected) {
      if (batch.count !== expected.length) throw Error('Wrong visible count ' + batch.count)
      expected.forEach((index, i) => {
        if (batch.instanceMatrix.array[16 * i + 12] !== xs[index] || batch.instanceColor.getX(i) !== index / 8)
          throw Error('Misaligned instances')
      })
    }
    for (const sun of [undefined, light, undefined]) {
      batchView.cull(lens, sun)
      checkOrder(sun ? [1, 2, 3] : [1, 2])
      batchView.restore()
      checkOrder([0, 1, 2, 3, 4])
      if (batch.instanceMatrix.array !== matrices || batch.instanceColor.array !== colours)
        throw Error('Lost original instance attributes')
    }
    let counts = {},
      parts = 0
    const leaves = new Set()
    let atlas
    for (const mesh of model.scene.children.filter((m) => m.userData.grove)) {
      parts++
      if (mesh.userData.sprays) {
        const matrix = new T.Matrix4()
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          const x = matrix.elements[12],
            z = matrix.elements[14]
          const p = 4 * ((Math.floor(z) - top) * width + Math.floor(x) - left)
          if (
            groundColor[p + 1] <= groundColor[p] ||
            groundColor[p + 1] <= groundColor[p + 2] ||
            roadMargin(x, z) < 3.4
          )
            throw Error('Planted on paving: ' + [x, z])
          measured++
        }
      }
      if (!mesh.boundingSphere || !isFinite(mesh.boundingSphere.radius))
        throw Error('boundingSphere ' + mesh.name)
      const pos = mesh.geometry.getAttribute('position')
      if (pos.array.some((n) => !isFinite(n))) throw Error(mesh.name)
      if (mesh.geometry.index.array.some((n) => n >= pos.count)) throw Error('bad index')
      if (mesh.userData.plant && !mesh.userData.sprays && !leaves.has(mesh.name)) {
        const uv = mesh.geometry.getAttribute('uv')
        const { map, alphaTest } = mesh.material
        if (uv?.count !== pos.count || uv.array.some((n) => !isFinite(n))) throw Error('Leaf UV ' + mesh.name)
        if (!map || !alphaTest || (atlas && atlas !== map)) throw Error('Leaf material ' + mesh.name)
        atlas = map
        leaves.add(mesh.name)
      }
      counts[mesh.name] = (counts[mesh.name] || 0) + mesh.count
    }

    for (const species of ['round', 'wide', 'poplar', 'willow', 'hedge', 'shrub']) {
      if (!leaves.has('grove-' + species + '-leaves')) throw Error('Missing planting ' + species)
    }
    // The two sprays must leave sky between twigs. The lower half wraps
    // the boughs and should remain denser, even after downsampling.
    const swatch = document.createElement('canvas')
    swatch.width = swatch.height = 64
    const foliage = swatch.getContext('2d')
    foliage.drawImage(atlas.image, 0, 0, 64, 64)
    const alpha = (x, y) =>
      foliage.getImageData(x, y, 32, 32).data.reduce((a, c, i) => a + (i % 4 === 3 ? c : 0), 0) / (255 * 1024)
    for (const x of [0, 32]) {
      const twigs = alpha(x, 0)
      const core = alpha(x, 32)
      if (!(twigs > 0.1 && twigs < core && core < 0.88)) throw Error('Leaf coverage ' + [twigs, core])
    }
    const sprays = counts['grove-grass-leaves']
    const flowers = counts['grove-daisies-flowers']
    if (!(sprays >= 4000 && flowers >= 1000)) throw Error('Missing groundcover')
    model.dispose()
    return {
      students: agents.length,
      skipped,
      minClearance,
      wave,
      blink,
      walk,
      apex,
      somersault,
      rollDistance,
      landingParticles,
      soleHeight,
      sprays,
      flowers,
      parts,
      measured,
    }
  })
