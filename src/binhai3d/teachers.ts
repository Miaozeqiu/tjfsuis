import { doors } from './doors'
import { flowers } from './arcadeDecor'
import { plaque, porchGable, vault } from './facade'
import { ironwork } from './ironwork'
import { clayRoof } from './kiln'
import { type Model, pi } from './model'

const cream = '#fff4e3',
  stone = '#e6d8bc',
  grey = '#aa9a88'
const floor = 3.25,
  height = floor * 4

// B02 and A14 show four parallel ranges with shallow grey tiled roofs.
// P22 helps with sill heights and the rear stairs, but has no building ID.
function pediment(
  m: Model,
  x: number,
  z: number,
  half: number,
  rise: number,
  tint: string,
  front = 1,
  base = height,
) {
  m.quad(
    'solid',
    [
      [x - half, base, z],
      [x + half, base, z],
      [x, base + rise, z],
      [x, base + rise, z],
    ],
    tint,
  )
  for (const s of [-1, 1]) {
    m.box(
      x + s * half * 0.5,
      base + rise * 0.5,
      z + 0.045 * front,
      Math.hypot(half, rise) + 0.16,
      0.2,
      0.34,
      cream,
      0,
      -s * Math.atan2(rise, half),
    )
  }
  m.box(x, base, z, half * 2 + 0.27, 0.21, 0.32, cream)
}
function equipment(m: Model, x: number, y: number, z: number) {
  m.box(x, y, z, 0.9, 0.62, 0.38, '#cbc3b7')
  m.disk(x + 0.12, y, z - 0.195, 0.216, '#695f5a', pi)
  for (let i = -1; i <= 1; i++) m.box(x + 0.12, y + i * 0.086, z - 0.21, 0.4, 0.018, 0.022, '#a69e91')
  m.box(x - 0.5, y + 0.39, z, 0.053, 1.28, 0.062, grey)
}
// Round attic lights and a glazed porch repeat the blue-grey roof colour.
// The three entrances on one block share a profile at walking height.
// Keep the slate roofs, round attic windows and masonry common to all four.
const canopies = [
  { shape: 'flat', ink: '#2c5966', paint: '#317579' },
  { shape: 'gable', ink: '#344e66', paint: '#4e7084' },
  { shape: 'arch', ink: '#255950', paint: '#3a806b' },
  { shape: 'troughs', ink: '#723e37', paint: '#b8583d' },
] as const

