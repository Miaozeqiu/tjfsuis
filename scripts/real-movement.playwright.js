// Test the simulation with synthetic frame intervals, not wall-clock timers.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const run = (fps, diag = false) => {
      const walker = new FirstPerson()
      const eye = [0, 0]
      const input = { side: diag ? 1 : 0, forward: 1, run: false, guided: false, reduced: false, yaw: 0 }
      const step = (seconds, free = () => true) => {
        for (let i = 0; i < Math.round(fps * seconds); i++) walker.update(1 / fps, input, eye, free, () => 0)
      }
      const distance = () => Math.hypot(...eye)
      const expect = (pass, message) => {
        if (!pass) throw Error(message + ' @' + fps)
      }
      step(1 / fps)
      expect(walker.speed > 0 && walker.speed < 5, 'Missing acceleration')
      step(1 - 1 / fps)
      const walk = distance()
      expect(walk > 4.45 && walk < 4.76, 'Walking distance ' + walk)
      input.side = input.forward = 0
      step(0.7)
      expect(distance() > walk && distance() < walk + 0.31 && !walker.speed, 'Braking')
      eye[0] = eye[1] = 0
      walker.reset(true)
      input.run = true
      input.forward = 1
      walker.action('run', 0)
      step(0.2)
      expect(walker.pace === 'run', 'Run')
      walker.action('run', 210)
      step(0.3)
      expect(walker.pace === 'sprint' && walker.speed > 10, 'Double tap')
      const z = eye[1]
      walker.action('slide', 610)
      input.yaw = Math.PI / 2
      input.forward = 0
      input.run = false
      step(0.3)
      expect(
        walker.pace === 'slide' && walker.height < -0.7 && Math.abs(eye[0]) < 0.01 && eye[1] < z - 2,
        'Slide momentum',
      )
      walker.focus(true)
      expect(!walker.aiming, 'Sight appeared before the slide finished')
      walker.focus(false)
      walker.action('jump', 900)
      step(0.25)
      expect(walker.pace === 'jump' && walker.height > 0.44, 'Jump from slide')
      walker.action('jump', 1200)
      step(0.45)
      expect(walker.pace !== 'jump' && !walker.lift, 'Forbidden double jump')
      input.forward = 1
      input.run = true
      const before = eye[0]
      walker.action('jump', 1500)
      step(0.9, x => !(x > before + 0.7 && x < before + 1.7))
      expect(eye[0] <= before + 0.7 && eye[0] > before + 0.42 && walker.speed === 0, 'Wall collision')
      input.run = false
      input.forward = 0
      walker.action('slide', 2600)
      step(0.6)
      expect(walker.pace === 'crouch' && walker.height < -0.5, 'Crouch')
      walker.action('slide', 3000)
      walker.action('inspect', 3001)
      step(0.84)
      expect(walker.inspecting && walker.inspect > 0.2 && walker.inspect < 0.27, 'Inspect')
      walker.focus(true)
      step(0.95)
      expect(walker.aim === 1 && walker.zoom < 0.7 && !walker.inspecting, 'Aim from inspect')
      expect(
        !walker.update(
          1 / fps,
          input,
          eye,
          () => true,
          () => 0,
        ),
        'Steady sight never sleeps',
      )
      walker.action('swap', 4100)
      step(0.6)
      expect(walker.weapon === 'MP9' && !walker.aiming && !walker.swap, 'Swap cancels aim')
      walker.action('burst', 4800)
      input.forward = 1
      step(2.25)
      expect(walker.pace === 'walk' && walker.speed < 5.1, 'Burst is timed')
      walker.reset(false)
      step(0.5)
      expect(!walker.tactical && walker.weapon === 'MP9' && walker.pace === 'walk', 'Return to walk')
      input.forward = 0
      walker.reset(true)
      walker.action('swap', 8200)
      step(0.1)
      walker.reset()
      step(0.7)
      expect(walker.weapon === 'MP9' && !walker.swap && !walker.aiming, 'Pending actions after pause')
      return walk
    }
    const results = [12, 24, 30, 60, 120, 144].map(fps => [fps, run(fps), run(fps, true)])
    for (const [, walk, diagonal] of results)
      if (Math.abs(walk - diagonal) > 0.001 || Math.abs(walk - results[0][1]) > 0.025)
        throw Error('Speed depends on frame rate or direction')
    return results
  })
