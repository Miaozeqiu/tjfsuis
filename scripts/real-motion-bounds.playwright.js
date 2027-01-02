// Check geometry independently of frame rate. Record the actual scissor
// and padded lens passed to the renderer, then probe rays against them.
;async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { landscapeShift } = await import('/src/real3d/shift.ts')
  const { landscapeBudget } = await import('/src/real3d/renderPolicy.ts')
  const scene = new T.Scene(), actors = new T.Group()
  const shift = landscapeShift()
  const output = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const captured = new T.Matrix4(), rect = new T.Vector4(), size = new T.Vector2()
  const view = new T.Matrix4(), point = new T.Vector4(), forward = new T.Vector3()
  let target, cropped
  const renderer = {
    shadowMap: { needsUpdate: false },
    setRenderTarget(t) { target = t },
    render(world, camera) {
      if (world !== scene) return
      captured.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      cropped = target.scissorTest
      rect.copy(target.scissor)
      size.set(target.width, target.height)
    },
  }
  let seed = 12711, time = 0, reused = 0, reverse = 0, rays = 0, margin = Infinity
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function check(camera) {
    view.multiplyMatrices(captured, camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    // Include half a pixel for the incoming sample even at odd resolutions.
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, -.25, .65, .88, .985, 1]) {
      point.set(x + x / output.width, y + y / output.height, z, 1).applyMatrix4(view)
      const u = (.5 + .5 * point.x / point.w) * size.x - rect.x
      const v = (.5 + .5 * point.y / point.w) * size.y - rect.y
      margin = Math.min(margin, u, v, rect.z - u, rect.w - v)
      if (!(margin >= 1.5)) throw Error('Reprojection sampled outside the fresh scissor')
      rays++
    }
  }
  const sizes = [[1920, 1080], [1632, 918], [1344, 756], [1365, 768],
    [2048, 864], [1072, 1094], [1013, 803], [815, 1307]]
  try {
    for (const [w, h] of sizes) {
      output.setSize(w, h)
      const camera = new T.PerspectiveCamera(74, w / h, .18, 620)
      for (let i = 0; i < 1500; i++) {
        camera.fov = 56 + 34 * random()
        const centre = .14 * (random() - .5)
        camera.rotation.set(.46 * (random() - .5), 6.28 * random(), .01 * (random() - .5), 'YXZ')
        camera.position.set(250 * (random() - .5), 1.72, 800 * (random() - .5))
        const fast = i % 2 === 1, limit = landscapeBudget(fast, i % 4 < 2)
        function pose(dt) {
          time += dt
          camera.updateMatrixWorld()
          camera.updateProjectionMatrix()
          camera.projectionMatrix.elements[8] += centre
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
          const reuse = shift.plan(renderer, scene, camera, output, limit, time)
          if (reuse) check(camera)
          else {
            camera.projectionMatrix.elements[8] += (random() - .5) * 1.9 / w
            camera.projectionMatrix.elements[9] += (random() - .5) * 1.9 / h
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
          }
          shift.draw(renderer, scene, camera, actors, output, fast)
          return reuse
        }
        if (pose(100)) throw Error('Reused across a camera cut')
        forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
        forward.y = 0
        camera.position.addScaledVector(forward, .11)
        if (pose(100) || !cropped) throw Error('Missing straight capture')
        const dt = 9 + 43 * random(), step = dt * .00546, back = i % 10 === 0
        camera.position.addScaledVector(forward, back ? -step : step)
        const side = (random() - .5) * step
        camera.position.x += side * forward.z
        camera.position.z -= side * forward.x
        camera.rotation.y += (random() - .5) * (i % 3 ? .024 : .092)
        camera.rotation.x += (random() - .5) * .03
        if (pose(dt)) {
          if (back) throw Error('Reused a cropped capture after reversing')
          reused++
        } else if (back) reverse++
      }
    }
    if (reused < 2000 || reverse !== 1200) throw Error('Insufficient coverage')
    return { reused, reverse, rays, margin }
  } finally {
    output.dispose()
    shift.dispose()
  }
})
