// The grey, unnamed masses around the academic buildings on plans M25
// and M51. They give scale and landmarks without implying public access.
// Dimensions are estimated in the same rectified grid as the campus.
export type Neighbour = [
  i: number,
  j: number,
  width: number,
  depth: number,
  levels: number,
  profile: 'flat' | 'tile' | 'slab',
]
export const neighbours: Neighbour[] = [
  // East of the administration building, to the north of the gym.
  [95, 21, 15, 3.8, 5, 'slab'],
  [96.5, 27.4, 16, 3.6, 5, 'slab'],
  [97.5, 34.5, 16, 4.2, 5, 'slab'],
  [96.5, 41, 17, 3.8, 4, 'flat'],
  [85.1, 43.6, 3.5, 8.2, 4, 'flat'],
  [94, 47.1, 15, 3.2, 3, 'slab'],
  [109.1, 42, 3.5, 12.5, 4, 'slab'],
  [98, 52.4, 20, 3.4, 3, 'flat'],
  [84, 53.5, 6, 4.9, 2, 'tile'],
  [85.4, 60, 8.6, 3.42, 3, 'flat'],
  // A broken edge of low historic roofs alongside the western yards.
  [14.3, 26, 5, 6, 2, 'tile'],
  [11, 35.2, 4.5, 8, 3, 'flat'],
  [13, 42.6, 11, 3.5, 2, 'tile'],
  [15.6, 48, 5, 3.2, 2, 'tile'],
  // The oblique southern boundary below the dormitories.
  [44, 95.2, 8, 2.5, 2, 'flat'],
  [54.4, 95.6, 8, 2.7, 1, 'flat'],
]
export const nearNeighbour = (i: number, j: number, gap = 0) =>
  neighbours.some(([x, y, w, d]) => Math.abs(i - x) < w / 2 + gap && Math.abs(j - y) < d / 2 + gap)
