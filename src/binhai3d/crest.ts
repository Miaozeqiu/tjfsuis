import { type Model, type XYZ, pi } from './model'

const rim = '#fff2dc',
  moulding = '#dbcbba'
// P01/P02: a dark shell projects out of the mansard, with a pale round
// inset. The photographs do not resolve a dial or legible lettering.
export function crest(m: Model, z: number, h: number, s: number, library: boolean) {
  const tower = !library && !!m.finishMaps?.elevations
  const r = library ? 3.2 : 3.88
  const rise = tower ? 3.18 : r
  const cy = h + 1.92,
    face = z + s * 1.1
  const pt = (a: number, rad: number, depth: number): XYZ => [
    rad * Math.cos(a),
    cy + (rad + rise - r) * Math.sin(a),
    face + s * depth,
  ]
  const back = face - s * 0.89
  m.box(0, cy - 0.53, back, r * 2, 1.21, 0.22, '#4e2730')
  for (let i = 0; i < 28; i++) {
    const a = (i * pi) / 28,
      b = ((i + 1) * pi) / 28
    m.quad('solid', [[0, cy, back], pt(a, r, -0.89), pt(b, r, -0.89), [0, cy, back]], '#55242a')
    // Finite soffit, outer flashing, stepped stone arch and its shadow.
    for (const [radius, start, end, color] of [
      [r, -0.9, 0, '#70464b'],
      [r + 0.35, -2.8, 0, '#9b4d45'],
      [r + 0.54, -0.35, 0.07, moulding],
    ] as const) {
      m.quad(
        'solid',
        [pt(a, radius, start), pt(b, radius, start), pt(b, radius, end), pt(a, radius, end)],
        color,
      )
    }
    m.quad(
      'solid',
      [pt(a, r, 0), pt(a, r + 0.54, 0.07), pt(b, r + 0.54, 0.07), pt(b, r, 0)],
      i % 3 ? rim : '#ecdec9',
    )
    if (tower) {
      // Mouldings follow the same flattened curve as the soffit.
      for (const [u, depth, color] of [[r, 0.089, moulding], [r + 0.49, 0.144, rim]] as const)
        m.quad('solid', [
          pt(a, u - 0.062, depth), pt(a, u + 0.062, depth), pt(b, u + 0.062, depth), pt(b, u - 0.062, depth),
        ], color)
    }
  }
  if (!tower) {
    m.arch(0, cy, face + s * 0.1, r + 0.51, 0.12, rim)
    m.arch(0, cy, face, r - 0.01, 0.11, moulding)
  }
  m.box(0, cy + rise + 0.26, face + s * 0.11, 0.75, 0.74, 0.52, rim)
  m.box(0, h + 0.97, face - s * 0.15, 2 * r + 1.1, 0.22, 1.5, moulding)
  for (const d of [-1, 1]) {
    const x = d * (r + 0.26)
    m.box(x, cy - 0.57, face - s * 0.68, 0.6, 1.74, 1.93, rim)
    m.box(x, cy - 0.15, face, 0.9, 0.37, 1.24, moulding)
    m.box(x, cy + 0.12, face, 1.21, 0.22, 1.4, rim)
    if (tower) {
      // Sloping shoulders, coping and short metal stays on each side
      // of the roundel (P02, A18 and the oblique return in A30).
      m.box(x, cy + 0.27, face, 1.51, 0.115, 1.49, moulding)
      m.box(x + d * 0.67, cy - 0.106, face - s * 0.86, 2.46, 0.31, 0.46, rim, 0, -d * 0.53)
      m.box(x + d * 1.42, h + 1.063, face - s * 0.915, 0.67, 0.46, 0.608, moulding)
      m.box(d * 11.98, h + 1.02, z + 0.23 * s, 0.63, 1.11, 1.02, rim)
      m.box(d * 11.98, h + 1.64, z + 0.23 * s, 0.87, 0.13, 1.21, moulding)
      m.box(d * 9.87, h + 2.67, z - s * 0.057, 1.64, 0.127, 0.161, '#c0b6ab')
      for (const u of [9.52, 10.26]) {
        m.box(d * u, h + 2.79, z, 0.38, 0.196, 0.47, '#c9c3b6', 0, 0, 0.32 * s)
      }
    }
  }
  const y = cy + (tower ? 1.23 : 1.11)
  m.disk(0, y, back + s * 0.24, 1.22, '#322934')
  m.arch(0, y, back + s * 0.32, 1.02, 0.17, moulding, true)
  m.disk(0, y, back + s * 0.39, 0.94, tower ? '#d3d4ca' : '#fff9e9')
  m.arch(0, y, back + s * 0.45, 0.78, 0.026, tower ? '#a8a394' : '#c5baac', true)
  m.disk(0, y, back + s * 0.48, 0.11, '#826968')
}
