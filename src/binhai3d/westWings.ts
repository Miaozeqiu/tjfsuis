import { westWings } from '../campus/services'
import { awning, flowers } from './arcadeDecor'
import { doors } from './doors'
import { amber, enamel, ivory } from './enamel'
import { facade, plaque, pottery } from './facade'
import { clayRoof } from './kiln'
import { Model, pi } from './model'

const stone = '#fff1da',
  brick = '#ae5145',
  maroon = '#883333'
function gable(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rise: number,
  wall: string,
  accent = false,
) {
  m.roof(x, z, w + 0.92, d + 0.96, h, rise, 0, '#ffe1a9')
  for (const s of [-1, 1]) {
    const front = z + s * (d / 2 + 0.08)
    if (m.soft) {
      // The curved roof already closes the end wall. Mount the little
      // attic window on that face, clear of the projecting bargeboards.
      const face = front + s * 0.723
      m.round(x, h + 0.028, face, w + 0.99, 0.43, 0.43, ivory)
      if (!accent || s < 0) {
        const yaw = s > 0 ? 0 : pi
        m.disk(x, h + 1.38, face + s * 0.101, 0.932, ivory, yaw)
        m.disk(x, h + 1.38, face + s * 0.196, 0.69, enamel, yaw)
        for (const a of [0, pi / 2]) m.box(x, h + 1.38, face + s * 0.264, 1.34, 0.137, 0.128, amber, 0, a)
      }
      continue
    }
    m.quad(
      'solid',
      [
        [x - w / 2, h - 0.05, front],
        [x + w / 2, h - 0.05, front],
        [x, h + rise, front],
        [x, h + rise, front],
      ],
      wall,
    )
    const a = Math.atan2(rise, w / 2)
    for (const side of [-1, 1]) {
      m.box(
        x + (side * w) / 4,
        h + rise / 2 - 0.03,
        front + s * 0.33,
        Math.hypot(w / 2, rise) + 0.7,
        0.19,
        0.28,
        accent ? stone : maroon,
        0,
        -side * a,
      )
    }
    if (!accent) m.opening(x, front + 0.062 * s, h + 0.44, 1.04, 0.96, s > 0 ? 0 : pi, 0, 2)
  }
}

function lodgeEntry(m: Model, x: number, z: number, yaw: number, name: string, guest: boolean) {
  const { round, pt, rod, trim } = facade(m, x, z, yaw)
  const paint = guest ? '#a93e31' : enamel
  const roof = guest ? '#be5637' : '#307576'
  round(0, 2.96, 0.83, 6.43, 0.37, 2.28, ivory)
  round(0, 3.23, 0.81, 6.58, 0.39, 2.45, roof)
  trim(0, 3.17, 2.019, 5.86, 0.129, 0.089, amber)
  plaque(m, ...pt(0, 3.54, 2.12), yaw, name, 4.35, 1.21, paint)
  for (const s of [-1, 1]) {
    round(s * 2.37, 1.49, 0.188, 0.46, 2.95, 0.58, ivory)
    round(s * 2.37, 0.35, 0.22, 0.52, 0.69, 0.68, paint)
    trim(s * 2.37, 2.42, 0.91, 0.17, 0.17, 1.46, paint, 0, -0.57)
    m.pole(...pt(s * 2.84, 2.61, 1.71), 0.077, 0.54, enamel)
    m.oval(...pt(s * 2.84, 2.19, 1.71), 0.274, 0.395, 0.277, '#ffcc7f', false, yaw)
    m.pole(...pt(s * 2.84, 2.54, 1.71), 0.279, 0.172, enamel)
    m.pole(...pt(s * 2.84, 1.86, 1.71), 0.214, 0.126, enamel)
  }
  if (guest) {
    // A brass room key on the portico, visible from both approaches.
    round(0, 4.34, 1.76, 2.86, 0.97, 0.51, paint)
    m.arch(...pt(-0.774, 4.42, 2.06), 0.308, 0.103, amber, true, yaw)
    rod(-0.47, 4.42, 2.06, 1.01, 4.42, 0.165, amber)
    for (const t of [0.482, 0.866]) trim(t, 4.3, 2.06, 0.163, 0.35, 0.16, amber)
  }
}

