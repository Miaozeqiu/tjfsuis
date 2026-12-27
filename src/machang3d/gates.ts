import { inscription } from '../binhai3d/lettering'
import { ironwork } from '../binhai3d/ironwork'
import { type Model, type XZ, pi, pattern } from '../binhai3d/model'
import { boundary, cityGates } from '../campus/cityBoundary'
import { X, Z, coords } from './layout'
import { iron, limestone, shade, moulding } from './architecture'

// Stone blocks with staggered joints, cap and a dark metal lantern.
// M33, M39 and the two close views along the street in M40–M41.
function pier(m: Model, x: number, z: number, large: boolean, lantern: boolean) {
  const w = large ? 1.56 : 0.88,
    h = large ? 3.77 : 2.47,
    n = large ? 9 : 7,
    step = (h - 0.39) / n
  m.box(x, h / 2, z, w - 0.052, h, w - 0.052, '#716862')
  for (let j = 0; j < n; j++) {
    m.box(x, 0.23 + (j + 0.5) * step, z, w, step - 0.045, w, j % 3 ? '#b6a997' : '#c1b5a6')
  }
  m.box(x, 0.28, z, w + 0.16, 0.51, w + 0.16, shade)
  m.box(x, h - 0.11, z, w + 0.19, 0.25, w + 0.19, limestone)
  m.box(x, h + 0.03, z, w + 0.27, 0.089, w + 0.27, moulding)
  if (!lantern) return
  m.pole(x, h + 0.23, z, 0.079, 0.37, iron)
  m.box(x, h + 0.63, z, 0.42, 0.64, 0.42, '#f9e5bf')
  for (const u of [-1, 1])
    for (const v of [-1, 1]) m.box(x + 0.22 * u, h + 0.63, z + 0.22 * v, 0.041, 0.72, 0.041, iron)
  m.box(x, h + 0.32, z, 0.5, 0.117, 0.5, iron)
  m.box(x, h + 1, z, 0.62, 0.115, 0.62, iron)
  for (let j = 0; j < 4; j++) m.box(x, h + 1.07 + j * 0.048, z, 0.49 - j * 0.11, 0.054, 0.49 - j * 0.11, iron)
  m.pole(x, h + 1.25, z, 0.049, 0.16, iron)
}
// Curved wrought iron leaves folded back on the inside of the pillars.
function leaves(m: Model, x: number, z: number, gap: number, side: number, high: boolean) {
  const len = gap * 0.478
  for (const s of [-1, 1]) {
    const a = x + s * (gap * 0.5 - 0.23),
      v = z + side * len * 0.5
    for (const h of [0.37, 0.64, 1.81]) m.box(a, h, v, 0.114, 0.088, len, iron)
    const n = Math.round(len / 0.217)
    for (let i = 0; i <= n; i++) {
      const y = 2.09 + (high ? 0.64 : 0.29) * Math.sin((pi * i) / n)
      const b = z + (side * i * len) / n
      m.pole(a, y * 0.5 + 0.14, b, i % 6 ? 0.028 : 0.06, y, iron)
      m.box(
        a,
        y - 0.16,
        b,
        0.094,
        0.11,
        len / n + 0.02,
        iron,
        0,
        0,
        side * (high ? 0.29 : 0.16) * Math.cos((pi * i) / n),
      )
      m.oval(a, y + 0.15, b, 0.082, 0.19, 0.087, iron, true)
      if (i % 3 === 1) m.pole(a, y + 0.04, b, 0.079, 0.059, '#a79163')
    }
    m.obstacles.push({ x: a, z: v, w: 0.21, h: 2.56, d: len })
  }
}
function fence(m: Model, a: XZ, b: XZ) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const len = Math.hypot(dx, dz),
    yaw = -Math.atan2(dz, dx)
  const x = (b[0] + a[0]) / 2,
    z = (b[1] + a[1]) / 2
  const n = Math.round(len / 5.52)
  m.box(x, 0.31, z, len, 0.57, 0.43, '#937e6b', yaw)
  m.box(x, 0.63, z, len, 0.103, 0.54, limestone, yaw)
  m.box(x, 2.04, z, len, 0.075, 0.081, iron, yaw)
  for (let j = 0; j < n; j++) {
    const u = a[0] + (dx * j) / n,
      v = a[1] + (dz * j) / n
    m.box(u, 1.19, v, 0.55, 2.25, 0.55, '#ae9e8a', yaw)
    m.box(u, 2.34, v, 0.68, 0.138, 0.69, limestone, yaw)
  }
  ironwork(m, a, b, len)
}
// M64. Inward-raked dark granite with two lines of gilded lettering.
// The viewpoint establishes the section of street, not a surveyed offset.
function inscribedWall(m: Model) {
  const x = X(58.75),
    z = Z(4) - 0.77,
    w = 9.63
  for (let i = 0; i < 9; i++) {
    m.box(x + ((i - 4) * w) / 9, 0.43, z, w / 9 - 0.015, 0.68, 1.08, i % 2 ? '#b7a490' : '#a79685')
  }
  const key = m.tile('machang-inscription', () =>
    pattern(1536, 288, (c) => {
      const gradient = c.createLinearGradient(0, 0, 0, 288)
      gradient.addColorStop(0, '#52637a')
      gradient.addColorStop(0.38, '#273248')
      gradient.addColorStop(1, '#222123')
      c.fillStyle = gradient
      c.fillRect(0, 0, 1536, 288)
      c.fillStyle = '#191b28'
      for (let j = 1; j < 5; j++) c.fillRect(307 * j, 0, 2, 288)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.shadowOffsetX = 4
      c.shadowOffsetY = 5
      c.shadowColor = '#5e3c18'
      c.fillStyle = '#ffe098'
      c.font = 'bold 58px Georgia,serif'
      c.fillText('TIANJIN FOREIGN STUDIES UNIVERSITY', 768, 52, 1414)
      c.font = m.finishMaps ? 'bold 138px "Kaiti SC", "STKaiti", serif' : '148px ' + inscription
      c.fillText('天 津 外 国 语 大 学', 768, 181, 1403)
    }),
  )
  const front = z - 0.61,
    back = front + 0.37
  m.box(x, 1.53, z, w - 0.07, 1.66, 0.77, '#343c49', 0, 0, 0.22)
  m.quad(
    key,
    [
      [x + w / 2, 0.72, front],
      [x - w / 2, 0.72, front],
      [x - w / 2, 2.43, back],
      [x + w / 2, 2.43, back],
    ],
    '#fff',
  )
  m.box(x, 2.42, z + 0.118, w + 0.033, 0.112, 0.848, '#394656')
  m.obstacles.push({ x, z, w, d: 1.3, h: 2.47 })
}
export function gates(m: Model) {
  inscribedWall(m)
  for (let k = 1; k < boundary.length; k++) {
    const a = coords(...boundary[k - 1]),
      b = coords(...boundary[k])
    if (k === 1 || k === 11) continue
    // The diagonal street starts at the east pier of the north entrance.
    if (k === 2) a[0] += 8.4
    fence(m, a, b)
  }
  for (const [a, b, j] of [
    [16, 42.67, 4],
    [47.33, 60.42, 4],
    [43, 86.04, 98.5],
    [91.96, 101, 98.5],
  ])
    fence(m, coords(a, j), coords(b, j))
  for (const g of cityGates) {
    const x = X(g.x),
      z = Z(g.y),
      gap = g.width,
      s = g.y > 50 ? -1 : 1
    const historic = g.x === 45
    for (const sign of [-1, 1]) {
      const a = x + sign * (gap / 2 + 0.79)
      pier(m, a, z, true, true)
      pier(m, a + sign * 1.53, z, false, false)
      m.obstacles.push({ x: a, z, w: 1.62, d: 1.62, h: 4.36 })
    }
    leaves(m, x, z, gap, s, historic)
    const u = x + gap / 2 + 0.79
    m.sign(u, 2.14, z + s * 0.81, g.street, 1.32, 0.52, s === 1 ? 0 : pi, '#1c4c48', '#fff0c7')
    const name = historic ? '天津外国语大学' : g.name
    m.sign(x - gap / 2 - 0.79, 2.14, z + s * 0.81, g.name, 1.41, 0.49, s === 1 ? 0 : pi, '#713429')
    m.sign(x - gap / 2 - 0.79, 2.14, z - s * 0.81, name, 1.41, 0.48, s === 1 ? pi : 0, '#493832')
    for (const sign of [-1, 1]) {
      const a = x + sign * (gap / 2 - 1.08)
      m.pole(a, 0.62, z + s * 0.41, 0.123, 1.16, '#666765')
      m.pole(a, 1.05, z + s * 0.41, 0.125, 0.097, '#ddae49')
      m.obstacles.push({ x: a, z: z + s * 0.41, w: 0.27, d: 0.27, h: 1.14 })
    }
  }
}

