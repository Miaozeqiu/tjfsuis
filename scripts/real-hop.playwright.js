// Drive the real controller with identical mouse arcs across refresh rates.
// No WebGL clock, keyboard autorepeat or sleeps determine the landing time.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const { belt, unit } = await import('/src/real3d/strafe.ts')
    const seconds = 2 * Math.sqrt((2 * 57) / 800)
    const check = (pass, message) => {
      if (!pass) throw Error(message)
    }
    const near = (x, y, tag, tolerance = 1e-6) => check(Math.abs(x - y) < tolerance, tag + ' ' + x + ' vs ' + y)
    function player(fps, floor = () => 0, free = () => true) {
      const w = new FirstPerson()
      const p = [0, 0]
      w.reset('cs2')
      w.action(belt[2], 0)
      const input = { side: 0, forward: 1, yaw: 0, run: false, guided: false, reduced: false, manualHop: false }
      let contacts = 0,
        chains = 0,
        peak = 0
      function frame(dt = 1 / fps) {
        const changed = w.update(dt, input, p, free, floor)
        if (changed && w.motion.landed) contacts++
        if (w.chained) {
          chains++
          check(w.pace === 'jump', 'Ground frame during bunnyhop')
        }
        peak = Math.max(peak, w.lift)
      }
      function run(t) {
        while (t > 1e-9) {
          const dt = Math.min(t, 1 / fps)
          frame(dt)
          t -= dt
        }
      }
      const speed = () => w.speed / unit
      run(1)
      near(speed(), 250, 'Ground limit')
      return { w, p, input, frame, run, speed, stats: () => ({ contacts, chains, peak }) }
    }

    const rates = [10, 20, 24, 30, 50, 60, 64, 75, 90, 100, 120, 128, 144, 165, 240]
    let reference
    for (const fps of rates) {
      const { w, p, input, frame, speed, stats, run } = player(fps)
      w.motion.jump('press')
      input.forward = 0
      for (let i = 1; i <= fps * 5; i++) {
        const t = i / fps
        input.side = t <= 2 ? 1 : -1
        input.yaw = (t <= 2 ? t : 4 - t) * 1.35
        frame()
        check(w.pace === 'jump', 'Lost held jump at ' + fps)
      }
      const { contacts, chains } = stats()
      check(contacts === 6 && chains === 6 && w.motion.hops === 7, 'Contact count at ' + fps)
      check(speed() > 410 && speed() < 470, 'Lost speed during air strafes')
      if (!reference) reference = { speed: speed(), x: p[0], z: p[1], contacts, chains }
      near(speed(), reference.speed, 'Turn speed ' + fps)
      near(p[0], reference.x, 'Turn x ' + fps)
      near(p[1], reference.z, 'Turn z ' + fps)
      input.side = 0
      w.motion.jump('release')
      run(1.5)
      check(!w.motion.hops && !w.speed && w.pace === 'still' && stats().contacts === 7, 'Release at ' + fps)

      const line = player(fps)
      line.w.motion.jump('press')
      line.run(seconds / 2)
      near(line.w.lift, 57 * unit, 'Apex')
      line.input.forward = 0
      line.run(seconds * 3.5)
      near(line.w.lift, 0, 'Contact instant')
      near(line.speed(), 250, 'No free acceleration or drag')
      check(line.w.motion.hops === 5 && line.stats().contacts === 4, 'Exact landing boundary')
      line.w.action(belt[0], 0)
      line.run(0.15)
      near(line.speed(), 250, 'Equipment change killed momentum')

      // The two jump taps can both arrive before the next browser frame.
      for (const [manual, offset, success] of [
        [false, -60, true],
        [false, -95, false],
        [true, -3, true],
        [true, -9, false],
        [true, 3, true],
        [true, 12, false],
      ]) {
        const q = player(fps)
        q.input.manualHop = manual
        q.w.motion.jump('tap')
        const at = seconds + offset / 1000
        const dt = 1 / fps
        const whole = Math.floor(at / dt) * dt
        q.run(whole)
        q.w.motion.jump('tap', at - whole)
        q.run(seconds + 0.15 - whole)
        check(q.stats().chains === +success && q.stats().contacts === 1, 'Tap timing ' + [fps, manual, offset])
        if (success) near(q.speed(), 250, 'Lost tap carry')
        if (offset < 0 && !success) check(!q.w.lift, 'Early jump did not expire')
      }
    }
    const compare = []
    for (const direction of [1, 0, -1]) {
      const t = player(60)
      t.w.motion.jump('press')
      t.input.forward = 0
      t.input.side = 1
      for (let i = 1; i <= 90; i++) {
        t.input.yaw = (direction * 0.9 * i) / 60
        t.frame()
      }
      compare.push(t.speed())
    }
    check(compare[0] > compare[1] + 30 && compare[2] <= compare[1] + 0.01, 'Wrong sign of turn')
    near(compare[1], Math.hypot(250, 30), 'Wish projection')

    const one = player(60)
    one.input.manualHop = true
    one.w.motion.jump('press')
    one.run(2)
    check(one.stats().contacts === 1 && !one.w.motion.hops, 'Manual held jump repeated')
    one.input.manualHop = false
    one.w.motion.jump('release')
    one.w.motion.jump('press')
    one.run(0.18)
    one.w.reset('cs2')
    one.input.forward = 0
    one.run(1)
    check(!one.w.motion.hops && !one.w.speed && one.w.pace === 'still', 'Reset left held jump')

    const wall = player(
      30,
      () => 0,
      (x, z) => z >= -7,
    )
    wall.w.motion.jump('press')
    wall.input.side = 1
    wall.input.forward = 0
    wall.run(0.6)
    check(wall.p[1] >= -7 && wall.w.motion.velocity.z === 0 && wall.p[0] > 0.4, 'Wall clipping or lost tangent')
    const stairs = player(60, (x, z) => (z < -7 ? 0.36 : 0))
    stairs.w.motion.jump('tap')
    stairs.run(seconds / 2)
    near(stairs.w.lift + 0.36, unit * 57, 'Arc lifted with stairs')
    stairs.run(seconds / 2 - 0.02)
    check(stairs.stats().contacts === 1 && !stairs.w.lift, 'Raised landing')
    return { rates, seconds, ...reference, turn: compare }
  })
