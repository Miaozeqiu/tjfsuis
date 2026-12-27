import { type Model } from '../binhai3d/model'
import { neighbours, type Neighbour } from '../campus/cityContext'
import { X, Z, unit } from './projection'

import { facade } from '../binhai3d/district'

export function skyline(m: Model) {
  const finishes = [0, 1, 2].map((n) => facade(m, n))
  function block(
    x: number,
    z: number,
    w: number,
    d: number,
    n: number,
    type: number,
    roof: Neighbour[5],
    near: boolean,
  ) {
    const h = n * (type === 2 ? 3.34 : 3.03) + 0.46
    if (near) m.obstacles.push({ x, z, w, d, h })
    m.walls(x, z, w, d, 0, h, finishes[type], '#ffffff', 3.5 * 4, n / 3)
    m.box(x, 0.48, z, w + 0.26, 0.95, d + 0.26, '#968370')
    m.box(x, h, z, w + 0.63, 0.42, d + 0.63, '#dfd3bf')
    if (roof === 'tile') {
      m.roof(x, z, w + 0.78, d + 0.81, h + 0.19, Math.min(3.46, d * 0.27), 0.38, '#c5b3a5')
      for (const s of [-1, 1]) m.box(x + s * w * 0.27, h + 2.7, z, 1.2, 3.63, 1.19, '#966758')
    } else {
      m.box(x, h + 0.26, z, w - 0.25, 0.38, d - 0.25, '#857870')
      m.box(x + w * 0.24, h + 1.27, z, w * 0.21, 2.14, d * 0.4, '#c5b19c')
      if (roof === 'slab') {
        const turns = w > d
        const length = Math.max(w, d),
          count = Math.round(length / 14)
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) / count - 0.5) * length
          const a = x + (turns ? u : w / 2),
            b = z + (turns ? d / 2 : u)
          m.box(a, h / 2, b, turns ? 2.12 : 1.33, h + 0.37, turns ? 1.33 : 2.12, '#ceb9a4')
          if (near)
            for (let j = 1; j < n; j++) {
              m.box(
                x + (turns ? u : 0),
                3.03 * j,
                z + (turns ? 0 : u),
                turns ? length / count - 0.05 : w + 0.38,
                0.14,
                turns ? d + 0.38 : length / count - 0.05,
                '#e5d4bc',
              )
            }
        }
      }
    }
    if (type === 2) {
      for (const s of [-1, 1]) m.box(x + s * w * 0.418, h / 2, z, 1.84, h + 1.18, d + 0.7, '#e2dbcc')
      m.box(x, h + 1.94, z, 0.57 * w, 3.9, 0.71 * d, '#aba79e')
      m.box(x, h + 3.99, z, 0.63 * w, 0.34, 0.77 * d, '#d0cbbc')
    }
  }
  for (const [i, j, w, d, n, kind] of neighbours)
    block(X(i), Z(j), w * unit, d * unit, n, kind === 'tile' ? 0 : 1, kind, true)

  // M19: lower tiled roofs along the street line, apartment clusters and
  // a blue-grey skyline behind. These are scenic masses, not surveyed lots.
  let seed = 135
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 16; k++) {
      const x = -239 + k * 33
      const center = side < 0 ? -447 : -30
      const z = center + (rand() - 0.5) * 9
      const kind = side < 0 || k % 4 === 0 ? 'tile' : 'flat'
      block(x, z, 21 + rand() * 8, 14 + rand() * 5, 2 + Math.floor(rand() * 2), k % 2, kind, false)
      if (side === 1 && k > 5) {
        m.box(x, 1.88, z - 9.61, 20.4, 3.68, 2.72, '#515761')
        m.box(x, 3.56, z - 11.04, 20.8, 0.74, 1.37, k % 2 ? '#843b30' : '#466464')
      }
    }
    for (let k = 0; k < 12; k++) {
      const z = -433 + k * 33
      block(
        10 + side * (245 + rand() * 8),
        z,
        18,
        25 + rand() * 4,
        3 + Math.floor(rand() * 3),
        k % 2,
        k % 3 === 1 ? 'tile' : 'slab',
        false,
      )
    }
  }
  for (let k = 0; k < 8; k++) {
    const angle = k * piQuarter + 0.25
    for (let j = 0; j < 18; j++) {
      const a = angle + (j % 6) * 0.109,
        r = 364 + Math.floor(j / 6) * 131 + rand() * 56
      const x = 10 + Math.cos(a) * r,
        z = -240 + Math.sin(a) * r
      const type = j > 7 && k % 3 !== 2 ? 2 : 1
      const n = type === 2 ? 13 + Math.floor(rand() * 24) : 5 + Math.floor(rand() * 9)
      block(x, z, 19 + rand() * 13, 16 + rand() * 11, n, type, 'slab', false)
    }
  }
}
const piQuarter = Math.PI / 4
