import * as T from 'three'
import type { FieldKit } from './rack'
import { Parts } from '../kitGeometry'
import { fieldFinish } from './finish'
import { scout, reflex } from './fittings'
import { markings } from './markings'
import { glass, shroud, sightLine } from './optics'

const dark = 0x151719,
  grey = 0x373c40,
  edge = 0x66655c
function rifleTrim(m: Parts, p: Parts) {
  shroud(m, p)
  scout(m, p)
  // Elastic keepers and ribbed rail sections have their own finish.
  for (const s of [-1, 1]) {
    for (const [d, len] of [
      [15.39, 5.82],
      [30.65, 3.28],
    ] as const) {
      p.box(0x3a3830, s * 2.87, -0.02, d, 0.412, 2.32, len, 0.194)
      const n = Math.round(len / 0.515)
      for (let i = 0; i < n; i++)
        p.box(0x695c45, s * 3.103, -0.016, d + (i - 0.5 * n + 0.5) * 0.497, 0.209, 2.119, 0.348, 0.102)
    }
    m.pin(grey, s * 1.166, -2.244, 11.76, 0.279, 0.176)
    m.pin(dark, s * 1.259, -2.244, 11.76, 0.12, 0.053, 6)
    m.pin(0x262826, s * 1.097, -2.223, -6.68, 0.364, 0.14)
    m.pin(dark, s * 1.179, -2.223, -6.68, 0.175, 0.034, 6)
    m.box(dark, s * 1.134, 3.017, -8.414, 1.894, 0.42, 0.89, 0.136)
    m.box(0x373839, s * 1.923, 3.001, -8.736, 0.917, 0.524, 1.22, 0.116)
    for (let j = 0; j < 6; j++) m.box(0x676457, s * (1.602 + j * 0.13), 3.026, -9.35, 0.058, 0.306, 0.062, 0.023)
    m.pin(0x484e50, s * 1.095, -3.49, -3.67, 0.35, 0.225)
    m.pin(dark, s * 1.223, -3.49, -3.67, 0.148, 0.067, 6)
  }
  m.box(0x7c271a, -1.359, -3.55, -4.666, 0.063, 0.115, 0.389, 0.024)
  m.box(0x9c4025, -1.125, -2.707, 3.03, 0.132, 0.25, 0.141, 0.027)
  m.pin(dark, -2.006, 0.29, -8.32, 0.529, 0.341)
  m.pin(edge, -2.196, 0.29, -8.32, 0.338, 0.074)
  m.pin(0x101419, -2.254, 0.29, -8.32, 0.213, 0.067, 6)
  m.box(0x302f2a, -1.48, 0.232, -0.292, 0.144, 0.414, 1.696, 0.042)
  for (let j = 0; j < 5; j++) m.box(0x554f47, -1.548, 0.232, -0.842 + 0.282 * j, 0.092, 0.398, 0.079, 0.028)
}

function compactTrim(m: Parts, p: Parts) {
  reflex(m, p)
  for (const s of [-1, 1]) {
    m.pin(grey, s * 2.015, -0.84, -8.69, 0.308, 0.245)
    m.pin(edge, s * 2.141, -0.84, -8.69, 0.214, 0.067)
    m.pin(dark, s * 2.184, -0.84, -8.69, 0.127, 0.052, 6)
    p.box(0x2a2824, s * 1.029, -16.06, -4.453, 0.318, 1.22, 3.93, 0.143)
    p.box(0xb0803d, s * 1.066, -15.87, -4.453, 0.304, 0.465, 3.868, 0.08)
    m.box(0x272c2f, s * 1.528, 4.412, -1.023, 0.318, 0.743, 1.182, 0.146)
    m.pin(0x615a4c, s * 1.735, 4.42, -1.005, 0.368, 0.19, 24)
    m.pin(0x1b1d20, s * 1.833, 4.42, -1.005, 0.214, 0.052, 6)
    m.pin(0x6b6755, s * 2.095, -1.94, -1.615, 0.237, 0.092)
    m.pin(0x251d15, s * 2.15, -1.94, -1.615, 0.134, 0.045, 6)
  }
  m.box(0xa7321e, -2.119, -1.491, -1.743, 0.097, 0.271, 0.148, 0.026)
  m.box(0x333435, 0, 2.669, -12.813, 2.31, 0.574, 1.92, 0.096)
  for (let i = 0; i < 5; i++)
    m.box(i === 2 ? 0x945933 : 0x1d2123, 0, 2.948, -12.178 - 0.315 * i, 2.034, 0.13, 0.163, 0.035)
}

export function weapon(data: FieldKit, name: keyof typeof sightLine, sky: T.Texture, eye: T.Matrix3) {
  const long = name === 'HK416'
  const frame = new T.Mesh(long ? data.long : data.short, fieldFinish(data, long ? 'rifle' : 'compact'))
  const group = new T.Group()
  group.name = name
  const m = new Parts(),
    rubber = new Parts()
  if (long) rifleTrim(m, rubber)
  else compactTrim(m, rubber)
  const lens = glass(long, sky, eye)
  const pieces = [frame, m.mesh(fieldFinish(data, 'hood')), rubber.mesh(fieldFinish(data, 'rubber'))]
  const magazine = long ? new T.Mesh(data.magazine, frame.material) : undefined
  if (magazine) {
    magazine.name = 'magazine'
    const band = new Parts()
    for (const s of [-1, 1]) {
      band.box(0x282724, s * 0.95, -14.58, 8.14, 0.162, 1.372, 5.84, 0.072, [0.154, 0, 0])
      band.box(0x837352, s * 0.973, -14.86, 8.21, 0.18, 0.52, 5.88, 0.053, [0.154, 0, 0])
    }
    const wrap = band.mesh(fieldFinish(data, 'rubber'))
    wrap.castShadow = wrap.receiveShadow = true
    magazine.add(wrap)
    pieces.push(magazine)
  }
  for (const mesh of pieces) mesh.castShadow = mesh.receiveShadow = true
  group.add(...pieces, markings(long), lens)
  return { group, lens, magazine }
}
