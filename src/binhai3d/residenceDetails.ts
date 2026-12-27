import { wayfinding } from './lettering'
import { dormProfile, dorms } from '../campus/binhaiPlan'
import { type Model, pattern, pi } from './model'
import { facade, plaque, vault } from './facade'
import { flowers } from './arcadeDecor'
import { strand } from './courtyard'
import { doors } from './doors'

const cream = '#eddbc2',
  gold = '#d7a261',
  ink = '#2d4e60',
  apricot = '#dbb995'
export const houseColor = (id: number) => ['#446c70', '#a05143', '#507467', '#3c5c71'][(id - 1) % 4]

// One shared enamel sheet for upper storey and gable numbers. Keep a
// generous gutter on each side so adjacent digits don't bleed into mips.
function houseNumber(m: Model, x: number, y: number, z: number, yaw: number, id: number, size: number) {
  const key = m.tile('house-numbers', () =>
    pattern(1024, 1024, (c) => {
      c.fillStyle = ink
      c.fillRect(0, 0, 1024, 1024)
      c.font = '173px ' + wayfinding
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = cream
      for (const [number] of dorms) {
        const index = number - 1
        c.fillText(String(number), 128 + (index % 4) * 256, 140 + Math.floor(index / 4) * 256, 198)
      }
    }),
  )
  const { round, pt } = facade(m, x, z, yaw)
  round(0, y, 0, size + 0.53, size + 0.53, 0.59, gold)
  round(0, y, 0.21, size + 0.27, size + 0.27, 0.44, ink)
  const u = ((id - 1) % 4) / 4,
    v = 1 - Math.floor((id - 1) / 4) / 4,
    r = size / 2
  m.quad(
    key,
    [pt(-r, y - r, 0.44), pt(r, y - r, 0.44), pt(r, y + r, 0.44), pt(-r, y + r, 0.44)],
    '#ffffff',
    u + 0.238,
    v - 0.012,
    u + 0.012,
    v - 0.238,
  )
}

export function dormPorch(m: Model, x: number, z: number, id: number, label: string) {
  const tint = houseColor(id),
    { lakeside, terrace, lattice } = dormProfile(id)
  const w = lakeside ? 8.71 : lattice ? 7.46 : 6.73
  const { pt, round, rod } = facade(m, x, z, 0)
  for (const s of [-1, 1]) {
    const u = 2 * s
    m.pole(...pt(u, 1.85, 2.64), 0.357, 3.54, cream)
    for (const y of [0.37, 3.25]) {
      round(u, y, 2.64, 0.89, 0.71, 0.89, tint)
      m.pole(...pt(u, y + (y < 2 ? 0.38 : -0.38), 2.64), 0.42, 0.127, gold)
    }
    rod(u, 2.83, 2.64, u - s * 0.69, 3.57, 0.19, tint)
    round(s * 1.88, 3.17, 1.31, 0.29, 0.47, 0.43, ink)
    m.oval(...pt(s * 1.88, 2.96, 1.31), 0.236, 0.26, 0.236, '#fff0b8', true, 0)
  }
  round(0, 3.67, 1.58, w, 0.58, 3.84, tint)
  if (lakeside || lattice) {
    vault(
      m,
      x,
      3.92,
      z + 1.59,
      0,
      w - 0.42,
      1.17,
      3.42,
      2,
      lakeside ? '#66b4a6' : '#468581',
      cream,
      tint,
      0.69,
    )
  } else if (terrace || id % 2 === 1) {
    for (const s of [-1, 1]) round(s * 1.66, 4.28, 1.62, 3.91, 0.54, 3.91, tint, -s * 0.32)
    round(0, 4.03, 1.53, 3.22, 0.58, 3.59, apricot)
  } else {
    round(0, 3.96, 1.61, w + 0.16, 0.27, 3.97, cream)
    flowers(m, x, 4.34, z + 2.57, 0, w - 0.28, tint)
  }
  plaque(m, x, 3.87, z + 3.48, 0, label, 5.06, 1.69, tint)
  // The water station blocks a head-on view of this porch from the lane.
  if (id === 8) plaque(m, x - w / 2 - 0.12, 3.71, z + 1.78, -Math.PI / 2, label, 3.08, 1.15, tint)
}

