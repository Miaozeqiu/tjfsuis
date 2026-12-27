import { type Model, type XZ, type XYZ } from '../binhai3d/model'
import { crossings, speedHumps } from '../campus/cityRoads'
import { X, Z, coords } from './projection'

const bumps = speedHumps.map(([i, j, v]) => [X(i), Z(j), v])
function rise(u: number) {
  return 0.078 * Math.max(0, 1 - (u / 0.254) ** 2)
}
export function rubberHeight(x: number, z: number) {
  for (const [a, b, v] of bumps) {
    if (Math.abs(v ? x - a : z - b) < 2.95 && Math.abs(v ? z - b : x - a) < 0.254)
      return rise(v ? z - b : x - a)
  }
  return 0
}

// M50. Raised rubber modules follow the transverse road profile. Wheel
// and foot contact use the same function, including at the tapered ends.
export function details(
  m: Model,
  streets: { name: string; points: XZ[] }[],
  base: (x: number, z: number) => number,
) {
  for (const [x, z, v] of bumps) {
    const point = (u: number, o: number): XYZ => {
      const a = x + (v ? o : u),
        b = z + (v ? u : o)
      return [a, base(a, b) + 0.008 + rise(u), b]
    }
    for (let j = 0; j < 14; j++) {
      const a = 5.9 * (j / 14 - 0.5),
        b = a + 5.9 / 14
      for (let k = -4; k < 4; k++) {
        const s = k * 0.0635,
          t = (k + 1) * 0.0635
        m.quad(
          'solid',
          [point(s, a), point(t, a), point(t, b), point(s, b)],
          j % 2 === 0 && k < 3 && k >= -3 ? '#edb33d' : '#393637',
        )
      }
      const [cx, y, cz] = point(0, (a + b) / 2)
      m.pole(cx, y + 0.004, cz, 0.032, 0.014, '#8d8580')
    }
  }
  for (const [i, j, v] of crossings) {
    const point = (u: number, o: number): XYZ => {
      const a = X(i) + (v ? o : u),
        b = Z(j) + (v ? u : o)
      return [a, base(a, b) + 0.021, b]
    }
    for (let k = -4; k <= 4; k++) {
      const a = k * 0.66 - 0.17,
        b = k * 0.66 + 0.17
      for (let n = -3; n < 3; n++) {
        const s = n * 0.38,
          t = (n + 1) * 0.38
        m.quad('solid', [point(s, a), point(t, a), point(t, b), point(s, b)], k % 2 ? '#f5efdf' : '#ebe7d8')
      }
    }
  }
  const junctions = streets.flatMap((s) => s.points.map((q) => coords(...q)))
  const gaps = [
    ...junctions,
    ...crossings.map(([i, j]) => coords(i, j)),
    ...speedHumps.map(([i, j]) => coords(i, j)),
  ]
  for (const { points, name } of streets) {
    if (!/长城路|长江道|爱丽舍路|汉江路|伏尔加路|奥林匹亚路|体育馆东侧/.test(name)) continue
    for (let k = 1; k < points.length; k++) {
      const [x, z] = coords(...points[k - 1]),
        [u, v] = coords(...points[k])
      const l = Math.hypot(u - x, v - z)
      if (l < 14) continue
      const dx = (u - x) / l,
        dz = (v - z) / l
      for (let d = 6; d < l - 4; d += 6.55) {
        const a = x + d * dx,
          b = z + d * dz
        if (gaps.some(([i, j]) => Math.hypot(i - a, j - b) < 5.16)) continue
        m.box(a, base(a, b) + 0.013, b, 2.58, 0.016, 0.126, '#e6c784', -Math.atan2(dz, dx))
      }
    }
  }
  // Cast iron curb drains in straight gutters (one photo example in G05).
  for (const [i, j, v] of [
    [80, 89, 0],
    [56, 23, 1],
    [45, 81, 1],
    [81, 66, 0],
    [75, 81, 1],
    [33, 26, 0],
    [45, 35, 1],
    [101, 74, 1],
    [22, 66, 1],
  ]) {
    for (const s of [-1, 1]) {
      const x = X(i) + (v ? 2.664 * s : 0),
        z = Z(j) + (v ? 0 : 2.664 * s)
      const a = base(x, z)
      m.box(x, a + 0.019, z, v ? 0.456 : 0.92, 0.033, v ? 0.92 : 0.456, '#414043')
      for (let k = -5; k <= 5; k++) {
        m.box(
          x + (v ? 0 : k * 0.077),
          a + 0.041,
          z + (v ? k * 0.077 : 0),
          v ? 0.409 : 0.034,
          0.014,
          v ? 0.034 : 0.409,
          '#888486',
        )
      }
    }
  }
}
