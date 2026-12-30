import { gatewayBays } from '../campus/forecourts'
import { type Model, pattern, pi } from './model'
import { slabs } from './paving'
import { courtyard } from './courtyard'

// A16, B01–02 and P33. Repeated in world units so the joints stay crisp
// when walking under the arcades. The cream strips are flush with the brick.
export function teachingCourts(m: Model) {
  const tile = m.tile('class-pavers', () =>
    pattern(512, 512, (c) => {
      if (m.soft) return slabs(c, 3, 4, 'granite')
      c.fillStyle = '#847565'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 16; j++) {
          const x = i * 64,
            y = j * 32
          const v = 181 + ((i * j + 71 * i + j * 43) % 19)
          c.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 9) + ')'
          c.fillRect(x + 1, y + 1, 63, 31)
          c.fillStyle = '#e6dcc8'
          c.fillRect(x + 1, y + 1, 62, 1)
          for (let k = 0; k < 35; k++) {
            c.fillStyle = k % 2 ? '#88736138' : '#ffeec037'
            c.fillRect(x + ((i * 293 + k * 19) % 59) + 2, y + ((j * 71 + k * 23) % 28) + 2, 2, 1)
          }
        }
    }),
  )
  const pad = (x: number, z: number, w: number, d: number, col: string, y = 0.017) => {
    m.quad(
      tile,
      [
        [x, y, z + d],
        [x + w, y, z + d],
        [x + w, y, z],
        [x, y, z],
      ],
      col,
      w / 5.76,
      d / 5.76,
    )
  }
  const edge = (
    x: number,
    z: number,
    w: number,
    d: number,
    c = '#e4d2b7',
    key: 'solid' | 'paving-inlay' = 'paving-inlay',
    y = 0.037,
  ) => {
    m.quad(
      key,
      [
        [x, y, z + d],
        [x + w, y, z + d],
        [x + w, y, z],
        [x, y, z],
      ],
      c,
    )
  }
  for (const s of [-1, 1]) {
    pad(s * 115 - 27, 75, 54, 35, '#fff2dd')
    pad(s * 116 - 26, 122, 52, 19.5, '#ddd1c7')
    if (m.finishMaps?.school) pad(s * 80.5 - 9.5, 121, 19, 5.1, '#ddd1c7', 0.019)
    pad(s * 77.6 - 10.4, 57, 20.8, 64, '#edb6a4')
    pad(s * 77 - 3, 57, 6, 31, '#b8a09d', 0.023)
    pad(s * 88 - 2.16, 63, 4.32, 58, '#e4d5c2', 0.026)
    pad(s * 102 - 12, 96, 24, 7, '#e5cfbc', 0.024)
    for (const z of [75, 109.6]) edge(s * 115 - 27, z, 54, 0.38, '#ab8372')
    for (const x of [90.16, 141.64]) edge(s * x - 0.15, 75.45, 0.31, 34, '#ab8372')
    for (const z of [95.57, 103.21]) edge(s * 91.3 - 22.7, z, 45.4, 0.23)
    // P19, P33. Marked bays stay outside the clear width of the central opening.
    for (let j = 0; j < 5; j++) edge(s * (68.8 + j * 4.09) - 0.06, 104.14, 0.12, 5.23, '#eee3d4')
    for (const z of [104.08, 109.34]) edge(s * 76.98 - 8.24, z, 16.48, 0.12, '#eee3d4')
    for (const x of [93.4, 138.76])
      for (const z of [81, 104]) {
        const u = x * s
        edge(u - 0.38, z - 0.23, 0.76, 0.46, '#79716c', 'solid')
        for (let j = 0; j < 12; j++) edge(u - 0.334 + 0.058 * j, z - 0.173, 0.023, 0.35, '#47464a', 'solid', 0.043)
      }
  }
  for (const { x, z } of gatewayBays) {
    for (const k of [-1, 1]) {
      edge(x - 2.55, z + k * 1.46 - 0.056, 5.1, 0.112)
      edge(x + k * 2.49 - 0.055, z - 1.46, 0.11, 2.92)
    }
  }
  pad(88, -46.99, 44, 49.99, '#e9d7c3')
  pad(74, -24.68, 14, 10.18, '#c8b8aa')
  pad(88, -22.41, 29, 5.31, '#f6e7d5', 0.026)
  pad(111.69, -47, 5.31, 24.61, '#f6e7d5', 0.027)
  for (const z of [-22.44, -17.12]) edge(74, z, 37.66, 0.14, '#a68574')
  for (const x of [111.58, 116.96]) edge(x, -47, 0.14, 24.51, '#a68574')
  if (m.soft) courtyard(m)
  // Narrow tree pits ringed in pale stone. Their positions in A16 and
  // B01 are approximate, the planting stays clear of the entrance paths.
  for (const [x, z] of courtTrees) {
    m.box(x, 0.05, z, 3.42, 0.11, 3.42, '#676535')
    for (const k of [-1, 1]) {
      m.pavingBlock(x + 1.67 * k, 0.115, z, 0.16, 0.23, 3.5, '#d5bfab')
      m.pavingBlock(x, 0.115, z + 1.67 * k, 3.21, 0.23, 0.16, '#d5bfab')
      if (m.soft) {
        m.round(x + 1.54 * k, 0.28, z, 0.39, 0.38, 3.48, '#f1c399')
        m.round(x, 0.28, z + 1.54 * k, 2.89, 0.38, 0.39, '#f1c399')
        for (const off of [-0.09, 0.09]) m.box(x, 0.517, z + 1.54 * k + off, 2.73, 0.128, 0.163, '#ad6746')
      }
    }
    for (let i = 0; i < 14; i++) {
      const a = (i * pi) / 7
      m.shrub(
        x + 1.16 * Math.sin(a),
        0.42,
        z + 1.16 * Math.cos(a),
        0.52,
        0.42,
        0.51,
        i % 3 ? '#68863f' : '#798f41',
        true,
        2 * a,
      )
    }
    m.obstacles.push({ x, z, w: 3.5, d: 3.5, h: 0.79 })
  }
}
export const courtTrees = [
  [124, -39, 1.46],
  [-105, 130, 0.97],
  [-115, 129, 0.89],
  [-134, 130, 1.18],
  [105, 130, 0.96],
  [127, 130, 0.94],
  [137, 130, 1.02],
]
