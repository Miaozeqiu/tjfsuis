// Shared extents in metres and the nearest free tile rectangles in the pixel map.
// A03, A20, A22 and B04: south of the windbreak, overlapping faded court lines
// and parking bays. The cars mark a photographed use, not parking permission.
export const sports = {
  basketball: {
    x: -84,
    z: -188,
    w: 18.3,
    h: 30,
    cols: 4,
    rows: 1,
    color: '#71a096',
    tiles: [35, 110, 18, 6],
  },
  tennis: { x: 13, z: -201, w: 20, h: 36, cols: 6, rows: 1, color: '#4684b3', tiles: [60, 108, 30, 7] },
  volleyball: { x: 114, z: -151, w: 12, h: 25, cols: 3, rows: 2, color: '#97ac8a', tiles: [85, 117, 9, 10] },
} as const
export const hardcourt = {
  x: -84,
  z: -152,
  w: 73.2,
  h: 54,
  tiles: [35, 117, 18, 11],
  // Rotation runs across the other courts. Worn layouts are approximate.
  rows: 3,
  cols: 2,
  bayWidth: 2.65,
  slots: 25,
  stripes: [2, 14, 20, 33, 39, 51],
} as const
// Group, bay number and paint. Leave the outer aisle and central gaps open.
export const parked = [
  [0, 1, '#ebedea'],
  [0, 4, '#37485d'],
  [0, 19, '#d0d1cd'],
  [0, 22, '#393941'],
  [1, 7, '#ad4b3f'],
  [1, 16, '#f4eee4'],
  [2, 3, '#3b4250'],
  [2, 18, '#708ea5'],
  [2, 22, '#eeeeea'],
  [3, 6, '#9cabb2'],
  [3, 15, '#40454c'],
  [3, 19, '#f0eee4'],
  [4, 8, '#e6e9e8'],
  [4, 21, '#333b40'],
  [5, 3, '#768598'],
  [5, 7, '#e4e5dc'],
  [5, 12, '#354f6d'],
  [5, 23, '#efe9dc'],
] as const
export const bayX = (i: number) => hardcourt.x + 3.5 + i * hardcourt.bayWidth
export const bayZ = (j: number) => hardcourt.z + hardcourt.stripes[j] + (j % 2 ? -2.5 : 2.5)
