import { projectAudio, type SoundLookup } from './projectAudio'
import type { Strafe } from '../strafe'
import track from './foley.wav?url'
import type { FirstPerson, Pace } from '../firstPerson'

const clips = {
  stepA: [0.12, 0.35],
  stepB: [0.561, 0.35],
  stepC: [1.002, 0.35],
  stepD: [1.443, 0.35],
  impactA: [1.884, 0.53],
  impactB: [2.505, 0.53],
  slide: [3.126, 0.923],
  lift: [4.14, 0.67],
  cloth: [4.901, 0.92],
  latch: [5.912, 0.83],
  ring: [6.833, 0.83],
  snap: [6.86, 0.313],
  tap: [6.305, 0.177],
  shift: [4.98, 0.436],
} as const
const stone = ['stepA', 'stepB', 'stepC', 'stepD'] as const
const pref = 'campus.tactical.muted'

// This single, pre-cut track has a canonical 44-byte mono PCM16 WAV header.
// Read its samples directly so cue times don't depend on codec priming or
// platform decoders, which may never resolve in embedded browsers.
function samples(bytes: ArrayBuffer) {
  const data = new DataView(bytes)
  if (
    bytes.byteLength <= 44 ||
    data.getUint32(0) !== 0x52494646 ||
    data.getUint32(8) !== 0x57415645 ||
    data.getUint32(36) !== 0x64617461 ||
    data.getUint16(20, true) !== 1 ||
    data.getUint16(22, true) !== 1 ||
    data.getUint16(34, true) !== 16 ||
    data.getUint32(40, true) !== bytes.byteLength - 44
  )
    throw Error('Expected a mono PCM16 sound track')
  const clip = new AudioBuffer({
    numberOfChannels: 1,
    length: (bytes.byteLength - 44) / 2,
    sampleRate: data.getUint32(24, true),
  })
  const out = clip.getChannelData(0)
  for (let i = 0; i < out.length; i++) out[i] = data.getInt16(44 + i * 2, true) / 32768
  return clip
}

