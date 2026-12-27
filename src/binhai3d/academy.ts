import { wayfinding } from './lettering'
import { type Model, type XYZ, pattern, pi } from './model'
import { facade } from './facade'
import { amber, enamel, ivory } from './enamel'
import { flowers } from './arcadeDecor'

const russet = '#a3503f'
const ochre = '#d8b590'
const malachite = '#406f6b'

// Keep the original vertical identification on the short ends, framed
// as a hanging pennant. One lightweight map for the full inscription.
export function pennant(m: Model, x: number, z: number, yaw: number, y: number, name: string, tint: string) {
  const { pt, pos, round } = facade(m, x, z, yaw)
  const key = m.tile('pennant-' + name, () =>
    pattern(224, 896, (c) => {
      c.fillStyle = tint
      c.fillRect(0, 0, 224, 896)
      c.font = '130px ' + wayfinding
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = ivory
      const letters = Array.from(name)
      for (const [i, char] of letters.entries()) c.fillText(char, 112, (896 * (i + 0.52)) / letters.length)
    }),
  )
  round(0, y, 0.1, 2.83, 8.66, 0.37, tint)
  m.wall(...pos(0, 0.305), y - 3.94, 2.17, 7.95, yaw, key, '#ffffff')
  const tip = pt(0, y - 5.31, 0.33)
  m.quad('solid', [pt(-1.41, y - 4.1, 0.24), pt(1.41, y - 4.1, 0.24), tip, tip], tint)
  for (const s of [-1, 1]) {
    round(1.332 * s, y, 0.29, 0.114, 8.53, 0.118, amber)
    m.oval(...pt(1.85 * s, y + 4.34, 0.15), 0.229, 0.23, 0.23, amber, true, 0)
  }
  round(0, y + 4.34, 0.18, 3.66, 0.23, 0.39, enamel)
}

export function academyGable(
  m: Model,
  x: number,
  z: number,
  yaw: number,
  side: number,
  front: boolean,
  outer: boolean,
) {
  const { pt, pos, round, trim } = facade(m, x, z, yaw)
  const tint = side < 0 ? malachite : russet
  for (const s of [-1, 1]) {
    round(s * 5.39, 7.66, 0.18, 1.26, 15.58, 1.21, ochre)
    round(s * 5.39, 14.83, 0.25, 1.51, 1.37, 1.44, ivory)
    round(s * 5.39, 0.67, 0.23, 1.53, 1.37, 1.45, ivory)
    m.opening(...pos(s * 2.37, 0.069), 1.01, 2.55, 2.81, yaw, 1.27, 2)
    if (front && s === side) {
      pennant(m, ...pos(s * 2.61, 0.34), yaw, 10.61, side < 0 ? '一号教学楼' : '二号教学楼', tint)
      continue
    }
    const u = s * 2.31
    m.opening(...pos(u, 0.07), 5.96, 2.59, 8.32, yaw, 0, 2)
    for (const y of [8.28, 10.62]) trim(u, y, 0.31, 2.71, 0.214, 0.39, enamel)
    if (!outer) flowers(m, ...pt(u, 5.79, 0.14), yaw, 3.72, tint)
  }
  round(0, 4.48, 0.17, 12.61, 0.69, 1.32, ivory)
  round(0, 15.41, 0.17, 12.71, 0.71, 1.46, ivory)
  m.disk(...pt(0, 16.73, 0.89), 0.98, enamel, yaw)
  m.arch(...pt(0, 16.73, 0.92), 1.06, 0.173, ivory, true, yaw)
  for (const a of [0, pi / 2]) trim(0, 16.73, 1, 1.92, 0.18, 0.22, ochre, a)
}

// Place the ornaments over the two pairs of piers already supporting
// the high span. Nothing crosses the pedestrian opening at head height.
export function academyPortal(m: Model, x: number, z: number, yaw: number, side: number) {
  const { pt, round, trim } = facade(m, x, z, yaw)
  const tint = side < 0 ? enamel : russet
  round(0, 6.51, 0, 11.47, 0.93, 4.68, tint)
  round(0, 6.99, 0, 11.81, 0.38, 4.88, ivory)
  for (const s of [-1, 1]) {
    round(4.42 * s, 3.64, 1.46, 1.19, 6.33, 1.2, ivory)
    for (const y of [0.69, 5.69]) {
      round(4.42 * s, y, 1.46, 1.57, 1.28, 1.56, tint)
      round(4.42 * s, y + (y > 1 ? -0.64 : 0.64), 1.46, 1.61, 0.26, 1.61, amber)
    }
    m.pole(...pt(4.48 * s, 7.47, 0), 0.52, 0.61, tint)
    m.oval(...pt(4.48 * s, 8.08, 0), 0.51, 0.53, 0.51, amber, false, 0)
  }
  if (side < 0) {
    const radius = 1.67,
      y = 9.64
    m.pole(...pt(0, 7.34, 0), 1.82, 0.56, enamel)
    m.pole(...pt(0, 7.68, 0), 1.25, 0.27, amber)
    m.oval(...pt(0, y, 0), radius, radius, radius, '#548d94', false, 0)
    m.arch(...pt(0, y, 0), 1.89, 0.135, amber, true, yaw)
    // Tilt a latitude/longitude grid together with its axle.
    const onGlobe = (a: number, b: number): XYZ => {
      const r = radius + 0.024
      const u = r * Math.cos(b) * Math.cos(a),
        v = r * Math.sin(b)
      return pt(u * 0.936 - v * 0.352, y + v * 0.936 + u * 0.352, r * Math.cos(b) * Math.sin(a))
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      for (let j = -12; j < 12; j++) {
        const b = (j * pi) / 24,
          t = b + pi / 24
        m.quad(
          'solid',
          [onGlobe(a - 0.037, b), onGlobe(a + 0.037, b), onGlobe(a + 0.037, t), onGlobe(a - 0.037, t)],
          ivory,
        )
      }
    }
    for (const b of [-0.64, 0, 0.64]) {
      for (let j = 0; j < 40; j++) {
        const a = (j * pi) / 20,
          t = a + pi / 20
        m.quad(
          'solid',
          [onGlobe(a, b - 0.033), onGlobe(t, b - 0.033), onGlobe(t, b + 0.033), onGlobe(a, b + 0.033)],
          ivory,
        )
      }
    }
    for (const s of [-1, 1]) m.oval(...pt(-s * 0.68, y + s * 1.78, 0), 0.24, 0.24, 0.24, amber, false, 0)
  } else {
    // A wooden counting frame at the business school. Each bead sits on
    // its own rod. The two small decks read from the courtyard as well.
    for (const s of [-1, 1]) {
      round(s * 3.27, 9.23, 0, 0.61, 4.62, 1.02, '#903e2c')
      round(0, 9.23 + s * 2.07, 0, 7.56, 0.59, 1.16, russet)
    }
    round(0, 9.6, 0, 6.31, 0.307, 0.94, '#863923')
    for (let i = -2; i <= 2; i++) {
      const u = 1.19 * i
      trim(u, 9.19, 0, 0.118, 3.95, 0.122, amber)
      for (let j = 0; j < 4; j++) {
        const v = j === 3 ? 10.27 : 7.83 + j * 0.544 + (j > Math.abs(i) ? 0.24 : 0)
        m.oval(...pt(u, v, 0), 0.515, 0.289, 0.494, j === 3 ? ivory : '#ffc154', false, 0)
      }
    }
  }
}
