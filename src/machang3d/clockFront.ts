import * as T from 'three'
import { type Model, pi } from '../binhai3d/model'
import { poolRow } from '../campus/clockGarden'
import { iron, limestone, moulding, shade } from './architecture'
import { Z } from './projection'
import { backingDepth, courtWall, type Light } from './courtMasonry'

// M05/M06/M56/M60. Depth is measured northwards, from the plane of the
// upper windows. Register the ensemble to the existing centre of the pool.
export const clockFront = {
  upper: Z(poolRow) + 18.25,
  stepOut: 7.56,
  stairBay: 7.78,
  frontEdge: 11.32,
  halfSpan: 5.53,
  wing: 11.46,
  wingWidth: 8.92,
  upperPitch: 3.14,
  shaft: 5.83,
  landing: 1.48,
  tree: [14.73, 11.98] as const,
}
const ashlar = '#ded6cd'
const trim = '#d1c8b7'

// Retain the long side returns. Break the balustrade up into panels with
// solid end piers aligned to each pair of columns (especially clear in M07).
function rail(m: Model, x: number, z: number, y: number, span: number, bays: number, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const box = (u: number, h: number, w: number, t: number, d: number, tone: string) =>
    m.box(x + u * c, y + h, z - u * s, w, t, d, tone, yaw)
  const interval = (span - 0.84) / bays
  box(0, 0.12, span, 0.24, 0.43, limestone)
  box(0, 0.91, span + 0.09, 0.112, 0.49, moulding)
  for (let i = 0; i <= bays; i++) {
    const a = (i - bays / 2) * interval
    const pier = i === 0 || i === bays ? 0.84 : 0.94
    box(a, 0.49, pier, 0.93, 0.44, trim)
    box(a, 0.975, pier + 0.045, 0.092, 0.5, limestone)
    if (i === bays) continue
    const count = Math.max(3, Math.round((interval - 0.89) / 0.326))
    for (let j = 0; j < count; j++) {
      const u = a + 0.454 + ((j + 0.5) / count) * (interval - 0.908)
      const a1 = x + u * c,
        b1 = z - u * s
      m.pole(a1, y + 0.548, b1, 0.052, 0.634, limestone)
      m.pole(a1, y + 0.523, b1, 0.092, 0.193, trim)
      m.pole(a1, y + 0.609, b1, 0.098, 0.061, limestone)
      box(u, 0.297, 0.153, 0.122, 0.14, trim)
      box(u, 0.803, 0.146, 0.111, 0.14, trim)
    }
  }
}

function ramps(m: Model, x: number, z: number, side: number) {
  const start = 5.31,
    length = 6.32,
    d = 2.66
  const n = 18
  const at = (u: number) => x + side * (start + u * length)
  const rise = clockFront.landing - 0.138
  const slope = Math.atan2(rise, length)
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) / n
    const y = clockFront.landing - rise * u
    m.box(at(u), (y - 0.09) / 2, z, length / n + 0.005, y - 0.09, d, '#ad9e90')
    m.box(at(u), y - 0.054, z, length / n / Math.cos(slope) - 0.004, 0.111, d, trim, 0, -side * slope)
    for (const s of [-1, 1]) m.box(at(u), y - 0.019, z + s * 1.23, length / n + 0.001, 0.24, 0.21, '#c6baa9')
  }
  for (const s of [-1, 1])
    m.box(
      at(0.5),
      clockFront.landing - rise / 2 + 0.105,
      z + s * 1.23,
      Math.hypot(rise, length),
      0.109,
      0.255,
      limestone,
      0,
      -side * slope,
    )
  m.obstacles.push({ x: at(0.5), z, w: length, d, h: clockFront.landing })
}

