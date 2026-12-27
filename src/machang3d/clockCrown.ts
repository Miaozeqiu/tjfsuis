import { type Model, pi, type XYZ } from '../binhai3d/model'
import { limestone, shade, moulding } from './architecture'

const dark = '#685244',
  grey = '#b6a695',
  stone = '#d0c5af'
const brick = '#bd7356'

// M56. Trace the stepped outline once per brick course. Mitred corners
// keep the masonry continuous across each of the twelve returns. The
// brick batch projects its UVs in metres, including the short reveals.
export function gableBrickwork(m: Model, x: number, z: number, span: number, base: number) {
  const relief = (inset: number, depth: number): XYZ[] => {
    const r = span / 2 - 1.037 - inset,
      h = 16.329 - inset,
      b = base + 0.266 + inset,
      step = 0.515
    const p = (u: number, y: number): XYZ => [x + u, y, z - depth]
    return [
      p(-r + step, h),
      p(r - step, h),
      p(r - step, h - step),
      p(r, h - step),
      p(r, b + step),
      p(r - step, b + step),
      p(r - step, b),
      p(-r + step, b),
      p(-r + step, b + step),
      p(-r, b + step),
      p(-r, h - step),
      p(-r + step, h - step),
    ]
  }
  let outer = relief(0, 0)
  for (const [inset, depth, colour] of [
    [0, 0.081, '#814532'],
    [0.124, 0.081, '#bf623b'],
    [0.124, 0.044, '#884632'],
    [0.183, 0.044, '#8f4433'],
    [0.183, 0.128, '#98482e'],
    [0.356, 0.128, '#c26036'],
    [0.356, 0.063, '#853c2a'],
    [0.424, 0.063, '#ba573b'],
    [0.424, 0, '#853e2e'],
  ] as const) {
    const inner = relief(inset, depth)
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length
      m.quad('brick', [outer[i], outer[j], inner[j], inner[i]], colour)
    }
    outer = inner
  }
  for (const s of [-1, 1]) {
    const u = x + s * (span / 2 - 1.27)
    for (const y of [16.077, base + 0.527]) {
      const rim = (w: number, h: number, d: number): XYZ[] => [
        [u - w, y + h, z - d],
        [u + w, y + h, z - d],
        [u + w, y - h, z - d],
        [u - w, y - h, z - d],
      ]
      let a = rim(0.18, 0.131, 0)
      for (const b of [rim(0.18, 0.131, 0.079), rim(0.116, 0.069, 0.079), rim(0.116, 0.069, 0)]) {
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          m.quad('brick', [a[i], a[j], b[j], b[i]], '#ae5945')
        }
        a = b
      }
    }
  }
}

// M07 / M56. There are two scales of detail under the wing pediments.
// A row of small dentils runs below the deep, widely spaced modillions.
// Keep the upper and lower profiles separate so the rake casts a shadow
// onto the brick while the horizontal cornice shades the capitals.
export function gableCornice(m: Model, x: number, z: number, span: number) {
  const half = span / 2 + 0.28,
    pitch = Math.atan2(2.12, half)
  const course = (y: number, h: number, depth: number, width: number, tint: string) =>
    m.box(x, y, z - (depth - 0.06) * 0.5, span + 2 * width, h, depth + 0.06, tint)
  course(16.523, 0.074, 0.265, 0.03, grey)
  course(16.62, 0.123, 0.347, 0.11, limestone)
  course(16.817, 0.276, 0.282, 0.055, stone)
  course(16.984, 0.061, 0.392, 0.164, moulding)
  course(17.077, 0.136, 0.386, 0.158, dark)
  course(17.178, 0.082, 0.521, 0.282, limestone)
  course(17.306, 0.192, 0.43, 0.196, shade)
  course(17.445, 0.108, 0.644, 0.374, limestone)
  course(17.554, 0.134, 0.696, 0.449, moulding)
  course(17.674, 0.112, 0.756, 0.497, stone)
  for (let j = -28; j <= 28; j++) m.box(x + j * 0.164, 17.075, z - 0.433, 0.089, 0.125, 0.107, stone)
  for (let j = -7; j <= 7; j++) m.box(x + j * 0.641, 17.326, z - 0.51, 0.227, 0.185, 0.244, limestone)
  for (const side of [-1, 1]) {
    const a = x + side * (span / 2 - 0.46)
    m.box(a, 16.507, z - 0.251, 1.102, 0.097, 0.248, stone)
    m.box(a, 16.611, z - 0.273, 1.217, 0.124, 0.307, moulding)
    m.box(a - side * 0.174, 16.898, z - 0.307, 0.154, 0.105, 0.074, dark)
    const raking = (u: number, v: number, d: number, w: number, h: number, t: number, tint: string) =>
      m.box(x + side * u, 19.79 - (2.12 * u) / half + v, z - d, w, h, t, tint, 0, -side * pitch)
    raking(half / 2, 0.177, 0.407, Math.hypot(half, 2.12) + 0.4, 0.087, 0.137, stone)
    raking(half / 2, -0.105, 0.375, Math.hypot(half, 2.12) + 0.168, 0.109, 0.164, moulding)
    raking(half * 0.386, -0.482, 0.163, half * 0.874, 0.064, 0.213, limestone)
    for (let j = 0; j < 24; j++) raking(0.078 + 0.156 * j, -0.389, 0.216, 0.083, 0.113, 0.126, stone)
    for (let j = 0; j < 7; j++) raking(0.254 + 0.593 * j, -0.244, 0.314, 0.191, 0.175, 0.204, limestone)
  }
  // Low metal fittings on the ledge, set back from the drip edge.
  for (const sign of [-1, 0, 1]) {
    const a = x + sign * 0.965
    m.box(a, 17.757, z - 0.394, 0.132, 0.078, 0.091, dark)
    m.box(a, 17.851, z - 0.394, 0.229, 0.145, 0.117, '#675f54', 0, 0, 0.28)
    m.box(a, 17.864, z - 0.457, 0.207, 0.122, 0.024, '#bbb9b1', 0, 0, 0.28)
  }
}

