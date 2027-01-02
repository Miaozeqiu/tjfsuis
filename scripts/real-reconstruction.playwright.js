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
      // Mark existing spatial batches. Splitting off piers changes the
      // order of depth ties even when the native camera never moves.
      const timber = scene.children.filter(o => o.isInstancedMesh && o.name === 'lake-timber')
      for (const shape of ['box', 'post']) {
        if (!timber.some(o => o.userData.surface?.startsWith(shape + ':')))
          throw Error('Missing live timber cells for ' + shape)
      }
      if (timber.some(o => !/^(box|post):-?\d+:-?\d+$/.test(o.userData.surface)))
        throw Error('Lakeside props left their original spatial batches')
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
      const shoreStep = () => water.update(camera, false, true, true)
      const advance = () => {
        camera.position.set(-158.4, 1.67, -33.6)
        water.update(camera, true)
        sample(false)
        camera.position.z -= 0.19
        shoreStep()
        const pose = camera.matrixWorld.clone()
        const probe = mesh.material.uniforms.textureMatrix.value.clone()
        const target = renderer.getRenderTarget()
        if (!water.planMirror(camera, 'advance')) throw Error('No mirror scheduled at the shore')
        // Match daylightPass.draw. Campus haze is applied once during
        // composition, outside both the normal and scheduled reflection.
        const density = scene.fog?.density
        if (scene.fog) scene.fog.density = 0
        try {
          water.renderPlanned(renderer, scene)
        } finally {
          if (scene.fog) scene.fog.density = density
        }
        if (!water.pending || probe.equals(mesh.material.uniforms.textureMatrix.value) ||
            !pose.equals(camera.matrixWorld) || renderer.getRenderTarget() !== target)
          throw Error('Mirror schedule changed the camera or target')
      }
      advance()
      camera.position.z -= 0.19
      shoreStep()
      if (water.reflection() || !mesh.material.uniforms.trackShore.value) throw Error('Repeated mirror on next step')
      const predicted = sample()
      water.update(camera, true)
      const ahead = metrics(predicted, sample())
      if (ahead[0] > 0.65 || ahead[2] > 0.018) throw Error('Predicted shore drift ' + JSON.stringify(ahead))
      for (const [dz, dy] of [[0, 0], [0.04, 0], [-0.19, 0.11]]) {
        advance()
        camera.position.z += dz
        camera.position.y += dy
        shoreStep()
        if (!water.reflection()) throw Error('Speculative mirror survived a stop, reversal or jump')
        const corrected = sample()
        water.update(camera, true)
        if (metrics(corrected, sample())[0] > 0.005) throw Error('Camera cut retained the wrong reflection')
      }
      // A biased landscape capture and its reflected lens must meet at
      // the same water-plane point for either direction of rotation.
      camera.position.set(-158.4, 1.67, -33.88)
      for (const sign of [1, -1]) {
        water.update(camera, true)
        sample(false)
        camera.rotation.y += sign * 0.054
        shoreStep()
        if (!water.canCaptureTurn || !water.reflection()) throw Error('No mirror on the turn')
        const lens = camera.projectionMatrix
        const regular = lens.clone()
        lens.elements[0] *= 0.92
        lens.elements[5] *= 0.89
        lens.elements[8] = sign * 0.061
        camera.projectionMatrixInverse.copy(lens).invert()
        const point = camera.position.clone().set(-159, mesh.position.y, -44)
        const eye = point.clone().project(camera)
        if (!water.planMirror(camera, 'turn')) throw Error('No turn scheduled')
        lens.copy(regular)
        camera.projectionMatrixInverse.copy(lens).invert()
        const density = scene.fog?.density
        if (scene.fog) scene.fog.density = 0
        try {
          water.renderPlanned(renderer, scene)
        } finally {
          if (scene.fog) scene.fog.density = density
        }
        const matrix = mesh.material.uniforms.textureMatrix.value.clone()
        const uv = mesh.worldToLocal(point).applyMatrix4(matrix)
        if (Math.abs(uv.x - (1 - eye.x) / 2) > 1e-5 || Math.abs(uv.y - (1 + eye.y) / 2) > 1e-5)
          throw Error('Mirror offset does not follow the shifted viewport')
        sample(false)
        if (!matrix.equals(mesh.material.uniforms.textureMatrix.value)) throw Error('Second mirror in a turn frame')
        shoreStep()
        if (!water.reflection() || water.canCaptureTurn) throw Error('Turn mirror survived a stop')
        const settled = sample()
        water.update(camera, true)
        if (metrics(settled, sample())[0] > 0.005) throw Error('Wrong reflection after turn')
      }
      // At the bank, test the actual planned render, two more walking
      // steps and a stop. The middle frame reuses the landscape and does
      // not request a water draw. The next capture must reproject from
      // the last real probe, then release its wider viewport on stopping.
      const turns = []
      const bank = camera.position.clone(), facing = camera.quaternion.clone()
      const target = mesh.getRenderTarget()
      const nativeWidth = target.width
      for (const [sign, quick] of [[1, false], [-1, false], [1, true], [-1, true]]) {
        camera.position.set(-157.3, 1.62, -20.6)
        camera.rotation.set(.08, .04 * sign, 0, 'YXZ')
        water.update(camera, true)
        sample(false)
        const move = () => {
          camera.position.z -= .175
          camera.rotation.y -= sign * .054
          shoreStep()
        }
        const plan = () => {
          const lens = camera.projectionMatrix, saved = lens.clone()
          lens.elements[0] *= .92
          lens.elements[5] *= .89
          lens.elements[8] = sign * .061
          try {
            return water.planMirror(camera, 'turn')
          } finally {
            lens.copy(saved)
          }
        }
        move()
        if (!plan()) throw Error('Missing initial moving probe')
        const density = scene.fog?.density
        if (scene.fog) scene.fog.density = 0
        try {
          water.renderPlanned(renderer, scene)
        } finally {
          if (scene.fog) scene.fog.density = density
        }
        sample(false)
        const width = target.width
        if (width <= nativeWidth || target.viewport.z !== width ||
            Math.abs(mesh.camera.projectionMatrix.elements[0] * width -
              .92 * camera.projectionMatrix.elements[0] * nativeWidth) > .00001)
          throw Error('The moving probe lost texel density')
        const matrix = mesh.material.uniforms.textureMatrix.value.clone()
        move()
        move()
        if (!water.canCaptureTurn || plan() || water.reflection()) throw Error('Redundant shoreline capture')
        let warped = sample()
        if (!water.pending || !matrix.equals(mesh.material.uniforms.textureMatrix.value))
          throw Error('Reprojection overwrote its source')
        if (quick) {
          // Repeat with a short, unpadded step. Compare against the
          // exact same final camera on the fresh and stationary frames.
          camera.position.z -= .009
          camera.rotation.y -= sign * .003
          shoreStep()
          if (water.canCaptureTurn) throw Error('Short step mistaken for a new wide turn')
          warped = sample()
          if (!water.pending || !mesh.material.uniforms.trackShore.value ||
              !matrix.equals(mesh.material.uniforms.textureMatrix.value))
            throw Error('Native view failed to reuse a valid wide capture')
        }
        shoreStep()
        if (!water.reflection()) throw Error('Stale moving probe after stopping')
        const stopped = sample()
        if (target.width !== width || target.viewport.z !== nativeWidth || water.pending)
          throw Error('Resized or left the extended viewport active after stopping')
        // The profile switch must invalidate the old backing texture even
        // without movement or a lighting update.
        water.update(camera)
        if (target.width !== nativeWidth || !water.reflection())
          throw Error('Native profile retained the wide probe')
        const fresh = sample()
        const drift = metrics(warped, fresh)
        if (drift[0] > .65 || drift[2] > .018 || metrics(stopped, fresh)[0] > .005)
          throw Error('Moving reflection drift ' + JSON.stringify(drift))
        turns.push(drift)
      }
      camera.position.copy(bank)
      camera.quaternion.copy(facing)
      water.update(camera, true)
      sample(false)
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
      // An explicit menu preference applies to a survey camera as well
      // as a walk, without disabling the adaptive path on switching back.
      for (const [walking, profile] of [[false, 'quality'], [true, 'quality'], [false, 'balanced']]) {
        for (let i = 0; i < 2; i++) {
          ms += 16
          camera.position.z -= 0.025
          water.update(camera, true)
          render(renderer, scene, camera, walking, water.reflection(), true, false, undefined, profile)
        }
        const depth = photo.sceneDepth.image
        if (profile === 'quality' && (photo.pending() || depth.width !== w || depth.height !== h))
          throw Error('Quality preference changed the campus grid on a dense display')
        if (profile === 'balanced' && !photo.pending()) throw Error('Adaptive motion did not resume')
      }
      return { reflections, budgetReflections, shoreline, ahead, turns, cleared, error, shimmer, loaded, ratio, w, h }
    } finally {
      delete performance.now
      water?.dispose()
      game?.dispose()
      canvas.remove()
    }
  })
}
