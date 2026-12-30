import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Parts, rectangle } from '../binhai3d/vehicleParts'
import type { XYZ } from '../binhai3d/model'
import { axle, roadWheel, track, wheelRadius } from './roadWheel'

const { lerp: mix, smoothstep: smooth } = T.MathUtils
const { abs, sin, cos, PI } = Math
const seal = '#181d25',
  trim = '#303843',
  dull = '#59636c',
  bright = '#bcc7cc',
  white = '#ffffff'
const coat = -0.234,
  lens = '#d21c22'
const sides = [-1, 1]
type Sheet = (u: number, v: number) => XYZ

// Generate both distances from the same parametric surfaces. Fixed parts
// (mirrors, sill, plate holders) go to both; curved sheets can skip rows.
class Shell extends Parts {
  panels = new Parts()
  coarse?: Parts
  constructor(parked: boolean) {
    super()
    if (parked) this.coarse = new Parts()
  }
}

function reduced(rows: number[]) {
  if (rows.length <= 4) return [rows[0], rows[rows.length - 1]]
  return rows.filter(
    (x, i) =>
      i % 3 === 0 ||
      i === rows.length - 1 ||
      // Retain both ends of short returns around the wheel openings.
      Math.abs(x - rows[i - 1]) < 0.012 ||
      Math.abs(rows[i + 1] - x) < 0.012,
  )
}

function samples(n: number, from = 0, to = 1) {
  return Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n))
}

