// Exercise input, turns, air control, collision sweeps and follow cameras.
;async (page) =>
  page.evaluate(async () => {
    const { Stride, avatarInput } = await import('/src/binhai3d/stride.ts')
    const { Chase, followDistance, followPitch } = await import('/src/binhai3d/chase.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const assert = (test, text) => {
      if (!test) throw Error(text)
    }
    const forward = avatarInput(0, 1, [0, 0], 0, true)
    const right = avatarInput(1, 0, [0, 0], 0, true)
    const still = [0, 0],
      free = () => true
    assert(Math.hypot(...avatarInput(0, 0, [0.1, 0.04], 0, false)) === 0, 'stick drift')
    assert(Math.hypot(...avatarInput(0, 0, [0, -1], 0, false)) === 6.12, 'touch sprint missing')
    assert(Math.abs(Math.hypot(...avatarInput(-1, 1, [0, 0], 0, true)) - 6.12) < 1e-6, 'diagonal speed')
    assert(Math.abs(avatarInput(0, 1, [0, 0], Math.PI / 2, true)[0] - 6.12) < 0.001, 'camera axes')
    // Start facing the input. Sample speed every 100 ms on the rig's 240 Hz clock.
    const launch = (input, afterWalk = input) => {
      const d = new Stride()
      d.reset(Math.atan2(...input), 'nemo')
      const pos = [0, 0]
      const speeds = []
      for (let i = 1; i <= 168; i++) {
        d.move(pos, i <= 96 ? input : afterWalk, 1 / 240, free)
        if (i === 1) assert(Math.hypot(...pos) > 0, 'delayed first step')
        if (i % 24 === 0) speeds.push(Math.hypot(d.x, d.z))
      }
      const [first, second] = speeds
      assert(first > 0.55 && first < 1 && second > 2 * first && second < 2.1, 'no gradual pickup')
      return speeds
    }
    const walk = launch(avatarInput(0, 1, still, 0, false), forward)
    assert(walk[2] < 2.6 && walk[3] === 2.66, 'walk acceleration')
    assert(walk[4] > 3.4 && walk[4] < 4.4, 'walk to run transition')
    const player = new Stride()
    player.reset(0, 'nemo')
    const ordinary = avatarInput(0, 1, still, 0, false, player.walkSpeed)
    const speed = (u, v, stick) => Math.hypot(...avatarInput(u, v, stick, 0, false, player.walkSpeed))
    assert(ordinary[1] === -4.2 && Math.abs(speed(1, 1, still) - 4.2) < 1e-6, 'ordinary walk speed')
    assert(speed(0, 0, [0, -0.67]) === 4.2 && speed(0, 0, [0, -1]) === 6.12, 'walk and sprint on stick')
    const pickup = launch(ordinary)
    assert(pickup[3] > 3.5 && pickup[3] < 4.2 && pickup[5] === 4.2, 'brisk walk pickup')
    for (const kind of ['capy', 'bunny', 'otter', 'panda']) {
      player.reset(0, kind)
      const pos = [0, 0]
      assert(player.walkSpeed === 4.2 && speed(0, 0, [0, -.67]) === 4.2, 'walk speed ' + kind)
      player.move(pos, [0, player.walkSpeed], .1, free)
      assert(player.z > .5 && player.z < 1.2, 'skipped belly pickup ' + kind)
    }
    const diagonal = avatarInput(0, 0, [Math.SQRT1_2, -Math.SQRT1_2], 0, false)
    for (const input of [forward, diagonal]) {
      const run = launch(input)
      assert(run.every((s, i) => !i || s > run[i - 1]), 'sprint reached top speed too soon')
      assert(Math.abs(run[6] - 6.12) < 1e-6, 'sprint did not reach full speed')
    }
    // A small component parallel to a wall must still reach its target speed.
    const slide = new Stride()
    const along = [2.65, 0.2]
    slide.reset(Math.atan2(...along), 'nemo')
    slide.move([0, 0], along, 0.6, (x) => x <= 0)
    assert(slide.x === 0 && slide.z > 0.19, 'stuck against wall')
    // A pivot redirects an incoming stride before the shoulders finish
    // turning. Starting from rest in the same orientation has no such kick.
    const reverse = (entry) => {
      const d = new Stride()
      d.reset(0, 'nemo')
      d.z = entry
      const pos = [0, 0]
      const samples = []
      for (let i = 1; i <= 144; i++) {
        d.move(pos, forward, 1 / 240, free)
        if (i % 24 === 0) samples.push([d.z, Math.abs(d.facing)])
      }
      return samples
    }
    const pivot = reverse(6.12)
    assert(pivot[0][0] > 1 && pivot[1][0] < 0, 'reversal lost the braking step')
    assert(pivot[2][0] < -2.7 && pivot[2][1] < 2.3, 'belly waited for the end of the pivot')
    assert(pivot[3][1] < 2.92 && pivot[5][1] > 3.1, 'turn timing')
    assert(reverse(0)[2][0] > -2.9, 'turn from rest got a free sprint')
    const summary = []
    for (const kind of ['nemo', 'capy', 'bunny', 'otter', 'panda']) {
      const test = (hz) => {
        const dt = 1 / hz
        const drive = new Stride()
        drive.reset(0, kind)
        const pos = [0, 0]
        drive.move(pos, forward, dt, free)
        assert(Math.abs(drive.facing) < 1.35 && Math.abs(pos[1]) < 0.002, 'moved backwards while pivoting')
        for (let i = 1; i < hz; i++) drive.move(pos, forward, dt, free)
        assert(Math.abs(drive.z + 6.12) < 0.001, 'run speed')
        const run = -pos[1]
        drive.move(pos, [0, 6.12], dt, free)
        assert(drive.z < 0 && drive.braking > 0.3, 'instant reverse')
        for (let i = 1; i < hz; i++) drive.move(pos, [0, 6.12], dt, free)
        const pivot = pos[1]
        for (let i = 0; i < hz; i++) drive.move(pos, still, dt, free)
        const coast = pos[1] - pivot
        assert(coast > 0.32 && coast < 0.78 && drive.z === 0, 'brakes ' + coast)
        const barrier = (x) => x < 0.83 || x > 1.11
        for (let i = 0; i < hz; i++) drive.move(pos, right, dt, barrier)
        assert(pos[0] < 0.83 && pos[0] > 0.79 && drive.x === 0, 'blocked movement')
        drive.move(pos, still, 0.1, barrier, false, [2.94, 0])
        assert(pos[0] < 0.83, 'roll tunneled')
        drive.reset(Math.PI / 2, kind)
        drive.move(pos, right, 0.1, free, true)
        assert(drive.x > 0 && drive.x < 0.55, 'air control')
        return { run, coast, pivot }
      }
      const results = [15, 30, 60, 120].map(test)
      for (const k of ['run', 'coast', 'pivot']) {
        const values = results.map((row) => row[k])
        assert(Math.max(...values) - Math.min(...values) < 0.005, 'different speeds across frame rates')
      }
      summary.push({ kind, ...results[2] })
    }
    const camera = new T.PerspectiveCamera(35, 390 / 844, 0.18, 620)
    const chase = new Chase()
    const wall = (t) => ({ cameraSpace: () => t })
    const drive = new Stride()
    chase.begin(camera, true)
    const draw = (t) => {
      chase.advance(drive, 1 / 60, false)
      camera.fov = chase.set(camera, wall(t), [0, 0], 1.06, 0, followPitch, followDistance, false)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      return new T.Vector3(0, 1.06, 0).project(camera).length()
    }
    draw(1)
    const fraction = (new T.Vector3(0, 2.13, 0).project(camera).y - new T.Vector3().project(camera).y) * 0.5
    assert(fraction > 0.204 && fraction < 0.37, 'mobile size ' + fraction)
    draw(0.2)
    const short = camera.position.z
    draw(1)
    assert(camera.position.z > short && camera.position.z < short + 1, 'abrupt camera release')
    // The camera looks ahead along the velocity. On a portrait screen the
    // red panda's trailing tail still needs to fit when sprinting sideways.
    for (const direction of [-1, 1]) {
      chase.begin(camera, true)
      drive.x = 6.12 * direction
      for (let i = 0; i < 90; i++) draw(1)
      const tail = new T.Vector3(-1.54 * direction, 0.75, 0).project(camera)
      assert(Math.abs(tail.x) < 0.95, 'tail out of frame on a phone ' + tail.x)
    }
    // Read the real rig in world space. Follow the same lateral sweep
    // on different displays, measuring the two direction changes separately.
    const { companions } = await import('/src/binhai3d/companions.ts')
    const follow = (hz) => {
      const scene = new T.Scene()
      const party = companions(scene, { free })
      party.select('nemo')
      const pos = party.take()
      const belly = party.belly
      assert(belly?.name === 'chest', 'missing driven belly')
      party.stride.reset(Math.PI / 2, 'nemo')
      const cam = new T.PerspectiveCamera(35, 1006 / 716, 0.18, 620)
      const tracker = new Chase()
      const view = tracker.begin(cam, true, belly)
      const point = new T.Vector3()
      const frame = (distance = view.distance, still = false, limit = 1) => {
        tracker.advance(party.stride, 1 / hz, still)
        cam.fov = tracker.set(cam, wall(limit), pos, 1.06, 0, view.pitch, distance, still)
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        return belly.getWorldPosition(point).project(cam).x / 2
      }
      const run = (x, steps, sample) => {
        for (let i = 1; i <= steps; ++i) {
          party.walk(pos, [x, 0], 1 / hz)
          const offset = frame()
          sample?.(i / hz, offset)
        }
      }
      run(0, hz)
      const direction = cam.getWorldDirection(new T.Vector3())
      // Keep the horizon and the landmark behind the player in the entry shot.
      const entryFov = cam.fov
      assert(-direction.y > 0.08 && -direction.y < 0.1 && Math.abs(entryFov - 30) < 0.5, 'default framing')
      const friend = scene.getObjectByName('student-capy')
      friend.position.set(pos[0] + 2.3, 0, pos[1] - 3.1)
      scene.updateMatrixWorld()
      point.copy(friend.position).add(new T.Vector3(0, 1.1, 0)).project(cam)
      assert(party.greet(new T.Vector2(point.x, point.y), cam), 'nearby classmate out of reach')
      let peak = 0, bodyTurn = 0, cameraTurn = 0
      let bodyMax = -Infinity, cameraMax = -Infinity
      const walkSpeed = party.stride.walkSpeed
      run(walkSpeed, hz, (_, x) => { peak = Math.max(peak, x) })
      assert(party.motion().run < 0.35, 'ordinary walk kicked up sprint dust')
      run(-walkSpeed, hz, (t) => {
        const x = belly.getWorldPosition(point).x
        if (x > bodyMax) { bodyMax = x; bodyTurn = t }
        if (cam.position.x > cameraMax) { cameraMax = cam.position.x; cameraTurn = t }
        assert(cam.getWorldDirection(point).distanceTo(direction) < 1e-6, 'automatic view rotation')
        assert(Math.abs(cam.fov - entryFov) < 0.01, 'speed changed the field of view')
      })
      const delay = cameraTurn - bodyTurn
      assert(peak > 0.12 && peak < 0.15, 'horizontal framing ' + peak)
      assert(delay > 0.25 && delay < 0.405, 'camera changed direction too soon or too late ' + delay)
      cam.aspect = 390 / 844
      frame(tracker.clampDistance(0))
      point.set(pos[0] - 1.13, 1.6, pos[1]).project(cam)
      assert(Math.abs(point.x) < 0.99, 'turn clipped on a phone')
      frame(view.distance, false, 0.2)
      const depth = cam.position.z
      frame()
      assert(cam.position.z > depth && cam.position.z < pos[1] + 10, 'wall release snapped')
      run(0, 2 * hz)
      assert(Math.abs(frame()) < 0.002, 'camera did not settle')
      run(walkSpeed, hz)
      point.set(pos[0] + 1.05, 1.6, pos[1]).project(cam)
      assert(point.x < 0.64, 'covered by the portrait controls')
      frame(view.distance, true)
      assert(Math.abs(cam.position.x - pos[0]) < 1e-6, 'reduced motion kept camera lag')
      pos[0] += 100
      party.follow(pos, 0)
      assert(Math.abs(frame()) < 0.002, 'map move left the view behind')
      tracker.set(cam, wall(1), pos, 1.06, 0, -0.08, tracker.clampDistance(100), false)
      assert(cam.position.y > 0.3, 'zoomed through the ground')
      const yaw = 1.1
      tracker.set(cam, wall(0), pos, 1.06, yaw, view.pitch, view.distance, false)
      point.set(1, 0, 0).applyQuaternion(cam.quaternion)
      assert(Math.abs(point.z - Math.sin(yaw)) < 1e-5, 'lost heading against a wall')
      party.leave()
      assert(!party.belly && tracker.begin(cam, true).distance === followDistance, 'stale camera after handoff')
      return { hz, peak, delay }
    }
    const tracking = [15, 30, 60, 144].map(follow)
    assert(tracking.every(({ peak }) => Math.abs(peak - tracking[2].peak) < 0.003), 'frame-dependent follow')
    return { summary, fraction, tracking }
  })
