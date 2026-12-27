import type { Pen } from './paint'

// Third coordinate: 1 for N–S traffic, 0 for E–W.
// Spacing and positions are approximations, not traffic instructions.
type Mark = [number, number, 0 | 1]
export const crossings: Mark[] = [
  [89, 89, 0],
  [45, 49.8, 1],
  [56, 27.8, 1],
  [101, 67.7, 1],
  [22, 60.8, 1],
  [45.9, 26, 0],
  [75, 76, 1],
  [33, 48, 0],
]
export const speedHumps: Mark[] = [
  [77.5, 66, 0],
  [101, 81.5, 1],
  [45, 72.8, 1],
  [56, 13, 1],
]
export function cityMarkings(p: Pen) {
  for (const [x, z, v] of crossings) {
    const u = Math.round(16 * x) + 8,
      y = Math.round(16 * z) + 8
    for (let j = -4; j <= 4; j++) {
      const a = u + (v ? 3 * j - 1 : -5),
        b = y + (v ? -5 : 3 * j - 1)
      p.box(a, b, v ? 2 : 10, v ? 10 : 2, '#f9e1adbd')
      p.box(a, b, v ? 1 : 9, 1, '#fff7ccae')
    }
  }
  for (const [x, z, v] of speedHumps) {
    const u = Math.round(16 * x) + 8,
      y = Math.round(16 * z) + 8
    p.box(u - (v ? 15 : 1), y - (v ? 1 : 15), v ? 30 : 3, v ? 3 : 30, '#51414a')
    for (let j = -14; j < 15; j += 5) p.box(u + (v ? j : -1), y + (v ? -1 : j), 2, 2, '#e9b055')
  }
}
