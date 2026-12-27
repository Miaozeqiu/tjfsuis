import { auditorium } from './auditorium'
import { type Model, pi } from '../binhai3d/model'
import { X, Z } from './layout'
import { brick, column, cornice, limestone, moulding, pediment, shade, steps } from './architecture'

const clay = '#c26952',
  base = '#d7d0c1'
// M15, M33–35. On the south side the two low pedimented buildings
// project into the forecourt. Their doors are separate from the lobby.
function doors(m: Model, x: number, z: number, w: number) {
  m.box(x, 2.05, z, w + 0.33, 3.59, 0.17, '#574a42')
  m.wall(x, z + 0.102, 0.52, w, 3.14, 0, 'entrance', '#403b36', 6)
  for (const n of [-3, -2, -1, 0, 1, 2, 3]) {
    const a = x + (w * n) / 6
    m.box(a, 2.04, z + 0.174, 0.085, 3.13, 0.116, limestone)
    if (n % 2 === 0)
      for (const s of [-1, 1]) m.box(a + s * 0.13, 1.78, z + 0.26, 0.045, 0.49, 0.045, '#c0ad85')
  }
  for (const y of [0.61, 2.88, 3.65]) m.box(x, y, z + 0.162, w, 0.12, 0.12, limestone)
  steps(m, x, z + 0.12, 1, w + 0.3, 3)
}
function flank(m: Model, u: number, f: number) {
  const d = 30.21,
    w = 14.48,
    z = f - d / 2,
    h = 22.66
  m.footprint(u, z, w, d, h + 2.84)
  m.walls(u, z, w, d, 0, 7.72, 'stone', '#e2dace', 6, 2)
  brick(m, u, z, w, d, 7.72, h - 7.72, clay)
  for (const k of [-1, 1]) {
    const a = u + (k * w) / 2
    for (let i = -4; i <= 4; i++) {
      const v = z + i * 3.02
      for (const y of [1.03, 4.56, 8.86, 12.44, 16.02, 19.84]) {
        m.opening(a, v, y, 2.05, 2.01, (k * pi) / 2, 0, 3)
      }
      m.box(a + k * 0.055, 4.08, v, 1.69, 0.77, 0.15, '#d1c6b1', (k * pi) / 2)
      m.box(a + k * 0.15, 20.61, v - 1.4, 0.36, 3.4, 0.32, limestone, (k * pi) / 2)
    }
    for (const side of [-1, 1]) {
      const v = z + side * (d / 2 - 0.49)
      m.box(a - k * 0.48, 11.31, v, 1.12, h - 0.27, 1.1, limestone)
      for (let i = 1; i < 36; i++) m.box(a - k * 0.48, i * 0.62, v, 1.14, 0.037, 1.12, '#988873')
    }
  }
  for (const [y, t, r, c] of [
    [0.48, 0.66, 0.26, shade],
    [7.68, 0.24, 0.34, shade],
    [7.91, 0.24, 0.65, moulding],
    [18.84, 0.23, 0.41, limestone],
    [19.13, 0.19, 0.56, moulding],
  ] as const)
    m.box(u, y, z, w + r, t, d + r, c)
  cornice(m, u, z, w, d, h)
  m.roof(u, z + 0.9, w + 0.54, d + 2.4, h, 2.92, 0)
  pediment(m, u, f + 2.08, h, w + 0.63, 2.91, 1, clay)
  pediment(m, u, f - d - 0.21, h, w + 0.63, 2.91, -1, clay)
  m.disk(u, h + 1.12, f + 2.17, 0.51, '#55413b')
  m.arch(u, h + 1.12, f + 2.26, 0.52, 0.102, moulding, true)
  for (let i = -2; i <= 2; i++) {
    for (const y of [4.64, 8.68, 12.37, 15.97, 19.94]) {
      m.opening(u + i * 2.48, f, y, 2.13, y === 19.94 ? 1.85 : 2.51, 0, 0, 3, 0.66)
    }
  }
  m.box(u, 7.61, f + 0.99, w, 0.55, 2.35, base)
  m.box(u, 7.93, f + 0.99, w + 0.31, 0.19, 2.54, moulding)
  m.box(u, 19.02, f + 0.99, w + 0.31, 0.34, 2.56, moulding)
  m.box(u, 20.83, f + 1.03, w, 3.2, 2.14, clay)
  cornice(m, u, f + 1.09, w, 2.25, h)
  for (const i of [-2, -1, 0, 1, 2]) m.opening(u + i * 2.67, f + 2.12, 19.87, 2, 1.75, 0, 0, 3, 0.78)
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
    const a = u + i * 2.03
    if (i) column(m, a, f + 1.52, 8.04, 10.83, 0.263)
    if (Math.abs(i) > 1) column(m, a, f + 1.52, 0.16, 7.22, 0.31)
  }
  m.box(u, 8.96, f + 2.14, 13.99, 0.176, 0.23, moulding)
  for (let i = -19; i <= 19; i++) m.pole(u + i * 0.35, 8.47, f + 2.14, 0.065, 0.84, limestone)
  doors(m, u, f, 6.33)
  m.sign(u, 4.05, f + 0.31, u < X(89) ? '西配楼' : '东配楼', 2.87, 0.63, 0, '#713c32', moulding)
  for (const s of [-1, 1]) m.obstacles.push({ x: u + s * 5.24, z: f + 1.52, w: 2.94, d: 0.62, h: 7.4 })
}
// M57. Projecting stair landings sit at the rear of the lower wings.
// The upper end wall is plain brick apart from the gold name and slit windows.
function landings(m: Model, x: number, z: number, sign: number) {
  const cx = x + sign * 24.35
  m.footprint(cx, z, 6.44, 4.63, 19.52)
  m.walls(cx, z, 6.44, 4.63, 0, 7.86, 'stone', base, 2.22, 2)
  for (const v of [-1.12, 1.12])
    for (const y of [1, 4.6]) {
      m.opening(cx + 3.235 * sign, z + v, y, 1.56, 2.18, (sign * pi) / 2)
      m.opening(cx + v * 1.48, z - 2.34, y, 1.74, 2.23, pi)
    }
  m.box(cx - sign * 1.76, 13.36, z, 2.93, 11.14, 4.61, clay)
  for (let i = 0; i < 4; i++) {
    const y = 7.85 + i * 3.63
    m.box(cx, y, z, 6.72, 0.29, 4.88, limestone)
    m.box(cx, y - 0.19, z, 6.53, 0.12, 4.75, shade)
    if (i === 3) continue
    const edge = cx + 3.21 * sign
    m.box(edge, y + 1.07, z, 0.22, 0.17, 4.72, limestone)
    for (let j = -6; j <= 6; j++) m.pole(edge, y + 0.57, z + j * 0.34, 0.074, 1, limestone)
    for (const s of [-1, 1]) {
      m.box(cx + sign * 1.52, y + 1.07, z + s * 2.28, 3.52, 0.17, 0.24, limestone)
      for (let j = 0; j < 10; j++)
        m.pole(cx + sign * (0.11 + j * 0.32), y + 0.56, z + s * 2.28, 0.069, 0.94, limestone)
      m.box(cx + sign * 3.17, y + 1.86, z + s * 2.26, 0.27, 3.77, 0.32, '#ae4838')
    }
    for (let k = 0; k < 11; k++)
      m.box(cx + sign * 1.48, y + 0.23 + k * 0.32, z - 1.85 + 0.35 * k, 2.37, 0.19, 0.37, shade)
  }
}

