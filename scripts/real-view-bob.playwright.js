// Exercise the motion clock independently of GPU throughput and redraws.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const result = []
    for (const fps of [20, 30, 60, 120, 144, 240]) {
      const check = (ok, msg) => {
        if (!ok) throw Error(msg + ' at ' + fps + ' Hz')
      }
      const w = new FirstPerson()
      const eye = [0, 0]
      const input = { forward: 1, side: 0, yaw: 0, run: false, guided: false, reduced: false }
      const free = () => true
      const floor = () => 0
      const tick = (canMove = free) => w.update(1 / fps, input, eye, canMove, floor)
      const advance = seconds => {
        for (let i = 0; i < Math.round(seconds * fps); i++) tick()
      }
      const neutral = () => {
        const b = w.viewBob
        return !b.active && !b.x && !b.y && !b.z && !b.roll && !b.pitch
      }
      const amplitude = () => {
        advance(1)
        let x = 0, y = 0
        for (let i = 0; i < fps * 2; i++) {
          tick()
          x = Math.max(x, Math.abs(w.viewBob.x))
          y = Math.max(y, Math.abs(w.viewBob.y))
          check(w.height === -0.57 * w.crouch && !w.roll && w.zoom === 1 && !w.widen, 'Camera bob')
        }
        return [x, y]
      }
      w.reset('cs2')
      const [run, up] = amplitude()
      check(Math.abs(w.phase - Math.PI * -eye[1] / 1.93) < 1e-8, 'Stride detached from ground travel')
      check(run > 0.54 && run <= 0.561 && up > 0.39 && up <= 0.421, 'Unexpected run amplitude')
      input.run = true
      const [walk] = amplitude()
      input.crouching = true
      const [crouch] = amplitude()
      check(crouch > 0 && crouch < walk && walk < run * 0.6, 'Missing quiet or crouched gait')
      input.crouching = input.run = false
      advance(1)
      const atWall = w.phase
      for (let i = 0; i < fps; i++) tick(() => false)
      check(w.phase === atWall && neutral(), 'Footfalls against a wall')

      // Test camera-relative braking after a quarter turn. The hands lag
      // to the opposite side as the player reverses direction.
      input.forward = 0
      input.yaw = Math.PI / 2
      input.side = 1
      advance(1)
      check(w.viewBob.roll < 0, 'Wrong strafe direction')
      input.side = -1
      advance(1)
      check(w.viewBob.roll > 0, 'Wrong counter-strafe direction')
      input.side = 0
      advance(0.45)
      check(tick() === 'hands' && w.viewBob.active, 'Expected foreground-only recovery')
      advance(1)
      check(neutral() && !tick(), 'Motion never slept')

      const jump = chained => {
        w.reset('cs2')
        input.forward = 1
        advance(1)
        const phase = w.phase
        w.motion.jump(chained ? 'press' : 'tap')
        let dip = 0
        for (let i = 0; i < fps; i++) {
          tick()
          if (i < 0.7 * fps) check(phase === w.phase, 'Steps continued in the air')
          if (i >= 0.75 * fps && i < 0.85 * fps) dip = Math.min(dip, w.viewBob.y)
          check(w.height === w.lift && !w.roll, 'Landing moved the camera')
        }
        return dip
      }
      const land = jump(false)
      const chain = jump(true)
      check(land < -0.5 && chain > land && chain < -0.15, 'Landing or re-jump response')

      w.reset('cs2')
      input.reduced = true
      advance(1)
      check(neutral() && w.phase > Math.PI, 'Reduced motion stopped the footstep clock or moved the hands')
      input.reduced = false
      w.match.tracks.set(w.selected, { run: 0.8 })
      advance(1)
      check(w.match.playing === 'run' && neutral(), 'Doubled the supplied run clip')
      w.match.tracks.clear()
      advance(1)
      check(!neutral(), 'Missing fallback after unbinding the clip')
      const phase = w.phase
      const offset = 0.5 / fps
      w.motion.jump('tap', offset)
      tick()
      check(
        Math.abs(w.phase - phase - Math.PI * w.match.limit * offset / 1.93) < 1e-8,
        'Counted the airborne part of a split step',
      )
      w.preview = { left: 0.25, top: 0, side: false }
      tick()
      check(neutral(), 'Motion leaked into the clip preview')
      w.reset('cs2')
      check(neutral(), 'Residual motion after reset')
      result.push({ fps, run, up, walk, crouch, land, chain })
    }
    return result
  })
