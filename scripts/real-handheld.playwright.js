// A moving camera and a fixed room on a phone must borrow the same
// colour/depth pair. Recovery mode must never request either cache.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    const { mobileBudget } = await import('/src/real3d/mobile.ts')
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    const world = new T.Scene()
    const camera = new T.PerspectiveCamera(70, 1.8, 0.08, 300)
    const sun = new T.DirectionalLight()
    sun.position.set(10, 12, 0)
    const unit = new T.BoxGeometry()
    const screen = new T.Mesh(unit, new T.MeshBasicMaterial({ color: 0x147733 }))
    screen.position.z = -6
    screen.scale.set(10, 10, 1)
    const actor = new T.Mesh(unit, new T.MeshBasicMaterial({ color: 0xea3018 }))
    actor.position.z = -3
    world.add(sun, sun.target, screen)
    const probes = []
    let now = 2300,
      buildings = 0
    screen.onBeforeRender = () => buildings++
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
    try {
      for (const lite of [true, false]) {
        const pass = daylightPass(true, undefined, { ...mobileBudget(true), lite })
        const actorLayer = pass.people.layer
        actorLayer.add(actor)
        world.add(actorLayer)
        const available = !lite && !!gl.getExtension('EXT_color_buffer_float')
        const can = () => pass.cached(renderer, camera, now, 'quality')
        const pairs = new Set()
        const raw = renderer.render
        renderer.render = function (scene, lens) {
          const frame = this.getRenderTarget()
          if (lens === camera && frame && frame !== pass.target) pairs.add(frame)
          return raw.call(this, scene, lens)
        }
        pass.street(true)
        let samples = 0
        function draw(dx = 0, clients = false, permitted = true) {
          camera.position.x += dx
          const reuse = clients && can()
          if (!reuse) {
            pass.frameHeight(renderer, camera, true)
            if (pass.widen(renderer, world, camera, permitted)) pass.narrow(camera)
          }
          pass.draw(renderer, world, camera, sun, () => undefined, -1, clients ? actorLayer : undefined, reuse)
          const pixel = new Uint8Array(4)
          gl.readPixels(
            gl.drawingBufferWidth >> 1,
            gl.drawingBufferHeight >> 1,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixel,
          )
          const expectedRed = actor.position.z > -5
          if (expectedRed ? pixel[0] - pixel[1] < 60 : pixel[1] - pixel[0] < 40)
            throw Error('Stale handheld depth ' + [samples, ...pixel])
          if (
            gl.isContextLost() ||
            gl.getError() ||
            renderer.getRenderTarget() !== null ||
            !actorLayer.visible ||
            actorLayer.parent !== world ||
            pass.sceneDepth.image.width !== gl.drawingBufferWidth
          )
            throw Error('Handheld render state leaked')
          samples++
          now += 12
        }
        try {
          for (const [width, height] of [
            [720, 400],
            [400, 720],
          ]) {
            renderer.setSize(width, height, false)
            camera.aspect = width / height
            camera.updateProjectionMatrix()
            camera.position.x = 0
            actor.position.z = -3
            draw()
            const baseline = renderer.info.memory.textures
            const start = buildings
            for (let i = 0; i < 5; i++) {
              draw(0, true)
              if (can() !== available) throw Error('Wrong stationary cache policy')
              actor.position.z = -8
              draw(0, true)
              draw(0.024)
              actor.position.z = -3
              draw(0.024)
              draw(-0.024)
              draw(-0.024)
              draw(0, false, false)
              if (can()) throw Error('Moving background reused as a room')
              if (renderer.info.memory.textures !== baseline + (available ? 2 : 0))
                throw Error('Unexpected extra surfaces ' + [baseline, renderer.info.memory.textures])
            }
            const total = buildings - start
            if (total !== (available ? 20 : 35) || pairs.size !== (available ? 1 : 0))
              throw Error('Wrong capture count ' + [available, total, pairs.size])
            pass.releaseRoom()
            if (renderer.info.memory.textures !== baseline) throw Error('Background retained')
            probes.push({ lite, width, height, buildings: total, pairs: pairs.size })
          }
        } finally {
          renderer.render = raw
          actorLayer.removeFromParent()
          pass.dispose()
        }
      }
    } finally {
      delete performance.now
      screen.material.dispose()
      actor.material.dispose()
      unit.dispose()
      renderer.dispose()
    }
    return probes
  })