export function fieldAudio(signal?: AbortSignal) {
  let ctx: AudioContext | undefined, output: GainNode | undefined, buffer: AudioBuffer | undefined
  let loading = false,
    closed = false,
    muted = false
  const voices = new Map<AudioBufferSourceNode, AudioParam>()
  let reports: (string | undefined)[] = []
  let lastReport = -Infinity
  const project = projectAudio(
    (sample, volume, rate, pan) => play(sample, 0, sample.duration, volume, rate, pan),
    release,
    signal,
  )
  let stride = 0,
    phase = 0,
    aim = 0,
    inspect = 0,
    swap = 0
  let pace: Pace = 'still'
  try {
    muted = localStorage.getItem(pref) === '1'
  } catch {
    /* Optional setting. */
  }
  let mode: 'cod' | 'cs2' = 'cod'
  async function prepare(requested = mode) {
    if (muted || closed || !window.AudioContext) return
    if (requested === 'cs2' && project.supplied) return project.prepare()
    if (loading || buffer) return
    loading = true
    try {
      const res = await fetch(track)
      if (!res.ok) return
      const bytes = await res.arrayBuffer()
      if (!closed) buffer = samples(bytes)
    } catch {
      // Audio is optional. The next interaction can retry a failed fetch.
    } finally {
      loading = false
    }
  }
  // Obtain audio only inside a user gesture. A locked or missing audio
  // device never delays the scene, and actions before unlock aren't queued.
  function unlock() {
    if (muted || closed || !window.AudioContext) return
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' })
        output = ctx.createGain()
        output.gain.value = 0.56
        output.connect(ctx.destination)
      }
      // WebKit can return from a background interruption in a different
      // state from an initially suspended context. Retry only on a gesture.
      if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {})
      void prepare()
    } catch {
      /* Web Audio can be blocked by the embedding browser. */
    }
  }
  function sound(key: keyof typeof clips, level: number, rate = 1, pan = 0) {
    if (!ctx || !buffer || !output || muted || closed || ctx.state !== 'running') return
    const [at, duration] = clips[key]
    play(buffer, at, duration, level, rate, pan)
  }
  function play(data: AudioBuffer, at: number, duration: number, level: number, rate: number, pan: number) {
    if (!ctx || !output || muted || closed || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = data
    source.playbackRate.value = rate
    const gain = ctx.createGain()
    const start = ctx.currentTime
    gain.gain.setValueAtTime(level, start)
    gain.gain.setValueAtTime(level, start + Math.max(0, duration / rate - 0.012))
    gain.gain.linearRampToValueAtTime(0, start + duration / rate)
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    source.connect(gain).connect(stereo).connect(output)
    voices.set(source, gain.gain)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      stereo.disconnect()
      voices.delete(source)
    }
    source.start(start, at, duration)
    return source
  }
  // F/R often cuts through a transient. Ramp to silence rather than
  // chopping a nonzero sample, without delaying the next flip.
  function release(source: AudioBufferSourceNode) {
    const gain = voices.get(source)
    if (!gain) return
    const now = source.context.currentTime
    const value = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(value, now)
    gain.linearRampToValueAtTime(0, now + 0.007)
    source.stop(now + 0.007)
  }
  function stop() {
    project.stop()
    for (const voice of voices.keys()) voice.stop()
    voices.clear()
    phase = aim = inspect = swap = 0
    pace = 'still'
  }
  return {
    get muted() {
      return muted
    },
    bind(resolve: SoundLookup, shots: (string | undefined)[] = []) {
      project.bind(resolve)
      reports = shots
    },
    prepareWeapon: project.prepareWeapon,
    prepareReports: project.prepareReports,
    defeat(head: boolean) {
      if (mode !== 'cs2' || muted || document.hidden || closed || ctx?.state !== 'running') return
      if (!project.defeat(head)) {
        sound('impactB', head ? .6 : .96, head ? 1.16 : .79)
        if (head) sound('ring', .63, 1.31)
      }
    },
    fall(kind: 'attacker' | 'onlooker' | 'body' | 'gear', weapon: number, head: boolean, pan: number,
      distance: number, soft: boolean) {
      if (mode !== 'cs2' || muted || document.hidden || closed || ctx?.state !== 'running') return
      if (kind === 'attacker') {
        project.defeat(head, 'attackerfeedback', 0, .88)
        return
      }
      if (distance && voices.size >= 12) return
      const level = .89 / (1 + distance * .16)
      if (kind === 'onlooker') project.defeat(head, 'onlooker', pan, level)
      else if (!project.contact(kind === 'gear' ? weapon : undefined, pan, level, soft) && !distance && kind === 'body')
        sound('impactA', .63, .72)
    },
    report(weapon: number, pan: number, distance: number, bare = false) {
      // Share the existing audio context and decoded events. Always leave
      // headroom for the local weapon even when the full room is firing.
      if (!ctx || muted || closed || document.hidden || mode !== 'cs2' ||
          voices.size >= 12 || ctx.currentTime - lastReport < .042) return
      lastReport = ctx.currentTime
      project.report(weapon, 0.9 * pan, 0.32 / (1 + distance * 0.071), bare, reports[weapon])
    },
    select(kit: 'cod' | 'cs2') {
      if (kit !== mode) stop()
      mode = kit
      void prepare()
    },
    prepare,
    unlock,
    preview(w: Strafe) {
      if (!muted && !document.hidden) project.update(w, true)
    },
    stopPreview: project.stop,
    stop,
    toggle() {
      muted = !muted
      if (muted) stop()
      else unlock()
      try {
        localStorage.setItem(pref, muted ? '1' : '0')
      } catch {
        /* Session only. */
      }
      return muted
    },
    update(w: FirstPerson, tile = false) {
      if (!w.tactical || closed || document.hidden) return
      const match = w.kit === 'cs2'
      const native = match && project.enabled
      if (native) project.update(w.match)
      const current = w.pace
      const falling = current === 'jump'
      // A held jump can touch down and lift off in the same frame. A late
      // re-jump on the next frame must not replay the impact.
      if (native && w.motion.landed) project.landing()
      if (native && w.motion.launched) project.takeOff()
      if (!native && w.chained && w.motion.landed) {
        sound('impactB', 0.72, 1.083, -0.12)
        sound('shift', 0.39, 1.41, 0.14)
      }
      if (!native && pace !== current) {
        if (current === 'slide') sound('slide', 0.84, 1.09, -0.08)
        if (falling) sound('shift', 0.61, 1.26, -0.11)
        if (pace === 'jump') {
          sound('impactA', 1.08, 0.81)
          sound('tap', 0.33, 0.92, 0.24)
        }
        if (current === 'sprint') sound('lift', 0.51, 1.52, 0.23)
      }
      // Each half-cycle places one foot. At low refresh rates emit only
      // the newest contact instead of replaying a backlog after a stall.
      const contact = Math.floor((w.phase + (match ? 0 : 0.49)) / Math.PI)
      const silent = match && (current === 'walk' || current === 'crouch')
      if (
        !silent &&
        contact !== phase &&
        !falling &&
        // The landing thump already covers the first heel strike.
        (!match || (pace !== 'jump' && w.landing < 0.13)) &&
        current !== 'slide' &&
        current !== 'still' &&
        w.speed > 0.54
      ) {
        const fast = current === 'run' || current === 'sprint'
        const pan = contact % 2 ? -0.162 : 0.162,
          rate = 0.942 + 0.06 * Math.sin(++stride * 2.274)
        if (native) project.step(tile, pan)
        else {
          sound(
            stone[stride % 4]!,
            fast ? 0.61 : current === 'crouch' ? 0.262 : 0.46,
            rate * (fast ? 1.078 : 0.905),
            pan,
          )
          sound(
            contact % 2 ? 'impactA' : 'impactB',
            fast ? 0.798 : current === 'crouch' ? 0.169 : 0.393,
            rate * (fast ? 1.295 : 1.012),
            pan,
          )
        }
      }
      if (!match) {
        if (w.aim > 0.2 && aim <= 0.2) sound('snap', 0.42, 1.33, 0.17)
        if (w.aim < 0.78 && aim >= 0.78) sound('shift', 0.39, 1.52, 0.08)
        if (w.swap > 0.075 && swap <= 0.075) sound('cloth', 0.553, 1.48, 0.13)
        if (w.swap < 0.91 && swap >= 0.91) sound(w.weapon === 'HK416' ? 'latch' : 'ring', 0.922, 1.336, 0.24)
        if (w.inspect > 0) {
          const crossed = (mark: number) => inspect < mark && w.inspect >= mark
          if (crossed(0.044)) sound('lift', 0.594, 1.264, -0.06)
          if (crossed(0.227)) sound('shift', 0.36, 1.13, -0.24)
          if (crossed(0.346))
            sound(w.weapon === 'HK416' ? 'latch' : 'tap', 0.82, w.weapon === 'HK416' ? 1.06 : 1.275, -0.17)
          if (crossed(0.55)) sound('cloth', 0.474, 1.361, -0.145)
          if (crossed(0.67)) sound('snap', 0.497, 1.059, -0.214)
          if (crossed(0.889)) sound('shift', 0.51, 1.275, 0.13)
        }
      }
      phase = contact
      pace = current
      aim = w.aim
      inspect = w.inspect
      swap = w.swap
    },
    dispose() {
      stop()
      project.dispose()
      closed = true
      output?.disconnect()
      void ctx?.close().catch(() => {})
      buffer = ctx = output = undefined
    },
  }
}
