// Read the final display on the GPU. A single shadow follows the sun even
// when a static room is reused, does not darken a shaded floor twice and
// disappears on removal. Smoke must never fill the wall in front of it.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    const { casterLayer } = await import('/src/real3d/playerShadows.ts')
    const { smoke } = await import('/src/real3d/throwPhysics.ts')
    const { mobileBudget } = await import('/src/real3d/mobile.ts')
    const results = []
    for (const mobile of [undefined, mobileBudget(true)]) {
      const renderer = new T.WebGLRenderer()
      const w = 960,
        h = 540
      renderer.setSize(w, h)
      document.body.append(renderer.domElement)
      const gl = renderer.getContext()
      const pass = daylightPass(false, undefined, mobile)
      const camera = new T.PerspectiveCamera(60, w / h, 0.08, 300)
      const scene = new T.Scene()
      scene.background = new T.Color(0.02, 0.08, 0.45)
      const sun = new T.DirectionalLight()
      sun.position.set(10, 10, 0)
      const unit = new T.BoxGeometry()
      const floorMat = new T.MeshBasicMaterial({ color: 0xe7e7e7 })
      const floor = new T.Mesh(unit, floorMat)
      floor.position.y = -0.5
      floor.scale.set(50, 1, 50)
      const red = new T.MeshBasicMaterial({ color: 0xe31d16 })
      const root = new T.Group()
      root.userData.fieldCaster = true
      const actor = new T.Mesh(unit, red)
      actor.scale.set(0.54, 2, 0.54)
      actor.position.y = 1
      root.add(actor)
      pass.people.layer.add(root)
      scene.add(sun, sun.target, floor, pass.people.layer)
      camera.position.set(0, 3, 6)
      camera.lookAt(0, 0.65, 0)
      camera.updateMatrixWorld(true)
      const saved = new T.Color(0.14, 0.24, 0.34)
      renderer.setClearColor(saved, 0.46)
      const pixels = new Uint8Array(w * h * 4)
      function draw(cached = false) {
        pass.frameHeight(renderer, camera, false)
        pass.draw(renderer, scene, camera, sun, undefined, -1, mobile ? undefined : pass.people.layer, cached)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (
          gl.getError() ||
          gl.isContextLost() ||
          renderer.getRenderTarget() !== null ||
          !renderer.getClearColor(new T.Color()).equals(saved) ||
          Math.abs(renderer.getClearAlpha() - 0.46) > 0.001 ||
          !renderer.autoClear ||
          root.parent !== pass.people.layer
        )
          throw Error('Leaked render state')
      }
      function rgb(x = 0, y = 1, z = 0) {
        const p = new T.Vector3(x, y, z).project(camera)
        const i = 4 * (Math.floor((p.x + 1) * w * 0.5) + w * Math.floor((p.y + 1) * h * 0.5))
        return Array.from(pixels.slice(i, i + 3))
      }
      try {
        const mates = () => [rgb(-1, 0, 0)[0], rgb(1, 0, 0)[0]]
        draw()
        const clear = mates()
        actor.layers.enable(casterLayer)
        draw(!mobile)
        const left = mates()
        sun.position.x = -10
        draw(!mobile)
        const right = mates()
        if (
          left[0] >= clear[0] - 15 ||
          right[1] >= clear[1] - 15 ||
          Math.abs(left[1] - clear[1]) > 2 ||
          Math.abs(right[0] - clear[0]) > 2
        )
          throw Error('Shadow direction ' + JSON.stringify({ clear, left, right }))
        // The white floor is unlit. Its colour must stay unchanged where
        // a roof between the actor and the sun has already blocked the light.
        const roof = new T.Mesh(unit, red)
        roof.position.set(-4, 5, 0)
        roof.scale.set(5, 0.18, 4)
        roof.castShadow = true
        scene.add(roof)
        sun.castShadow = true
        renderer.shadowMap.enabled = true
        // The tour explicitly updates the campus shadow map only on a
        // world pass, never when rendering the foreground alone.
        renderer.shadowMap.autoUpdate = false
        renderer.shadowMap.needsUpdate = true
        draw()
        const covered = mates()
        if (Math.abs(covered[1] - clear[1]) > 2)
          throw Error('Player darkened a shaded surface twice ' + JSON.stringify({ clear, covered }))
        roof.removeFromParent()
        renderer.shadowMap.needsUpdate = true
        draw()
        if (Math.abs(mates()[1] - right[1]) > 2) throw Error('Sunlight did not return on leaving the roof')
        renderer.shadowMap.enabled = false
        sun.castShadow = false
        sun.shadow.dispose()
        sun.shadow.map = null
        root.position.x = 3.6
        draw(!mobile)
        const shifted = mates()
        if (Math.abs(shifted[1] - clear[1]) > 2) throw Error('Stale shadow on camera cache hit')
        // The local rig stays outside the colour camera. Changing the
        // roster must not resize or move its shadow, even at the edges.
        const own = new T.Group()
        own.add(actor.clone())
        const local = pass.people.local
        const team = {
          project: () => ({ root: own, update: () => true, dispose() {} }),
        }
        const pose = {
          motion: { velocity: new T.Vector3() },
          match: { weaponId: 0, unsilenced: new Set() },
        }
        const footprint = () =>
          Array.from({ length: 35 }, (_, i) =>
            Array.from({ length: 33 }, (_, j) => rgb(0.26 + i * 0.04, 0, 2.35 + j * 0.02)[0]),
          ).flat()
        root.position.set(-2, 0, -6)
        root.visible = false
        draw()
        const plain = footprint()
        local.update(pose, 0, 0, 2.67, 0, 0, 1, team)
        draw()
        const alone = footprint()
        if (!alone.some((v, i) => plain[i] - v > 15)) throw Error('Missing body shadow')
        root.visible = true
        draw(!mobile)
        const joined = footprint()
        if (joined.some((v, i) => v !== alone[i])) throw Error('Local shadow changed with another player')
        root.visible = false
        draw(!mobile)
        if (footprint().some((v, i) => v !== alone[i])) throw Error('Local shadow changed on departure')
        local.hide()
        draw()
        if (footprint().some((v, i) => v !== plain[i])) throw Error('Left a stale local shadow')
        root.visible = true

        root.position.x = 0
        root.position.z = 2
        draw()
        const clean = rgb(0, 1, 2)
        const cloud = pass.clouds.create({ id: 1, weapon: smoke, x: 0, y: 0.084, z: -4 }, 0)
        cloud.advance(4, 14)
        draw()
        const front = rgb(0, 1, 2)
        if (clean.some((v, i) => Math.abs(v - front[i]) > 1)) throw Error('Cloud visible through opaque geometry')
        root.position.z = -8
        draw(!mobile)
        const back = rgb(0, 1, -8)
        if (Math.max(...back) - Math.min(...back) > 42 || back[0] < 40 || back[0] > 235)
          throw Error('Opaque smoke leaked background ' + back)
        // In dense smoke even a lighting change can give away a hidden
        // silhouette. Compare every channel with and without the actor.
        const core = () =>
          Array.from({ length: 13 }, (_, i) =>
            Array.from({ length: 21 }, (_, j) => rgb((i - 6) * 0.03, 0.7 + j * 0.04, -6)),
          ).flat(2)
        root.position.z = -6
        draw(!mobile)
        const occupied = core()
        actor.visible = false
        draw(!mobile)
        const empty = core()
        const leak = Math.max(...occupied.map((v, i) => Math.abs(v - empty[i])))
        if (leak > 0) throw Error('A hidden player changed the smoke by ' + leak)
        actor.visible = true
        // Sample just inside the front of the cloud. Eight overlapping
        // volumes still contribute 8 x 2% residual density after a blast.
        root.position.z = -2
        // The eighth channel must remain intact while HE targets the first
        // seven. Then switch the mask without rebuilding the arrival texture.
        const packed = [cloud]
        for (let id = 2; id <= 8; id++) {
          const part = pass.clouds.create({ id, weapon: smoke, x: 0, y: 0.084, z: -4 }, 0)
          part.advance(4, 14)
          packed.push(part)
        }
        const cover = (targets, age) => {
          const event = { traces: [], blasts: [{ targets, age, center: { x: 0, y: 1, z: -4 } }] }
          for (const item of packed) item.events(event)
          draw(!mobile)
          const [r, g] = rgb(0, 1, root.position.z)
          return r - g
        }
        const all = [1, 2, 3, 4, 5, 6, 7, 8]
        // The pressure front needs ~0.2 s to open. At t=0 all are opaque.
        const masks = [cover(all.slice(0, -1), 0.35), cover(all.slice(1), 0.35), cover(all, 0.35), cover(all, 5.2)]
        if (masks[0] > 42 || masks[1] > 42 || masks[2] < 80 || masks[3] > 42)
          throw Error('Stale blast mask ' + masks)
        for (const item of packed.slice(1)) item.dispose()
        cloud.events()
        root.position.z = -8
        draw(!mobile)
        const more = pass.clouds.create({ id: 2, weapon: smoke, x: 0, y: 1.7, z: 6 }, 0)
        more.advance(7, 11)
        draw()
        const inside = rgb(0, 1, -8)
        if (pass.clouds.uniforms.immersion.value < 0.95 || Math.max(...inside) - Math.min(...inside) > 35)
          throw Error('Immersion failed ' + inside)
        const wave = { traces: [], blasts: [{ targets: [2], age: 0, center: camera.position }] }
        more.events(wave)
        if (!pass.clouds.surrounded(camera)) throw Error('Premature hole')
        more.events(wave, 0.09)
        if (pass.clouds.surrounded(camera) || pass.clouds.uniforms.immersion.value > 0.02)
          throw Error('Stale immersion between server ticks')
        more.dispose()
        cloud.dispose()
        draw()
        if (
          pass.clouds.uniforms.smoking.value ||
          pass.clouds.uniforms.immersion.value !== 0 ||
          rgb(0, 1, -8)[0] < rgb(0, 1, -8)[1] + 80
        )
          throw Error('Stale smoke')
        results.push({ mobile: !!mobile, clear, left, right, covered, front, back, inside, leak, masks })
      } finally {
        unit.dispose()
        floorMat.dispose()
        red.dispose()
        sun.shadow.dispose()
        pass.dispose()
        renderer.domElement.remove()
        renderer.dispose()
      }
    }
    return results
  })
