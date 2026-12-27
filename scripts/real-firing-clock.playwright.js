// Drive the live animation clock with the supplied weapon profiles. No
// wall-clock timing, browser key repeat or frame-rate-dependent assertions.
async page =>
  page.evaluate(async () => {
    const { FirstPerson } = await import('/src/real3d/firstPerson.ts')
    const { belt } = await import('/src/real3d/strafe.ts')
    const { loadProjectRig, projectURL } = await import('/src/real3d/kit/projectRig.ts')
    if (!projectURL) return { available: false }
    const rig = await loadProjectRig(projectURL)
    const check = (x, why) => {
      if (!x) throw Error(why)
    }
    const [primary, secondary, knife] = belt
    function create() {
      const player = new FirstPerson()
      player.reset('cs2')
      const w = player.match
      for (const item of belt) {
        const { timing, variants, profile } = rig.forItem(item)
        w.tracks.set(item, timing)
        w.variants.set(item, variants)
        if (profile) w.magazines.set(item, { ...profile, rounds: profile.capacity })
      }
      return player
    }
    const tap = w => {
      w.trigger(true)
      w.trigger(false)
      w.advance(1 / 60)
    }
    const frequencies = [10, 24, 30, 50, 60, 75, 90, 120, 144, 165, 240]
    try {
      for (const fps of frequencies) {
        const w = create().match
        w.trigger(true)
        let shots = 0
        for (let i = 0; i < fps; i++) {
          w.advance(1 / fps)
          if (w.shot && !w.shot.dry) shots++
        }
        check(shots === 10 && w.magazine.rounds === 20, 'Drift at ' + fps + ' Hz: ' + shots)
        w.trigger(false)
        w.advance(1)
        check(!w.shot && w.magazine.rounds === 20 && !w.busy, 'Shot after release')
      }
      const player = create()
      let w = player.match
      w.action('inspect')
      tap(w)
      check(w.magazine.rounds === 29 && rig.clipName(w) === 'shoot1_ak', 'Short tap during inspection')
      w.action('inspect')
      check(w.playing === 'shoot', 'Inspection stole a shooting frame')
      w.trigger(true)
      w.advance(0.1)
      w.action(secondary)
      w.advance(1.4)
      check(w.item === secondary && w.magazine.rounds === 7 && !w.shot, 'Unexpected shot during draw')
      const slow = () => w.advance(1)
      w.trigger(true)
      w.advance(0.02)
      slow()
      slow()
      check(w.magazine.rounds === 6, 'Pistol repeated on hold')
      w.trigger(false)
      w.action('reload')
      check(rig.clipName(w) === 'reload_deagle', 'Expected non-empty reload')
      w.advance(22.9 / 30)
      check(w.magazine.rounds === 6, 'Early refill')
      w.advance(0.2 / 30)
      check(w.magazine.rounds === 7, 'Missed magazine insertion')
      slow()
      slow()
      for (let round = 6; round >= 0; round--) {
        tap(w)
        check(
          w.magazine.rounds === round && rig.clipName(w) === (round ? 'shoot1_deagle' : 'shoot_empty_deagle'),
          'Wrong take for ' + round,
        )
        slow()
      }
      const camera = { updateProjectionMatrix() {} }
      const slide = rig.scene.getObjectByName('slot1_slide')
      const rest = () => {
        rig.draw(w, camera, 1.7)
        return slide.position.x
      }
      const open = rest()
      w.trigger(true)
      w.advance(0.02)
      check(w.shot?.dry && !w.playing, 'Expected one dry event')
      slow()
      check(!w.shot && w.magazine.rounds === 0 && rest() === open, 'Repeated empty event')
      w.trigger(false)
      w.action('reload')
      check(rig.clipName(w) === 'reload_empty_deagle', 'Expected empty reload')
      w.advance(30.9 / 30)
      check(!w.magazine.rounds, 'Early empty refill')
      w.action('swap')
      slow()
      check(w.item === primary && w.magazine.rounds === 28, 'Swapping refilled rifle')
      w.action(secondary)
      slow()
      check(!w.magazine.rounds && rest() === open, 'Swapping refilled pistol or closed slide')
      w.action('reload')
      w.trigger(true)
      w.advance(31.1 / 30)
      check(w.magazine.rounds === 7, 'Empty magazine marker')
      slow()
      slow()
      const closed = rest()
      check(w.magazine.rounds === 7 && closed - open > 0.04, 'Slide did not return or reload fired')
      w.action(knife)
      slow()
      tap(w)
      check(!w.magazine && !w.shot, 'Knife emitted a shot')
      w.action(primary)
      slow()
      w.trigger(true)
      w.advance(0.03)
      player.reset()
      w = player.match
      slow()
      check(w.magazine.rounds === 27 && !w.shot, 'Pause changed magazine or left trigger down')
      w.action('reload')
      w.advance(32.9 / 30)
      check(w.magazine.rounds === 27, 'Early rifle refill')
      w.advance(0.2 / 30)
      check(w.magazine.rounds === 30, 'Missed rifle marker')
      w.advance(2)
      w.trigger(true)
      let shots = 0,
        low = 0
      for (let i = 0; i < 120; i++) {
        w.advance([0.071, 0.037, 0.026, 0.053][i % 4])
        if (!w.shot) continue
        check(!w.shot.dry, 'Held automatic repeated dry events')
        if (w.shot.low) low++
        shots++
      }
      check(!w.magazine.rounds && shots === 30 && low === 6, 'Incorrect burst, low or empty state')
      return { frequencies, shots, low, slideTravelMm: (closed - open) * 1000 }
    } finally {
      rig.dispose()
    }
  })
