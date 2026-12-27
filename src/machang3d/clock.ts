import { type Model, pattern, pi, type XYZ } from '../binhai3d/model'
import {
  brick,
  limestone,
  shade,
  column,
  cornice,
  iron,
  moulding,
  pediment,
  red,
  steps,
  stoneArch,
} from './architecture'
import { X, Z } from './layout'
import { clockFront, northFacade } from './clockFront'
import { backingDepth, courtWall, historyWall, wingSide } from './courtMasonry'
import { clockDormer, faceDetails, gableBrickwork, gableCornice } from './clockCrown'

// M05–M09 for the fountain front. M20 shows the opposite elevation.
// The crown is a curved zinc roof with a narrow flat top, not a campanile.
function crown(m: Model, x: number, z: number, y: number, depth: number) {
  const surveyed = !!m.finishMaps
  const half = surveyed ? depth / 2 + 0.126 : 6.84
  const rise = surveyed ? 5.34 : 4.12
  const ridge = surveyed ? half - 3.45 : 2.25
  const railing = surveyed ? ridge : 1.1
  // One texture serves the two faces. Keep the minute hand on Tianjin time
  // even if the visitor's local time zone differs. No timer survives teardown.
  const face = pattern(512, 512, () => {})
  const tile = m.tile('dial', () => face)
  const c = (face.image as HTMLCanvasElement).getContext('2d')!
  let lastMinute = -1
  const refresh = (now = Date.now()) => {
    const minute = Math.floor(now / 60000) + 8 * 60
    if (minute === lastMinute) return false
    lastMinute = minute
    c.save()
    c.translate(256, 256)
    if (surveyed) faceDetails(c)
    else {
      c.fillStyle = '#d7cabc'
      c.fillRect(-256, -256, 512, 512)
      c.fillStyle = '#f9eee1'
      c.beginPath()
      c.arc(0, 0, 255, 0, 2 * pi)
      c.fill()
      c.fillStyle = '#2a3338'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 62px Georgia,serif'
      for (let i = 0; i < 60; i++) {
        c.rotate(pi / 30)
        c.fillRect(-2, -239, 4, i % 5 ? 10 : 21)
        if (i % 5 === 4) {
          c.save()
          c.translate(0, -181)
          c.rotate((-(i + 1) * pi) / 30)
          c.fillText(String((i + 1) / 5), 0, 3)
          c.restore()
        }
      }
    }
    for (const [angle, w, r] of [
      [(pi * (minute % 60)) / 30, 10, 186],
      [(pi * (minute % 720)) / 360, 14, 127],
    ]) {
      c.save()
      c.rotate(angle)
      c.beginPath()
      c.moveTo(0, -r)
      c.lineTo(w, -r * 0.62)
      c.lineTo(w * 0.45, 41)
      c.lineTo(-w * 0.45, 41)
      c.lineTo(-w, -r * 0.62)
      c.fill()
      c.restore()
    }
    c.beginPath()
    c.arc(0, 0, 16, 0, pi * 2)
    c.fill()
    c.restore()
    face.needsUpdate = true
    return true
  }
  refresh()
  const copper = surveyed ? '#91504c' : '#a74b42'
  // The overlapping diamonds follow the pitch. Use arc length along
  // each return so the metalwork stays the same size on the shoulders.
  const zinc = surveyed
    ? m.tile('clock-zinc', () =>
        pattern(1, 1, (c) => {
          c.fillStyle = '#ffffff'
          c.fillRect(0, 0, 1, 1)
        }),
      )
    : 'solid'
  for (const s of [-1, 1]) {
    const edge = (a: number, t: number, side: boolean): XYZ => {
      const rx = 2.83 + (surveyed ? 2.67 : 2.6) * Math.cos(a),
        rz = ridge + (half - ridge + 0.03) * Math.cos(a)
      return [x + rx * (side ? s : t), y + rise * Math.sin(a), z + rz * (side ? t : s)]
    }
    const count = surveyed ? 56 : 24
    for (const side of [true, false]) {
      let length = 0
      for (let k = 0; k < count; k++) {
        const a = (k * pi) / (2 * count),
          b = ((k + 1) * pi) / (2 * count)
        const u = side ? -s : s
        const a0 = edge(a, -u, side),
          a1 = edge(a, u, side),
          b0 = edge(b, -u, side),
          b1 = edge(b, u, side)
        const span = side ? 2 : 0
        const w = Math.abs(a1[span] - a0[span]) / 2,
          w2 = Math.abs(b1[span] - b0[span]) / 2
        const next = length + Math.hypot(a0[2 - span] - b0[2 - span], b0[1] - a0[1])
        m.quad(
          zinc,
          [a0, a1, b1, b0],
          surveyed ? '#a75a4e' : k % 5 ? '#ac5149' : '#a74d45',
          w,
          next,
          -w,
          length,
          [-w2, w2],
        )
        if (surveyed && side) {
          for (const t of [-1, 1]) {
            const flap = (angle: number, f: number): XYZ => {
              const [px, py, pz] = edge(angle, t, true)
              const lip = f === 0 ? 0.024 : 0
              return [px + (lip - Math.max(0, f)) * s, py + lip, pz + (lip + Math.min(0, f)) * t]
            }
            for (const off of [-0.064, 0.064])
              m.quad(
                'solid',
                [flap(a, 0), flap(a, off), flap(b, off), flap(b, 0)],
                off < 0 ? '#834842' : '#9e6454',
              )
          }
        }
        length = next
      }
    }
    const f = z + s * half
    if (surveyed) clockDormer(m, x, y, f, s, tile)
    else {
      const dial = y + 1.62
      m.box(x, y + 1.19, f, 3.35, 2.38, 0.56, '#bf795c')
      m.disk(x, dial, f + s * 0.34, 1.41, '#bf795c')
      m.disk(x, dial, f + s * 0.41, 1.13, shade)
      m.wall(x, f + s * 0.46, dial - 0.81, 1.62, 1.62, s === 1 ? 0 : pi, tile, '#ffffff')
      m.arch(x, dial, f + s * 0.5, 0.844, 0.061, '#6e6254', true)
      m.arch(x, dial, f + s * 0.45, 0.997, 0.112, limestone, true)
      m.arch(x, dial, f + s * 0.31, 1.53, 0.19, moulding)
      m.arch(x, dial, f + s * 0.32, 1.37, 0.079, '#7f6350')
      m.arch(x, dial, f + s * 0.18, 1.78, 0.105, shade)
      for (const t of [-1, 1]) {
        column(m, x + t * 1.48, f + s * 0.38, y + 0.02, 1.9, 0.183)
        m.box(x + t * 1.56, y + 1.96, f + s * 0.28, 0.74, 0.19, 0.8, moulding)
        m.box(x + t * 1.56, y + 1.842, f + s * 0.33, 0.67, 0.082, 0.742, shade)
        for (const j of [-1, 1]) {
          m.disk(x + t * 1.48 + j * 0.166, y + 1.67, f + s * 0.59, 0.134, moulding)
          m.disk(x + t * 1.48 + j * 0.166, y + 1.67, f + s * 0.65, 0.063, shade)
          m.box(x + t * 1.48 + j * 0.078, y + 0.918, f + s * 0.56, 0.022, 1.11, 0.03, shade)
        }
        for (let j = 0; j < 19; j++) {
          const a = (j * pi) / 38
          const u = 1.22 + 1.28 * (1 - Math.cos(a))
          const v = 1.52 * (1 - Math.sin(a))
          m.box(x + t * (u + 0.08), y + v, f + s * 0.11, 0.24, 0.17, 0.36, limestone, 0, a * t - pi * 0.5 * t)
        }
      }
      m.box(x, dial + 1.34, f - 0.24 * s, 2.37, 0.22, 0.42, shade)
    }
    const rail = surveyed ? '#877967' : iron
    for (let i = -6; i <= 6; i++) {
      if (surveyed) {
        const u = x + i * 0.43,
          head = z + s * railing
        m.box(u, y + rise + 0.293, head, 0.092, 0.582, 0.107, shade)
        m.box(u, y + rise + 0.521, head, 0.149, 0.102, 0.133, rail)
        m.box(u, y + rise + 0.097, head, 0.138, 0.119, 0.112, rail)
      }
      m.pole(x + i * 0.43, y + rise + 0.3, z + s * railing, 0.031, 0.67, iron)
      if (i < 6)
        m.arch(
          x + (i + 0.5) * 0.43,
          y + rise + 0.29,
          z + s * railing,
          0.176,
          surveyed ? 0.037 : 0.024,
          rail,
          true,
        )
      if (Math.abs(i) === 6) {
        m.box(x + i * 0.43, y + rise + 0.3, z + s * railing, 0.21, 0.83, 0.26, shade)
        m.pole(x + i * 0.43, y + rise + 0.78, z + s * railing, 0.066, 0.134, iron)
      }
    }
    m.box(x, y + rise + 0.6, z + s * railing, 5.54, 0.064, 0.067, rail)
  }
  m.box(x, y + rise - 0.035, z, 5.89, 0.102, ridge * 2 + 0.15, copper)
  m.pole(x, y + rise + 2.2, z, surveyed ? 0.058 : 0.044, 4.5, iron)
  if (surveyed)
    for (const sign of [-1, 1]) {
      m.box(x + sign * 2.58, y + rise + 0.6, z, 0.078, 0.06, ridge * 2, iron)
      for (let i = -12; i <= 12; i++)
        m.pole(x + sign * 2.58, y + rise + 0.3, z + (i * ridge) / 13, 0.044, 0.594, iron)
    }
  return refresh
}

