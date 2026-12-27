import { illuminated } from './lighting'
import type { Prop } from './maps'
import { paint } from './paint'

// The two narrow residential buildings have their entry canopies on
// the sides. Keep the gable entrance for the dining room alone.
export function westSprite(prop: Prop, night: boolean) {
  const { kind, rows } = prop.west!
  const dining = kind === 'dining',
    guest = kind === 'guest',
    balconies = kind === 'experts'
  const flat = kind === 'court' || kind === 'arches',
    ridge = kind === 'ridge'
  const w = prop.width * 16,
    d = (prop.depth ?? 1) * 16,
    mid = w / 2
  const h = rows * 13 + 7
  const p = paint(w, d + h, prop.x)
  const { box, line, random } = p
  const ink = '#422b39',
    cream = '#ffe8bd',
    wall = rows > 1 ? '#b75942' : '#d8b88f',
    edge = '#773837'
  box(0, d - 2, w, h + 2, ink)
  box(2, d, w - 4, h - 2, wall)
  box(2, d + h - 6, w - 4, 4, rows > 1 ? edge : '#90715c')
  for (let j = 0; j < rows; j++) {
    const y = d + 13 * j + 1
    box(2, y, w - 4, 1, cream)
    box(2, y + 1, w - 4, 1, '#40202566')
    const n = guest ? 1 : balconies ? 3 : dining ? 4 : Math.floor(w / 15)
    for (let k = 0; k < n; k++) {
      if (dining && (k === 1 || k === 2)) continue
      const x = Math.floor((w * (k + 0.5)) / n) - 5
      const lit = night && random(4) > 0
      box(x - 1, y + 3, 12, 10, ink)
      box(x, y + 4, 10, 8, lit ? illuminated('#e59843') : '#4b6780')
      box(x, y + 4, 10, 3, lit ? illuminated('#ffec9a') : '#94c2d0')
      box(x, y + 6, 10, 1, ink)
      box(x + 4, y + 6, 1, 6, cream)
      if (kind === 'arches') {
        for (const u of [x - 1, x + 9]) box(u, y + 3, 2, 2, wall)
        box(x + 2, y + 2, 6, 1, edge)
      }
      box(x - 1, y + 12, 12, 1, cream)
    }
    if (balconies)
      for (const a of [1, w - 18]) {
        box(a, y + 7, 17, 7, ink)
        box(a + 1, y + 8, 15, 5, cream)
        box(a + 1, y + 11, 15, 1, '#bb8c70')
      }
  }
  box(0, 0, w, d + 1, ink)
  if (flat) {
    box(1, 1, w - 2, d - 1, '#973f32')
    box(3, 3, w - 6, d - 6, '#887973')
    for (let x = 5; x < w - 6; x += 8) box(x, 3, 1, d - 6, '#6c5b56')
    box(6, 7, 20, 11, ink)
    box(7, 8, 18, 9, '#638b9a')
    for (let x = 8; x < 25; x += 4) box(x, 9, 1, 7, '#a3cad0')
    box(1, d - 1, w - 2, 1, '#f27f53')
  } else {
    box(1, 1, w - 2, d - 1, '#c45735')
    for (let y = 2; y < d - 2; y += 4) {
      box(2, y, w - 4, 1, '#943934')
      box(2, y + 1, w - 4, 1, '#ffb262')
      for (let x = 2 + (y & 4 ? 3 : 0); x < w - 3; x += 7) box(x, y, 1, 4, edge)
    }
    if (!ridge) {
      box(mid, 1, mid - 1, d - 1, '#611c394e')
      box(mid - 2, 1, 4, d - 3, edge)
      box(mid - 1, 2, 2, d - 4, '#f4914d')
      for (let x = 1; x < w - 1; x++) {
        const depth = Math.round(Math.min(x, w - x) * 0.41)
        box(x, d - depth, 1, depth, wall)
        box(x, d - depth - 3, 1, 4, edge)
        box(x, d - depth - 2, 1, 2, cream)
      }
    } else {
      box(1, 1, w - 2, d / 2, '#4d17364b')
      box(1, d / 2, w - 2, 2, '#f18c54')
    }
    if (guest)
      for (let y = 9; y < d - 8; y += 17) {
        box(5, y, 13, 8, edge)
        box(6, y, 10, 4, '#ff9357')
        box(6, y + 4, 10, 3, ink)
        box(6, y + 4, 1, 3, cream)
      }
  }
  if (dining) {
    for (const a of [-1, 0, 1]) box(mid + 7 * a - 1, d - (a ? 5 : 9), 2, a ? 5 : 9, cream)
    box(mid - 14, d + 3, 28, h - 4, ink)
    for (let k = -2; k < 2; k++) {
      const x = mid + 6 * k
      box(x, d + 4, 5, h - 6, night ? illuminated('#ffc067') : '#6b8ca2')
      line(x, d + 24, x + 4, d + 18, cream)
    }
    box(mid - 21, d + 8, 42, 12, edge)
    box(mid - 20, d + 9, 40, 10, '#ffe9ab')
    p.title(mid, d + 14, '教工餐厅', edge, 9)
  } else if (balconies || guest) {
    const a = guest ? 0 : w - 9
    box(a, d / 2 - 7, 9, 19, ink)
    box(a + 1, d / 2 - 6, 7, 16, cream)
    box(a + 2, d / 2 - 5, 5, 14, edge)
    for (let u = 0; u < 3; u++) box(a + 3, d / 2 - 4 + u * 4, 3, 2, '#e4b875')
  }
  return p.canvas
}
