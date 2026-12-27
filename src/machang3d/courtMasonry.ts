import { type Model, pi, type XYZ } from '../binhai3d/model'
import { limestone, shade } from './architecture'

export type Light = [
  x: number,
  base: number,
  width: number,
  height: number,
  radius: number,
  exposure: number,
  museumLights?: number,
]
export const backingDepth = 0.34
const timber = '#847c71',
  paint = '#ebdeca',
  gasket = '#49423b'
const divisions = 21
const point = (x: number, y: number, r: number, angle: number, z: number): XYZ => [
  x + r * Math.cos(angle),
  y + r * Math.sin(angle),
  z,
]

type Direction = 'north' | 'south' | 'west' | 'east'

// Draw every elevation in wall coordinates. Depth increases inwards, so
// projecting sills and recessed glass use identical offsets on each return.
function elevation(m: Model, plane: number, direction: Direction) {
  const nx = direction === 'east' ? 1 : direction === 'west' ? -1 : 0
  const nz = direction === 'south' ? 1 : direction === 'north' ? -1 : 0
  const flip = direction === 'south' || direction === 'west'
  const point = ([u, y, d]: XYZ): XYZ => (nx ? [plane - nx * d, y, u] : [u, y, plane - nz * d])
  return {
    direction,
    box(u: number, y: number, d: number, w: number, h: number, thick: number, c: string) {
      m.box(...point([u, y, d]), nx ? thick : w, h, nx ? w : thick, c)
    },
    quad(key: string, [a, b, c, d]: [XYZ, XYZ, XYZ, XYZ], tint: string) {
      const order = flip ? [b, a, d, c] : [a, b, c, d]
      m.quad(key, [point(order[0]), point(order[1]), point(order[2]), point(order[3])], tint)
    },
    pane(
      u: number,
      d: number,
      y: number,
      w: number,
      h: number,
      r: number,
      exposure: number,
      divisions?: number,
    ) {
      const [x, , z] = point([u, y, d])
      if (m.finishMaps?.court) m.finishMaps.court.pane(x, z, y, w, h, r, exposure, nx, nz, divisions)
      else m.opening(x, z, y, w, h, Math.atan2(nx, nz), r, divisions ?? 3, exposure)
    },
  }
}

// M11–M13. Cast stone mullions separate the museum's narrow lights.
// The dark inner sash, with a bar across each long pane, is set well
// behind the sill nose. The upper central bay has two extra divisions.
function museumWindow(m: ReturnType<typeof elevation>, [x, y, w, h, , exposure, n = 4]: Light) {
  const depth = 0.236
  m.pane(x, depth, y, w, h, 0, exposure, n)
  const left = x - w / 2,
    right = x + w / 2
  m.box(x, y + h + 0.12, -0.053, w + 0.332, 0.276, 0.284, limestone)
  m.box(x, y + h - 0.006, 0.114, w, 0.064, 0.268, '#78695c')
  m.box(x, y - 0.068, 0.009, w + 0.256, 0.143, 0.524, '#c5b7a7')
  m.box(x, y - 0.032, -0.196, w + 0.302, 0.071, 0.177, limestone)
  m.box(x, y - 0.142, -0.081, w + 0.154, 0.044, 0.211, shade)
  for (let i = 0; i <= n; i++) {
    const u = left + (w * i) / n
    const end = i === 0 || i === n
    const width = end ? 0.14 : 0.089
    m.box(u, y + h / 2, 0.046, width, h, 0.332, limestone)
    m.box(u, y + h / 2, 0.206, width + 0.024, h, 0.066, '#504b44')
    if (end) m.box(u, y + h / 2, -0.093, width + 0.033, h, 0.114, '#eae1d5')
  }
  for (const v of [y + 0.038, y + h - 0.042]) m.box(x, v, depth - 0.032, w, 0.069, 0.049, '#504f4c')
  const bars = h > 2.4 ? 5 : h > 1.16 ? 2 : 1
  for (let i = 1; i <= bars; i++) {
    const v = y + (i * h) / (bars + 1)
    m.box((left + right) / 2, v, 0.177, w, 0.022, 0.052, '#454540')
    if (h > 2.4 && i === 3) m.box(x, v, 0.148, w, 0.069, 0.065, shade)
  }
}

