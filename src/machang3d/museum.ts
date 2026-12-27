import { type Model, pi } from '../binhai3d/model'
import { brick, cornice, limestone, moulding, shade, iron } from './architecture'
import { X, building, town } from './layout'
import { museumGarden } from './museumStone'
import { backingDepth, courtWall, type Light } from './courtMasonry'

// The old museum's entrance occupies the westernmost three bays of the
// north building. Sources M10 (roofs), M11 (restoration), M12–M14 (door).
function sash(m: Model, x: number, z: number, y: number, w: number, h: number, s: number, n: number) {
  m.opening(x, z, y, w, h, s > 0 ? 0 : pi, 0, n, 0.6)
  m.box(x, y + h + 0.12, z + s * 0.096, w + 0.34, 0.28, 0.26, moulding)
  m.box(x, y - 0.064, z + s * 0.094, w + 0.26, 0.13, 0.26, limestone)
  for (let i = 0; i <= n; i++)
    m.box(x + (i / n - 0.5) * w, y + h / 2, z + s * 0.091, 0.112, h, 0.19, limestone)
}
function entry(m: Model, x: number, z: number) {
  const real = !!m.finishMaps
  const width = real ? 10.32 : 9.3
  const bay = real ? 2.94 : 2.65
  const ear = real ? 4.66 : 4.27
  const pier = real ? 1.12 : 0.98
  const inset = real ? backingDepth : 0
  m.box(x, 5.68, z + 0.34 + inset / 2, width - 0.02, 11.3, 0.65 - inset, '#af593f')
  if (real) {
    const lights: Light[] = []
    for (const i of [-1, 0, 1]) {
      const u = x + i * bay
      if (i) lights.push([u, 2.77, 1.69, 1.15, 0, 0.79, 4])
      for (const y of [6.38, 9.19]) lights.push([u, y, i ? 1.804 : 2.24, 1.01, 0, 0.84, i ? 4 : 6])
    }
    courtWall(m, z, x - width / 2, x + width / 2, 1.77, 11.35, 'brick', '#ee987d', lights)
    for (const s of [-1, 1]) {
      m.wall(x + (s * width) / 2, z + 0.332, 1.77, 0.664, 9.58, (s * pi) / 2, 'brick', '#ee987d', 1, 3)
      m.wall(x + (s * width) / 2, z + 0.332, 0, 0.664, 1.78, (s * pi) / 2, 'stone', '#f3eae1', 1, 1)
    }
  } else m.wall(x, z, 1.77, width, 9.58, pi, 'brick', '#cd7254', 2.6, 2.4)
  m.wall(x, z, 0, width, 1.79, pi, 'stone', '#f3eae1', 2.2, 0.61)
  for (const s of [-1, 1]) {
    const u = x + s * ear
    m.box(u, 6.51, z - 0.09, pier - 0.01, 9.98, 0.25, '#786961')
    m.wall(u, z - 0.225, 1.49, pier, 9.97, pi, 'brick', real ? '#817b79' : '#867364', 0.32, 2.63)
    if (real) {
      // The outer piers are grey brick with an inset strip of red clay.
      m.wall(u, z - 0.234, 2.213, 0.265, 8.51, pi, 'brick', '#d57e5e')
      for (const a of [-1, 1]) {
        const jamb = u + a * 0.329
        m.box(jamb, 6.53, z - 0.249, 0.4, 8.68, 0.122, '#867367')
        m.wall(jamb, z - 0.311, 2.19, 0.41, 8.68, pi, 'brick', '#817b79')
      }
      m.box(u, 12.257, z - 0.08, 0.561, 0.46, 0.687, moulding)
      const rib = x + s * 1.571
      m.box(rib, 6.21, z - 0.071, 0.438, 9.6, 0.142, '#b76249')
      m.wall(rib, z - 0.146, 1.71, 0.44, 9.3, pi, 'brick', '#ee987d')
    } else m.box(u, 6.5, z - 0.239, 0.26, 8.62, 0.062, '#9d523a')
    m.box(u, 2.2, z - 0.24, 0.42, 0.13, 0.21, limestone)
    m.box(u, 11.84, z - 0.08, 1.13, 0.52, 0.68, shade)
    m.box(u, 12.21, z - 0.08, 0.6, 0.26, 0.66, limestone)
    if (!real) m.box(x + s * 1.41, 6.21, z - 0.072, 0.38, 9.73, 0.17, '#bd654d')
    if (!real) sash(m, x + s * bay, z - 0.03, 2.77, 1.69, 1.15, -1, 5)
    m.box(x + s * 1.2, 2.22, z - 0.17, 0.4, 4.28, 0.46, limestone)
    m.box(x + s * 1.26, 0.89, z - 0.21, 0.55, 1.57, 0.54, '#cebeaa')
    m.box(x + s * 0.42, 1.49, z - 0.16, 0.813, 2.62, 0.16, real ? '#305d59' : '#224442')
    m.box(x + s * 0.42, 0.87, z - 0.254, 0.63, 0.84, 0.056, real ? '#3c706b' : '#305653')
    if (real) {
      const panel = x + s * 0.42
      for (const j of [-1, 1]) {
        m.box(panel + j * 0.315, 0.872, z - 0.293, 0.046, 0.921, 0.05, '#244842')
        m.box(panel + j * 0.284, 0.872, z - 0.307, 0.025, 0.816, 0.034, '#487269')
        m.box(panel, 0.87 + j * 0.436, z - 0.293, 0.665, 0.056, 0.058, '#21453f')
        m.box(panel, 2.12 + j * 0.514, z - 0.306, 0.654, 0.082, 0.098, '#365b54')
        m.box(panel + j * 0.308, 2.12, z - 0.308, 0.065, 1.046, 0.09, '#41635e')
        m.box(x + s * 0.116, 1.33 + j * 0.158, z - 0.281, 0.086, 0.071, 0.093, '#866539')
      }
      m.box(panel, 0.286, z - 0.266, 0.736, 0.157, 0.055, '#3e605b')
      for (const y of [0.58, 1.49, 2.47]) m.pole(panel + s * 0.387, y, z - 0.28, 0.022, 0.166, '#786347')
      m.box(panel, 2.12, z - 0.267, 0.541, 0.974, 0.046, '#51554f')
      for (const angle of [-0.39, 0, 0.39]) m.box(panel, 2.12, z - 0.309, 0.021, 0.959, 0.018, iron, 0, angle)
      for (const v of [1.645, 1.969, 2.318, 2.591]) m.box(panel, v, z - 0.308, 0.532, 0.024, 0.022, iron)
      m.box(x + s * 1.2, 3.698, z - 0.448, 0.361, 0.145, 0.116, '#b4aa9c')
    } else m.wall(x + s * 0.42, z - 0.271, 1.65, 0.53, 0.94, pi, 'entrance', '#282a29', 1)
    m.box(x + s * 0.116, 1.33, z - 0.31, 0.047, 0.34, 0.06, '#ba9860')
    m.sign(
      x + s * (real ? 2.397 : 2.3),
      2.14,
      z - (real ? 0.104 : 0.16),
      s > 0 ? '北疆博物院旧址' : '天津自然博物馆',
      1.01,
      0.42,
      pi,
      '#d9d0b8',
      '#554741',
    )
  }
  if (!real)
    for (const i of [-1, 0, 1])
      for (const y of [6.15, 9.25]) sash(m, x + i * bay, z - 0.044, y, i ? 1.69 : 1.94, 1.12, -1, i ? 5 : 6)
  m.box(x, 3.39, z - 0.18, 1.68, 1.18, 0.23, iron)
  if (real) {
    m.box(x, 3.446, z - 0.326, 1.637, 0.759, 0.08, '#514f45')
    for (let j = -5; j <= 5; j++) m.box(x + 0.138 * j, 3.445, z - 0.376, 0.023, 0.756, 0.02, iron)
    for (let j = -2; j <= 2; j++) m.box(x, 3.445 + 0.15 * j, z - 0.379, 1.634, 0.027, 0.019, iron)
    m.box(x, 0.139, z - 0.48, 1.706, 0.12, 0.48, shade)
  } else m.wall(x, z - 0.31, 3.06, 1.56, 0.76, pi, 'entrance', '#453c38', 4)
  for (const y of [2.91, 4.03]) m.box(x, y, z - 0.24, 2.41, 0.23, 0.42, moulding)
  m.box(x, 4.27, z - 0.17, 3.14, 0.63, 0.66, limestone)
  m.quad(
    'solid',
    [
      [x + 1.57, 4.57, z - 0.5],
      [x - 1.57, 4.57, z - 0.5],
      [x, 4.85, z - 0.5],
      [x, 4.85, z - 0.5],
    ],
    limestone,
  )
  m.box(x, 4.41, z - 0.52, 0.25, 0.043, 0.062, '#fff9df')
  m.box(x, 4.41, z - 0.52, 0.043, 0.26, 0.062, '#fff9df')
  for (let i = -9; i <= 9; i++) m.box(x + i * 0.41, 11.91, z, 0.116, 0.63, 0.21, moulding)
  if (real) {
    for (const s of [-1, 1]) {
      m.box(x + s * 1.45, 11.915, z - 0.03, 0.52, 0.743, 0.276, '#b96751')
      m.box(x + s * 1.079, 12.059, z - 0.267, 0.158, 0.883, 0.169, '#ede6d9')
      m.box(x + s * 1.147, 12.511, z - 0.066, 0.341, 0.084, 0.587, shade)
      m.box(x + s * 4.66, 11.732, z - 0.021, 0.967, 0.128, 0.544, limestone)
    }
    m.box(x, 12.55, z - 0.037, 2.536, 0.111, 0.719, moulding)
    m.box(x, 12.742, z - 0.027, 1.641, 0.074, 0.547, limestone)
    for (const s of [-1, 1])
      m.box(x + s * 0.393, 12.861, z - 0.133, 0.845, 0.069, 0.381, moulding, 0, -s * 0.248)
    m.box(x, 11.443, z - 0.182, 10.96, 0.15, 0.691, limestone)
    m.box(x, 11.256, z - 0.114, 10.713, 0.202, 0.533, shade)
    m.box(x, 12.604, z, 1.38, 0.281, 0.427, moulding)
  }
  m.box(x, 12.22, z, 8.72, 0.12, 0.32, limestone)
  m.box(x, 12.01, z - 0.07, 2.33, 0.98, 0.57, limestone)
  m.sign(x, 12.14, z - 0.38, 'MUSÉE', 1.38, 0.4, pi, '', '#463f3e')
  m.sign(x, 11.88, z - 0.38, 'HOANGHO  PAIHO', 1.42, 0.23, pi, '', '#463f3e')
  if (real) museumGarden(m, x, z)
  else {
    m.oval(x + 3.41, 0.8, z - 1.31, 1.04, 0.92, 0.73, '#b7a18a', true)
    m.sign(x + 3.41, 0.84, z - 2.02, '北疆博物院', 1.05, 0.27, pi, '', '#564b44')
  }
  m.box(x + 2.14, real ? 0.966 : 1.09, z - 1.14, 0.81, real ? 1.66 : 1.88, 0.11, iron)
  m.sign(x + 2.14, real ? 1.625 : 1.72, z - 1.21, '北疆博物院', 0.69, 0.19, pi, iron, '#dfcfac')
  for (let i = 0; i < (real ? 16 : 10); i++)
    m.box(
      x + 2.14,
      (real ? 1.408 : 1.5) - i * (real ? 0.064 : 0.093),
      z - 1.21,
      0.6 - (i % 3) * 0.06,
      0.014,
      0.01,
      shade,
    )
}