// The stairwell takes the centre bay rather than covering the railings.
export function stairBay(
  m: Model,
  id: number,
  x: number,
  z: number,
  width: number,
  height: number,
  floor: number,
) {
  const { lakeside, terrace, lattice } = dormProfile(id)
  const { pt, pos, round, trim } = facade(m, x, z + 7, 0)
  const tint = houseColor(id),
    w = width + 0.62
  const top = height + (terrace ? 2.11 : 1.28)
  const face = lakeside ? 1.42 : 1.11
  round(0, (top + 3.53) / 2, face - 1.58, w, top - 3.53, 3.16, lattice ? '#e3c9aa' : apricot)
  for (const s of [-1, 1]) {
    round(s * (w / 2 - 0.21), (top + 3.79) / 2, face - 0.04, 0.74, top - 3.79, 0.83, cream)
    round(s * (w / 2 - 0.21), height - 0.41, face, 0.97, 0.89, 1.02, tint)
  }
  const n = lakeside ? 2 : 1,
    pane = (width - 1.39) / n
  const split = 3 * floor + 0.19
  for (let i = 0; i < n; i++) {
    const u = pane * (i - (n - 1) / 2),
      size = pane - 0.42
    for (const [base, end] of [
      [5.49, split - 0.43],
      [split + 0.48, height - 0.9],
    ]) {
      m.opening(...pos(u, face + 0.034), base, size, end - base, 0, 0, 2)
      const rail = base < split ? base + (end - base) * 0.68 : (base + end) / 2 - 0.4
      trim(u, rail, face + 0.19, size, 0.19, 0.27, tint)
    }
  }
  round(0, split, face, w + 0.28, 0.51, 1.31, tint)
  round(0, height + 0.11, face, w + 0.31, 0.71, 1.31, cream)
  if (lakeside || terrace) {
    round(0, height + 1.43, -1.16, w, 2.38, 6.04, tint)
    round(0, height + 2.53, -1.16, w + 0.42, 0.32, 6.39, cream)
    round(0, height + 2.84, -1.16, w + 0.81, 0.34, 6.87, ink)
  } else {
    const roof = lattice ? ink : '#9d483d'
    round(0, height + 1.25, -1.21, w + 0.03, 2.32, 5.35, tint)
    for (const s of [-1, 1])
      round(s * w * 0.259, height + 2.45, -1.19, w * 0.69, 0.68, 6.46, roof, -s * 0.427)
  }
  houseNumber(m, ...pt(0, height + 1.28, 1.92), 0, id, 2.05)
}

// The side seen from the lane has a deep, continuous stair recess. Hang
// the number on the solid pier, away from the existing balcony returns.
export function endPier(m: Model, id: number, x: number, z: number, side: number, height: number) {
  const { lakeside, lattice } = dormProfile(id)
  const yaw = (side * pi) / 2
  const { round, pt } = facade(m, x, z, yaw)
  const u = side * (lakeside ? 4.35 : lattice ? -0.47 : 3.52)
  const tint = houseColor(id)
  round(u, height / 2, 0, 3.68, height, 0.87, lattice ? apricot : tint)
  round(u, 0.63, 0.06, 3.83, 1.29, 1.12, cream)
  round(u, height - 0.59, 0.09, 3.89, 0.71, 1.21, cream)
  houseNumber(m, ...pt(u, height - 3.31, 0.48), yaw, id, 2.4)
  for (const k of [-1, 1]) round(u + k * 1.68, height * 0.49, 0.41, 0.27, height * 0.97, 0.36, cream)
}

// A few pairs of quilts folded over the balcony rail. Use a short rounded
// return over the rail and plain woven borders instead of a repeating print.
export function balconyCloth(m: Model, x: number, y: number, z: number, seed: number) {
  const tone = ['#85bfc2', '#f5b05b', '#ea775c', '#479c8d', '#f4d8a3']
  const w = 1.01 + (seed % 3) * 0.17,
    h = 1.09 + (seed % 4) * 0.129
  const color = tone[seed % tone.length]
  m.round(x, y, z, w, 0.19, 0.85, color)
  m.round(x, y - h / 2, z + 0.38, w, h, 0.13, color)
  m.box(x, y - h + 0.19, z + 0.45, w, 0.098, 0.026, cream)
  m.box(x, y - 0.19, z - 0.33, w, 0.39, 0.14, color)
}

export function courtStair(m: Model, x: number, z: number, h: number) {
  const yaw = pi / 2
  const { round, pos, pt } = facade(m, x, z, yaw)
  doors(m, ...pos(0, 0.49), yaw, 4.19, 0, 2.88)
  round(0, (h + 3.28) / 2, 0.41, 6.48, h - 3.26, 2.26, apricot)
  for (const sign of [-1, 1]) {
    const u = sign * 2.83
    round(u, h / 2, 0.36, 0.96, h, 1.99, cream)
    round(u, 0.44, 0.38, 1.18, 0.91, 2.17, ink)
    round(u, h - 0.38, 0.46, 1.24, 1.02, 2.29, cream)
    flowers(m, ...pt(sign * 10.1, 6.89, 0.49), yaw, 5.63, '#b34e39')
    // Frame the walk into the U-shaped court without crossing the number.
    strand(m, pos(sign * 3.14, 1.28), pos(sign * 16.88, 25.43), 10.16, sign > 0 ? ink : '#b34e39')
    m.pole(...pt(sign * 2.86, 2.84, 2.03), 0.36, 0.35, ink)
    m.oval(...pt(sign * 2.86, 2.47, 2.03), 0.31, 0.41, 0.31, cream, false, yaw)
  }
  round(0, 3.37, 0.81, 7.47, 0.78, 3.15, ink)
  round(0, 3.77, 0.84, 7.79, 0.33, 3.29, gold)
  m.opening(...pos(0, 1.56), 4.34, 3.66, 12.81, yaw, 0, 2)
  for (const y of [7.95, 11.56, 15.17]) round(0, y, 1.79, 3.76, 0.24, 0.49, ink)
  round(0, h - 0.68, 0.35, 7.91, 0.95, 3.68, cream)
  houseNumber(m, ...pt(0, h - 1.26, 2.19), yaw, 14, 2.64)
  round(0, h + 0.24, -0.88, 7.25, 1.28, 6.38, ink)
  round(0, h + 1.02, -0.88, 7.81, 0.41, 6.82, cream)
}
