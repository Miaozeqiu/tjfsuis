// A low sun just behind the crown used to turn entire sprays into white
// highlights. Measure both tree textures using the Binhai sun and a linear
// target, before tone mapping. Check the shadow caster uses the same rib.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const { photoTrees } = await import('/src/real3d/trees.ts')
    const root = '/game/real/'
    const [{ scene: model }, ash, oak] = await Promise.all([
      new GLTFLoader().loadAsync(root + 'campus-trees.glb'),
      ...['ash', 'oak'].map((id) => new T.TextureLoader().loadAsync(root + id + '.png')),
    ])
    ash.colorSpace = oak.colorSpace = T.SRGBColorSpace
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
    const results = []
    try {
      for (const index of [0, 1]) {
        const scene = new T.Scene()
        const trees = photoTrees(model, { ash, oak }, true)
        trees.plant(scene, [{ x: 0, z: 0, h: 9, width: 9, angle: 0.54, index }])
        trees.update(camera, 0, 720)
        const sun = new T.DirectionalLight(0xffddb2, 6.85)
        sun.position.set(-387, 108, -75)
        scene.add(sun, new T.HemisphereLight(0xc9e4ff, 0xd4bfab, 1.39))
        for (const mesh of scene.children) {
          if (mesh.name.startsWith('bark-')) mesh.visible = false
          if (!mesh.name.startsWith('foliage-')) continue
          const { normal, position, uv } = mesh.geometry.attributes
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
        const sample = { index, visible, bright, clipped }
        if (errors.length || visible < 8000 || bright < visible * 0.01 || clipped > visible * 0.005)
          throw Error(JSON.stringify({ sample, errors }))
        results.push(sample)
        scene.traverse((o) => {
          if (o.isMesh) {
            o.customDepthMaterial?.dispose()
            o.material.dispose()
            o.geometry.dispose()
            o.dispose?.()
          }
        })
      }
      return results
    } finally {
      renderer.dispose()
      target.dispose()
      ash.dispose()
      oak.dispose()
    }
  })
