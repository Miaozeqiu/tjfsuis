// Playwright CLI run-code on Vite. Check the instanced coat, the skinned
// contact probes and the actual material at the edge of the silhouette.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { fleece } = await import('/src/binhai3d/fleece.ts')
    const { referenceLength } = await import('/src/binhai3d/plushCoat.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const check = (ok, message) => {
      if (!ok) throw Error(message)
    }
    const material = fleece()
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 90)
    const frame = { domElement: { height: 720 } }
    const results = []
    for (const kind of ['bunny', 'capy', 'otter', 'panda', 'nemo']) {
      const template = student(kind, material)
      const root = template.clone()
      const other = template.clone()
      rig(root, kind).pose(0, 0, 0, false, true)
      rig(other, kind)
      root.updateMatrixWorld(true)
      const skin = root.getObjectByName('plush-' + kind)
      const coat = skin.getObjectByName('undercoat')
      const copy = other.getObjectByName('undercoat')
      const shell = coat.geometry
      check(coat.skeleton === skin.skeleton && coat.skeleton !== copy.skeleton, 'pose sharing ' + kind)
      check(shell === copy.geometry && shell.isInstancedBufferGeometry, 'duplicate shells ' + kind)
      for (const key of ['position', 'skinWeight', 'skinIndex', 'color', 'plushComb']) {
        check(shell.attributes[key] === skin.geometry.attributes[key], 'duplicate attribute ' + key)
      }
      const { plushSurface, plushComb, position, skinIndex } = shell.attributes
      const drawn = new Set(skin.geometry.index.array)
      let probes = 0
      for (let i = 0; i < position.count; i++) {
        const tag = plushSurface.getX(i)
        if (tag <= 1 || tag >= 1.5) continue
        check(!drawn.has(i), 'spike in skin index ' + kind)
        probes++
      }
      check(probes > 100, 'missing contact probes ' + kind)
      const base = new Set(shell.index.array)
      let ears = 0,
        upwards = 0,
        belly = 0,
        downwards = 0
      for (const i of base) {
        check(plushSurface.getX(i) === 1, 'fur on accessory ' + kind)
        const bone = skin.skeleton.bones[skinIndex.getX(i)].name
        if (kind === 'nemo' && bone.startsWith('ear.')) {
          ears++
          if (plushComb.getY(i) > 0) upwards++
        }
        if (kind === 'nemo' && position.getZ(i) > 0.31 && position.getY(i) < 0.8) {
          belly++
          if (plushComb.getY(i) < 0) downwards++
        }
      }
      if (kind === 'nemo') {
        check(ears > 100 && upwards > ears * 0.98, 'inverted ear brush')
        check(belly > 100 && downwards > belly * 0.98, 'inverted belly brush')
        scene.add(root)
      }
      function sample(z) {
        camera.position.z = z
        camera.updateMatrixWorld()
        skin.onBeforeRender(frame, scene, camera)
        coat.onBeforeRender(frame, scene, camera)
        const layers = shell.instanceCount
        const triangles = (skin.geometry.index.count + layers * shell.index.count) / 3
        skin.onAfterRender()
        coat.onAfterRender()
        check(
          copy.geometry.instanceCount === 0 && skin.geometry.drawRange.count === Infinity,
          'leaked LOD',
        )
        return { layers, triangles }
      }
      const close = sample(2),
        middle = sample(8),
        far = sample(30)
      check(close.layers === 19 && middle.layers > 0 && !far.layers, 'layer selection ' + kind)
      const levels = shell.getAttribute('pileLevel')
      check(levels.count === close.layers, 'unused layer heights')
      for (let i = 0; i < levels.count; i++) {
        const h = levels.getX(i)
        check(h > 0 && h < 1 && (!i || levels.getY(i) > levels.getY(i - 1)), 'invalid pile level')
        for (let j = 0; j < i; j++) check(Math.abs(h - levels.getX(j)) > 0.04, 'duplicate shell')
      }
      check(close.triangles > middle.triangles && middle.triangles > far.triangles, 'density ' + kind)
      check(sample(2).triangles === close.triangles, 'zoom changed geometry ' + kind)
      scene.overrideMaterial = material
      check(sample(2).layers === 0, 'duplicated shadow ' + kind)
      scene.overrideMaterial = null
      results.push([kind, close.layers, middle.layers, far.layers])
    }

    // A missing attribute or a pass that never submits instances can leave
    // plausible geometry statistics. Check the pixels from the real shader.
    const n = 320
    const renderer = new T.WebGLRenderer()
    const targets = [new T.WebGLRenderTarget(n, n)]
    const samples = Math.min(4, renderer.capabilities.maxSamples)
    if (samples > 1) targets.push(new T.WebGLRenderTarget(n, n, { samples }))
    try {
      renderer.setSize(n, n)
      scene.add(new T.HemisphereLight(0xffffff, 0xf4c6af, 2.2))
      const lens = new T.OrthographicCamera(-0.68, 0.68, 0.68, -0.68, 0.1, 12)
      lens.position.set(0, 1.5, 4)
      const actor = scene.children[0]
      const coat = actor.getObjectByName('undercoat')
      function capture(target, visible, view = lens) {
        coat.visible = visible
        renderer.setRenderTarget(target)
        renderer.render(scene, view)
        renderer.setRenderTarget(null)
        const pixels = new Uint8Array(target.width * target.height * 4)
        renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
        check(renderer.info.render.calls === (visible ? 2 : 1), 'unexpected colour pass count')
        return pixels
      }
      const changedPixels = targets.map((target) => {
        const skin = capture(target, false),
          full = capture(target, true),
          repeat = capture(target, true)
        let changes = 0
        for (let i = 0; i < full.length; i += 4) {
          if (Math.abs(skin[i] - full[i]) > 1) changes++
          check(
            full[i] === repeat[i] && full[i + 1] === repeat[i + 1] && full[i + 2] === repeat[i + 2],
            'static fur shimmer',
          )
        }
        check(changes > n * n * 0.02, 'undercoat not visible')
        return { samples: target.samples, changes }
      })
      // Look for single tall spikes on the two ear crowns. Comparing to
      // both neighbours cancels the slope of each ear. Also require a
      // visible fringe so a bare skin cannot pass the smoothness test.
      const size = 840
      const ears = new T.OrthographicCamera(-0.48, 0.48, 2.18, 1.22, 0.06, 12)
      ears.position.z = 4
      const profiles = targets.map(({ samples }) => {
        const close = new T.WebGLRenderTarget(size, size, { samples })
        close.texture.userData.furMask = true
        function outline(visible) {
          const pixels = capture(close, visible, ears)
          return Int32Array.from({ length: size }, (_, x) => {
            let y = size - 1
            while (y >= 0 && pixels[4 * (x + size * y)] < 60) y--
            return y
          })
        }
        try {
          const bare = outline(false)
          const rim = outline(true)
          let count = 0,
            spikes = 0,
            length = 0
          for (let x = 4; x < size - 4; x++) {
            const distance = Math.abs(x / size - 0.5)
            if (distance < 0.213 || distance > 0.37) continue
            if (rim[x] - (rim[x - 4] + rim[x + 4]) / 2 >= 3) spikes++
            length += rim[x] - bare[x]
            count++
          }
          check(spikes < count * 0.05, 'spiky ear silhouette ' + spikes)
          check(length > count * 2, 'missing ear fringe ' + length / count)
          return { samples, spikes, columns: count, extension: length / count }
        } finally {
          close.dispose()
        }
      })
      // At follow scale, measure just the fur outside the bare cheek.
      // A few detached tips can look wide while leaving the roots empty.
      const follow = lens.clone()
      follow.zoom = (2.15 * (follow.right - follow.left)) / (n * referenceLength)
      follow.position.y = actor.getObjectByName('head').getWorldPosition(new T.Vector3()).y - 0.09
      follow.updateProjectionMatrix()
      const cheeks = targets.map((target) => {
        target.texture.userData.furMask = true
        const bare = capture(target, false, follow)
        const full = capture(target, true, follow)
        delete target.texture.userData.furMask
        const covered = (pixels, x, y) => pixels[4 * (x + n * y) + 3] < 128
        let added = 0,
          gaps = 0,
          rows = 0
        for (let y = n / 2 - 13; y <= n / 2 + 13; y++) {
          for (const step of [1, -1]) {
            let found = false
            for (let x = step > 0 ? 0 : n - 1; x !== n / 2; x += step) {
              if (covered(bare, x, y)) break
              if (covered(full, x, y)) {
                added++
                found = true
              } else if (found) gaps++
            }
            rows++
          }
        }
        check(added > 0.65 * rows, 'missing cheek tufts ' + added / rows)
        check(gaps < 0.2 * added, 'detached cheek tufts ' + gaps)
        return { samples: target.samples, extension: added / rows, gaps }
      })
      // Push the lower belly into an elevated floor. With a level camera
      // the floor bisects the target. Read the actual deformed silhouette.
      actor.position.y = lens.position.y = 1.25
      actor.rotation.y = 0.4
      actor.getObjectByName('chest').position.y -= 0.52
      const side = capture(targets[0], true)
      const red = (x, y) => side[4 * (x + n * y)]
      let contacts = 0
      for (let x = 0; x < n; x++) {
        if (red(x, n / 2 + 1) > 0) contacts++
        for (let y = 0; y < n / 2; y++) check(!red(x, y), 'rendered fur below ground')
      }
      check(contacts > 50, 'missing contact silhouette')
      check(renderer.getContext().getError() === 0, 'WebGL error')
      return { layers: results, changedPixels, profiles, cheeks, contacts }
    } finally {
      renderer.setRenderTarget(null)
      for (const target of targets) target.dispose()
      material.dispose()
      material.undercoat.dispose()
      renderer.dispose()
    }
  })
