import type { Model } from './model'

// The side stairs end at z=32.6. Leave a clear landing before the six
// bays and turn the smaller row along the wall, clear of the lawn.
export function wingPaving(
  m: Model,
  plan: CanvasRenderingContext2D,
  area: (x: number, z: number, w: number, d: number) => void,
) {
  const stone = '#fff5e4', bay = '#e9c9ba', edge = '#bf907b', paint = '#ffffff'
  const y = 0.015
  const repeat = 3 * 1.25 // Three slabs on the forecourt tile.
  const u = (x: number) => x / repeat
  const v = (z: number) => (0.5 - z) / repeat
  // Cut the painted lines into the same plane as the stone. World-space
  // UVs keep the joints continuous, including across a 10 cm paint strip.
  function lay(x: number, z: number, end: number, back: number, colour: string) {
    m.quad(
      'forecourt',
      [[x, y, back], [end, y, back], [end, y, z], [x, y, z]],
      colour,
      u(end), v(z), u(x), v(back),
    )
    plan.fillStyle = colour
    plan.fillRect(x, z, end - x, back - z)
    area(x, z, end - x, back - z)
  }

  lay(-33, 30, 33, 35.5, stone)
  for (const side of [-1, 1]) {
    const panel = (x: number, z: number, end: number, back: number, colour = stone) =>
      side > 0 ? lay(x, z, end, back, colour) : lay(-end, z, -x, back, colour)

    // A low segmented lip hides the soft edge of the lawn mask.
    const kerb = (x: number, z: number, end: number, back: number) => {
      panel(x, z, end, back, edge)
      const along = end - x > back - z
      const n = Math.max(1, Math.round(Math.max(end - x, back - z) / 1.25))
      const w = (end - x) / (along ? n : 1), d = (back - z) / (along ? 1 : n)
      for (let i = 0; i < n; i++) {
        const px = x + w * (along ? i + 0.5 : 0.5)
        const pz = z + d * (along ? 0.5 : i + 0.5)
        m.round(side * px, 0.038, pz, w - 0.012, 0.108, d - 0.012, i % 3 ? '#ebc8a2' : '#e4b997')
      }
    }

    // Split each row into non-overlapping strips. No decals to fight the
    // ground at a grazing angle, and a single line between neighbours.
    function row(x: number, z: number, count: number, pitch: number, depth: number, alongWall: boolean) {
      const strip = (a: number, b: number, c: number, d: number, colour: string) =>
        alongWall ? panel(x + b, z + a, x + d, z + c, colour) : panel(x + a, z + b, x + c, z + d, colour)
      const width = count * pitch
      const line = 0.1
      strip(0, 0, width, line, paint)
      strip(0, depth - line, width, depth, paint)
      let start = 0
      for (let i = 0; i <= count; i++) {
        const mark = Math.min(width - line, Math.max(0, i * pitch - line / 2))
        if (i > 0) strip(start, line, mark, depth - line, bay)
        strip(mark, line, mark + line, depth - line, paint)
        start = mark + line
      }
    }

    // Tie the crosswalk to the stone of the main entrance. The outermost
    // edge ends on the sidewalk, clear of the raised curb at x=54.6.
    panel(24, 29, 33, 30)
    panel(33, 29, 51.75, 34.25)
    panel(33, 34.25, 36.75, 37.85)
    kerb(33, 37.85, 36.75, 38.1)
    kerb(36.5, 38.1, 36.75, 39.5)
    row(36.75, 34.25, 6, 2.5, 5, false)
    panel(51.75, 29, 52.35, 39.25, '#f3d3ba')
    kerb(36.75, 39.25, 52.35, 39.5)

    panel(44, -9, 48.75, 1)
    panel(44, 1, 46.25, 25.3)
    row(46.25, 1, 9, 2.7, 2.5, true)
    panel(44, 25.3, 48.75, 29)
    kerb(48.75, -9, 49, 29)
    kerb(49, 28.75, 52.35, 29)
  }
}
