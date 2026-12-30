import type { Model, XZ, XYZ } from './model'
import { xuefu } from '../campus/perimeter'

type Crossing = readonly [number, number, number]
type Road = { points: XZ[]; w: number; drive: boolean }
type Paint = {
  x: number
  z: number
  dx: number
  dz: number
  length: number
  first: number
  last: number
  kind: 'arrow' | 'crossing' | 'line' | 'main'
}
const segment = (a: XZ, b: XZ, first: number, kind: Paint['kind'], last = first): Paint => {
  const x = b[0] - a[0],
    z = b[1] - a[1],
    length = Math.hypot(x, z)
  return { x: a[0], z: a[1], dx: x / length, dz: z / length, length, first, last, kind }
}
// A13, A15, A16 and A20. A dash is clipped at both ends of an
// intersection. The straight stretch by the sports ground has a
// continuous dividing line, and no line runs under the planted island.
export function markings(roads: Road[], crossings: readonly Crossing[], soft = false) {
  const strips: Paint[] = []
  for (const [x, z, along] of crossings) {
    const broad = z > 0 || x === 60 || x === -60
    const count = soft ? (broad ? 4 : 3) : broad ? 6 : 5
    for (let i = -count; i <= count; i++) {
      const offset = i * (soft ? 1.057 : broad ? 0.74 : 0.71)
      strips.push(
        segment(
          [x + (along ? -1.84 : offset), z + (along ? offset : -1.84)],
          [x + (along ? 1.84 : offset), z + (along ? offset : 1.84)],
          soft ? 0.661 : broad ? 0.392 : 0.35,
          'crossing',
        ),
      )
    }
  }
  // The inbound lane forks left and right before the plaza.
  function arrow(x: number, z: number, dir: number, fork = false) {
    strips.push(segment([x, z + 2 * dir], [x, z + (fork ? 0 : -0.63) * dir], 0.175, 'arrow'))
    const tip = (u: number, v: number) => {
      const length = Math.hypot(u, v),
        dx = u / length,
        dz = v / length
      const end: XZ = [x + u, z + v],
        base: XZ = [end[0] - 1.19 * dx, end[1] - 1.19 * dz]
      if (fork) strips.push(segment([x, z], base, 0.175, 'arrow'))
      strips.push(segment(base, end, 0.89, 'arrow', 0.02))
    }
    if (fork) {
      tip(-1.02, -1.46)
      tip(1.02, -1.46)
    } else tip(0, -1.82 * dir)
  }
  for (const s of [-1, 1]) {
    arrow(s * 2.79, 181, s)
    for (const z of [119, 152]) arrow(s * 2.64, z, s, z === 119 && s > 0)
    for (const x of [-60, 60]) for (const z of [-53, 10, 60]) arrow(x + s * 2.39, z, s)
  }
  // B05, eastbound lane between the library apron and the court junction.
  strips.push(segment([-21.2, -88], [-17.27, -88], 0.174, 'arrow'))
  strips.push(segment([-17.28, -88], [-16.03, -88], 0.87, 'arrow', 0.02))
  strips.push(segment([-19.1, -88], [-18.44, -88.69], 0.174, 'arrow'))
  strips.push(segment([-18.44, -88.69], [-18.44, -88.96], 0.174, 'arrow'))
  strips.push(segment([-18.44, -88.96], [-18.44, -89.78], 0.67, 'arrow', 0.02))
  // P19. Leave the raised strip clear of the eastbound arrow.
  for (const s of [-1, 1]) {
    const z = 93 + s * 2.27,
      x = s * 35
    strips.push(segment([x - s * 2, z], [x + s * 0.65, z], 0.182, 'arrow'))
    strips.push(segment([x + s * 0.65, z], [x + s * 1.86, z], 0.89, 'arrow', 0.022))
  }
  const gaps = roads
    .filter((r) => r.drive)
    .flatMap(({ points, w }) => points.map(([x, z]) => ({ x, z, size: w / 2 + 1.15 })))
  // Some junctions lie in the interiors of both lines (e.g. the south gate).
  const axes = roads
    .filter((r) => r.drive)
    .flatMap((r) => r.points.slice(1).map((q, k) => ({ ...segment(r.points[k], q, 0.16, 'line'), w: r.w })))
  for (const [i, a] of axes.entries())
    for (const b of axes.slice(i + 1)) {
      const det = a.dx * b.dz - a.dz * b.dx
      if (Math.abs(det) < 0.15) continue
      const x = b.x - a.x,
        z = b.z - a.z
      const t = (x * b.dz - z * b.dx) / det,
        s = (x * a.dz - z * a.dx) / det
      if (t < 0 || s < 0 || t > a.length || s > b.length) continue
      gaps.push({ x: a.x + t * a.dx, z: a.z + t * a.dz, size: Math.max(a.w, b.w) / 2 + 1.32 })
    }
  for (const [x, z] of crossings) gaps.push({ x, z, size: 3.09 })
  for (const [x, z] of [
    [0, 189.5],
    [192, -90],
    [183, -490],
    [27, 93],
  ])
    gaps.push({ x, z, size: 1.66 })
  for (const [i, { points, w, drive }] of roads.entries()) {
    if (!drive || w < 7) continue
    for (let j = 1; j < points.length; j++) {
      const { x, z, dx, dz, length } = segment(points[j - 1], points[j], 0.145, 'line')
      if (length < 9) continue
      if (z >= 200 && dz === 0) continue
      const main = i === 7 && j === 1
      const pt = (t: number): XZ => [x + dx * t, z + dz * t]
      const gap = (t: number, extent: number) => {
        const [a, b] = pt(t)
        if (i === 0 && b > 104 - extent && b < 189 + extent) return true
        return gaps.some((q) => Math.hypot(q.x - a, q.z - b) < q.size + extent)
      }
      if (main) {
        let start = -1
        for (let t = 0; t <= length; t += 0.5) {
          if (gap(t, 0.24) || t + 0.5 > length) {
            if (start >= 0 && t - start > 1.5) strips.push(segment(pt(start), pt(t), 0.123, 'main'))
            start = -1
          } else if (start < 0) start = t
        }
      } else {
        if (w > 18) {
          // JinQi Road. Only break the parallel lines at real junctions.
          const point = (t: number, l: number): XZ => [x + dx * t - dz * l, z + dz * t + dx * l]
          for (let t = 3.5; t < length - 1.7; t += 8.36) {
            const [, v] = point(t, 0)
            if ([-713, -490, -90, xuefu.near, xuefu.far, xuefu.service].some((q) => Math.abs(q - v) < 12))
              continue
            for (const offset of [-6.7, -3.35, 3.35, 6.7])
              strips.push(segment(point(t - 1.66, offset), point(t + 1.66, offset), 0.145, 'line'))
            strips.push(segment(point(t - 3.4, 0), point(t + 3.4, 0), 0.32, 'main'))
          }
          continue
        }
        for (let t = 4.5; t < length - 1.5; t += 7.28) {
          if (!gap(t, 1.34)) strips.push(segment(pt(t - 1.34), pt(t + 1.34), 0.15, 'line'))
        }
      }
    }
  }
  // A14. Three broken separators per direction. Diamonds mark the
  // approach to the crossing with the stop lines on the upstream side.
  const { crossing: cx, near, far, width } = xuefu
  const pitch = width / 4
  for (const z of [near, far]) {
    const s = z === near ? 1 : -1
    const bars = soft ? 6 : 9
    for (let i = -bars; i <= bars; i++) {
      const v = z + i * (soft ? 1.023 : 0.682)
      strips.push(segment([cx - 2.67, v], [cx + 2.67, v], soft ? 0.649 : 0.395, 'crossing'))
    }
    const stop = cx + s * 11
    for (const x of [stop, stop + 0.76 * s]) strips.push(segment([x, z - 6.52], [x, z + 6.52], 0.245, 'line'))
    for (const v of [z - pitch, z, z + pitch]) {
      for (let x = -254; x < 247; x += 9.4) {
        if ((z === near && Math.abs(x) < 9) || Math.abs(x - cx) < 6) continue
        strips.push(segment([x - 1.74, v], [x + 1.74, v], 0.154, 'line'))
      }
    }
    for (const a of [25, 49, 73]) {
      const x = cx + s * a
      for (const b of [-1.5, -0.5, 0.5, 1.5]) {
        const v = z + b * pitch
        for (const u of [-1, 1])
          for (const t of [-1, 1]) strips.push(segment([x + u * 1.22, v], [x, v + t * 0.51], 0.14, 'line'))
      }
    }
  }
  return strips
}

