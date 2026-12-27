import { type Model, pi, type XYZ } from '../binhai3d/model'
import { X, Z } from './layout'
import { brick, column, cornice, limestone, moulding, shade, iron } from './architecture'

// M17. A shallow barrel vault above the brick end wall. Only the
// projecting south lobby follows the curve in plan.
const x = X(109),
  w = 34.1,
  north = Z(69.6),
  f = Z(82.94),
  d = f - north,
  z = (north + f) / 2,
  h = 11.55
const wall = '#c26a59'
function vault(m: Model) {
  const roof = (u: number) => h + 6.96 * (1 - u ** 2)
  for (let i = 0; i < 54; i++) {
    const a = i / 27 - 1,
      b = (i + 1) / 27 - 1
    const pt = (u: number, v: number, raise: number): XYZ => [x + (u * w) / 2, roof(u) + raise, v]
    m.quad(
      'solid',
      [pt(a, f + 0.34, 0.28), pt(b, f + 0.34, 0.28), pt(b, north - 0.34, 0.28), pt(a, north - 0.34, 0.28)],
      i % 3 ? '#a4adb1' : '#9da4a8',
    )
    for (const v of [f, north]) {
      const s = v === f ? 1 : -1
      const bottom = (u: number): XYZ => [x + (u * w) / 2, h - 0.1, v]
      m.quad('brick', [bottom(a), bottom(b), pt(b, v, 0), pt(a, v, 0)], wall, 0.15, 1.42)
      m.quad(
        'solid',
        [
          pt(a, v + s * 0.34, -0.42),
          pt(b, v + s * 0.34, -0.42),
          pt(b, v + s * 0.34, 0.28),
          pt(a, v + s * 0.34, 0.28),
        ],
        moulding,
      )
    }
  }
}
function roundel(m: Model) {
  const b = f + 3.34
  // Shallow curved shoulders between the side balustrades and the oculus.
  m.box(x, 8.58, b, 5.47, 3.3, 0.61, wall)
  m.disk(x, 9.28, b, 2.54, wall)
  m.arch(x, 9.43, b + 0.26, 2.37, 0.29, limestone)
  m.arch(x, 9.43, b + 0.27, 2.66, 0.127, moulding)
  m.arch(x, 9.43, b + 0.34, 2.05, 0.075, shade)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) column(m, x + s * (1.97 + i * 0.59), b + 0.41, 7.04, 3.42, 0.214)
    m.box(x + s * 2.32, 10.57, b + 0.34, 1.64, 0.214, 1.05, shade)
    m.box(x + s * 2.32, 10.76, b + 0.34, 1.82, 0.184, 1.14, moulding)
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 32,
        dx = 2.5 + 1.96 * (1 - Math.cos(a)),
        rise = 2.26 * (1 - Math.sin(a))
      m.box(x + s * dx, 7.19 + rise / 2, b + 0.04, 0.22, rise + 0.21, 0.41, wall)
      m.box(x + s * dx, 7.32 + rise, b + 0.28, 0.261, 0.24, 0.38, limestone, 0, s * (a - pi / 2))
    }
    const u = x + s * 12.23
    m.box(u, 8.22, f + 0.49, 6.12, 5.55, 0.86, wall)
    m.opening(u, f + 0.94, 7.62, 3.88, 2.66, 0, 1.93, 4)
    m.arch(u, 8.35, f + 1.12, 2.07, 0.165, moulding)
    m.box(u, 8.46, f + 1.12, 3.86, 0.102, 0.136, limestone)
    for (const t of [-1, 1]) {
      const a = u + 2.75 * t
      m.box(a, 8.93, f + 0.91, 0.56, 3.87, 0.49, limestone)
      m.box(a, 10.55, f + 0.95, 0.88, 0.25, 0.58, moulding)
      m.box(a, 7.76, f + 0.95, 0.91, 0.3, 0.58, shade)
    }
    cornice(m, u, f + 0.55, 6.43, 1.12, 11.36)
  }
  m.disk(x, 8.98, b + 0.346, 1.094, '#4c7785')
  m.arch(x, 8.98, b + 0.46, 1.096, 0.119, limestone, true)
  m.box(x, 8.98, b + 0.523, 2.06, 0.097, 0.13, moulding)
  m.box(x, 8.98, b + 0.523, 0.086, 2.08, 0.12, moulding)
}
function entrance(m: Model) {
  const depth = (a: number) => 4.03 - 0.009 * a * a
  for (let i = -6; i < 6; i++) {
    const u = i * 2.68,
      v = (i + 1) * 2.68,
      cx = x + (u + v) / 2
    const a = f + depth(u),
      b = f + depth(v),
      mid = (a + b) / 2
    const yaw = Math.atan2(a - b, v - u),
      len = Math.hypot(b - a, v - u)
    const doors = Math.abs(i + 0.5) < 1
    if (doors) {
      m.wall(cx, mid, 0.156, len, 2.62, yaw, 'entrance', '#4f6267', 2, 1, 0.32)
      m.wall(cx, mid, 2.81, len, 3.01, yaw, 'glass', '#597b80', 3, 3, 0.42)
      m.box(cx, 2.81, mid + 0.11, len, 0.16, 0.14, iron, yaw)
      for (const t of [-1, 1]) m.box(cx + t * 0.158, 1.39, mid + 0.14, 0.047, 0.68, 0.085, '#c0aa73')
    } else {
      m.wall(cx, mid, 0.32, len, 5.58, yaw, 'glass', '#597b80', 3, 4, 0.54)
      for (const y of [1.73, 3.09, 4.5]) m.box(cx, y, mid + 0.089, len, 0.051, 0.073, iron, yaw)
    }
    m.box(cx, 7.74, mid, len + 0.07, 0.112, 0.31, limestone, yaw)
    for (let j = 1; j <= 7; j++) {
      const t = j / 8
      m.pole(x + u + (v - u) * t, 7.37, a + (b - a) * t, 0.079, 0.72, limestone)
    }
    m.box(x + u, 7.38, a, 0.274, 0.82, 0.334, moulding, yaw)
    for (const [y, t, r, c] of [
      [0.23, 0.36, 0.51, shade],
      [5.94, 0.46, 0.81, limestone],
      [6.31, 0.174, 0.94, moulding],
      [6.58, 0.51, 0.65, limestone],
      [6.92, 0.15, 0.89, moulding],
    ] as const)
      m.box(cx, y, mid, len + 0.076, t, r, c, yaw)
    m.quad(
      'solid',
      [
        [x + u, 6.78, a],
        [x + v, 6.78, b],
        [x + v, 6.78, f],
        [x + u, 6.78, f],
      ],
      limestone,
    )
    if (i % 2 === 0 && i !== 0) {
      column(m, x + u - 0.388, a + 0.33, 0.15, 5.76, 0.307)
      column(m, x + u + 0.388, a + 0.33, 0.15, 5.76, 0.307)
    } else m.box(x + u, 3.13, a + 0.086, 0.21, 5.96, 0.29, limestone, yaw)
    m.obstacles.push({ x: cx, z: f + (mid - f + 0.39) / 2, w: len + 0.03, d: mid - f + 0.39, h: 6.9 })
  }
  for (const s of [-1, 1]) {
    m.box(x + s * 16.1, 3.49, f + 0.82, 0.51, 6.92, 1.93, limestone)
    m.box(x + s * 16.1, 3.44, f + 1.85, 0.6, 6.65, 0.69, limestone)
  }
  for (const [i, letter] of [...'天津外国语大学'].entries()) {
    const u = (i - 3) * 1.69
    m.sign(x + u, 16.69 - 0.026 * u * u, f + 0.108, letter, 1.24, 1.16, 0, '', '#f1c973')
  }
  for (const [i, letter] of [...'体育馆'].entries()) {
    m.sign(x + (i - 1) * 2.3, 14.69, f + 0.126, letter, 1.62, 1.54, 0, '', '#f5da85')
  }
  roundel(m)
}
export function gym(m: Model) {
  m.footprint(x, z, w, d, 18.57)
  m.blocks.push({ x, z: f + 1.38, w: 31.99, d: 2.76, h: 6.92 })
  brick(m, x, z, w, d, 0, h, wall)
  vault(m)
  for (const s of [-1, 1]) {
    const a = x + (s * w) / 2,
      yaw = (s * pi) / 2
    for (const [y, t, c] of [
      [0.18, 0.21, shade],
      [7.54, 0.25, limestone],
      [11.26, 0.54, limestone],
      [11.62, 0.19, moulding],
    ] as const)
      m.box(a, y, z, 0.74, t, d + 0.68, c)
    for (let i = 0; i < 11; i++) {
      const b = z + ((i - 5) * d) / 11
      m.opening(a, b, 8.05, 2.63, 2.59, yaw, 1.29, 4, 0.76)
      m.arch(a + s * 0.11, 9.35, b, 1.35, 0.085, limestone, false, yaw)
      m.box(a, 9.54, b - d / 22, 0.6, 3.53, 0.63, limestone)
      if (s === -1 && i >= 9) continue
      m.opening(a, b, 1.58, 2.27, 3.94, yaw, 0, 4, 0.72)
      m.box(a + s * 0.17, 5.69, b, 2.7, 0.29, 0.41, shade, yaw)
      const pier = a + s * 0.16,
        edge = b - d / 22
      m.box(pier, 3.49, edge, 0.47, 6.1, 0.38, '#a65546')
      // Return the existing stone course under the projecting brick ribs.
      m.box(pier, 0.349, edge, 0.505, 0.209, 0.437, shade)
      m.box(pier, 0.458, edge, 0.536, 0.071, 0.479, shade)
    }
  }
  const side = x - w / 2,
    b = f - 2.53
  m.wall(side - 0.05, b, 0.18, 5.62, 3.42, -pi / 2, 'entrance', '#524e4a', 6)
  m.box(side - 0.89, 3.71, b, 2.03, 0.27, 6.6, '#4d647a')
  m.sign(side - 1.92, 3.78, b, '体育馆西门', 4.26, 0.676, -pi / 2, '#2c536c', moulding)
  for (const t of [-1, 1]) m.pole(side - 1.64, 1.88, b + t * 3.08, 0.09, 3.46, iron)
  entrance(m)
}
