// Build a local sound bank from the supplied animation documents, event
// definitions and decoded recordings. Preserve the event frame and variants.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

export function packAudio(source, folder, items) {
  const root = new URL('Kit/Sound/', source)
  if (!existsSync(root)) return
  const names = new Map()
  for (const file of ['weapons', 'player', 'footsteps']) {
    const text = readFileSync(new URL('game_sounds_' + file + '.vsndevts', root), 'utf8')
    for (const [, name, block] of text.matchAll(/^\t([^{}=\n]+?)\s+=\s*\n\t\{(.*?)\n\t\}/gms))
      names.set(name.toLowerCase(), block)
  }
  const rate = 44100,
    pcm = [],
    samples = [],
    events = {},
    ids = new Map(),
    timelines = {}
  let length = 0
  function recording(ref) {
    if (ids.has(ref)) return ids.get(ref)
    assert(/^sounds\/[\w/.-]+\.vsnd$/.test(ref) && !ref.includes('..'))
    const input = ['wav', 'mp3'].map(ext => new URL(ref.replace(/vsnd$/, ext), root)).find(v => existsSync(v))
    assert(input, 'Missing ' + ref)
    // Some of the supplied MP3 cues are stereo too. Preserve the channel
    // layout for the panner instead of folding those to mono.
    const channels = input.pathname.endsWith('.wav')
      ? readFileSync(input).readUInt16LE(22)
      : Number(
          execFileSync(
            'ffprobe',
            [
              '-v',
              'error',
              '-select_streams',
              'a:0',
              '-show_entries',
              'stream=channels',
              '-of',
              'csv=p=0',
              fileURLToPath(input),
            ],
            { encoding: 'utf8' },
          ),
        )
    assert(channels === 1 || channels === 2, 'Unexpected channels ' + ref)
    const r = spawnSync(
      'ffmpeg',
      [
        '-nostdin',
        '-loglevel',
        'error',
        '-i',
        fileURLToPath(input),
        '-vn',
        '-ac',
        String(channels),
        '-ar',
        String(rate),
        '-f',
        's16le',
        'pipe:1',
      ],
      { maxBuffer: 16 << 20 },
    )
    if (r.error) throw r.error
    assert(
      r.status === 0 && r.stdout.length > 0 && r.stdout.length % (channels * 2) === 0,
      'Bad sound ' + ref,
    )
    const size = r.stdout.length / 2
    const id = samples.push([length, size / channels, channels]) - 1
    length += size
    pcm.push(r.stdout)
    ids.set(ref, id)
    return id
  }
  function event(key) {
    key = key.toLowerCase()
    if (events[key]) return key
    const block = names.get(key)
    assert(block, 'Missing event ' + key)
    const variants = Array.from(block.matchAll(/"([^"]+\.vsnd)"/g), m => recording(m[1]))
    assert(variants.length > 0, key)
    const number = (k, defaultValue) =>
      Number(block.match(new RegExp('\\b' + k + ' = ([-+.\\d]+)'))?.[1] ?? defaultValue)
    events[key] = {
      variants,
      volume: number('volume', 1),
      pitch: number('pitch', 1),
      low: number('pitch_random_min', 0),
      high: number('pitch_random_max', 0),
    }
    return key
  }
  let count = 0
  for (const item of items)
    for (const name of item.files) {
      const text = readFileSync(
        new URL('Source/animation/anims/viewmodel/' + item.clips + '/' + name + '.vnmclip', source),
        'utf8',
      )
      // The matching animation sources are authored at 30 samples per second.
      const cues = Array.from(
        text.matchAll(/_class = "CNmClipDocEvent_Sound"\s+m_flStartTime = (\S+)[^}]*?m_name = "(.*?)"/gs),
        m => [Number(m[1]) / 30, event(m[2])],
      )
      if (name.startsWith('shoot')) {
        // The pistol also tags the casing as muzzleflash. Only the first-
        // person flash should play the shot specified by the weapon.
        const flash = text.match(
          /_class = "CNmClipDocEvent_Particle"\s+m_flStartTime = (\S+)[^}]*?m_particleSystem = resource:"[^"]+_fps\.vpcf"[^}]*?m_tags = "muzzleflash"/s,
        )
        assert(flash && item.single, 'Missing firing event ' + name)
        cues.push([Number(flash[1]) / 30, event(item.single)])
      }
      cues.sort((a, b) => a[0] - b[0])
      count += cues.length
      timelines[name] = cues
    }
  const tile = event('ct_tile.stepleft'),
    road = event('ct_concrete.stepleft'),
    land = event('land_concrete.stepleft')
  const empty = { rifle: event('Default.ClipEmpty_Rifle'), pistol: event('Default.ClipEmpty_Pistol') }
  const low = event('Default.NearlyEmpty')
  const jump = existsSync(new URL('sounds/player/footsteps/jump_launch_01.wav', root))
    ? event('Default.WalkJump')
    : undefined
  const wall = event('Weapon_Knife.HitWall')
  const header = Buffer.from(
    JSON.stringify({ rate, samples, events, timelines, tile, road, land, jump, empty, low, wall }),
  )
  const prefix = Buffer.alloc(8)
  prefix.write('CSND')
  prefix.writeUInt32LE(header.length, 4)
  const packed = Buffer.concat([prefix, header, Buffer.alloc(header.length % 2), ...pcm])
  const dest = new URL('kit-sounds.bin', folder)
  const temp = new URL('kit-sounds.bin.tmp', folder)
  writeFileSync(temp, packed)
  renameSync(temp, dest)
  console.log('Kit audio', count, 'cues', samples.length, 'recordings', packed.length, 'bytes')
}
