// Playwright CLI run-code on Vite. Lay the real coat flat with no
// tangential bend so each shell samples the same roots at the same pixels.
;async (page, capture = false) =>
  page.evaluate(async (capture) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { student } = await import('/src/binhai3d/plush.ts')
    const { fleece } = await import('/src/binhai3d/fleece.ts')
    const { rig } = await import('/src/binhai3d/gait.ts')
    const { pileRange, referenceLength } = await import('/src/binhai3d/plushCoat.ts')
    const material = fleece()
    const root = student('nemo', material).clone()
    rig(root, 'nemo')
    const coat = root.getObjectByName('undercoat')
    const levels = coat.geometry.getAttribute('pileLevel')
    const heights = Array.from({ length: levels.count }, (_, i) => levels.getX(i))
    const size = 368
    // The camera sees a 72 mm patch up close. At follow scale the same
    // plane must still fill the target with 15 mm projecting to 2.15 px.
    const followPixels = 2.15
    const followWidth = (size * referenceLength) / followPixels
    const plane = new T.PlaneGeometry(followWidth, followWidth)
    const geometry = new T.InstancedBufferGeometry()
    geometry.setIndex(plane.index)
    for (const [name, attr] of Object.entries(plane.attributes)) geometry.setAttribute(name, attr)
    const uniform = (name, values) =>
      geometry.setAttribute(
        name,
        new T.Float32BufferAttribute(Array(4).fill(values).flat(), values.length),
      )
    uniform('color', [1, 1, 1])
    uniform('plushSurface', [1])
    uniform('plushComb', [0, 0, 1, 1 / pileRange])
    const level = new T.InstancedBufferAttribute(new Float32Array(2), 2)
    geometry.setAttribute('pileLevel', level)
    geometry.instanceCount = 1
    const scene = new T.Scene()
    scene.background = new T.Color('#35232a')
    scene.add(new T.Mesh(geometry, coat.material), new T.HemisphereLight('#ffebc9', '#ffebc9', 3))
    const camera = new T.OrthographicCamera(-0.036, 0.036, 0.036, -0.036, 0.01, 2)
    camera.position.z = 0.6
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    const pixels = new Uint8Array(size * size * 4)
    const samples = Math.min(4, renderer.capabilities.maxSamples)
    const msaa = samples > 1 ? new T.WebGLRenderTarget(size, size, { samples }) : null
    if (msaa) msaa.texture.userData.furMask = true
    const result = {}
    function drawLayer(target, row) {
      level.setXY(0, levels.getX(row), levels.getY(row))
      level.needsUpdate = true
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      if (target) renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
      else gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    }
    function checkLayers(target) {
      const inside = new Uint8Array(size * size).fill(1)
      const name = target ? 'msaa' : 'single'
      let previous = inside.length
      let detached = 0
      for (let height = 5; height <= 95; height += 5) {
        const row = heights.findIndex((h) => Math.abs(h - height / 100) < 0.0001)
        if (row < 0) throw Error('missing coat level ' + height)
        drawLayer(target, row)
        let count = 0
        let outside = 0
        for (let i = 0; i < inside.length; i++) {
          // A resolved campus pixel can contain a single covered sample.
          // On the opaque canvas the white patch is over a dark background.
          const covered = Number(target ? pixels[4 * i + 3] < 255 : pixels[4 * i] > 130)
          count += covered
          if (covered && !inside[i]) outside++
          inside[i] = covered
        }
        if (!count || count >= previous) throw Error(name + ' empty or non-tapering level ' + height)
        if (outside > count * 0.001) throw Error(name + ' detached tips ' + height + ' ' + outside)
        previous = count
        detached += outside
        if ([20, 55, 80].includes(height)) {
          result[name + height] = count / inside.length
          if (capture && !target) result['field' + height] = renderer.domElement.toDataURL()
        }
      }
      result[name + 'TipPixels'] = previous
      result[name + 'Detached'] = detached
    }
    // Keep the actual layer gates. A close-up can look fine even when
    // minification removes all but the lowest shell on the player.
    function checkFollow(target) {
      camera.zoom = 0.072 / followWidth
      camera.updateProjectionMatrix()
      const coverage = []
      for (const height of [0.4, 0.65, 0.8]) {
        const row = heights.findIndex((h) => Math.abs(h - height) < 0.0001)
        if (row < 0 || levels.getY(row) >= followPixels) throw Error('missing follow layer ' + height)
        drawLayer(target, row)
        let sum = 0
        for (let i = 0; i < pixels.length; i += 4) {
          sum += target ? 1 - pixels[i + 3] / 255 : Number(pixels[i] > 130)
        }
        coverage.push(sum / (size * size))
      }
      const [base, middle, outer] = coverage
      if (!(base > middle && middle > outer && middle > 0.01 && outer > 0.00025))
        throw Error('lost follow-scale fur ' + coverage)
      result[target ? 'msaaFollow' : 'singleFollow'] = coverage
    }
    try {
      renderer.setSize(size, size)
      checkLayers(null)
      if (msaa) checkLayers(msaa)
      checkFollow(null)
      if (msaa) checkFollow(msaa)
      for (const [value, min, max] of [
        [result.single20, 0.4, 0.85],
        [result.single55, 0.13, 0.46],
        [result.single80, 0.01, 0.17],
      ]) {
        if (!(min < value && value < max)) throw Error('unexpected coat coverage ' + value)
      }
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error')
      return result
    } finally {
      renderer.setRenderTarget(null)
      msaa?.dispose()
      geometry.dispose()
      plane.dispose()
      material.undercoat.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, capture)
