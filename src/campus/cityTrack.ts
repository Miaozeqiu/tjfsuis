// Dimensions in source pixels. Convert once for navigation, 2D art and 3D.
export const cityOval = {
  x: 59,
  y: 76.5,
  rx: 157,
  rz: 116,
  straight: 132,
  lane: 5,
  count: 6,
  pitchX: 105,
  pitchY: 166,
}
export function insideTrack(i: number, j: number) {
  const { x, y, rx, rz, straight } = cityOval
  // Include a cell if its near edge falls inside the bend. This keeps
  // the outer lane open even where a curved edge bisects a grid square.
  const dx = Math.max(0, Math.abs(i - x) - 0.5) * 16
  const dz = Math.max(0, (Math.abs(j - y) - 0.5) * 16 - straight)
  return (dx / (rx + 6)) ** 2 + (dz / (rz + 5)) ** 2 <= 1
}
