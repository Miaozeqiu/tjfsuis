import type { Shot, Strafe, Swing } from '../strafe'
import { arsenalURL, weapons } from '../arsenal'
import { downloadKit, equipmentBytes } from './download'

const files = import.meta.glob<string>('@campus-project/kit-sounds.bin', {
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

async function fetchBank(path: string, signal?: AbortSignal) {
  const bytes = await downloadKit('sounds', path, signal)
  signal?.throwIfAborted()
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

// Only the selected loadout is decoded. A single gapless MP3 stream per
// weapon preserves the sample offsets for short mechanical events.
async function compressed(name: string, signal?: AbortSignal) {
  const path = arsenalURL(name + '.bin')
  if (!path || !window.OfflineAudioContext) return
  const bytes = await equipmentBytes(path, signal)
  const view = new DataView(bytes)
  if (view.getUint32(0) !== 0x43535033) throw Error('Bad audio header')
  const n = view.getUint32(4, true)
  const map: Bank = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, n)))
  const decoded = await new OfflineAudioContext(1, 1, map.rate).decodeAudioData(bytes.slice(8 + n))
  signal?.throwIfAborted()
  const samples = map.samples.map(([start, count, channels]) => {
    if (start < 0 || start + count > decoded.length || channels > decoded.numberOfChannels)
      throw Error('Truncated audio')
    const slice = new AudioBuffer({ numberOfChannels: channels, length: count, sampleRate: map.rate })
    for (let c = 0; c < channels; c++)
      slice.getChannelData(c).set(decoded.getChannelData(c).subarray(start, start + count))
    return slice
  })
  return { map, samples }
}
type Decoded = Awaited<ReturnType<typeof fetchBank>>

type Voice = (
  data: AudioBuffer,
  volume: number,
  rate: number,
  pan: number,
) => AudioBufferSourceNode | undefined
export type SoundLookup = (w: Strafe) => string | undefined

export function projectAudio(
  voice: Voice,
  release = (node: AudioBufferSourceNode) => node.stop(),
  signal?: AbortSignal,
) {
  let bank: Decoded | undefined, reports: Decoded | undefined, contacts: Decoded | undefined
  let loadingReports = false
  const ready = new Map<number, Decoded>()
  async function prepareReports() {
    if ((reports && contacts) || closed || loadingReports) return
    loadingReports = true
    try {
      // These packs are optional independently. A failed download should
      // neither block the other one nor discard an already decoded bank.
      await Promise.allSettled([
        !reports && compressed('reports', signal).then(next => { if (!closed) reports = next }),
        !contacts && compressed('contacts', signal).then(next => { if (!closed) contacts = next }),
      ])
    } finally {
      loadingReports = false
    }
  }
  async function prepareWeapon(id: number, request: AbortSignal) {
    const weapon = weapons[id]!
    const next = id >= 3 ? await compressed(weapon.key, request) : undefined
    return () => {
      if (closed) return
      if (next) ready.set(weapon.slot, next)
      else ready.delete(weapon.slot)
      endClip()
    }
  }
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
      const result = await fetchBank(url, signal)
      if (!closed) bank = result
    } catch {
      // The next user interaction can retry, without delaying the model.
    } finally {
      loading = false
    }
  }
  function play(key: string, pan = 0, level = 1, source = bank) {
    const event = source?.map.events[key]
    if (!event || !source) return
    const options = event.variants
    let index = Math.floor(Math.random() * options.length)
    if (options.length > 1 && previous.get(key) === index) index = (index + 1) % options.length
    previous.set(key, index)
    const rate = event.pitch + event.low + Math.random() * (event.high - event.low)
    // Preserve the event's relative dynamics, lifting quiet fabric in the
    // near-field mix while allowing headroom for simultaneous metal hits.
    return voice(source.samples[options[index]!]!, level * Math.pow(event.volume, 0.64), rate, pan)
  }
  function cue(key: string, level = 1, group = active, source = bank) {
    const node = play(key, 0, level, source)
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
    prepareWeapon,
    prepareReports,
    stop,
    takeOff() {
      if (bank?.map.jump) play(bank.map.jump)
    },
    landing() {
      if (bank) play(bank.map.land, 0, 0.86)
    },
    defeat(head: boolean, role: 'victim' | 'attackerfeedback' | 'onlooker' = 'victim', pan = 0, level = 1) {
      if (!contacts) {
        void prepareReports()
        return false
      }
      const key = (head ? 'player.deathheadshot.' : 'player.deathbody.') + role
      const flesh = !head && role !== 'attackerfeedback'
      play(key, pan, level * (flesh ? .36 : 1), contacts)
      if (flesh) play('player.deathbody.flesh', pan, level * .25, contacts)
      return true
    },
    contact(weapon: number | undefined, pan: number, level: number, soft: boolean) {
      if (!contacts) return false
      const group = weapon === undefined ? undefined : weapons[weapon]?.group
      const kind = group === 'mg' ? 'heavy' : group === 'shock' ? 'pistol' : group
      const key = kind ? 'weapon.' + kind + '.impact' : soft ? 't.impactsoft' : 't.impacthard'
      return !!play(key, pan, level * (kind ? .38 : 1), contacts)
    },
    step(tile: boolean, pan: number) {
      if (bank) play(tile ? bank.map.tile : bank.map.road, pan, 0.82)
    },
    report(id: number, pan: number, level: number, bare = false, builtIn?: string) {
      // A remote report cannot advance or interrupt the local motion timeline.
      const weapon = weapons[id]
      if (!weapon || weapon.slot === 2) return
      // The full AK and Deagle bank may still be downloading on a phone.
      // Both are also present in the smaller remote bank, including ID zero.
      const primary = builtIn && bank?.map.timelines[builtIn]?.[0]
      if (primary) {
        play(primary[1], pan, level, bank)
        return
      }
      const key = (bare ? 'bare_report' : 'report') + id
      const equipped = ready.get(weapon.slot)
      const source = equipped?.map.timelines[key] ? equipped : reports
      if (!source) void prepareReports()
      const cue = source?.map.timelines[key]?.[0]
      if (cue) play(cue[1], pan, level, source)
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
      const source = w.weaponId < 3 ? bank : ready.get(w.slot)
      if (w.cue) {
        const event = source?.map.timelines[w.cue]?.[0]
        if (event) cue(event[1], 0.8, tails, source)
        w.cue = undefined
      }
      let next = lookup?.(w)
      if (next && w.unsilenced.has(w.weaponId) && source?.map.timelines['bare_' + next]) next = 'bare_' + next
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
      const cues = source?.map.timelines[next]
      if (cues)
        for (const [at, key] of cues) {
          if (at <= time || at > w.seconds) continue
          // Let each stereo report decay naturally across loop boundaries.
          // The clips are much hotter than foley, especially during a burst.
          if (w.playing === 'shoot') cue(key, 0.43, tails, source)
          else cue(key, 1, active, source)
        }
      time = w.seconds
    },
    dispose() {
      stop()
      closed = true
      bank = reports = contacts = undefined
      ready.clear()
      lookup = undefined
    },
  }
}
