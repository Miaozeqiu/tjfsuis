// Exercise the actual render targets. A fast refresh mode must not affect
// the first stationary frame, an optic, a cut or a subsequent user choice.
;async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { daylightPass } = await import('/src/real3d/daylight.ts')
  const { motionResolve } = await import('/src/real3d/reconstruct.ts')
  const { renderProfile, motionBudget } = await import('/src/real3d/renderPolicy.ts')
  const { lakeVisibility } = await import('/src/binhai3d/lakeVisibility.ts')
  const { idleLayers } = await import('/src/real3d/idleLayers.ts')
  // Under pressure, keep just the newest pose. Polls must never block
  // the input loop and all fences must be freed on a scene switch.
  const pending = new Set()
  let busy = true
  const layers = idleLayers({
    TIMEOUT_EXPIRED: 1,
    fenceSync() {
      const fence = {}
      pending.add(fence)
      return fence
    },
    clientWaitSync(fence, flags, timeout) {
      if (flags !== 0 || timeout !== 0 || !pending.has(fence)) throw Error('Blocking or stale poll')
      return Number(busy)
    },
    deleteSync(fence) {
      if (!pending.delete(fence)) throw Error('Duplicate fence release')
    },
  })
  function submit(t) {
    if (!layers.ready(t)) throw Error('Lost latest pose')
    layers.submitted(t)
  }
  for (const t of [0, 1, 2]) submit(t)
  if (layers.ready(3) || layers.ready(4)) throw Error('Unbounded idle composites')
  submit(36)
  busy = false
  submit(37)
  if (pending.size > 3) throw Error('Unbounded sync objects')
  layers.dispose()
  if (pending.size) throw Error('Leaked sync')
  for (const interval of [16.7, 16.6, 16.7, 12, 21, 16.6, 16.7]) {
    if (layers.fast(interval)) throw Error('Unexpected pacing at 60 Hz')
  }
  layers.fast(8)
  if (!layers.fast(8) || !layers.fast(22)) throw Error('Lost high refresh cadence')
  if (!layers.fast(0) || !layers.fast(0)) throw Error('Duplicate animation timestamp')
  busy = true
  for (let i = 0; i < 4; i++) {
    if (!layers.ready(i, true)) throw Error('Premature throttle')
    layers.submitted(i)
  }
  if (layers.ready(4, true)) throw Error('Missing back pressure')
  // Fire and weapon changes can submit without polling.
  for (let i = 0; i < 24; i++) layers.submitted(i + 4)
  if (pending.size > 4) throw Error('Unbounded syncs after direct actions')
  if (!layers.ready(64, true)) throw Error('Stalled active scene')
  layers.submitted(64)
  busy = false
  if (!layers.ready(65, true)) throw Error('Missed GPU completion')
  if (layers.fast(100)) throw Error('Kept old cadence after pause')
  layers.dispose()
  if (pending.size) throw Error('Leaked active syncs')
  if (renderProfile(null) !== 'balanced' || renderProfile('constructor') !== 'balanced')
    throw Error('Unrecognised preference')
  if (motionBudget(640, 360, 1, 'speed') || motionBudget(1920, 1080, 1, 'quality'))
    throw Error('Unexpected pressure target')
  const retina = motionBudget(2016, 1344, 0.64, 'speed')
  const retinaBalanced = motionBudget(2016, 1344, 0.64, 'balanced')
  for (const budget of [retina, retinaBalanced]) {
    if (!budget.single || budget.normal !== 0.64 || budget.busy !== budget.normal)
      throw Error('Incorrect dense display budget')
  }
  const balancedHD = motionBudget(1920, 1080, 1, 'balanced')
  const fastHD = motionBudget(1920, 1080, 1, 'speed')
  if (balancedHD.normal !== 1 || !balancedHD.single || !fastHD.single || fastHD.normal >= balancedHD.normal ||
      balancedHD.busy >= balancedHD.normal || fastHD.busy >= fastHD.normal ||
      motionBudget(1360, 768, 1, 'balanced').single)
    throw Error('Incorrect display size thresholds')
  const renderer = new T.WebGLRenderer()
  const gl = renderer.getContext()
  const w = 1360, h = 768
  renderer.setSize(w, h)
  document.body.append(renderer.domElement)
  const scene = new T.Scene()
  const sun = new T.DirectionalLight()
  const camera = new T.PerspectiveCamera(61, w / h, 0.18, 620)
  camera.position.set(-121, 2, -25)
  camera.rotation.x = -0.3
  const plane = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshBasicMaterial())
  plane.position.set(-121, 0.048, -32)
  plane.rotation.x = -Math.PI / 2
  scene.add(plane)
  const coast = new T.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1)
  coast.needsUpdate = true
  const gate = lakeVisibility(coast, 0.048)
  const pass = daylightPass(true)
  let now = 3000, samples, crop, storage
  Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
  plane.onBeforeRender = () => {
    const target = renderer.getRenderTarget()
    samples = target.samples
    storage = target.texture.type
    crop = target.scissorTest && target.scissor.x > 0
  }
  const frame = (profile, move = true, allowed = true) => {
    now += 16
    if (move) camera.position.x += 0.03
    pass.frameHeight(renderer, camera, allowed, false, profile)
    pass.draw(renderer, scene, camera, sun)
    return [pass.sceneDepth.image.width, samples, !!pass.sampleShift]
  }
  const native = frame('quality')
  const checkNative = result => {
    if (JSON.stringify(result) !== JSON.stringify(native)) throw Error('Expected native frame, got ' + result)
    if (storage !== T.HalfFloatType) throw Error('Packed colour survived a return to the native target')
  }
  try {
    if (!gl.getExtension('EXT_color_buffer_float')) return { hdr: false }
    // Exercise the controller without submitting hundreds of identical
    // draws. Short stalls, prolonged overload and recovery are distinct.
    const motion = motionResolve(4, 2, {})
    const monitor = { domElement: { width: 1920, height: 1080 } }
    const lens = camera.clone()
    const drive = (n, dt) => {
      for (let i = 0; i < n; i++) {
        now += dt
        lens.position.x += 0.05
        motion.prepare(monitor, lens, 0.82, false, true, 'balanced')
      }
      return motion.target.width
    }
    try {
      const normal = Math.round(1920 * balancedHD.normal)
      const busy = Math.round(1920 * balancedHD.busy)
      drive(1, 16)
      drive(1, 72)
      if (drive(15, 16) !== normal || motion.reproject || !motion.active || motion.jitter.lengthSq())
        throw Error('A single stall changed the native projection')
      if (motion.target.texture.type !== T.HalfFloatType || motion.target.texture.format !== T.RGBAFormat)
        throw Error('Balanced motion lost the surface roughness channel')
      if (drive(16, 21) !== busy || !motion.reproject || motion.material.uniforms.history.value)
        throw Error('Reused stale native history under load')
      if (drive(96, 16) !== normal || motion.reproject || motion.jitter.lengthSq())
        throw Error('Native projection did not recover')
      if (drive(16, 21) !== busy || drive(128, 16) !== busy)
        throw Error('Repeated resolution changes in one movement')
    } finally {
      motion.dispose()
    }
    // At 30 Hz only a sustained overload in speed mode can justify
    // reusing a single landscape. A fast, long stride, a new lens, a
    // missed frame and a turn all invalidate it independently.
    const stepper = motionResolve(4, 2, {})
    const walker = camera.clone()
    const step = (dt, dx, expected, profile = 'speed') => {
      now += dt
      walker.position.x += dx
      stepper.prepare(monitor, walker, 0.82, false, true, profile)
      if (stepper.steady !== expected) throw Error('Invalid slow-walk reuse at ' + dt + '/' + dx + ' ' + profile)
    }
    try {
      step(16, 0, false)
      for (let i = 0; i < 15; i++) step(1000 / 30, 0.16, false)
      step(1000 / 30, 0.16, true)
      step(39, 0.06, false)
      step(33, 0.21, false)
      step(16, 0.16, false)
      step(27, 0.19, false)
      step(27, 0.16, true)
      step(33, 0.17, true)
      walker.zoom = 1.02
      walker.updateProjectionMatrix()
      step(33, 0.16, false)
      walker.rotateY(0.16)
      step(33, 0.16, false)
      step(33, 0, false)
      step(33, 0.16, false)
      for (let i = 0; i < 20; i++) step(33, 0.10, false, 'balanced')
      step(33, 0.16, false, 'speed')
    } finally {
      stepper.dispose()
    }
    checkNative(frame('balanced'))
    const balanced = frame('balanced')
    if (!balanced[2] || balanced[1] > native[1] || balanced[0] !== w || pass.sampleShift.lengthSq())
      throw Error('Balanced target ' + balanced)
    checkNative(frame('speed'))
    const speed = frame('speed')
    if (!speed[2] || speed[1] !== 0 || speed[0] >= balanced[0]) throw Error('Speed target ' + speed)
    if (storage !== T.UnsignedInt101111Type) throw Error('Speed motion lost its compact target')
    checkNative(frame('speed', false))
    frame('speed')
    checkNative(frame('speed', true, false))
    frame('speed')
    frame('speed')
    camera.position.x += 40
    checkNative(frame('speed'))
    checkNative(frame('quality'))
    camera.position.x -= 40

    // A sniper scope can skip the hidden sides between exposure reads.
    // Verify both the offscreen crop and the restored default framebuffer.
    const box = new T.Vector4(7, 4, 313, 286)
    renderer.setScissor(box)
    const scoped = expected => {
      crop = undefined
      checkNative(frame('speed', true, false))
      if (crop !== expected || renderer.getScissorTest() || !renderer.getScissor(new T.Vector4()).equals(box))
        throw Error('Unexpected scope scissor state ' + crop)
    }
    camera.userData.scopeMask = 'speed'
    scoped(false)
    scoped(true)
    now += 80
    scoped(false)
    scoped(true)
    camera.zoom = 2
    camera.updateProjectionMatrix()
    scoped(false)
    scoped(true)
    camera.userData.scopeMask = 'balanced'
    scoped(false)
    scoped(false)
    delete camera.userData.scopeMask
    scoped(false)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    renderer.setScissor(0, 0, w, h)

    // Use real resolved depth, including temporal jitter, on both sides
    // of the water test. The GPU may return the bit several frames later.
    const check = async (y, expected) => {
      plane.position.y = y
      let screened
      for (let i = 0; i < 22; i++) {
        frame('speed')
        screened = gate.screened(camera, true)
        gate.submit(renderer, camera, pass.sceneDepth, pass.sampleShift)
        if (renderer.getRenderTarget() !== null) throw Error('Leaked occlusion target')
        if (screened === expected && i > 1) return i
        await new Promise(requestAnimationFrame)
      }
      throw Error('Incorrect water visibility at ' + y + ', got ' + screened)
    }
    const hidden = await check(1.1, true)
    const revealed = await check(0.048, false)
    await check(1.1, true)
    camera.rotation.y += 0.47
    if (gate.screened(camera, true)) throw Error('Stale query after turning')
    await check(1.1, true)
    if (gate.screened(camera, false)) throw Error('Stale query on stop')
    if (gl.isContextLost() || gl.getError()) throw Error('WebGL frame budget error')
    return { native, balanced, speed, hidden, revealed }
  } finally {
    delete performance.now
    gate.dispose()
    pass.dispose()
    plane.geometry.dispose()
    plane.material.dispose()
    coast.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
})
