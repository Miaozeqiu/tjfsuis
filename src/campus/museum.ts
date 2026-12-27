import { illuminated } from './lighting'
import { paint } from './paint'
import type { Prop } from './maps'

const ink = '#41293a',
  sand = '#d1a37d',
  stone = '#ffe0b2',
  light = '#fff1ce',
  shade = '#88504a'
// M10 aerial and M11–M14. In the north-up plan the original entrance
// is at the west end. There is only one approach to the main plaque.
export function museum(prop: Prop, night: boolean) {
  const w = prop.width * 16
  if (prop.section === 'side') {
    const p = paint(w, 73)
    const { box } = p
    box(0, 0, w, 58, ink)
    box(2, 0, w - 4, 58, '#91706a')
    for (let y = 0; y < 58; y += 6) box(2, y, w - 4, 1, '#b99277')
    for (const a of [1, w - 3]) {
      box(a, 0, 2, 58, stone)
      for (let j = 1; j < 58; j += 5) box(a, j, 2, 1, shade)
    }
    // A strip of glazed wall under the roof. The upper corridor spans
    // the courtyard and lands on a wider stair at its southern end.
    for (let k = 0; k < 5; k++) {
      const b = 4 + k * 9
      box(1, b, 4, 7, ink)
      box(2, b + 1, 2, 5, night ? illuminated('#fbbe66') : '#7794a6')
      box(1, b + 3, 3, 1, stone)
    }
    box(0, 46, w, 22, ink)
    box(0, 47, w, 20, '#b76851')
    box(0, 47, w, 2, light)
    for (const x of [2, 9]) {
      box(x, 51, 4, 12, ink)
      box(x + 1, 52, 2, 8, '#416270')
    }
    return p.canvas
  }
  const north = prop.section !== 'south'
  const h = north ? 74 : 56
  const p = paint(w, h, prop.y + 39)
  const { box, random } = p
  function brick(x: number, y: number, width: number, height: number, body: string) {
    box(x, y, width, height, ink)
    box(x + 1, y + 1, width - 2, height - 2, body)
    for (let j = y + 2; j < y + height - 2; j += 3)
      for (let a = x + 2 + random(4); a < x + width - 5; a += 6) {
        if (random(3)) box(a, j, 4, 1, random(2) ? '#ef92643d' : '#5d283e4d')
      }
  }
  function sash(x: number, y: number, n: number) {
    const length = 3 * n + 2,
      lit = night && random(6) > 1
    box(x - 1, y - 2, length + 2, 13, shade)
    box(x, y, length, 10, ink)
    for (let i = 0; i < n; i++) {
      box(x + 1 + 3 * i, y + 1, 2, 8, lit ? illuminated('#e68949') : '#35405a')
      box(x + 1 + 3 * i, y + 1, 2, 4, lit ? illuminated('#ffd97c') : '#6894ab')
      box(x + 1 + 3 * i, y + 1, 1, 2, lit ? light : '#b5d3cc')
      box(x + 3 + 3 * i, y, 1, 10, sand)
    }
    box(x - 1, y - 2, length + 2, 2, stone)
    box(x, y - 2, length, 1, light)
    box(x - 1, y + 9, length + 2, 1, light)
    box(x, y + 10, length, 1, sand)
  }
  function roof(x: number, end: number, y: number) {
    box(x, y, end - x, 12, ink)
    box(x + 1, y + 1, end - x - 2, 9, '#89746b')
    for (let u = x + 5; u < end - 4; u += 6) box(u, y + 2, 1, 7, '#68505a')
    box(x + 1, y + 1, end - x - 2, 1, stone)
    box(x, y + 9, end - x, 4, shade)
    box(x, y + 9, end - x, 1, light)
    box(x, y + 10, end - x, 1, sand)
  }
  brick(1, 13, w - 2, h - 13, '#ac503b')
  roof(0, w, 6)
  for (let i = north ? 65 : 3; i < w - 15; i += 19) {
    box(i, 19, 2, h - 19, '#7d4241')
    box(i, 19, 1, h - 19, '#ce785b')
    for (let j = 0; j < (north ? 3 : 2); j++) sash(i + 4, 22 + j * 16, 3)
  }
  box(2, h - 8, w - 4, 7, '#997160')
  box(2, h - 8, w - 4, 2, sand)
  for (let i = north ? 68 : 6; i < w - 4; i += 10) box(i, h - 5, 6, 3, ink)
  for (const a of [2, w - 6]) box(a, 18, 4, h - 21, '#795252')
  if (north) {
    brick(0, 10, 64, h - 10, '#bd5d45')
    roof(0, 65, 3)
    for (const a of [2, 57]) {
      box(a, 15, 5, h - 18, '#694348')
      box(a, 15, 1, h - 18, '#d0966e')
      for (let j = 0; j < 14; j++) box(a + 1, 16 + j * 4, 3, 3, '#946057')
    }
    for (let i = 0; i < 3; i++) {
      const u = 9 + i * 16
      for (let j = 0; j < 3; j++) if (j !== 2 || i !== 1) sash(u, 20 + j * 16, 4)
    }
    box(7, h - 9, 50, 8, '#b78b6c')
    box(7, h - 9, 50, 2, stone)
    for (const x of [20, 42]) box(x, h - 26, 2, 24, shade)
    box(22, h - 23, 20, 23, ink)
    box(24, h - 22, 16, 21, '#273945')
    for (let u = 0; u < 5; u++) box(25 + 3 * u, h - 22, 2, 4, night ? illuminated('#f5b460') : '#64869a')
    for (const x of [25, 32]) {
      box(x, h - 17, 7, 15, '#416054')
      box(x + 1, h - 16, 5, 7, night ? illuminated('#e89848') : '#203945')
      box(x + 1, h - 8, 5, 5, '#304e4a')
      box(x + 1, h - 15, 2, 5, night ? illuminated('#f7cf67') : '#638f94')
      box(x + 3, h - 8, 1, 2, light)
    }
    for (let i = 0; i < 2; i++) {
      box(18 + 23 * i, h - 25, 5, 25, sand)
      box(19 + 23 * i, h - 24, 3, 21, stone)
      box(17 + 23 * i, h - 6, 7, 5, '#af7760')
    }
    for (let j = 0; j < 4; j++) box(16 + 3 * j, h - 25 - j, 32 - 6 * j, 2, stone)
    box(19, 1, 26, 11, ink)
    box(20, 2, 24, 9, stone)
    box(22, 5, 20, 1, shade)
    box(24, 7, 16, 1, shade)
    box(20, h - 2, 24, 2, stone)
  } else {
    for (const x of [7, w - 16]) {
      box(x, 1, 10, 11, ink)
      box(x + 1, 2, 8, 8, '#a65740')
      box(x, 1, 10, 2, stone)
    }
    box(w - 34, 20, 3, 29, '#6c4041')
    for (let i = 0; i < 7; i++) box(w - 34, 21 + i * 4, 2, 3, '#aa6c51')
  }
  return p.canvas
}