// Subdivide each strip to follow the road crown and ramps. A high contrast
// colour in the low-resolution atlas can be a footpath or a bus bay, so
// the terrain shader never tries to recover paint by thresholding it.
export function layPaint(m: Model, strips: Paint[], height: (x: number, z: number) => number) {
  for (const { x, z, dx, dz, first, last, length, kind } of strips) {
    const arrow = kind === 'arrow'
    const weight = !m.soft || kind === 'crossing' ? 1 : arrow ? (last < first ? 1.85 : 3.38) : 1.75
    const ink = kind === 'main' ? (m.soft ? '#ffc256' : '#f3d693') : m.soft ? '#fff1d5' : '#f6f1e6'
    const radius = m.soft && !arrow ? Math.min(first * weight * 0.36, 0.127, length * 0.22) : 0
    const pt = (t: number, side: number, trim = 0): XYZ => {
      const offset = side * ((first + (last - first) * t) * 0.5 * weight - trim)
      const u = x + dx * t * length - dz * offset,
        v = z + dz * t * length + dx * offset
      return [u, height(u, v) + 0.018, v]
    }
    const n = Math.ceil(length / (m.soft ? 0.68 : 0.84))
    let a = pt(0, -1, radius),
      b = pt(0, 1, radius)
    const draw = (t: number, trim = 0) => {
      const c = pt(t, 1, trim),
        d = pt(t, -1, trim)
      m.quad('paving-inlay', [a, b, c, d], ink)
      a = d
      b = c
    }
    const r = radius / length
    if (radius) {
      draw(r * 0.293, radius * 0.293)
      draw(r)
    }
    for (let k = 1; k <= n; k++) draw(r + (k / n) * (1 - 2 * r))
    if (radius) {
      draw(1 - r * 0.293, radius * 0.293)
      draw(1, radius)
    }
  }
}

export function planPaint(c: CanvasRenderingContext2D, strips: Paint[]) {
  c.save()
  c.lineCap = 'butt'
  for (const s of strips) {
    c.beginPath()
    c.moveTo(s.x, s.z)
    c.lineTo(s.x + s.length * s.dx, s.z + s.length * s.dz)
    c.lineWidth = (s.first + s.last) / 2
    c.strokeStyle = s.kind === 'main' ? '#f3d693' : '#f6f1e6'
    c.stroke()
  }
  c.restore()
}
