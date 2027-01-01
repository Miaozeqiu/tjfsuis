// CPU mirror of GTL-Render-VolumetricSmoke's event curves (SLSmokeManager.cpp).
// Copyright (c) 2026 RudAns (MIT). See LICENSE.txt.
import { density, fade, radius, type Point, type Volume } from './volume'

export type Trace = { start: Point; end: Point; age: number; shooter: number; scale: number }
export type Blast = { center: Point; age: number; targets: number[] }
export type Disruption = { traces: Trace[]; blasts: Blast[] }
export const traceLife = 1.6,
  blastLife = 5.5,
  maxTraces = 16,
  maxBlasts = 5
const hammer = 0.0254
function smooth(a: number, b: number, x: number) {
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return f * f * (3 - 2 * f)
}
export function passage({ start, end, scale, age }: Trace, x: number, y: number, z: number, delay = 0) {
  const u = end.x - start.x,
    v = end.y - start.y,
    w = end.z - start.z
  const dx = x - start.x,
    dy = y - start.y,
    dz = z - start.z
  const h = Math.min(1, Math.max(0, (dx * u + dy * v + dz * w) / Math.max(0.0001, u * u + v * v + w * w)))
  const r = Math.sqrt((dx - h * u) ** 2 + (dy - h * v) ** 2 + (dz - h * w) ** 2) * (0.05 / hammer) * scale
  if (r >= 1) return 0
  const edge = Math.max(0, 1 - Math.sqrt((x - end.x) ** 2 + (y - end.y) ** 2 + (z - end.z) ** 2) * (0.01 / hammer))
  return smooth(0, 0.5, 1 - (age + delay) / traceLife - r - edge)
}
export function pulse(age: number) {
  return (1 - smooth(0, 2, age)) ** 128 * (250 * hammer)
}
export function refill(age: number) {
  return smooth(0.5, 5, age) ** 1.8
}
function transmission(center: Point, x: number, y: number, z: number, shift: number, fill: number) {
  const d = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2 + (z - center.z) ** 2)
  if (d > 250 * hammer) return 1
  const k = Math.min(1, smooth(200 * hammer, 240 * hammer, d + shift) + fill)
  return 0.02 + 0.98 * k
}
function blastFactor(cuts: Disruption, id: number, x: number, y: number, z: number, delay: number) {
  let f = 1
  for (const b of cuts.blasts) {
    if (!b.targets.includes(id)) continue
    const age = b.age + delay
    f = Math.min(f, transmission(b.center, x, y, z, pulse(age), refill(age)))
  }
  return f
}
function carve(traces: Trace[], at: number, x: number, y: number, z: number, delay: number) {
  let c = 0
  for (const b of traces) {
    c = Math.max(c, passage(b, x, y, z, delay))
    if (c === 1) return 0
  }
  return Math.max(0, at + (-0.05 - at) * c)
}
export function disruption(
  cuts: Disruption | undefined,
  id: number,
  at: number,
  x: number,
  y: number,
  z: number,
  delay = 0,
) {
  if (!cuts || !at) return at
  return carve(cuts.traces, at * blastFactor(cuts, id, x, y, z, delay), x, y, z, delay)
}
export function reaches(v: Volume, a: Point, b: Point, pad = 0) {
  let lo = 0,
    hi = 1
  for (const k of axes) {
    const d = b[k] - a[k],
      x = v.min[k] - pad - a[k],
      y = v.max[k] + pad - a[k]
    if (Math.abs(d) < 1e-9) {
      if (x > 0 || y < 0) return
      continue
    }
    lo = Math.max(lo, Math.min(x / d, y / d))
    hi = Math.min(hi, Math.max(x / d, y / d))
    if (lo > hi) return
  }
  return [lo, hi] as const
}
const axes = ['x', 'y', 'z'] as const
export type Screen = { volume?: Volume; id: number; age: number; remaining: number; cuts?: Disruption }

// Saturated age bytes in the v1 projectile can only be trusted through
// tick 254. Remaining life is a full 16-bit counter.
export function screenAge(p: Screen) {
  return p.age >= 255 / 64 ? Math.max(p.age, 18 - p.remaining) : p.age
}

