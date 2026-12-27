// M02–04 and the 2025 residence guide. Measured along the row of
// west-facing bays. The retail names outside these zones are illustrative.
export const serviceBays = [
  ['移动营业厅', '#19619d'],
  ['联通营业厅', '#b13638'],
  ['电信营业厅', '#234c85'],
  ['看台超市', '#31755e'],
] as const
export const bayCentre = (i: number) => -352 + i * 8
export const clinicZ = bayCentre(13)
export const bath = { x: 21, z: -431, w: 18, d: 50, west: 12, south: -406 }
export const hotWater = { x: -102, z: -276, w: 34, d: 6 }

export const servicePaving = [
  [-74, -553, 71, 6],
  [-89, -520, 59, 10],
  [-30, -515, 29, 4],
  [-183, 146, 28, 18],
  [-183, 89, 8, 10],
  [-195, 74, 8, 8],
  [-162, 114, 6, 35],
  [5, bath.z - 2, 7, 16],
  [bath.west, bath.south, bath.w, 16],
  [hotWater.x - 5, hotWater.z + 3, 10, 4],
] as const

// Stadium north edge. A21 shows the low grey roof *in front of* the red
// cross wing. B08 shows the four high windows on the taller white end.
// Neither view identifies the occupants. Colours and dimensions are
// visual estimates, and these buildings are not named destinations.
export const yard = [
  { kind: 'white', x: 48, z: -435, w: 24, d: 60, h: 12.1, rows: 3, wall: '#e4e5e0', roof: '#b33446' },
  { kind: 'red', x: 85, z: -424, w: 46, d: 20, h: 7.4, rows: 2, wall: '#b72e3c', roof: '#c73642' },
  { kind: 'low', x: 86, z: -404, w: 48, d: 10, h: 4.5, rows: 1, wall: '#dedfce', roof: '#766869' },
  { kind: 'east', x: 124, z: -433, w: 14, d: 58, h: 9.46, rows: 3, wall: '#e6c697', roof: '#655453' },
  { kind: 'rear', x: 84, z: -461, w: 41, d: 12, h: 5.3, rows: 1, wall: '#e3bf9f', roof: '#996555' },
] as const
export type YardBuilding = (typeof yard)[number]

// B01, A16, M02–04. The dining hall faces the southern court, while
// the two residential wings lie across a north–south lane. G01 shows
// the low cream-coloured courtyard further north, by the lake.
export const westWings = [
  { kind: 'guest', x: -171, z: 94, w: 14, d: 38, h: 13.7, rows: 4, name: '招待所' },
  { kind: 'dining', x: -171, z: 133, w: 16, d: 30, h: 6.45, rows: 2, name: '教工餐厅' },
  { kind: 'experts', x: -198, z: 78, w: 13, d: 23, h: 13.35, rows: 4, name: '专家楼' },
  { kind: 'court', x: -150, z: 36, w: 15, d: 26, h: 4.05, rows: 1, name: '' },
  { kind: 'arches', x: -112, z: 38, w: 17, d: 16, h: 4.28, rows: 1, name: '' },
  { kind: 'ridge', x: -128, z: 25, w: 34, d: 9, h: 4.1, rows: 1, name: '' },
] as const
export type WestWing = (typeof westWings)[number]
