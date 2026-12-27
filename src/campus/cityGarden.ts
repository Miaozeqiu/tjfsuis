import type { Pen } from './paint'
import type { MapSeason } from '../gameContent'

// Flower locations follow the spring guide. The colours indicate the
// dominant blooms at each spot, not an inventory of individual plants.
// https://www.sohu.com/a/1001130834_121117449
export const flowerBeds = [
  [40, 40.88, 4.5, 0.56, 'yellowRose'],
  [28.6, 50.2, 4.2, 0.62, 'wisteria'],
  [53, 50.33, 2.3, 0.73, 'sage'],
  [80, 36.63, 4.8, 0.78, 'lilac'],
  [18, 76.94, 4.25, 0.68, 'peony'],
  [68.5, 22, 1.04, 4.5, 'peony'],
] as const

// Approximate centre and extents of the three beds on the south axis.
export const gardenSign = { x: 50, y: 44.35 }
export const parterres = [
  [50, 36.85, 2.6, 4.65, '#dc4c4c'],
  [50, 40.96, 2.55, 2.92, '#e84b44'],
  [50, 43.36, 2.33, 1.33, '#ffa42c'],
] as const
const stone = '#ebbc87',
  white = '#fff2bd',
  shade = '#96614d'

export function cityGarden(p: Pen, season: MapSeason) {
  const { box, oval, random, line } = p
  const snowy = season === 'winter',
    fall = season === 'fall'
  const dark = snowy ? '#7793ac' : '#35533a'
  const leaf = snowy ? '#dbeafa' : fall ? '#b78936' : '#78ab3a'
  const highlight = snowy ? '#fffaff' : fall ? '#f6bc54' : '#b5da62'
  function planting(x: number, y: number, w: number, h: number, tint: string, round = false) {
    for (let j = 0; j < h; j += 2) {
      const r = round ? Math.floor((Math.sqrt(1 - ((2 * j) / h - 1) ** 2) * w) / 2) : w / 2
      for (let i = 0; i < 2 * r - 2; i += 2) {
        const u = x + i - r + random(2),
          v = y + j - h / 2 + random(2)
        box(u, v, 4, 4, dark)
        box(u, v - 1, 3, 3, leaf)
        box(u, v - 1, 2, 1, highlight)
        if (!snowy && random(5)) {
          box(u + 1, v - 1, 2, 2, shade)
          box(u + 1, v - 2, 2, 2, tint)
          box(u + 1, v - 2, 1, 1, random(3) ? white : '#fff8f6')
        }
      }
    }
  }
  const x = 50 * 16 + 8,
    y = 38 * 16 + 8
  // Concentric bands in the forecourt paving, then low stone edging.
  for (let i = 0; i < 3; i++) {
    oval(x, y + 64, 31 - i * 2, 33 - i * 2, ['#bd8c72', '#f7dcac', '#eac99e'][i])
  }
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16
    line(
      x + 23 * Math.cos(a),
      y + 64 + 24 * Math.sin(a),
      x + 30 * Math.cos(a),
      y + 64 + 31 * Math.sin(a),
      '#bd926f',
    )
  }
  for (const [i, j, w, h, c] of parterres) {
    const a = i * 16 + 8,
      b = j * 16 + 8
    if (j < 43) {
      box(a - w * 8 - 3, b - h * 8 - 3, w * 16 + 6, h * 16 + 8, shade)
      box(a - w * 8 - 3, b - h * 8 - 4, w * 16 + 6, h * 16 + 6, white)
      box(a - w * 8 - 1, b - h * 8 - 2, w * 16 + 2, h * 16 + 3, dark)
    }
    planting(a, b, w * 16, h * 16, c, j > 43)
  }
  for (const s of [-1, 1]) {
    for (const v of [31, 33]) {
      const a = x + s * 12,
        b = v * 16 + 7
      oval(a + 1, b + 4, 10, 6, dark)
      oval(a, b - 1, 10, 9, leaf)
      oval(a - 2, b - 4, 8, 6, highlight)
      for (let i = 0; i < 27; i++) box(a - 8 + random(15), b - 7 + random(9), 2, 1, random(3) ? leaf : dark)
    }
    for (let j = 0; j < 6; j++) {
      const a = x + s * (s > 0 ? 52 : 47),
        b = 34 * 16 + j * 18
      box(a - 3, b, 8, 5, shade)
      box(a - 3, b - 14, 8, 16, stone)
      box(a - 3, b - 14, 2, 16, white)
    }
  }
  // Low plinth and a roughly dressed stone in the separate motto garden.
  const u = 40 * 16 + 8,
    v = 42 * 16 + 13
  oval(u + 3, v + 3, 37, 10, '#47324444')
  for (let i = -19; i <= 19; i++) {
    const top = -40 + Math.floor(2 * Math.sin(i * 0.34) + Math.max(0, Math.abs(i) - 12) * 1.63 - i * 0.21)
    const b = -1 - Math.max(0, Math.abs(i) - 14)
    box(u + i, v + top, 1, b - top, '#634446')
    box(u + i, v + top + 1, 1, b - top - 2, '#d39578')
    box(u + i, v + top + 1, 1, 1 + random(2), '#ffcf94')
    if (i % 2) box(u + i, v + top + 4 + random(4), 1, 2, '#b38672')
  }
  for (let j = 0; j < 4; j++) {
    p.title(u - 5, v - 32 + j * 8, '德业竞进'[j], '#8e352c', 8)
    p.title(u + 5, v - 32 + j * 8, '中外求索'[j], '#8e352c', 8)
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const a = u + s * (14 + 3 * j),
        b = v - 4 - (j % 3)
      oval(a, b, 7, 7, dark)
      oval(a - 1, b - 2, 6, 5, leaf)
      oval(a - 2, b - 4, 4, 3, highlight)
    }
  for (const [i, j, w, h, variety] of flowerBeds) {
    const summer = season === 'summer'
    const tint = {
      yellowRose: '#ffd126',
      peony: '#ff7897',
      lilac: '#c795e3',
      wisteria: '#aa76db',
      sage: '#7864df',
    }[variety]
    planting(
      16 * i + 8,
      16 * j + 8,
      w * 16,
      h * 16,
      fall || (summer && variety !== 'sage') || (!summer && variety === 'sage') ? leaf : tint,
    )
  }
  gardenLetters(p)
}

// M31. Small lettering stays legible at one source pixel per stroke.
function gardenLetters({ box, oval }: Pen) {
  const x = gardenSign.x * 16 + 8,
    y = Math.round(gardenSign.y * 16 + 8)
  const glyphs = [
    [31, 4, 4, 4, 4, 4, 31],
    [10, 31, 31, 31, 14, 4, 0],
    [31, 4, 4, 4, 4, 4, 4],
    [31, 16, 16, 30, 16, 16, 16],
    [15, 16, 16, 14, 1, 1, 30],
    [17, 17, 17, 17, 17, 17, 14],
  ]
  oval(x, y, 23, 3, '#49314254')
  box(x - 20, y - 3, 40, 4, '#2c304c')
  box(x - 19, y - 2, 38, 1, '#486c99')
  for (const layer of [0, 1])
    for (const [i, glyph] of glyphs.entries()) {
      const u = x - 17 + i * 6
      for (const [r, bits] of glyph.entries())
        for (let j = 0; j < 5; j++) {
          if ((bits & (16 >> j)) === 0) continue
          if (layer === 0) box(u + j - 1, y - 11 + r, 3, 3, '#fff0bd')
          else box(u + j, y - 10 + r, 1, 1, i === 1 ? '#d63428' : '#204d84')
        }
    }
}
