// A player outside the scope can still cast a moving shadow across the crosshair.
// Compare against the same animation sampled with the wider, unscoped camera.
// The rendering camera, rig, simulation clock and sun are identical.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { weapons, arsenalURL } = await import('/src/real3d/arsenal.ts')
    if (!arsenalURL('squad.bin')) return { available: false }
    const { prepareField } = await import('/src/online/fieldActors.ts')
    const { roster } = await import('/src/online/players.ts')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    const { flags } = await import('/src/online/protocol.ts')
    const { mobileBudget } = await import('/src/real3d/mobile.ts')
    const create = await prepareField(true)
    const w = 800,
      h = 450
    const renderer = new T.WebGLRenderer()
    renderer.setSize(w, h)
    const gl = renderer.getContext()
    const scene = new T.Scene()
    const sun = new T.DirectionalLight()
    sun.position.set(322, 269, 320)
    const right = new T.Vector3(322, 0, 320).normalize()
    const forward = new T.Vector3(right.z, 0, -right.x)
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ color: 0xc1c1c1 }))
    ground.rotation.x = -Math.PI / 2
    scene.add(sun, sun.target, ground)
    const aim = forward.clone().multiplyScalar(9)
    const spot = aim.clone().addScaledVector(right, 2.52)
    const wide = new T.PerspectiveCamera(74, w / h, 0.18, 620)
    wide.position.set(0, 1.62, 0)
    wide.lookAt(aim)
    wide.updateMatrixWorld(true)
    const narrow = wide.clone()
    narrow.fov *= weapons.find(v => v.key === 'awp').scope[1] / 90
    narrow.updateProjectionMatrix()
    narrow.updateMatrixWorld(true)
    if (spot.clone().setY(1).project(narrow).x <= 1.55 || spot.clone().setY(1).project(wide).x > 1)
      throw Error('Expected actor beyond the scope')
    const cases = []
    try {
      for (const mobile of [undefined, mobileBudget(true)]) {
        const pass = daylightPass(false, undefined, mobile)
        scene.add(pass.people.layer)
        // Do not make all offscreen players animate. One nearby actor
        // projects into the lens. The rest are too far or outside the sun footprint.
        const sampled = []
        const probe = roster(false, ({ id }) => {
          const root = new T.Group()
          root.userData.fieldCaster = true
          return {
            root,
            update() {
              sampled.push(id)
            },
            dispose() {},
          }
        })
        const players = [
          spot,
          aim.clone().addScaledVector(right, 14),
          aim.clone().negate(),
          spot.clone().multiplyScalar(5),
        ]
        const rosterRoom = {
          visit: (_, visit) =>
            players.forEach(({ x, z }, id) =>
              visit({ id: id + 1, hp: 100, skin: 0, life: 1, serial: 0, flags: 0, x, y: 0, z, yaw: 0 }),
            ),
        }
        try {
          probe.update(rosterRoom, 1000, 0.04, narrow, undefined, undefined, pass.people.casters(narrow, sun))
          if (sampled.join(',') !== '1') throw Error('Unexpected poses ' + sampled)
          sun.intensity = 0
          probe.update(rosterRoom, 1040, 0.04, narrow, undefined, undefined, pass.people.casters(narrow, sun))
          if (sampled.length !== 1) throw Error('Updated a hidden pose with no sunlight')
        } finally {
          sun.intensity = 1
          probe.dispose()
        }
        function render(camera) {
          const actors = create(pass.people.layer, () => 0)
          const p = {
            id: 1,
            life: 1,
            hp: 100,
            skin: 0,
            x: spot.x,
            y: 0,
            z: spot.z,
            yaw: 0,
            vx: 0,
            vz: 0,
            weapon: 0,
            anim: 0,
            flags: 0,
            serial: 0,
            ammo: 15,
          }
          const room = { visit: (_, visit) => visit(p) }
          const frames = []
          let now = 1000
          try {
            for (const [mask, id] of [
              [0, 0],
              [flags.duck, 0],
              [0, 2],
              [0, 0],
            ]) {
              p.flags = mask
              p.weapon = id
              for (let i = 0; i < 8; i++) {
                now += 40
                actors.update(room, now, 0.04, camera, undefined, undefined, pass.people.casters(camera, sun))
              }
              pass.frameHeight(renderer, narrow, false)
              pass.draw(renderer, scene, narrow, sun, undefined, -1, mobile ? undefined : pass.people.layer)
              const pixels = new Uint8Array(w * h * 4)
              gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
              if (gl.getError() || gl.isContextLost()) throw Error('Scope readback failed')
              frames.push(pixels)
            }
          } finally {
            actors.dispose()
          }
          return frames
        }
        const difference = (a, b) => {
          let count = 0
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              if ((x - w / 2) ** 2 + (y - h / 2) ** 2 > (h * 0.41) ** 2) continue
              const i = (y * w + x) * 4
              if (Math.abs(a[i] - b[i]) > 2) count++
            }
          return count
        }
        try {
          const reference = render(wide)
          const current = render(narrow)
          const motion = reference.slice(1).map((p, i) => difference(p, reference[i]))
          const errors = current.map((p, i) => difference(p, reference[i]))
          cases.push({ mobile: !!mobile, motion, errors })
        } finally {
          pass.people.layer.removeFromParent()
          pass.dispose()
        }
      }
    } finally {
      ground.geometry.dispose()
      ground.material.dispose()
      renderer.dispose()
    }
    if (cases.some(x => x.motion.some(n => n < 20) || x.errors.some(Boolean)))
      throw Error('Out-of-frame caster ' + JSON.stringify(cases))
    return cases
  })
