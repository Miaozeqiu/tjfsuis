import { basin, shadeAt, shadeHouse, stones } from '../campus/boyu'
import { type Model, pi } from './model'

const stone = '#e3c9a4',
  light = '#f7eddb',
  dark = '#644335',
  oak = '#885439'

export function boyuSquare(m: Model) {
  const { x, z } = basin
  const old = m.boxBatch
  const photo = m.finishMaps?.boyu
  if (photo) m.boxBatch = 'pergola'
  for (let i = 0; i <= 60; i++) {
    const c = shadeAt(i)
    // Boards sit across the two longer, curved carriers.
    m.box(c.x, 3.97, c.z, 0.186, 0.17, 4.64, i % 4 === 1 ? '#996044' : oak, -c.a)
    for (const r of [-1.58, 1.58]) {
      const { x: u, z: v, a } = shadeAt(i, r)
      m.box(u, 3.71, v, 0.76, 0.31, 0.26, dark, -a)
      if (i % 6 !== 0) continue
      m.box(u, 1.78, v, 0.38, 3.56, 0.38, light, -a)
      m.box(u, 0.48, v, 0.6, 0.96, 0.59, '#b9a499', -a)
      m.box(u, 3.43, v, 0.47, 0.24, 0.96, oak, -a)
      m.obstacles.push({ x: u, z: v, w: 0.61, d: 0.59, h: 3.72 })
    }
    if ((i < 9 || i > 50) && i % 2 === 0) {
      const { x: u, z: v } = shadeAt(i, 1.69)
      for (let j = 0; j < 5; j++) {
        const h = 0.65 + 0.68 * j
        m.shrub(
          u + 0.4 * m.rand(),
          h,
          v,
          0.87,
          0.81,
          0.5,
          m.daylight ? (j % 2 ? '#406e36' : '#71913c') : '#a56d42',
          true,
        )
      }
    }
  }
  if (photo) photo(m)
  else {
    for (let i = 0; i < 72; i++) {
      const a = (i * pi) / 36
      const ring = (r: number, y: number, w: number, h: number, c: string) =>
        m.box(x + r * Math.cos(a), y, z + r * Math.sin(a), w, h, r * 0.089, c, -a)
      ring(8.76, 0.16, 0.59, 0.34, '#bdab99')
      ring(8.77, 0.36, 0.64, 0.09, light)
      ring(9.28, 0.018, 0.36, 0.052, '#a58e75')
      if ((i + 3) % 18 > 6) {
        ring(10.32, 0.21, 0.36, 0.42, '#a99376')
        ring(10.32, 0.49, 0.48, 0.15, stone)
      }
    }
    for (const { x: u, z: v, r } of stones) {
      m.pole(u, 0.156, v, r, 0.312, '#8f7364')
      m.pole(u, 0.332, v, r + 0.04, 0.069, stone)
    }
  }
  for (const side of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      const u = x + 14.48 * side,
        v = z + 7.5 + j * 3.62
      m.box(u, 0.54, v, 0.69, 0.16, 3.26, oak)
      m.box(u + 0.31 * side, 0.84, v, 0.144, 0.59, 3.26, dark)
      for (const a of [-1, 1]) m.box(u, 0.24, v + 1.24 * a, 0.66, 0.48, 0.23, stone)
      m.obstacles.push({ x: u, z: v, w: 0.73, d: 3.3, h: 1.09 })
    }
  m.boxBatch = old
}

export function squareBuilding(m: Model) {
  // M04 shows a pair of small rooms by the residential entrance.
  // The low red corner and the adjacent lighter roof are visible on A20.
  const { x, z, w, d } = shadeHouse
  m.footprint(x, z, w, d, 4.33)
  for (const s of [-1, 1]) {
    const v = z + (s * d) / 4,
      h = s > 0 ? 3.52 : 4.12,
      col = s === 1 ? '#d9ccab' : '#a64c3d'
    m.box(x, h / 2, v, w, h, d / 2, col)
    m.box(x, 0.35, v, w + 0.04, 0.71, d / 2 + 0.06, '#866e5c')
    m.box(x, h, v, w + 0.44, 0.21, d / 2 + 0.16, light)
    m.box(x, h + 0.091, v, w - 0.22, 0.156, d / 2 - 0.45, s > 0 ? '#597888' : '#60595c')
    m.opening(x, z + s * (d / 2 + 0.04), 0.89, w - 2.02, 1.74, s === 1 ? 0 : pi, 0, 5)
    for (const k of [-1, 1]) {
      const u = x + k * (w / 2 + 0.02)
      m.box(u, 1.21, v - 0.99, 0.14, 2.47, 1.35, dark)
      m.opening(u + 0.08 * k, v - 0.99, 0.23, 1.12, 2.03, (k * pi) / 2, 0, 2)
      m.opening(u, v + 1.06, 0.92, 2.1, 1.44, (k * pi) / 2, 0, 3)
      m.box(u + 0.49 * k, 2.76, v, 1.24, 0.18, d / 2 - 0.47, '#42617a')
    }
  }
}
