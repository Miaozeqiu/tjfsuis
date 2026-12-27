// Sample the actual rig and verify sound event crossings against the packed
// animation timelines. No speaker, microphone, or system volume is needed.
async page =>
  page.evaluate(async () => {
    const { projectAudio } = await import('/src/real3d/kit/projectAudio.ts')
    const { loadProjectRig, projectURL } = await import('/src/real3d/kit/projectRig.ts')
    const { belt, Strafe } = await import('/src/real3d/strafe.ts')
    const check = (ok, why) => {
      if (!ok) throw Error(why)
    }
    const produced = []
    const pending = new Set()
    const bank = projectAudio((data, volume, pitch, pan) => {
      const source = new EventTarget()
      source.stop = () => pending.delete(source)
      pending.add(source)
      check(volume > 0 && pitch > 0 && pitch < 2, 'Bad cue gain or pitch')
      produced.push({ data, volume, pitch, pan })
      return source
    })
    if (!bank.supplied || !projectURL) return { available: false }
    const rig = await loadProjectRig(projectURL)
    const original = window.fetch
    let captured
    let downloads = 0
    window.fetch = async (...args) => {
      const response = await original(...args)
      if (String(args[0]).includes('kit-sounds')) {
        downloads++
        captured = response.clone().arrayBuffer()
      }
      return response
    }
    try {
      await Promise.all([bank.prepare(), bank.prepare()])
      check(downloads === 1 && !bank.enabled && !produced.length, 'Silent sound prefetch before rig binding')
      bank.bind(rig.clipName)
      await bank.prepare()
      check(bank.enabled && downloads === 1, 'Reused sound bank after rig binding')
      const raw = await captured
      const size = new DataView(raw).getUint32(4, true)
      const pack = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, size)))
      const pcm = new Int16Array(raw, 8 + size + (size % 2))
      function matches(audio, index) {
        const [offset, count, channels] = pack.samples[index]
        if (count !== audio.length || channels !== audio.numberOfChannels || audio.sampleRate !== pack.rate)
          return false
        for (let ch = 0; ch < channels; ch++) {
          const out = audio.getChannelData(ch)
          for (let j = 0; j < count; j++) if (out[j] * 32768 !== pcm[offset + j * channels + ch]) return false
        }
        return true
      }
      const w = new Strafe()
      let cues = 0,
        takes = 0
      for (const item of belt) {
        const { choices, timing, variants } = rig.forItem(item)
        w.tracks.set(item, timing)
        w.variants.set(item, variants)
        w.item = item
        for (const { motion, variant, duration } of choices) {
          bank.stop()
          check(!pending.size, 'Clip tail not stopped')
          w.play(motion, variant)
          const name = rig.forItem(item).clips[motion][variant].name
          const events = pack.timelines[name]
          if (duration) check(rig.clipName(w) === name, 'Wrong active take ' + name)
          else check(motion === 'idle' && !events.length, 'Unexpected cues on one-frame pose')
          check(!!events, 'Missing animation ' + name)
          produced.length = 0
          takes++
          // Sample just before, at and twice after each event, including time 0.
          const times = [
            ...new Set([0, duration, ...events.flatMap(([s]) => [Math.max(0, s - 0.001), s])]),
          ].sort((a, b) => a - b)
          for (const t of times) {
            check(t <= duration, name + ' event beyond clip')
            w.seconds = t
            bank.update(w)
            bank.update(w)
            const expected = events.filter(([s]) => s <= t).length
            check(produced.length === expected, 'Duplicate or missed event ' + name + ' at ' + t)
          }
          for (const [i, [, key]] of events.entries()) {
            const { variants } = pack.events[key]
            check(
              variants.some(id => matches(produced[i].data, id)),
              'Wrong recording for ' + key,
            )
            cues++
          }
          if (events.length) {
            bank.stop()
            produced.length = 0
            w.seconds = duration
            bank.update(w, true)
            check(
              produced.length === events.filter(([s]) => s > duration - 0.032).length,
              'Earlier events replayed on seek',
            )
          }
        }
      }
      // At a low frame rate two consecutive shots can both be sampled
      // at exactly t=0. Their reports must overlap without duplicating on
      // repeated updates, even during the last round and the dry click.
      const has = (key, entry) => pack.events[key].variants.some(i => matches(entry.data, i))
      for (const item of belt.slice(0, 2)) {
        const gun = new Strafe()
        const { timing, variants, profile } = rig.forItem(item)
        gun.item = item
        gun.tracks.set(item, timing)
        gun.variants.set(item, variants)
        gun.magazines.set(item, { ...profile, rounds: profile.capacity })
        const shotKey = profile.automatic ? 'weapon_ak47.single' : 'weapon_deagle.single'
        bank.stop()
        produced.length = 0
        for (let i = 0; i < profile.capacity; i++) {
          if (!i || !profile.automatic) gun.trigger(true)
          gun.advance(profile.interval)
          if (!profile.automatic) gun.trigger(false)
          const before = produced.length
          bank.update(gun)
          bank.update(gun)
          check(produced.length - before === (gun.shot.low ? 2 : 1), 'Lost or doubled shot')
          check(has(shotKey, produced.at(-1)), 'Wrong shot recording')
          if (gun.shot.low) check(has(pack.low, produced.at(-2)), 'Missing low magazine cue')
          check(pending.size === produced.length, 'Truncated shot decay')
        }
        gun.trigger(false)
        gun.advance(1)
        bank.update(gun)
        gun.trigger(true)
        const before = produced.length
        for (let i = 0; i < 5; i++) {
          gun.advance(profile.interval)
          bank.update(gun)
        }
        check(
          produced.length === before + 1 &&
            has(profile.automatic ? pack.empty.rifle : pack.empty.pistol, produced.at(-1)),
          'Wrong dry trigger',
        )
        bank.stop()
        check(!pending.size, 'Live sounds after pause')
      }
      for (const key of [pack.tile, pack.road, pack.land]) {
        produced.length = 0
        for (let i = 0; i < 10; i++) {
          if (key === pack.land) bank.landing()
          else bank.step(key === pack.tile, i % 2 ? 1 : -1)
          const current = produced[i]
          check(
            pack.events[key].variants.some(id => matches(current.data, id)),
            'Incorrect surface ' + key,
          )
          if (i) check(produced[i - 1].data !== current.data, 'Consecutive duplicate ' + key)
        }
      }
      if (pack.jump) {
        produced.length = 0
        bank.takeOff()
        check(produced.length === 1 && has(pack.jump, produced[0]), 'Incorrect takeoff cue')
        check(!has(pack.land, produced[0]), 'Reused landing cue for takeoff')
      }
      check(takes === 32 && cues === 115, 'Missing authored event points')
      check(pack.samples.length >= 220, 'Incomplete sound bank')
      return { takes, cues, samples: pack.samples.length, events: Object.keys(pack.events).length }
    } finally {
      window.fetch = original
      bank.dispose()
      rig.dispose()
    }
  })
