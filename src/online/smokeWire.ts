import type { Projectile } from './protocol'
import { cells, volume, type Volume } from '../real3d/smoke/volume'
import { blastLife, maxBlasts, maxTraces, traceLife, type Disruption } from '../real3d/smoke/events'

export type SmokeCache = Map<number, Volume>

// After the normal snapshot, full fields contain runs of nonempty cells.
// Keep references only while the corresponding cloud is still present.
// Each socket starts with an empty cache, including a reconnect.
export function readVolumes(
  view: DataView,
  start: number,
  list: Projectile[],
  cache: SmokeCache | undefined,
  smokeId: number,
  extended: boolean,
) {
  const clouds = list.filter(p => p.weapon === smokeId && p.active)
  const end = view.byteLength - 8
  const total = extended ? view.getUint8(end + 2) : 0
  const rays = extended ? view.getUint8(end + 3) : 0
  const blasts = extended ? view.getUint8(end + 4) : 0
  if (
    extended &&
    (!clouds.length ||
      total > clouds.length ||
      rays > maxTraces ||
      blasts > maxBlasts ||
      view.getUint8(end + 5) !== 1 ||
      view.getUint16(end + 6) !== 0x5356)
  )
    return false
  let at = start
  for (let i = 0; i < total; i++) {
    if (at + 12 > end) return false
    const id = view.getUint16(at, true),
      size = view.getUint16(at + 2, true)
    at += 4
    const stop = at + size,
      p = clouds.find(c => c.id === id)
    if (!p || p.volume || size < 12 || size > 8192 || stop > end) return false
    const origin = {
      x: view.getInt16(at, true) / 2,
      z: view.getInt16(at + 2, true) / 2,
      y: view.getInt16(at + 4, true) / 100,
    }
    const cost = view.getUint16(at + 6, true)
    if (cost >= 2048) return false
    at += 8
    const data = new Uint8Array(cells).fill(255)
    let next = 0
    while (at < stop) {
      if (at + 3 > stop) return false
      const cell = view.getUint16(at, true),
        count = view.getUint8(at + 2)
      at += 3
      if (!count || cell < next || cell + count > cells || at + count > stop) return false
      data.set(new Uint8Array(view.buffer, view.byteOffset + at, count), cell)
      next = cell + count
      at += count
    }
    if (data[4624] !== 0) return false // seed at [16,16,4]
    p.volume = volume(origin, data, cost)
  }
  if (extended && at + (rays + blasts) * 14 !== end) return false
  const position = (offset: number) => ({
    x: view.getUint16(offset, true) / 100 - 256,
    z: view.getUint16(offset + 2, true) / 64 - 768,
    y: view.getInt16(offset + 4, true) / 100,
  })
  const cuts: Disruption = { traces: [], blasts: [] }
  for (let i = 0; i < rays; i++, at += 14) {
    const who = view.getUint8(at + 13),
      age = view.getUint8(at + 12) / 64
    if (!(who & 127) || (who & 127) > 24 || age >= traceLife) return false
    cuts.traces.push({
      start: position(at),
      end: position(at + 6),
      age,
      shooter: who & 127,
      scale: who & 128 ? 0.5 : 1,
    })
  }
  for (let i = 0; i < blasts; i++, at += 14) {
    const age = view.getUint16(at + 12, true) / 64
    if (age >= blastLife) return false
    const targets = []
    for (let j = 0; j < clouds.length; j++) {
      if (view.getUint8(at + 6 + (j >> 3)) & (1 << (j & 7))) targets.push(clouds[j]!.id)
    }
    cuts.blasts.push({ center: position(at), age, targets })
  }
  for (const p of clouds) {
    p.volume ??= cache?.get(p.id)
    if (extended && !p.volume) return false
    if (rays || blasts) p.cuts = cuts
  }
  if (cache) {
    cache.clear()
    for (const p of clouds) if (p.volume) cache.set(p.id, p.volume)
  }
  return true
}
