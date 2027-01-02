import { cedar } from './cedar'
import { lotus } from './lotus'
import { archPiers, timberEdges } from './shore'
import { floorHeight } from './roads'
import { Model, pi, type XYZ, type XZ } from './model'
import { bridges, bridgeLanding, lake, island, lakeDeck, jetty, lakeCourt } from '../campus/binhaiPlan'
import { stairHeight } from './details'

const stone = '#e4d9c2',
  red = '#a93825',
  wood = '#733323'
const [[west], [east]] = bridges[1]
const bridgeEnd = bridges[0][bridges[0].length - 1]
function landingHeight(z: number) {
  return 0.27 * Math.min(1, Math.max(0, (bridgeLanding[1] - z) / 4.8))
}
function arch(x: number) {
  const u = (2 * (x - west)) / (east - west) - 1
  return 0.1 + 1.02 * (1 - u * u)
}
export function stepHeight(x: number, z: number, real = false) {
  if (
    real &&
    ((x >= 31 && x < 42 && Math.abs(z + 126) < 8.8) || (x >= 42 && x <= 108 && Math.abs(z + 126) < 23))
  )
    return 0.11
  if (x >= west && x <= east && Math.abs(z + 40) < 2) return arch(x)
  const r = Math.hypot(x + 158, z + 29)
  if (r < 3.6) return Math.min(0.57, (3.6 - r) * 0.76)
  if (Math.abs(x - bridgeLanding[0]) < 1.68 && z >= bridgeEnd[1] && z <= bridgeLanding[1])
    return landingHeight(z)
  const deck = lakeDeck
  if (Math.abs(x - deck.x) <= deck.width / 2 && Math.abs(z - deck.z) <= deck.depth / 2) return 0.27
  if ((z > -19 && z < 4 && overWood(x, z, bridges[0])) || (z > -128 && z < -97 && overWood(x, z, jetty)))
    return 0.27
  return stairHeight(x, z, real)
}
function overWood(x: number, z: number, path: XZ[]) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [c, d] = path[i],
      dx = c - a,
      dz = d - b
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
    if (Math.hypot(x - a - t * dx, z - b - t * dz) < 2) return true
  }
  return false
}
export function surfaceHeight(x: number, z: number, real = false) {
  return stepHeight(x, z, real) || floorHeight(x, z, real)
}
function beam(m: Model, a: XYZ, b: XYZ, w: number, h: number, col: string) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  m.box(
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    w,
    h,
    Math.hypot(dx, dy, dz) + 0.028,
    col,
    Math.atan2(dx, dz),
    0,
    -Math.atan2(dy, Math.hypot(dx, dz)),
  )
}
function pavilion(m: Model) {
  // P13. Hexagonal timber pavilion, upturned tiled eaves, open bays on the path.
  for (let j = 0; j < 3; j++)
    m.pole(-158, 0.095 + j * 0.19, -29, 3.42 - j * 0.26, 0.19, j === 2 ? '#d1c3af' : '#aaa89c')
  const lift = (h: number) => (h <= 1.6 ? h : 1.6 + 0.73 * (h - 1.6))
  const point = (a: number, r: number, h: number): XYZ => [
    -158 + Math.cos(a) * r * 0.66,
    lift(h),
    -29 + Math.sin(a) * r * 0.66,
  ]
  for (let k = 0; k < 6; k++) {
    const a = (k * pi) / 3,
      b = a + pi / 3
    const [x, , z] = point(a, 3.82, 0)
    m.pole(x, 0.81, z, 0.27, 0.5, stone)
    m.pole(x, 2.5, z, 0.16, 3.1, red)
    m.obstacles.push({ x, z, w: 0.34, d: 0.34, h: 4.04 })
    for (const h of [1.07, 4.49, 4.7]) m.pole(x, lift(h), z, 0.21, 0.13, '#993a24')
    for (const h of [4.22, 4.71]) beam(m, point(a, 3.82, h), point(b, 3.82, h), 0.26, 0.23, wood)
    for (const t of [0.09, 0.18, 0.82, 0.91]) {
      const u = point(a, 3.82, 4.46),
        v = point(b, 3.82, 4.46)
      m.box(u[0] + t * (v[0] - u[0]), lift(4.46), u[2] + t * (v[2] - u[2]), 0.14, 0.47, 0.16, '#bd8543')
    }
    if ([0, 2, 3].includes(k)) {
      beam(m, point(a, 3.82, 1.04), point(b, 3.82, 1.04), 0.57, 0.18, red)
      beam(m, point(a, 3.94, 1.51), point(b, 3.94, 1.51), 0.14, 0.12, wood)
      for (const t of [0.2, 0.8]) {
        const u = point(a, 3.82, 1),
          v = point(b, 3.82, 1)
        const xx = u[0] + t * (v[0] - u[0]),
          zz = u[2] + t * (v[2] - u[2])
        m.box(xx, 1, zz, 0.19, 1, 0.19, wood)
        m.obstacles.push({ x: xx, z: zz, w: 1.08, d: 1.08, h: 1.51 })
      }
    }
    const tile = (u: number, t: number): XYZ => {
      const r = 5.74 * t,
        y = 4.89 + 3.58 * (1 - t) ** 2 + 0.94 * (2 * u - 1) ** 4 * t ** 4
      const p = point(a, r, y),
        q = point(b, r, y)
      return [p[0] + (q[0] - p[0]) * u, p[1], p[2] + (q[2] - p[2]) * u]
    }
    for (let i = 0; i < 20; i++) {
      const u = i / 20,
        v = (i + 1) / 20
      for (let j = 0; j < 7; j++) {
        const t = j / 7,
          r = (j + 1) / 7
        const p = tile(u, t),
          q = tile(u, r)
        m.quad('solid', [p, q, tile(v, r), tile(v, t)], i % 2 ? '#bf4a27' : '#a43821')
        if (i === 0 || j > 1) beam(m, p, q, i ? 0.058 : 0.18, i ? 0.078 : 0.24, i ? '#db6638' : '#823327')
      }
      beam(m, tile(u, 1), tile(v, 1), 0.19, 0.21, wood)
    }
    beam(m, point(a, 3.8, 4.01), point(a, 5.59, 5.61), 0.21, 0.21, wood)
    m.pole(...point(a, 5.73, 5.91), 0.086, 0.48, wood)
  }
  m.pole(-158, lift(8.59), -29, 0.1, 0.91, wood)
  m.pole(-158, lift(8.38), -29, 0.25, 0.27, red)
  m.oval(-158, lift(8.91), -29, 0.2, 0.24, 0.2, '#ce9238')
}
// Low stone coping as seen in P13. Follow the same curves as the water
// mask, leaving a clear deck at all four bridge landings.
function coping(m: Model, outline: string) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', outline)
  const length = path.getTotalLength()
  const count = Math.ceil(length / 1.13)
  let a = path.getPointAtLength(0)
  for (let i = 1; i <= count; i++) {
    const b = path.getPointAtLength((length * i) / count)
    const x = (a.x + b.x) / 2,
      z = (a.y + b.y) / 2
    const dx = b.x - a.x,
      dz = b.y - a.y
    a = b
    if (
      (z < -112 && overWood(x, z, jetty)) ||
      (Math.abs(x + 160) < 3.1 && z > -19) ||
      (Math.abs(z + 40) < 2.65 && x >= west - 3 && x <= east + 3)
    )
      continue
    const angle = -Math.atan2(dz, dx),
      span = Math.hypot(dx, dz)
    m.box(x, 0.067, z, span + 0.032, 0.18, 0.42, m.soft ? '#817766' : '#bda68b', angle)
    m.box(x, 0.177, z, span - 0.012, 0.055, 0.48, (m.soft ? ['#d9cbae', '#d7c8ad', '#ddcfb6'] : ['#efdab5', '#e9d2b1', '#f3dfc4'])[i % 3], angle)
  }
}
// P13: the central arch and two lower openings share a continuous stone fascia.
function spans(m: Model) {
  const length = east - west
  // The pier ends were hidden by the old ground plane. Continue their
  // faces below the waterline to meet the submerged bank.
  for (const { x, z, w, d } of archPiers) {
    m.box(x, -0.61, z, w, 1.19, d, '#918670')
    m.box(x, -0.74, z, 0.73, 0.72, 4.13, '#716754')
  }
  for (const [start, end, rise] of [
    [0, 0.3, 0.22],
    [0.3, 0.7, 0.72],
    [0.7, 1, 0.22],
  ]) {
    const pt = (j: number) => {
      const t = j / 16
      const x = west + length * (start + t * (end - start))
      const y = -0.1 + (rise + 0.1) * Math.sqrt(Math.max(0, 1 - ((2 * t - 1) / 0.92) ** 2))
      return { x, y, top: arch(x) - 0.09 }
    }
    for (let j = 0; j < 16; j++) {
      const a = pt(j),
        b = pt(j + 1)
      m.quad(
        'solid',
        [
          [a.x, a.y, -41.93],
          [b.x, b.y, -41.93],
          [b.x, b.y, -38.07],
          [a.x, a.y, -38.07],
        ],
        '#736a5c',
      )
      for (const z of [-41.93, -38.07]) {
        m.quad(
          'solid',
          [
            [a.x, a.y, z],
            [b.x, b.y, z],
            [b.x, b.top, z],
            [a.x, a.top, z],
          ],
          j % 2 ? '#c4bead' : '#cec9ba',
        )
        beam(m, [a.x, a.y + 0.05, z], [b.x, b.y + 0.05, z], 0.09, 0.1, stone)
      }
    }
  }
}
export function lakeside(m: Model) {
  if (m.finishMaps) spans(m)
  coping(m, lake)
  coping(m, island)
  const oldBatch = m.boxBatch
  if (m.finishMaps) m.boxBatch = 'bridge-granite'
  // Short stone arch on the east. Deck, rail profiles and eye height share the same curve.
  for (let j = 0; j < 16; j++) {
    const x = west + (j * (east - west)) / 16,
      b = x + (east - west) / 16
    beam(m, [x, arch(x) - 0.16, -40], [b, arch(b) - 0.16, -40], 3.98, 0.32, j % 2 ? '#c5bdb0' : '#d6cbbc')
    for (const z of [-41.76, -38.24]) {
      // P13. Solid parapet panels between the raised pier caps.
      if (m.finishMaps) {
        const row = (h: number, w: number, d: number, color: string) =>
          beam(m, [x, arch(x) + h, z], [b, arch(b) + h, z], w, d, color)
        row(0.116, 0.239, 0.21, '#b2ab9f')
        row(0.532, 0.117, 0.617, '#d7d4c9')
        row(0.238, 0.173, 0.057, '#eee9db')
        row(0.833, 0.151, 0.069, '#e2dfcf')
        row(0.907, 0.21, 0.109, '#f7f3e7')
      } else
        for (const h of [0.28, 0.94]) beam(m, [x, arch(x) + h, z], [b, arch(b) + h, z], 0.13, 0.14, stone)
      if (j % 2 === 0 || j === 15) {
        const t = j === 15 ? b : x
        m.box(t, arch(t) + 0.54, z, 0.22, 1.1, 0.22, stone)
        if (m.finishMaps) {
          m.box(t, arch(t) + 0.15, z, 0.302, 0.26, 0.302, '#b9b5aa')
          m.box(t, arch(t) + 1.036, z, 0.256, 0.098, 0.256, '#d6cebb')
          m.box(t, arch(t) + 1.128, z, 0.295, 0.092, 0.295, '#fff9e9')
          m.oval(t, arch(t) + 1.187, z, 0.119, 0.104, 0.119, '#f4f0e6', false, 0)
        } else m.pole(t, arch(t) + 1.13, z, 0.18, 0.11, stone)
      }
    }
  }
  for (const z of [-41.84, -38.16])
    m.obstacles.push({ x: (west + east) / 2, z, w: east - west, d: 0.18, h: 2 })
  // The railings end at the southern bank. A stone landing continues to the footpath.
  const slabLength = (bridgeLanding[1] - bridgeEnd[1]) / 18
  for (let j = 0; j < 18; j++) {
    const a = bridgeEnd[1] + j * slabLength,
      b = a + slabLength - 0.008
    const y = landingHeight(a),
      v = landingHeight(b)
    if (m.soft) {
      // Stone shoulders tie the sloped landing into the bank. Leave the
      // full walking surface clear and taper the kerb into the footpath.
      const angle = Math.atan2(y - v, b - a)
      for (const side of [-1, 1]) {
        const x = bridgeLanding[0] + side * 1.722
        m.box(x, (y + v) / 2 - 0.084, (a + b) / 2, 0.196, 0.21, b - a, '#a69278', 0, 0, angle)
        if (j < 11) m.round(x, (y + v) / 2 + 0.041, (a + b) / 2, 0.204, 0.081, b - a, '#d4c9b5', 0, 0, angle)
      }
    }
    m.box(
      bridgeLanding[0],
      (y + v) / 2 - 0.14,
      (a + b) / 2,
      m.soft ? 3.24 : 3.36,
      0.28,
      Math.hypot(b - a, y - v),
      m.soft ? (j % 4 ? '#cdc2a9' : '#c8bda4') : j % 2 ? '#bcb6a9' : '#c5c0b5',
      0,
      0,
      Math.atan2(y - v, b - a),
    )
  }
  m.boxBatch = oldBatch
  // One depth layer cannot show both a thin post and the far bank.
  // Tag the original box and post cells for live drawing without splitting
  // the batches or changing depth ties in native views.
  const previous = m.liveBatchName
  if (m.finishMaps && !m.budget) m.liveBatchName = 'lake-timber'
  footbridge(m, bridges[0])
  footbridge(m, jetty)
  terrace(m)
  pavilion(m)
  m.liveBatchName = previous
  lotus(m)
}