// Build the reveals up to the glass, then set the sash and the glazing
// bars at three different depths. M05 and M06 show three lights per bay.
function sash(
  m: ReturnType<typeof elevation>,
  z: number,
  key: 'stone' | 'brick',
  [x, base, w, h, r, exposure]: Light,
) {
  const half = w / 2,
    top = base + h,
    spring = top - r,
    height = h - r
  const depth = key === 'stone' ? 0.26 : 0.207
  const glass = z + depth,
    jamb = key === 'stone' ? '#a99c8c' : '#955947'
  const bottom = base < 1
  const frame = bottom ? '#61594e' : timber
  const bar = bottom ? '#897c6b' : paint
  m.pane(x, glass, base, w, h, r, exposure)
  for (const s of [-1, 1]) {
    const u = x + half * s
    m.quad(
      'solid',
      [
        [u, base, z],
        [u, base, glass + 0.01],
        [u, spring, glass + 0.01],
        [u, spring, z],
      ],
      jamb,
    )
    m.box(u - s * 0.038, base + height / 2, glass - 0.043, 0.076, height, 0.113, frame)
    m.box(u - s * 0.083, base + height / 2, glass - 0.012, 0.019, height, 0.041, gasket)
    const a = x + (s * w) / 6
    const rise = r ? Math.sqrt(r * r - (w / 6) ** 2) : 0
    m.box(a, base + (height + rise) / 2, glass - 0.038, 0.069, height + rise, 0.088, bar)
    m.box(a, base + (height + rise) / 2, glass - 0.005, 0.081, height + rise, 0.017, gasket)
  }
  if (m.direction === 'south' && key === 'stone' && !bottom) {
    // M69. Wrought iron grilles over the lower rectangular lights.
    const c = '#433e39'
    for (let i = -6; i <= 6; i++) {
      m.box(x + (i * w) / 14, base + height * 0.5, glass - 0.142, 0.014, height - 0.12, 0.021, c)
    }
    for (let i = 1; i < 6; i++) m.box(x, base + (height * i) / 6, glass - 0.148, w - 0.131, 0.023, 0.027, c)
  }
  // Stone stool, projecting weathering and a separate underside drip.
  m.box(x, base - 0.052, z + depth / 2 - 0.084, w + 0.208, 0.105, depth + 0.243, limestone)
  m.box(x, base - 0.125, z - 0.026, w + 0.065, 0.042, 0.17, shade)
  m.box(x, base + 0.04, glass - 0.045, w - 0.127, 0.088, 0.119, frame)
  m.box(x, base + 0.09, glass - 0.022, w - 0.155, 0.017, 0.052, gasket)
  const rail = (at: number, width: number) => {
    m.box(x, at, glass - 0.014, w - 0.134, width + 0.027, 0.036, gasket)
    m.box(x, at, glass - 0.049, w - 0.134, width, 0.092, bar)
  }
  rail(spring - 0.033, 0.074)
  if (!r && h > 1.8) rail(spring - h * 0.315, 0.071)
  // Slender iron straps sit over the glazed section on the ground floor.
  if (r && h < 4) {
    for (const f of [0.25, 0.69])
      m.box(x, base + height * f, glass - 0.102, w - 0.14, 0.013, 0.024, '#443835')
    if (key === 'stone')
      for (const s of [-1, 1]) {
        m.box(x + (s * w) / 6, spring - 0.035, glass - 0.097, 0.141, 0.146, 0.032, bar)
      }
  }
  if (h > 4) {
    rail(base + 1.04, 0.054)
    rail(base + 2.62, 0.095)
    rail(base + 3.37, 0.064)
  }
  if (!r) {
    m.quad(
      'solid',
      [
        [x - half, top, z],
        [x + half, top, z],
        [x + half, top, glass],
        [x - half, top, glass],
      ],
      shade,
    )
    return
  }
  // The arch soffit meets the individual wedge-shaped stones at the face.
  // Extend each block back into the wall, leaving the mortar joints visible.
  for (let i = 0; i < divisions; i++) {
    const a = (i * pi) / divisions,
      b = ((i + 1) * pi) / divisions
    const p = (t: number, radius: number, offset: number) => point(x, spring, radius, t, z + offset)
    m.quad('solid', [p(a, r, 0), p(b, r, 0), p(b, r, depth + 0.01), p(a, r, depth + 0.01)], jamb)
    m.quad(
      'solid',
      [
        p(a, r - 0.079, depth - 0.081),
        p(b, r - 0.079, depth - 0.081),
        p(b, r, depth - 0.081),
        p(a, r, depth - 0.081),
      ],
      frame,
    )
    m.quad(
      'solid',
      [
        p(a, r - 0.079, depth - 0.081),
        p(b, r - 0.079, depth - 0.081),
        p(b, r - 0.079, depth),
        p(a, r - 0.079, depth),
      ],
      gasket,
    )
    const crown = i === (divisions - 1) / 2
    const ro = r + (crown ? 0.318 : key === 'stone' ? 0.267 : 0.217)
    const ri = r - (crown ? 0.032 : 0.006)
    const face = crown ? -0.116 : -0.041
    const c = crown
      ? limestone
      : key === 'stone'
        ? ['#b9ad9d', '#c5b9a8', '#bfb3a5'][i % 3]
        : ['#ac624f', '#965342', '#9c5845'][i % 3]
    const left = a + 0.005,
      right = b - 0.005
    m.quad('solid', [p(left, ri, face), p(right, ri, face), p(right, ro, face), p(left, ro, face)], c)
    for (const radius of [ri, ro])
      m.quad(
        'solid',
        [p(left, radius, face), p(right, radius, face), p(right, radius, 0.004), p(left, radius, 0.004)],
        radius === ri ? shade : c,
      )
    for (const t of [left, right])
      m.quad('solid', [p(t, ri, face), p(t, ro, face), p(t, ro, 0.004), p(t, ri, 0.004)], jamb)
  }
}

