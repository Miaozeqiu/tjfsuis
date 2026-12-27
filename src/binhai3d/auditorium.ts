import { doors } from './doors'
import { facade, plaque, vault } from './facade'
import { type Model, pi, type XYZ } from './model'

const brick = '#ac5240',
  cream = '#fff0d3',
  shade = '#c3af92',
  cap = '#815748'
const mid = -28.5

// The landing and both short flights run east–west. Keep their walking
// height separate from the road mesh and from the adjacent wing steps.
export function auditoriumHeight(x: number, z: number) {
  const front = Math.abs(x),
    side = Math.abs(z - mid)
  if (front < 31 || front > 38 || side > 6.32) return 0
  if (side > 4.11) return front < 36.75 ? 0.8 : 0
  return Math.min(0.8, (38 - front) * 0.45)
}
export function auditorium(m: Model) {
  // A05, A08 and A09: black flat returns, a low sheet roof spanning
  // the two end walls, and a narrower porch at each end of the lobby.
  m.footprint(0, mid, 54, 39, 10)
  const fronts = m.finishMaps?.auditorium
  m.box(0, 4.95, mid, fronts ? 52.9 : 54, 9.9, 39, brick)
  m.box(0, 9.87, mid, 54.61, 0.39, 39, cream)
  m.box(0, 10.08, mid, 54, 0.23, 39, '#474451')
  m.box(0, 10.51, mid, 34, 0.82, 38.82, '#efe0cb')
  fronts?.(m.scene)
  if (m.soft) {
    vault(m, 0, 10.76, mid, 0, 34.26, 3.91, 37.96, 6, '#ce6150', '#a94639', '#ba5644', 0.86)
    for (const s of [-1, 1]) {
      m.round(17.22 * s, 10.84, mid, 1.03, 1.14, 39.28, cream)
      m.round(26.65 * s, 10.09, mid, 1.03, 1.17, 39.15, cream)
    }
  } else if (!fronts) m.roof(0, mid, 34.6, 39, 10.94, 2.49, 0.17, '#df777b', 0, true)
  for (const s of [-1, 1]) {
    const angle = (s * pi) / 2
    m.footprint(s * 29, mid, 4, 23.2, 10.33)
    if (!fronts) m.box(s * 29, 5, mid, 4, 10, 23.2, brick)
    m.box(s * 29, 10.07, mid, 4.22, 0.24, 23.1, '#474451')
    for (const t of [-1, 1]) {
      if (fronts) continue
      // Service units on the dark roof sit below the ridge.
      m.box(s * 18.6, 10.48, mid + 6.82 * t, 1.61, 0.6, 2.51, '#a49786')
      for (const d of [-0.56, 0.56]) m.pole(s * 18.6, 10.85, mid + 6.82 * t + d, 0.45, 0.14, '#49474a')
      for (let i = 0; i < 4; i++) m.box(s * (20 + 2.22 * i), 10.25, mid + 6.82 * t, 0.17, 0.21, 0.17, shade)
      m.box(s * 23.41, 10.39, mid + 6.82 * t, 7, 0.067, 0.067, '#8b8071')
      const u = mid + 15.55 * t
      m.wall(s * 27.03, u, 0.08, 7.9, 4.86, angle, 'stone', '#ffffff', 2)
      m.wall(s * 27.03, u, 4.94, 7.9, 4.84, angle, 'bay', brick, 2)
      for (const h of [4.85, 9.67]) m.box(s * 27.05, h, u, 0.42, 0.27, 7.9, cream)
      for (const k of [-2, 2]) m.opening(s * 27.07, u + k, 1.04, 1.62, 2.71, angle, 0.81)
      const turn = mid + 11.6 * t
      m.wall(s * 29, turn + t * 0.02, 0.1, 4, 4.73, t < 0 ? pi : 0, 'stone', '#ffffff')
      for (const h of [4.86, 9.74]) m.box(s * 29, h, turn, 4.51, 0.29, 0.53, cream)
    }
    for (const t of [-1, 1]) m.obstacles.push({ x: s * 36.15, z: mid + 5.21 * t, w: 1.4, d: 2.29, h: 4.75 })
    if (fronts) continue
    m.wall(s * 31.01, mid, 0.08, 23.2, 4.8, angle, 'stone', '#ffffff', 5)
    m.wall(s * 31.01, mid, 4.88, 23.2, 4.91, angle, 'brick', brick, 5)
    for (const [h, d, y] of [
      [0.19, 0.5, 0.36],
      [4.87, 0.42, 0.29],
      [9.71, 0.73, 0.42],
      [10.2, 0.55, 0.57],
    ])
      m.box(s * 31, h, mid, d, y, 23.97, cream)
    // Smooth shallow parapet, with dark flashing behind its pale face.
    const edge = (k: number, lift: number, x: number): XYZ => [
      s * x,
      10.38 + lift + 1.68 * (1 + Math.cos((k * pi) / 6)) * 0.5,
      mid + k,
    ]
    for (let k = -6; k < 6; k += 0.375) {
      const u = k + 0.375
      for (const a of [30.78, 31.19])
        m.quad(
          'solid',
          [[a * s, 10.29, mid + k], [a * s, 10.29, mid + u], edge(u, 0, a), edge(k, 0, a)],
          cream,
        )
      m.quad('solid', [edge(k, 0, 30.73), edge(u, 0, 30.73), edge(u, 0, 31.29), edge(k, 0, 31.29)], cap)
      m.quad(
        'solid',
        [edge(k, 0, 31.29), edge(u, 0, 31.29), edge(u, -0.12, 31.29), edge(k, -0.12, 31.29)],
        shade,
      )
    }
    for (const t of [-1, 1]) {
      for (const col of [3.59, 11.06]) {
        const u = mid + col * t
        for (let i = 0; i < 7; i++) m.box(s * 31.16, 5.28 + 0.59 * i, u, 0.42, 0.51, 0.88, brick)
        m.box(s * 31.18, 9.36, u, 0.57, 0.49, 1.44, cream)
        m.box(s * 31.18, 5.04, u, 0.65, 0.21, 1.33, cream)
      }
      const u = mid + 7.37 * t
      m.opening(s * 31.04, mid + 8.53 * t, 1.02, 1.92, 2.76, angle, 0.96)
      m.box(s * 31.21, 3.79, mid + 8.53 * t, 0.48, 0.46, 0.34, cream)
      m.arch(s * 31.25, 7.06, u, 1.42, 0.21, cream, true, angle)
      m.arch(s * 31.28, 7.06, u, 1.22, 0.06, shade, true, angle)
      m.disk(s * 31.17, 7.06, u, 1.34, '#434856', angle)
      m.box(s * 31.23, 7.06, u, 0.11, 0.076, 2.56, cream)
      m.box(s * 31.23, 7.06, u, 0.11, 2.56, 0.076, cream)
      m.box(s * 33.86, 0.4, mid + 5.21 * t, 5.78, 0.8, 2.26, '#ad9983')
      m.box(s * 33.86, 0.84, mid + 5.21 * t, 5.96, 0.13, 2.29, cream)
      for (const k of [-1, 1]) {
        const v = mid + 5.21 * t + k * 0.69
        m.pole(s * 36.1, 2.74, v, 0.29, 3.77, cream)
        m.box(s * 36.1, 1.02, v, 0.89, 0.32, 0.89, shade)
        for (const h of [1.23, 4.26, 4.41]) m.pole(s * 36.1, h, v, 0.4, 0.105, cream)
        m.box(s * 36.1, 4.57, v, 0.94, 0.22, 0.94, cream)
      }
    }
    for (let k = 0; k < 5; k++) {
      const run = 7 - 0.425 * k
      m.box(s * (31 + run / 2), 0.08 + k * 0.16, mid, run, 0.16, 8.27, '#a59481')
      m.box(s * (31 + run), 0.155 + k * 0.16, mid, 0.07, 0.044, 8.27, '#efe0c8')
    }
    doors(m, s * 31, mid, angle, 6.41, 0.8, 3.16, 0.33)
    m.box(s * 34, 4.94, mid, 6.27, 0.57, 13.29, shade)
    m.box(s * 34, 5.24, mid, 6.56, 0.19, 13.61, cream)
    m.box(s * 34, 5.33, mid, 6.11, 0.066, 13.22, '#654b47')
    for (const k of [-1, 1]) m.box(s * 34, 5.48, mid + k * 6.59, 6.34, 0.4, 0.21, shade)
    m.box(s * 37.14, 5.48, mid, 0.22, 0.4, 13.41, shade)
    if (m.soft) {
      const ink = '#295a6b',
        velvet = '#a23a31',
        gold = '#f8ae46'
      const { round, pt, pos } = facade(m, s * 31, mid, angle)
      m.opening(...pos(0, 0.09), 5.83, 5.89, 3.45, angle, 1.6, 3)
      round(0, 7.68, 0.29, 5.82, 0.21, 0.34, ink)
      round(0, 5.09, 3.19, 14.03, 1.16, 6.84, velvet)
      round(0, 5.57, 3.23, 14.27, 0.42, 6.96, gold)
      plaque(m, ...pt(0, 5.49, 6.74), angle, '报告厅', 7.63, 2.2, ink)
      for (const side of [-1, 1]) {
        round(side * 5.18, 2.69, 5.12, 1.91, 3.79, 1.04, '#ffdba9')
        round(side * 5.18, 1.24, 5.12, 2.17, 0.82, 1.36, velvet)
        round(side * 5.18, 4.31, 5.12, 2.27, 0.57, 1.35, cream)
        for (let i = 0; i < 3; i++)
          m.oval(...pt(side * (4.43 + i * 0.93), 4.99, 6.61), 0.252, 0.252, 0.21, cream, false, 0)
      }
      continue
    }
    m.opening(s * 31.07, mid, 5.56, 5.73, 3.05, angle, 0, 8, 0.64)
    for (let k = -4; k <= 4; k++) m.box(s * 31.18, 7.09, mid + k * 0.72, 0.22, 3.15, 0.076, cream)
    for (const h of [5.55, 6.42, 7.58, 8.64]) m.box(s * 31.18, h, mid, 0.22, 0.094, 5.94, cream)
  }
}
