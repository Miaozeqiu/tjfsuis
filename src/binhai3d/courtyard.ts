import { type Model, type XZ, type XYZ, pi } from './model'
import { amber, enamel, ivory } from './enamel'
import { facade } from './facade'

// The inlay sits at a path intersection, flush with the paving. Stop
// the points at the rim and leave the rest of each court unpatterned.
function compass(m: Model, x: number, z: number, r: number, colour: string) {
  const at = (a: number, scale: number, y = 0.057): XYZ => [
    x + Math.sin(a) * scale * r,
    y,
    z + Math.cos(a) * scale * r,
  ]
  const edge = '#a87560',
    body = '#dabda2'
  for (let j = 0; j < 48; j++) {
    const a = (pi * j) / 24,
      b = (pi * (j + 1)) / 24
    const centre = at(a, 0)
    // Face the paving upwards. The shadow map offsets along the geometric
    // normal, so reversed triangles pick up speckles from their own shadow.
    m.quad('solid', [at(a, 0.93), at(a, 1), at(b, 1), at(b, 0.93)], edge)
    m.quad('solid', [centre, at(a, 0.93), at(b, 0.93), centre], body)
  }
  for (let j = 0; j < 8; j++) {
    const a = (pi * j) / 4
    const centre = at(a, 0, 0.077),
      tip = at(a, j % 2 ? 0.58 : 0.89, 0.077)
    for (const s of [-1, 1]) {
      const side = at(a + (s * pi) / 8, 0.214, 0.077)
      if (s > 0) m.quad('solid', [centre, tip, side, centre], colour)
      else m.quad('solid', [centre, side, tip, centre], '#cb9461')
    }
  }
}

// Tie both ends to the cornices. Above the walking plane, a few pendant
// lamps give the middle of a long arcade a very different silhouette.
export function strand(m: Model, a: XZ, b: XZ, h: number, colour: string) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const length = Math.hypot(dx, dz),
    angle = Math.atan2(-dz, dx)
  const { pt, rod } = facade(m, ...a, angle)
  const segments = 12,
    step = length / segments
  const y = (i: number) => h - 2.68 * Math.sin((pi * i) / segments)
  for (let i = 0; i < segments; i++) {
    const u = step * i
    rod(u, y(i), 0, u + step, y(i + 1), 0.096, '#975b3a')
    if (i % 2 === 0) {
      const tip = pt(u + step * 0.54, (y(i) + y(i + 1)) / 2 - 1.42, 0.28)
      m.quad(
        'solid',
        [pt(u + 0.18, y(i) - 0.03, 0), pt(u + step - 0.18, y(i + 1), 0), tip, tip],
        i % 4 ? colour : amber,
      )
    } else {
      const top = (y(i) + y(i + 1)) / 2,
        u0 = u + step / 2
      m.pole(...pt(u0, top - 0.38, 0), 0.058, 0.85, enamel)
      m.pole(...pt(u0, top - 0.79, 0), 0.365, 0.25, colour)
      m.oval(...pt(u0, top - 1.26, 0), 0.433, 0.574, 0.433, ivory, false, 0)
      m.oval(...pt(u0, top - 1.81, 0), 0.136, 0.159, 0.136, amber, true, 0)
    }
  }
  for (const [x, z] of [a, b]) m.oval(x, h, z, 0.297, 0.296, 0.29, amber, true, 0)
}

export function courtyard(m: Model) {
  for (const s of [-1, 1]) {
    const tone = s > 0 ? '#bc5441' : '#307b80'
    compass(m, 116 * s, 91.15, 4.52, s > 0 ? '#ad6458' : '#62837f')
    strand(m, [s * 118.58, 76.58], [s * 140.45, 90.61], 10.76, tone)
    strand(m, [s * 118.58, 108.48], [s * 140.45, 95.41], 10.76, tone)
  }
  compass(m, 114.26, -19.75, 3.74, '#6c8090')
  strand(m, [108.5, -46.88], [131.84, -18.43], 9.37, '#367287')
}
