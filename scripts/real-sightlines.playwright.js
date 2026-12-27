// Run on /game under Vite. Re-enter the same orbit from both directions.
// Read back inside the real draw so this also works with a transient WebGL buffer.
;async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  return page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { places } = await import('/src/binhai3d/routes.ts')
    const photo = await loadScene(false)
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:1280px;height:720px;position:fixed;inset:0'
    document.body.append(canvas)
    const original = photo.render,
      state = { pins: [], paused: false }
    let frame = 0,
      whole = false,
      shot,
      game
    photo.render = function (renderer, scene, camera) {
      original.call(photo, renderer, scene, camera)
      const gl = renderer.getContext()
      if (gl.isContextLost() || gl.getError()) throw Error('WebGL failure')
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const width = whole ? w : Math.round((157 * w) / 1280),
        height = whole ? h : Math.round((69 * h) / 720)
      const pixels = new Uint8Array(4 * width * height)
      gl.readPixels(
        whole ? 0 : Math.round((554 * w) / 1280),
        whole ? 0 : Math.round(((720 - 311) * h) / 720),
        width,
        height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      )
      const near = scene.getObjectByName('recesses-surveyed-walls-tower')
      const far = scene.children.find((o) => o.userData.surface === 'surveyed-walls-tower')
      shot = {
        pixels,
        near: near.visible,
        far: far.visible,
        position: [...camera.position.toArray(), ...camera.rotation.toArray(), camera.fov],
      }
      frame++
    }
    try {
      game = start(canvas, document.createElement('canvas'), state, true, undefined, photo)
      const gate = places.find((p) => p.name === '学府路南门')
      async function capture(view) {
        const last = frame
        game.see(view)
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        if (frame === last) throw Error('Missing render')
        return shot
      }
      const fixed = (x, z, angle, distance, tilt, elevation) => ({
        ...gate,
        at: [x, z],
        angle,
        distance,
        tilt,
        elevation,
      })
      const result = []
      for (const [close, middle, distant] of [
        // Original audit coordinates are independent of the revised camera presets.
        [
          fixed(-2.32, 11.33, -1.57, 228.67, 17.25, 3.4),
          fixed(-0.8, 54, -1.87, 282, 17.5, 4.1),
          fixed(0.12, 122, -2.72, 285, 18.31, 3.46),
        ],
        ['A16', 'A15', 'A14'].map((key) => photo.viewpoint(gate, key)),
      ]) {
        await capture(close)
        const a = await capture(middle)
        await capture(distant)
        const b = await capture(middle)
        if (a.position.join() !== b.position.join() || a.near !== b.near || a.far !== b.far)
          throw Error('Path-dependent elevation')
        let sum = 0,
          min = 255,
          max = 0
        for (let i = 0; i < a.pixels.length; i++)
          if (i % 4 !== 3) {
            sum += Math.abs(a.pixels[i] - b.pixels[i])
            min = Math.min(min, a.pixels[i])
            max = Math.max(max, a.pixels[i])
          }
        const error = sum / (a.pixels.length * 0.75)
        if (error > 1 || max - min < 85) throw Error('Window readback ' + [error, min, max])
        result.push({ error, min, max })
      }
      // Go through the transition, including the overlap, at a fixed focal length.
      const stages = new Set()
      for (const distance of [165, 258, 286, 310, 345, 369, 403, 428, 480]) {
        const { near, far } = await capture(fixed(0, 10, 0, distance, 18, 12))
        if (!near && !far) throw Error('Missing elevation')
        stages.add(near ? (far ? 'both' : 'near') : 'far')
      }
      if (stages.size !== 3) throw Error('Missing transition ' + [...stages])
      // A17 and A18 are close enough to share the moving shadow camera.
      // A preset must still rebuild the shadow casters for its own lens.
      // Compare the whole frame, including water, to a direct arrival.
      whole = true
      const settled = []
      const zoom = async () => {
        game.zoom(1.0014)
        for (let i = 0; i < 5; i++) await new Promise((done) => requestAnimationFrame(done))
        return shot
      }
      for (const [id, target] of [
        ['main', places[0]],
        ['A17', photo.viewpoint(gate, 'A17')],
        ['A18', photo.viewpoint(places[0], 'A18')],
      ]) {
        await capture(target)
        const last = frame
        const stopped = await zoom()
        const draws = frame - last
        if (draws !== 2) throw Error('Expected one settling frame ' + [id, draws])
        await capture(photo.viewpoint(gate, 'P36'))
        game.see(target)
        const direct = await zoom()
        if (stopped.position.join() !== direct.position.join()) throw Error('Unexpected target ' + id)
        let changed = 0
        for (let i = 0; i < direct.pixels.length; i++) if (stopped.pixels[i] !== direct.pixels[i]) changed++
        if (changed) throw Error('Inconsistent light or reflection ' + [id, changed])
        settled.push({ id, draws, changed })
      }
      return { frames: frame, stages: [...stages], result, settled }
    } finally {
      if (game) game.dispose()
      else photo.dispose()
      canvas.remove()
    }
  })
}
