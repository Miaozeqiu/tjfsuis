import type { MapSeason } from '../gameContent'
import type { Species } from './orchard'
import type { Pen } from './paint'

// Locations from the spring walking guide. Individual trees and lengths
// of beds are approximate. Smaller trees leave the arrival signs visible.
// https://www.sohu.com/a/1001130834_121117449
export const floweringTrees: [number, number, Species][] = [
  [-21, -239, 'crabapple'],
  [-32, -239, 'plum'],
  [-54, -240, 'crabapple'],
  [-19, -412, 'crabapple'],
  [-28, -406, 'plum'],
  [-24, -371, 'crabapple'],
  [-60, -354, 'plum'],
  [-25, -355, 'plum'],
  [-61, -286, 'plum'],
  [-24, -287, 'plum'],
  [86, -75, 'acacia'],
  [99, -71, 'acacia'],
  [113, -75, 'acacia'],
  [132, -72, 'acacia'],
  [146, -74, 'acacia'],
  [-106, -56, 'crabapple'],
  [-112, -53, 'crabapple'],
  [-105, -50, 'crabapple'],
]
export const sunflowers = [
  [-54, -29],
  [-10, 1],
  [5, 15],
]
export const roses = [
  [62, 75],
  [80, 89],
  [110, 120],
]

export function teachingBeds(p: Pen, season: MapSeason) {
  const { box, oval, line } = p
  // Yellow shrub roses along the west approach to teaching building 2.
  for (const [column, top, bottom] of [
    [74, 165, 166],
    [75, 176, 180],
    [76, 176, 179],
  ]) {
    for (let j = top * 16; j < bottom * 16; j += 3) {
      const x = column * 16 + 7 + Math.round(Math.sin(j) * 2)
      oval(x, j, 6, 5, '#2b5536')
      oval(x - 1, j - 2, 5, 4, season === 'winter' ? '#b3d0d6' : season === 'fall' ? '#a26a28' : '#6d9336')
      if (season === 'summer' || season === 'spring') {
        for (let k = 0; k < 2; k++) {
          const u = x - 4 + k * 6,
            v = j - 5 + k * 2
          oval(u, v, 2, 2, '#d88b1b')
          box(u - 2, v - 1, 4, 2, '#ffcd26')
          box(u - 1, v - 2, 2, 2, '#ffff8d')
        }
      }
    }
  }
  if (season === 'winter') return
  // View across the street from the third building, avoiding the west gate.
  for (const [j0, j1] of [
    [139, 144],
    [151, 156],
  ]) {
    for (let j = j0 * 16; j < j1 * 16; j += 9) {
      const x = 74 * 16 + 5 + Math.round(Math.cos(j) * 3)
      oval(x, j, 6, 3, '#4e6a34')
      const h = (season === 'spring' ? 8 : 17) + (j % 8)
      line(x, j, x + 1, j - h, '#324825')
      line(x + 1, j, x + 2, j - h, '#89a638')
      for (const s of [-1, 1]) {
        oval(x + s * 3, j - 5 + s * 2, 3, 2, '#31633b')
        box(x + s * 4 - 1, j - 6 + s * 2, 3, 1, '#a0b832')
      }
      if (season === 'summer') {
        oval(x + 1, j - h, 5, 5, '#bd5e20')
        oval(x + 1, j - h - 1, 5, 4, '#f8a712')
        oval(x + 1, j - h - 1, 4, 5, '#ffde3d')
        oval(x + 1, j - h - 1, 2, 2, '#7d4320')
        box(x, j - h - 3, 2, 1, '#b7761b')
      } else if (season === 'fall') oval(x + 1, j - h, 3, 3, '#90612e')
    }
  }
}
