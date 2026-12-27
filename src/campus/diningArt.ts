import { illuminated } from './lighting'
import { type Restaurant } from './dining'
import { paint } from './paint'

// Project the east gable beside the long south wall. Keep individual
// mullions vertical, as on the angled maintenance buildings farther north.
export function restaurantArt(hall: Restaurant, night: boolean) {
  const first = hall.levels === 2
  const p = paint(208, 120, 31)
  const { box, line, oval, random } = p
  const ink = '#432738',
    red = '#ad4c37',
    shade = '#85363a',
    dark = '#6b2b37'
  const light = '#f59b57',
    cream = '#ffe5b2',
    stone = '#cda57a'
  const glass = (x: number, y: number, w: number, h: number) => {
    const lit = night && random(4) !== 0
    box(x - 1, y - 1, w + 2, h + 2, ink)
    box(x, y, w, h, lit ? illuminated('#f1a353') : '#45546b')
    box(x, y, w, Math.ceil(h * 0.38), lit ? illuminated('#fff49a') : '#80a4ac')
    if (w > 3) box(x, y, 1, h, lit ? cream : '#afc6be')
    box(x - 1, y + h, w + 2, 1, stone)
  }
  function stair(x: number, y: number) {
    box(x - 12, y - 61, 25, 62, ink)
    box(x - 11, y - 60, 23, 59, red)
    for (let i = 0; i < 11; i++) box(x - 9, y - 6 - i * 5, 18, 1, shade)
    for (const s of [-1, 1]) {
      box(x + 8 * s - 2, y - 59, 5, 58, dark)
      box(x + 8 * s - 1, y - 59, 2, 56, '#df6945')
      box(x + 8 * s - 2, y - 56, 5, 2, cream)
      box(x + 8 * s - 2, y - 6, 5, 4, stone)
    }
    glass(x - 2, y - 35, 5, 26)
    box(x - 4, y - 40, 9, 1, cream)
    box(x - 4, y - 38, 9, 1, cream)
    box(x - 6, y - 55, 13, 13, cream)
    box(x - 5, y - 54, 11, 11, shade)
    for (const s of [-1, 1]) for (const t of [-1, 1]) line(x, y - 49 + s * 4, x + t * 4, y - 49, cream)
    box(x - 11, y - 59, 23, 2, stone)
    box(x - 9, y - 70, 19, 10, ink)
    box(x - 5, y - 68, 11, 7, night ? '#6e4635' : '#7c9b9f')
    for (const s of [-1, 1]) box(x + 7 * s - 1, y - 69, 2, 9, red)
    for (let i = 0; i <= 11; i++) {
      box(x - i - 1, y - 81 + i, 3 + i * 2, 1, ink)
      box(x - i, y - 81 + i, 1 + i * 2, 1, i % 3 ? shade : dark)
      box(x - i, y - 81 + i, i, 1, i % 3 ? '#da5137' : red)
      box(x - i, y - 81 + i, 1, 1, light)
    }
    box(x, y - 86, 1, 6, ink)
    oval(x, y - 84, 1, 1, cream)
  }
  if (first) stair(194, 87)
  // North roof and narrow flat ridge, behind the two tile slopes.
  for (let i = 0; i < 22; i++) {
    box(54 - i, 10 + i, 146 + i, 1, i % 3 ? '#8b3039' : dark)
  }
  box(51, 9, 124, 7, ink)
  box(51, 10, 123, 4, '#776365')
  for (let j = 0; j < 6; j++) {
    box(59 + 17 * j, 6, 7, 6, ink)
    box(60 + 17 * j, 5, 5, 6, shade)
    box(59 + 17 * j, 5, 7, 1, cream)
  }
  box(5, 70, 148, 50, ink)
  box(6, 71, 146, 47, red)
  for (let i = 0; i < 8; i++) box(9, 78 + i * 5, 143, 1, '#803338')
  for (const y of [79, 101]) {
    for (let j = 0; j < 21; j++) {
      const x = 26 + j * 6
      glass(x, y, 5, 12)
      box(x - 1, y - 1, 1, 14, j % 3 ? '#ffda96' : light)
      box(x, y + 4, 5, 1, '#342736')
    }
    box(23, y + 13, 129, 2, dark)
    box(23, y + 15, 129, 1, '#df7b4b')
  }
  // Receding eave on the east end.
  for (let x = 151; x < 203; x++) {
    const v = x - 151,
      b = 119 - Math.round(v * 0.89)
    const h = Math.round(45 + Math.min(20, Math.min(v, 51 - v) * 0.96))
    box(x, b - h, 1, h, ink)
    box(x, b - h + 1, 1, h - 2, v % 5 === 0 ? '#8c3731' : '#983b32')
    box(x, b - 4, 1, 3, '#c59470')
    box(x, b - h, 1, 2, v <= 25 ? light : shade)
    const i = Math.abs(x - 178)
    if (i >= 9 && i <= 24 && i % 4 < 2) {
      box(x, b - 39, 1, 30, ink)
      box(x, b - 38, 1, 26, night ? illuminated('#ffd261') : '#7b97a1')
      box(x, b - 21, 1, 2, ink)
      box(x, b - 44, 1, 3, dark)
    }
  }
  for (let j = 0; j < 56; j++) {
    const x = 49 - Math.round(j * 0.41)
    const right = 175 - Math.round(j * 0.407)
    box(x, 14 + j, right - x + 1, 1, j % 4 === 0 ? dark : first ? '#bb4433' : '#953143')
    box(x, 14 + j, right - x, 1, j % 4 === 1 ? '#ffba6b51' : '#7d23342e')
    for (let k = x + 2; k < right; k += 5) box(k, 14 + j, 1, 1, j % 4 === 0 ? dark : '#ffd0624a')
    box(right, 14 + j, 2, 1, light)
  }
  box(18, 70, 137, 4, ink)
  box(19, 70, 134, 2, cream)
  if (!first)
    for (const x of [59, 90, 121]) {
      box(x, 49, 23, 13, ink)
      box(x + 1, 50, 21, 11, red)
      glass(x + 3, 52, 17, 6)
      for (let j = 1; j < 4; j++) box(x + 2 + 4 * j, 52, 1, 6, cream)
      box(x - 1, 48, 25, 2, stone)
      box(x + 1, 46, 23, 2, dark)
    }
  // Flat service end projecting above the eaves.
  box(1, 45, 29, 74, ink)
  box(2, 46, 27, 72, '#ae553f')
  for (let j = 0; j < 16; j++) box(2 + j, 45 - j, 28, 1, '#66505a')
  line(2, 45, 18, 29, cream)
  line(18, 29, 46, 29, stone)
  box(0, 45, 31, 4, ink)
  box(1, 46, 29, 2, cream)
  for (const x of [6, 15]) glass(x, 67, 5, 7)
  box(24, 48, 2, 69, stone)
  box(3, 114, 26, 4, shade)
  for (let j = 0; j < 4; j++) box(6, 100 + j * 2, 9, 1, dark)
  // White branch glazing, entrance doors and east-facing sign.
  const x = 178
  if (first) {
    box(x - 1, 13, 2, 17, cream)
    for (const s of [-1, 1]) box(x + s * 4, 22, 2, 2, stone)
  } else {
    oval(x, 31, 5, 5, ink)
    oval(x, 31, 4, 4, '#799bb4')
    box(x, 27, 1, 8, stone)
    box(x - 4, 31, 9, 1, stone)
  }
  box(x - 9, 39, 19, 56, dark)
  box(x - 10, 37, 21, 2, stone)
  oval(x, 50, 7, 7, cream)
  oval(x, 50, 6, 6, ink)
  glass(x - 5, 50, 11, 11)
  box(x, 45, 1, 16, cream)
  for (let j = 0; j < 3; j++) for (const s of [-1, 1]) line(x, 49 + 4 * j, x + 5 * s, 52 + 4 * j, cream)
  glass(x - 7, 68, 15, 24)
  for (let i = -1; i <= 1; i++) box(x + i * 5, 68, 1, 25, cream)
  box(x - 7, 76, 15, 1, cream)
  box(x - 10, 62, 21, 6, ink)
  box(x - 10, 62, 21, 2, cream)
  for (const s of [-1, 1]) box(x + s * 9, 67, 1, 27, stone)
  if (!first) stair(149, 118)
  return p.canvas
}
