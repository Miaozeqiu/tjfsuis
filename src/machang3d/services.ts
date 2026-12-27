import { type Model, pi, type XYZ } from '../binhai3d/model'
import { town, building, X } from './layout'
import { limestone, moulding, shade, steps } from './architecture'

function approach(m: Model, x: number, f: number, s: number, w: number, name: string) {
  const angle = s > 0 ? 0 : pi
  m.box(x, 1.93, f + s * 0.09, w + 0.84, 3.62, 0.22, '#6f605b')
  m.wall(x, f + s * 0.22, 0.43, w, 2.87, angle, 'entrance', '#423b37', Math.round(w / 1.33))
  for (const k of [-1, 1]) m.box(x + (k * (w + 0.38)) / 2, 1.82, f + s * 0.34, 0.39, 3.46, 0.54, limestone)
  m.box(x, 3.47, f + s * 1.08, w + 1.53, 0.31, 2.27, shade)
  m.box(x, 3.66, f + s * 1.09, w + 1.55, 0.126, 2.29, moulding)
  m.sign(
    x,
    3.81,
    f + s * 2.25,
    name,
    Math.min(w + 1, name.length * 0.65 + 0.51),
    0.81,
    angle,
    '#584138',
    '#fff3c7',
  )
  steps(m, x, f + 0.23 * s, s, w + 0.61, 2)
}
// On the aerial view M19 the clinic has a short two-storey extension
// in the direction of the residence. The central windows have light spandrels.
function clinic(m: Model) {
  const { x, z, w, d } = building(town.props.find((p) => p.name === '医务室')!)
  const f = z + d / 2,
    l = x - w / 2,
    len = w * 0.68
  for (const side of [false, true]) {
    const b = side ? w - len : len,
      a = l + (side ? len : 0) + b * 0.5,
      h = side ? 7.15 : 10.51
    const n = side ? 4 : 8
    m.footprint(a, z, b, d, h)
    m.box(a, h / 2, z, b, h, d, side ? '#b09575' : '#a39075')
    m.box(a, 0.38, z, b + 0.12, 0.73, d + 0.15, '#71615a')
    for (const s of [-1, 1]) {
      const face = z + (s * d) / 2
      for (let i = 0; i < n; i++) {
        const u = a + ((i + 0.5 - n / 2) * b) / n
        m.box(u - (b / n) * 0.47, h / 2, face + s * 0.075, 0.27, h, 0.21, '#817161')
        if (!side && i === 5 && s === 1) continue
        for (let j = 0; j < (side ? 2 : 3); j++) {
          const level = 0.81 + 3.33 * j
          m.opening(u, face, level, side ? 1.21 : 1.56, 2.19, s === 1 ? 0 : pi, 0, side ? 2 : 3)
          m.box(u, level - 0.04, face + s * 0.1, 1.57, 0.12, 0.25, limestone)
          if (!side && j > 0) m.box(u, level - 0.57, face + s * 0.05, 1.46, 0.88, 0.14, '#dbcba7')
          if ((i + j * 4) % 3 === 1) {
            m.box(u + 0.72, level + 0.32, face + s * 0.27, 0.87, 0.56, 0.4, moulding)
            m.disk(u + 0.76, level + 0.32, face + s * 0.47, 0.183, '#787876')
          }
        }
      }
    }
    for (let i = -1; i <= 1; i++)
      for (let j = 0; j < (side ? 2 : 3); j++) {
        const sign = side ? 1 : -1
        m.opening(a + (sign * b) / 2, z + 3.49 * i, j * 3.33 + 0.86, 1.26, 2.04, (sign * pi) / 2)
      }
    m.box(a, h, z, b + 0.62, 0.26, d + 0.71, '#644a40')
    m.roof(a, z, b + 0.75, d + 0.85, h + 0.13, 1.52, 0.62, '#efe2c8', 0, true)
  }
  m.box(x + 2.2, 10.27, z - 3.8, 1.44, 4.85, 1.17, '#817365')
  m.box(x + 2.2, 12.7, z - 3.8, 1.57, 0.25, 1.27, '#bfb49d')
  approach(m, x, f, 1, 3.75, '医务室')
  m.box(x, 5.39, f + 0.14, 2.03, 2.05, 0.32, '#f5f2ea')
  m.box(x, 5.39, f + 0.32, 1.41, 0.46, 0.085, '#c43329')
  m.box(x, 5.39, f + 0.32, 0.46, 1.41, 0.085, '#c43329')
}
// The Dec 2024 facilities notice locates the added lift north of the
// main entrance. The enclosure size and facade colours are approximate.
function dining(m: Model) {
  const { x, z, w, d } = building(town.props.find((p) => p.name === '学生食堂')!)
  const h = 12.67,
    f = z - d / 2
  m.footprint(x, z, w, d, h)
  m.box(x, h / 2, z, w, h, d, '#b85f45')
  for (const s of [-1, 1]) {
    for (const end of [false, true]) {
      const n = end ? 3 : 9
      const span = (end ? d : w) / n
      const face = end ? x + (s * w) / 2 : z + (s * d) / 2
      const yaw = end ? (s * pi) / 2 : s === 1 ? 0 : pi
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5 - n / 2) * span
        const a = end ? face : x + u,
          b = end ? z + u : face
        for (let level = 0; level < 3; level++) {
          if (!end && s < 0 && ((!level && Math.abs(u) < 5) || i === 1)) continue
          m.opening(a, b, level * 4.14 + 0.92, span - 0.86, 2.74, yaw, level === 2 ? 0.48 : 0, 4)
        }
        const post = u - span * 0.5 + 0.1
        m.box(
          end ? face : x + post,
          6.34,
          end ? z + post : face,
          end ? 0.63 : 0.32,
          h,
          end ? 0.32 : 0.63,
          '#e1c49f',
        )
      }
    }
  }
  for (let j = 0; j <= 3; j++) {
    m.box(x, 0.32 + j * 4.09, z, w + 0.56, 0.36, d + 0.56, limestone)
    m.box(x, 0.48 + j * 4.09, z, w + 0.18, 0.13, d + 0.18, shade)
  }
  m.box(x, h, z, w + 0.66, 0.28, d + 0.77, moulding)
  m.box(x, h + 0.12, z, w - 0.32, 0.27, d - 0.36, '#a6a19b')
  for (let i = -1; i <= 1; i++) {
    m.box(x + 10 * i, h + 0.59, z + 2, 4.03, 0.9, 2.23, '#f1e7d3')
    for (let j = -2; j <= 2; j++)
      m.box(x + 10 * i, h + 0.58 + j * 0.13, z + 0.85, 3.8, 0.068, 0.16, '#767578')
  }
  const u = x - w / 3,
    b = f - 1.61
  m.footprint(u, b, 3.31, 3.26, 13.84)
  m.box(u, 6.93, b, 3.31, 13.84, 3.26, '#6c7072')
  m.wall(u, b - 1.65, 0.41, 2.96, 12.13, pi, 'glass', '#ecf5ff', 3, 6)
  for (const s of [-1, 1]) {
    m.wall(u + s * 1.67, b, 0.4, 2.83, 12.24, (s * pi) / 2, 'glass', '#f6f8fa', 3, 6)
    m.box(u + s * 1.56, 6.96, b - 1.63, 0.25, 13.7, 0.23, limestone)
  }
  for (let i = 0; i <= 3; i++) m.box(u, 0.39 + i * 4.14, b, 3.62, 0.28, 3.44, limestone)
  approach(m, x, f, -1, 9.2, '学生食堂')
}
// What M04 labels as the auditorium has the L-shaped return on M25.
// The visible roof at the near edge of M19 curves over the hall.
function auditorium(m: Model) {
  const [main, wing] = town.props.filter((p) => p.name === '大学生活动中心').map(building)
  const { x, z, w, d } = main,
    h = 9.43,
    f = z + d / 2
  m.footprint(x, z, w, d, h + 2.53)
  m.box(x, h / 2, z, w, h, d, '#a95940')
  const y = (u: number) => h + 2.93 * (1 - u * u)
  const point = (u: number, s: number, up: number): XYZ => [
    x + s * (w / 2 + 0.38),
    y(u) + up,
    z + u * (d / 2 + 0.48),
  ]
  for (let i = 0; i < 32; i++) {
    const a = i / 16 - 1,
      b = a + 1 / 16
    m.quad(
      'solid',
      [point(a, -1, 0), point(a, 1, 0), point(b, 1, 0), point(b, -1, 0)],
      i % 4 === 0 ? '#837e77' : '#958f86',
    )
    for (const s of [-1, 1]) {
      const bottom = (u: number): XYZ => [x + (s * w) / 2, h - 0.02, z + (u * d) / 2]
      m.quad('solid', [bottom(a), bottom(b), point(b, s, 0), point(a, s, 0)], '#a9644b')
      m.quad('solid', [point(a, s, -0.41), point(b, s, -0.41), point(b, s, 0), point(a, s, 0)], limestone)
    }
  }
  for (let i = 0; i <= 22; i++) {
    const a = x + ((i - 11) * w) / 22
    for (let j = 0; j < 16; j++) {
      const u = j / 8 - 1,
        v = u + 0.125
      const delta = y(v) - y(u),
        step = (d + 0.96) / 16
      m.box(
        a,
        y(u) + delta / 2,
        z + (u + 0.0625) * (d / 2 + 0.48),
        0.06,
        0.059,
        Math.hypot(step, delta) + 0.04,
        '#8d857e',
        0,
        0,
        -Math.atan2(delta, step),
      )
    }
  }
  for (const s of [-1, 1]) {
    const face = z + (s * d) / 2
    for (let i = 0; i < 12; i++) {
      const a = x + ((i - 5.5) * w) / 12
      if (s === 1 && i >= 9) continue
      if (s === -1 || Math.abs(a - X(67)) > 6.62) m.opening(a, face, 0.94, 2.35, 2.31, s > 0 ? 0 : pi)
      m.opening(a, face, 4.65, 2.41, 3.72, s > 0 ? 0 : pi, 0.3, 4)
      m.box(a - w / 24, 4.72, face, 0.63, 9.3, 0.81, '#bf775e')
      m.box(a - w / 24, 8.74, face, 0.79, 0.34, 0.98, limestone)
    }
    m.wall(x + (s * w) / 2 + s * 0.01, z, 0.25, d, 8.92, (s * pi) / 2, 'bay', '#be775e', 3, 2)
  }
  for (const [level, t] of [
    [0.35, 0.63],
    [4, 0.26],
    [9.12, 0.59],
  ])
    m.box(x, level, z, w + 0.74, t, d + 1.1, limestone)
  const len = wing.d + 0.75,
    b = wing.z - 0.36
  m.footprint(wing.x, b, wing.w, len, 10.38)
  m.walls(wing.x, b, wing.w, len, 0.14, 9.97, 'bay', '#c1795d', 3.07, 3)
  for (const v of [0.46, 3.34, 6.65, 9.99]) m.box(wing.x, v, b, wing.w + 0.42, 0.284, len + 0.35, limestone)
  m.box(wing.x, 10.21, b, wing.w + 0.71, 0.32, len + 0.68, '#ada69a')
  m.box(wing.x, 10.36, b, wing.w - 0.36, 0.14, len - 0.46, '#807a74')
  approach(m, X(67), f, 1, 11.41, '大学生活动中心')
  for (const s of [-1, 1]) {
    const a = X(67) + s * 8.34
    m.box(a, 2.15, f + 0.14, 2.46, 3.15, 0.18, '#755446')
    m.box(a, 2.15, f + 0.29, 2.25, 2.92, 0.13, '#efdcba')
    m.sign(a, 3.27, f + 0.37, '校园活动', 2.14, 0.5, 0, '#24605d')
    for (let i = 0; i < 4; i++) {
      m.box(
        a + 0.49 * (i - 1.5),
        1.86,
        f + 0.39,
        0.458,
        1.81,
        0.056,
        ['#c9744c', '#698b89', '#d4a768', '#816a7b'][i],
      )
      m.disk(a + 0.49 * (i - 1.5), 2.25 - 0.1 * i, f + 0.43, 0.19, moulding)
    }
  }
}
export function services(m: Model) {
  clinic(m)
  dining(m)
  auditorium(m)
}
