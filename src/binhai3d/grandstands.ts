import { flagBase, grandstands } from '../campus/binhaiPlan'
import { Model, pattern, pi, type XYZ } from './model'
import { amber, biscuit, enamel, ivory } from './enamel'
import { slabs } from './paving'

const concrete = '#ebeae2'
const steel = '#afbac0'
const stair = '#8d9093'

// Short, folded pennants on the stand itself, clear of the flag-raising area.
function pennant(m: Model, x: number, y: number, z: number, color: string) {
  m.pole(x, y + 1.53, z, 0.089, 3.28, enamel)
  m.oval(x, y + 3.27, z, 0.159, 0.166, 0.159, amber, true, 0)
  function edge(i: number, bottom: boolean): XYZ {
    const t = i / 6
    const flap = Math.sin(6.2 * t)
    return [
      x + 0.45 * t + 0.23 * flap,
      y + 3.09 - 0.53 * t - 0.138 * flap - (bottom ? 1.42 * (1 - t) : 0),
      z + 2.89 * t,
    ]
  }
  for (let i = 0; i < 6; i++)
    m.quad('solid', [edge(i, false), edge(i, true), edge(i + 1, true), edge(i + 1, false)], color)
}

// Carry the same double-sided fascia above the shops and over the seats.
function fascia(m: Model, z: number) {
  m.round(10.69, 8.89, z, 3.49, 3.87, 16.91, amber)
  for (const s of [-1, 1]) {
    m.round(10.69 + s * 1.86, 8.89, z, 0.85, 3.33, 16.36, enamel)
    m.sign(10.69 + s * 2.31, 8.92, z, '体 育 场', 10.7, 2.73, (s * pi) / 2, '', ivory)
    for (const edge of [-1, 1]) {
      const b = z + edge * 6.69
      m.disk(10.69 + s * 2.311, 8.9, b, 0.726, amber, (s * pi) / 2)
      m.disk(10.69 + s * 2.356, 8.9, b, 0.47, ivory, (s * pi) / 2)
    }
  }
}

// Railing following the edge of a landing. End posts are slightly heavier.
function rail(m: Model, x: number, y: number, z: number, len: number, across = false) {
  if (m.soft) {
    const n = Math.ceil(len / 1.36)
    for (const h of [0.16, 0.92]) m.round(x, y + h, z, across ? len : 0.16, 0.16, across ? 0.16 : len, ivory)
    for (let i = 0; i <= n; i++) {
      const u = len * (i / n - 0.5)
      m.pole(x + (across ? u : 0), y + 0.46, z + (across ? 0 : u), 0.077, 0.939, enamel)
    }
    return
  }
  const n = Math.ceil(len / 0.34)
  for (const h of [0.09, 0.92]) m.box(x, y + h, z, across ? len : 0.055, 0.055, across ? 0.055 : len, steel)
  for (let i = 0; i <= n; i++) {
    const u = len * (i / n - 0.5)
    const r = i === 0 || i === n || i % 6 === 0 ? 0.057 : 0.028
    m.box(x + (across ? u : 0), y + 0.46, z + (across ? 0 : u), r, 0.92, r, steel)
  }
}

// P11 and B09 show a raised front walkway with shorter flights down to the apron.
function flight(m: Model, x: number, z: number, direction: number, w: number, rise: number, count: number) {
  const length = count * 0.34
  for (let i = 0; i < count; i++) {
    const h = rise * (1 - i / count)
    const a = x + direction * (i + 0.5) * 0.34
    m.box(a, h / 2, z, 0.34, h, w, stair)
    m.box(a, h, z, 0.36, 0.036, w, concrete)
  }
  for (const side of [-1, 1]) {
    const b = z + side * (w / 2 - 0.06)
    const slope = -direction * Math.atan2(rise, length)
    m.box(
      x + (direction * length) / 2,
      rise / 2 + 0.91,
      b,
      Math.hypot(length, rise),
      0.06,
      0.06,
      steel,
      0,
      slope,
    )
    for (let i = 0; i < count; i += 2)
      m.box(x + direction * (i + 0.5) * 0.34, rise * (1 - i / count) + 0.44, b, 0.049, 0.91, 0.049, steel)
  }
  m.obstacles.push({ x: x + (direction * length) / 2, z, w: length, d: w, h: rise })
}