function entrance(m: Model, x: number, z: number, base: number) {
  // M07. The lower doorway sits under the soffit, on the recessed wall.
  const top = base + 2.687
  m.box(x, base + 1.33, z - 0.064, 1.985, 2.68, 0.117, '#302521')
  m.disk(x, top, z - 0.096, 0.947, '#2a2524')
  m.arch(x, top, z - 0.151, 0.97, 0.064, '#745041')
  for (let j = -3; j <= 3; j++) {
    const t = (j * pi) / 8
    m.box(x + 0.463 * Math.sin(t), top + 0.463 * Math.cos(t), z - 0.158, 0.033, 0.93, 0.052, '#77543c', 0, -t)
  }
  for (const sign of [-1, 1]) {
    const u = x + sign * 0.462
    m.box(u, base + 0.85, z - 0.13, 0.909, 1.719, 0.186, '#794933')
    for (const y of [base + 0.47, base + 1.255]) {
      m.box(u, y, z - 0.223, 0.688, 0.62, 0.049, '#37261f')
      m.box(u, y, z - 0.246, 0.621, 0.556, 0.042, '#5e392a')
    }
    m.box(x + sign * 0.099, base + 1.1, z - 0.31, 0.043, 0.401, 0.054, '#bea475')
    m.opening(u, z - 0.116, base + 1.842, 0.831, 0.734, pi, 0, 2, 0.25)
    m.box(x + sign * 0.976, base + 1.33, z - 0.136, 0.112, 2.672, 0.208, '#714734')
  }
  for (const y of [base + 1.747, top]) m.box(x, y, z - 0.177, 1.902, 0.136, 0.153, '#543221')
}

// M07 and M56. The columns have a slight taper, rounded bases and
// pronounced necks. Turn the profile once and share it across both rows.
function colonnade(m: Model, positions: [number, number][]) {
  const { shaft, landing } = clockFront
  const h = shaft - landing - 0.517
  // Radius, height above landing, exposure inside the moulding.
  const profile = [
    [0.245, 0.075, 0.66],
    [0.259, 0.103, 0.85],
    [0.259, 0.124, 0.95],
    [0.242, 0.134, 0.84],
    [0.231, 0.138, 0.62],
    [0.231, 0.15, 0.73],
    [0.249, 0.165, 0.97],
    [0.25, 0.185, 1],
    [0.235, 0.204, 0.97],
    [0.203, 0.213, 0.8],
    [0.195, 0.227, 0.93],
    [0.188, 0.261, 1],
    [0.185, h * 0.43, 1],
    [0.17, h - 0.324, 0.94],
    [0.177, h - 0.301, 0.86],
    [0.195, h - 0.291, 0.89],
    [0.195, h - 0.269, 0.8],
    [0.179, h - 0.261, 0.57],
    [0.181, h - 0.21, 0.79],
    [0.211, h - 0.205, 0.69],
    [0.212, h - 0.189, 0.84],
    [0.24, h - 0.167, 0.84],
    [0.255, h - 0.133, 0.88],
    [0.259, h - 0.102, 0.73],
    [0.238, h - 0.089, 0.62],
  ]
  const stone = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    36,
  )
  const uv = stone.attributes.uv
  const tones = new T.BufferAttribute(new Float32Array(uv.count * 3), 3)
  for (let i = 0; i < uv.count; i++) {
    const [, elevation, shade] = profile[i % profile.length]
    uv.setY(i, elevation)
    tones.setXYZ(i, shade, shade, shade)
  }
  stone.setAttribute('color', tones)
  const columns = new T.InstancedMesh(
    stone,
    new T.MeshLambertMaterial({ vertexColors: true }),
    positions.length,
  )
  columns.name = 'clock-colonnade'
  columns.userData.surface = 'clock-columns'
  columns.castShadow = columns.receiveShadow = true
  const matrix = new T.Matrix4()
  positions.forEach(([x, z], i) => {
    // Rotate the grain around each shaft without changing its profile.
    columns.setMatrixAt(i, matrix.makeRotationY(i * 2.4).setPosition(x, landing, z))
    columns.setColorAt(i, new T.Color(i % 3 === 1 ? '#d6cdbd' : '#ded6ca'))
    m.box(x, landing + 0.04, z, 0.565, 0.096, 0.557, trim)
    m.box(x, landing + h - 0.043, z, 0.545, 0.112, 0.548, limestone)
    m.box(x, landing + h - 0.108, z, 0.529, 0.034, 0.526, shade)
  })
  m.scene.add(columns)
}