function footbridge(m: Model, path: XZ[]) {
  const south = !!m.finishMaps && path === bridges[0]
  const edge = timberEdges(path)
  for (let j = 1; j < path.length; j++) {
    const [x, z] = path[j - 1],
      [x2, z2] = path[j]
    const span = Math.hypot(x2 - x, z2 - z)
    const pos = (side: number, t: number, h: number): XYZ => {
      const a = edge[j - 1](side),
        b = edge[j](side)
      return [a[0] + (b[0] - a[0]) * t, h, a[2] + (b[2] - a[2]) * t]
    }
    const n = Math.ceil(span / 0.34)
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n
      if (m.soft) {
        cedar(m, [pos(-1.9, b, 0.27), pos(1.9, b, 0.27), pos(1.9, a, 0.27), pos(-1.9, a, 0.27)], i + 79 * j)
        continue
      }
      m.quad(
        south ? 'bridge-boards' : 'solid',
        [pos(-1.9, a, 0.27), pos(-1.9, b, 0.27), pos(1.9, b, 0.27), pos(1.9, a, 0.27)],
        i % 3 ? '#aa4541' : '#b64c46',
      )
      beam(m, pos(-1.9, a, 0.27), pos(1.9, a, 0.27), 0.022, 0.014, wood)
    }
    for (const side of [-1.9, 1.9]) beam(m, pos(side, 0, 0.14), pos(side, 1, 0.14), 0.1, 0.28, wood)
    for (const t of [0, 1]) beam(m, pos(-1.9, t, 0.14), pos(1.9, t, 0.14), 0.07, 0.28, wood)
    for (const s of [-1.76, 1.76]) {
      const count = Math.ceil(span / 1.9)
      if (south) {
        // The slim red uprights have two dark sagging cables in P13.
        beam(m, pos(s, 0, 0.298), pos(s, 1, 0.298), 0.125, 0.071, '#c4ae94')
        for (let k = 0; k < count; k++)
          for (const height of [0.75, 1.107]) {
            const cable = (t: number) => pos(s, (k + t) / count, height - 0.119 * 4 * t * (1 - t))
            for (let u = 0; u < 8; u++) beam(m, cable(u / 8), cable((u + 1) / 8), 0.019, 0.019, '#4f4640')
          }
      } else for (const h of [0.56, 1.14]) beam(m, pos(s, 0, h), pos(s, 1, h), 0.083, 0.092, red)
      for (let i = 0; i <= count; i++) {
        const [a, , b] = pos(s, i / count, 0.69)
        if ((m.soft || south) && j > 1 && i === 0) continue
        if (m.soft) {
          // A damp pile, a ferrule at deck level and a small sunlit cap.
          // Only the posts carry hardware, keeping the handrail continuous.
          m.pole(a, -0.03, b, 0.115, 0.615, '#62453a')
          m.pole(a, 0.343, b, 0.123, 0.143, '#564642')
          m.pole(a, 0.405, b, 0.126, 0.038, '#ca8e49')
          m.pole(a, 0.846, b, 0.083, 0.868, '#ac4930')
          m.pole(a, 1.273, b, 0.108, 0.062, '#e2af66')
          m.pole(a, 1.317, b, 0.085, 0.032, '#864431')
        } else if (south) {
          m.pole(a, 0.721, b, 0.051, 0.925, '#af4034')
          m.pole(a, 0.355, b, 0.093, 0.079, '#573835')
          for (const y of [0.75, 1.11, 1.19]) m.pole(a, y, b, 0.064, 0.037, '#873626')
        } else {
          m.pole(a, 0.73, b, 0.082, 1.07, red)
          m.pole(a, 1.29, b, 0.104, 0.083, '#eac58a')
        }
        m.obstacles.push({ x: a, z: b, w: 0.21, d: 0.21, h: 1.3 })
      }
    }
  }
}

