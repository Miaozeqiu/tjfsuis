import { illuminated } from './lighting'
import { paint } from './paint'
import type { Prop } from './maps'

// A14–16/B02. Continue the dark deck around the cream corner
// and leave the front of all four teaching residences exposed.
export function edgeSprite(q: Prop, night: boolean) {
  const east = q.eastEdge === 'east',
    sheds = q.eastEdge === 'pale'
  const w = q.width * 16,
    h = (q.depth ?? 1) * 16 + (east ? 4 : sheds ? 19 : 24)
  const p = paint(w, h, q.y),
    { box, line, random } = p
  const ink = '#4c3241',
    cream = '#ffebce',
    tile = '#c56043',
    grey = '#a28475'
  function glass(x: number, y: number, w: number, h: number, lit: boolean) {
    box(x - 1, y - 1, w + 2, h + 2, ink)
    box(x, y, w, h, lit ? illuminated('#ffc25d') : '#527184')
    box(x, y, w, 2, lit ? illuminated('#fff4a9') : '#9ac0c6')
    for (let k = 4; k < w; k += 5) box(x + k, y, 1, h, cream)
  }
  box(0, 0, w, h, ink)
  if (sheds) {
    const d = h - 44
    box(2, d, w - 4, h - d - 2, '#e1bd7b')
    for (let j = 0; j < 3; j++)
      for (const s of [-1, 1]) glass(w / 2 + 17 * s - 3, d + 3 + j * 13, 7, 8, night && random(2) === 1)
    for (let i = 0; i < 2; i++) {
      const z = h - 5 - i * 13
      const x = w / 2 - 18
      const t = i ? -1 : 1
      for (let j = 0; j < 19; j++) {
        const u = t === 1 ? j : 18 - j
        box(x + j * 2, z - Math.round(u * 0.69), 3, 3, ink)
        box(x + j * 2, z - Math.round(u * 0.69), 3, 1, grey)
        if (j % 3 === 0) box(x + j * 2, z - Math.round(u * 0.69) - 5, 1, 6, ink)
      }
      line(x, z - 5 - (i ? 13 : 0), x + 36, z - 5 - (i ? 0 : 13), ink)
    }
    box(1, 1, w - 2, d - 1, tile)
    box(w / 2, 1, w / 2 - 1, d - 1, '#914138')
    for (let y = 2; y < d - 2; y += 4) box(2, y, w - 4, 1, '#5c313855')
    box(w / 2 - 1, 1, 2, d - 1, '#ffc477')
    box(1, d - 2, w - 2, 2, cream)
    return p.canvas
  }
  const d = east ? h - 1 : h - 44
  box(1, 1, w - 2, d, cream)
  box(3, 3, w - 6, d - 6, tile)
  box(7, 6, w - 14, d - 12, '#604f56')
  const l = east ? d : w
  for (let u = 12; u < l - 10; u += 12) {
    const x = east ? w - 21 : u,
      y = east ? u : 10
    box(x, y, 7, 5, ink)
    box(x, y, 6, 3, '#baa798')
    box(x, y, 6, 1, cream)
  }
  if (east) return p.canvas
  box(2, d, w - 4, h - d - 2, cream)
  for (let x = 4; x < w - 47; x += 24) {
    for (let k = 0; k < 4; k++) {
      const y = d + 2 + 10 * k
      box(x, y, 20, 10, k === 3 ? grey : '#ae5745')
      glass(x + 2, y + 1, 16, 5, night && random(3) === 1)
      box(x + 12, y + 6, 5, 3, grey)
      box(x + 12, y + 6, 5, 2, cream)
    }
    box(x - 3, d, 2, 42, '#d0b69e')
  }
  const corner = w - 47
  box(corner, 12, 47, h - 12, ink)
  box(corner + 2, 13, 43, h - 15, '#e7c399')
  for (let k = 0; k < 4; k++) {
    glass(corner + 9, h - 12 - 12 * k, 28, 8, night && random(2) === 1)
    box(corner + 3, h - 4 - 12 * k, 41, 2, cream)
  }
  for (let j = 0; j < 16; j++) {
    box(corner + 15 - j, j, 16 + j * 2, 1, ink)
    box(corner + 16 - j, j, 14 + j * 2, 1, j % 4 ? tile : '#e7844c')
  }
  box(corner, 16, 47, 2, cream)
  return p.canvas
}