// Connected patches with independent normals on either side of a pressed
// crease. Accessories and seams evaluate the same surface as the panel.
function sheet(p: Parts, tint: string, finish: number, u: number[], v: number[], at: Sheet, reverse = false) {
  const pos: number[] = [],
    index: number[] = []
  for (let j = 0; j < v.length; j++)
    for (let i = 0; i < u.length; i++) {
      const k = pos.length / 3
      pos.push(...at(u[i], v[j]))
      if (!i || !j) continue
      const a = k - u.length - 1,
        b = a + 1,
        c = k - 1
      if (reverse) index.push(a, c, b, b, c, k)
      else index.push(a, b, c, b, k, c)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  if (p instanceof Shell) {
    p.panels.add(g, tint, finish)
    if (p.coarse) sheet(p.coarse, tint, finish, reduced(u), reduced(v), at, reverse)
  } else p.add(g, tint, finish)
}

function wire(p: Parts, colour: string, r: number, coords: XYZ[], roughness = 0.52) {
  const path = new T.CatmullRomCurve3(coords.map((a) => new T.Vector3(...a)))
  p.add(new T.TubeGeometry(path, 2 * coords.length, r, 5), colour, roughness)
}

// Keep the outer end swept back, with a nearly flat recess facing the
// driver. The black underside and painted cover share the indicator seam.
function doorMirror(body: Parts, fine: Parts, s: number, rise: number, mount: XYZ) {
  const c = cos(0.235),
    a = s * sin(0.235)
  const point = (x: number, y: number, z: number): XYZ => [
    s * 0.957 + c * x + a * z,
    1.033 + rise + y + 0.064 * s * x,
    0.584 + c * z - a * x,
  ]
  const ring = (y: number, size: number, tint: string) => ({
    tint,
    points: Array.from({ length: 20 }, (_, i) => {
      const t = (Math.PI * i) / 10
      return point(
        0.112 * size * cos(t),
        y,
        sin(t) < 0 ? -0.075 * size * sin(t) : -0.057 * Math.min(1, size * 2 * sin(t)),
      )
    }),
  })
  body.rod(mount, point(-s * 0.053, -0.031, 0.006), 0.029, seal, 0.55)
  body.loft(
    [ring(-0.058, 0.53, seal), ring(-0.046, 0.84, seal), ring(-0.022, 0.98, trim), ring(-0.01, 1, seal)],
    0.47,
  )
  body.loft(
    [ring(-0.01, 1, white), ring(0.014, 0.994, white), ring(0.04, 0.879, white), ring(0.055, 0.54, white)],
    coat,
    'top',
  )
  // The rear face is slightly convex. Reflections follow the viewer.
  const face = (z: number, w: number, h: number, tint: string) => ({
    tint,
    points: rectangle(w, h, 0.031, 3, (x, y) => point(x, y, z)),
  })
  fine.loft([face(-0.066, 0.177, 0.087, trim), face(-0.052, 0.196, 0.095, seal)], 0.36)
  fine.loft([face(-0.069, 0.13, 0.064, dull), face(-0.067, 0.165, 0.077, bright)], 0.055)
  sheet(
    fine,
    '#e0e7e4',
    0.16,
    samples(16, -0.45, 1.64),
    [0, 1],
    (u, v) => {
      return point(s * 0.114 * sin(u), -0.016 + v * 0.011 + 0.007 * sin(u), 0.077 * cos(u))
    },
    s < 0,
  )
}

function interior(g: Parts, high: number) {
  g.box(0, 0.592, -0.29, 1.54, 0.33, 2.467, seal)
  g.box(0, 0.797 + high, 0.703, 1.517, 0.162, 0.629, '#272d35', 0.057)
  g.box(0, 0.936 + high, -1.334, 1.471, 0.106, 0.563, trim, 0.038)
  g.box(0, 0.867 + high, 0.289, 0.279, 0.27, 0.087, '#121621', 0.026)
  g.box(0.385, 0.879 + high, 0.648, 0.455, 0.162, 0.402, '#1c2129', 0.079, 0.83)
  g.box(0, 0.966 + high, 0.42, 0.269, 0.16, 0.038, trim, 0.02, 0.71, 0.13)
  for (const s of sides) {
    for (const z of [-0.275, -1.136]) {
      const y = 0.923 + high - (z < -1 ? 0.055 : 0)
      g.box(s * 0.385, y - 0.11, z, 0.552, 0.55, 0.165, '#343943', 0.079, 0.86, -0.19)
      g.box(s * 0.385, y + 0.278, z - 0.054, 0.278, 0.206, 0.164, '#272d36', 0.055, 0.76, -0.13)
      for (const t of sides)
        g.rod(
          [s * 0.385 + t * 0.076, y, z - 0.036],
          [s * 0.385 + t * 0.076, y + 0.18, z - 0.058],
          0.009,
          dull,
        )
    }
  }
  g.add(new T.TorusGeometry(0.175, 0.018, 7, 24).rotateX(0.4).translate(0.385, 0.902 + high, 0.333), seal)
  g.box(0.385, 0.902 + high, 0.34, 0.342, 0.057, 0.06, trim, 0.015)
  g.box(0.385, 0.902 + high, 0.328, 0.132, 0.124, 0.084, seal, 0.022)
  g.box(0, 1.289 + high, 0.246, 0.25, 0.076, 0.06, seal, 0.018)
  g.rod([0, 1.295 + high, 0.226], [0, 1.388 + high, 0.113], 0.013, seal)
}

export function coachwork(utility: boolean, moving = false) {
  const shell = new Shell(!moving),
    fine = new Parts(),
    glass = new Parts()
  const stop = moving ? new Parts() : shell,
    reverse = moving ? new Parts() : shell
  const radius = wheelRadius(utility),
    arch = radius + (moving ? 0.092 : 0.059)
  const rise = utility ? 0.062 : 0
  const floor = 0.161 + rise * 0.58
  const zEnd = 2.25
  const limit = utility ? 1.644 : 1.478
  // Both ends wrap towards the quarter panels. Door skins tighten
  // below the belt, while the wheel shoulders flare out over each arch.
  function width(z: number) {
    return (
      0.89 +
      0.02 * Math.exp(-(((abs(z) - axle) / 0.493) ** 2)) -
      0.065 * smooth(abs(z), 1.785, zEnd) -
      0.093 * (1 - Math.sqrt(Math.max(0, 1 - smoothCorner(z) ** 2)))
    )
  }
  function smoothCorner(z: number) {
    return T.MathUtils.clamp((abs(z) - 2.096) / 0.154, 0, 1)
  }
  function wrap(x: number, z: number, y = 0.4) {
    const u = abs(x) / 0.81
    const v = y - rise
    const lip = 0.052 * (1 - smooth(v, 0.157, 0.338))
    const front = 0.072 * smooth(v, 0.605, 0.784) + 0.016 * smooth(v, 0.414, 0.539)
    const rear =
      0.057 * smooth(v, 0.421, 0.602) - 0.031 * smooth(v, 0.732, 0.902) + 0.071 * smooth(v, 0.923, 1.043)
    const shift = (z > 0 ? 0.12 : 0.091) * (0.82 * u ** 2 + 0.18 * u ** 6) + lip + (z > 0 ? front : rear)
    return z - Math.sign(z) * shift * smooth(abs(z), 1.75, zEnd)
  }
  const belt = (z: number) =>
    0.969 + rise - 0.049 * z - 0.099 * smooth(z, 1.398, zEnd) - 0.07 * smooth(-z, 1.54, zEnd)
  const hip = (z: number) => width(z) - 0.074
  const crown = (x: number, z: number) => belt(z) + 0.041 * (1 - (x / hip(z)) ** 2)
  function panelWidth(y: number, z: number) {
    const t = belt(z) - y
    return (
      width(z) -
      0.074 * (1 - smooth(t, 0, 0.121)) -
      0.013 * (1 - smooth(t, 0.14, 0.22)) * smooth(t, 0.112, 0.148) -
      0.037 * (1 - smooth(y, floor, floor + 0.387)) -
      0.028 * (1 - smooth(y, floor, floor + 0.065))
    )
  }
  const sideAt = (s: number, z: number, y: number, out = 0): XYZ => {
    const x = panelWidth(y, z) + out
    return [s * x, y, wrap(x, z, y)]
  }
  const back = utility ? -1.861 : -1.515
  const front = 0.954
  const topBack = utility ? -1.416 : -0.858
  const topFront = utility ? 0.27 : 0.155
  function sill(z: number) {
    const d = abs(abs(z) - axle)
    if (d >= arch) return floor
    return radius + Math.sqrt(Math.max(0, arch * arch - d * d))
  }
  const corners = [1.921, 2.014, 2.096, 2.139, 2.182, 2.211, 2.232, 2.244, 2.249]
  const zs = [-zEnd, ...corners.map((x) => -x).reverse()]
  for (const centre of [-axle, axle]) {
    zs.push(centre - arch - 0.003)
    for (let i = 0; i <= 20; i++) zs.push(centre - (arch - 0.00001) * cos((i * PI) / 20))
    zs.push(centre + arch + 0.003)
    if (centre < 0) zs.push(...samples(9, -0.852, 0.852))
  }
  zs.push(...corners, zEnd)
  const skin = samples(15)
  function crease(z: number, t: number) {
    const h = belt(z)
    const low = sill(z)
    const shoulder = Math.min(0.232, 0.89 * (h - low))
    if (t <= 0.467) return mix(low, h - shoulder, (t * 15) / 7)
    return h - shoulder * (1 - (15 * t - 7) / 8)
  }
  const ends = samples(20, -1, 1)
  for (const s of sides) {
    sheet(shell, white, coat, zs, skin, (z, t) => sideAt(s, z, crease(z, t)), s > 0)
    // A continuous dark return around each opening, including the vertical
    // at the sill. The tyre is recessed rather than pasted onto the skin.
    for (const centre of [-axle, axle]) {
      const trail = (t: number, extra: number) => {
        const a = PI * T.MathUtils.clamp(t, 0, 1)
        const r = arch + extra
        const z = centre - cos(a) * r
        const y = t < 0 || t > 1 ? floor : radius + sin(a) * r
        return { y, z }
      }
      const sweep = [-0.01, ...samples(20), 1.01]
      sheet(
        shell,
        seal,
        0.84,
        sweep,
        [0, 1],
        (t, v) => {
          const { y, z } = trail(t, 0)
          return [s * mix(0.546, panelWidth(y, z), v), y, wrap(panelWidth(y, z), z, y)]
        },
        s > 0,
      )
      sheet(
        shell,
        utility ? trim : white,
        utility ? 0.63 : coat,
        sweep,
        [0, 0.19, 0.68, 1],
        (t, v) => {
          const { y, z } = trail(t, (utility ? 0.046 : 0.024) * v)
          return sideAt(s, z, y, 0.004 + 0.009 * sin(PI * v))
        },
        s > 0,
      )
    }
    shell.box(
      s * 0.844,
      floor + 0.034,
      0,
      0.089,
      0.102,
      2 * (axle - arch) + 0.048,
      utility ? trim : white,
      0.018,
      utility ? 0.58 : coat,
    )
    fine.box(s * 0.889, floor + 0.08, 0, 0.012, 0.016, 1.762, utility ? bright : dull, 0.004)
    for (const [z0, z1] of [
      [-1.306, -0.859],
      [-0.095, -0.127],
      [0.887, 0.853],
    ]) {
      const gap = samples(38).map((v) => {
        const z = mix(z0, z1, smooth(v, 0.18, 0.73))
        return sideAt(s, z, Math.max(sill(z) + 0.006, mix(belt(z), floor + 0.076, v)), 0.0026)
      })
      wire(fine, '#283037', 0.00385, gap)
    }
    for (const z of [-1.068, 0.114]) {
      const y = belt(z) - 0.139
      const x = panelWidth(y, z)
      fine.box(s * (x + 0.003), y, z, 0.034, 0.053, 0.174, dull, 0.025)
      fine.box(s * (x + 0.021), y + 0.004, z, 0.035, 0.036, 0.192, white, 0.014, coat)
      fine.box(s * (x + 0.04), y + 0.009, z, 0.004, 0.009, 0.145, bright)
    }
  }
  shell.box(0, floor + 0.222, 0, 1.193, 0.434, 4.118, '#151822')
  for (const s of sides) {
    shell.box(0, floor + 0.41, s * axle, 1.186, 0.553, 0.946, '#16191d')
    shell.box(0, floor + 0.209, s * 1.924, 1.529, 0.41, 0.253, '#111519')
  }
  interior(fine, rise)
  function roof(t: number) {
    return limit - 0.013 - 0.067 * ((t - 0.5) * 2) ** 2
  }
  // All glass shares the same four corner curves as the pillars and lid.
  const windowAt = (t: number, v: number): XYZ => {
    const u = mix(back, front, t)
    const z = mix(u, mix(topBack, topFront, t), v) + 0.029 * (2 * t - 1) * sin(v * PI)
    const x = mix(hip(u), 0.711 - 0.04 * (2 * t - 1) ** 4, v) + 0.025 * sin(PI * v)
    return [x, mix(belt(u), roof(t), v), wrap(x, z)]
  }
  const face = (s: number, u: number, v: number): XYZ => {
    const [w, y, z] = windowAt(s > 0 ? 1 : 0, v)
    const f = 1 - u * u
    return [w * u, y + f * mix(0.041, 0.071, v), z + s * f * (mix(0.171, 0.085, v) + 0.031 * sin(PI * v))]
  }
  const top = (t: number, u: number): XYZ => {
    const [w, y, z] = windowAt(t, 1)
    const f = 1 - u * u
    return [w * u, y + 0.071 * f, z + f * 0.085 * (2 * t - 1)]
  }
  const heights = [0, 0.032, 0.072, 0.19, 0.39, 0.61, 0.774, 0.891, 0.949, 0.984, 1]
  for (const s of sides) {
    function side(t: number, v: number, offset = 0): XYZ {
      const [x, y, z] = windowAt(t, v)
      return [s * (x + offset), y, z]
    }
    // Deep C-pillar, quarter window, B-pillar, front glazing and A-pillar.
    const cuts = [0, utility ? 0.058 : 0.078, 0.21, 0.221, 0.523, 0.562, 0.963, 1]
    for (let i = 1; i < cuts.length; i++) {
      const pane = i % 2 === 0
      const u = samples(pane ? 8 : 4, cuts[i - 1], cuts[i])
      const pillar = i === 1 || i === cuts.length - 1
      sheet(
        pane ? glass : shell,
        pillar ? white : seal,
        pillar ? coat : 0.31,
        u,
        heights,
        (t, v) => {
          const pinch = 1 - smooth(t, 0.08, 0.28) + smooth(t, 0.82, 0.97)
          return side(t, pane ? mix(0.043, 0.935 - 0.062 * pinch, v) : v)
        },
        s > 0,
      )
    }
    const sideGrid = samples(25)
    for (const cap of [false, true]) {
      sheet(
        shell,
        seal,
        0.36,
        sideGrid,
        [0, 1],
        (t, a) => {
          const pinch = 1 - smooth(t, 0.08, 0.28) + smooth(t, 0.82, 0.97)
          return side(t, cap ? 1 - a * (0.068 + 0.063 * pinch) : a * 0.048, 0.002)
        },
        cap ? s < 0 : s > 0,
      )
      wire(
        fine,
        utility ? dull : bright,
        0.008,
        sideGrid.map((t) => side(t, cap ? 0.982 : 0.016, 0.007)),
        0.24,
      )
    }
    // Each windshield, plus the painted surrounds and black frit band.
    const outer = s > 0 ? 0.938 : 0.926
    for (const k of sides) {
      sheet(shell, white, coat, samples(3, outer, 1), heights, (u, v) => face(s, k * u, v), k * s < 0)
      sheet(shell, seal, 0.38, [outer - 0.028, outer], heights, (u, v) => face(s, k * u, v), k * s < 0)
    }
    for (const [a, b, pane] of [
      [0, 0.053, 0],
      [0.053, 0.958, 1],
      [0.958, 1, 0],
    ]) {
      sheet(
        pane ? glass : shell,
        seal,
        0.26,
        ends,
        samples(pane ? 8 : 1, a, b),
        (u, v) => face(s, u * (outer - 0.028), v),
        s < 0,
      )
    }
    // Align the bonnet and boot lip exactly with the base of each screen.
    const lid = (u: number, t: number): XYZ => {
      const [x0, y0, z0] = face(s, u, 0)
      const z = mix(s > 0 ? front : back, s * zEnd, t)
      const x = hip(z) * u
      const ridge = 0.016 * Math.exp(-(((abs(u) - 0.735) / 0.066) ** 2)) * sin(PI * t)
      return [
        mix(x0, x, smooth(t, 0, 0.12)),
        crown(x, z) + ridge + (y0 - crown(x0, s > 0 ? front : back)) * (1 - t),
        wrap(x, z, crown(x, z)) + (z0 - wrap(x0, s > 0 ? front : back)) * (1 - t),
      ]
    }
    const edgeZ = s > 0 ? front : back
    const stations = zs.map((z) => (z - edgeZ) / (zEnd * s - edgeZ)).filter((t) => t > 0 && t <= 1)
    sheet(shell, white, coat, ends, [0, ...stations.sort((a, b) => a - b)], lid, s > 0)
    if (s > 0) {
      const seam = samples(24, -1, 1).map((u) => {
        const edge = lid(0.917 * u, 1)
        if (abs(u) === 1) return edge
        return bumper(1, 0.74 * 0.917 * u, mix(0.714 + rise, edge[1], u * u), 0.003)
      })
      wire(fine, '#333e4a', 0.0037, seam)
    }
    for (const k of sides)
      wire(
        fine,
        dull,
        0.0036,
        samples(10).map((v) => lid(k * (0.871 + 0.046 * v), v)),
      )
    doorMirror(shell, fine, s, rise, side(0.878, 0.07))
  }
  sheet(shell, white, coat, samples(16), ends, top)
  if (utility) {
    sheet(shell, '#151e29', 0.16, samples(10, 0.202, 0.95), samples(14, -0.82, 0.82), (t, u) => {
      const [x, y, z] = top(t, u)
      return [x, y + 0.007, z]
    })
    for (const s of sides)
      wire(
        fine,
        dull,
        0.021,
        samples(14, 0.04, 0.946).map((t) => {
          const [x, y, z] = top(t, s * 0.912)
          return [x, y + 0.014 + 0.031 * sin(PI * t), z]
        }),
        0.32,
      )
  }
  if (utility) {
    // Spoiler, high mount brake strip and rear wiper.
    const spoiler = top(0, 0)
    shell.box(0, spoiler[1] - 0.034, spoiler[2] - 0.013, 1.344, 0.058, 0.194, trim, 0.027, 0.29)
    stop.box(0, spoiler[1] - 0.044, spoiler[2] - 0.11, 0.554, 0.022, 0.009, lens)
    wire(
      fine,
      seal,
      0.012,
      samples(8, -0.535, 0.062).map((u) => {
        const [x, y, z] = face(-1, u, 0.089 - u * 0.031)
        return [x, y, z - 0.016]
      }),
    )
  } else {
    const [, y, z] = face(-1, 0, 0.096)
    // The brake light rests on the parcel shelf below the sloping glass.
    const ledge = 0.989
    fine.box(0, (ledge + y) / 2, z + 0.145, 0.396, y - ledge, 0.089, '#272d35', 0.018, 0.66)
    fine.box(0, y, z + 0.125, 0.442, 0.047, 0.118, trim, 0.019)
    fine.box(0, y, z + 0.061, 0.386, 0.02, 0.009, '#e61e24')
  }
  for (const s of sides) {
    const pivot = face(1, s * 0.422 - 0.211, 0.017)
    const joint = face(1, s * 0.436, 0.076)
    fine.rod(pivot, [joint[0], joint[1], joint[2] + 0.019], 0.008, seal)
    wire(
      fine,
      seal,
      0.009,
      samples(10, -0.37, 0.37).map((u) => {
        const [x, y, z] = face(1, u + s * 0.436, 0.076 - u * 0.035)
        return [x, y, z + 0.011]
      }),
    )
  }
  // Lenses, air intakes and trim follow the same bumper curvature.
  for (const s of sides) {
    const z = s * zEnd
    sheet(
      shell,
      white,
      coat,
      ends,
      skin,
      (u, t) => {
        const y = crease(z, t)
        const x = panelWidth(y, z) * u
        const h = y + t ** 8 * 0.041 * (1 - u * u)
        return [x, h, wrap(x, z, h)]
      },
      s < 0,
    )
  }
  // Continue the end faces around the rounded corners. Use the local
  // surface normal for the lens relief as its outer end turns sideways.
  function bumper(s: number, u: number, y: number, relief: number): XYZ {
    const v = Math.max(0, (abs(u) - 0.74) / 0.105)
    const z = s * (zEnd - 0.309 * v * v)
    const x = panelWidth(y, z) * T.MathUtils.clamp(u / 0.74, -1, 1)
    const a = Math.sign(u) * smooth(v, 0, 0.61) * 1.31
    return [x + relief * sin(a), y, wrap(x, z, y) + s * relief * cos(a)]
  }
  fascia(shell, fine, glass, stop, reverse, bumper, rise, utility)
  const { wheel, fittings, distant } = roadWheel(utility)
  const fixed = shell.geometry()
  const wheels: T.BufferGeometry[] = [],
    proxy: T.BufferGeometry[] = [],
    hubs: T.BufferGeometry[] = []
  if (!moving) {
    for (const x of sides)
      for (const z of sides) {
        function place(source: T.BufferGeometry) {
          return source
            .clone()
            .rotateY(x > 0 ? 0 : PI)
            .translate(x * track, radius, z * axle)
        }
        wheels.push(place(wheel))
        proxy.push(place(distant))
        hubs.push(place(fittings))
      }
  }
  return {
    body: mergeGeometries([fixed, shell.panels.geometry(), ...wheels]),
    far: shell.coarse ? mergeGeometries([fixed, shell.coarse.geometry(), ...proxy]) : undefined,
    detail: moving ? fine.geometry() : mergeGeometries([fine.geometry(), ...hubs]),
    windows: glass.geometry(),
    wheel,
    fittings,
    stop: moving ? stop.geometry() : undefined,
    reverse: moving ? reverse.geometry() : undefined,
  }
}

// Wrap each lamp around the corner. A dark recessed lens sits below a
// narrow light guide, with separate brake/reversing faces for the cart.
function fascia(
  body: Parts,
  detail: Parts,
  glass: Parts,
  stops: Parts,
  backup: Parts,
  bumper: (s: number, x: number, y: number, relief: number) => XYZ,
  lift: number,
  utility: boolean,
) {
  function band(
    g: Parts,
    s: number,
    tint: string,
    finish: number,
    from: number,
    to: number,
    depth: number,
    edge: (t: number) => [number, number],
  ) {
    const span = abs(to - from)
    const cols = samples(Math.max(6, Math.round(span * 34)))
    for (const k of sides)
      for (const cut of [0.74, 0.756, 0.771, 0.786, 0.81]) {
        const t = (k * cut - from) / (to - from)
        if (t > 0 && t < 1) cols.push(t)
      }
    cols.sort((a, b) => a - b)
    sheet(
      g,
      tint,
      finish,
      cols,
      [0, 0.22, 0.82, 1],
      (t, v) => {
        const x = mix(from, to, t)
        const [a, h] = edge(t)
        const curve = g === glass ? 0.018 * sin(PI * t) : 0.002
        return bumper(s, x, a + h * v + lift, depth + sin(PI * v) * curve)
      },
      s * (to - from) < 0,
    )
  }
  // Lower valances, intake with a fine bright lip and recessed vanes.
  for (const s of sides) {
    band(body, s, trim, 0.58, -0.851, 0.851, 0.009, (t) => [
      0.166 - lift * 0.35,
      0.067 + 0.05 * (2 * t - 1) ** 4,
    ])
    band(detail, s, utility ? bright : dull, 0.33, -0.681, 0.681, 0.016, (t) => [
      0.191 + 0.035 * (2 * t - 1) ** 4,
      0.021,
    ])
  }
  if (utility) {
    // Upright grille with a grid of milled vanes and paired projectors.
    const lip = (t: number) => 0.27 + 0.063 * (2 * t - 1) ** 6
    band(body, 1, seal, 0.45, -0.504, 0.504, 0.017, (t) => [lip(t), 0.688 - lip(t)])
    band(detail, 1, bright, 0.21, -0.504, 0.504, 0.026, (t) => [lip(t), 0.015])
    for (let i = 1; i <= 6; i++)
      band(detail, 1, '#464b51', 0.33, -0.5, 0.5, 0.024, () => [0.281 + i * 0.043, 0.009])
    for (let i = -10; i <= 10; i++) {
      const u = i * 0.046
      const y = lip(u + 0.5)
      band(detail, 1, '#384048', 0.29, u - 0.005, u + 0.005, 0.027, () => [y + 0.01, 0.659 - y])
    }
    for (const y of [0.565, 0.609, 0.653])
      band(detail, 1, y === 0.653 ? bright : dull, 0.28, -0.507, 0.507, 0.032, (t) => [
        y + 0.014 * (2 * t - 1) ** 4,
        0.013,
      ])
    for (const s of sides) {
      const low = (t: number) => 0.518 + 0.092 * t * t
      band(body, 1, seal, 0.21, s * 0.443, s * 0.841, 0.021, (t) => [low(t), 0.158 - 0.061 * t])
      band(glass, 1, white, 0.08, s * 0.443, s * 0.841, 0.035, (t) => [low(t), 0.158 - 0.061 * t])
      band(body, 1, '#37434d', 0.184, s * 0.462, s * 0.828, 0.027, (t) => [low(t) + 0.016, 0.117 - 0.053 * t])
      band(detail, 1, '#e2f7fb', 0.17, s * 0.464, s * 0.831, 0.032, (t) => [0.646 + 0.043 * t * t, 0.015])
      for (const a of [0.493, 0.601]) {
        band(body, 1, '#9eb6c2', 0.22, s * a, s * (a + 0.084), 0.029, (t) => [
          low((a + t * 0.084 - 0.443) / 0.382) + 0.027,
          0.076 - 0.013 * t,
        ])
        band(detail, 1, '#435466', 0.18, s * (a + 0.008), s * (a + 0.078), 0.034, (t) => [
          low((a + t * 0.084 - 0.443) / 0.382) + 0.048,
          0.04 - 0.008 * t,
        ])
        band(detail, 1, '#dff4fc', 0.15, s * (a + 0.013), s * (a + 0.074), 0.041, (t) => [
          low((a + t * 0.084 - 0.443) / 0.382) + 0.067,
          0.013,
        ])
      }
      band(detail, 1, '#eea734', 0.24, s * 0.784, s * 0.818, 0.029, (t) => [0.611 + t * 0.032, 0.033])
      band(body, 1, seal, 0.51, s * 0.565, s * 0.774, 0.012, (t) => [0.282 + 0.017 * t, 0.155 + 0.04 * t])
      band(detail, 1, bright, 0.22, s * 0.58, s * 0.75, 0.022, (t) => [0.317 + 0.022 * t, 0.019])
      for (let j = 0; j < 3; j++)
        band(detail, 1, '#b8c9c7', 0.21, s * (0.601 + 0.043 * j), s * (0.628 + 0.043 * j), 0.025, () => [
          0.381 + j * 0.006,
          0.032,
        ])
    }
  } else {
    // Narrow upper intake and a swept light signature on the lower sedan.
    const lower = (t: number) => 0.239 + 0.078 * (2 * t - 1) ** 8
    const upper = (t: number) => 0.415 - 0.059 * (2 * t - 1) ** 6
    band(body, 1, seal, 0.46, -0.553, 0.553, 0.015, (t) => [lower(t), upper(t) - lower(t)])
    band(detail, 1, dull, 0.22, -0.553, 0.553, 0.022, (t) => [lower(t), 0.012])
    for (const y of [0.28, 0.31, 0.34, 0.37])
      band(detail, 1, '#47494d', 0.35, -0.504, 0.504, 0.02, (t) => [y + 0.012 * (2 * t - 1) ** 4, 0.008])
    const mouth = (t: number) => 0.556 + 0.061 * (2 * t - 1) ** 2
    band(body, 1, '#1c2129', 0.34, -0.49, 0.49, 0.015, (t) => [mouth(t), 0.667 - mouth(t)])
    band(detail, 1, bright, 0.21, -0.49, 0.49, 0.024, (t) => [mouth(t), 0.015])
    for (const d of [0.029, 0.051])
      band(detail, 1, dull, 0.33, -0.39, 0.39, 0.022, (t) => [mouth(t) + d, 0.008])
    for (const s of sides) {
      const lowerLens = (t: number) => 0.55 + 0.085 * t * t - 0.034 * sin(PI * t)
      const drl = (t: number) => 0.632 + 0.074 * t * t
      const outline = (t: number): [number, number] => [lowerLens(t), drl(t) + 0.008 - lowerLens(t)]
      band(body, 1, seal, 0.23, s * 0.389, s * 0.845, 0.019, outline)
      band(glass, 1, white, 0.08, s * 0.389, s * 0.845, 0.041, outline)
      band(body, 1, '#425465', 0.17, s * 0.413, s * 0.817, 0.025, (t) => [
        lowerLens(t) + 0.016,
        drl(t) - 0.022 - lowerLens(t),
      ])
      band(detail, 1, '#deeff4', 0.18, s * 0.392, s * 0.843, 0.034, (t) => [drl(t) - 0.018, 0.015])
      band(detail, 1, '#b3c6d4', 0.18, s * 0.407, s * 0.596, 0.035, (t) => [0.556 + 0.047 * t, 0.015])
      band(detail, 1, '#ffaf35', 0.23, s * 0.761, s * 0.808, 0.034, (t) => [0.601 + 0.044 * t, 0.018])
      for (const x of [0.566, 0.661]) {
        const [u, y, z] = bumper(1, s * x, 0.583 + (x - 0.566) * 0.25, 0.034)
        detail.lathe(
          'z',
          u,
          y,
          z,
          [
            [-0.017, 0.035, trim],
            [0.002, 0.035, bright],
            [0.004, 0.029, bright],
            [0.003, 0.025, '#1d2536'],
            [0.007, 0.023, '#101825'],
            [0.011, 0.016, '#2d4967'],
            [0.014, 0.005, '#91aec7'],
            [0.015, 0.001, '#eceef4'],
          ],
          0.16,
          16,
        )
      }
      band(body, 1, seal, 0.39, s * 0.558, s * 0.755, 0.016, (t) => [0.298 + 0.061 * t, 0.034 + 0.119 * t])
      for (let j = 0; j < 3; j++)
        band(detail, 1, j === 0 ? bright : dull, 0.29, s * (0.57 + 0.032 * j), s * 0.736, 0.023, (t) => [
          0.322 + 0.033 * j + 0.046 * t,
          0.012,
        ])
    }
  }
  for (const s of sides) {
    const tail = (t: number) => 0.741 + 0.051 * t
    band(body, -1, '#531422', 0.23, s * 0.302, s * 0.841, 0.016, (t) => [tail(t), 0.092 + 0.054 * t])
    band(stops, -1, lens, 0.18, s * 0.312, s * 0.836, 0.026, (t) => [tail(t) + 0.044, 0.032 + 0.051 * t])
    band(backup, -1, '#d8d8c4', 0.31, s * 0.365, s * 0.539, 0.022, (t) => [0.755 + 0.017 * t, 0.027])
    for (let i = 0; i < 3; i++)
      band(detail, -1, '#ff5534', 0.23, s * (0.573 + i * 0.073), s * (0.596 + i * 0.073), 0.032, () => [
        0.803 + i * 0.009,
        0.079,
      ])
    band(body, -1, '#a01d28', 0.32, s * 0.581, s * 0.778, 0.012, (t) => [0.346 + 0.016 * t, 0.031])
    detail.lathe(
      'z',
      s * 0.601,
      0.213 + lift,
      -2.136,
      [
        [-0.043, 0.031, '#171721'],
        [-0.044, 0.041, bright],
        [0.067, 0.043, dull],
      ],
      0.38,
      12,
    )
  }
  band(body, -1, utility ? '#3a1821' : bright, 0.29, -0.333, 0.333, 0.013, () => [
    0.794,
    utility ? 0.049 : 0.018,
  ])
  if (utility) band(stops, -1, '#a32529', 0.24, -0.329, 0.329, 0.022, () => [0.804, 0.017])
  wire(
    detail,
    '#333e4a',
    0.004,
    samples(24, -0.681, 0.681).map((u) => bumper(-1, u, 0.418 + lift + u ** 8 * 4.2, 0.004)),
  )
  for (const s of sides) {
    const y = (s > 0 ? 0.468 : 0.569) + lift
    const plateZ = s > 0 ? 2.28 : 2.21
    body.box(0, y, s * (plateZ - 0.021), 0.469, 0.156, 0.063, seal, 0.014)
    detail.box(0, y, s * (plateZ + 0.012), 0.439, 0.138, 0.007, '#17458c', 0.007)
    for (const x of [-0.188, 0.188])
      detail.rod(
        [x, y + 0.038, s * (plateZ + 0.011)],
        [x, y + 0.038, s * (plateZ + 0.02)],
        0.0067,
        bright,
        0.32,
        6,
      )
    body.box(
      0,
      (s > 0 ? 0.622 : 0.877) + lift,
      s > 0 ? 2.273 : -2.245,
      0.089,
      0.071,
      0.015,
      bright,
      0.024,
      0.19,
    )
    detail.box(
      0,
      (s > 0 ? 0.622 : 0.877) + lift,
      s > 0 ? 2.282 : -2.255,
      0.059,
      0.042,
      0.009,
      '#263746',
      0.012,
      0.22,
    )
  }
}
