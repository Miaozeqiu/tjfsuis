// Compare the plaza against its diffuse-only response at the specular
// angle of the afternoon sun. Include the two darker stone bands.
;async (page) =>
  page.evaluate(async () => {
    const { loadScene } = await import('/src/real3d/index.ts')
    const { applySky } = await import('/src/real3d/irradiance.ts')
    const { squareInlays } = await import('/src/real3d/plaza.ts')
    const { squareLevel } = await import('/src/binhai3d/roads.ts')
    const src = performance.getEntriesByType('resource').find((e) => /\/three\.js(\?|$)/.test(e.name))
    const T = await import(src.name)
    const photo = await loadScene(false)
    const scene = new T.Scene()
    photo.windows.plaza({ scene })
    const stone = scene.getObjectByName('yuexin-paving')
    const volume = new T.Data3DTexture(new Uint8Array([0, 128, 128, 0]), 1, 1, 1)
    volume.needsUpdate = true
    applySky(stone.material, volume, true, undefined, { value: new T.Vector2(24, 910) })
    const renderer = new T.WebGLRenderer()
    const target = new T.WebGLRenderTarget(64, 64)
    const sun = new T.DirectionalLight(0xffddb2, 6.85)
    sun.position.copy(photo.sunOffset)
    scene.add(sun)
    const camera = new T.OrthographicCamera(-0.14, 0.14, 0.052, -0.052, 0.01, 50)
    const pixels = new Uint8Array(64 * 64 * 4)
    const errors = []
    renderer.debug.onShaderError = (gl, program, v, f) =>
      errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
    try {
      const strength = stone.material.specularIntensity
      const measure = (z, specular) => {
        const point = new T.Vector3(1.2, squareLevel, z)
        camera.position
          .copy(sun.position)
          .multiply(new T.Vector3(-1, 1, -1))
          .setLength(12)
          .add(point)
        camera.lookAt(point)
        stone.material.specularIntensity = specular
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        renderer.readRenderTargetPixels(target, 0, 0, 64, 64, pixels)
        let green = 0,
          roughness = 255
        for (let i = 0; i < pixels.length; i += 4) {
          green += pixels[i + 1]
          roughness = Math.min(roughness, pixels[i + 3])
        }
        return { green: green / 4096, roughness: roughness / 255 }
      }
      // Grey stone, rose band and charcoal band, in the A17 ground plane.
      const frame = squareInlays.centreZ + squareInlays.outerZ
      const samples = [frame + 2, frame + 4, frame].map((z) => {
        const base = measure(z, 0)
        const current = measure(z, strength)
        const bright = measure(z, 1)
        const sheen = (current.green - base.green) / (bright.green - base.green)
        return { z, green: current.green, sheen, roughness: current.roughness }
      })
      if (
        errors.length ||
        samples.some((s) => !(s.roughness > 0.74 && s.sheen > 0.01 && s.sheen < 0.22)) ||
        samples[0].green - samples[2].green < 28
      )
        throw Error(JSON.stringify({ errors, samples }))
      return samples
    } finally {
      renderer.dispose()
      target.dispose()
      volume.dispose()
      stone.material.dispose()
      stone.geometry.dispose()
      photo.dispose()
    }
  })
