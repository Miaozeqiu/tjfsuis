import type { MapSeason } from '../gameContent'
import { paint } from './paint'

export const blossoms = {
  crabapple: ['#612f4a', '#a74961', '#d46572', '#f49a92', '#ffcac2', '#fff1ce'],
  plum: ['#552c44', '#882f51', '#ae3d5d', '#e85c76', '#f58e92', '#ffd3ba'],
  magnolia: ['#463c46', '#924558', '#c58785', '#eebaaf', '#ffe0cf', '#fff8db'],
  acacia: ['#214139', '#426039', '#6e9538', '#b1c453', '#e7e698', '#fffee0'],
}
export type Species = keyof typeof blossoms

// Each tree keeps its own forks and flower clusters across the seasons.
export function orchardTree(seed: number, variety: Species, season: MapSeason) {
  const p = paint(64, 83, seed)
  const { oval, box, random } = p
  const winter = season === 'winter',
    spring = season === 'spring'
  const colors = spring
    ? blossoms[variety]
    : winter
      ? ['#3b3545', '#536078', '#66839a', '#a3bed5', '#d4e4ef', '#f7ffff']
      : season === 'fall'
        ? ['#562e44', '#943540', '#c64b2f', '#ef7628', '#ffae32', '#ffda6a']
        : variety === 'plum'
          ? ['#392743', '#65354a', '#834858', '#ad5b52', '#d88055', '#eeae71']
          : ['#193d39', '#24593d', '#408245', '#6aab40', '#9fce44', '#c4e353']
  const trunk = '#482a3b'
  function branch(x: number, y: number, u: number, v: number, r: number) {
    const count = Math.ceil(Math.hypot(x - u, y - v))
    for (let j = 0; j <= count; j++) {
      const t = j / count,
        a = Math.round(x + (u - x) * t),
        b = Math.round(y + (v - y) * t),
        k = Math.max(1, Math.round(r * (1 - 0.47 * t)))
      oval(a, b, k + 1, k, trunk)
      box(a - k, b, k * 2, 1, '#804232')
      box(a - k + 1, b, k, 1, '#b36843')
      if (j % 6) box(a - k + 1, b, 1, 1, winter ? '#dfdbd2' : '#e49952')
    }
  }
  oval(33, 79, 14, 3, '#1b203b43')
  for (const i of [-1, 1]) branch(33, 74, 33 + i * 9, 80, 3)
  branch(32, 78, 34, 59, 5)
  branch(34, 62, 29, 43, 4)
  const tips = [
    [14, 41],
    [17, 28],
    [35, 15],
    [49, 26],
    [51, 41],
    [28, 34],
    [37, 40],
    [30, 21],
  ]
  const limbs = tips.map(([x, y]) => [x + random(5) - 2, y + random(5) - 2])
  for (const [x, y] of limbs) {
    const a = Math.floor((x + 31) / 2),
      b = 49 + random(7)
    branch(32, 60, a, b, 2)
    branch(a, b, x, y, 2)
    if (winter) branch(x, y, x + random(9) - 4, y - 7, 1)
  }
  for (const [x, y] of limbs) {
    const lumps = Array.from({ length: 14 }, (_, i) => {
      const a = i * 2.39,
        r = 3 + random(7)
      const size = (winter ? 2 : 5) + random(4)
      return [Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.81), size]
    })
    for (const [u, v, r] of lumps) oval(u, v, r, r - 1, colors[0])
    for (const [u, v, r] of lumps) {
      oval(u, v - 1, r - 1, r - 2, colors[1])
      oval(u - 1, v - 2, r - 2, r - 2, colors[v > y ? 2 : 3])
      box(u - 3, v - r + 1, 4, 2, colors[4])
      const n = winter ? 2 : spring ? 7 : 4
      for (let j = 0; j < n; j++) {
        const a = u - r + 2 + random(r * 2 - 3),
          b = v - 1 - r + random(r + 2)
        const tint = colors[Math.min(5, (v > y ? 2 : 3) + random(3))]
        if (spring && j % 3 === 0) {
          box(a - 1, b, 4, 2, tint)
          box(a, b - 1, 2, 4, tint)
          box(a, b, 1, 1, variety === 'acacia' ? '#e2c855' : '#ed9151')
        } else box(a, b, 1 + random(3), winter ? 1 : 2, tint)
      }
    }
  }
  return p.canvas
}