// M07 and M56. The recessed dial is set in a brick dormer. The rounded
// hood is a stack of elliptical sections, returned into the roof at both ends.
export function clockDormer(m: Model, x: number, y: number, z: number, s: number, tile: string) {
  const p = (u: number, v: number, d: number): XYZ => [x + s * u, y + v, z + s * d]
  const box = (u: number, v: number, d: number, w: number, h: number, t: number, tint: string) =>
    m.box(...p(u, v, d), w, h, t, tint)
  const band = (
    profile: [number, number, string][],
    at: (a: number, r: number, d: number) => XYZ,
    n: number,
    range: number,
  ) => {
    for (let i = 0; i < n; i++) {
      const a = (i * range) / n,
        b = ((i + 1) * range) / n
      for (let j = 1; j < profile.length; j++) {
        const [r, d] = profile[j - 1],
          [r2, d2, tint] = profile[j]
        m.quad('solid', [at(a, r, d), at(a, r2, d2), at(b, r2, d2), at(b, r, d)], tint)
      }
    }
  }
  const cy = 1.42,
    spring = 2.347
  const hood = (a: number, t: number, d: number) =>
    p((1.548 + t) * Math.cos(a), spring + (1.044 + t) * Math.sin(a), d)
  for (let i = 0; i < 40; i++) {
    const a = (i * pi) / 40,
      b = ((i + 1) * pi) / 40
    m.quad(
      'brick',
      [
        p(1.548 * Math.cos(a), 0, 0.183),
        p(1.548 * Math.cos(b), 0, 0.183),
        hood(b, 0, 0.183),
        hood(a, 0, 0.183),
      ],
      brick,
    )
  }
  band(
    [
      [-0.111, 0.114, dark],
      [-0.111, 0.44, dark],
      [-0.054, 0.46, shade],
      [-0.054, 0.545, stone],
      [0.025, 0.555, limestone],
      [0.025, 0.62, grey],
      [0.228, 0.62, stone],
      [0.257, 0.683, shade],
      [0.312, 0.683, moulding],
      [0.312, -1.28, grey],
    ],
    hood,
    48,
    pi,
  )
  // Concave bezel: the outer stone lip sits clear of the glass. An inner
  // bronze rebate covers the four corners of the square clock texture.
  const dial = (a: number, r: number, d: number) => p(r * Math.cos(a), cy + r * Math.sin(a), d)
  m.wall(x, z + s * 0.267, y + cy - 0.81, 1.62, 1.62, s > 0 ? 0 : pi, tile, '#ffffff')
  band(
    [
      [0.787, 0.247, dark],
      [0.787, 0.312, '#574c41'],
      [0.827, 0.329, '#9f937d'],
      [0.857, 0.316, dark],
      [0.888, 0.343, grey],
      [0.915, 0.376, stone],
      [1.008, 0.464, limestone],
      [1.047, 0.481, stone],
      [1.075, 0.465, moulding],
      [1.075, 0.299, grey],
      [1.168, 0.296, brick],
      [1.168, 0.155, dark],
    ],
    dial,
    80,
    pi * 2,
  )
  for (const side of [-1, 1]) {
    const a = side * 1.508
    // Fluted shaft, volute roll and abacus.
    box(a, 0.166, 0.408, 0.657, 0.249, 0.598, limestone)
    box(a, 0.318, 0.411, 0.491, 0.083, 0.463, shade)
    box(a, 0.952, 0.411, 0.403, 1.206, 0.364, grey)
    for (let j = -2; j <= 2; j++) box(a + j * 0.081, 0.955, 0.596, 0.043, 1.221, 0.045, limestone)
    box(a, 1.56, 0.404, 0.511, 0.083, 0.467, limestone)
    m.pole(...p(a, 1.768, 0.569), 0.179, 0.473, stone, pi / 2)
    for (const j of [-1, 0, 1])
      m.pole(
        ...p(a + 0.211 * j, 1.768, 0.569),
        j ? 0.202 : 0.194,
        j ? 0.052 : 0.029,
        j ? moulding : shade,
        pi / 2,
      )
    for (const [v, w, h, t, c] of [
      [1.98, 0.59, 0.102, 0.533, shade],
      [2.091, 0.689, 0.157, 0.621, stone],
      [2.207, 0.762, 0.086, 0.713, limestone],
      [2.28, 0.837, 0.067, 0.757, grey],
      [2.354, 0.943, 0.096, 0.853, moulding],
    ] as const)
      box(a, v, 0.393, w, h, t, c)
    const end = 1.548 * side
    m.quad(
      'brick',
      [p(end, 0, 0.183), p(end, 0, -0.744), p(end, spring, -0.744), p(end, spring, 0.183)],
      brick,
    )
    // A small concave stone shoulder turns down into the parapet.
    const shoulder = (t: number, h: number, d: number) =>
      p(side * (3.062 - (1.468 + h) * Math.cos(t)), 1.57 - (1.442 + h) * Math.sin(t), d)
    for (let i = 0; i < 20; i++) {
      const a = (i * pi) / 40,
        b = ((i + 1) * pi) / 40
      const left = shoulder(a, 0, 0.232),
        right = shoulder(b, 0, 0.232)
      m.quad('brick', [left, right, [right[0], y, right[2]], [left[0], y, left[2]]], brick)
    }
    band(
      [
        [-0.087, -0.24, stone],
        [-0.087, 0.311, limestone],
        [-0.012, 0.311, stone],
        [0.034, 0.274, limestone],
        [0.034, 0.176, shade],
      ],
      shoulder,
      21,
      pi / 2,
    )
    for (const u of [4.7, 5.65])
      m.box(...p(side * u, 0.24, 0.32), 0.246, 0.214, 0.298, '#393737', 0, 0, 0.41 * s)
  }
  // Recessed rectangular panels in the parapet immediately below the dial.
  for (let i = -2; i <= 2; i++) {
    box(0.473 * i, -0.296, 0.288, 0.432, 0.562, 0.18, limestone)
    box(0.473 * i, -0.267, 0.375, 0.318, 0.36, 0.039, grey)
    box(0.473 * i, -0.268, 0.396, 0.239, 0.294, 0.015, stone)
  }
  box(0, -0.034, 0.28, 3.78, 0.108, 0.396, moulding)
  box(0, -0.624, 0.239, 3.98, 0.121, 0.491, limestone)
}

export function faceDetails(c: CanvasRenderingContext2D) {
  const wash = c.createRadialGradient(0, 30, 55, 0, 0, 256)
  wash.addColorStop(0, '#e9e7d9')
  wash.addColorStop(0.61, '#cfdbd3')
  wash.addColorStop(0.84, '#c7d2ce')
  wash.addColorStop(1, '#838987')
  c.fillStyle = wash
  c.fillRect(-256, -256, 512, 512)
  c.strokeStyle = '#414540'
  for (const [r, w] of [
    [239, 5],
    [220, 3],
    [156, 5],
    [148, 1.6],
    [102, 1.5],
  ]) {
    c.beginPath()
    c.arc(0, 0, r, 0, pi * 2)
    c.lineWidth = w
    c.stroke()
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#282f31'
  c.font = 'bold 43px Georgia,serif'
  const hours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  for (let j = 0; j < 60; j++) {
    if (j % 5 === 0) c.fillText(hours[j / 5], 0, -187)
    c.fillRect(j % 5 ? -1.55 : -2.9, -236, j % 5 ? 3.1 : 5.8, j % 5 ? 8 : 15)
    c.rotate(pi / 30)
  }
}