// M10 aerial, M65 and M66 courtyard. The upper corridor crosses the
// glazed ground-level opening. The stair returns against the south block.
function gallery(m: Model, x: number, z: number, w: number, d: number) {
  const h = 8.48,
    deck = 4.17,
    span = d + 0.85
  const end = z + span * 0.5,
    mid = z - 0.46
  m.blocks.push({ x, z, w, d: span, h, roof: '#947364' })
  m.obstacles.push({ x, z: (mid + end) * 0.5, w, d: end - mid, h })
  brick(m, x, z, w, span, deck, h - deck, '#b26950')
  m.box(x, deck, z, w + 0.08, 0.26, span, '#d4b68c')
  m.box(x, h, z, w + 0.13, 0.14, span, shade)
  cornice(m, x, z, w, span, h, false)
  m.walls(x, (mid + end) / 2, w, end - mid, 0.12, 0.91, 'stone', '#e6dfc9', 0.9, 0.51)
  brick(m, x, (mid + end) / 2, w, end - mid, 1.03, deck - 1.03, '#b26950')
  for (const s of [-1, 1]) {
    const side = x + (s * w) / 2
    for (const j of [-1, 0, 1, 2]) {
      const v = mid + 0.78 + j * 1.91
      const bases = j < 0 ? [5.33] : [j === 1 ? 2.48 : 1.93, 5.33]
      for (const y of bases) {
        const a = y === 2.48 ? 0.92 : 1.78
        m.opening(side, v, y, 0.91, a, (s * pi) / 2, 0, 2, 0.41)
        m.box(side + s * 0.079, y + a + 0.17, v, 0.19, 0.32, 1.15, limestone)
      }
    }
    for (const v of [mid + 0.1, end - 0.51]) {
      m.pole(side + s * 0.121, 4.14, v, 0.074, 7.98, '#433535')
      for (const b of [1, 3.6, 6.7]) m.box(side + s * 0.104, b, v, 0.26, 0.09, 0.21, iron)
    }
    m.box(side, 4.024, mid - 2.31, 0.23, 0.34, 4.75, '#dfd3ad')
    m.box(side, 2.074, mid - 0.18, 0.27, 3.94, 0.39, limestone)
    m.opening(side, mid - 0.88, 0.32, 1.13, 3.47, (s * pi) / 2, 0, 1, 0.62)
    for (let i = 0; i <= 5; i++)
      m.box(side + s * 0.074, 0.33 + i * 0.69, mid - 0.88, 0.11, 0.072, 1.2, moulding)
    m.box(side, 2.087, mid - 1.52, 0.26, 3.91, 0.19, limestone)
  }
}
export function museum(m: Model) {
  for (const p of town.props.filter((p) => p.kind === 'museum')) {
    const { x, z, w, d } = building(p)
    const north = p.section === 'north',
      link = p.section === 'side'
    if (link) {
      gallery(m, x, z, w, d)
      continue
    }
    const h = north ? 11.44 : 8.23
    const depth = d
    m.footprint(x, z, w, depth, h)
    m.walls(x, z, w, depth, 0, 1.72, 'stone', '#f1e7da', 4, 0.61)
    const inset = m.finishMaps ? backingDepth : 0
    const tint = north && m.finishMaps ? '#ee987d' : '#ba6049'
    brick(m, x, z, w - 2 * inset, depth - 2 * inset, 1.72, h - 1.72, tint)
    m.box(x, h - 0.17, z, w, 0.28, depth, north ? '#a46d56' : '#98917e')
    cornice(m, x, z, w, depth, h, false)
    for (const s of [-1, 1]) {
      m.box(x, h + 0.14, z + s * (depth / 2 - 0.12), w, 0.37, 0.28, shade)
      m.box(x + s * (w / 2 - 0.12), h + 0.14, z, 0.28, 0.37, depth, shade)
      const ends: Light[] = [],
        lights: Light[] = []
      for (let i = 0; i < 2; i++) {
        const u = z + (i - 0.5) * 3.84
        for (const base of north ? [2.17, 5.62, 8.69] : [2.15, 5.5])
          if (inset) ends.push([u, base, 2.13, 1.48, 0, 0.84, 4])
          else m.opening(x + (s * w) / 2, u, base, 2.13, 1.48, (s * pi) / 2, 0, 4)
      }
      const front = north && s === -1
      const bays = front ? 6 : north ? 9 : 7
      const len = w - (front ? 9.37 : 0)
      const step = len / bays
      const first = x + w / 2 - step * 0.5,
        face = z + (s * depth) / 2
      function windowAt(u: number, y: number, width: number, height: number, cols: number) {
        if (inset) lights.push([u, y, width, height, 0, 0.86, cols])
        else sash(m, u, face, y, width, height, s, cols)
      }
      for (let i = 0; i < bays; i++) {
        const u = first - i * step
        const tall = front && i < 2
        if (tall) {
          windowAt(u, 2.41, 2.1, 1.56, 3)
          windowAt(u, 4.86, 2.14, 3.53, 3)
          windowAt(u, 9.34, 2, 0.94, 4)
        } else {
          const bases = north ? [2.28, 6.18, 9.27] : [2.16, 5.54]
          for (const y of bases) windowAt(u, y, step * 0.69, north ? 1.22 : 1.52, 4)
        }
        m.box(u + step * 0.5 - 0.066, h * 0.54, face + s * 0.062, 0.216, h * 0.87, 0.16, '#a6523e')
      }
      if (inset) {
        courtWall(m, face, x - w / 2, x + w / 2, 1.72, h, 'brick', tint, lights, s > 0 ? 'south' : 'north')
        courtWall(
          m,
          x + (s * w) / 2,
          z - depth / 2,
          z + depth / 2,
          1.72,
          h,
          'brick',
          tint,
          ends,
          s > 0 ? 'east' : 'west',
        )
      }
    }
    if (north) {
      const f = z - depth / 2 - 0.52
      entry(m, X(36), f)
      const bx = x + w / 2 - 6.59
      m.pole(bx, 5.7, f + 0.39, 0.088, 11.36, '#4d4640')
      m.box(bx - 0.62, 7.38, f + 0.33, 0.51, 1.72, 0.14, limestone)
      for (const [j, ch] of [...'北疆博物院'].entries())
        m.sign(bx - 0.62, 7.99 - j * 0.31, f + 0.239, ch, 0.31, 0.313, pi, '', '#332f30')
      for (let i = 0; i < 6; i++) {
        const u = x + w / 2 - 1.36 - 3.02 * i
        m.box(u, h + 0.69, f + 0.68, 3.03, 0.125, 0.26, limestone)
        m.box(u - 0.84, h + 0.43, f + 0.68, 0.93, 0.46, 0.25, '#ae5540')
        for (let j = 0; j < 5; j++) m.pole(u - 0.16 + 0.303 * j, h + 0.43, f + 0.68, 0.065, 0.46, limestone)
      }
      const a = x + w / 2 - 3.3
      m.box(a, h + 0.43, z, 6.51, 0.83, depth, shade)
      m.box(a, h + 0.86, z, 6.69, 0.11, depth + 0.21, limestone)
      for (const u of [a - 2.61, a + 2.61]) m.box(u, h + 0.94, z, 0.41, 0.36, depth + 0.32, shade)
    }
  }
}
