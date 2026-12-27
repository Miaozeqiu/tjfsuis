import { type Model, pattern, pi } from './model'
import { paintUniversityName } from './mainInscription'
import { clayRoof } from './kiln'
import { facade, plaque } from './facade'

// Keep the dial inside the square chamber, clear of the projecting cornice.
export function landmark(m: Model, z: number, h: number, w: number, d: number, library: boolean) {
  const cream = '#f3e1ca',
    stone = '#dec1a0',
    bronze = '#a77848',
    ink = '#394653'
  m.round(0, h + 0.2, z, w + 2.36, 1.58, d + 2.59, cream)
  if (library) return readingRoom(m, z, h, w, d)

  m.round(0, h + 2.31, z, w, 4.1, d, '#cba984')
  m.round(0, h + 4.27, z, w + 1.14, 0.63, d + 1.42, cream)
  m.round(0, h + 6.31, z, 15.8, 11.42, d + 1.64, stone)
  for (const a of [-1, 1]) {
    const { trim } = facade(m, a * 7.91, z, (a * pi) / 2)
    for (const u of [-2.1, 2.1]) {
      m.opening(a * 7.95, z + u, h + 5.39, 2.82, 5.28, (a * pi) / 2, 0, 2)
      for (let i = 0; i < 4; i++) trim(u, h + 6 + i * 0.75, 0.27, 2.86, 0.22, 0.38, ink, 0, 0.22)
    }
    for (const b of [-1, 1]) {
      const end = z + b * (d / 2 + 0.35)
      m.round(a * 7.44, h + 6.24, end, 1.03, 10.62, 1.58, cream)
      m.round(a * 7.44, h + 11.07, end, 1.49, 0.62, 1.92, cream)
      const u = a * 10.63
      m.round(u, h + 2.56, z + b * 8.49, 3.67, 2.29, 0.89, cream)
      m.round(u, h + 2.58, z + b * 8.81, 2.94, 1.62, 0.68, ink)
      for (const j of [-1, 0, 1]) m.box(u, h + 2.58 + j * 0.44, z + b * 9.17, 2.46, 0.16, 0.23, '#8a969a')
    }
  }
  m.round(0, h + 11.66, z, 16.64, 0.61, d + 2.21, '#c2a18a')
  m.round(0, h + 12.14, z, 17.3, 0.54, d + 2.72, cream)
  const ridge = h + 15.18
  clayRoof(m, 0, z, 16.3, d + 1.49, h + 12.28, 2.33, 0, 0.46, 'library')
  m.pole(0, ridge, z, 0.61, 0.9, ink)
  m.pole(0, ridge + 1.06, z, 0.115, 1.96, bronze)
  m.oval(0, ridge + 2.08, z, 0.27, 0.27, 0.27, bronze, false, 0)
  const center = h + 6.17
  for (const s of [-1, 1]) {
    const outward = (depth: number) => z + s * (d / 2 + 0.82 + depth)
    for (const [radius, offset, tone] of [
      [4.45, 0.11, ink],
      [4.19, 0.22, bronze],
      [4.04, 0.29, '#fff0d3'],
    ] as const)
      m.pole(0, center, outward(offset), radius, 0.24, tone, 0, pi / 2)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      m.round(
        3.49 * Math.sin(a),
        center + 3.49 * Math.cos(a),
        outward(0.456),
        i % 3 ? 0.21 : 0.34,
        i % 3 ? 0.51 : 0.79,
        0.12,
        ink,
        0,
        -a,
      )
    }
    // Face both ends of the axis, keeping the hands at ten past ten.
    for (const dir of [-1, 1]) {
      const length = dir === 1 ? 3.05 : 2.24
      m.round(
        dir * s * 0.433 * length,
        center + 0.25 * length,
        outward(0.57),
        0.33,
        length + 0.27,
        0.22,
        ink,
        0,
        (-s * dir * pi) / 3,
      )
    }
    m.pole(0, center, outward(0.74), 0.43, 0.19, bronze, 0, pi / 2)
  }
}

// A shallow slate hip over a square clerestory. The open book is a relief
// on the central tablet, flanked by windows on both sides of the library.
function readingRoom(m: Model, z: number, h: number, w: number, d: number) {
  const ink = '#365064',
    stone = '#d7b794',
    bronze = '#ba8b4d',
    page = '#f3e2c8'
  const top = h + 6.73
  m.round(0, h + 3.37, z, w, 6.72, d, stone)
  m.round(0, top - 0.68, z, w + 0.64, 0.42, d + 0.63, '#c19c7b')
  m.round(0, top - 0.26, z, w + 1.24, 0.51, d + 1.21, page)
  clayRoof(m, 0, z, w + 0.28, d + 0.28, top, 2.75, 0, 0.38, 'slate')
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? 0 : pi
    const { pos, round } = facade(m, 0, z + side * d * 0.5, yaw)
    for (const i of [-1, 0, 1]) {
      m.opening(side * (w / 2 + 0.03), z + i * 4.67, h + 1.78, 2.31, 3.42, (side * pi) / 2, 0, 2)
    }
    for (const k of [-1, 1]) {
      round(k * (w / 2 - 0.38), h + 3.59, -0.27, 1.12, 5.51, 1.42, page)
      for (const i of [5.48, 8.87]) m.opening(...pos(k * i, 0.04), h + 1.79, 1.96, 3.48, yaw, 0, 2)
    }
    round(0, h + 4.11, 0.27, 7.25, 5.76, 1.06, page)
    round(0, h + 4.18, 0.78, 6.58, 5.03, 0.39, ink)
    round(0, h + 6.54, 0.23, 7.72, 0.36, 1.56, page)
    for (const k of [-1, 1]) {
      const x = k * 1.29
      round(x, h + 4.02, 1.09, 2.74, 3.02, 0.26, bronze, k * 0.17)
      round(x, h + 4.26, 1.24, 2.46, 2.88, 0.17, page, k * 0.17)
      for (let i = 0; i < 3; i++)
        round(x - k * 0.03, h + 4.92 - i * 0.53, 1.36, i === 2 ? 0.97 : 1.64, 0.138, 0.09, ink, k * 0.17)
    }
    round(0, h + 4.11, 1.34, 0.27, 2.87, 0.13, bronze)
  }
}