function homeBay(m: Model, x: number, z: number, back: number, id: number, centre: boolean) {
  const { shape, ink, paint } = canopies[id - 1]
  const tile = '#366573',
    brass = '#f6ad4e'
  const tint = centre ? paint : ink
  const peak = height + 2.21
  for (const s of [-1, 1]) {
    m.box(x + s * 1.59, height + 1.29, z - 1.84, 4.04, 0.32, 4.54, tile, 0, -s * 0.51)
    m.box(x + s * 0.83, height + 0.98, back + 0.61, 2.46, 0.22, 3.65, tile, 0, -s * 0.75)
    m.box(x + s * 2.52, 6.54, z + 0.018, 0.31, 12.95, 0.23, '#ffe1b6')
    m.box(x + s * 1.96, 1.89, z + 0.18, 0.18, 0.76, 0.26, ink)
    m.oval(x + s * 1.96, 2.06, z + 0.31, 0.211, 0.266, 0.211, '#ffd28c', true, 0)
    m.pole(x + s * 1.96, 2.31, z + 0.31, 0.23, 0.124, ink)
  }
  pediment(m, x, z + 0.085, 3.12, 1.76, '#ecab77', 1, height + 0.28)
  pediment(m, x, back - 0.93, 1.64, 1.49, '#e4af89', -1, height + 0.17)
  m.box(x, peak, z - 1.82, 0.46, 0.39, 4.7, '#2c5966')
  m.disk(x, height + 0.99, z + 0.16, 0.56, cream)
  m.disk(x, height + 0.99, z + 0.258, 0.397, '#2c5966')
  m.box(x, height + 0.99, z + 0.32, 0.09, 0.76, 0.08, brass)
  m.box(x, height + 0.99, z + 0.32, 0.76, 0.09, 0.08, brass)
  m.round(x, 2.73, z + 0.59, 4.82, 0.35, 1.68, ink)
  if (shape === 'gable') {
    porchGable(m, x, 2.88, z + 1.45, 4.86, 1.49, 0.8, tint, cream)
  } else if (shape === 'arch') {
    vault(m, x, 2.88, z + 0.7, 0, 4.76, 0.76, 1.44, 1, tint, cream, tint, 0.16, 0.3)
  } else {
    m.round(x, 2.94, z + 0.49, 4.98, 0.27, 1.92, tint)
    if (shape === 'troughs') {
      for (const s of [-1, 1]) flowers(m, x + s * 1.795, 3.27, z + 0.795, 0, 1.06, '#a65640')
    }
  }
  m.box(x, 2.78, z + 1.43, 4.5, 0.096, 0.11, brass)
  plaque(m, x, 3.11, z + 1.52, 0, id + ' 号', 2.38, 0.924, ink)
  for (const side of [-1, 1]) {
    m.box(x + side * 1.48, 2.36, z + 0.54, 0.17, 0.17, 1.06, tint, 0, 0, -0.62)
  }
}
export function staffHomes(m: Model) {
  for (let n = 0; n < 4; n++) {
    const x = 190,
      z = 143 - n * 39,
      w = 44,
      d = 13,
      front = z + d / 2,
      back = z - d / 2
    const pink = m.soft
      ? ['#d88769', '#da9270', '#cd7d63', '#d78567'][n]
      : ['#e7ad99', '#e8ae9f', '#e6b3a3', '#eab4a1'][n]
    const base = m.soft ? '#ecb987' : grey
    m.footprint(x, z, w, d, height, '#ac8c77')
    m.box(x, height / 2, z, w, height, d, pink)
    m.box(x, 1.55, z, w + 0.08, 3.11, d + 0.08, base)
    for (let k = 1; k <= 4; k++) m.box(x, k * floor - 0.082, z, w + 0.23, 0.31, d + 0.24, cream)
    m.box(x, height + 0.12, z, w + 0.96, 0.22, d + 0.92, stone)
    if (m.soft) {
      m.box(x, 0.28, z, w + 0.27, 0.58, d + 0.28, '#996049')
      clayRoof(m, x, z, w + 0.73, d + 0.45, height + 0.18, 2.19, 0, 0.31, 'slate')
    } else m.roof(x, z, w + 0.71, d + 0.75, height + 0.23, 1.89, 0.23, '#a89488', 0, true)
    for (const s of [-1, 1]) {
      const ex = x + (s * w) / 2
      m.box(ex, height / 2, z, 0.83, height, 4.26, stone)
      for (let j = 0; j < 4; j++) {
        const y = j * floor
        m.opening(ex + s * 0.46, z, y + 0.87, 3.46, 1.88, (s * pi) / 2, 0, 4)
        m.box(ex, y + 3.11, z, 0.98, 0.31, 4.37, cream)
      }
      m.box(ex, height + 0.19, z, 1.28, 0.31, 4.68, cream)
      // White nested outlines at the two ends of the shallow hipped roof.
      for (const sign of [-1, 1]) {
        if (m.soft) {
          m.box(ex + s * 0.06, height * 0.5, z + sign * 5.73, 0.28, height, 1.17, '#f3c59a')
          continue
        }
        m.box(ex + s * 0.18, height + 0.95, z + sign * 3.12, 0.21, 0.17, 6.95, cream, 0, 0, sign * 0.24)
        m.box(ex + s * 0.17, height + 0.67, z + sign * 1.52, 0.24, 0.16, 3.31, cream, 0, 0, sign * 0.26)
        m.pole(ex - s * 0.27, height / 2, z + sign * 6.67, 0.076, height, stone)
      }
      for (const a of [2.1, 5.13, 9.46, 12.9, 19.97]) {
        const px = x + s * a
        for (let j = 0; j < 4; j++) {
          const y = j * floor + 0.91
          for (const f of [-1, 1]) {
            if (f === 1 && a === 2.1) continue
            const narrow = a === 5.13 || a === 19.97
            const ww = narrow ? 0.92 : 1.72
            const fz = f === 1 ? front : back
            m.opening(px, fz + 0.088 * f, y, ww, 1.66, f === 1 ? 0 : pi, 0, narrow ? 1 : 2)
            m.box(px, y - 0.057, fz, ww + 0.26, 0.13, 0.36, stone)
            if (m.soft && f === 1 && a === 9.46 && j === 1 + ((n + (s > 0 ? 1 : 0)) % 3))
              flowers(m, px, y - 0.067, fz + 0.15, 0, 2.24, '#2d626b')
            if (f < 0 && !narrow && j > 0 && (j + n + Math.round(a)) % 3 === 0)
              equipment(m, px + s * 1.24, y + 0.32, fz - 0.29)
          }
        }
      }
    }
    // Three enclosed balconies and smaller, narrow stair towers behind.
    for (const t of [-1, 0, 1]) {
      const u = x + t * 16
      const v = front + 1.77
      m.footprint(u, front + 0.88, 5.61, 1.76, height, '#c39983')
      m.box(u, height / 2, front + 0.88, 5.62, height, 1.77, stone)
      m.box(u, 1.56, front + 0.88, 5.69, 3.11, 1.86, base)
      m.box(u, 6.51, back - 0.4, 2.82, 13.02, 0.88, pink)
      m.footprint(u, back - 0.45, 2.79, 0.9, height)
      for (let j = 0; j < 4; j++) {
        const y = j * floor
        if (j) m.opening(u, v + 0.055, y + 0.88, 4.68, 1.96, 0, 0, 5)
        m.box(u, y + 3.12, front + 1.72, 5.81, 0.28, 0.43, cream)
        m.opening(u, back - 0.896, y + 0.95, 0.98, 1.28, pi, 0, 2)
        m.box(u, y + 3.12, back - 0.87, 2.96, 0.29, 0.19, cream)
        for (const s of [-1, 1])
          m.opening(u + s * 2.87, front + 0.94, y + 0.89, 1.07, 1.92, (s * pi) / 2, 0, 1)
      }
      if (m.soft) {
        doors(m, u, v + 0.07, 0, 2.47, 0, 2.4)
        homeBay(m, u, v, back, n + 1, t === 0)
        if (t === 0 || t === (n % 2 ? 1 : -1))
          flowers(m, u, (t || n > 0 ? 2 : 1) * floor + 0.73, v + 0.137, 0, 3.88, '#376673')
        continue
      }
      pediment(m, u, v + 0.07, 2.98, 1.68, stone)
      pediment(m, u, back - 0.91, 1.55, 1.46, pink, -1)
      for (const s of [-1, 1]) {
        m.box(u + s * 1.5, height + 0.85, front + 0.05, 3.52, 0.12, 3.65, '#968479', 0, -s * 0.514)
        m.box(u + s * 0.78, height + 0.73, back + 0.62, 2.19, 0.15, 3.16, '#918074', 0, -s * 0.75)
      }
      doors(m, u, v + 0.07, 0, 2.47, 0, 2.4)
      m.box(u, 2.56, v + 0.46, 3.33, 0.19, 1.24, cream)
      pediment(m, u, v + 1.01, 1.64, 0.64, pink, 1, 2.66)
      m.sign(u, 2.91, v + 1.18, String(n + 1) + ' 号', 1.02, 0.4, 0, '#355767')
    }
  }
  // P22, A16: dark railings and piers along the lane, with a break at
  // each approach. Terminate before the bend of the eastern road.
  for (let n = 0; n < 4; n++) {
    const end = 152 - n * 39,
      start = n === 3 ? 8 : end - 30
    for (const x of [166.65, 215]) {
      ironwork(m, [x, start], [x, end], end - start)
      m.box(x, 0.29, (start + end) / 2, 0.34, 0.61, end - start, grey)
      m.obstacles.push({ x, z: (start + end) / 2, w: 0.4, d: end - start, h: 2.18 })
      const count = Math.ceil((end - start) / 7.6)
      for (let i = 0; i <= count; i++) {
        const z = start + ((end - start) * i) / count
        m.box(x, 1.14, z, 0.51, 2.28, 0.51, '#a38975')
        m.box(x, 2.31, z, 0.74, 0.22, 0.71, stone)
      }
    }
  }
}
