import { Model, pi } from './model'
import { clayRoof } from './kiln'
import { doors } from './doors'
import { amber, enamel, ivory } from './enamel'
import { facade } from './facade'
import { awning } from './arcadeDecor'

// B02 and A14–16. A long L-shaped street frontage screens the
// teacher apartments from the public avenue. This is context scenery.
const cream = '#f4ead4',
  sill = '#c9c4b6',
  red = '#a4503e',
  tile = '#be644d',
  charcoal = '#575460'
function range(m: Model, x: number, z: number, length: number, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const along = angle === 0
  const pos = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c]
  function box(u: number, y: number, v: number, w: number, h: number, d: number, tint: string) {
    const [a, b] = pos(u, v)
    m.box(a, y, b, w, h, d, tint, angle)
  }
  const h = 13.92
  m.footprint(x, z, along ? length : 14, along ? 14 : length, h + 2.2, '#9a8b83')
  if (m.soft) return avenueRange(m, x, z, length, angle, h)
  box(0, h / 2, 0, length, h, 14, cream)
  box(0, 1.81, 0, length + 0.11, 3.62, 14.48, '#978b7f')
  box(0, h + 0.21, 0, length + 0.42, 0.43, 14.56, cream)
  box(0, h + 0.47, 0, length, 0.23, 13.87, charcoal)
  const half = length / 2
  const n = Math.round(length / 7.9),
    pitch = length / n
  for (const sign of [-1, 1]) {
    const yaw = angle + (sign > 0 ? 0 : pi)
    box(0, h + 1.06, sign * 6.8, length, 1.72, 0.46, tile)
    box(0, h + 1.99, sign * 6.76, length + 0.2, 0.18, 0.78, cream)
    box(0, 4.24, sign * 7, length + 0.2, 0.38, 0.71, sill)
    for (let k = 0; k <= n; k++) {
      const u = -half + pitch * k
      box(u, h / 2, sign * 7.21, 0.93, h, 0.51, cream)
      box(u, h + 1.12, sign * 6.46, 0.23, 1.53, 0.33, '#b3aca0')
      if (k === n) continue
      const mid = u + pitch / 2
      for (let j = 0; j < 4; j++) {
        const base = j * 3.19 + 1.45
        box(mid, base - 0.54, sign * 7.06, pitch - 0.97, 0.93, 0.24, j ? red : charcoal)
        m.opening(...pos(mid, sign * 7.24), base, pitch - 1.63, j ? 1.85 : 2.28, yaw, 0, 6)
        box(mid, base - 0.09, sign * 7.17, pitch - 1.29, 0.15, 0.29, cream)
        if (j === 1 || (j === 2 && k % 3)) {
          const px = mid - pitch * 0.29
          box(px, base - 0.62, sign * 7.42, 0.97, 0.61, 0.53, sill)
          const [a, b] = pos(px, sign * 7.71)
          m.disk(a, base - 0.62, b, 0.22, '#7b7877', yaw)
        }
      }
      if (sign > 0) {
        box(mid, h + 0.77, 3.27, 1.07, 0.43, 0.88, '#bdb8a9')
        box(mid, h + 1.02, 3.27, 1.11, 0.12, 0.94, '#ddd5bf')
      }
    }
  }
  const side = along ? -1 : 1
  const end = half * side
  for (let j = 0; j < 4; j++)
    for (const v of [-3.7, 0, 3.7])
      m.opening(...pos(end + side * 0.11, v), 1.17 + j * 3.26, 2.1, 1.82, angle + (side * pi) / 2)
}

