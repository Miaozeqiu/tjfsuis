import { type Model, pi, type XYZ } from '../binhai3d/model'

export const limestone = '#e4daca',
  moulding = '#f3e6d0',
  shade = '#ad9e8c',
  iron = '#393737'
export const red = '#bd6852',
  terracotta = '#9f443a'
export function brick(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  tint = red,
) {
  for (const s of [-1, 1]) {
    m.wall(x, z + (s * d) / 2, y, w, h, s > 0 ? 0 : pi, 'brick', tint, w / 4, h / 4.45)
    m.wall(x + (s * w) / 2, z, y, d, h, (s * pi) / 2, 'brick', tint, d / 4, h / 4.45)
  }
}
export function cornice(m: Model, x: number, z: number, w: number, d: number, y: number, teeth = true) {
  for (const [h, r, t, c] of [
    [-0.54, 0.21, 0.13, shade],
    [-0.38, 0.37, 0.19, limestone],
    [-0.15, 0.87, 0.19, moulding],
    [0.01, 1.04, 0.125, limestone],
  ] as const)
    m.box(x, y + h, z, w + r, t, d + r, c)
  if (teeth)
    for (const s of [-1, 1]) {
      for (let k = 0.26; k < w; k += 0.46)
        m.box(x + k - w / 2, y - 0.29, z + s * (d / 2 + 0.26), 0.235, 0.21, 0.27, limestone)
    }
}
export function pediment(
  m: Model,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  sign: number,
  back = red,
) {
  const a: XYZ = [x - w / 2, y, z],
    b: XYZ = [x + w / 2, y, z],
    c: XYZ = [x, y + h, z]
  m.quad('brick', [a, b, c, c], back, w / 4, h / 4)
  for (const s of [-1, 1]) {
    const r = -s * Math.atan2(h, w / 2)
    m.box(x + (s * w) / 4, y + h / 2, z, w / 2 / Math.cos(r) + 0.25, 0.34, 0.7, limestone, 0, r)
    m.box(x + (s * w) / 4, y + h / 2 + 0.17, z, w / 2 / Math.cos(r) + 0.45, 0.11, 0.84, moulding, 0, r)
    m.box(x + (s * w) / 4, y + h / 2 - 0.24, z + sign * 0.05, w / 2 / Math.cos(r), 0.13, 0.46, shade, 0, r)
  }
  m.box(x, y, z, w + 0.42, 0.25, 0.73, moulding)
}
export function column(m: Model, x: number, z: number, y: number, h: number, r: number) {
  m.pole(x, y + h / 2, z, r, h, limestone)
  for (const [u, k, t] of [
    [0.08, 1.52, 0.16],
    [0.22, 1.26, 0.12],
    [0.31, 1.12, 0.095],
    [h - 0.27, 1.13, 0.095],
    [h - 0.17, 1.3, 0.115],
  ]) {
    m.pole(x, y + u, z, r * k, t, moulding)
  }
  m.box(x, y + h - 0.06, z, r * 3.1, 0.12, r * 3.1, limestone)
}
export function stoneArch(
  m: Model,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  s: number,
  cols = 3,
) {
  const r = w / 2
  m.opening(x, z, y, w, h, s === 1 ? 0 : pi, r, cols, 0.65)
  m.arch(x, y + h - r, z + s * 0.063, r + 0.06, 0.087, limestone)
  m.box(x, y + h + 0.02, z + s * 0.092, 0.26, 0.38, 0.19, moulding)
  for (const k of [-1, 1]) m.box(x + k * (r + 0.06), y + h - r, z + s * 0.08, 0.22, 0.16, 0.23, limestone)
}
export function steps(m: Model, x: number, z: number, s: number, w: number, n: number) {
  for (let i = 0; i < n; i++) {
    const y = 0.14 + (n - i) * 0.154
    m.box(x, y / 2, z + s * (i + 0.5) * 0.32, w, y, 0.325, i % 2 ? '#b9afa0' : '#c9bdad')
    m.box(x, y - 0.028, z + s * (i + 0.94) * 0.32, w + 0.016, 0.064, 0.094, limestone)
  }
  m.obstacles.push({ x, z: z + s * n * 0.16, w, d: 0.32 * n, h: n * 0.154 + 0.14 })
}
