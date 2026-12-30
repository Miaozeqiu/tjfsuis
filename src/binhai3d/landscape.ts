import { roads } from './roads'
import { distantCrown } from './grove'
import { ridgeHeight, summit, lakeScenery } from './linchao'
import * as T from 'three'
import { seaHill, outer } from '../campus/binhaiPlan'
import { carriageways } from '../campus/perimeter'
import { facade, backgroundBlock } from './district'
import { type Model, pi, pattern, type XYZ } from './model'

// Distant silhouettes follow the land use visible in A03, A07, A14,
// A21 and B01/B04. Outside the fence, no addresses or collision geometry.
export function landscape(m: Model) {
  // The outer belts are decorative and have no collision body. Exclude
  // each crown's full radius from the approach roads, including bends.
  const spans = roads.flatMap(({ points, w }) =>
    points.slice(1).map(([u, v], i) => {
      const [a, b] = points[i],
        dx = u - a,
        dz = v - b
      return { a, b, dx, dz, inv: 1 / (dx * dx + dz * dz || 1), half: w * 0.5 }
    }),
  )
  const finishes = [0, 1, 2].map((n) => facade(m, n))
  const foliage: number[][] = []
  function grove(x: number, z: number, r = 5, y = 0) {
    // The two white bridge landings interrupt the outer tree belts.
    if (Math.abs(x + 391) < 10 && z > 20 && z < 77) return
    if (Math.abs(x + 671) < 9 && z < -340 && z > -394) return
    const i = Math.floor(m.rand() * 5)
    const h = r * (0.85 + m.rand() * 0.45)
    if (
      x > -277 &&
      x < 310 &&
      z > -763 &&
      z < 300 &&
      spans.some(({ a, b, dx, dz, inv, half }) => {
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) * inv))
        return (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2 < (half + r * 1.24 + 0.48) ** 2
      })
    )
      return
    foliage.push([x, y + r * 0.81, z, r * 1.18, h, r, i])
  }
  function belt(x: number, z: number, u: number, v: number, r: number) {
    const n = Math.ceil(Math.hypot(u - x, v - z) / (1.52 * r))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      grove(
        x + (u - x) * t + (m.rand() - 0.5) * r,
        z + (v - z) * t + (m.rand() - 0.5) * r,
        r * (0.87 + 0.32 * m.rand()),
      )
    }
  }
  function band(x: number, z: number, u: number, v: number, w: number, c: string, y = 0.054, key = 'paving-inlay') {
    const scale = (w * 0.5) / Math.hypot(u - x, v - z)
    const a = (v - z) * scale,
      b = (x - u) * scale
    m.quad(
      key,
      [
        [x + a, y, z + b],
        [x - a, y, z - b],
        [u - a, y, v - b],
        [u + a, y, v + b],
      ],
      c,
    )
  }
  function rectangle(x: number, z: number, w: number, d: number, c: string, y = 0.054, key = 'paving-inlay') {
    band(x - w / 2, z, x + w / 2, z, d, c, y, key)
  }

  // A03 and A23: the wooded island beyond the narrow, tree-lined bank.
  // Use a smooth asymmetric ridge and keep vegetation inside the shoreline.
  const ctx = document.createElement('canvas').getContext('2d')!
  const hill = new Path2D(seaHill)
  const westLake = new Path2D(outer)
  // A pale retaining wall and perimeter walk separate the dark crowns
  // from the water. Keep each path continuous around its curved bank.
  function shoreWalk(path: string, inner: boolean) {
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    curve.setAttribute('d', path)
    const length = curve.getTotalLength(),
      count = Math.round(length / 4.3)
    let from = curve.getPointAtLength(0)
    for (let i = 1; i <= count; i++) {
      const to = curve.getPointAtLength((length * i) / count)
      const x = from.x,
        z = from.y,
        dx = to.x - x,
        dz = to.y - z
      const d = Math.hypot(dx, dz)
      if (d > 0.1) {
        const sign = ctx.isPointInPath(inner ? hill : westLake, x + dz / d, z - dx / d) === inner ? 1 : -1
        const u = (sign * dz) / d,
          v = (-sign * dx) / d
        const segment = (offset: number, w: number, color: string, y: number) => {
          band(
            x + u * offset - dx * 0.07,
            z + v * offset - dz * 0.07,
            to.x + u * offset + dx * 0.07,
            to.y + v * offset + dz * 0.07,
            w,
            color,
            y,
          )
        }
        segment(1.93, 3.65, '#d1bc99', 0.18)
        if (!inner) {
          segment(2.61, 1.83, '#ba5944', 0.197)
          segment(1.71, 0.13, '#f0d59c', 0.202)
          if (i % 7 === 2 && x < -250) {
            const lx = x + u * 4.17,
              lz = z + v * 4.17
            if (m.soft) m.streetlight('shore', lx, lz)
            else {
              m.pole(lx, 2.08, lz, 0.11, 4.19, '#56574c')
              m.oval(lx, 4.32, lz, 0.39, 0.63, 0.39, '#f7e5b9', false, 0)
            }
          }
        }
        segment(0.18, 0.64, '#ebe0c4', 0.23)
        if (inner)
          m.wall(x + dx * 0.5, z + dz * 0.5, 0, d + 0.32, 0.92, -Math.atan2(dz, dx), 'solid', '#e6d4b3')
      }
      from = to
    }
  }
  shoreWalk(seaHill, true)
  shoreWalk(outer, false)
  const point = (x: number, z: number): XYZ => [x, ridgeHeight(x, z) + 0.094, z]
  for (let x = -720; x < -354; x += 8)
    for (let z = -282; z < 16; z += 8) {
      if (ridgeHeight(x, z) < 0.05) continue
      m.quad('solid', [point(x, z), point(x, z + 8), point(x + 8, z + 8), point(x + 8, z)], '#587446')
    }
  for (let i = 0; i < 3640; i++) {
    const x = -790 + 465 * m.rand(),
      z = -285 + 310 * m.rand()
    if (
      summit(x, z) > 10 &&
      !(Math.abs(x + 671) < 4 && z < -226) &&
      ctx.isPointInPath(hill, x, z) &&
      [-1, 1].every((s) => ctx.isPointInPath(hill, x + s * 11, z) && ctx.isPointInPath(hill, x, z + s * 11))
    )
      grove(x, z, (4.4 + 4.6 * m.rand()) * Math.min(1, 0.28 + (summit(x, z) - 10) / 49), ridgeHeight(x, z))
  }
  lakeScenery(m)
  m.box(-363, 2.73, -49, 18, 5.56, 45, '#cbb18d')
  m.roof(-363, -49, 21, 49, 5.55, 4.32, 0.38, '#c68571')
  for (const [x, z, u, v, r] of [
    [-199, 53, -202, -159, 4.9],
    [-214, -209, -214, -355, 4.6],
    [-214, -364, -202, -451, 4.8],
    [-223, -457, -368, -527, 7],
    [-299, 65, -347, 33, 5],
    [-392, 30, -506, 80, 6],
    [-535, 93, -725, 155, 7],
    [-435, -532, -599, -467, 8],
    [-598, -472, -656, -390, 7],
    [-676, -375, -968, -350, 8],
    [-1038, -319, -1147, -125, 8],
    [-1054, 108, -907, 153, 8],
  ])
    belt(x, z, u, v, r)

  // Continue both streets across the atlas seams. A narrow strip of
  // pavement beneath the join also hides the small change of elevation.
  function extend(x: number, z: number, u: number, v: number, w: number) {
    band(x, z, u, v, w + 5.81, '#c6aa92', 0.076)
    band(x, z, u, v, w, '#656d73', 0.11)
    const length = Math.hypot(u - x, v - z),
      dx = (u - x) / length,
      dz = (v - z) / length
    for (const off of w > 16 ? [-6.7, -3.35, 0, 3.35, 6.7] : w > 10 ? [-3.5, 0, 3.5] : []) {
      for (let t = 2; t < length - 5; t += 10) {
        const a = x + dx * t - dz * off,
          b = z + dz * t + dx * off
        band(a, b, a + 4 * dx, b + 4 * dz, 0.184, w > 16 && !off ? '#efcc76' : '#f7efdd', 0.148)
      }
    }
  }
  for (const [z, w] of carriageways) {
    extend(-256, z, -1400, z, w)
    extend(284, z, 1100, z, w)
  }
  extend(265, 274, 277, 1050, 21)
  extend(102.62, -746, -98, -1280, 21)
  for (const [x, u] of [
    [-1320, -253],
    [298, 1072],
  ]) {
    belt(x, 237, u, 237, 6)
    belt(x, 192, u, 192, 4)
  }
  belt(-595, 279, 250, 279, 4.8)
  belt(290, 282, 733, 282, 5.1)
  belt(235, -82, 239, 185, 4.5)
  belt(214, -375, 247, -111, 4.2)
  // Leave the old north gate approach clear. The diagonal belt used to
  // cut across the gate and across the end of the road to the parcel station.
  belt(116, -667, 176, -509, 4.3)
  belt(246, -418, 275, -106, 4.8)
  belt(282, -76, 289, 177, 5.1)
  belt(144, -739, 233, -518, 5.9)
  belt(-259, -575, 42, -696, 5.1)
  belt(-246, -622, -532, -622, 5.4)
  belt(-247, -660, -296, -802, 5.8)
  belt(-166, -844, -52, -887, 4.5)
  belt(-1, -722, 9, -816, 4.9)
  band(-221, -626, 57, -727, 6.5, '#818278', 0.115)
  band(-221, -626, -305, -860, 6.5, '#818278', 0.115)
  band(57, -727, 6, -887, 6.5, '#818278', 0.115)
  band(-305, -860, -965, -860, 9.5, '#818278', 0.115)
  for (let i = 0; i < 4; i++) {
    const u = -260 - 88 * i
    block(u, -560, 76, 20, i === 0 ? 3 : 5, i % 2)
  }
  belt(-224, -589, -217, -472, 5.3)
  belt(-248, 101, -240, 170, 6.1)

  // The second red oval in B04 is beyond the angled north fence.
  // A single ground tile keeps these courts out of the campus route graph.
  const sports = m.tile('north-field', () =>
    pattern(664, 736, (c) => {
      c.scale(4, 4)
      c.fillStyle = '#86a657'
      c.fillRect(0, 0, 166, 184)
      c.strokeStyle = '#ecddbf'
      c.lineWidth = 3.6
      c.strokeRect(2, 2, 162, 180)
      const oval = (r: number) => {
        c.beginPath()
        c.arc(113, 55, r, pi, 2 * pi)
        c.arc(113, 129, r, 0, pi)
        c.closePath()
      }
      c.fillStyle = '#bd5848'
      oval(48)
      c.fill()
      c.strokeStyle = '#efd4b9'
      c.lineWidth = 0.19
      for (let i = 0; i <= 8; i++) {
        oval(48 - 1.1 * i)
        c.stroke()
      }
      c.fillStyle = '#628b4b'
      c.fillRect(80, 40, 66, 104)
      c.lineWidth = 0.42
      c.strokeRect(82, 43, 62, 98)
      c.strokeRect(82, 92, 62, 0.18)
      for (const y of [43, 126]) c.strokeRect(94, y, 38, 15)
      c.beginPath()
      c.arc(113, 92, 9, 0, pi * 2)
      c.stroke()
      for (let j = 0; j < 8; j++) {
        const y = j * 20 + 11
        c.fillStyle = '#509798'
        c.fillRect(8, y, 45, 19)
        c.fillStyle = '#b7675d'
        c.fillRect(14, y + 2, 33, 15)
        c.strokeStyle = '#ebdfcd'
        c.strokeRect(14, y + 2, 33, 15)
        c.strokeRect(30.5, y + 2, 0.18, 15)
      }
    }),
  )
  const onTrack = (u: number, v: number): XYZ => [
    -73 + u * 0.936 + v * 0.352,
    0.106,
    -788 - u * 0.352 + v * 0.936,
  ]
  m.quad(sports, [onTrack(-113, 92), onTrack(53, 92), onTrack(53, -92), onTrack(-113, -92)], '#ffffff')
  for (let j = 0; j < 8; j++) {
    const [x, , z] = onTrack(-51 - j * 0.84, 1)
    m.box(x, 0.25 + j * 0.22, z, 0.88, 0.56 + j * 0.44, 46, j < 4 ? '#d6b78d' : '#c06b54', 0.36)
  }
  function block(x: number, z: number, w: number, d: number, n: number, k = 0, sloped = true) {
    const h = n * 3.29 + 0.45
    rectangle(x + 0.6, z + 1.1, w + 2, d + 3.1, '#717c52', 0.014, 'solid')
    if (m.soft) return backgroundBlock(m, x, z, w, d, n, k, sloped, finishes)
    m.walls(x, z, w, d, -0.09, h, finishes[k], '#fffdf8', 14, n / 3)
    if (sloped)
      m.roof(x, z, w + 0.65, d + 0.62, h - 0.1, Math.min(3.9, d * 0.19), 0.39, k ? '#dfbdac' : '#a59a99')
    else {
      rectangle(x, z, w + 0.29, d + 0.29, '#b4a69a', h, 'solid')
      rectangle(x, z, w - 1.2, d - 1.13, '#978d86', h + 0.09, 'solid')
    }
  }
  // Nearby campus roofs, stepped back from the shore.
  for (let i = 0; i < 4; i++) {
    block(-296 - i * 16, -640 - 43 * i, 79, 20, 6, i % 2)
    block(-391 - i * 16, -640 - 43 * i, 79, 20, 5, i % 2)
  }
  for (let i = 0; i < 9; i++) {
    const x = -965 + i * 69
    block(x, -604, 57, 21, 6 + (i % 3), i % 3)
    block(x, -685, 44, 23, 10 + (i % 6), 1, false)
  }
  for (let i = 0; i < 8; i++) block(-903 + i * 72, -787, 48, 21, 7 + (i % 3), i % 2)
  // G15: short rows of pale projecting gables and red-tiled terraces.
  for (let j = 0; j < 3; j++) {
    const z = -389 - 39 * j
    for (let k = 0; k < 6; k++) {
      const center = -1051 + k * 63
      m.walls(center, z, 55, 15, 0, 10.05, finishes[0], '#fff1dc', 15, 1)
      if (!m.soft) m.roof(center, z, 56.1, 16.1, 10.05, 4.16, 0.16)
      else m.roof(center, z, 56.1, 16.1, 10.05, 4.16, 0.16, '#e89982', 0, true)
      for (let i = -2; i <= 2; i++) {
        const x = center + 10.98 * i
        m.box(x, 5.1, z + 8, 6.56, 10.2, 3.6, '#f7eace')
        m.wall(x, z + 9.82, 0.33, 5.65, 9.42, 0, finishes[2], '#ffffff', 0.51, 1)
        for (const side of [-1, 1]) {
          m.box(x + side * 1.69, 11.83, z + 6, 5.22, 0.47, 8.61, '#f7e9cb', 0, -side * 0.74)
          m.box(x + side * 1.69, 12.1, z + 6, 5.32, 0.36, 8.66, '#aa4643', 0, -side * 0.74)
        }
        m.quad(
          'solid',
          [
            [x - 3.41, 10.13, z + 9.88],
            [x + 3.41, 10.13, z + 9.88],
            [x, 13.49, z + 9.88],
            [x, 13.49, z + 9.88],
          ],
          '#c1775b',
        )
        m.box(x, 11.42, z + 9.94, 1.16, 1.23, 0.22, '#54484a')
      }
    }
    band(-1086, z + 16, -705, z + 16, 6.2, '#83837c')
    belt(-1093, z + 22, -696, z + 22, 4)
  }
  const detailed = !!m.finishMaps?.branches
  if (detailed) lakeGalleries(m)
  else {
    // G16. Two shallow towers above the dark horizontal balcony strips.
    for (const x of [-422, -387]) {
      m.walls(x, 92, 17, 15, 0.07, 16.9, finishes[1], '#fff6de', 4, 1.67)
      m.roof(x, 92, 19, 18, 16.95, 2.1)
    }
    for (let k = 0; k < 3; k++) {
      m.box(-407, 3.1 + k * 3.46, 84.83, 72, 2.32, 2.3, '#544a4b')
      m.box(-407, 1.86 + k * 3.46, 84.44, 72, 0.42, 3.2, '#fae1c1')
    }
    for (let k = -6; k <= 6; k++) m.box(-407 + 5.81 * k, 6.6, 83.54, 1.17, 13.31, 1.13, '#efe1c9')

    block(-313, 121, 71, 30, 4, 1)
    block(-407, 101, 74, 31, 4)
    block(-411, 143, 78, 23, 3, 1)
  }
  band(-391, 37, -391, 72, 6, '#e2d4b4')
  band(-671, -356, -671, -390, 6, '#c69e77')
  band(-391, 72, -302, 80, 4, '#e2d4b4')
  belt(-344, 86, -270, 116, 4.3)
  belt(-489, 94, -489, 184, 5.4)
  belt(-256, 97, -256, 174, 5.2)
  for (let i = 0; i < 7; i++) block(-1190, -355 + i * 77, 36, 64, 6, 0)
  // South of Xuefu Road: a broken low commercial frontage below
  // pitched residential roofs. Shop names and addresses are unverified.
  // Photo mode builds the outlying district in its own culled batches.
  // Preserve the random stream used for tree belts and the industrial roofs.
  band(-922, 292, 257, 292, 9.31, '#72787c')
  for (let i = 0; i < 17; i++) {
    const x = -893 + i * 69
    if (Math.abs(x + 112) < 31) continue
    const d = i % 3 === 1 ? 22 : 18,
      w = 52 + 8 * m.rand()
    if (!detailed) block(x, 313, w, d, 2 + (i % 2), i % 2, false)
    for (let j = 0; !detailed && j < 7; j++) {
      const u = x + ((j + 0.5) / 7 - 0.5) * w
      const z = 313 - d * 0.5
      const col = ['#5e716a', '#a95647', '#468191', '#cd924b', '#846053', '#755050'][(i * 3 + j) % 6]
      m.wall(u, z - 0.09, 0.32, w / 7 - 0.54, 3.41, pi, 'solid', '#45576a')
      m.wall(u, z - 0.14, 3.92, w / 7 - 0.145, 1.19, pi, 'solid', col)
      m.wall(u, z - 0.17, 4.11, w / 7 - 2, 0.46, pi, 'solid', '#efdebb')
    }
    for (let j = 0; j < 5; j++) {
      const z = 360 + 45 * j
      if (!detailed) block(x, z, 51, 17, 6 + (i % 2), i % 2)
      belt(x - 22, z - 17, x + 23, z - 17, 5.65)
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = -1020 + i * 65
    if (detailed) {
      m.rand()
      m.rand()
      continue
    }
    block(x, 644, 42, 26, 11 + Math.round(15 * m.rand()), 2, false)
    block(x + 31, 726, 49, 32, 9 + Math.round(26 * m.rand()), 1, false)
  }
  // Low light sheet-metal roofs dominate the view across JinQi Road.
  // Keep a few taller buildings in the distance to the south-east.
  for (let i = 0; i < 11; i++) {
    const z = 132 - i * 92
    const left = z < -500 ? 221 : z < -250 ? 277 : 309
    const tone = ['#8eafbd', '#e3e4dc', '#95b1b6', '#c6dce1', '#78abbc'][i % 5]
    for (let j = 0; j < 4; j++) {
      const x = left + j * 113 + m.rand() * 4
      const w = 68 + m.rand() * 32
      const d = 34 + m.rand() * 25,
        h = 5.6 + 4.5 * m.rand()
      const center = z + (m.rand() - 0.5) * 14
      const sheet = (i * 3 + j) % 5 === 1 ? '#77c1e6' : j % 2 ? '#f2ece1' : tone
      rectangle(x + w / 2, center, w + 9, d + 17, '#bbad96')
      if ((j * 7 + i) % 9 === 3) {
        for (let k = 0; k < 2; k++) block(x + w / 2, center + (k - 0.5) * 26, w - 14, 16, 3 + k, 1, false)
      } else if ((i * 2 + j) % 7) {
        const halls = (j + i) % 3 ? 1 : 2
        const span = d / halls
        for (let k = 0; k < halls; k++) {
          const v = center + span * (k - (halls - 1) * 0.5)
          m.walls(x + w / 2, v, w, span, 0, h, finishes[1], '#f9f4e5', 21, 1)
          m.roof(x + w / 2, v, w + 0.77, span + 0.84, h, 2.6, 0.11, sheet, 0, true)
          for (const s of [-1, 1])
            m.box(
              x + w / 2,
              h + 1.85,
              v + s * span * 0.18,
              w * 0.82,
              0.24,
              1.18,
              '#e4e3db',
              0,
              0,
              (s * 5) / span,
            )
        }
      } else {
        for (let k = 0; k < 4; k++)
          rectangle(x + 12 + k * 17, center, 11, d * 0.75, k % 2 ? '#b8bcad' : '#958f86', 0.15)
      }
      band(x - 5, z - 43, x + 108, z - 43, 7.8, '#83847f')
      belt(x - 1, z - 36, x + 94, z - 36, 4.41)
    }
  }
  for (let i = 0; i < 11; i++) {
    if (!detailed) block(368 + (i % 6) * 63, 326 + Math.floor(i / 6) * 96, 46, 26, 7 + (i % 6), i % 2, false)
    if (detailed && i >= 3 && i <= 6) continue
    block(871, 340 - i * 70, 67, 40, 3 + (i % 4), 2, false)
  }
  for (let i = 0; i < 10; i++) block(-719 + i * 61, -988, 51, 25, 4 + (i % 3), 1, false)
  if (detailed) {
    belt(-347, 95, -285, 112, 3.9)
    belt(-442, 72, -406, 66, 3.5)
    belt(-379, 61, -346, 70, 3.65)
    belt(-446, 162, -281, 165, 5.18)
    // A25: rows of trees line the streets behind the commercial strip.
    // Append after the existing groves to preserve their seeded placement.
    for (const x of [-154, -114]) {
      for (const [z, end] of [
        [308, 323],
        [342, 568],
        [590, 631],
        [646, 674],
        [697, 727],
        [754, 810],
      ])
        belt(x, z, x, end, 4.9)
    }
    for (let i = 0; i < 17; i++) {
      const x = -893 + 69 * i
      if (Math.abs(x + 134) < 32) continue
      for (let j = 0; j < 5; j++) {
        const z = 378 + j * 45
        belt(x - 23, z, x + 22, z, 4.48)
      }
      belt(x - 28, 326, x + 27, 326, 3.44)
    }
    // Windbreaks and planted setbacks in front of the industrial buildings.
    for (let i = 0; i < 9; i++) {
      const z = 148 - i * 92
      belt(749, z, 922, z, 4.86)
    }
    belt(317, 349, 685, 349, 5.3)
    belt(312, 460, 755, 460, 5.3)
    belt(733, 311, 734, 582, 5.4)
  }
  // Beyond Xuefu Road the gap in the housing rows is a boulevard.
  // Append its crowns without advancing the campus placement seed.
  const campusCrowns = foliage.length
  if (m.soft && !detailed) {
    const avenue = -134,
      ash = '#87848a',
      walk = '#c4b197'
    const crown = (x: number, z: number, i: number, r: number) => {
      const t = Math.sin(17 * i + z)
      foliage.push([
        x + 1.6 * t,
        r * 0.87,
        z + 1.17 * Math.cos(6 * i + x),
        1.21 * r,
        (1.02 + t * 0.22) * r,
        r,
        i % 5,
      ])
    }
    for (const i of [2, 6, 9, 14, 16]) {
      const x = -893 + 69 * (i - 0.5)
      band(x, 333, x, 584, 6.1, ash, 0.052)
    }
    for (let j = 0; j < 6; j++) {
      const z = 333 + 45 * j
      band(-927, z, 253, z, 7.24, ash, 0.061)
    }
    for (const z of [584, 687]) {
      band(-1061, z, 593, z, 21.74, walk, 0.055)
      band(-1061, z, 593, z, 15.5, ash, 0.068)
      for (let i = 0; i < 139; i++) {
        const x = -1050 + i * 11.8
        if (Math.abs(x - avenue) < 22 || Math.abs(x - 269) < 21 || i % 19 === 0) continue
        crown(x, z - 15, i, 6.3 + 1.12 * Math.sin(i))
        if (i % 4) crown(x, z + 15, i + 1, 7.1 + 1.43 * Math.cos(i * 0.45))
      }
    }
    // The two rows of towers are offset, so finish at the cross street.
    band(avenue, 297, avenue, 584, 27, walk, 0.071)
    band(avenue, 297, avenue, 584, 20, ash, 0.084)
    band(avenue, 584, -142.5, 687, 12, ash, 0.085)
    for (let j = 0; j < 6; j++) {
      const z = 312 + j * 45
      band(avenue, z - 13, avenue, z + 13, 5, '#879b54', 0.096, 'solid')
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          crown(avenue + s * 18, z - 12 + 8 * i, 4 * j + i, 5.27 + 0.7 * Math.sin(j + i))
          crown(avenue + s * 31, z - 13 + 8 * i, 4 * j + i + 2, 6.71 + 0.94 * Math.cos(j - i))
        }
    }
    for (let i = 0; i < 146; i++)
      if (i % 16 < 13) crown(-1049 + i * 11.2, 769, i, 8.7 + 2.8 * Math.sin(i * 0.56))
  }
  // One shared canopy mesh keeps distant trees out of close-up glass,
  // route and wind calculations, even in the expanded western panorama.
  const palette =
    m.soft && m.daylight
      ? ['#8ba557', '#829c57', '#96ac58', '#839b58', '#769457']
      : m.daylight
        ? ['#628445', '#42663f', '#778d47', '#507446', '#4c7740']
        : ['#737234', '#8e5f2c', '#a28438', '#aa693a', '#646539']
  const canopy = new T.InstancedMesh(
    m.soft ? distantCrown() : new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({
      flatShading: !m.soft,
      vertexColors: m.soft,
      map: m.grove?.atlas ?? null,
      alphaTest: m.soft ? 0.39 : 0,
    }),
    foliage.length,
  )
  const at = new T.Object3D()
  let placed = 0
  foliage.forEach(([x, y, z, w, h, d, i], index) => {
    at.position.set(x, y, z)
    at.scale.set(w, h, d)
    if (index < campusCrowns) at.rotation.set(0.19 * m.rand(), m.rand() * pi, 0.14)
    else at.rotation.set(0.12, x + z, 0.14)
    at.updateMatrix()
    if (m.grove && x > -365 && x < 290 && z > -800 && z < 300) {
      m.grove.belt(x, y - 0.81 * d, z, d, h, at.rotation.y, i)
      return
    }
    canopy.setMatrixAt(placed, at.matrix)
    canopy.setColorAt(placed++, new T.Color(palette[i]))
  })
  canopy.count = placed
  canopy.name = 'distant-trees'
  m.scene.add(canopy)
}

