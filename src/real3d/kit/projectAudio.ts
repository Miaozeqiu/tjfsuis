import type { Shot, Strafe, Swing } from '../strafe'

const files = import.meta.glob<string>('./project.local/kit-sounds.bin', {
  eager: true,
  query: '?url',
  import: 'default',
})
const url = Object.values(files)[0]

type Event = { variants: number[]; volume: number; pitch: number; low: number; high: number }
type Bank = {
  rate: number
  samples: [number, number, number][]
  events: Record<string, Event>
  timelines: Record<string, [number, string][]>
  tile: string
  road: string
  land: string
  jump?: string
  empty: { rifle: string; pistol: string }
  low: string
  wall?: string
}

async function fetchBank(path: string) {
  const res = await fetch(path)
  if (!res.ok) throw Error('Audio unavailable')
  const bytes = await res.arrayBuffer()
  const view = new DataView(bytes)
  if (view.getUint32(0) !== 0x43534e44) throw Error('Invalid audio header')
  const n = view.getUint32(4, true)
  const map: Bank = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, n)))
  const pcm = new Int16Array(bytes, 8 + n + (n % 2))
  const samples = map.samples.map(([start, count, channels]) => {
    if (start < 0 || start + count * channels > pcm.length || ![1, 2].includes(channels))
      throw Error('Invalid recording')
    const audio = new AudioBuffer({ numberOfChannels: channels, length: count, sampleRate: map.rate })
    for (let c = 0; c < channels; c++) {
      const out = audio.getChannelData(c)
      for (let i = 0; i < count; i++) out[i] = pcm[start + i * channels + c]! / 32768
    }
    return audio
  })
  return { map, samples }
}

type Voice = (
  data: AudioBuffer,
  volume: number,
  rate: number,
  pan: number,
) => AudioBufferSourceNode | undefined
export type SoundLookup = (w: Strafe) => string | undefined

export function projectAudio(voice: Voice, release = (node: AudioBufferSourceNode) => node.stop()) {
  let bank: Awaited<ReturnType<typeof fetchBank>> | undefined
  let lookup: SoundLookup | undefined
  let loading = false,
    closed = false
  const previous = new Map<string, number>()
  const active = new Set<AudioBufferSourceNode>()
  const tails = new Set<AudioBufferSourceNode>()
  let lastShot: Shot | undefined
  let lastContact: Swing | undefined
  let serial = -1
  let clip: string | undefined,
    time = -1
  async function prepare() {
    // Decoding is independent of the rig. Playback stays gated by bind().
    if (!url || loading || closed || bank || !window.AudioContext) return
    loading = true
    try {
      const result = await fetchBank(url)
      if (!closed) bank = result
    } catch {
      // The next user interaction can retry, without delaying the model.
    } finally {
      loading = false
    }
  }
  function play(key: string, pan = 0, level = 1) {
    const event = bank?.map.events[key]
    if (!event || !bank) return
    const options = event.variants
    let index = Math.floor(Math.random() * options.length)
    if (options.length > 1 && previous.get(key) === index) index = (index + 1) % options.length
    previous.set(key, index)
    const rate = event.pitch + event.low + Math.random() * (event.high - event.low)
    // Preserve the event's relative dynamics, lifting quiet fabric in the
    // near-field mix while allowing headroom for simultaneous metal hits.
    return voice(bank.samples[options[index]!]!, level * Math.pow(event.volume, 0.64), rate, pan)
  }
  function cue(key: string, level = 1, group = active) {
    const node = play(key, 0, level)
    if (!node) return
    group.add(node)
    node.addEventListener('ended', () => group.delete(node), { once: true })
  }
  function endClip() {
    for (const node of active) release(node)
    active.clear()
    clip = undefined
    time = -1
  }
  function stop() {
    endClip()
    for (const node of tails) node.stop()
    tails.clear()
  }
  return {
    supplied: !!url,
    get enabled() {
      return !!(url && lookup)
    },
    bind(resolve: SoundLookup) {
      lookup = resolve
    },
    prepare,
    stop,
    takeOff() {
      if (bank?.map.jump) play(bank.map.jump)
    },
    landing() {
      if (bank) play(bank.map.land, 0, 0.86)
    },
    step(tile: boolean, pan: number) {
      if (bank) play(tile ? bank.map.tile : bank.map.road, pan, 0.82)
    },
    update(w: Strafe, preview = false) {
      const shot = !preview && w.shot && lastShot !== w.shot ? w.shot : undefined
      if (shot) {
        lastShot = shot
        if (bank && shot.dry)
          cue(w.magazine?.automatic ? bank.map.empty.rifle : bank.map.empty.pistol, 0.85, tails)
        if (bank && shot.low) cue(bank.map.low, 0.29, tails)
      }
      const impact = !preview && w.contact
      if (impact && impact !== lastContact) {
        lastContact = impact
        if (bank?.map.wall) cue(bank.map.wall, impact.heavy ? 0.78 : 0.57, tails)
      }
      const next = lookup?.(w)
      if (!next) {
        if (clip) endClip()
        return
      }
      // Holding inspect wraps only the marked section, never the intro.
      // A rapid R/F restart, on the other hand, really is a new take.
      if (!preview && clip === next && w.loopStart !== undefined && serial !== w.serial) {
        time = w.loopStart - 1e-7
        serial = w.serial
      }
      if (clip !== next || w.seconds < time || (shot && !shot.dry) || (!preview && serial !== w.serial)) {
        endClip()
        clip = next
        serial = w.serial
        if (!preview && w.loopStart !== undefined) time = w.loopStart - 1e-7
        // Starting a preview halfway through must not replay earlier cues.
        if (preview && w.seconds > 0.1) time = w.seconds - 0.032
      }
      // Use the same clock as the bones, never independent wall-clock timers.
      const cues = bank?.map.timelines[next]
      if (cues)
        for (const [at, key] of cues) {
          if (at <= time || at > w.seconds) continue
          // Let each stereo report decay naturally across loop boundaries.
          // The clips are much hotter than foley, especially during a burst.
          if (w.playing === 'shoot') cue(key, 0.43, tails)
          else cue(key)
        }
      time = w.seconds
    },
    dispose() {
      stop()
      closed = true
      bank = undefined
      lookup = undefined
    },
  }
}
