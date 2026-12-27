import { gardenLetters } from './gardenLetters'
import { motto } from '../binhai3d/motto'
import * as T from 'three'
import { type Model, pi } from '../binhai3d/model'
import { flowerBeds, parterres } from '../campus/cityGarden'
import { limestone, shade } from './architecture'
import { X, Z, unit } from './layout'
import { laneDistance } from './surface'

function blooms(m: Model, x: number, z: number, w: number, d: number, ink: string, round = false, raised = false) {
  const count = Math.ceil(w * d * 4.35)
  for (let j = 0; j < count; j++) {
    const u = m.rand() - 0.5,
      v = m.rand() - 0.5
    if (round && u * u + v * v > 0.233) continue
    const a = x + u * w,
      b = z + v * d
    if (m.grove) {
      // Keep the same sequence of sites as the surveyed garden. A
      // single plant has a darker leaf cup and a tilted flower face.
      const angle = m.rand() * pi * 2
      const y = 0.7 + 0.21 * m.rand()
      const r = 0.153 + 0.091 * m.rand()
      const tilt = 0.32 + 0.86 * m.rand()
      const gold = j % 3 === 0 && m.rand() > 0.51
      // Some 2D beds overlap the kerb by half a tile. Leave space for
      // the leaf spread and root the street beds below the lawn surface.
      if (!raised && laneDistance(a, b) < 3.88) continue
      const root = raised ? 0.46 : 0.124
      const tint = new T.Color(ink).lerp(new T.Color(gold ? '#ffc066' : '#ffebc7'), gold ? 0.25 : 0.078 * Math.cos(angle))
      m.grove.foliage(a, root, b, 0.47, y - root - 0.026, angle)
      m.grove.flower('bloom', a, y, b, r, angle, tilt, '#' + tint.getHexString())
      continue
    }
    m.oval(a, 0.44, b, 0.46, 0.29, 0.44, j % 2 ? '#49823d' : '#557433', true)
    const y = 0.66 + 0.14 * m.rand()
    const flower = j % 4 ? ink : new T.Color(ink).lerp(new T.Color('#ffe49e'), 0.22).getStyle()
    m.oval(a, y, b, 0.22, 0.171, 0.207, flower, true)
    m.oval(a + 0.142, y + 0.021, b + 0.06, 0.146, 0.138, 0.152, ink, true)
    if (j % 3 === 0) m.oval(a + 0.064, y + 0.137, b + 0.029, 0.077, 0.04, 0.072, '#fada78', true)
  }
}
function bed(m: Model, i: number, j: number, w: number, h: number, tint: string, round: boolean) {
  const x = X(i),
    z = Z(j),
    a = unit * w,
    b = unit * h
  if (!round) {
    m.box(x, 0.235, z, a + 0.49, 0.31, b + 0.48, '#a09587')
    m.box(x, 0.39, z, a + 0.62, 0.087, b + 0.63, limestone)
    m.box(x, 0.441, z, a + 0.11, 0.095, b + 0.12, '#486938')
  }
  blooms(m, x, z, a, b, tint, round, !round)
}
function seat(m: Model, x: number, z: number) {
  for (const s of [-1, 1]) m.box(x, 0.4, z + s * 0.72, 0.48, 0.56, 0.22, shade)
  m.box(x, 0.718, z, 0.73, 0.19, 2.33, limestone)
  m.obstacles.push({ x, z, w: 0.79, d: 2.47, h: 0.81 })
}
export function courtGardens(m: Model, c: CanvasRenderingContext2D) {
  const x = X(50),
    z = Z(42)
  // Two semicircular rows of granite around a paired bed of annuals.
  c.save()
  for (const [r, t] of [
    [9.49, '#a08879'],
    [9.28, '#dbcec0'],
    [8.24, '#bb9890'],
    [8, '#e5d8c5'],
  ] as const) {
    c.fillStyle = t
    c.beginPath()
    c.arc(x, z, r, 0, 2 * pi)
    c.fill()
  }
  c.strokeStyle = '#a79c8f'
  c.lineWidth = 0.136
  for (let j = 0; j < 32; j++) {
    const a = (j * pi) / 16
    c.beginPath()
    for (const r of [4.58, 9.42]) c.lineTo(x + r * Math.cos(a), z + r * Math.sin(a))
    c.stroke()
  }
  c.restore()
  c.save()
  c.fillStyle = '#d3c3ae'
  c.beginPath()
  c.ellipse(X(39.9), Z(43.24), 6.6, 3.39, 0, 0, pi * 2)
  c.fill()
  c.fillRect(X(38.45), Z(43.4), 6.61, 4.16)
  // Cobbles at the foot of the stone, clipped to the landing.
  for (let i = 0; i < 500; i++) {
    const a = i * 2.4 + m.rand() * 0.54,
      r = Math.sqrt(i / 500)
    c.fillStyle = i % 2 ? '#b2a697' : '#fcf2db'
    c.fillRect(X(39.9) + r * 6.36 * Math.sin(a), Z(43.24) + r * 3.34 * Math.cos(a), 0.29, 0.239)
  }
  c.restore()
  gardenLetters(m)
  motto(m, X(40), Z(42.21), true)
  for (const [i, j, w, h, tint] of parterres) bed(m, i, j, w, h, tint, j > 43)
  for (const [i, j, w, h, type] of flowerBeds) {
    const tint = {
      yellowRose: '#f3bf2c',
      peony: '#ef87a2',
      lilac: '#bb8ad5',
      wisteria: '#9373c3',
      sage: '#7e70c5',
    }[type]
    blooms(m, X(i), Z(j), w * unit, h * unit, m.daylight ? tint : '#ad8935')
  }
  for (const s of [-1, 1]) {
    for (const j of [31, 33]) {
      const u = x + s * 2.43,
        v = Z(j)
      m.shrub(u, 0.98, v, 1.87, 1.56, 1.88, '#526c37')
      for (let k = 0; k < 15; k++) {
        const a = k * 2.4,
          r = 1.48 * Math.sqrt(k / 15)
        m.shrub(
          u + r * Math.cos(a),
          2.38 - r * r * 0.31,
          v + r * Math.sin(a),
          0.68,
          0.48,
          0.69,
          k % 2 ? '#61823d' : '#668843',
          true,
        )
      }
    }
    for (const j of [32, 36, 40, 44]) seat(m, X(s > 0 ? 53.12 : 46.87), Z(j))
    for (let j = 0; j < 17; j++) {
      const a = (j * pi) / 24
      const r = 9.84,
        u = x + s * r * Math.cos(a),
        v = z + r * Math.sin(a)
      if (j > 4 && j < 9) {
        if (m.grove) {
          m.grove.foliage(u, 0.15, v, 0.54, 0.55, m.rand() * pi)
          m.grove.flower('bloom', u, 0.71, v, 0.211, m.rand() * pi, 0.64, '#ee818a')
          continue
        }
        m.oval(u, 0.52, v, 0.45, 0.38, 0.47, '#5f7e37', true)
        m.oval(u, 0.86, v, 0.26, 0.13, 0.3, '#ee818a', true)
      }
    }
  }
}