// Each vertical bay is closed up to the exact curve used for the fanlight.
// Stone and brick UVs are continuous in world metres across these cuts.
export function courtWall(
  model: Model,
  plane: number,
  left: number,
  right: number,
  base: number,
  top: number,
  key: 'stone' | 'brick',
  tint: string,
  lights: Light[],
  direction: Direction = 'north',
) {
  const m = elevation(model, plane, direction),
    z = 0
  const rect = (l: number, r: number, b: number, t: number) => {
    if (r > l && t > b)
      m.quad(
        key,
        [
          [r, b, z],
          [l, b, z],
          [l, t, z],
          [r, t, z],
        ],
        tint,
      )
  }
  const columns = [...new Set(lights.map(([x]) => x))].sort((a, b) => a - b)
  if (!columns.length) rect(left, right, base, top)
  columns.forEach((x, i) => {
    const l = i ? (x + columns[i - 1]) / 2 : left
    const r = i < columns.length - 1 ? (x + columns[i + 1]) / 2 : right
    const strip = lights.filter((light) => light[0] === x).sort((a, b) => a[1] - b[1])
    let floor = base
    strip.forEach((light, j) => {
      const [, y, w, h, radius] = light
      const ceiling = j === strip.length - 1 ? top : (y + h + strip[j + 1][1]) / 2
      rect(l, r, floor, y)
      rect(l, x - w / 2, y, ceiling)
      rect(x + w / 2, r, y, ceiling)
      if (radius) {
        for (let k = 0; k < divisions; k++) {
          const a = point(x, y + h - radius, radius, (k * pi) / divisions, z)
          const b = point(x, y + h - radius, radius, ((k + 1) * pi) / divisions, z)
          m.quad(key, [a, b, [b[0], ceiling, z], [a[0], ceiling, z]], tint)
        }
      } else rect(x - w / 2, x + w / 2, y + h, ceiling)
      if (light[6]) museumWindow(m, light)
      else sash(m, z, key, light)
      floor = ceiling
    })
  })
}