function kitchen(m: Model, x: number, z: number, name: string) {
  // A lidded serving dish set into the gable, with a turned handle.
  const at = z + 1.12,
    fire = '#b94d35'
  m.round(x, 6.54, z + 0.94, 6.89, 0.46, 1.78, ivory)
  m.oval(x, 6.88, at, 2.03, 0.22, 1.81, amber, false, 0)
  pottery(
    m,
    x,
    6.85,
    at,
    [
      [1.85, 0.19],
      [1.84, 0.39],
      [1.7, 0.43],
      [1.68, 0.58],
      [1.57, 0.9],
      [1.36, 1.15],
      [1.1, 1.36],
      [0.78, 1.49],
      [0.34, 1.54],
      [0, 1.54],
    ],
    ivory,
  )
  pottery(
    m,
    x,
    0,
    at,
    [
      [1.79, 7.131],
      [1.906, 7.171],
      [1.9, 7.324],
      [1.681, 7.364],
    ],
    fire,
  )
  m.arch(x, 8.32, at + 0.27, 0.428, 0.135, amber)
  m.round(x, 3.27, z + 0.92, 8.15, 0.47, 2.4, ivory)
  m.round(x, 3.49, z + 1.01, 8.39, 0.327, 2.39, fire)
  plaque(m, x, 3.82, z + 2.17, 0, name, 6.43, 1.52, fire)
  for (const s of [-1, 1]) {
    m.round(x + s * 3.37, 3.26, z + 0.19, 0.69, 6.55, 0.86, ivory)
    m.round(x + s * 3.37, 0.29, z + 0.19, 0.83, 0.59, 0.96, enamel)
    m.round(x + s * 3.37, 2.74, z + 0.92, 0.264, 0.27, 1.72, enamel, 0, 0, -0.51)
    awning(m, x + s * 6, 3.15, z + 0.11, 0, 3.25, enamel)
    flowers(m, x + s * 6, 0.86, z + 0.11, 0, 2.42, fire)
  }
}
export function buildWest(m: Model) {
  // B01. Narrow parking apron and the white mast beside the kitchen end.
  for (let k = 0; k < 4; k++) {
    m.box(-177.2 + 2.67 * k, 0.045, 155.8, 0.103, 0.024, 4.9, '#ebc887')
  }
  m.box(-173.19, 0.04, 153.4, 8.12, 0.023, 0.102, '#ebc887')
  m.pole(-190, 12.6, 127, 0.29, 25.2, '#d9d8d3')
  m.pole(-190, 0.6, 127, 0.64, 1.2, '#c1b7ab')
  for (let k = 0; k < 3; k++) {
    const a = (k * pi * 2) / 3
    m.box(-190 + 0.73 * Math.sin(a), 23.8, 127 + 0.73 * Math.cos(a), 0.48, 2.73, 0.28, '#f5f3ee', a)
    for (const y of [22.8, 24.72])
      m.box(-190 + 0.35 * Math.sin(a), y, 127 + 0.35 * Math.cos(a), 0.12, 0.14, 0.88, '#857975', a)
  }
  m.obstacles.push({ x: -190, z: 127, w: 1.28, d: 1.28, h: 25.2 })

  for (const q of westWings) {
    const { kind, x, z, h, w, d, rows } = q
    const guest = kind === 'guest',
      dining = kind === 'dining',
      experts = kind === 'experts'
    const cottage = rows === 1
    const base = cottage ? '#f1dec1' : brick
    const flat = kind === 'arches' || kind === 'court'
    m.footprint(x, z, w, d, h, flat ? '#8e8982' : '#c66549')
    if (m.soft && !cottage) m.walls(x, z, w, d, 0, h, 'brick', base, 8, 1)
    else m.box(x, h / 2, z, w, h, d, base)
    m.box(x, 0.24, z, w + 0.28, 0.48, d + 0.28, cottage ? '#8e8277' : '#915854')
    for (let i = 1; i <= rows; i++)
      m.box(x, (h * i) / rows - 0.09, z, w + 0.32, 0.17, d + 0.32, cottage ? maroon : stone)
    for (const s of [-1, 1]) {
      const fx = x + (s * w) / 2,
        fz = z + (s * d) / 2
      const count = guest ? 10 : dining ? 7 : experts ? 6 : kind === 'court' ? 6 : kind === 'ridge' ? 2 : 4
      const bays = dining ? 4 : experts ? 3 : guest ? 1 : kind === 'ridge' ? 8 : 4
      for (let j = 0; j < rows; j++) {
        const b = ((j + 0.28) * h) / rows
        for (let k = 0; k < count; k++) {
          if (!j && ((guest && s < 0 && (k === 4 || k === 5)) || (experts && s > 0 && (k === 2 || k === 3))))
            continue
          const a = z + ((k + 0.5) / count - 0.5) * d
          const arch = kind === 'arches'
          m.opening(
            fx + s * 0.045,
            a,
            arch ? 0.59 : b,
            arch ? 1.46 : 1.98,
            arch ? 2.64 : 1.68,
            (s * pi) / 2,
            arch ? 0.68 : 0,
            arch ? 2 : 3,
          )
          if (arch) m.arch(fx + s * 0.12, 2.55, a, 0.79, 0.086, maroon, false, (s * pi) / 2)
          else m.box(fx, b - 0.067, a, 0.36, 0.122, 2.21, stone)
          if (m.soft && !cottage) {
            const yaw = (s * pi) / 2
            const end = k === 0 || k === count - 1
            if (!j && (end || (dining && k % 2 === 0)))
              awning(
                m,
                fx + s * 0.09,
                b + 2.17,
                a,
                yaw,
                2.98,
                dining ? enamel : guest ? '#ac4935' : '#377572',
              )
            if (j === 1 && (end || (guest && (k === 3 || k === 6))))
              flowers(m, fx + s * 0.18, b - 0.052, a, yaw, 2.63, guest ? '#b54533' : enamel)
          }
        }
        for (let k = 0; k < bays; k++) {
          if (dining && s > 0 && (k === 1 || k === 2)) continue
          const u = x + ((k + 0.5) / bays - 0.5) * w
          const arch = kind === 'arches'
          m.opening(
            u,
            fz + s * 0.049,
            arch ? 0.59 : b,
            guest ? (m.soft ? 4.39 : 1.1) : 1.96,
            arch ? 2.64 : guest && m.soft ? 2.03 : 1.51,
            s > 0 ? 0 : pi,
            arch ? 0.73 : 0,
            guest ? (m.soft ? 4 : 2) : 3,
          )
          if (m.soft && guest)
            for (const sign of [-1, 1]) {
              m.opening(x + sign * 4.59, fz + s * 0.048, b, 1.64, 1.75, s > 0 ? 0 : pi, 0, 2)
              if (j === 2)
                flowers(m, x + sign * 4.59, b - 0.08, fz + s * 0.14, s > 0 ? 0 : pi, 1.99, '#a64834')
            }
          if (arch) m.arch(u, 2.5, fz + s * 0.12, 1.03, 0.08, maroon)
        }
      }
      if (experts || guest)
        for (let i = 0; i < rows; i++) {
          const y = (i * h) / rows
          if (experts) {
            const a = x + s * 4.39
            m.box(a, y + 0.16, z + 12.1, 4.12, 0.27, 1.64, stone)
            m.box(a, y + 1.03, z + 12.86, 4.16, 0.4, 0.14, stone)
            for (let k = -5; k <= 5; k++) m.box(a + k * 0.398, y + 0.54, z + 12.86, 0.04, 0.86, 0.05, maroon)
          } else {
            for (let k = -1; k <= 1; k++)
              if (s > 0 || i > 0 || k !== 0)
                m.box(fx + s * 0.21, y + 1.69, z + 11.4 * k, 0.51, 3.37, 0.36, stone)
          }
        }
    }
    if (m.soft && !cottage) {
      for (const s of [-1, 1])
        for (const f of [-1, 1])
          m.round(x + s * (w / 2 - 0.23), h / 2, z + f * (d / 2 - 0.23), 0.86, h, 0.87, '#ffd39f')
    }
    if (kind === 'arches') m.finishMaps?.westCourt?.shelter(m, x, z, w, d, h)
    if (flat) {
      m.box(x, h + 0.12, z, w + 0.65, 0.34, d + 0.65, maroon)
      m.box(x, h + 0.34, z, w - 0.51, 0.18, d - 0.52, '#97918a')
      for (let k = 1; k < w; k += 2.4) m.box(x - w / 2 + k, h + 0.44, z, 0.057, 0.04, d - 0.59, '#796f68')
      m.box(x - 2, h + 0.52, z - 4, 5, 0.25, 4, '#584c46')
      m.box(x - 2, h + 0.67, z - 4, 4.57, 0.13, 3.57, '#7796a1')
    } else if (kind === 'ridge') {
      m.roof(x, z, w + 0.73, d + 0.76, h, 2.12, 0.07)
      for (const s of [-1, 1]) m.box(x + s * 15, h + 0.93, z, 1.22, 3.98, 1.13, stone)
    } else if (experts && m.soft) clayRoof(m, x, z, w, d, h, 2.87, 0, 0.29, 'slate')
    else if (experts) m.roof(x, z, w + 0.92, d + 0.84, h, 2.46, 0.32, '#ffca91')
    else gable(m, x, z, w, d, h, dining ? 3.39 : 2.78, brick, dining)
    if (guest || experts) {
      const s = guest ? -1 : 1
      const fx = x + (s * w) / 2
      doors(m, fx, z, (s * pi) / 2, 4.12, 0, 2.75)
      if (m.soft) {
        lodgeEntry(m, fx, z, (s * pi) / 2, q.name, guest)
        continue
      }
      m.box(fx + s * 0.87, 2.93, z, 2.07, 0.22, 5.1, stone)
      m.sign(fx + s * 1.94, 3.32, z, q.name, 4.06, 0.93, (s * pi) / 2, maroon, stone)
      if (guest)
        for (let k = -3; k <= 3; k++) {
          m.box(x - 3.14, h + 1.96, z + 4.83 * k, 1.36, 0.69, 1.7, maroon)
          m.opening(x - 3.86, z + 4.83 * k, h + 1.68, 1.21, 0.48, -pi / 2, 0, 2)
        }
    }
    if (dining) {
      const f = z + d / 2
      m.wall(x, f + 0.08, 2.95, 6.18, 3.22, 0, 'glass', '#ede7d7', 5)
      doors(m, x, f + 0.14, 0, 6, 0, 2.92)
      if (m.soft) {
        kitchen(m, x, f, q.name)
        continue
      }
      for (const s of [-1, 1]) {
        m.box(x + s * 3.26, 3.2, f + 0.19, 0.34, 6.4, 0.47, stone)
        m.box(x + s * 2.05, h + 0.82, f + 0.21, 0.14, 1.72, 0.22, stone)
      }
      m.box(x, h + 1.56, f + 0.21, 0.2, 3.23, 0.22, stone)
      m.box(x, 3.04, f + 0.81, 7.65, 0.27, 1.86, stone)
      m.sign(x, 3.62, f + 1.76, q.name, 5.84, 1.18, 0, maroon, stone)
    }
  }
}