// G16 across the water and A24–25 from the campus. The larger east
// gallery turns the corner. Two light stair towers rise behind the low link.
function lakeGalleries(m: Model) {
  const ivory = '#efe9d9',
    shade = '#35434c',
    sand = '#cab599'
  function wing(x: number, z: number, w: number, d: number, n: number, end: boolean) {
    const h = 1.24 + 3.56 * n
    m.box(x, 0.57, z, w + 0.8, 1.16, d + 0.84, sand)
    m.box(x, h * 0.5, z, w - 3, h, d - 4, '#bfa890')
    for (let j = 0; j < n; j++) {
      const y = 1.21 + j * 3.56
      m.box(x, y, z, w + 0.32, 0.39, d + 0.42, ivory)
      m.box(x, y + 1.76, z, w - 2.34, 3.24, d - 2.8, shade)
      for (const side of [-1, 1]) {
        const front = z + side * (d / 2 - 0.32)
        m.box(x, y + 0.59, front, w, 0.58, 0.32, ivory)
        m.box(x, y + 1.1, front, w, 0.12, 0.13, '#787376')
        m.box(x, y + 2.69, front - side * 1.03, w - 1.1, 0.66, 0.12, '#647b88')
        const bays = Math.round(w / 5.95)
        for (let k = 0; k < bays; k++) {
          const u = x + w * ((k + 0.5) / bays - 0.5)
          m.box(u, y + 1.84, front - side * 1.04, 0.18, 2.92, 0.16, sand)
        }
        const gable = x + side * (w / 2 - 0.23)
        m.box(gable, y + 0.42, z, 0.47, 0.8, d, ivory)
        m.box(gable, y + 1.24, z, 0.15, 0.15, d, '#7c7064')
        if (side > 0 && end) m.box(gable, y + 2.8, z, 0.62, 1.35, d, '#ede6d4')
      }
    }
    const bays = Math.round(w / 5.95)
    for (let i = 0; i <= bays; i++) {
      for (const side of [-1, 1]) {
        m.box(
          x + (i / bays - 0.5) * w,
          h * 0.5,
          z + side * d * 0.5,
          i === 0 || i === bays ? 1.1 : 0.76,
          h,
          1.04,
          ivory,
        )
      }
    }
    for (const side of [-1, 1])
      for (let i = 1; i < 4; i++) {
        m.box(x + side * (w / 2 - 0.1), h * 0.5, z + d * (i / 4 - 0.5), 0.89, h, 0.78, ivory)
      }
    m.box(x, h, z, w + 2, 0.54, d + 2, ivory)
    m.box(x, h + 0.4, z, w + 3, 0.34, d + 3, '#863f37')
    m.roof(x, z, w + 3.5, d + 3.5, h + 0.46, Math.min(4.24, d * 0.19), 0.72, '#d98171')
  }
  wing(-318, 119, 57, 27, 4, true)
  wing(-407, 106, 69, 26, 3, false)
  wing(-398, 148, 68, 22, 3, false)
  wing(-362, 114, 23, 16, 2, false)
  for (const x of [-426, -387]) {
    m.box(x, 8.85, 88, 15, 17.7, 13, ivory)
    for (const s of [-1, 1]) {
      m.box(x + s * 4.65, 8.16, 81.43, 2.39, 14.75, 0.31, shade)
      m.box(x + s * 7.55, 8.16, 87, 0.22, 14.75, 3.15, shade)
    }
    for (let j = 0; j <= 4; j++) m.box(x, 1 + j * 3.63, 88, 15.62, 0.43, 13.58, sand)
    m.box(x, 16.36, 88, 15.84, 1.19, 13.68, '#fff6df')
    m.box(x, 17.64, 88, 18, 0.49, 15.5, ivory)
    m.roof(x, 88, 19.3, 16.9, 17.82, 2.71, 0.67, '#df8c76')
  }
  for (const x of [-432, -421, -410, -399]) m.box(x, 0.93, 83, 8, 1.87, 3.94, '#b9b19b')
  m.box(-318, 2.32, 101, 34, 4.64, 7.7, ivory)
  m.roof(-318, 101, 36.4, 8.83, 4.66, 1.82, 0.52, '#d47863')
  m.box(-363, 3.14, 127, 18, 6.26, 35, '#cbba98')
  m.roof(-363, 127, 20, 37, 6.23, 2.94, 0.64, '#e48d74')
}