function terrace(m: Model, x: number, z: number) {
  const deck = 1.68,
    top = 6.95
  m.box(x, deck / 2, z - 1.52, 13.5, deck, 3.04, shade)
  m.box(x, deck, z - 1.57, 13.68, 0.14, 3.22, limestone)
  steps(m, x, z - 3.13, -1, 13.68, 10)
  for (const s of [-1, 1]) {
    for (const u of [2.1, 2.88, 5.55, 6.31]) {
      column(m, x + s * u, z - 2.48, deck, top - deck, 0.244)
    }
    for (let i = 0; i < 3; i++) column(m, x + s * 6.31, z - 0.45 - i * 0.7, deck, top - deck, 0.22)
    for (const u of [6.51, 2.31]) {
      m.box(x + s * u, top + 1.05, z - 3.12, 0.73, 1.19, 0.55, limestone)
      m.box(x + s * u, top + 1.69, z - 3.12, 0.85, 0.15, 0.72, moulding)
    }
  }
  m.box(x, top + 0.06, z - 1.58, 14.5, 0.42, 3.66, shade)
  m.box(x, top + 0.35, z - 1.58, 14.75, 0.24, 3.83, moulding)
  m.box(x, top + 1.53, z - 3.18, 13.84, 0.21, 0.39, moulding)
  m.box(x, top + 0.56, z - 3.18, 13.76, 0.21, 0.39, limestone)
  for (let i = -18; i <= 18; i++) {
    m.pole(x + i * 0.36, top + 1.01, z - 3.18, 0.083, 0.94, limestone)
    m.pole(x + i * 0.36, top + 0.94, z - 3.18, 0.118, 0.27, limestone)
  }
  m.footprint(x, z - 1.6, 13.6, 3.2, top + 1.65)
}
// The blank brickwork at the two ends has a stepped reveal, M07–08.
// A shadow line on each course keeps the relief legible on the north side.
function blindGable(m: Model, x: number, z: number) {
  const span = m.finishMaps ? clockFront.wingWidth : 7.24
  const bottom = m.finishMaps ? 6.18 : 7.33
  m.wall(x, z - 0.01, bottom, span - 1.72, 16.88 - bottom, pi, 'brick', '#cb7650', 1.48, 2.34)
  if (m.finishMaps) gableBrickwork(m, x, z, span, bottom)
  else
    for (let n = 0; n < 2; n++) {
      const inset = 0.232 * n,
        high = 16.34 - inset,
        low = bottom + 0.3 + inset,
        r = span / 2 - 1.09 - inset,
        t = 0.51
      const edge = (u: number, y: number, w: number, h: number) => {
        m.box(u, y, z - 0.053, w + 0.06, h + 0.082, 0.061, '#773d33')
        m.box(u, y + 0.048, z - 0.092, w, h, 0.086, n ? '#b85840' : '#a65039')
      }
      for (const s of [-1, 1]) {
        edge(x + s * r, (high + low) / 2, 0.112, high - low - t * 2)
        for (const y of [high, low]) {
          const dy = y === high ? -1 : 1
          edge(x + s * (r - t * 0.5), y + dy * t, t + 0.1, 0.11)
          edge(x + s * (r - t), y + dy * t * 0.5, 0.114, t + 0.1)
        }
      }
      for (const y of [high, low]) edge(x, y, 2 * r - 2 * t, 0.113)
    }
  for (const s of [-1, 1]) {
    const a = x + (span / 2 - 0.46) * s
    if (m.finishMaps) {
      // M56. The quoins continue below the brick as shallow rusticated
      // piers with a projecting capital and a course above the plinth.
      m.box(a, 3.15, z - 0.083, 0.977, 4.93, 0.227, '#a19178')
      for (let k = 0; k < 14; k++) m.box(a, 0.991 + 0.318 * k, z - 0.162, 0.961, 0.306, 0.142, '#c8baa6')
      m.box(a, 5.427, z - 0.139, 1.06, 0.196, 0.337, shade)
      m.box(a, 5.676, z - 0.143, 1.25, 0.282, 0.45, '#d7c8b4')
      m.box(a, 0.716, z - 0.168, 1.083, 0.199, 0.407, '#b7a388')
      m.box(a, 0.367, z - 0.151, 1.126, 0.502, 0.342, '#a89b88')
    }
    m.box(a, 12.04, z - 0.19, 0.95, 9.98, 0.083, '#80695b')
    m.box(a, 16.91, z - 0.234, 1.14, 0.24, 0.51, moulding)
    m.box(a, 16.69, z - 0.19, 1.045, 0.19, 0.4, shade)
    if (!m.finishMaps) {
      const j = s,
        roll = j * 0.524
      for (let k = 0; k < 9; k++) {
        const r = 0.39 + k * 0.36
        m.box(x + j * r, 19.46 - r * 0.539, z - 0.193, 0.124, 0.173, 0.224, shade, 0, -roll)
      }
    }
  }
  if (m.finishMaps) return gableCornice(m, x, z, span)
  for (const [y, w, t, c] of [
    [17.04, 7.51, 0.107, '#5b4c43'],
    [17.23, 7.82, 0.125, limestone],
    [17.43, 7.98, 0.058, shade],
  ] as const)
    m.box(x, y, z - 0.44, w + span - 7.24, t, 0.27, c)
}
function body(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  section: 'main' | 'stairs' | 'wing',
) {
  m.footprint(x, z, w, d, h)
  const base = m.finishMaps ? clockFront.shaft : 6.94
  const inset = m.finishMaps ? backingDepth : 0
  const north = section === 'wing' ? 0 : inset,
    south = section === 'stairs' ? 0 : inset
  const side = section === 'wing' ? inset : 0
  const centre = z + (north - south) / 2,
    inside = w - 2 * side,
    run = d - north - south
  m.box(x, base / 2, centre, inside - 0.016, base, run - 0.016, '#afa491')
  m.walls(x, centre, inside, run, 0, base, 'stone', '#d6cfc7', 3.35, 1.84)
  brick(m, x, centre, inside, run, base, h - base, red)
  if (inset) {
    if (south) historyWall(m, x, z + d / 2, w, base, h, section === 'wing')
    if (!side)
      for (const sign of [-1, 1]) {
        const u = x + (sign * w) / 2
        for (const end of [z - (d - inset) / 2, ...(south ? [z + (d - inset) / 2] : [])]) {
          m.wall(u, end, 0, inset, base, (sign * pi) / 2, 'stone', '#d6cfc7', 1, 1)
          m.wall(u, end, base, inset, h - base, (sign * pi) / 2, 'brick', red, 1, 1)
        }
      }
  }
  for (const [y, t, c] of [
    [inset ? 0.195 : 0.39, inset ? 0.318 : 0.62, '#95897f'],
    [m.finishMaps ? 1.545 : 1.73, 0.19, '#ada295'],
    [base - 0.36, 0.17, shade],
    [base, 0.29, limestone],
  ] as const)
    m.box(x, y, z, w + 0.31, t, d + 0.31, c)
  cornice(m, x, z, w, d, h)
  m.box(x, h - 0.2, z, w, 0.24, d, '#954b41')
}
function windows(m: Model, x: number, f: number, s: number, arch: boolean, museum = false) {
  const angle = s === 1 ? 0 : pi
  if (!museum) m.opening(x, f, m.finishMaps ? 0.31 : 0.45, 1.65, 1.06, angle, 0, 3, 0.48)
  stoneArch(m, x, f, 2.39, 1.75, m.finishMaps ? 2.84 : 3.42, s)
  m.opening(x, f, 7.91, 1.63, 2.69, angle, 0, 3, 0.69)
  m.box(x, 10.68, f + s * 0.08, 1.98, 0.17, 0.22, limestone)
  if (arch) stoneArch(m, x, f, 11.68, 1.74, 3.24, s)
  else {
    m.opening(x, f, 11.68, 1.74, 3.24, angle)
    m.box(x, 14.99, f + s * 0.07, 1.94, 0.23, 0.19, limestone)
  }
}
function portal(m: Model, x: number, z: number, s: number) {
  const a = s === 1 ? 0 : pi
  // Dark timber double doors beneath a radial fanlight, M06 and M07.
  m.box(x, 3.32, z + s * 0.13, 2.21, 3.31, 0.23, '#49302a')
  for (const k of [-1, 1]) {
    m.box(x + k * 1.15, 3.42, z + s * 0.17, 0.22, 3.54, 0.34, limestone)
    m.box(x + k * 0.096, 3.09, z + s * 0.32, 0.049, 0.57, 0.066, '#d8be79')
  }
  m.disk(x, 5.02, z + s * 0.11, 1.07, '#57463a')
  m.arch(x, 5.02, z + s * 0.22, 1.14, 0.127, moulding)
  m.box(x, 4.95, z + s * 0.19, 2.17, 0.13, 0.12, iron)
  for (const k of [-1, 1]) {
    const u = x + k * 0.49
    for (const y of [2.25, 3.14]) {
      m.box(u, y, z + s * 0.255, 0.81, 0.74, 0.07, '#2a2324')
      m.box(u, y, z + s * 0.29, 0.73, 0.65, 0.054, '#644033')
    }
    m.opening(u, z + s * 0.26, 3.64, 0.8, 1.13, a, 0, 2, 0.158)
    m.box(x + k * 0.103, 3.09, z + s * 0.367, 0.063, 0.54, 0.063, '#daaa63')
  }
  for (let j = -3; j <= 3; j++) {
    const t = (pi * j) / 8
    m.box(
      x + 0.52 * Math.sin(t),
      5.02 + 0.52 * Math.cos(t),
      z + s * 0.189,
      0.043,
      1.05,
      0.12,
      '#987150',
      0,
      -t,
    )
  }
}
// M06, M60–61. The stair landings occupy shallow projections between
// the seven central bays and the two blind gable ends.
function stairBay(m: Model, centre: number, f: number, s: number) {
  const u = centre + s * (m.finishMaps ? 14.4 : 14.79),
    w = m.finishMaps ? 4.43 : 4.16,
    d = m.finishMaps ? clockFront.stairBay : 3.68,
    z = f - d / 2
  body(m, u, z, w, d, 16.96, 'stairs')
  const face = f - d
  if (m.finishMaps) {
    courtWall(m, face, u - w / 2, u + w / 2, 0, clockFront.shaft, 'stone', '#d6cfc7', [
      [u, 0.42, 1.82, 0.924, 0, 0.36],
      [u, 2.308, 1.74, 2.793, 0.87, 0.79],
    ])
    courtWall(m, face, u - w / 2, u + w / 2, clockFront.shaft, 16.96, 'brick', red, [
      [u, 6.33, 1.51, 1.446, 0, 0.77],
      [u, 8.986, 1.396, 5.746, 0.698, 0.79],
    ])
    // Lower landing sash and a two-storey window with staggered mullion feet.
    for (const t of [-1, 1]) {
      const a = u + t * 0.242
      const h = t === s ? 8.664 : 8.402
      m.box(a, (h + 14.634) / 2, face - 0.082, 0.088, 14.634 - h, 0.163, limestone)
      m.box(a, h, face - 0.082, 0.56, 0.142, 0.18, limestone)
      for (let i = 0; i < 20; i++)
        m.box(u + t * 1.761, 6.342 + 0.473 * i, face - 0.054, 0.536, 0.421, 0.14, '#aa6751')
    }
    m.box(u, 7.852, face - 0.073, 1.706, 0.148, 0.182, limestone)
    // The long blind return catches a band of sun above the terrace in
    // M05. Two spaced brick strips break the flat surface behind the tree.
    const inset = u - s * (w / 2 + 0.041)
    for (const t of [1.18, 4.87]) {
      m.box(inset, 11.823, face + t, 0.114, 8.904, 0.67, '#865442')
      for (let j = 0; j < 19; j++)
        m.box(inset - s * 0.057, 7.614 + 0.467 * j, face + t, 0.101, 0.429, 0.59, '#a96952')
    }
    m.pole(u - s * 2.156, 8.26, face - 0.147, 0.085, 16.41, '#465555')
    m.roof(u, z, w + 0.34, d + 0.34, 17, 0.86)
    return
  }
  m.opening(u, face, 0.42, 1.82, 1.08, pi, 0, 3, 0.36)
  stoneArch(m, u, face, 2.39, 1.78, 3.38, -1)
  m.opening(u, face, 7.82, 1.69, 1.42, pi, 0, 3, 0.54)
  m.opening(u, face, 9.86, 1.57, 5.44, pi, 0.785, 3, 0.41)
  for (const t of [-1, 1]) {
    const a = u + t * 0.89
    m.box(u + 1.83 * t, 11.46, face - 0.01, 0.454, 8.68, 0.093, '#81463b')
    m.box(a, 12.5, face - 0.091, 0.117, 5.51, 0.25, '#c89977')
    m.box(a, 10.07 - 0.28 * t * s, face - 0.15, 0.39, 0.21, 0.31, limestone)
    m.box(a, 14.5, face - 0.16, 0.36, 0.17, 0.29, limestone)
    for (let j = 0; j < 18; j++)
      m.box(u + 1.83 * t, 7.37 + 0.48 * j, face - 0.085, 0.46, 0.415, 0.15, '#ab5842')
  }
  m.box(u, 10.07, face - 0.155, 1.39, 0.14, 0.2, limestone)
  m.arch(u, 14.51, face - 0.091, 0.844, 0.115, '#97503b')
  m.pole(u - s * 2.11, 8.29, face - 0.18, 0.095, 16.39, '#4e6059')
  m.roof(u, z, w + 0.34, d + 0.34, 17, 0.86)
}

