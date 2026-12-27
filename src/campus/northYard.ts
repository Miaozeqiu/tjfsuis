// M01 & M04. Off-axis group along the road above the older north
// entrance. The aerial identifies pale and grey roof planes (A21);
// heights, doors and cladding are estimates. No inferred tenant names.
export const yardAngle = 0.305
type XZ = [number, number]
export function yardPoint(x: number, z: number): XZ {
  const c = Math.cos(yardAngle),
    s = Math.sin(yardAngle)
  return [23 + c * x + s * z, -596 + c * z - s * x]
}
export const yards = [
  { u: 22, v: 23, w: 20, d: 27, h: 7.9, rows: 2, roof: '#879a98', wall: '#e1d2b7' },
  { u: 29, v: 56, w: 33, d: 23, h: 5.35, rows: 1, roof: '#708388', wall: '#e7e6dd' },
  { u: 31, v: 81, w: 38, d: 13, h: 5.07, rows: 1, roof: '#62747a', wall: '#dbd4bd' },
  { u: 61, v: 66, w: 14, d: 56, h: 7.38, rows: 2, roof: '#768789', wall: '#d5c0a1' },
  { u: 85, v: 21, w: 16, d: 32, h: 7.26, rows: 2, roof: '#b04b47', wall: '#efe7d7' },
  { u: 85, v: 61, w: 16, d: 33, h: 10.24, rows: 3, roof: '#655761', wall: '#e4c6a7' },
].map((b, i) => {
  const [x, z] = yardPoint(b.u, b.v)
  return { ...b, x, z, index: i }
})
export type NorthBuilding = (typeof yards)[number]
export function edges(b: NorthBuilding): XZ[] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([s, t]) => yardPoint(b.u + (s * b.w) / 2, b.v + (t * b.d) / 2))
}
export const yardBoundary = [yardPoint(-3, -2), yardPoint(98, -2), yardPoint(98, 98), yardPoint(-3, 98)]

// North of the central range the 2D projection is uniform. Sample the
// same polygon in map cells, leaving the spaces between slanted walls open.
export const yardTile = ([x, z]: XZ): XZ => [56.5 + x / 4, 129.5 + (z + 92) / 5]
export function yardCell(x: number, y: number) {
  const dx = (x - 56) * 4 - 23,
    dz = (y - 129) * 5 - 92 + 596
  const c = Math.cos(yardAngle),
    s = Math.sin(yardAngle)
  const u = dx * c - dz * s,
    v = dx * s + dz * c
  if (u < -3 || v < -2 || u > 101 || v > 98) return
  return yards.some((b) => Math.abs(b.u - u) < b.w / 2 + 0.52 && Math.abs(b.v - v) < b.d / 2 + 0.52)
    ? 'wall'
    : 'paving'
}
export function spriteCentre(b: NorthBuilding) {
  const shape = edges(b).map(yardTile)
  const [cx] = yardTile([b.x, b.z])
  const x = Math.floor(cx),
    bottom = Math.ceil(Math.max(...shape.map((q) => q[1])))
  const half = Math.ceil(Math.max(...shape.map((q) => Math.abs(q[0] - x - 0.5))))
  return { x, bottom, w: half * 2 + 1 }
}