// The northern timber deck in P31 has a low, square canopy. A23
// confirms the open end of the crossing and the curved pergola on land.
function terrace(m: Model) {
  const { x, z, width: w, depth: d } = lakeDeck
  const dark = m.soft ? '#814337' : '#633338',
    timber = m.soft ? '#ae4932' : '#8a413a'
  m.box(x, 0.06, z, w, 0.32, d, dark)
  if (m.finishMaps) {
    for (let i = -2; i <= 2; i++)
      for (const j of [-1, 1]) m.pole(x + i * 3.24, -1.48, z + j * 5.52, 0.18, 2.96, '#53443b')
  }
  const n = 36
  for (let i = 0; i < n; i++) {
    if (m.soft) {
      const a = z - d / 2 + (i * d) / n, b = a + d / n
      // Butt joints land on the half-bay joists, with staggered ends.
      const joints = i % 2 ? [-7, -5.25, -1.75, 1.75, 5.25, 7] : [-7, -3.5, 0, 3.5, 7]
      m.box(x, 0.236, (a + b) / 2, w, 0.045, d / n - 0.01, '#a06843')
      for (let j = 1; j < joints.length; j++) {
        const l = x + (w * joints[j - 1]) / 14 + 0.007, r = x + (w * joints[j]) / 14 - 0.007
        cedar(m, [[l, 0.27, b], [r, 0.27, b], [r, 0.27, a], [l, 0.27, a]], 11 * i + j)
      }
      continue
    }
    m.box(
      x,
      0.24,
      z - d / 2 + ((i + 0.5) * d) / n,
      w,
      0.06,
      d / n - 0.014,
      ['#a25146', '#a65145', '#98463d', '#a95549'][i % 4],
    )
  }
  function rail(ax: number, az: number, bx: number, bz: number) {
    const length = Math.hypot(bx - ax, bz - az)
    const postCount = Math.ceil(length / 2.35)
    for (const h of [0.56, 1.22]) beam(m, [ax, h, az], [bx, h, bz], 0.1, 0.105, timber)
    for (let i = 0; i <= postCount * 5; i++) {
      const t = i / (postCount * 5),
        u = ax + (bx - ax) * t,
        v = az + (bz - az) * t
      if (i % 5) {
        m.box(u, 0.89, v, 0.05, 0.66, 0.05, dark)
      } else {
        if (m.soft) {
          // Corner posts belong to the continuous side rails.
          if (az === bz && Math.abs(u - x) > w / 2 - 0.25) continue
          m.round(u, 0.8, v, 0.162, 1.24, 0.162, dark)
          m.round(u, 0.363, v, 0.207, 0.193, 0.207, '#57453e')
          m.round(u, 1.351, v, 0.236, 0.082, 0.236, '#e2a65a')
          m.round(u, 1.426, v, 0.185, 0.086, 0.185, timber)
          continue
        }
        m.box(u, 0.8, v, 0.15, 1.24, 0.15, dark)
        m.box(u, 1.41, v, 0.22, 0.08, 0.22, '#b97957')
        m.box(u, 1.48, v, 0.14, 0.07, 0.14, timber)
      }
    }
    m.obstacles.push({
      x: (ax + bx) / 2,
      z: (az + bz) / 2,
      w: Math.abs(bx - ax) + 0.15,
      d: Math.abs(bz - az) + 0.15,
      h: 1.45,
    })
  }
  const u = w / 2 - 0.14,
    v = d / 2 - 0.14
  rail(x - u, z + v, x + u, z + v)
  for (const side of [-1, 1]) {
    rail(x + side * u, z - v, x + side * u, z + v)
    rail(x + side * u, z - v, x + side * 1.76, z - v)
    for (const end of [-1, 1]) {
      const a = x + side * 2.2,
        b = z + end * 1.95
      if (m.soft) {
        m.round(a, 1.89, b, 0.228, 2.98, 0.228, timber)
        m.round(a, 0.36, b, 0.482, 0.18, 0.482, '#ad9980')
        m.round(a, 0.541, b, 0.39, 0.21, 0.39, '#deceb0')
        for (const y of [0.66, 2.89, 3.03]) m.round(a, y, b, 0.28, 0.062, 0.28, '#de9d4d')
        m.round(a, 3.21, b, 0.39, 0.159, 0.39, dark)
        beam(m, [a, 2.86, b], [a - side * 0.55, 3.34, b], 0.128, 0.16, dark)
        beam(m, [a, 2.86, b], [a, 3.34, b - end * 0.55], 0.128, 0.16, dark)
      } else {
        m.box(a, 1.83, b, 0.2, 3.15, 0.2, dark)
        m.box(a, 0.49, b, 0.33, 0.43, 0.33, timber)
        m.box(a, 3.08, b, 0.12, 0.89, 0.13, dark, 0, side * 0.79)
      }
      m.obstacles.push({ x: a, z: b, w: 0.32, d: 0.32, h: 3.5 })
    }
    m.box(x, 3.37, z + side * 1.95, 5.34, 0.19, 0.16, dark)
    m.box(x + side * 2.2, 3.36, z, 0.19, 0.18, 4.62, dark)
  }
  if (m.soft) {
    m.round(x, 3.48, z, 5.39, 0.093, 4.68, '#d5a269')
    m.round(x, 3.585, z, 5.49, 0.149, 4.78, '#32676a')
    for (let i = -4; i <= 4; i++) {
      m.box(x + i * 0.584, 3.65, z, 0.069, 0.092, 4.79, '#548780')
      m.box(x + i * 0.584, 3.398, z, 0.082, 0.102, 4.59, dark)
    }
  } else {
    m.box(x, 3.49, z, 5.17, 0.065, 4.54, '#9fb9ba')
    for (let i = -3; i <= 3; i++) m.box(x + i * 0.83, 3.53, z, 0.076, 0.06, 4.57, '#dde4dd')
  }

  const at = (a: number, r: number, h: number): XYZ => [
    lakeCourt.x + Math.cos(a) * r,
    h,
    lakeCourt.z + Math.sin(a) * r,
  ]
  // Two pale ring beams carry narrow timber slats above the footpath.
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.382
    for (const r of [9.65, 12.35]) {
      if (i !== 0) {
        const [px, , pz] = at(a, r, 0)
        m.pole(px, 1.7, pz, 0.147, 3.4, '#e6dfcd')
        m.pole(px, 0.19, pz, 0.22, 0.38, '#acaba3')
        m.pole(px, 3.22, pz, 0.226, 0.16, '#f8eedb')
        m.obstacles.push({ x: px, z: pz, w: 0.37, d: 0.37, h: 3.46 })
      }
      if (i === 3) continue
      for (let k = 0; k < 5; k++)
        beam(m, at(a + k * 0.0764, r, 3.44), at(a + (k + 1) * 0.0764, r, 3.44), 0.19, 0.23, '#efe1c8')
    }
  }
  for (let i = -30; i <= 30; i++) {
    const a = i * 0.0382
    beam(m, at(a, 9.17, 3.65), at(a, 12.84, 3.65), 0.18, 0.21, i % 2 ? '#973d32' : '#83322b')
  }
}