// Group the long frontage in pairs. Keep the parapets flat, with pale
// projecting stair bays and short tiled caps marking the cross walls.
function avenueRange(m: Model, x: number, z: number, length: number, angle: number, h: number) {
  const { pos, trim, pt } = facade(m, x, z, angle)
  const count = Math.round(length / 7.9),
    pitch = length / count
  const clay = '#b96955',
    almond = '#e4c5a9',
    dark = '#365964'
  trim(0, h / 2, 0, length, h, 14, almond)
  trim(0, 1.96, 0, length + 0.16, 3.92, 14.28, clay)
  trim(0, 4.01, 0, length + 0.23, 0.48, 14.89, ivory)
  trim(0, h - 0.11, 0, length + 0.21, 0.68, 14.93, ivory)
  trim(0, h + 0.29, 0, length, 0.41, 14.1, '#866b61')
  for (const s of [-1, 1]) {
    const yaw = s === 1 ? angle : angle + pi
    trim(0, h + 0.84, 6.75 * s, length, 1.28, 0.66, clay)
    trim(0, h + 1.44, 6.75 * s, length + 0.07, 0.35, 0.95, ivory)
    for (let i = 0; i < count; i++) {
      const u = pitch * (i + 0.5 - count / 2)
      const tower = i % 4 === 1
      const face = tower ? 7.76 : 7.19
      if (tower) {
        trim(u, h * 0.5 + 0.45, s * 7.02, pitch - 0.29, h + 1.3, 1.46, ivory)
        trim(u, h + 1.35, 6.68 * s, pitch + 0.19, 0.4, 2.74, ivory)
        trim(u, h + 1.67, 6.67 * s, pitch + 0.46, 0.47, 2.93, dark, 0, s * 0.157)
        m.opening(...pos(u, face * s), 4.89, 3.82, 8.1, yaw, 0, 3)
        for (const level of [7.59, 10.29]) trim(u, level, face * s, 3.91, 0.21, 0.35, dark)
      }
      for (let j = 0; j < (tower ? 1 : 4); j++) {
        const base = 1.19 + j * 3.16
        if (tower) {
          m.opening(...pos(u, s * face), base, 3.82, 2.36, yaw, 0, 3)
          awning(m, ...pt(u, 3.88, face * s), yaw, 4.59, dark)
        } else {
          const width = pitch * 0.226
          for (const k of [-1, 1])
            m.opening(
              ...pos(u + k * pitch * 0.21, s * face),
              base,
              width,
              j ? 2.04 : 2.31,
              yaw,
              j ? 0 : width * 0.49,
              2,
            )
        }
      }
      if (i % 2 === 0) trim(u - pitch * 0.5, h / 2, s * 7.1, 0.72, h, 0.85, ivory)
    }
  }
  const end = angle === 0 ? -1 : 1
  const yaw = angle + (end * pi) / 2
  trim((end * length) / 2, h + 0.77, 0, 0.62, 1.62, 13.62, clay)
  trim((end * length) / 2, h + 1.44, 0, 0.84, 0.36, 14.58, ivory)
  for (const t of [-1, 1]) {
    trim((end * length) / 2, h / 2, t * 6.28, 0.77, h, 1.12, ivory)
    m.opening(...pos(end * (length / 2 + 0.11), t * 2.8), 4.88, 2.88, 8.06, yaw, 0, 2)
    for (const level of [7.59, 10.29]) trim(end * (length / 2 + 0.18), level, t * 2.8, 0.35, 0.21, 2.97, dark)
    m.opening(...pos(end * (length / 2 + 0.15), t * 2.8), 1.15, 2.56, 2.34, yaw, 1.26, 2)
  }
}