function portico(m: Model, x: number) {
  const { upper, stepOut, landing, shaft, halfSpan, frontEdge } = clockFront
  const wall = upper - stepOut
  const lip = upper - frontEdge
  const length = wall - lip
  const middle = (lip + wall) / 2
  const deck = lip + 0.39
  const landingEdge = deck + 0.61
  entrance(m, x, wall, landing)
  m.box(x, landing / 2, (wall + landingEdge) / 2, 10.64, landing, wall - landingEdge, '#c5b8a5')
  m.box(x, landing - 0.054, (wall + landingEdge) / 2, 10.75, 0.112, wall - landingEdge + 0.093, limestone)
  m.footprint(x, (wall + landingEdge) / 2, 10.65, wall - landingEdge, shaft + 1)
  // The centre flight is set between the square column bases. The two
  // sloping cheeks run sideways, leaving clearance around the basin.
  const n = 8,
    run = 0.243
  for (let j = 0; j < n; j++) {
    const h = 0.138 + ((landing - 0.138) * (n - j)) / n
    m.box(x, h / 2, landingEdge - (j + 0.5) * run, 7.36, h, run + 0.002, '#b3a796')
    m.box(x, h - 0.021, landingEdge - (j + 0.566) * run, 7.41, 0.047, run + 0.024, limestone)
  }
  m.obstacles.push({ x, z: landingEdge - (n * run) / 2, w: 7.41, d: run * n, h: landing })
  const columns: [number, number][] = []
  for (const side of [-1, 1]) {
    ramps(m, x, deck + 1.38, side)
    m.box(x + 4.527 * side, landing / 2, deck + 0.314, 1.659, landing, 0.63, trim)
    m.obstacles.push({ x: x + 4.527 * side, z: deck + 0.314, w: 1.659, d: 0.63, h: landing })
    for (const u of [1.55, 2.18, 4.49, 5.085]) columns.push([x + u * side, deck + 0.262])
    for (const u of [1.68, 2.28]) columns.push([x + side * 5.085, deck + u])
    for (const u of [4.79, 1.87]) {
      m.box(x + side * u, landing / 2, deck + 0.339, 1.15, landing, 0.75, '#ccbfac')
      m.wall(x + side * u, deck - 0.041, 0.12, 1.15, landing - 0.206, pi, 'stone', ashlar, 1, 1)
      m.box(x + side * u, landing - 0.035, deck + 0.339, 1.22, 0.103, 0.82, limestone)
    }
    rail(m, x + side * (halfSpan - 0.35), middle, shaft, length - 0.29, 1, pi / 2)
  }
  colonnade(m, columns)
  m.box(x, shaft - 0.276, middle + 0.09, halfSpan * 2 - 0.36, 0.495, length - 0.17, '#d8ccba')
  m.box(x, shaft - 0.426, middle + 0.05, 2 * halfSpan - 0.25, 0.071, length - 0.065, shade)
  m.box(x, shaft - 0.116, middle, 2 * halfSpan, 0.175, length, limestone)
  m.box(x, shaft - 0.012, middle, 2 * halfSpan + 0.061, 0.069, length + 0.045, moulding)
  rail(m, x, lip + 0.255, shaft, 2 * halfSpan - 0.45, 3)
  for (let i = -2; i <= 2; i++)
    m.box(x + i * 2.34, shaft + 0.21, lip - 0.02, 0.254, 0.165, 0.163, iron, 0, 0, 0.23)
}

