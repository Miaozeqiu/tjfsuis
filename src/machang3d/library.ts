import { type Model, pi } from '../binhai3d/model'
import { brick, column, cornice, limestone, pediment, shade, steps } from './architecture'
import { X, Z } from './layout'

// M10 and M19 from opposite directions. A is the taller block with a
// rooftop plant room. B has a lower long roof and projecting end returns.
function porch(m: Model, x: number, f: number, main: boolean) {
  const edge = f - 2.41
  m.wall(x, f - 0.063, 0.56, 5.66, 3.32, pi, 'entrance', '#3c3431', 4)
  for (const i of [-2, -1, 0, 1, 2]) m.box(x + i * 1.39, 2.18, f - 0.141, 0.093, 3.27, 0.18, limestone)
  m.box(x, 3.26, f - 0.15, 5.89, 0.141, 0.213, limestone)
  steps(m, x, f, -1, 7, 3)
  for (const s of [-1, 1]) {
    column(m, x + s * 3.51, edge, 0.19, 3.67, 0.34)
    m.box(x + s * 3.51, 4.34, f - 1.31, 0.61, 0.84, 2.94, shade)
  }
  m.box(x, 4.23, f - 1.25, 8.53, 0.92, 3.04, '#a99c87')
  pediment(m, x, edge - 0.21, 4.73, 8.34, 1.56, -1, '#d3c8b1')
  m.sign(x, 4.17, edge - 0.41, 'LIBRARY', 4.91, 0.77, pi, '', '#ffe2a2')
  m.sign(x, 5.15, edge - 0.34, main ? '图 书 馆' : '图书馆 B 区', 3.41, 0.82, pi, '', '#fae0a4')
  m.obstacles.push({ x, z: f - 1.51, w: 8.28, d: 2.82, h: 5.81 })
}
function aBlock(m: Model) {
  const x = X(51),
    z = Z(53.17),
    w = 21.53,
    d = 14.63,
    f = z - d / 2,
    h = 23.38
  m.footprint(x, z, w, d, h)
  m.walls(x, z, w, d, 0, 3.76, 'stone', '#beb8ab', 5, 1)
  brick(m, x, z, w, d, 3.76, h - 3.76, '#9f7052')
  cornice(m, x, z, w, d, h, false)
  m.box(x, h - 0.16, z, w, 0.22, d, '#af9681')
  for (const s of [-1, 1]) {
    const b = z + (s * d) / 2
    m.box(x, h + 0.46, b, w + 0.28, 1.19, 0.41, limestone)
    m.box(x + (s * w) / 2, h + 0.46, z, 0.41, 1.19, d + 0.25, limestone)
    for (let i = -3; i <= 3; i++) {
      const a = x + i * 2.95
      if (s === 1 || Math.abs(i) > 1) m.opening(a, b, 0.86, 1.71, 2.28, s === 1 ? 0 : pi, 0, 3, 0.69)
      for (let j = 0; j < 6; j++) {
        if (s === -1 && Math.abs(i) < 2 && j === 0) continue
        m.opening(a, b, 4.56 + j * 3.04, 1.54, 1.76, s === 1 ? 0 : pi, 0, 3, 0.77)
      }
      m.box(a, h + 0.39, b + s * 0.23, 1.43, 0.251, 0.17, '#b1a28d')
    }
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 6; j++) {
        const windowWidth = i === 0 ? 2.42 : 1.21
        m.opening(
          x + (s * w) / 2,
          z + i * 2.69,
          (i === 0 ? 3.82 : 4.49) + j * 3.04,
          windowWidth,
          1.68,
          (s * pi) / 2,
          0,
          i === 0 ? 4 : 2,
        )
      }
    m.pole(x + s * 10.34, 11.85, f - 0.13, 0.079, 23.21, '#746e5f')
  }
  m.box(x, 3.91, z, w + 0.55, 0.39, d + 0.53, limestone)
  m.box(x, 21.17, z, w + 0.21, 0.132, d + 0.22, shade)
  m.box(x - 4, h + 1.58, z + 0.34, 6.24, 3.17, 5.93, '#f0ded0')
  m.box(x - 4, h + 3.24, z + 0.34, 6.67, 0.21, 6.24, shade)
  for (let i = 0; i < 5; i++) m.box(x - 4, h + 0.83 + i * 0.23, z - 2.64, 3.51, 0.12, 0.26, '#7d6e61')
  m.disk(x + w * 0.34, h - 2.88, z + d / 2 + 0.11, 0.57, '#434895')
  m.sign(x + w * 0.34, h - 2.88, z + d / 2 + 0.2, '10', 0.78, 0.68, 0, '', '#ffedbb')
  porch(m, x, f, true)
}
function bBlock(m: Model) {
  const x = X(33),
    z = Z(53.4),
    d = 12.14,
    h = 12.65,
    w = 37.81
  function block(a: number, b: number, len: number, depth: number) {
    m.footprint(a, b, len, depth, h + 2.06)
    m.walls(a, b, len, depth, 0, 0.97, 'stone', '#c1ac99', 6, 0.4)
    brick(m, a, b, len, depth, 0.97, h - 0.97, '#bd8054')
    cornice(m, a, b, len, depth, h, false)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) m.box(a, 1.05 + i * 3.84, b + (s * depth) / 2, len, 0.18, 0.26, '#cfb699')
      m.box(a + s * (len / 2 - 0.26), h * 0.5, b - s * (depth / 2 - 0.23), 0.72, h, 0.63, limestone)
    }
  }
  block(x, z, w, d)
  for (const s of [-1, 1]) {
    const a = z + s * (d / 2 + 0.41)
    for (let i = 0; i < 68; i++) {
      const u = x - w / 2 + (i * w) / 68,
        v = u + w / 68
      m.quad(
        'solid',
        [
          [u, h, a],
          [v, h, a],
          [v, h + 2.56, z],
          [u, h + 2.56, z],
        ],
        i % 3 ? '#9c9c94' : '#969790',
      )
    }
  }
  m.box(x, h + 2.57, z, w, 0.21, 0.29, '#7e827e')
  for (const s of [-1, 1]) {
    const a = x + s * (w / 2 + 4.07),
      depth = 17.92
    block(a, z, 8.17, depth)
    // Grey sheet metal on the gabled end bays.
    const u = a - 4.5,
      v = a + 4.5
    for (const k of [-1, 1]) {
      const b = z + k * (depth / 2 + 0.33)
      m.quad(
        'solid',
        [
          [u, h, b],
          [v, h, b],
          [a, h + 2.7, b],
          [a, h + 2.7, b],
        ],
        '#9e9d92',
      )
      m.quad(
        'solid',
        [
          [a + k * 4.5, h, z + depth / 2 + 0.4],
          [a + k * 4.5, h, z - depth / 2 - 0.4],
          [a, h + 2.71, z - depth / 2 - 0.4],
          [a, h + 2.71, z + depth / 2 + 0.4],
        ],
        '#9c9a91',
      )
      m.box(a, h, b, 8.8, 0.27, 0.41, limestone)
      for (const i of [-1, 1]) m.box(a + i * 4.05, h / 2, b, 0.51, h, 0.48, limestone)
      for (const i of [-1, 0, 1])
        for (const y of [2, 5.81, 9.64])
          m.opening(a + i * 1.83, z + (k * depth) / 2, y, 1.53, 1.79, k === 1 ? 0 : pi, 0, 3)
    }
    for (let j = -2; j <= 2; j++)
      for (const y of [2, 5.81, 9.64]) m.opening(a + s * 4.087, z + j * 3.26, y, 1.91, 1.85, (s * pi) / 2)
    for (let j = -6; j <= 6; j++)
      for (const y of [2, 5.81, 9.64]) {
        if (s < 0 && Math.abs(j) <= 1 && y === 2) continue
        m.opening(x + j * 2.77, z + (s * d) / 2, y, 1.77, 1.95, s === 1 ? 0 : pi, 0, 3)
      }
  }
  porch(m, x, z - d / 2, false)
}
export function library(m: Model) {
  aBlock(m)
  bBlock(m)
}