// M69 / M70. The western door interrupts the plinth, leaving a much
// shorter arched transom behind its sign. The main canopy occupies one bay.
export function historyWall(
  m: Model,
  x: number,
  z: number,
  w: number,
  shaft: number,
  h: number,
  wing = false,
) {
  const lower: Light[] = [],
    upper: Light[] = []
  const n = wing ? 1 : 4
  for (let j = -n; j <= n; j++) {
    const a = x + j * (wing ? 2.2 : 3.47)
    if (wing || j) {
      if (!wing && j === -2) lower.push([a, 3.438, 1.75, 1.793, 0.875, 0.52])
      else lower.push([a, 0.359, 1.65, 1.012, 0, 0.39], [a, 2.39, 1.75, 2.84, 0.875, 0.8])
    }
    upper.push([a, 7.91, 1.63, 2.69, 0, 0.79], [a, 11.68, 1.74, 3.24, 0, 0.92])
    m.box(a, 10.698, z + 0.062, 1.977, 0.204, 0.221, limestone)
    m.box(a, 15.035, z + 0.08, 1.943, 0.232, 0.211, limestone)
  }
  courtWall(m, z, x - w / 2, x + w / 2, 0, shaft, 'stone', '#d6cfc7', lower, 'south')
  courtWall(m, z, x - w / 2, x + w / 2, shaft, h, 'brick', '#bd6852', upper, 'south')
}

// M08, M39. The outer side has six stacked bays. Only the northmost
// return remains exposed on the inside between gable and stair tower.
export function wingSide(
  m: Model,
  plane: number,
  start: number,
  end: number,
  shaft: number,
  normal: number,
  inner: boolean,
) {
  const direction = normal > 0 ? 'east' : 'west'
  const lower: Light[] = [],
    upper: Light[] = []
  for (let i = 0; i < (inner ? 1 : 6); i++) {
    const u = start + (inner ? 1.87 : ((i + 0.5) * (end - start)) / 6)
    lower.push([u, 2.32, 1.74, 2.836, 0.87, 0.76])
    upper.push([u, 7.79, 1.57, 2.55, 0, 0.83], [u, 11.28, 1.7, 4.14, 0.85, 0.94])
    m.box(plane + normal * 0.085, 10.45, u, 0.247, 0.231, 1.932, limestone)
    if (inner) continue
    for (const side of [-1, 1]) {
      const a = u + side * 1.222
      m.box(plane + normal * 0.083, 11.247, a, 0.183, 10.62, 0.429, '#904f3c')
      for (const v of [6.724, 10.828, 14.647, 15.932])
        m.box(plane + normal * 0.151, v, a, 0.324, 0.191, 0.551, limestone)
    }
    // Shallow panels of darker brick beneath each tall arched opening.
    m.box(plane + 0.037 * normal, 10.903, u, 0.101, 0.454, 1.239, '#965541')
    for (let k = -1; k <= 1; k++)
      m.box(plane + 0.083 * normal, 10.912, u + 0.419 * k, 0.074, 0.317, 0.336, '#a46351')
  }
  courtWall(m, plane, start, end, 0, shaft, 'stone', '#d6cfc7', lower, direction)
  courtWall(m, plane, start, end, shaft, 17.65, 'brick', '#bd6852', upper, direction)
}
