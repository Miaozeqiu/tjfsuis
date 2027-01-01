// Compare cached lake views to fresh reflections and verify that dense-screen
// motion uses the same scene, returns to native samples and restores the lens.
;async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const { places } = await import('/src/binhai3d/routes.ts')
    const photo = await loadScene(false)
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:976px;height:620px;position:fixed;inset:0'
    document.body.append(canvas)
    let game, draw, water
    const render = photo.render
    photo.render = (renderer, scene, camera, ...args) => {
      render(renderer, scene, camera, ...args)
      draw = { renderer, scene, camera }
    }
    try {
      game = start(
        canvas,
        document.createElement('canvas'),
        { paused: true, pins: [] },
        true,
        undefined,
        photo,
        {
          place: places.find((p) => p.name === '阅新广场'),
          mode: 'walk',
          preset: null,
        },
      )
      const { renderer, scene, camera } = draw
      // Own a reflector so each comparison can force the same fresh
      // reflection, including on the second draw with an unchanged lens.
      const original = scene.getObjectByName('campus-water')
      original.visible = false
      original.name = 'inactive-water'
      water = addWater(scene, true)

      // Freeze the camera clock, not WebGL. Software rendering on CI can
      // take longer than the discontinuity timeout between individual frames.
      let ms = performance.now()
      Object.defineProperty(performance, 'now', { configurable: true, value: () => ms })
      const gl = renderer.getContext()
      let w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const sample = (read = true) => {
        ms += 16
        const lens = camera.projectionMatrix.clone(),
          inverse = camera.projectionMatrixInverse.clone()
        render(renderer, scene, camera, false, water.reflection(), true)
        if (!camera.projectionMatrix.equals(lens) || !camera.projectionMatrixInverse.equals(inverse))
          throw Error('Temporal projection drift')
        if (!read) return
        const pixels = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (gl.getError()) throw Error('Invalid WebGL')
        return pixels
      }
      const metrics = (a, b) => {
        let mean = 0,
          max = 0,
          over = 0,
          rms = 0
        for (let i = 0; i < a.length; i += 4) {
          const d =
            (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3
          mean += d
          max = Math.max(d, max)
          rms += d * d
          if (d > 12) over++
        }
        return [mean / (w * h), Math.sqrt(rms / (w * h)), over / (w * h), max].map((v) => +v.toFixed(5))
      }
      const reflections = [], budgetReflections = []
      const mesh = scene.getObjectByName('campus-water')
      for (const [x, y, z, yaw, pitch, fov, dx, dz] of [
        [-157, 1.8, -18, 0.08, 0.02, 73, 0.12, -0.12],
        [-119, 2, -38, 1.18, -0.115, 59, 0.14, -0.08],
        [-106.96, 2.25, -42.09, 0.087, -0.087, 47, 0.076, -0.05],
      ]) {
        camera.position.set(x, y, z)
        camera.rotation.set(pitch, yaw, 0, 'YXZ')
        camera.fov = fov
        camera.updateProjectionMatrix()
        water.update(camera, true)
        sample()
        camera.position.x += dx
        camera.position.z += dz
        water.update(camera)
        const cached = sample()
        if (!water.pending || !mesh.material.uniforms.eyeShift.value.length()) throw Error('No parallax')
        water.update(camera)
        const resolved = sample()
        if (water.pending) throw Error('Mirror kept stale result')
        water.update(camera, true)
        const fresh = sample()
        const error = metrics(cached, fresh)
        if (error[0] > 0.48 || error[2] > 0.012 || metrics(resolved, fresh)[0] > 0.005)
          throw Error('Reflection drift ' + JSON.stringify(error))
        reflections.push(error)
        // Exercise the wider, still guarded depth warp. An exact frame
        // must replace the cached probe immediately when movement ends.
        camera.position.x += dx * 1.65
        camera.position.z += dz * 1.65
        water.update(camera, false, true)
        const warped = sample()
        if (!water.pending) continue
        water.update(camera, false, true)
        const final = sample()
        water.update(camera, true)
        const reference = sample()
        const drift = metrics(warped, reference)
        if (drift[0] > 0.65 || drift[2] > 0.018 || metrics(final, reference)[0] > 0.005)
          throw Error('Loaded reflection drift ' + JSON.stringify(drift))
        budgetReflections.push(drift)
      }
      if (!budgetReflections.length) throw Error('Did not exercise reflection reuse')
      // Cross the bank at the pavilion. The nearest water is directly
      // underneath the path but its image shows trees across the lake.
      camera.position.set(-158.4, 1.67, -33.6)
      camera.rotation.set(-0.035, 0.083, 0, 'YXZ')
      camera.fov = 73
      camera.updateProjectionMatrix()
      water.update(camera, true)
      sample(false)
      camera.position.z -= 0.38
      water.update(camera, false, true, true)
      if (!water.reflection()) throw Error('Near-bank travel exceeded the parallax guard')
      camera.position.z += 0.1
      water.update(camera, false, true, true)
      const movingShore = sample()
      if (!water.pending || !mesh.material.uniforms.trackShore.value) throw Error('No shoreline reprojection')
      water.update(camera, false, true, true)
      const stillShore = sample()
      if (water.pending || mesh.material.uniforms.trackShore.value) throw Error('Stale shoreline on stop')
      water.update(camera, true)
      const referenceShore = sample()
      const shoreline = metrics(movingShore, referenceShore)
      if (shoreline[0] > 0.65 || shoreline[2] > 0.018 || metrics(stillShore, referenceShore)[0] > 0.005)
        throw Error('Near-bank reflection drift ' + JSON.stringify(shoreline))
      camera.rotation.y += 0.19
      water.update(camera, false, true, true)
      if (!water.reflection()) throw Error('Old reflection on a fast turn')
      sample(false)
      camera.position.y += 0.25
      water.update(camera, false, true, true)
      if (!water.reflection()) throw Error('Old reflection on a jump')
      sample(false)
      // The wider probe is only safe while turning around a fixed eye.
      // The main projection must stay intact and the very first still
      // image must match a freshly drawn native reflection.
      const pan = () => water.update(camera, false, true, true, 'speed')
      camera.rotation.y += 0.07
      pan()
      if (!water.reflection()) throw Error('Missing sweep capture')
      sample(false)
      if (!water.pending) throw Error('Sweep did not request a final still')
      const probe = mesh.material.uniforms.textureMatrix.value.clone()
      for (let i = 0; i < 2; i++) {
        camera.rotation.y += 0.018
        pan()
        if (water.reflection() !== undefined) throw Error('Repeated sweep capture')
        sample(false)
        if (!water.pending || !mesh.material.uniforms.textureMatrix.value.equals(probe))
          throw Error('Reflection slipped during a turn')
      }
      pan()
      const straight = sample()
      if (water.pending || mesh.material.uniforms.textureMatrix.value.equals(probe))
        throw Error('Wide reflection remained after the turn')
      water.update(camera, true)
      if (metrics(straight, sample())[0] > 0.005) throw Error('Reflection drift after the turn')
      camera.rotation.y -= 0.08
      pan()
      sample(false)
      camera.position.x += 0.05
      pan()
      if (!water.reflection()) throw Error('Stale wide reflection during translation')
      sample(false)
      // This arc used to put a golden crown right through the lens. The
      // long orbit clears the sightline, but a deliberate close-up at the
      // same eye position must still show the complete leaves.
      camera.position.set(-69.52, 5.78, 16.17)
      camera.lookAt(-91, 3.48, 12)
      camera.fov = 48
      camera.updateProjectionMatrix()
      function underCrown(distance) {
        camera.userData.orbitDistance = distance
        water.update(camera, true)
        return sample()
      }
      const untrimmed = underCrown(0)
      const close = underCrown(3.95)
      const cleared = metrics(untrimmed, underCrown(22))
      const restored = underCrown(0)
      if (metrics(close, untrimmed)[0] > 0.01 || metrics(restored, untrimmed)[0] > 0.01 || cleared[2] < 0.12)
        throw Error('Orbit clearance did not isolate the survey camera ' + JSON.stringify(cleared))
      const { motionScale } = await import('/src/real3d/reconstruct.ts')
      if (motionScale(renderer) !== 1 || photo.pending()) throw Error('Low-density resolution changed')
      if (!gl.getExtension('EXT_color_buffer_float')) return { reflections, cleared, hdr: false }
      renderer.setPixelRatio(1.75)
      renderer.setSize(940, 576, false)
      w = gl.drawingBufferWidth
      h = gl.drawingBufferHeight
      const ratio = motionScale(renderer)
      if (ratio >= 1 || w * ratio < 940 || h * ratio < 576) throw Error('Invalid active resolution')
      camera.position.set(-69.83, 1.56, 17.67)
      camera.rotation.set(0.087, 1.309, 0, 'YXZ')
      camera.aspect = w / h
      camera.fov = 48
      camera.updateProjectionMatrix()
      function frame(active) {
        water.update(camera, true)
        const pixels = sample()
        if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h || photo.pending() !== active)
          throw Error('Temporal frame state ' + JSON.stringify([photo.pending(), active]))
        return pixels
      }
      function counts() {
        return scene.children
          .filter((o) => o.name.startsWith('foliage-'))
          .map((o) => o.count)
          .join()
      }
      frame(false)
      camera.rotation.y += 0.005
      frame(true)
      camera.position.z -= 0.061
      const moving = frame(true),
        detail = counts()
      const still = frame(false)
      if (counts() !== detail) throw Error('Crown LOD changed after motion')
      const error = metrics(moving, still)
      if (error[0] > 17 || error[1] > 28 || error[1] < 0.1)
        throw Error('Reconstruction error ' + JSON.stringify(error))
      // Alternate the temporal samples with a lens movement smaller than
      // 1/100 of a pixel. A stationary leaf edge must not pulse at half FPS.
      camera.rotation.y -= 0.000002
      frame(true)
      camera.rotation.y += 0.000002
      const phaseA = frame(true)
      camera.rotation.y += 0.000002
      const phaseB = frame(true)
      const shimmer = metrics(phaseA, phaseB)
      if (shimmer[0] > 3.5 || shimmer[2] > 0.06)
        throw Error('Subpixel shimmer ' + JSON.stringify(shimmer))
      const loaded = []
      // Step the clock through both pressure windows. Tiny subpixel
      // rotations expose alternating cutout coverage on a grazing crown.
      for (let i = 0; i < 48; i++) {
        ms += 11
        camera.rotation.y += 0.000002
        water.update(camera, true)
        const pixels = sample(i === 15 || i === 47)
        if (pixels) {
          if (!photo.constrained()) throw Error('Missing pressure sample')
          camera.rotation.y += 0.000002
          water.update(camera, true)
          const noise = metrics(pixels, sample())
          if (noise[0] > 3.5 || noise[2] > 0.06)
            throw Error('Loaded crown shimmer ' + JSON.stringify(noise))
          loaded.push(noise)
        }
      }
      frame(false)
      if (photo.constrained()) throw Error('Camera at rest retained its motion budget')
      camera.position.x += 10
      frame(false)
      camera.position.x += 0.025
      frame(true)
      camera.fov = 65
      camera.updateProjectionMatrix()
      frame(false)
      camera.position.x += 0.025
      frame(true)
      renderer.setSize(960, 600, false)
      w = gl.drawingBufferWidth
      h = gl.drawingBufferHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      frame(false)
      camera.position.z -= 0.015
      frame(true)
      ms += 450
      camera.position.x += 0.05
      frame(false)
      return { reflections, budgetReflections, shoreline, cleared, error, shimmer, loaded, ratio, w, h }
    } finally {
      delete performance.now
      water?.dispose()
      game?.dispose()
      canvas.remove()
    }
  })
}