export function northFacade(m: Model, x: number) {
  const { upper, stepOut, upperPitch, shaft } = clockFront
  const z = upper - stepOut
  const center = (z + upper) / 2
  const w = 24.38
  m.footprint(x, center, w, stepOut, shaft + 1)
  m.box(x, shaft / 2, center + backingDepth / 2, w - 0.03, shaft, stepOut - backingDepth - 0.03, '#998d7c')
  m.walls(x, center + backingDepth / 2, w, stepOut - backingDepth, 0, shaft, 'stone', ashlar, 3.35, 1.84)
  for (const [y, h, t, col] of [
    [0.179, 0.219, 0.1, '#8d857d'],
    [1.545, 0.234, 0.238, trim],
    [shaft - 0.22, 0.164, 0.345, shade],
    [shaft - 0.043, 0.185, 0.49, limestone],
  ] as const)
    m.box(x, y, center, w + t, h, stepOut + t, col)
  // Slight projection of the centre bays, including the returns into the
  // adjoining red brick. The tall upper sash and the ground arch need not
  // have the same spacing when viewed straight on.
  const face = upper - 0.39
  const lower: Light[] = [],
    middle: Light[] = []
  for (let j = -3; j <= 3; j++) {
    const i = Math.abs(j),
      sign = Math.sign(j)
    const u = x + sign * [0, upperPitch, 7.31, 11.14][i]
    const at = i < 2 ? face : upper
    const a = x + sign * [0, 2.99, 6.86, 10.43][i]
    if (j) {
      if (i !== 1) lower.push([a, 0.326, 1.7, 1.044, 0, 0.32])
      lower.push([a, 2.308, 1.747, 2.793, 1.747 / 2, i === 1 ? 0.44 : 0.82])
    }
    middle.push([u, 7.05, 1.72, 2.449, 0, 0.77])
    m.box(u, 9.598, at - 0.081, 2.082, 0.225, 0.208, trim)
    if (i < 2) middle.push([u, 11.11, 1.716, 3.04, 0.858, 0.96])
    else {
      middle.push([u, 11.062, 1.836, 3.11, 0, 0.94])
      m.box(u, 14.29, at - 0.074, 2.127, 0.239, 0.201, limestone)
    }
  }
  courtWall(m, z, x - w / 2, x + w / 2, 0, shaft, 'stone', ashlar, lower)
  courtWall(
    m,
    face,
    x - 5.79,
    x + 5.79,
    shaft,
    16.35,
    'brick',
    '#c88062',
    middle.filter(([u]) => Math.abs(u - x) < 5.79),
  )
  for (const side of [-1, 1]) {
    const edge = x + side * 5.79,
      end = x + side * 12.185
    m.wall(edge, upper - 0.195, shaft, 0.39, 10.52, (side * pi) / 2, 'brick', '#c88062', 1, 2)
    courtWall(
      m,
      upper,
      Math.min(edge, end),
      Math.max(edge, end),
      shaft,
      16.12,
      'brick',
      '#bd6852',
      middle.filter(([u]) => (u - x) * side > 5.79),
    )
    rail(m, x + side * 8.665, z - 0.026, shaft, 6.856, 2)
    for (const p of [1.57, 4.816, 5.483]) {
      const u = x + p * side
      const span = p > 5 ? 0.437 : 0.737
      m.box(u, 11.14, face - 0.134, span, 8.766, 0.29, '#958577')
      for (let i = 0; i < 20; i++) m.box(u, 6.985 + 0.431 * i, face - 0.265, span, 0.407, 0.078, trim)
      for (const y of [14.506, 14.856, 15.113])
        m.box(u, y, face - 0.186, span + 0.111, 0.138, 0.368, limestone)
    }
    for (let i = 0; i < 18; i++)
      m.box(x + side * 9.136, 7.17 + i * 0.447, upper - 0.066, 0.622, 0.408, 0.163, '#a96954')
    m.pole(x + side * 6.023, 11.155, upper - 0.19, 0.092, 10.71, '#526158')
    m.pole(x + side * 5.786, 2.865, z - 0.19, 0.094, 5.73, '#58675f')
    for (const y of [0.491, 2.036, 4.515]) m.box(x + side * 5.786, y, z - 0.196, 0.202, 0.097, 0.25, iron)
  }
  // Upper cornice has a narrow recessed clay strip and separate dentils.
  m.box(x, 15.128, upper - 0.1, w, 0.59, 0.277, trim)
  m.box(x, 15.218, face - 0.037, 11.8, 0.679, 0.501, limestone)
  for (let i = -27; i <= 27; i++) m.box(x + i * 0.44, 15.669, upper - 0.262, 0.172, 0.129, 0.25, trim)
  for (let i = -24; i <= 24; i++) m.box(x + i * 0.506, 16.47, upper, 0.219, 0.549, 0.253, limestone)
  m.box(x, 16.792, upper, w + 0.128, 0.149, 0.351, moulding)
  portico(m, x)
}