export function yifu(m: Model) {
  const x = X(89),
    z = Z(76.94),
    d = 14.85,
    w = 44.78,
    h = 43.12,
    f = z + d / 2
  m.footprint(x, z, w, d, h + 3.9)
  m.walls(x, z, w, d, 0, 7.85, 'stone', '#e7e2d8', 5, 2)
  brick(m, x, z, w, d, 7.85, h - 7.85, '#ad543f')
  for (const s of [-1, 1]) {
    const a = z + (s * d) / 2
    for (let k = -7; k <= 7; k++) {
      for (let j = 0; j < 12; j++) {
        if (s === 1 && (j < 2 || (j < 7 && Math.abs(k) > 5))) continue
        if (s === -1 && j < 3 && Math.abs(k) <= 6) continue
        m.opening(x + 2.86 * k, a, 0.97 + j * 3.48, 1.95, j === 11 ? 2.61 : 2.04, s === 1 ? 0 : pi, 0, 3)
      }
      m.box(x + 2.86 * k + 1.38, 40.52, a + s * 0.09, 0.35, 4.44, 0.35, limestone)
    }
    for (const t of [-1, 1]) m.box(x + t * 21.83, h / 2, a - s * 0.48, 1.34, h, 1.24, limestone)
    m.box(x, h + 0.45, a, w, 0.94, 0.31, limestone)
    for (const k of [-4.5, -2.5, 2.5, 4.5]) {
      m.box(x + 2.86 * k, 24.72, a + s * 0.145, 0.49, 33.55, 0.4, '#a64c3c')
      m.box(x + 2.86 * k, 38.1, a + s * 0.268, 0.72, 0.23, 0.59, limestone)
    }
    const u = x + s * 12.03
    m.box(u, h + 1.05, z, 8.33, 2.22, d, clay)
    m.box(u, h + 2.18, z, 8.57, 0.31, d + 0.22, moulding)
    pediment(m, u, f + 0.13, h + 2.23, 8.51, 1.58, 1)
    pediment(m, u, f - d - 0.13, h + 2.23, 8.51, 1.58, -1)
    m.roof(u, z, 8.9, d + 0.28, h + 2.23, 1.46, 0)
    m.disk(u, h + 1.16, f + 0.12, 0.77, '#3f4247')
    m.arch(u, h + 1.16, f + 0.17, 0.83, 0.09, moulding, true)
    for (let j = 0; j < 11; j++) {
      m.opening(x + (s * w) / 2, z, j * 3.48 + 0.97, 1.37, 2.02, (s * pi) / 2)
    }
    for (const v of [-3.2, 0, 3.2]) m.opening(x + (s * w) / 2, z + v, 39.43, 1.77, 2.61, (s * pi) / 2)
    for (const [i, letter] of [...'逸夫教学楼'].entries())
      m.sign(
        x + s * (w / 2 + 0.081),
        36.81 - i * 2.09,
        z - 3.87,
        letter,
        1.86,
        1.91,
        (s * pi) / 2,
        '',
        '#ffdb89',
      )
    const rear = z - d / 2
    pediment(m, u, rear - 0.13, h + 2.23, 8.51, 1.58, -1)
    m.disk(u, h + 1.15, rear - 0.19, 0.83, '#544344', pi)
    m.arch(u, h + 1.15, rear - 0.25, 0.83, 0.107, limestone, true, pi)
    for (const t of [-1, 1]) {
      const a = x + s * 21.83,
        b = z + t * (d / 2 - 0.46)
      for (let j = 1; j < 57; j++) m.box(a, j * 0.665, b, 1.37, 0.029, 1.31, '#9d826a')
    }
    // The end windows below the paired gables form a continuous stair bay.
    m.box(u, 24.04, rear - 0.31, 5.97, 31.91, 0.72, clay)
    for (let j = 0; j < 8; j++) {
      m.opening(u, rear - 0.69, 8.72 + j * 3.69, 4.25, 2.65, pi, 0, 4)
      m.box(u, 8.65 + j * 3.69, rear - 0.74, 4.59, 0.14, 0.24, limestone)
    }
    for (const t of [-1, 1]) m.box(u + t * 2.75, 23.58, rear - 0.57, 0.45, 30.59, 0.46, '#ae513f')
    flank(m, X(89 + 7 * s), Z(83.92))
    landings(m, x, Z(74.62) - 2.32, s)
  }
  auditorium(m, x, z - d / 2)
  for (let j = -2; j <= 2; j++)
    for (const t of [-1, 1]) {
      m.box(x + j * 2.74, h + 0.43, z + t * 1.13, 2.63, 0.13, 2.68, '#6c969e', 0, 0, t * 0.42)
      m.box(x + j * 2.74 + 1.36, h + 0.476, z + t * 1.13, 0.122, 0.17, 2.79, limestone, 0, 0, t * 0.42)
    }
  m.box(x, h - 0.23, z, w, 0.4, d, '#a7a199')
  cornice(m, x, z, w, d, 38.39)
  cornice(m, x, z, w, d, h)
  for (const a of [-12, -9, -6, -3, 0, 3, 6, 9, 12]) {
    m.box(x + a, 6.57, f + 0.21, 0.42, 13.14, 0.52, limestone)
  }
  m.box(x, 4.06, f + 1.62, 23.32, 8.15, 3.22, base)
  m.footprint(x, f + 1.62, 23.32, 3.22, 8.15)
  const face = f + 3.23
  for (const t of [-1, 1])
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) m.opening(x + t * (4.96 + i * 2.55), face, j * 3.48 + 0.82, 2, 2.5, 0)
  doors(m, x, face, 7)
  m.wall(x, face + 0.02, 4.83, 7.9, 2.48, 0, 'glass', '#d2cfba', 6)
  for (const k of [-4, -2.21, 2.21, 4]) column(m, x + k * 1.91, face + 1.64, 0.16, 7.41, 0.34)
  m.box(x, 7.83, face + 1, 17, 0.61, 2.84, limestone)
  m.box(x, 8.18, face + 1, 17.4, 0.15, 3.05, moulding)
  m.sign(x, 4.14, face + 0.15, '逸夫教学楼', 5.31, 0.91, 0, '#7e4039')
}
