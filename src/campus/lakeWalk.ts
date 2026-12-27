// B06: paired stepping stones between the white bridge and the east
// promenade, with a short fork towards the smaller cove. The centreline
// follows the existing east-bank path within its navigation corridor.
export const lakeSteps = [
  'M-134.6 -40 Q-131 -39.65 -128.1 -41.05 T-122 -41.94 C-119 -41.7 -120 -43.41 -116 -43.1 S-110 -42.47 -107 -43.92 Q-104 -45.05 -100 -44.28 C-96 -43.35 -94 -44.62 -90 -41.7 S-84 -40.29 -78.42 -36.36',
  'M-90.16 -42.71 Q-90.06 -44.5 -89.56 -45.4 T-89.19 -48.37',
]
// The light rectangular seats are visible in B06. Positions are offsets
// from the current pond outline; slab dimensions are estimates.
export const lakeSeats = [
  { x: -94.78, z: -38.98, yaw: -0.33 },
  { x: -82.56, z: -28.76, yaw: -1.11 },
  { x: -118.67, z: -7.52, yaw: 3.14 },
].map((s) => ({ ...s, w: 1.78, d: 0.49, h: 0.45 }))

export function stepPath() {
  const p = new Path2D()
  for (const line of lakeSteps) p.addPath(new Path2D(line))
  return p
}