// M52–53. Public stop along Machang Road, outside the fence. This is
// scenery, separate from the in-game shuttle at Shaoxing Road.
export function publicStop(m: Model) {
  const x = X(54),
    z = Z(2.46),
    frame = '#596264'
  const spring = m.daylight,
    tint = spring ? '#d76185' : '#4d7169'
  m.box(x, 0.15, z, 13.94, 0.14, 3.56, '#b8ad9e')
  for (let i = -2; i <= 2; i++) {
    const u = x + i * 3.17
    m.box(u, 1.67, z + 1, 0.16, 3.14, 0.23, frame)
    m.box(u, 2.9, z + 0.49, 0.15, 0.185, 1.63, frame, 0, 0, 0.51)
    if (i < 2) {
      m.box(u + 1.58, 1.67, z + 0.85, 3.06, 1.99, 0.23, frame)
      m.box(u + 1.58, 1.67, z + 0.703, 2.89, 1.84, 0.089, spring ? '#e88ca4' : '#bac6c2')
      for (let j = 0; j < 7; j++) m.box(u + 1.58, 1.06 + j * 0.168, z + 0.62, 2.26, 0.051, 0.04, '#f9e1ce')
      m.box(u + 1.57, 2.28, z + 0.6, 2.31, 0.26, 0.055, tint)
    }
  }
  m.box(x, 3.32, z, 13.7, 0.2, 2.78, frame)
  for (let i = -8; i <= 8; i++) m.box(x + i * 0.81, 3.22, z, 0.05, 0.064, 2.68, '#acaaa6')
  m.box(x, 3.36, z - 1.4, 13.73, 0.17, 0.084, tint)
  m.box(x, 3.36, z + 1.4, 13.73, 0.17, 0.084, tint)
  for (const s of [-1, 1]) m.sign(x + s * 6.9, 3.26, z, '外国语大学站', 2.86, 0.45, (s * pi) / 2, '#324249')
  m.sign(x, 3.31, z - 1.46, '外国语大学站', 3.78, 0.64, pi, '#33464a')
  m.pole(x + 7.85, 1.68, z, 0.062, 3.26, frame)
  m.disk(x + 7.85, 3.45, z, 0.46, tint)
  m.sign(x + 7.85, 2.66, z - 0.08, '外国语大学站', 1.71, 0.64, pi, tint)
  if (spring)
    for (const [a, y, r] of [
      [-6.49, 2.67, 0.63],
      [-6.33, 1.39, 0.46],
      [6.46, 2.4, 0.54],
      [6.44, 1.22, 0.61],
    ]) {
      for (let j = 0; j < 5; j++) {
        const u = (j * 2 * pi) / 5
        m.oval(
          x + a + r * 0.69 * Math.cos(u),
          y + r * 0.69 * Math.sin(u),
          z - 0.23,
          0.51 * r,
          0.54 * r,
          0.19 * r,
          j % 2 ? '#ec6995' : '#ff9bb4',
        )
      }
      m.disk(x + a, y, z - 0.36, 0.19 * r, '#f6c76e')
    }
}