export function eastEdge(m: Model) {
  range(m, 193.25, 182, 66.5, 0)
  range(m, 234, 111.75, 125.5, pi / 2)
  // The hipped corner stands above both parapets.
  m.footprint(234, 182, 15, 15, 17, '#c57b52')
  m.box(234, 8.59, 182, 15, 17.18, 15, '#ddcdaf')
  m.box(234, 16.98, 182, 15.73, 0.43, 15.73, cream)
  m.roof(234, 182, 16, 16, 17.21, 3.67, 0.43, '#ffcc99')
  if (m.soft) {
    m.round(234, 13.35, 182, 15.89, 0.73, 15.91, ivory)
    m.round(234, 16.51, 182, 15.88, 0.47, 15.89, enamel)
    // A sun medallion on the two street-facing sides of the corner.
    for (const a of [0, pi / 2]) {
      const { pt, trim } = facade(m, 234, 182, a)
      m.disk(...pt(0, 15.02, 7.59), 1.43, enamel, a)
      m.disk(...pt(0, 15.02, 7.73), 0.614, amber, a)
      for (let i = 0; i < 8; i++) {
        const t = (i * pi) / 4
        trim(1.017 * Math.cos(t), 15.02 + 1.017 * Math.sin(t), 7.72, 0.434, 0.148, 0.18, amber, t)
      }
      for (const s of [-1, 1]) trim(s * 4.23, 15.02, 7.57, 3.42, 0.34, 0.39, ivory)
    }
    m.pole(234, 21.88, 182, 0.19, 1.39, enamel)
    m.oval(234, 22.47, 182, 0.59, 0.59, 0.59, amber, false, 0)
  }
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      m.box(234 + s * 6.9, 8.35, 182 + j * 6.96, 1.28, 16.7, 1.28, '#bd674d')
      for (let i = 1; i <= 4; i++) m.box(234 + s * 6.9, 3.26 * i, 182 + j * 6.96, 1.41, 0.31, 1.39, cream)
    }
    for (let i = 0; i < 4; i++)
      for (const j of [-1, 0, 1]) {
        m.opening(234 + s * 7.57, 182 + 3.12 * j, i * 3.29 + 1, 2.26, 1.84, (s * pi) / 2)
        m.opening(234 + 3.12 * j, 182 + s * 7.57, i * 3.29 + 1, 2.26, 1.84, s === 1 ? 0 : pi)
      }
  }
  // A16 and B02. A long pale range beyond the courts, including an
  // exterior stair at its southern end. Do not infer a function from it.
  const x = 181,
    z = -143,
    h = 10.88,
    d = 56,
    w = 18
  m.footprint(x, z, w, d, h + 1.36, '#c66757')
  m.box(x, h / 2, z, w, h, d, '#e6cf99')
  m.box(x, 0.56, z, w + 0.18, 1.12, d + 0.18, '#8294a2')
  m.box(x, h, z, w + 0.52, 0.33, d + 0.46, cream)
  if (m.soft) clayRoof(m, x, z, w, d, h + 0.19, 2.03, 0, 0.18, 'slate')
  else m.roof(x, z, w + 0.88, d + 0.85, h + 0.19, 1.44, 0.1, '#ffddca')
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      for (let k = -6; k <= 6; k++) {
        if (m.soft) {
          if (j === 0 && k % 4 === 0) m.box(x + s * 9, h / 2, z + 4.14 * k, 1.14, h, 3.74, '#bf674a')
          const edge = x + s * (k % 4 === 0 ? 9.62 : 9.07)
          m.opening(edge, z + 4.14 * k, 1.12 + 3.44 * j, 1.82, 2.02, (s * pi) / 2, 0, 2)
        } else m.opening(x + s * 9.04, z + 4.14 * k, 1.61 + 3.44 * j, 1.4, 1.47, (s * pi) / 2, 0, 2)
      }
      for (const t of [-1, 1]) {
        if (m.soft && s > 0 && j > 0 && t === (j === 1 ? -1 : 1)) {
          doors(m, x + 3.03 * t, z + 28.04, 0, 2.18, 3.48 * j, 2.55)
        } else
          m.opening(
            x + 4.5 * t,
            z + s * 28.04,
            1.47 + 3.44 * j,
            m.soft ? 2.1 : 1.3,
            1.49,
            s > 0 ? 0 : pi,
            0,
            2,
          )
      }
    }
    if (m.soft) {
      for (const k of [1, 2]) m.box(x + s * 8.93, k * 3.44, z, 0.6, 0.39, d + 0.12, ivory)
      for (const t of [-1, 1]) m.box(x + s * 8.61, h / 2, z + t * 27.51, 1.38, h, 1.42, ivory)
    }
    m.pole(x + s * 8.92, h / 2, z + 28.13, 0.099, h, '#867561')
  }
  for (let j = 0; j < 2; j++) {
    const s = j ? 1 : -1
    const y = j * 3.48
    m.box(x + s * 3.05, y + 3.42, -113.8, 2.86, 0.22, 2.88, '#a1a49c')
    if (m.soft) {
      for (const d of [0, 1.55, 3.11]) m.box(x + s * 4.4, y + 4.01, -114.92 + d, 0.12, 1.09, 0.127, enamel)
      m.box(x + s * 4.4, y + 4.56, -113.34, 0.146, 0.17, 3.39, amber)
      m.box(x + s * 3.83, y + 4.56, -111.75, 1.31, 0.17, 0.16, amber)
      m.box(x + s * 3.81, y + 3.44, -112.39, 1.55, 0.22, 1.52, enamel)
      m.box(x + s * 4.37, (y + 3.43) / 2, -112.28, 0.342, y + 3.43, 0.332, enamel)
    }
    for (let k = 0; k < 20; k++) {
      const px = x + s * (k - 9.5) * 0.34
      m.box(px, y + (k + 1) * 0.174, -112.39, 0.39, 0.136, 1.49, steel)
      if (k % 3 === 0) m.box(px, y + (k + 1) * 0.174 + 0.46, -111.68, 0.068, 0.98, 0.064, steel)
    }
    m.box(x, y + 2.79, -111.68, 7.82, 0.074, 0.07, steel, 0, s * 0.474)
    m.box(x, y + 1.76, -111.69, 7.68, 0.23, 0.12, steel, 0, s * 0.474)
  }
  m.obstacles.push({ x, z: -113, w: 9, d: 4, h: 7.91 })
}
const steel = '#717577'
