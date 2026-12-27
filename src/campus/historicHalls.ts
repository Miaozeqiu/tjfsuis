import { illuminated } from './lighting'
import type { Prop } from './maps'
import { paint } from './paint'

// M04/M25. West spine, three east-facing wings and two open courts.
// Use the visible long face for the portico or arcade on Changcheng Rd.
export function historicHall(p: Prop, night: boolean) {
  const admin = p.name === '行政楼'
  const width = p.width * 16,
    h = (p.depth ?? 1) * 16 + 39
  const { canvas, box, oval, line, random } = paint(width, h, admin ? 107 : 116)
  const ink = '#402b38',
    brick = admin ? '#b55740' : '#a2503e',
    red = '#74333a',
    sand = '#d69b63',
    stone = '#ffe6b8',
    white = '#fff5d6'
  function pane(x: number, y: number, w = 9, arch = false) {
    const lit = night && random(7) > 2
    box(x, y, w, 11, ink)
    box(x + 1, y + 1, w - 2, 9, lit ? illuminated('#ffa84d') : '#43708a')
    box(x + 1, y + 2, w - 2, 4, lit ? illuminated('#fff2ab') : '#7db2bb')
    box(x + 1, y + 4, w - 2, 1, ink)
    if (arch) {
      oval(x + (w >> 1), y + 1, w >> 1, 4, stone)
      oval(x + (w >> 1), y + 1, (w >> 1) - 1, 3, ink)
    }
    box(x + (w >> 1), y, 1, 10, stone)
    box(x - 1, y + 10, w + 2, 2, sand)
    box(x - 1, y + 10, w + 2, 1, white)
  }
  function roof(x: number, y: number, w: number) {
    for (let k = 0; k < 17; k++) {
      const inset = Math.max(0, 8 - Math.abs(k - 7))
      const l = x + inset
      box(l, y + k, w - inset * 2, 1, k < 6 ? '#91443a' : k === 7 ? ink : k % 3 ? '#d86139' : '#a84632')
      if (k === 8) box(l, y + k, w - inset * 2, 1, '#ffb864')
      if (k > 8) for (let j = 0; j < w - 18; j += 4) box(x + j + 10, y + k, 1, 1, '#8e3b31')
      for (const t of [l, x + w - inset - 1]) box(t, y + k, 1, 1, ink)
    }
  }
  function wing(y: number) {
    const w = width - 44
    box(46, y - 45, w - 2, 48, '#401d343d')
    box(42, y - 47, w, 47, ink)
    box(43, y - 44, w - 2, 42, brick)
    for (let k = 0; k < w * 2; k++)
      box(44 + random(w - 6), y - 33 + random(29), 2, 1, k % 3 ? '#e8855348' : '#6d263756')
    for (let i = 0; i < 7; i++) {
      const x = 47 + i * 13
      pane(x, y - 29)
      pane(x, y - 14, 9, !admin)
      if (!admin) {
        box(x - 2, y - 13, 2, 11, stone)
        box(x - 3, y - 3, 12, 2, sand)
      }
    }
    box(42, y - 32, w, 2, stone)
    box(42, y - 17, w, 1, sand)
    box(42, y - 3, w, 2, sand)
    roof(40, y - 50, w + 3)
  }
  const ends = [54, Math.round((h + 54) / 2), h]
  for (let i = 0; i < 3; i++) wing(ends[i])
  // Deep eaves of the long return cast a narrow shadow on the courts.
  const len = h - 43
  for (let i = 0; i < len; i++) {
    const k = Math.round(21 * (1 - i / len))
    box(k + 8, 36 + i, 54, 5, '#4526362c')
    box(k, 39 + i, 57, 1, ink)
    box(k + 1, 39 + i, 54, 1, brick)
    box(k + 2, 39 + i, 1, 1, sand)
    box(k + 26, 39 + i, 2, 1, red)
    box(k + 28, 39 + i, 27, 1, i % 4 ? '#b3543b' : '#812f2d')
  }
  for (let i = 0; i < len; i += 15) {
    const k = Math.round(21 * (1 - i / len))
    pane(k + 4, i + 36, 7, !admin)
    box(k + 1, i + 47, 11, 2, sand)
    if (!admin) box(k + 2, i + 48, 12, 1, stone)
  }
  for (let i = 0; i < len + 6; i++) {
    const k = Math.round(21 * (1 - i / len)) + 16
    box(k, 4 + i, 38, 1, ink)
    box(k + 1, 4 + i, 17, 1, i % 4 ? '#df703e' : '#a04432')
    box(k + 18, 4 + i, 19, 1, i % 4 ? red : '#5e3036')
    for (const u of [2, 17, 19]) box(k + u, 4 + i, 1, 1, u === 2 ? stone : '#ff9c4e')
  }
  box(0, h - 34, 54, 34, ink)
  box(1, h - 32, 52, 30, brick)
  for (let i = 0; i < 4; i++) {
    pane(4 + i * 12, h - 30)
    pane(4 + i * 12, h - 14, 9, !admin)
  }
  for (const y of [h - 34, h - 17, h - 3]) box(0, y, 54, 2, stone)
  for (let i = 0; i < 18; i++) line(4 + i, h - 35 - i, 50 - i, h - 35 - i, i % 4 ? red : ink)
  const y = h - (p.y - (p.entrance?.y ?? p.y)) * 16 + 5
  box(0, y - 34, 24, 34, ink)
  box(2, y - 29, 18, 25, '#674233')
  for (const x of [7, 13]) box(x, y - 24, 5, 11, night ? illuminated('#ffd781') : '#416079')
  for (const x of [1, 4, 18, 21]) box(x, y - 30, 2, 25, stone)
  for (let i = 0; i < 3; i++) {
    box(i, y - 6 + i * 2, 24 - i * 2, 2, red)
    box(i, y - 6 + i * 2, 24 - i * 2, 1, stone)
  }
  for (const j of [y - 31, y - 35]) box(0, j, 25, 2, stone)
  box(2, y - 39, 22, 4, admin ? sand : brick)
  for (let i = 0; i < 5; i++) box(2 + i * 5, y - 40, 2, 6, stone)
  box(0, y - 41, 25, 2, white)
  if (!admin) {
    box(1, y + 1, 18, 12, ink)
    box(2, y + 2, 16, 10, '#bd6945')
    for (let i = 0; i < 4; i++) box(3, y + 3 + 2 * i, 11 + (i % 3), 1, i === 1 ? stone : ink)
  }
  return canvas
}
