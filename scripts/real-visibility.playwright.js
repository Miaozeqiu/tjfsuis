// Same camera, lighting, LODs and render targets, with and without the
// walking visibility pass. Run under Vite on a page without another tour.
async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const { places } = await import('/src/binhai3d/routes.ts')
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
      const gl = renderer.getContext()
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      renderer.info.autoReset = false
      function capture(walking, reflect) {
        renderer.info.reset()
        water.update(camera, reflect)
        const mirror = water.reflection()
        render(renderer, scene, camera, walking, mirror)
        const pixels = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (gl.isContextLost() || gl.getError()) throw Error('WebGL failure')
        return { pixels, triangles: renderer.info.render.triangles, mirror: !!mirror }
      }
      const results = []
      for (const [x, y, z, yaw, pitch, reflect = false, roll = 0, fov = 73] of [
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
      ]) {
        camera.position.set(x, y, z)
        camera.rotation.set(pitch, -yaw, roll, 'YXZ')
        camera.fov = fov
        camera.updateProjectionMatrix()
        water.update(camera, true)
        render(renderer, scene, camera, false)
        const a = capture(false, reflect),
          b = capture(true, reflect)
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
