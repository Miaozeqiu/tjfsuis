import { type Model, pi } from '../binhai3d/model'
import { X, Z } from './layout'
import { brick, column, cornice, limestone, moulding, steps, stoneArch } from './architecture'

// M46, TFSU's page for international residents. Lower arched glazing,
// ten rows of individual rooms and a tall, white-framed attic storey.
export function exchange(m: Model) {
  const x = X(33),
    z = Z(66.5),
    w = 47.99,
    d = 12.31,
    f = z + d / 2
  const top = 42.31,
    ledge = 36.39,
    plinth = 6.97
  m.footprint(x, z, w, d, top)
  m.walls(x, z, w, d, 0.12, plinth, 'stone', '#c2bdc9', 12, 3.4)
  brick(m, x, z, w, d, plinth, top - plinth, '#a34943')
  m.box(x, top - 0.18, z, w, 0.4, d, '#b6afa6')
  cornice(m, x, z, w, d, top)
  cornice(m, x, z, w, d, ledge, false)
  cornice(m, x, z, w, d, plinth, false)
  m.box(x, 0.42, z, w + 0.24, 0.73, d + 0.24, '#917f7d')
  for (const s of [-1, 1]) {
    const face = z + (s * d) / 2,
      yaw = s > 0 ? 0 : pi
    for (let i = -10; i <= 10; i++) {
      const a = x + 2.21 * i
      for (let j = 0; j < 10; j++) m.opening(a, face, 7.32 + j * 2.85, 1.13, 1.71, yaw, 0, 2, 0.71)
      m.box(a - 0.97, 21.54, face + s * 0.075, 0.32, 28.84, 0.21, '#9c443d')
    }
    for (let i = -6; i <= 6; i++) {
      const a = x + 3.56 * i
      m.opening(a, face, 37.11, 2.53, 4.07, yaw, 0, 4)
      m.box(a - 1.7, 39.03, face + s * 0.09, 0.19, 5.29, 0.28, '#eccfbb')
      for (let j = 0; j < 2; j++) m.box(a, 38.44 + j * 1.36, face + s * 0.08, 2.65, 0.102, 0.144, limestone)
    }
    for (let k = 1; k < 10; k++) m.box(x, 7.11 + k * 2.85, face + s * 0.035, w, 0.083, 0.147, '#ce8173')
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) <= 1 && s > 0) continue
      const a = x + i * 4.21
      stoneArch(m, a, face, 0.96, 3.52, 5.12, s, 4)
      m.box(a, 4.21, face + s * 0.12, 3.51, 0.13, 0.23, limestone)
    }
    const a = x + (s * w) / 2
    for (let j = 0; j < 10; j++) {
      m.opening(a, z, 7.31 + j * 2.85, 1.73, 1.76, (s * pi) / 2, 0, 3, 0.71)
      m.box(a, 7.18 + j * 2.85, z, 0.16, d * 0.006, d, '#cd8079')
    }
    m.box(a, 39.16, z, 0.33, 5.44, 2.83, moulding)
    for (const y of [36.76, 39.39]) m.opening(a + s * 0.18, z, y, 1.39, 2.07, (s * pi) / 2, 0, 2)
  }
  for (const [i, t] of [...'国际交流中心'].entries())
    m.sign(x + w / 2 + 0.13, 33.62 - i * 2.4, z + 3.49, t, 1.96, 1.91, pi / 2, '', '#ffe7a7')
  m.box(x, 39.17, f + 0.29, 11.31, 5.97, 0.71, '#9e4840')
  for (let j = -1; j <= 1; j++) m.opening(x + j * 3.47, f + 0.66, 37.14, 2.4, 4.17, 0)
  cornice(m, x, f + 0.41, 11.66, 1.2, 42.71)
  m.wall(x, f + 0.033, 0.58, 10.21, 4.31, 0, 'entrance', '#5c4642', 8)
  for (const i of [-4, -2, 0, 2, 4]) m.box(x + 1.18 * i, 2.66, f + 0.114, 0.124, 4.37, 0.223, moulding)
  for (const k of [-1, 1]) column(m, x + k * 5.24, f + 1.88, 0.16, 4.76, 0.28)
  m.box(x, 4.98, f + 1.06, 11.65, 0.41, 2.89, limestone)
  m.sign(x, 5.2, f + 2.56, '国际交流中心', 6.48, 1, 0, '#7d4639')
  steps(m, x, f, 1, 10.1, 3)
}
