import type { Footprint } from '../../binhai3d/model'
import type { Projectile } from '../../online/protocol'
import { maxBlasts, maxTraces, traceLife, blastLife, reaches, type Disruption } from './events'
import type { Point } from './volume'

// Offline counterpart of arena/terrain.lineLimit. The interval is in
// fractions of the same finite segment that the visible tunnel follows.
function clipRay(a: Point, b: Point, walls: readonly Footprint[]) {
  let limit = 1
  const u = b.x - a.x,
    v = b.y - a.y,
    w = b.z - a.z
  const left = Math.min(a.x, b.x),
    right = Math.max(a.x, b.x)
  const back = Math.min(a.z, b.z),
    front = Math.max(a.z, b.z)
  for (const box of walls) {
    const pad = (box.w + box.d) * 0.5
    if (
      box.x < left - pad ||
      box.x > right + pad ||
      box.z < back - pad ||
      box.z > front + pad ||
      Math.min(a.y, b.y) > box.h
    )
      continue
    let lo = 0,
      hi = limit
    const c = Math.cos(box.yaw ?? 0),
      s = Math.sin(box.yaw ?? 0)
    const x = a.x - box.x,
      z = a.z - box.z
    function slab(start: number, change: number, r: number) {
      if (Math.abs(change) < 1e-9) return Math.abs(start) <= r
      const i = (-r - start) / change,
        j = (r - start) / change
      lo = Math.max(lo, Math.min(i, j))
      hi = Math.min(hi, Math.max(i, j))
      return lo <= hi
    }
    if (!slab(x * c - z * s, u * c - w * s, box.w * 0.5) || !slab(x * s + z * c, u * s + w * c, box.d * 0.5))
      continue
    if (v < 0) lo = Math.max(lo, (box.h - a.y) / v)
    if (lo <= hi && a.y + v * lo <= box.h + 1e-6) limit = lo
  }
  return limit
}

export function practiceEvents(objects: readonly Projectile[], walls: readonly Footprint[]) {
  const cuts: Disruption = { traces: [], blasts: [] }
  const { traces, blasts } = cuts
  return {
    cuts,
    clear() {
      traces.length = blasts.length = 0
    },
    advance(dt: number) {
      for (const b of traces) b.age += dt
      for (const b of blasts) b.age += dt
      while (traces.length && traces[0]!.age >= traceLife) traces.shift()
      while (blasts.length && blasts[0]!.age >= blastLife) blasts.shift()
    },
    blast(p: Point, age = 0) {
      const targets = []
      for (const o of objects) {
        if (!o.volume || !o.remaining) continue
        const { min, max } = o.volume
        const d = Math.hypot(
          Math.max(min.x - p.x, 0, p.x - max.x),
          Math.max(min.y - p.y, 0, p.y - max.y),
          Math.max(min.z - p.z, 0, p.z - max.z),
        )
        if (d <= 6.35 && clipRay(p, { x: o.x, y: o.y + 0.8, z: o.z }, walls) === 1) targets.push(o.id)
      }
      if (!targets.length) return
      if (blasts.length === maxBlasts) blasts.shift()
      blasts.push({ center: { x: p.x, y: p.y, z: p.z }, targets, age })
    },
    pierce(a: Point, b: Point, pellets: boolean) {
      let first = 1
      for (const o of objects) {
        if (!o.volume || !o.remaining) continue
        const span = reaches(o.volume, a, b)
        if (span) first = Math.min(first, span[0])
      }
      if (first >= 1) return
      const t = clipRay(a, b, walls)
      if (t <= first) return
      const end = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
      if (traces.length === maxTraces) traces.shift()
      traces.push({ start: { x: a.x, y: a.y, z: a.z }, end, shooter: 0, age: 0, scale: pellets ? 0.5 : 1 })
    },
  }
}
