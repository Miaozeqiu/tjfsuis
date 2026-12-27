import { illuminated } from './lighting'
import { paint } from './paint'
import { edges, spriteCentre, yardTile, type NorthBuilding } from './northYard'

type XY = [number, number]
// Extrude each visible side in pixel columns. This retains the angle
// of the site without rotating window mullions or resampling a sprite.
export function northSprite(b: NorthBuilding, night: boolean) {
  const { x, bottom, w } = spriteCentre(b)
  const height = 7 + b.rows * 11
  const shape = edges(b).map(yardTile)
  const h = Math.ceil((bottom - Math.min(...shape.map((q) => q[1]))) * 16) + height + 3
  const p = paint(w * 16, h, b.index + 5)
  const { box, line } = p
  const [a, c, d, e] = shape.map(
    ([u, v]): XY => [Math.round((u - x + w / 2 - 0.5) * 16), Math.round(h + (v - bottom) * 16) - height],
  )
  const ink = '#42323c',
    ivory = '#f5e1bb'
  function wall([x, y]: XY, [u, v]: XY, side = false) {
    const span = u - x
    const n = Math.max(2, Math.round(span / (side ? 6 : 15)))
    const pitch = span / n
    for (let j = 0; j <= span; j++) {
      const ry = Math.round(y + ((v - y) * j) / span)
      const q = Math.floor(j / pitch),
        t = j / pitch - q
      const px = x + j
      box(px, ry, 1, height, ink)
      if (!j || j === span) continue
      box(px, ry + 1, 1, height - 3, side ? '#966f60' : b.wall)
      box(px, ry + height - 4, 1, 2, '#917568')
      for (let r = 0; r < b.rows; r++) {
        const base = ry + 11 * r + 4
        if (!side && b.rows === 1 && q === 2) {
          box(px, base - 1, 1, 12, ink)
          if (t > 0.08 && t < 0.92)
            for (let k = 0; k < 5; k++) {
              box(px, base + k * 2, 1, 1, '#b9ab96')
              box(px, base + k * 2 + 1, 1, 1, '#695768')
            }
        } else if (t > 0.16 && t < 0.84) {
          const lit = night && (q + r) % 3 === 1
          box(px, base, 1, 9, ink)
          if (t > 0.16 + 1 / pitch && t < 0.84 - 1 / pitch) {
            box(px, base + 1, 1, 7, lit ? illuminated('#e4a357') : '#485e78')
            box(px, base + 1, 1, 2, lit ? illuminated('#fff5ad') : '#8ab1c0')
            if (!side && Math.abs(t - 0.5) < 0.54 / pitch) box(px, base + 1, 1, 7, ivory)
          }
          box(px, base + 8, 1, 1, ivory)
        }
      }
    }
  }
  wall(a, e, true)
  wall(e, d)
  const lerp = ([x, y]: XY, [u, v]: XY, t: number): XY => [
    Math.round(x + (u - x) * t),
    Math.round(y + (v - y) * t),
  ]
  const rows = Math.max(e[1] - a[1], d[1] - c[1])
  for (let j = 0; j <= rows; j++) {
    const left = lerp(a, e, j / rows),
      right = lerp(c, d, j / rows)
    line(...left, ...right, b.roof)
    line(left[0], left[1] + 1, right[0], right[1] + 1, b.roof)
  }
  const n = Math.ceil((d[0] - e[0]) / 6)
  for (let j = 1; j < n; j++) {
    const [x, y] = lerp(a, c, j / n),
      [u, v] = lerp(e, d, j / n)
    line(x, y, u, v, '#301d304a')
    line(x + 1, y, u + 1, v, '#fff3de64')
  }
  for (const [q, r] of [
    [a, c],
    [c, d],
    [d, e],
    [e, a],
  ]) {
    line(...q, ...r, ink)
    line(q[0], q[1] + 1, r[0], r[1] + 1, ivory)
  }
  const ends = b.d > b.w ? [lerp(a, c, 0.5), lerp(e, d, 0.5)] : [lerp(a, e, 0.5), lerp(c, d, 0.5)]
  line(...ends[0], ...ends[1], '#dfcdb5')
  return p.canvas
}
