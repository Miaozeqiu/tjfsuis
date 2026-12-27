// Exercise motion and input timing without tying assertions to the GPU.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const { belt, unit } = await import('/src/real3d/strafe.ts')
    const result = []
    const short = new FirstPerson()
    short.reset('cs2')
    short.match.tracks.set(belt[0], { holster: 0.011 })
    short.match.tracks.set(belt[1], { draw: 0.013, reload: 0.5 })
    short.action('next', 0)
    short.action('reload', 0)
    short.match.advance(0.05)
    if (
      short.selected !== belt[1] ||
      short.match.playing !== 'reload' ||
      Math.abs(short.match.seconds - 0.026) > 1e-6
    )
      throw Error('Lost subframe timing')
    for (const fps of [20, 30, 60, 120, 144]) {
      const w = new FirstPerson()
      const p = [0, 0]
      const input = { side: 0, forward: 0, yaw: 0, run: false, guided: false, reduced: false }
      const assert = (ok, msg) => {
        if (!ok) throw Error(msg + ' at ' + fps + ' Hz')
      }
      let chains = 0
      const step = (frames = 1, free = () => true) => {
        for (let i = 0; i < frames; i++) {
          w.update(1 / fps, input, p, free, () => 0)
          if (w.chained) {
            assert(w.pace === 'jump', 'A landing frame flashed a grounded pace')
            chains++
          }
        }
      }
      const action = key => w.action(key, 0)
      const speed = () => Math.round(w.speed / unit)
      w.reset('cs2')
      input.side = input.forward = 1
      step(fps)
      assert(speed() === 215, 'Diagonal limit')
      const distance = Math.hypot(...p)
      input.run = true
      action('run')
      action('run')
      step(fps)
      assert(w.pace === 'walk' && speed() === 99 && !w.burst && !w.roll, 'Quiet walk')
      input.run = false
      input.forward = 0
      action('crouch')
      step(fps)
      assert(speed() === 73 && w.height < -0.54 && !w.slide, 'Low stance')
      action('crouch')
      step(fps)
      const coast = p[0]
      input.side = 0
      step()
      assert(w.pace === 'run', 'Coasting is not quiet walking')
      step(fps - 1)
      const glide = p[0] - coast
      assert(w.speed === 0 && glide > 0, 'Coasting')
      input.side = 1
      step(fps)
      const brake = p[0]
      input.side = -1
      step(Math.round(0.1 * fps))
      input.side = 0
      step(fps)
      const stop = p[0] - brake
      assert(Math.abs(stop) < glide * 0.6, 'Counter strafe')
      action('inspect')
      action('reload')
      step(fps)
      assert(!w.match.busy && !w.inspecting && !w.match.canInspect && !w.match.canReload, 'Fallback clip')
      w.match.tracks.set(belt[0], { inspect: 0.72, reload: 1.34, holster: 0.2 })
      action('inspect')
      const ticks = Math.round(0.37 * fps)
      step(ticks)
      assert(w.inspecting && Math.abs(w.match.seconds - ticks / fps) < 0.00001, 'Native timeline')
      action('inspect')
      step()
      assert(!w.match.busy && !w.inspecting, 'Inspect cancellation')
      action('reload')
      step(fps)
      assert(w.match.playing === 'reload', 'Truncated reload')
      action('next')
      step()
      assert(w.match.playing === 'holster' && w.match.seconds < 0.1, 'Native stow')
      action('next')
      step(fps)
      assert(!w.match.busy && w.selected === belt[2] && !w.match.canInspect, 'Latest slot wins')
      input.side = 1
      step(fps)
      assert(speed() === 250, 'Knife limit')
      action('jump')
      step(1)
      input.side = 0
      // Peak for a 57-unit rise under 800 u/s² occurs around 377 ms.
      step(Math.round(0.3775 * fps) - 1)
      assert(Math.abs(w.lift - 57 * unit) < 0.007 && speed() === 250 && w.pace === 'jump', 'Airborne momentum')
      const peak = w.lift
      action('jump')
      input.forward = 1
      step(Math.round(0.13 * fps))
      assert(w.lift < peak && speed() > 250 && speed() < 260, 'Air steering')
      step(fps)
      assert(!w.lift, 'Landing')
      action('jump')
      step(Math.round(0.72 * fps))
      const before = w.lift
      action('jump')
      step(Math.round(0.16 * fps))
      assert(chains === 1 && before < 0.4 && w.lift > 0.44 && w.pace === 'jump', 'Landing jump')
      step(Math.round(0.25 * fps))
      action('jump')
      step(fps)
      assert(chains === 1 && !w.lift && w.pace === 'run', 'Early jump must expire')
      input.forward = 0
      action('swap')
      step(fps)
      assert(w.selected === belt[0], 'Previous item')
      action('previous')
      step(fps)
      assert(w.selected === belt[2], 'Backward cycling')
      w.match.tracks.set(belt[1], { draw: 0.3, reload: 1.25 })
      action(belt[1])
      action('reload')
      step(fps)
      assert(
        w.selected === belt[1] && w.match.playing === 'reload' && Math.abs(w.match.seconds - 0.7) < 0.0001,
        'Queued reload',
      )
      action('inspect')
      step(fps * 2)
      assert(!w.match.busy, 'Reload completion')
      input.forward = 1
      step(fps)
      assert(speed() === 230, 'Sidearm limit')
      const wall = p[1] - 0.2
      step(fps, (_x, z) => z >= wall)
      assert(!w.speed && p[1] >= wall, 'Collision')
      action('inspect')
      action('quiet')
      action('crouch')
      step(2)
      w.reset()
      assert(w.selected === belt[1] && !w.match.busy && !w.match.low && !w.speed && !w.match.quiet, 'Pause reset')
      w.reset('cod')
      step(fps)
      assert(w.selected === 'HK416' && w.speed > 4.9, 'Mode isolation')
      result.push({ fps, distance, glide, stop, peak, chains })
    }
    if (Math.max(...result.map(r => r.distance)) - Math.min(...result.map(r => r.distance)) > 0.025)
      throw Error('Refresh dependent acceleration')
    return result
  })