export function clock(m: Model) {
  const x = X(45),
    f = m.finishMaps ? clockFront.upper : Z(19.18),
    back = Z(23.38),
    d = back - f,
    z = (f + back) / 2
  body(m, x, z, 33.2, d, 16.12, 'main')
  m.roof(x, z, 33.45, d + 0.31, 16.12, 1.83)
  for (const s of [-1, 1]) {
    if (s < 0 && m.finishMaps) {
      northFacade(m, x)
      continue
    }
    const face = s === 1 ? back : f
    const count = s < 0 ? 3 : 4
    if (!m.finishMaps)
      for (let k = -count; k <= count; k++) {
        const offset = s > 0 ? k * 3.47 : Math.sign(k) * [0, 3.42, 7.43, 11.15][Math.abs(k)]
        if (k) windows(m, x + offset, face, s, s < 0 && Math.abs(k) < 2, s > 0 && k === -2)
        else {
          if (s < 0) portal(m, x, face, s)
          m.opening(x, face, 7.91, 1.63, 2.69, s === 1 ? 0 : pi)
          if (s < 0) stoneArch(m, x, face, 11.68, 1.74, 3.24, s)
          else m.opening(x, face, 11.68, 1.74, 3.24, 0)
        }
      }
    for (const a of [-5.38, -1.74, 1.74, 5.38]) {
      m.box(x + a, 11.47, face + s * 0.12, 0.63, 8.9, 0.31, limestone)
      if (s < 0) {
        m.box(x + a, 11.47, face - 0.271, 0.646, 8.61, 0.04, '#958671')
        for (let k = 0; k < 19; k++)
          m.box(x + a, 7.49 + 0.439 * k, face - 0.257, 0.638, 0.405, 0.057, '#ded0ba')
        if (Math.abs(a) > 4)
          m.box(x + a + Math.sign(a) * 0.63, 11.44, face - 0.168, 0.41, 8.81, 0.24, limestone)
      }
      for (const y of [7.4, 14.97, 15.25]) m.box(x + a, y, face + s * 0.19, 0.86, 0.22, 0.42, moulding)
    }
    for (const a of s < 0 ? [-9.28, 9.28] : [-15.6, -12.13, -8.67, 8.67, 12.13, 15.6]) {
      m.box(x + a, 11.31, face + s * 0.09, 0.51, 8.39, 0.18, '#b9604a')
      for (let j = 0; j < 16; j++)
        m.box(x + a, 7.67 + 0.48 * j, face + s * 0.18, 0.58, 0.415, 0.12, '#ac5544')
    }
    if (s < 0) {
      for (const side of [-1, 1]) {
        for (const y of [7.14, 7.92]) m.box(x + side * 10, y, face - 0.21, 6.27, 0.16, 0.42, limestone)
        for (let j = 0; j < 16; j++)
          m.pole(x + side * (7.14 + 0.37 * j), 7.53, face - 0.22, 0.074, 0.78, limestone)
        for (const a of [9.28, 12.41]) m.box(x + side * a, 7.51, face - 0.23, 0.63, 0.89, 0.44, limestone)
        m.pole(x + side * 6.4, 8, face - 0.28, 0.091, 15.84, '#526158')
      }
    }
    for (let i = -27; i <= 27; i++) {
      m.box(x + i * 0.59, 16.47, face, 0.28, 0.67, 0.44, limestone)
    }
    m.box(x, 16.76, face, 33.55, 0.19, 0.51, moulding)
    m.box(x, 15.52, face + s * 0.124, 33.18, 0.086, 0.243, '#82604b')
    for (let i = -35; i <= 35; i++) m.box(x + i * 0.46, 15.68, face + s * 0.31, 0.19, 0.131, 0.15, '#ac9984')
  }
  m.box(x, 16.52, z, 12.16, 0.94, d + 0.89, limestone)
  cornice(m, x, z, 12.16, d + 0.89, 17.18)
  const refresh = crown(m, x, z, 17.22, d)
  if (!m.finishMaps) terrace(m, x, f)
  historyEntrance(m, x, back)
  for (const s of [-1, 1]) {
    const w = m.finishMaps ? clockFront.wingWidth : 7.24,
      u = x + s * (16.59 + w / 2),
      north = m.finishMaps ? f - clockFront.wing : Z(16.56),
      v = (north + back) / 2,
      len = back - north
    body(m, u, v, w, len, 17.65, 'wing')
    const yaw = (s * pi) / 2
    // The two projecting end walls are blind, except for the small
    // pedimented west entrance. Tall windows face into the court.
    stairBay(m, x, f, s)
    blindGable(m, u, north)
    for (const side of [-1, 1]) {
      const a = u + side * (w / 2 - 0.46)
      const low = m.finishMaps ? 5.98 : 7
      m.box(a, (16.86 + low) / 2, north - 0.08, 0.93, 16.86 - low, 0.25, limestone)
      const courses = m.finishMaps ? 25 : 22
      for (let t = 0; t < courses; t++)
        m.box(a, low + 0.26 + t * (m.finishMaps ? 0.427 : 0.44), north - 0.22, 0.915, 0.403, 0.12, '#d8cbb5')
      const face = u + (side * w) / 2
      if (m.finishMaps) wingSide(m, face, north, back, clockFront.shaft, side, side === -s)
      else {
        for (let t = 0; t < 4; t++) {
          if (side === -s && t > 0) continue
          const rz = north + 2.32 + t * 4.61
          m.opening(face, rz, 2.32, 1.74, 3.55, (side * pi) / 2, 0.87)
          m.opening(face, rz, 7.79, 1.57, 2.55, (side * pi) / 2)
          m.opening(face, rz, 11.28, 1.7, 4.14, (side * pi) / 2, 0.85)
        }
        windows(m, u + side * 2.2, back, 1, false)
      }
    }
    if (!m.finishMaps) windows(m, u, back, 1, false)
    m.disk(u, 18.43, back + 0.17, 0.29, iron)
    m.arch(u, 18.43, back + 0.21, 0.34, 0.081, shade, true)

    for (const j of [-1, 1]) pediment(m, u, j === 1 ? back : north, 17.67, w + 0.56, 2.12, j)
    m.roof(u, v, w + 0.41, len + 0.03, 17.7, 2.09, 0)
    m.pole(u + s * (w / 2 + 0.03), 8.45, north + 0.25, 0.074, 16.84, '#504f4b')
    for (let t = 0; t < 4; t++)
      m.box(u + s * (w / 2 + 0.03), 2 + t * 4, north + 0.25, 0.35, 0.12, 0.25, iron, yaw)
    if (s === -1) {
      portal(m, u, north, -1)
      for (const j of [-1, 1]) column(m, u + j * 1.79, north - 0.64, 1.7, 4.65, 0.23)
      m.box(u, 6.42, north - 0.53, 4.6, 0.45, 1.21, limestone)
      pediment(m, u, north - 1.06, 6.62, 4.53, 1.07, -1)
      steps(m, u, north, -1, 4.72, 10)
    }
  }
  return refresh
}