// Bunting is attached to the portals above the walking and driving paths.
export function welcome(m: Model, z: number, h: number, w: number, s: number, library: boolean) {
  const teal = library ? '#445c69' : '#31566a',
    gold = '#c89256',
    cream = '#f4e1cb'
  // Wrap the marquee back to the wall, including the underside visible
  // to pedestrians. Its pilasters sit on the existing pair of footings.
  const depth = library ? 5.8 : 7.6
  for (const side of [-1, 1]) {
    const a = side * (w / 2 - 1.6)
    m.round(a, h * 0.5 + 0.24, z - s * 0.91, 2.65, h - 0.52, 1.52, '#e4caac')
    for (const y of [1.18, h - 1.09]) {
      m.round(a, y, z - s * 0.91, 3.17, 0.93, 2.1, teal)
      m.round(a, y + (y < 2 ? 0.52 : -0.52), z - s * 0.91, 3.25, 0.27, 2.18, gold)
    }
    const x = side * (w / 2 - 0.41)
    m.round(x, h + 0.21, z - s * depth * 0.5, 1.93, 1.93, depth + 1.76, teal)
    m.round(x, h + 1.15, z - s * depth * 0.5, 1.97, 0.32, depth + 1.79, gold)
  }
  m.round(0, h + 0.21, z, w + 1.75, 2.01, 2.04, teal)
  m.round(0, h + 1.15, z + s * 0.11, w + 1.95, 0.32, 2.15, gold)
  if (library) {
    const { round, rod, pt } = facade(m, 0, z, pi)
    // Short stacks of bound volumes cap the two porch piers.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const u = side * (w / 2 - 1.98 + i * 0.16)
        round(u, h + 1.74 + i * 0.68, 0, 4.41 - i * 0.51, 0.79, 2.63, [teal, '#bd5641', '#49888b'][i])
        round(u, h + 1.74 + i * 0.68, 1.31, 3.87 - i * 0.51, 0.39, 0.14, cream)
      }
      rod(side * 10.34, h - 2.62, 0.18, side * 8.12, h - 0.54, 0.52, teal)
      for (let i = 0; i < 2; i++) {
        const u = side * (7.21 + i * 1.54)
        m.pole(...pt(u, h - 0.92, 0.06), 0.09, 1.05, teal)
        m.pole(...pt(u, h - 1.36, 0.06), 0.45, 0.23, gold)
        m.oval(...pt(u, h - 1.69, 0.06), 0.41, 0.47, 0.41, cream, false, 0)
      }
    }
    plaque(m, 0, h + 0.79, z - 1.19, pi, '图书馆', 12.6, 3.8, '#23596c')
    return
  }
  const span = 15.6
  m.round(0, h + 1.27, z + s * 0.84, span + 1.67, 3.47, 1.47, gold)
  m.round(0, h + 1.27, z + s * 1.21, span + 1.31, 3.13, 0.84, teal)
  m.signPlane(0, h + 1.3, z + s * 1.68, span, 2.59, pattern(1456, 240, paintUniversityName))
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      m.oval(k * (w / 2 - 0.46 - j * 1.28), h + 0.21, z + s * 1.07, 0.24, 0.24, 0.185, cream, false, 0)
    const x = k * (w / 2 - 0.68)
    m.pole(x, h + 2.69, z, 0.119, 3.61, teal)
    m.oval(x, h + 4.65, z, 0.34, 0.34, 0.34, gold, false, 0)
  }
  const count = 11
  const colors = ['#a7463f', cream, teal, gold]
  const step = (w - 1.36) / count
  const lift = (n: number) => h + 4.51 - 1.06 * Math.sin((pi * n) / count)
  for (let j = 0; j < count; j++) {
    const x = step * (j - count / 2),
      a = lift(j),
      b = lift(j + 1)
    m.round(x + step / 2, (a + b) / 2, z, step + 0.12, 0.096, 0.096, cream, 0, Math.atan2(b - a, step))
    const tip: [number, number, number] = [x + step * 0.53, (a + b) / 2 - 0.91, z + s * 0.28]
    m.quad('solid', [[x + 0.11, a, z], [x + step - 0.11, b, z], tip, tip], colors[j % colors.length])
  }
}