export function stands(m: Model) {
  const stadium = m.finishMaps?.stadium
  // P10 and 6198-12. North, centre and south retain their own pigment
  // even in shadow. Piers and the central seating use the same paint.
  const colors = m.soft
    ? ['#369887', '#df6b50', '#4686a1']
    : stadium
      ? ['#339088', '#ed8da9', '#517aae']
      : ['#208f87', '#cc6081', '#466eaf']
  // Keep the lip close to the seat colour to avoid bright stripes across the field.
  const edges = m.soft ? ['#699b9a', '#cd8072', '#699b9a'] : ['#b4cbc8', '#ea9ab5', '#b4cbc8']
  const previous = m.boxBatch
  if (stadium) m.boxBatch = 'stand-paint'
  for (const stand of grandstands) {
    const { x, z, w, d, h, mid, rows, face } = stand
    const west = face === 1
    const front = x + (face * w) / 2
    const pitch = west ? 0.895 : 0.91
    const start = west ? 25.9 : 139
    const lift = west ? 1.14 : 0.43
    const step = west ? 0.35 : 0.38
    const sections = [-d / 2, -mid, mid, d / 2]
    m.footprint(x, z, w, d, h)
    for (let j = 0; j < rows; j++) {
      const a = start - face * pitch * (j + 0.5),
        y = lift + step * (j + 1)
      for (let k = 0; k < 3; k++) {
        const lo = sections[k],
          hi = sections[k + 1]
        const color = colors[k]
        // The lower centre rows stop either side of the two recessed entries.
        const spans =
          west && k === 1 && j < 6
            ? [
                [lo, -19.2],
                [-14.8, 14.8],
                [19.2, hi],
              ]
            : [[lo, hi]]
        for (const [l, r] of spans) {
          const b = z + (l + r) / 2
          m.box(a, y / 2, b, pitch, y, r - l, color)
          m.box(a, y - 0.025, b, pitch + 0.017, 0.05, r - l, edges[k])
          m.box(a, y, b, pitch - 0.065, 0.07, r - l, color)
        }
      }
      const aisles = west ? [-63, -47, -34, -24, -11, 11, 24, 34, 47, 63] : [-50, -34, -17, 17, 34, 50]
      for (const offset of aisles) {
        const b = z + offset
        m.box(a, y + 0.054, b, pitch, 0.063, 1.74, stair)
        m.box(a + face * pitch * 0.24, y - step * 0.72, b, pitch * 0.56, step * 0.5, 1.74, stair)
        m.box(a + face * pitch * 0.504, y - step / 2, b, 0.038, step, 1.74, stair)
      }
      for (const s of [-1, 1])
        m.box(a, (y + 0.49) / 2, z + s * (d / 2 - 0.12), pitch, y + 0.49, 0.32, concrete)
    }
    const top = lift + rows * step
    const back = start - face * pitch * rows
    m.box(back - face * 0.22, top / 2 + 0.59, z, 0.55, top + 1.18, d, concrete)
    m.box(back - face * 0.22, top + 1.19, z, 0.67, 0.11, d, steel)
    if (m.soft) {
      const height = top + (west ? 2.41 : 2.32)
      m.round(back, height, z, 1.108, 0.52, d + 0.27, enamel)
      m.round(back, height - 0.35, z, 1.027, 0.21, d + 0.23, amber)
      for (const s of [-1, 1]) {
        for (const offset of [0.31, 0.438])
          pennant(m, back, height, z + s * offset * d, offset > 0.4 ? '#fb6643' : '#45bca6')
      }
    }
    if (!west) {
      // 6198-12. The white screen continues behind the blue and green banks.
      m.box(back, top + 1.77, z, 0.5, 1.25, d, '#f9f9f5')
      m.box(back, top + 2.42, z, 0.68, 0.11, d, '#dedbd2')
      for (let j = -6; j <= 6; j++) m.box(back - 0.26, top + 1.22, z + j * 8, 0.05, 2.38, 0.047, '#ccc9c4')
      m.box(front, 0.21, z, 1, 0.42, d, stair)
      rail(m, front - 0.44, 0.42, z, 31)
      continue
    }
    // Eight concrete piers and the retained header, without the historical canopy.
    for (let i = 0; i < 8; i++) {
      const b = z - 23.8 + i * 6.8
      m.box(11.84, 7.94, b, 1.21, 2.95, 1.09, colors[1])
      m.box(11.86, 9.29, b, 1.66, 1.01, 1.58, colors[1])
      m.box(11.86, 9.81, b, 1.7, 0.09, 1.63, steel)
    }
    m.box(11.21, 8.24, z, 0.36, 1.9, 127.7, '#edece4')
    if (!m.soft)
      for (let i = -8; i <= 8; i++)
        for (const u of [-0.14, 0.14])
          for (const v of [-0.14, 0.14])
            m.box(11.405, 8.49 + u, z + i * 6.8 + v, 0.045, 0.16, 0.16, '#66544e')
    m.box(11.73, 9.45, z, 0.71, 0.48, 47.6, concrete)
    // Viewing deck with shadowed passage beneath it, and recessed stairwells.
    m.box(25.1, 3.25, z, 9.21, 0.67, 22, concrete)
    m.box(25.1, 3.63, z, 9.27, 0.09, 22, '#9c6757')
    rail(m, 29.65, 3.67, z, 22)
    if (m.soft) {
      m.round(29.51, 3.21, z, 0.94, 0.74, 22.52, enamel)
      m.round(29.53, 3.57, z, 1.02, 0.18, 22.61, amber)
    }
    for (const s of [-1, 1]) {
      rail(m, 25.1, 3.67, z + s * 10.96, 9.05, true)
      m.box(27.6, 1.46, z + s * 6.6, 4, 2.92, 8.8, m.soft ? biscuit : '#9da4ae')
      if (m.soft) {
        for (const j of [-1, 0, 1])
          m.opening(29.66, z + s * 6.6 + j * 2.67, 0.71, 2.01, 1.77, pi / 2, 0.53, 2)
        m.round(29.71, 1.51, z + s * 2.27, 0.65, 2.947, 0.51, ivory)
      }
      m.box(29.58, 0.4, z + s * 6.6, 0.12, 0.8, 8.8, '#747c82')
      m.box(27.57, 1.46, z + s * 2.23, 4.09, 2.92, 0.19, concrete)
      m.box(26.76, lift / 2, z + s * 42, 1.74, lift, 44, '#70767e')
      for (const offset of [24, 34, 47, 62]) {
        if (stadium) stadium.landing(m, z + s * Math.min(offset, 60.8), lift)
        else flight(m, 27.65, z + s * offset, 1, 2.2, lift, 7)
      }
      for (const [u, v] of [
        [20, 22.9],
        [25.1, 32.9],
        [35.1, 45.9],
        [48.1, stadium ? 59.7 : 60.9],
      ])
        rail(m, 27.58, lift, z + (s * (u + v)) / 2, v - u)
      const b = z + 17 * s
      m.box(20.57, 1.65, b, 0.12, 3.3, 4.36, '#302d36')
      m.box(24, 0.05, b, 6.84, 0.09, 4.4, '#6c666b')
      for (const side of [-1, 1]) {
        m.box(24.09, 0.75, b + side * 2.27, 7.15, 1.5, 0.18, concrete)
        rail(m, 23.19, 1.51, b + side * 2.24, 5.3, true)
      }
      if (m.soft) {
        const color = s > 0 ? '#357980' : '#b2422d'
        m.round(21.03, 3.42, b, 1.38, 0.92, 5.41, color)
        m.round(21.03, 3.89, b, 1.49, 0.27, 5.49, amber)
        for (const k of [-1, 1]) m.round(21.02, 1.57, b + k * 2.24, 0.91, 3.14, 0.58, ivory)
      } else rail(m, 20.57, 3.31, b, 4.57)
      flight(m, 26.3, z + 12.74 * s, 1, 2.55, lift, 7)
    }
    m.box(25.98, 1.42, z, 0.22, 2.84, 4.43, '#302d36')
    m.obstacles.push({ x: 28.34, z, w: 2.72, d: 22, h: 3.68 })
  }
  const { x, z, w, d } = flagBase
  // 6320-3: two red stone steps on the paved apron, three separate steel poles.
  m.box(x, 0.14, z, w, 0.28, d, '#873d32')
  m.box(x, 0.37, z, w - 0.45, 0.19, d - 0.5, '#9e493f')
  m.obstacles.push({ x, z, w, d, h: 0.47 })
  for (const s of [-1, 0, 1]) {
    const b = z + s * 2.13,
      height = s ? 12.9 : 14.1
    m.pole(x, height / 2, b, 0.086, height, steel)
    m.pole(x, 0.64, b, 0.18, 0.43, '#676970')
    m.pole(x, height, b, 0.136, 0.17, '#eac379')
    m.pole(x - 0.14, height / 2 + 0.36, b, 0.012, height - 0.82, '#d4cabe')
  }
  if (m.soft) fascia(m, z)
  else if (!m.finishMaps?.retail) m.sign(8.7, 5.86, z, '体 育 场', 8, 1.63, -pi / 2)
  if (stadium) {
    stadium.details(m)
    m.boxBatch = previous
    return
  }
  const pavers = m.tile('apron', () =>
    pattern(256, 256, (c) => {
      if (m.soft) return slabs(c, 3, 4, 'clay')
      c.fillStyle = '#97887a'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 32; row++)
        for (let col = -1; col < 16; col++) {
          c.fillStyle = ['#c39d82', '#bb937c', '#caac8a', '#c8a688'][
            (row * 17 + col * 7 + row * col * 13) & 3
          ]
          if (col < 2 || row < 2) c.fillStyle = (col + row) % 2 ? '#b77760' : '#b87e68'
          c.fillRect(col * 16 + (row % 2) * 8, row * 8, 15.45, 7.49)
        }
    }),
  )
  for (const [a, b] of [
    [27, 40],
    [128, 139],
  ]) {
    m.quad(
      pavers,
      [
        [a, 0.018, z + 64],
        [b, 0.018, z + 64],
        [b, 0.018, z - 64],
        [a, 0.018, z - 64],
      ],
      '#ffffff',
      (b - a) / 4.8,
      27,
    )
  }
}
