import { basin, shadeAt, stones } from './boyu'
import type { Pen } from './paint'
import type { MapSeason } from '../gameContent'

export function diningPlaza(p: Pen, season: MapSeason) {
  const { box, line, oval } = p
  const x = 46 * 16 + 8,
    y = 83 * 16 + 8
  const dark = '#492f36',
    brown = '#855241',
    stone = '#d4a778',
    cream = '#ffeac2'
  const winter = season === 'winter'
  const green = winter ? '#85b8c9' : season === 'fall' ? '#b3602d' : '#468739'
  const top = winter ? '#e6fff8' : season === 'fall' ? '#ffc451' : '#95c839'
  for (const [r, c] of [
    [49, '#bc8568'],
    [46, '#e5c99c'],
    [39, brown],
    [38, stone],
    [36, cream],
    [34, '#795d56'],
    [33, '#79ccc2'],
    [30, '#3e9caa'],
    [25, '#307e9a'],
  ] as const)
    oval(x, y, r, Math.round(r * 0.86), c)
  for (let i = 0; i < 39; i++) {
    const a = i * 2.39,
      r = 29 * Math.sqrt(i / 39)
    box(
      x + Math.round(r * Math.cos(a)),
      y + r * 0.808 * Math.sin(a),
      2 + (i % 4),
      1,
      i % 2 ? '#559fa7' : '#89ced0',
    )
  }
  for (const s of stones) {
    const a = x + Math.round(3.84 * (s.x - basin.x)),
      b = y + Math.round(3.2 * (s.z - basin.z))
    box(a - 1, b + 1, 3, 2, '#226782')
    box(a - 1, b - 1, 3, 2, '#754f43')
    box(a - 1, b - 2, 3, 2, '#faddab')
  }
  // Curved, cream-coloured seat walls with a gap at each cardinal axis.
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j <= 57; j++) {
      const a = (i * Math.PI) / 2 + 0.32 + j * 0.0163
      const u = x + Math.round(43 * Math.cos(a)),
        v = y + Math.round(38 * Math.sin(a))
      box(u - 1, v - 1, 4, 4, brown)
      box(u - 1, v - 3, 3, 3, stone)
      box(u - 1, v - 4, 3, 2, cream)
    }
  }
  const at = (i: number, r: number, h: number): [number, number] => {
    const a = shadeAt(i, r)
    return [x + Math.round((a.x - basin.x) * 4.39), y + Math.round((a.z - basin.z) * 3.46) - h]
  }
  for (const r of [-1.58, 1.58]) {
    for (let i = 0; i <= 60; i++) {
      const [u, v] = at(i, r, 0)
      if (i % 6 === 0) {
        box(u - 1, v - 16, 4, 18, dark)
        box(u, v - 15, 2, 15, cream)
        box(u - 1, v - 3, 4, 4, brown)
        box(u - 1, v - 3, 4, 1, stone)
      }
      if (i > 0) {
        line(...at(i - 1, r, 16), u, v - 16, dark)
        line(...at(i - 1, r, 17), u, v - 17, brown)
      }
      const [a, b] = at(i, 2.42, 0)
      line(...at(i, -2.21, 0), a + 1, b + 2, '#573d3855')
    }
  }
  for (let i = 0; i <= 60; i++) {
    for (let j = 0; j < 3; j++)
      line(...at(i, -2.55, 17 + j), ...at(i, 2.53, 17 + j), [dark, '#aa5c38', '#e79f55'][j])
  }
  for (const i of [0, 3, 5, 53, 55, 56, 59]) {
    const [a, b] = at(i, 1.6, 14)
    for (let j = 0; j < 3; j++) {
      oval(a, b + j * 4, 3, 4, '#314636')
      oval(a, b + j * 4 - 1, 3, 3, green)
      box(a - 1, b + j * 4 - 3, 2, 1, top)
    }
  }
  // Small flat-roofed service pair west of the square (M04 and A20).
  for (let i = 0; i < 2; i++) {
    const a = 38 * 16 + 1,
      b = (79 + i) * 16 + 5
    box(a, b - 20, 30, 34, dark)
    box(a + 1, b - 18, 28, 31, i ? stone : '#a14d39')
    for (const j of [3, 12, 21]) {
      box(a + j, b + 1, 7, 11, dark)
      box(a + j + 1, b + 2, 5, 8, '#577388')
      box(a + j + 1, b + 2, 5, 3, '#96c4c6')
      box(a + j, b + 10, 7, 1, cream)
    }
    box(a - 1, b - 18, 32, 18, cream)
    box(a, b - 17, 30, 16, i ? '#51697b' : brown)
    box(a + 1, b - 16, 28, 13, i ? '#71899b' : '#514652')
    box(a + 2, b - 14, 26, 1, '#8f8883')
  }
}
