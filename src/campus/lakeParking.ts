// A20, A23, B04. Three strips of perpendicular bays around the fenced
// planted area east of dorm 1. The parked cars are illustrative.
export const forecourt = { x: -123, z: -222, w: 28.6, d: 29 }
export const beds = { x: -104.5, z: -217.7, w: 9.2, d: 15.3 }
export const parkingRows = [
  { x: -119.5, z: -220.4, across: true, count: 7 },
  { x: -107.4, z: -217.7, across: true, count: 6 },
  { x: -116.5, z: -196.2, across: false, count: 8 },
]
export const spaces = parkingRows.flatMap(({ x, z, across, count }) =>
  Array.from({ length: count }, (_, i) => {
    const w = across ? 5 : 2.55,
      d = across ? 2.55 : 5
    return { x: across ? x : x + (i + 0.5) * w, z: across ? z + (i + 0.5) * d : z, w, d, across }
  }),
)
export const residentsCars = [
  [0, '#374254'],
  [2, '#e3e4da'],
  [4, '#acb3c0'],
  [8, '#a14346'],
  [10, '#344459'],
  [11, '#d9dede'],
] as const

// Each car occupies one tile in the pixel view. Reuse the paint from
// the corresponding 3D car; use the same coordinates for collision.
export const lotCars = [
  [26, 103],
  [26, 104],
  [26, 105],
  [29, 104],
  [29, 105],
  [29, 106],
].map(([x, y], i) => ({ x, y, paint: residentsCars[i][1] }))
