// Same camera, lighting, LODs and render targets, with and without the
// walking visibility pass. Run under Vite on a page without another tour.
async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const { places } = await import('/src/binhai3d/routes.ts')
    const T = await import('/scripts/graphics.mjs')
    const { visibleInstances } = await import('/src/real3d/visibleInstances.ts')
    const { visibleTiles } = await import('/src/real3d/visibleTiles.ts')
    const { walkVisibility } = await import('/src/real3d/visibility.ts')
    const { masonry, sightlines } = await import('/src/real3d/sightlines.ts')
    const { distantProfile, projectedDetail } = await import('/src/binhai3d/projectedDetail.ts')
    const { compactCampus } = await import('/src/real3d/mobileTextures.ts')
    // Sightline bins wrap at -X. Check both signs of each front face,
    // including a hull crossing the seam and a post with an open centre.
    {
      const scene = new T.Scene()
      const m = new T.Matrix4()
      for (const open of [false, true]) {
        const post = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 8, 1, open), new T.MeshStandardMaterial(), 1)
        post.userData.surface = 'post:test'
        post.setMatrixAt(0, m.makeScale(0.45, 4, 0.45).setPosition(0, 2, 0))
        scene.add(post)
      }
      const solids = masonry(scene, [])
      if (solids.length !== 1) throw Error('Non-solid post treated as a blocker')
      const lines = sightlines(solids)
      const camera = new T.PerspectiveCamera(60, 1, 0.1, 100)
      const view = new T.Frustum()
      for (let i = 0; i < 128; i++) {
        const a = i * Math.PI / 64
        const x = Math.cos(a), z = Math.sin(a)
        camera.position.set(4 * x, 2, 4 * z)
        camera.lookAt(0, 2, 0)
        camera.updateMatrixWorld()
        view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        lines.update(camera, view)
        const occluded = (d, r) => lines.behind(d * x - r, d * x + r, 1, 3, d * z - r, d * z + r)
        // At exact diagonals a single face need not hide the whole box.
        if (Math.abs(Math.abs(x) - Math.abs(z)) > 0.2 && !occluded(-6, 0.02))
          throw Error('Missed post shadow at ' + i)
        if (occluded(-6, 2) || occluded(1, 0.01)) throw Error('Visible silhouette was culled at ' + i)
      }
    }
    // Reject complete runs, then retest partially visible runs per sphere.
    // Moving one flower from a hidden run must invalidate its cached box.
    {
      const source = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 75)
      const parent = new T.Group(), matrix = new T.Matrix4()
      const select = visibleInstances(source, parent, 0)
      for (let i = 0; i < 75; i++) source.setMatrixAt(i, matrix.makeTranslation(i - 60, 0, 0))
      let tested = 0
      const filter = () => select(box => box.max.x > 0, (x, y, z, r) => { tested++; return x + r > 0 })
      filter()
      const view = parent.children[0]
      if (tested >= 75 || view.count !== 16) throw Error('Bad sphere run ' + [tested, view.count])
      source.setMatrixAt(0, matrix.makeTranslation(18, 0, 0))
      source.instanceMatrix.needsUpdate = true
      filter()
      view.getMatrixAt(0, matrix)
      if (view.count !== 17 || matrix.elements[12] !== 18) throw Error('Stale flower run bounds')
    }
    // Mobile packing cannot turn a repeated UV into a 0, clip a sunlit
    // vertex above 1 or change which attributes the distance batches share.
    {
      const scene = new T.Scene()
      const plane = new T.PlaneGeometry(1, 1, 24, 24)
      const { position, normal, uv } = plane.attributes
      normal.setXYZ(0, -1, 1e-9, 0)
      uv.setXY(0, 1.000009, 0)
      const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
      color.setXYZ(0, 1.25, 0.5, 1)
      plane.setAttribute('color', color)
      const far = new T.BufferGeometry()
      far.setAttribute('normal', normal)
      far.setAttribute('color', color)
      const corners = new T.BufferAttribute(new Float32Array(position.count * 2), 2)
      corners.setXY(0, 1, 0)
      far.setAttribute('uv', corners)
      scene.add(new T.Mesh(plane), new T.Mesh(far))
      compactCampus(scene, { atlasEdge: 512 })
      const a = plane.attributes, b = far.attributes
      if (position !== a.position || uv !== a.uv || a.normal !== b.normal || a.color !== b.color)
        throw Error('Mobile mesh attributes moved or lost sharing')
      if (!(a.normal.array instanceof Int8Array) || a.normal.getX(0) !== -1 || a.normal.getY(0) !== 0 ||
          !(b.uv.array instanceof Uint8Array) || b.uv.getX(0) !== 1 ||
          !a.color.isFloat16BufferAttribute || a.color.getX(0) !== 1.25)
        throw Error('Mobile surface components did not survive packing')
    }
    // The whole batch must regain its original indices on approach or
    // zoom. A visible subset shares that choice without uploading again.
    {
      const scene = new T.Scene()
      const g = distantProfile(new T.PlaneGeometry(1, 1, 2, 2), 0.1, i => (i >= 6 ? 6 : 0) + (i % 3 === 2 ? 2 : 0))
      const fine = g.index.array.slice()
      const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial(), 2)
      const m = new T.Matrix4()
      mesh.setMatrixAt(0, m.makeTranslation(0, 0, -500))
      mesh.setMatrixAt(1, m.makeTranslation(0, 0, -160))
      const group = new T.Group()
      scene.add(mesh, group)
      const select = visibleInstances(mesh, group, 8)
      const update = projectedDetail(scene)
      const camera = new T.PerspectiveCamera(60, 1, 0.1, 800)
      const packed = g.index
      const test = far => {
        update(camera, 960)
        select(() => true)
        const { start, count } = group.children[0].geometry.drawRange
        if (packed !== g.index || start !== (far ? fine.length : 0) || count !== (far ? 6 : fine.length))
          throw Error('Wrong projected detail ' + [far, start, count])
      }
      test(true)
      update.sun(true)
      if (g.drawRange.start !== 0 || g.drawRange.count !== fine.length) throw Error('Reduced sun detail')
      update.sun(false)
      if (g.drawRange.start !== fine.length || g.drawRange.count !== 6) throw Error('Lost eye detail')
      camera.zoom = 3
      camera.updateProjectionMatrix()
      test(false)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      test(true)
      camera.position.z = -135
      test(false)
      if (fine.some((v, i) => packed.array[i] !== v)) throw Error('Near indices were overwritten')
    }
    // Never remap only the transforms of a batch with custom attributes.
    {
      const scene = new T.Scene()
      const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 250)
      mesh.userData.surface = 'box:marker'
      mesh.geometry.setAttribute('dryPaving', new T.InstancedBufferAttribute(new Float32Array(250), 1))
      mesh.position.z = -5
      scene.add(mesh)
      const clip = walkVisibility(scene, [])
      clip.hide(new T.PerspectiveCamera())
      if (!mesh.visible) throw Error('Material mask was detached from its instances')
      clip.restore()
    }
    // The original main view gates the group by the trunk. An off-axis
    // window must test the branches separately even with the trunk outside.
    {
      const scene = new T.Scene()
      const trunk = new T.Mesh(new T.BoxGeometry(0.2, 3, 0.2))
      const crown = new T.Mesh(new T.BoxGeometry(3, 1, 2))
      trunk.name = 'library-tree'
      crown.name = 'library-leaves'
      trunk.position.set(4, 0, -4)
      crown.position.set(-2, 1, 0)
      trunk.add(crown)
      scene.add(trunk)
      const filter = walkVisibility(scene, [])
      const camera = new T.PerspectiveCamera(60, 1, 0.1, 80)
      filter.hide(camera)
      if (trunk.visible) throw Error('Main view enabled an off-screen tree')
      filter.restore()
      filter.hide(camera, undefined, 'window')
      if (!trunk.visible || !crown.visible) throw Error('Trunk hid visible leaves')
      filter.restore()
      camera.position.x = 12
      filter.hide(camera, undefined, 'window')
      if (crown.visible) throw Error('Off-screen leaves were not tested independently')
      filter.restore()
      if (!crown.visible) throw Error('Leaf visibility was not restored')
    }
    // Visibility can change twice between uploads. Leaving and returning
    // to a cell must preserve the visible transforms and their tint.
    {
      const source = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 4)
      const rows = new T.Group()
      const matrix = new T.Matrix4()
      const colour = new T.Color()
      for (let i = 0; i < 4; i++) {
        source.setMatrixAt(i, matrix.makeTranslation(10 * i, 0, 0))
        source.setColorAt(i, colour.setRGB(i / 4, 0, 0))
      }
      source.computeBoundingSphere()
      const select = visibleInstances(source, rows, 5)
      const view = rows.children[0]
      const right = box => box.min.x > 15
      select(right)
      if (!view.boundingSphere?.center.equals(source.boundingSphere.center))
        throw Error('First partial view changed the original draw order')
      source.visible = false
      select(right)
      if (view.visible) throw Error('Hidden instance batch is still drawing')
      source.visible = true
      select(right)
      view.getMatrixAt(0, matrix)
      if (!view.visible || view.count !== 2 || matrix.elements[12] !== 20)
        throw Error('Lost instance rows after the batch returned')
      select(() => false)
      source.setColorAt(3, colour.setRGB(0.25, 0, 0))
      source.instanceColor.needsUpdate = true
      select(right)
      view.getColorAt(1, colour)
      if (colour.r !== 0.25) throw Error('Stale tint in a restored batch')
    }
    // Facing the other way must reverse whole distant groves, without
    // reordering the cards inside them or detaching their tint.
    {
      const source = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 5)
      source.name = 'distant-trees'
      const rows = new T.Group()
      const m = new T.Matrix4()
      const positions = [3, 126, 14, 250, 164]
      positions.forEach((x, i) => {
        source.setMatrixAt(i, m.makeTranslation(x, 0, 0))
        source.setColorAt(i, new T.Color(x, 0, 0))
      })
      const select = visibleInstances(source, rows, 50)
      const view = rows.children[0]
      function check(yaw, expected) {
        select(() => true, undefined, m.makeRotationY(yaw))
        const actual = Array.from({ length: view.count }, (_, i) => view.instanceMatrix.array[i * 16 + 12])
        if (actual.join() !== expected.join() || actual.some((x, i) => view.instanceColor.getX(i) !== x))
          throw Error('Distant tree overlap order or tint changed')
      }
      check(Math.PI / 2, [250, 126, 164, 3, 14])
      const version = view.instanceMatrix.version
      check(Math.PI / 2, [250, 126, 164, 3, 14])
      if (view.instanceMatrix.version !== version) throw Error('Unchanged trees were uploaded again')
      check(-Math.PI / 2, [3, 14, 126, 164, 250])
    }
    // A lake render is nested inside the eye render. The outer draw
    // commands still reference the original group objects at this point.
    {
      const mesh = new T.Mesh(new T.PlaneGeometry(200, 240, 120, 120))
      const batch = visibleTiles(mesh)
      batch.select(box => box.min.y > 15)
      const eye = mesh.geometry.groups
      const before = JSON.stringify(eye)
      batch.select(box => box.max.y < -30, true)
      if (!eye.length || JSON.stringify(mesh.geometry.groups) === before || JSON.stringify(eye) !== before)
        throw Error('Lake draw overwrote the main draw ranges')
      batch.resume()
      if (JSON.stringify(mesh.geometry.groups) !== before) throw Error('Lost main draw ranges')
      batch.restore()
    }
    const photo = await loadScene(false)
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:1076px;height:1023px;position:fixed;inset:0'
    document.body.append(canvas)
    let game, draw, water
    const render = photo.render
    photo.render = (renderer, scene, camera, ...args) => {
      render(renderer, scene, camera, ...args)
      draw = { renderer, scene, camera }
    }
    try {
      game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined, photo, {
        place: places.find(p => p.name === '阅新广场'),
        mode: 'walk',
        preset: null,
      })
      const { renderer, scene, camera } = draw
      // Own a reflector so each comparison can force the same fresh
      // reflection, including on the second draw with an unchanged lens.
      const original = scene.getObjectByName('campus-water')
      original.visible = false
      original.name = 'inactive-water'
      water = addWater(scene, true)
      const terrain = scene.getObjectByName('campus-terrain')
      const surface = scene.getObjectByName('campus-water')
      const { geometry, material } = terrain
      const gl = renderer.getContext()
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      renderer.info.autoReset = false
      function capture(walking, reflect) {
        renderer.info.reset()
        // A full-size view offset preserves the projection but requests
        // the conservative, uncropped path used for off-axis lenses.
        if (!walking && reflect) camera.setViewOffset(w, h, 0, 0, w, h)
        water.update(camera, reflect)
        const mirror = water.reflection()
        const wet = surface.visible
        render(renderer, scene, camera, walking, mirror)
        if (terrain.geometry !== geometry || terrain.material !== material || !terrain.visible)
          throw Error('Partial campus geometry leaked into the next pass')
        if (surface.visible !== wet || mirror?.switchView)
          throw Error('Lake visibility leaked into the next pass')
        if (!walking && reflect) camera.clearViewOffset()
        const pixels = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (gl.isContextLost() || gl.getError()) throw Error('WebGL failure')
        return { pixels, triangles: renderer.info.render.triangles, mirror: !!mirror }
      }
      const results = []
      for (const [x, y, z, yaw, pitch, reflect = false, roll = 0, fov = 73, farBank = false] of [
        [0, 1.865, 84, 0, 0.12],
        [0, 0.95, 62, 0, 0.12],
        [16, 1.76, 56, -0.46, 0.14],
        [-18, 1.86, 43, 0.58, 0.24],
        [2, 1.76, 27, 0, 0.34],
        [0, 1.77, 53, Math.PI, 0],
        [-55, 1.77, 20, 1.6, 0.05],
        [39, 1.77, -31, -2.5, 0.085],
        [0, 1.77, -96, Math.PI, 0.12],
        [-30, 1.79, -105, 2.71, 0.07],
        [102, 1.77, 44, -0.76, 0.09],
        [4, 1.8, -260, Math.PI, 0.05],
        [0, 1.865, 84, 0, 0.12, true],
        [0, 0.95, 62, 0, 0.12, true, 0.064, 77],
        [-44, 1.8, 40, -1.4, -0.04, true],
        [-75, 1.86, -45, -1.05, -0.1, true],
        [-142, 2, -118, -2.55, -0.07, true],
        [-94, 1.2, -145, 3.12, 0.03, true, 0.051, 45],
        [-41, 1.85, -298, 0, -0.07, true],
        [-31, 2, -362, Math.PI, 0.05, true, -0.05, 84],
        [-69.83, 1.56, 17.67, -1.309, 0.087, true, 0, 48],
        [-106.96, 2.25, -42.09, -0.087, -0.087, true, 0, 47],
        [-112, 2, -64, 2.85, -0.16, true, 0.034, 61],
        // The far bank is outside the main camera but visible in the water.
        [-119, 2, -38, -1.18, -0.34, true, 0, 26, true],
        [-224, 144, -263, 2.635, -0.614, true, 0, 44],
        // Full-height doors, notches in the main building and side
        // windows that require both the room and the opposing street.
        [0, 1.79, 12, 0, 0.02, true],
        [0.3, 1.67, 5.5, 0.125, 0.02, true],
        [1.95, 2.1, -3, 2.92, 0.04, true],
        [-124.57, 2.716, 76.987, 0.377, -0.436, true, 0, 42],
        [-122.31, 2.72, 77.424, -0.479, -0.28, true, 0, 46],
        [-108.56, 5.588, -303.17, 3.012, -0.227, true, 0, 47],
        [-30.2, 49.25, 109.34, 0.272, -0.28, true, 0, 44],
        [-20.24, 3.28, 103.69, -2.905, -0.3316, true, 0, 54],
        [-9.86, 3.68, 143.85, -0.1645, -0.0524, true, 0, 44],
      ]) {
        camera.position.set(x, y, z)
        camera.rotation.set(pitch, -yaw, roll, 'YXZ')
        camera.fov = fov
        camera.updateProjectionMatrix()
        water.update(camera, true)
        render(renderer, scene, camera, false)
        const a = capture(false, reflect),
          b = capture(true, reflect)
        if (farBank) {
          const extra = scene.children.some(o =>
            o.visible && o.name.startsWith('foliage-') && o.userData.mirrorCount > o.count,
          )
          if (!b.mirror || !extra) throw Error('Missing reflection-only foliage')
        }
        let changed = 0,
          difference = 0
        for (let i = 0; i < a.pixels.length; i += 4) {
          const diff = Math.max(
            Math.abs(a.pixels[i] - b.pixels[i]),
            Math.abs(a.pixels[i + 1] - b.pixels[i + 1]),
            Math.abs(a.pixels[i + 2] - b.pixels[i + 2]),
          )
          difference += diff
          if (diff > 5) changed++
        }
        results.push({
          eye: [x, y, z],
          before: a.triangles,
          after: b.triangles,
          mirror: b.mirror,
          changed,
          difference,
        })
      }
      if (results[0].after >= results[0].before * 0.75) throw Error('No plaza speedup')
      const windows = results.filter(r => r.eye[0] === -124.57 || r.eye[0] === -108.56)
      if (windows.some(r => r.after >= r.before * 0.65)) throw Error('Window still drawing the hidden campus')
      if (!results.some(r => r.mirror && r.after < r.before)) throw Error('No live mirror was tested')
      const bad = results.filter(r => r.changed > w * h * 0.0001 || r.difference > w * h * 0.02)
      if (bad.length) throw Error('Visible geometry changed ' + JSON.stringify(bad))
      return results
    } finally {
      water?.dispose()
      game?.dispose()
      canvas.remove()
    }
  })
}
