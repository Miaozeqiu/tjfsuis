import { type Model, type XYZ, pi } from '../binhai3d/model'
import { limestone, shade } from './architecture'

// The fan outline appears on the school plan M25. The 2024 roof works
// notice identifies the curved sheet roof and the adjoining roof lights.
// Actual span, glazing and rear service doors are approximations.
export function auditorium(m: Model, x: number, south: number) {
  const width = 42,
    depth = 15.1,
    rise = 2.63,
    eave = 8.32
  const front = (u: number) => south - depth + u * u * 0.0067
  const back = south + 0.03
  const point = (u: number, v: number): XYZ => [
    x + u * (0.88 + v * 0.12),
    eave + rise * Math.sin(v * pi),
    back * (1 - v) + front(u) * v,
  ]
  const N = 32
  for (let k = 0; k < N; k++) {
    const a = (k / N - 0.5) * width,
      b = a + width / N
    for (let j = 0; j < 16; j++) {
      const u = j / 16,
        v = (j + 1) / 16
      const pts: [XYZ, XYZ, XYZ, XYZ] = [point(a, u), point(b, u), point(b, v), point(a, v)]
      m.quad('solid', pts, k % 2 ? '#858c91' : '#8c959c')
      if (k % 2 === 0) {
        const p = pts[0],
          q = pts[3]
        m.quad('solid', [p, [p[0], p[1] + 0.083, p[2]], [q[0], q[1] + 0.083, q[2]], q], '#686968')
      }
    }
    const z = front(a),
      v = front(b)
    const face = (y: number, top: number, key: string, col: string) => {
      m.quad(
        key,
        [
          [x + b, y, v],
          [x + a, y, z],
          [x + a, top, z],
          [x + b, top, v],
        ],
        col,
        0.41,
        (top - y) / 4,
      )
    }
    face(0, 2.27, 'stone', '#ddd3c1')
    face(2.27, eave, 'brick', '#b75f50')
    const px = x + (a + b) / 2,
      mid = (z + v) / 2,
      angle = Math.atan2(z - v, b - a)
    for (const [y, t, colour] of [
      [0.56, 0.76, shade],
      [2.3, 0.21, limestone],
      [7.84, 0.15, shade],
      [8.15, 0.38, limestone],
    ] as const) {
      m.box(px, y, mid, 1.42, t, 0.47, colour, angle)
    }
    if (k % 2 === 0) m.box(x + a, 5, z, 0.33, 5.29, 0.37, '#a85442', angle)
    if (k % 2 === 1) m.opening(x + a, z - 0.096, 5.53, 1.53, 1.03, pi + angle, 0, 3, 0.76)
  }
  for (const sign of [-1, 1]) {
    const t = (sign * width) / 2
    for (let k = 0; k < 16; k++) {
      const p = point(t, k / 16),
        q = point(t, (k + 1) / 16)
      m.quad('brick', [[p[0], 0, p[2]], [q[0], 0, q[2]], q, p], '#b76453', 0.38, 2.2)
      m.box(
        (p[0] + q[0]) / 2,
        (p[1] + q[1]) / 2,
        (p[2] + q[2]) / 2,
        0.4,
        0.26,
        1.18,
        limestone,
        0,
        0,
        Math.atan2(q[1] - p[1], p[2] - q[2]),
      )
    }
    const u = x + sign * 14.4
    m.box(u, 1.66, front(14.4) - 0.05, 3.29, 3.2, 0.65, '#584a43', -sign * 0.19)
    m.box(u, 3.54, front(14.4) - 0.37, 4.07, 0.24, 1.8, limestone, -sign * 0.19)
    for (let j = -1; j <= 1; j++)
      m.box(u + j * 1.35, 1.55, front(14.4) - 0.55 + j * 0.249 * sign, 0.086, 2.96, 0.17, shade)
  }
  // Two strips keep the curved corners free of a rectangular collision box.
  m.footprint(x, south - 6.17, 39.27, 12.55, eave + rise, '#999697')
  m.footprint(x, south - 13.6, 29.56, 2.98, eave + 1.14, '#999697')
}
