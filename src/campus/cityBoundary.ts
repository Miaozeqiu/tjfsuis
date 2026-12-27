// Approximate campus edge on the rectified grid. The angular western
// boundary follows the residence blocks. The street outside is scenery.
export const boundary: [number, number][] = [
  [16, 4],
  [63, 4],
  [71, 2.5],
  [83, 3.2],
  [88, 16],
  [105, 17],
  [115, 42],
  [122.8, 62],
  [122.8, 89.9],
  [110, 97.2],
  [101, 98.5],
  [43, 98.5],
  [28, 94.2],
  [1.6, 80],
  [1.6, 49],
  [15, 12],
  [16, 4],
]
export const cityGates = [
  { x: 45, y: 4, width: 10.76, name: '钟楼前喷泉门', street: '马场道' },
  { x: 63, y: 4, width: 12.46, name: '马场道门', street: '马场道' },
  { x: 89, y: 98.5, width: 14.85, name: '绍兴道门', street: '绍兴道' },
]

export const outerStreets: [number, number][] = [
  [-18, -0.61],
  [59, -0.61],
  [72, -2.23],
  [84, -1.92],
  [91.2, 11.6],
  [108, 13.6],
  [126.9, 60],
  [126.9, 93],
  [104, 103],
  [39, 103],
  [1, 85.6],
  [-9, 78.3],
]