// Lower bound on the distance from the whole sight line to a finite
// shot, using the infinite extension of that shot. Keep both end caps.
// The age term only shrinks a tunnel. The real test still uses the
// clamped projection and tapers near the impact point in passage().
function screenTraces(
  all: readonly Trace[],
  a: Point,
  dx: number,
  dy: number,
  dz: number,
  lo: number,
  hi: number,
) {
  const keep: Trace[] = []
  for (const shot of all) {
    const { start, end, age, scale } = shot
    const u = end.x - start.x,
      v = end.y - start.y,
      w = end.z - start.z
    const n = u * u + v * v + w * w
    if (n < 0.0001) {
      keep.push(shot)
      continue
    }
    const x = a.x - start.x,
      y = a.y - start.y,
      z = a.z - start.z
    const p = (x * u + y * v + z * w) / n,
      q = (dx * u + dy * v + dz * w) / n
    const ox = x - u * p,
      oy = y - v * p,
      oz = z - w * p
    const sx = dx - u * q,
      sy = dy - v * q,
      sz = dz - w * q
    const speed = sx * sx + sy * sy + sz * sz
    const t = speed ? Math.max(lo, Math.min(hi, -(ox * sx + oy * sy + oz * sz) / speed)) : lo
    const d = (ox + t * sx) ** 2 + (oy + t * sy) ** 2 + (oz + t * sz) ** 2
    if (d * ((0.05 / hammer) * scale) ** 2 <= (1 - age / traceLife) ** 2 + 1e-8) keep.push(shot)
  }
  return keep
}

export function obscures(screens: readonly Screen[], a: Point, b: Point) {
  if (!screens.length) return false
  let lo = 1,
    hi = 0
  // One snapshot or practice tick supplies one shared list of bullet paths.
  // Clip the participating fields and evaluate each expansion curve once
  // per sight line, not at every 20 cm step through all projectiles.
  type Field = { id: number; mask: number; volume: Volume; reach: number; scale: number; from: number; to: number }
  const hits: Field[] = []
  let cuts: Disruption | undefined
  for (const p of screens) {
    if (!p.volume || p.remaining <= 0) continue
    const span = reaches(p.volume, a, b)
    if (!span) continue
    const age = screenAge(p)
    const reach = radius(p.volume, age),
      scale = fade(age)
    if (reach <= 0 || scale <= 0) continue
    hits.push({ id: p.id, mask: 0, volume: p.volume, reach, scale, from: span[0], to: span[1] })
    cuts ??= p.cuts
    lo = Math.min(lo, span[0])
    hi = Math.max(hi, span[1])
  }
  if (lo > hi) return false
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z
  const span = Math.sqrt(dx * dx + dy * dy + dz * dz)
  // An exact multiple of 20 cm must use the same midpoints when we
  // swap the two endpoints. Match the tolerance in smoke_events.go.
  const steps = Math.max(1, Math.ceil(((hi - lo) * span) / 0.2 - 1e-9)),
    dt = (hi - lo) / steps
  // A blast only disturbs clouds present at detonation. Evaluate its
  // clock once per ray and its distance once per sample across layers.
  const blasts = cuts?.blasts
  type Wave = { center: Point; shift: number; fill: number; factor: number }
  const waves: Wave[] | undefined = blasts?.length ? [] : undefined
  if (waves && blasts) {
    for (const { center, targets, age } of blasts) {
      const flag = 1 << waves.length
      let linked = false
      for (const hit of hits)
        if (targets.includes(hit.id)) {
          hit.mask |= flag
          linked = true
        }
      if (linked) waves.push({ center, shift: pulse(age), fill: refill(age), factor: 1 })
    }
  }
  let traces = cuts?.traces
  if (traces && traces.length > 1) traces = screenTraces(traces, a, dx, dy, dz, lo, hi)
  let length = 0
  for (let j = 0; j < steps; j++) {
    const t = lo + (j + 0.5) * dt,
      x = a.x + dx * t,
      y = a.y + dy * t,
      z = a.z + dz * t
    if (waves) {
      for (const b of waves) b.factor = transmission(b.center, x, y, z, b.shift, b.fill)
    }
    let opacity = 0
    for (const hit of hits) {
      if (t < hit.from || t > hit.to) continue
      const d = density(hit.volume, x, y, z, hit.reach, hit.scale)
      if (d <= 0) continue
      let f = 1
      if (hit.mask && waves) {
        for (let i = 0; i < waves.length; i++) if (hit.mask & (1 << i)) f = Math.min(f, waves[i]!.factor)
      }
      opacity += d * f
    }
    if (opacity <= 0) continue
    // The shader and the server apply HE to selected fields, then mix the
    // total density towards -0.05 once. Repeating the mix for each field
    // leaks nameplates through the rim of a partially closed tunnel.
    if (traces?.length) opacity = carve(traces, opacity, x, y, z, 0)
    length += Math.min(1, opacity) * dt * span
    if (length >= 1.5 || (opacity > 0.8 && ((j === 0 && lo === 0) || (j === steps - 1 && hi === 1)))) return true
  }
  return false
}