// Opening ceremony, September 2024 (M69 and M70). The glass canopy
// and the low western doorway are distinct features of the south wall.
function historyEntrance(m: Model, x: number, f: number) {
  const metal = '#343439',
    wood = '#654433',
    gold = '#efd794'
  const slab = (u: number, y: number, v: number, w: number, h: number, d: number, c: string) =>
    m.box(x + u, y, f + v, w, h, d, c)
  // Thin projecting lintel, recessed dark doors and arched transom.
  slab(0, 2.19, 0.185, 2.86, 4.22, 0.14, '#80644d')
  slab(0, 2.15, 0.281, 2.54, 4.09, 0.11, '#39312d')
  for (const s of [-1, 1]) {
    slab(s * 0.612, 2.09, 0.342, 1.17, 3.81, 0.056, '#4c3830')
    slab(s * 0.61, 1.23, 0.381, 0.91, 1.76, 0.055, '#271e22')
    m.opening(x + s * 0.61, f + 0.385, 2.26, 0.91, 1.49, 0, 0, 2, 0.22)
    slab(s * 0.113, 1.68, 0.438, 0.044, 0.72, 0.078, gold)
  }
  m.opening(x, f + 0.14, 4.29, 2.31, 1.73, 0, 1.15, 2, 0.29)
  m.arch(x, 4.87, f + 0.238, 1.19, 0.093, shade)
  slab(0, 0.134, 0.44, 3.02, 0.17, 0.87, '#baad99')
  // Frosted glazing, seven narrow bays, fine iron circles and brackets.
  slab(0, 4.23, 1.365, 4.62, 0.056, 2.59, '#bdd4d8')
  for (let k = 0; k <= 7; k++) slab((k - 3.5) * 0.657, 4.218, 1.37, 0.063, 0.094, 2.67, metal)
  for (const y of [4.226, 4.57]) slab(0, y, 2.676, 4.71, 0.063, 0.071, metal)
  for (let j = -6; j <= 6; j++) {
    const u = j * 0.349
    for (let k = 0; k < 10; k++) {
      const a = k * pi * 0.2
      m.box(
        x + u + 0.167 * Math.cos(a),
        4.396 + 0.167 * Math.sin(a),
        f + 2.678,
        0.03,
        0.113,
        0.033,
        metal,
        0,
        a,
      )
    }
  }
  for (const s of [-1, 1]) {
    slab(s * 2.32, 3.19, 0.197, 0.084, 2.93, 0.14, metal)
    slab(s * 2.32, 4.55, 1.33, 0.059, 0.053, 2.68, metal)
    m.box(x + s * 2.32, 3.4, f + 1.06, 0.062, 0.071, 2.41, metal, 0, 0, -0.711)
    m.box(x + s * 2.32, 5.086, f + 1.38, 0.039, 0.034, 2.89, metal, 0, 0, 0.397)
    for (let t = 0; t < 7; t++) slab(s * 2.32, 4.392, t * 0.365 + 0.23, 0.046, 0.29, 0.047, metal)
  }
  // Entrance to the lower galleries. The precise bay and depth are estimates.
  const u = -6.94
  slab(u, 1.36, 0.208, 3.75, 2.63, 0.38, metal)
  m.wall(x + u, f + 0.44, 0.15, 3.49, 2.31, 0, 'entrance', '#292c2c', 4, 1, 0.45)
  for (const s of [-1, 1]) {
    slab(u + s * 0.09, 1.25, 0.561, 0.053, 0.62, 0.047, gold)
    slab(u + s * 0.87, 1.31, 0.511, 0.068, 2.43, 0.067, metal)
  }
  slab(u, 2.92, 0.323, 3.82, 0.97, 0.57, wood)
  m.sign(x + u, 3.06, f + 0.62, '天津外国语大学校史馆', 3.71, 0.53, 0, '', gold)
  m.sign(x + u, 2.735, f + 0.627, 'TFSU HISTORY MUSEUM', 3.43, 0.27, 0, '', gold)
  const panel = u - 3.12
  slab(panel, 1.16, 0.56, 1.87, 2.21, 0.45, '#312e31')
  slab(panel, 1.62, 0.81, 1.77, 1.06, 0.07, '#e4d6ba')
  for (let j = -2; j <= 2; j++) {
    slab(panel + j * 0.266, 1.65, 0.855, 0.024, 0.51, 0.025, '#8f705c')
    slab(panel, 1.65 + j * 0.114, 0.856, 1.34, 0.021, 0.026, '#a18471')
  }
  const post = u + 2.66
  slab(post, 1.98, 0.63, 1.32, 3.94, 0.79, '#efede5')
  for (const [j, label] of ['HELLO', 'SALUT', '你好', 'CIAO', 'HOLA', 'BONJOUR'].entries()) {
    m.sign(x + post, 3.54 - 0.584 * j, f + 1.036, label, 1.23, 0.55, 0, '', metal)
  }
  m.obstacles.push(
    { x: x + post, z: f + 0.63, w: 1.32, d: 0.79, h: 3.94 },
    { x: x + panel, z: f + 0.56, w: 1.87, d: 0.45, h: 2.27 },
  )
}
