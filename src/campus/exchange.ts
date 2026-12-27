import { illuminated } from './lighting'
import { paint } from './paint'

// International Exchange Centre. On M46 the end wall has a short
// centre window strip and a vertical inscription beside the corner.
export function exchange(night: boolean) {
  const w = 240,
    h = 164,
    r = 213
  const { box, oval, title, canvas, random } = paint(w, h, 46)
  const ink = '#48283c',
    stone = '#ffe5ad',
    white = '#fff4d5',
    shade = '#a07665',
    clay = '#b85343'
  function pane(x: number, y: number, wide: number, tall: number) {
    const lit = night && random(6) > 1
    box(x, y, wide, tall, ink)
    box(x + 1, y + 1, wide - 2, tall - 2, lit ? illuminated('#ffac58') : '#42738f')
    box(x + 1, y + 1, wide - 3, Math.floor(tall / 2), lit ? illuminated('#ffe695') : '#87b1bd')
    box(x + 2, y + 2, 1, tall - 3, lit ? illuminated('#fff7ba') : '#b7dbcf')
    box(x + Math.floor(wide / 2), y, 1, tall, stone)
    box(x, y + tall, wide, 1, shade)
  }
  function band(y: number, t: number) {
    box(0, y, r + 2, t, ink)
    box(0, y + 1, r + 2, t - 2, shade)
    box(0, y + 1, r + 2, 1, white)
    box(0, y + 2, r + 2, 1, stone)
  }
  for (let j = 0; j < 26; j++) {
    const u = r + j,
      b = Math.floor(j * 0.73)
    box(u, 23 - b, 1, 141, ink)
    box(u, 24 - b, 1, 138, '#813b42')
    box(u, 137 - b, 1, 24, shade)
    box(u, 26 - b, 1, 2, stone)
    box(u, 42 - b, 1, 3, stone)
    box(u, 135 - b, 1, 3, stone)
  }
  for (let j = 0; j < 10; j++) pane(r + 14, 34 + j * 9, 5, 6)
  for (const [i, t] of [...'国际交流中心'].entries()) title(r + 7, 49 + i * 10, t, '#fff0b7', 8)
  box(0, 22, r + 1, h - 22, ink)
  box(1, 22, r - 1, h - 23, clay)
  for (let j = 0; j < 22; j++) {
    box(j + 1, 22 - j * 0.74, r - 1, 2, ink)
    box(j + 3, 22 - j * 0.74, r - 6, 1, j % 5 === 1 ? '#9e7260' : '#ce9d74')
  }
  box(73, 1, 54, 12, ink)
  box(74, 2, 52, 10, shade)
  box(74, 2, 52, 2, stone)
  for (let i = 0; i < 19; i++) {
    const x = 5 + i * 11
    box(x - 2, 43, 2, 94, '#88353a')
    for (let j = 0; j < 10; j++) pane(x, 45 + j * 9, 7, 6)
  }
  for (let j = 0; j < 10; j++) box(2, 52 + j * 9, r - 3, 1, '#e98565')
  for (const k of [2, 76, 136, 208]) {
    box(k, 25, 3, 112, ink)
    box(k, 25, 2, 112, '#e8835c')
  }
  for (let i = 0; i < 16; i++) {
    const x = 4 + i * 13
    pane(x, 28, 10, 12)
    box(x + 11, 23, 2, 20, stone)
  }
  band(22, 5)
  band(40, 5)
  box(2, 136, r - 3, 25, '#b09278')
  for (let j = 0; j < 7; j++) box(2, 137 + j * 4, r - 3, 1, '#93705e')
  for (let i = 0; i < 11; i++) {
    const x = 4 + i * 19
    oval(x + 8, 148, 9, 9, stone)
    oval(x + 8, 148, 8, 8, ink)
    oval(x + 8, 148, 6, 6, '#6d9da2')
    pane(x + 1, 148, 15, 12)
    for (const k of [-4, 0, 4]) box(x + 8 + k, 143, 1, 17, ink)
  }
  band(133, 5)
  box(82, 144, 50, 18, ink)
  for (let j = 0; j < 5; j++) pane(87 + j * 8, 145, 8, 13)
  for (const x of [81, 129]) box(x, 142, 4, 18, white)
  for (const y of [140, 159]) bandAtDoor(y)
  function bandAtDoor(y: number) {
    box(78, y, 58, 5, ink)
    box(79, y + 1, 56, 3, shade)
    box(79, y + 1, 56, 1, stone)
  }
  return canvas
}
