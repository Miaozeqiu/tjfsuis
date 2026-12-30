// A low sun just behind the crown used to turn entire sprays into white
// highlights. Measure both tree textures using the Binhai sun and a linear
// target, before tone mapping. Check the shadow caster uses the same rib.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { GLTFLoader } = T
    const { photoTrees } = await import('/src/real3d/trees.ts')
    const { shootOutline } = await import('/src/real3d/branchlets.ts')
    const root = '/game/real/'
    const [{ scene: model }, maps] = await Promise.all([
      new GLTFLoader().loadAsync(root + 'campus-trees.glb'),
      T.treeTextures(),
    ])
    const { branchlets } = maps
    // The clipped tips still need a filtering gutter around every occupied
    // texel, including mirrored variants on the reverse side of a tree.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = branchlets.image.width
    const tile = canvas.width / 4
    const ctx = canvas.getContext('2d')
    ctx.drawImage(branchlets.image, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    for (let y = 0; y < canvas.height; y++) {
      const shape = shootOutline[3 - Math.floor(y / tile)]
      const t = (2 * ((y % tile) + 0.5)) / tile
      const i = Math.floor(t)
      const span = shape[i] + (shape[i + 1] - shape[i]) * (t - i)
      for (let x = 0; x < canvas.width; x++) {
        if (!data[4 * (x + y * canvas.width) + 3]) continue
        if (Math.abs((2 * ((x % tile) + 0.5)) / tile - 1) + 0.025 > span)
          throw Error('Clipped blade ' + [x, y])
      }
    }
    const renderer = new T.WebGLRenderer({ alpha: true })
    const size = 240
    const target = new T.WebGLRenderTarget(size, size)
    const pixels = new Uint8Array(size * size * 4)
    const camera = new T.PerspectiveCamera(39, 1, 0.1, 80)
    camera.position.set(9, 8, 4)
    camera.lookAt(0, 6, 0)
    const errors = []
    renderer.debug.onShaderError = (gl, p, v, f) =>
      errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
    function dispose(scene) {
      scene.traverse((o) => {
        if (o.isMesh) {
          o.customDepthMaterial?.dispose()
          o.material.dispose()
          o.geometry.dispose()
          o.dispose?.()
        }
      })
    }
    const results = []
    try {
      for (const index of [0, 1]) {
        const scene = new T.Scene()
        const trees = photoTrees(model, maps, true)
        trees.plant(scene, [{ x: 0, z: 0, h: 9, width: 9, angle: 0.54, index }])
        trees.update(camera, 0, 720)
        const sun = new T.DirectionalLight(0xffddb2, 6.85)
        sun.position.set(-387, 108, -75)
        scene.add(sun, new T.HemisphereLight(0xc9e4ff, 0xd4bfab, 1.39))
        const tips = scene.getObjectByName('shoot-tips-' + index)
        const shoots = scene.getObjectByName('foliage-' + index + '-lod0')
        if (!tips?.count || !shoots?.count) throw Error('Missing foreground foliage')
        const bark = scene.getObjectByName('bark-' + index + '-lod0').material
        if (
          tips.material.normalMap !== maps.veins ||
          bark.normalMap !== maps.barkNormal ||
          maps.barkHeight.format !== T.RedFormat ||
          maps.barkArm.format !== T.RGFormat ||
          bark.aoMap !== maps.barkArm ||
          bark.roughnessMap !== maps.barkArm
        )
          throw Error('Missing near surface maps')
        const { position: sheet, twig: pivots, treeMask } = shoots.geometry.attributes
        const { socket, twig, rib, growth } = tips.geometry.attributes
        if (growth.getX(0) <= 0 || tips.geometry.index.count > 96000) throw Error('Foreground leaf budget')
        // The root of each new twig must lie exactly on the same scaled,
        // wind-animated centre rib used by the colour and depth passes.
        const anchors = new Map()
        const key = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)].join()
        for (let i = 5; i < sheet.count; i += 9) {
          const point = new T.Vector3().fromBufferAttribute(pivots, i)
          const anchor = point.clone().lerp(new T.Vector3().fromBufferAttribute(sheet, i), treeMask.getW(0))
          anchor.y = Math.max(anchor.y, point.y - 0.117)
          anchors.set(key(pivots, i), anchor)
        }
        const root = new T.Vector3()
        let branches = 0
        for (let i = 0; i < twig.count; i++) {
          if (rib.getY(i) >= 0 || (i && rib.getY(i - 1) < 0)) continue
          const anchor = anchors.get(key(twig, i))
          if (!anchor || root.fromBufferAttribute(socket, i).distanceTo(anchor) > 1e-5)
            throw Error('Detached twig ' + i)
          branches++
        }
        if (branches < 30) throw Error('Missing folded leaves')
        for (const mesh of scene.children) {
          if (mesh.name.startsWith('bark-')) mesh.visible = false
          if (!mesh.name.startsWith('foliage-')) continue
          const { normal, position, uv, skyAccess } = mesh.geometry.attributes
          let min = 1,
            max = 0
          if (!skyAccess.normalized || skyAccess.count !== position.count)
            throw Error('Missing canopy exposure')
          for (let i = 0; i < skyAccess.count; i++) {
            min = Math.min(min, skyAccess.getX(i))
            max = Math.max(max, skyAccess.getX(i))
          }
          if (max - min < 0.4) throw Error('Missing canopy contrast ' + [min, max])
          if (!mesh.castShadow || mesh.customDepthMaterial.map !== mesh.material.map)
            throw Error('Depth mismatch')
          const v = new T.Vector3(),
            w = new T.Vector3()
          const rows = mesh.name.endsWith('lod0') ? 3 : 2
          for (let i = 0; i < position.count; i += 3 * rows) {
            const dot = v.fromBufferAttribute(normal, i).dot(w.fromBufferAttribute(normal, i + 2 * rows))
            if (!(dot < 0.99 && uv.getX(i + rows) === 0.5 && uv.getX(i + rows + 1) === 0.5))
              throw Error('Flat shoot ' + i)
          }
        }
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
        let visible = 0,
          bright = 0,
          clipped = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 128) continue
          visible++
          if (pixels[i + 1] > 25) bright++
          if (pixels[i + 1] >= 250) clipped++
        }
        const sample = { index, visible, bright, clipped, branches }
        if (errors.length || visible < 8000 || bright < visible * 0.01 || clipped > visible * 0.005)
          throw Error(JSON.stringify({ sample, errors }))
        results.push(sample)
        dispose(scene)
      }
      // Isolate folded and hanging blades. Keeping their roughness, pigment
      // and projected coverage intact, turn off just the XY normal slopes.
      for (const willow of [false, true]) {
        const scene = new T.Scene()
        const trees = photoTrees(model, maps, true)
        trees.plant(scene, [{ x: 0, z: 0, h: 9, width: 9, angle: 0.54, index: 0, willow }])
        const tips = scene.getObjectByName(willow ? 'willow-strands' : 'shoot-tips-0')
        if (tips?.material.normalMap !== maps.veins) throw Error('Missing blade normal')
        camera.position.set(4, 5, 4)
        camera.fov = 21
        camera.lookAt(0, willow ? 4 : 6, 0)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld(true)
        trees.update(camera, 0, 720)
        for (const mesh of scene.children) mesh.visible = mesh === tips
        // Aim at a real blade rather than a gap in the canopy. Its relief
        // should be filtered away in the whole-crown test above.
        const { position, rib } = tips.geometry.attributes
        const matrix = new T.Matrix4()
        tips.getMatrixAt(0, matrix)
        const focus = new T.Vector3(),
          p = focus.clone()
        const axis = new T.Vector3(0.48, 0.83, 0.34).normalize()
        let best = -Infinity
        for (let j = 0; j < position.count; j++) {
          if (Math.abs(rib.getY(j) - 0.5) > 0.1) continue
          p.fromBufferAttribute(position, j).applyMatrix4(matrix)
          if (p.dot(axis) > best) {
            best = p.dot(axis)
            focus.copy(p)
          }
        }
        camera.position.copy(focus).addScaledVector(axis, 0.87)
        camera.lookAt(focus)
        const sun = new T.DirectionalLight(0xffeedc, 3)
        sun.position.set(322, 269, 320)
        scene.add(sun, new T.HemisphereLight(0xc9e4ff, 0xd4bfab, 1.39))
        const draw = (scale) => {
          tips.material.normalScale.setScalar(scale)
          renderer.render(scene, camera)
          renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
          return pixels.slice()
        }
        const smooth = draw(0)
        const full = draw(1)
        let visible = 0,
          changed = 0,
          strength = 0
        for (let k = 0; k < full.length; k += 4) {
          if (full[k + 3] !== smooth[k + 3]) throw Error('Normal altered alpha')
          if (!full[k + 3]) continue
          visible++
          const d = Math.abs(full[k + 1] - smooth[k + 1])
          if (d >= 2) changed++
          strength += d
        }
        const result = { willow, visible, changed, strength }
        if (errors.length || visible < 400 || changed < visible * 0.05)
          throw Error(JSON.stringify({ result, errors }))
        results.push(result)
        dispose(scene)
      }
      return results
    } finally {
      renderer.dispose()
      target.dispose()
      Object.values(maps).forEach((map) => map.dispose())
    }
  })
