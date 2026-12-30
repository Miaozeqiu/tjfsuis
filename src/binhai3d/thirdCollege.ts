import { flowers, awning, archSpan } from './arcadeDecor'
import { facade as elevation, plaque, vault } from './facade'
import { clayRoof } from './kiln'
import { ivory, enamel, amber } from './enamel'
import { cabins, thirdFaces } from '../campus/thirdCollege'
import { doors } from './doors'
import { type Model, pi } from './model'

const rose = '#b56854'
const cornice = '#ffeace',
  brick = '#b34e44',
  stone = '#907f78',
  deep = '#853735'
const h = 16.65

// A16, A29. Three red storeys are set on a continuous masonry arcade.
// Each row is measured along the building face, not the world X axis.
function facade(m: Model, x: number, z: number, length: number, yaw: number, order: string, entrance = -1) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const pos = (u: number, d = 0): [number, number] => [x + c * u + s * d, z - s * u + c * d]
  function rail(u: number, y: number, d: number, w: number, t: number, thick: number, color: string) {
    const [a, b] = pos(u, d)
    m.box(a, y, b, w, t, thick, color, yaw)
  }
  const school = m.finishMaps?.school
  if (school) {
    school.plinth(...pos(0, 0.335), yaw, length, order.length)
    m.finishMaps?.elevations?.classroom(m, ...pos(0, 0.06), yaw, order, length)
  } else {
    m.wall(x, z, 0, length, 4.8, yaw, 'stone', '#b6b7ba', length / 5, 1.2)
    m.wall(x, z, 4.8, length, h - 4.8, yaw, 'brick', brick, length / 4, 3)
  }
  if (m.soft) {
    rail(0, 2.4, -0.064, length, 4.81, 0.27, '#e0c1a6')
    rail(0, 4.78, 0.22, length + 0.23, 0.36, 0.976, '#f0ddc6')
    rail(0, h - 0.47, 0.12, length + 0.29, 0.52, 0.69, '#cbab94')
    rail(0, h - 0.11, 0.14, length + 0.63, 0.32, 1.27, ivory)
    for (const sign of [-1, 1]) {
      const u = sign * (length / 2 - 0.39)
      rail(u, 10.57, 0.11, 0.74, 11.31, 0.44, '#dfc1a5')
      rail(u, 15.78, 0.22, 0.91, 0.38, 0.63, ivory)
    }
  }
  rail(0, 0.21, school ? 0.28 : 0, length, 0.42, 0.31, stone)
  rail(0, 4.66, school ? 0.26 : 0.08, length, 0.4, 0.32, '#aa9b8d')
  rail(0, 4.92, school ? 0.29 : 0.12, length + 0.1, 0.21, 0.47, cornice)
  rail(0, h - 0.28, 0.06, length, 0.2, 0.37, '#7b3934')
  rail(0, h, school ? 0.24 : 0.09, length + 0.32, 0.34, 0.55, cornice)
  const pitch = length / order.length
  for (let i = 0; i < order.length; i++) {
    const u = (i + 0.5) * pitch - length / 2
    const key = order[i],
      arch = key === 'a',
      raised = key === 'r',
      small = key === 's'
    const w = pitch * (m.soft ? 0.454 : arch ? 0.53 : small ? 0.37 : raised ? 0.44 : 0.5)
    const bump = raised ? 0.48 : 0
    if (raised && !m.soft) {
      rail(u, 10.77, 0.23, pitch - 0.28, 11.78, 0.52, deep)
      const [a, b] = pos(u, school ? 0.9 : 0.476)
      const r = pitch * 0.375
      if (school) school.crown(m, a, h - 0.24, b, r, yaw)
      else m.disk(a, h - 0.24, b, r, brick, yaw)
      m.arch(a, h - 0.24, b, r, 0.27, cornice, false, yaw)
      for (const k of [-1, 1]) {
        rail(u + k * r, 10.63, school ? 0.83 : 0.48, 0.3, 11.74, 0.4, cornice)
        rail(u + k * r, 16.47, school ? 0.83 : 0.48, 0.86, 0.45, 0.48, cornice)
      }
    }
    if (school) continue
    const [a, b] = pos(u, bump + 0.031)
    if (!m.soft || i !== entrance)
      m.opening(
        ...pos(u, m.soft ? 0.096 : 0.032),
        0.99,
        pitch * (m.soft ? 0.49 : 0.59),
        m.soft ? 2.96 : 2.59,
        yaw,
        m.soft ? pitch * 0.245 : 0,
        3,
      )
    if (m.soft) {
      // Carry the two narrow stair bays up through the classroom bands.
      const stair = key === 'n' || small
      if (raised || stair) {
        rail(u, 10.76, 0.29, pitch, 11.76, 0.69, '#dec0a3')
        const [px, pz] = pos(u, 0.68)
        m.opening(px, pz, 5.89, pitch * 0.49, 9.61, yaw, 0, 2)
        for (const level of [9.09, 12.29]) rail(u, level, 0.89, pitch * 0.5, 0.19, 0.36, enamel)
        flowers(m, px, 5.78, pz, yaw, pitch * 0.58, enamel)
        if (stair) rail(u, h - 0.19, 0.47, pitch, 0.74, 1.51, ivory)
        else awning(m, a, 4.48, b, yaw, pitch * 0.86, '#306d81')
        continue
      }
      if (arch && i % 2) flowers(m, a, 9.24, b, yaw, w + 0.1, '#b65a33')
    } else rail(u, 3.83, 0.12, pitch * 0.67, 0.18, 0.3, cornice)
    for (let j = 0; j < 3; j++) {
      const top = !m.soft && arch && j === 2
      const y = 5.63 + j * 3.7 + (small ? 0.47 : 0)
      m.opening(
        a,
        b,
        y,
        w,
        m.soft ? 2.42 : top ? 2.95 : small ? 1.18 : 2.19,
        yaw,
        top ? w / 2 : 0,
        small || raised ? 2 : 3,
      )
      if (!arch && !small && !m.soft) rail(u, y + 2.32, bump + 0.092, w + 0.51, 0.18, 0.26, cornice)
    }
    if (arch && !m.soft) {
      const r = w / 2 + 0.074
      const height = 15.98 - w / 2
      m.arch(a + s * 0.096, height, b + c * 0.096, r, 0.112, cornice, false, yaw)
      rail(u, 16.13, 0.13, 0.34, 0.39, 0.35, cornice)
      for (const k of [-1, 1])
        rail(u + k * r, (height + 4.96) / 2, 0.094, 0.175, height - 4.91, 0.22, cornice)
    }
    if (key === 's' || key === 'w')
      for (const j of [8.76, 12.5]) rail(u, j, 0.08, pitch * 0.85, 0.12, 0.21, '#e8c8b0')
  }
}

// The pale strip through the arch turns north to the fifth bay. Suspend
// the canopy from the wall so the walking line stays clear of pillars.
function courtEntry(m: Model, x: number, z: number) {
  const { round, trim, pt } = elevation(m, x, z, 0)
  doors(m, x, z + 0.12, 0, 3.45)
  round(0, 3.64, 1.21, 5.46, 0.46, 2.91, enamel)
  round(0, 3.92, 1.21, 5.56, 0.19, 2.95, amber)
  vault(m, x, 4.02, z + 1.17, 0, 5.06, 0.86, 2.54, 1, '#398187', enamel, '#337679', 0.67)
  for (const s of [-1, 1]) {
    const u = s * 2.22
    round(u, 2.61, 0.28, 0.37, 1.91, 0.56, ivory)
    trim(u, 2.89, 1.02, 0.24, 0.24, 1.96, enamel, 0, -0.7)
    m.pole(...pt(u, 3.11, 2.22), 0.08, 0.71, enamel)
    m.pole(...pt(u, 2.89, 2.22), 0.34, 0.24, amber)
    m.oval(...pt(u, 2.54, 2.22), 0.31, 0.38, 0.31, ivory, false, 0)
    flowers(m, ...pt(s * 4.17, 0.89, 0.37), 0, 2.84, enamel)
  }
}

function base(m: Model, x: number, z: number, w: number, d: number, terrace = false) {
  m.footprint(x, z, w, d, h, terrace ? '#74625f' : undefined)
  m.box(x, h * 0.5, z, w - 0.04, h, d - 0.04, brick)
  m.box(x, 2.36, z, w + 0.016, 4.72, d + 0.016, '#a09085')
  m.box(x, h - 0.07, z, w + 0.28, 0.24, d + 0.28, cornice)
  if (m.soft && !terrace) clayRoof(m, x, z, w + 0.31, d + 0.32, h + 0.06, 2.69, 0, 0.36)
  else if (!terrace) m.roof(x, z, w + 0.31, d + 0.32, h + 0.06, 2.11, 0.38, '#ffdbd9')
  else {
    m.box(x, h + 0.08, z, w - 0.15, 0.23, d - 0.15, '#554e54')
    for (let i = -5; i <= 5; i++) m.box(x, h + 0.205, z + i * 4.35, w - 0.4, 0.04, 0.06, '#7b7370')
  }
}

// A17/A18 from the south and A26 from the north show the same flat deck.
// The blue-grey and red rectangles sit flush with the roof. Their extents
// are estimated from the drone footage, not surveyed.
function westDeck(m: Model, x: number, z: number, w: number, d: number) {
  const previous = m.boxBatch
  m.boxBatch = 'third-hall-coat'
  const top = h + 5.74
  m.box(x, top - 2.87, z, w, 5.74, d, '#a44240')
  const panel = (u: number, v: number, width: number, depth: number, tint: string) => {
    m.box(x - w / 2 + u + width / 2, top + 0.04, z - d / 2 + v + depth / 2, width, 0.08, depth, tint)
  }
  const red = '#803336'
  panel(0, 0, 9, 10.5, '#435866')
  panel(9, 0, w - 9, 10.5, red)
  panel(0, 10.5, w, d - 21, red)
  panel(0, d - 10.5, 6, 10.5, red)
  panel(6, d - 10.5, 6, 10.5, '#b64540')
  panel(12, d - 10.5, w - 12, 10.5, '#933a3c')
  // Thin raised perimeter with a folded cap and a pale coping on the court side.
  for (const side of [-1, 1]) {
    const edge = x + side * (w / 2 - 0.09)
    const end = z + side * (d / 2 - 0.09)
    m.box(edge, top + 0.19, z, 0.18, 0.38, d, '#8e3632')
    m.box(edge, top + 0.4, z, 0.25, 0.055, d + 0.08, side === 1 ? '#dcc8ad' : '#ad5950')
    m.box(x, top + 0.19, end, w - 0.36, 0.38, 0.18, '#893533')
    m.box(x, top + 0.4, end, w - 0.43, 0.055, 0.25, '#a95349')
  }
  m.boxBatch = previous
}

function sideWindow(m: Model, x: number, z: number, y: number, w: number, height: number, yaw: number, cols: number) {
  const school = m.finishMaps?.school
  if (school) school.inset(x, z, y, w, height, yaw, cols)
  else m.opening(x, z, y, w, height, yaw, 0, cols)
}

// The west hall rises above the lower pitched roofs around the courtyard.
function westHall(m: Model) {
  const x = 82,
    z = -47,
    d = 42,
    w = 19
  m.footprint(x, z, w, d, h + 5)
  m.box(x, h / 2, z, w, h, d, deep)
  m.box(x, 0.32, z, w + 0.26, 0.63, d + 0.3, stone)
  m.box(x, h - 0.36, z, w + 0.36, 0.7, d + 0.55, cornice)
  const real = !!m.finishMaps?.elevations
  if (m.soft) {
    m.round(x, h + 2.56, z, w - 0.06, 5.74, d - 0.1, '#bb6044')
    m.round(x, h + 0.06, z, w + 1.36, 1.08, d + 1.21, ivory)
    m.round(x, h + 5.38, z, w + 1.27, 0.83, d + 1.14, ivory)
    clayRoof(m, x, z, w + 0.66, d + 0.58, h + 5.67, 3.71, 0, 0.31, 'slate')
  } else if (real) westDeck(m, x, z, w, d)
  else {
    m.box(x, h + 2.88, z, w - 0.09, 5.74, d - 0.06, '#983834')
    m.box(x, h + 5.82, z, w + 0.04, 0.16, d + 0.09, '#87373a')
    m.box(x, h + 5.93, z, 12, 0.08, 8.1, '#665157')
  }
  for (const side of [-1, 1]) {
    const yaw = (side * pi) / 2,
      edge = x + (side * w) / 2
    m.wall(edge + side * 0.01, z, 0.21, d, h - 0.84, yaw, 'brick', '#9f4840', 10, 4)
    if (!real && !m.soft) m.wall(edge + side * 0.03, z, h, d, 5.77, yaw, 'roof', '#f6ccd0', 5, 1.22)
    for (let i = -3; i <= 3; i++) {
      const a = z + i * 5.37
      m.box(edge + side * 0.15, h * 0.5, a, 0.65, h - 0.74, 0.68, deep)
      m.box(edge + side * 0.54, h * 0.5, a, 0.19, h - 0.76, 0.44, '#e8c7aa')
      m.box(edge + side * 0.31, 0.58, a, 0.88, 1.13, 0.92, cornice)
      m.box(edge + side * 0.36, h - 1.02, a, 0.79, 0.49, 1.02, cornice)
      if (i < 3) {
        for (let j = 0; j < 4; j++) {
          const bottom = 0.8 + j * 3.87
          sideWindow(m, edge + side * 0.043, a + 2.685, bottom, 3.36, 2.76, yaw, 4)
          m.box(edge + side * 0.165, bottom + 2.95, a + 2.685, 0.31, 0.25, 4.44, '#cc8c73')
        }
      }
    }
    // Six upper windows along the street in A26 and facing the court in B02.
    const bays = real ? 6 : 5
    for (let i = 0; i < bays; i++) {
      const a = z + (i - (bays - 1) / 2) * (real ? 6.32 : 7.1)
      m.opening(edge + side * 0.08, a, h + 1.11, 2.21, 3.23, yaw, 1.105, 3)
      m.arch(edge + side * 0.18, h + 3.235, a, 1.16, 0.144, cornice, false, yaw)
      for (const k of [-1, 1]) m.box(edge + side * 0.15, h + 2.13, a + k * 1.16, 0.28, 2.32, 0.17, cornice)
    }
    const end = z + (side * d) / 2
    if (m.soft) hallEnd(m, x, end, side)
    m.wall(x, end + side * 0.01, 0, w, h - 0.7, side === 1 ? 0 : pi, 'brick', brick, 5, 4)
    m.box(x, 11.04, end + side * 0.23, 9.5, 9.8, 0.42, deep)
    m.arch(x, 11.9, end + side * 0.54, 4.1, 0.24, cornice, false, side === 1 ? 0 : pi)
    m.opening(x, end + side * 0.55, 4.89, 7.8, 10.9, side === 1 ? 0 : pi, 3.9, 7)
    for (const k of [-1, 1]) m.box(x + 4.1 * k, 8.41, end + side * 0.51, 0.44, 7.14, 0.5, cornice)
    m.box(x, 8.3, end + side * 0.7, 7.9, 0.28, 0.2, cornice)
    m.box(x, 11.8, end + side * 0.7, 7.9, 0.28, 0.2, cornice)
  }
  // Two taller, flat roofed returns and the low, open link across the entrance.
  m.footprint(96, -35, 9, 18, h + 1)
  m.box(96, 8.75, -35, 9, 17.5, 18, '#ac5041')
  m.box(96, 17.5, -35, 9.3, 0.25, 18.26, '#e8c2ac')
  m.box(96, 17.66, -35, 8.67, 0.11, 17.48, '#4b4546')
  for (let i = 0; i < 4; i++) m.opening(100.56, -37, 1.22 + i * 4, 2.13, 2.1, pi / 2)
  if (m.soft) {
    for (let j = 0; j < 4; j++) {
      for (const u of [-2, 2]) m.opening(96 + u, -25.94, 1.09 + j * 4, 2.17, 2.64, 0, j ? 0 : 1.08, 2)
      for (const v of [-41.43, -32.49, -28.69]) m.opening(100.56, v, 1.22 + j * 4, 2.13, 2.1, pi / 2)
    }
    for (const y of [4.23, 17.38]) m.round(96, y, -35, 10.04, 0.79, 19.03, ivory)
  }
  // W01 and A13. A suspended link, square plant room and exposed condensers.
  m.box(94, 19.35, -39.1, 7.72, 3.39, 7.16, rose)
  for (const y of [19.94, 20.94]) m.box(94, y, -39.1, 7.94, 0.22, 7.46, cornice)
  m.box(94, 21.16, -39.1, 7.56, 0.14, 6.97, '#675550')
  for (let i = 0; i < 5; i++) {
    const a = 92.2 + i * 1.43
    m.box(a, 18.28, -28, 1.18, 1.21, 0.89, '#eee2d1')
    m.disk(a, 18.28, -27.5, 0.44, '#70706e')
  }
  for (const a of [-25.24, -14.14]) {
    for (const b of [75, 77, 85]) {
      m.box(b, 4.9, a, 0.85, 9.8, 0.78, cornice)
      m.box(b, 0.42, a, 1.03, 0.83, 1.12, '#b49c8e')
      m.obstacles.push({ x: b, z: a, w: 0.95, d: 0.97, h: 9.8 })
    }
  }
  const span = 12.84
  m.box(81.5, 12.92, -19.62, 14.8, 6.62, span, '#c17960')
  m.wall(74.07, -19.62, 9.62, span, 6.61, -pi / 2, 'brick', '#d98f75', 3, 1.63)
  m.box(81.5, 16.29, -19.62, 14.92, 0.2, span, '#694f4b')
  m.box(81.5, 9.55, -19.62, 14.95, 0.16, span, '#9d614a')
  for (let j = 0; j < 4; j++) m.opening(88.94, -24 + j * 2.9, 11.08, 1.93, 2.63, pi / 2)
  const tag = '第三教学楼'
  if (m.soft) skyBridge(m, tag)
  else
    Array.from(tag).forEach((char, j) =>
      m.sign(72.23, 15.5 - j * 1.51, -28.02, char, 1.18, 1.28, -pi / 2, '', '#ffdc9e'),
    )
  m.box(72.44, 8.19, -28, 0.34, 16.35, 3.85, deep)
  m.obstacles.push({ x: 72.44, z: -28, w: 0.34, d: 3.85, h: 16.35 })
  m.box(72.17, 16.41, -28, 0.91, 0.36, 4.01, cornice)
  if (m.soft) {
    for (const [u, v] of [
      [81, -14.21],
      [82, -24.81],
    ]) {
      m.round(u, 3.92, v, 7.16, 0.71, 2.77, enamel)
      m.round(u, 4.23, v, 7.39, 0.31, 2.93, amber)
    }
  } else m.box(79.1, 4.2, -13.61, 9.29, 0.29, 4.1, '#594f50')
  doors(m, 82, -25.97, 0, 5.6)
}

function hallEnd(m: Model, x: number, z: number, sign: number) {
  const yaw = sign === 1 ? 0 : pi
  const { pt, round, pos } = elevation(m, x, z, yaw)
  for (const side of [-1, 1]) {
    const u = side * 7.11
    round(side * 5.04, 8.1, 0.31, 1.13, 16.2, 1.4, '#f7c793')
    round(side * 8.98, 10.98, 0.05, 1.42, 21.98, 1.49, ivory)
    for (let i = 0; i < 4; i++) m.opening(...pos(u, 0.05), 0.84 + 3.87 * i, 1.94, 2.6, yaw, i ? 0 : 0.97, 2)
    m.opening(...pos(u, 0.09), h + 1, 2.19, 3.22, yaw, 1.09, 2)
  }
  m.opening(...pos(0, 0.04), h + 1.04, 8.03, 3.04, yaw, 1.34, 4)
  round(0, 4.28, 0.32, 10.62, 0.85, 1.71, ivory)
  if (sign < 0) {
    for (const u of [-2.15, 2.15]) m.opening(...pos(u, 0.07), 0.91, 3.02, 2.61, yaw, 1.36, 2)
    flowers(m, ...pt(0, 4.64, 0.69), yaw, 8.59, enamel)
  }
}

// The suspended link is visible from both the main road and the yard.
// Tie its arched soffit back to the existing paired piers at each end.
function skyBridge(m: Model, name: string) {
  const x = 74.07,
    z = -19.62,
    yaw = -pi / 2
  const { pos, pt, round } = elevation(m, x, z, yaw)
  // A fluted pilaster replaces the duplicated vertical sign beside the
  // bridge. Keep the full name readable from the walking viewpoint.
  const pier = elevation(m, 72.21, -28, yaw)
  for (const k of [-1, 0, 1]) pier.round(k * 0.86, 8.14, 0.13, 0.46, 15.97, 0.58, '#efbb83')
  for (const y of [0.83, 15.69]) pier.round(0, y, 0.14, 3.81, 1.56, 0.87, ivory)
  round(0, 9.69, -7.42, 13.42, 1.03, 16.49, ivory)
  round(0, 16.29, -7.42, 13.62, 1.08, 16.52, ivory)
  for (const a of [74.48, 77.14, 84.97, 88.51]) archSpan(m, a, -25.24, -14.14, 9.22, 2.87)
  for (const a of [79.16, 83.19]) {
    m.pole(a, 8.92, z, 0.12, 0.86, enamel)
    m.pole(a, 8.54, z, 0.62, 0.29, enamel)
    m.oval(a, 8.13, z, 0.52, 0.59, 0.52, ivory, false, 0)
  }
  for (const i of [-1, 0, 1]) {
    m.opening(...pos(i * 4.04, 0.08), 10.94, 3.03, 4.04, yaw, 1.51, 2)
    if (i) flowers(m, ...pt(i * 4.04, 10.91, 0.47), yaw, 3.59, enamel)
  }
  for (const side of [-1, 1]) {
    round(5.66 * side, 12.97, 0.27, 0.97, 5.91, 1.28, '#feddac')
    round(5.66 * side, 10.67, 0.36, 1.29, 0.85, 1.56, ivory)
    round(3.41 * side, 9.71, 0.82, 0.37, 1.29, 0.47, enamel)
  }
  clayRoof(m, 81.5, z, 14.9, 13.4, 16.62, 2.97, 0, 0.24, 'slate')
  plaque(m, ...pt(0, 8.64, 1.03), yaw, name, 8.66, 2.2, enamel)
  for (const a of [75, 85])
    for (const side of [-1, 1]) {
      const b = z + side * 5.55
      m.pole(a, 7.37, b, 0.62, 3.55, '#f3bf89')
      m.pole(a, 5.71, b, 0.72, 0.38, amber)
      m.pole(a, 8.74, b, 0.82, 0.86, ivory)
    }
}

// P08 is an exterior photograph without compass information. The blank ends
// and open frame are provisionally on the flat range behind A29's arch wall.
function gallery(m: Model) {
  base(m, 139, -22, 14, 50, true)
  facade(m, 132, -22, 50, -pi / 2, thirdFaces.insideEast)
  for (const sign of [-1, 1]) {
    const z = -22 + sign * 23
    m.box(145.7, (h + 3.7) / 2, z, 1.3, h + 3.7, 6.41, deep)
    m.wall(146.37, z, 0, 6.46, h + 3.77, pi / 2, 'brick', '#934139', 1.65, 5)
    m.box(145.74, h + 3.78, z, 1.43, 0.2, 6.55, brick)
  }
  for (const a of [132.67, 145.29]) {
    m.box(a, h + 3.29, -22, 0.53, 0.5, 40.25, cornice)
    for (const t of [0.52, 0.8, 1.08]) m.box(a, h + t, -22, 0.09, 0.075, 40.23, '#8d847b')
  }
  for (let j = -6; j <= 6; j++) {
    const z = -22 + j * 3.28
    m.box(139, h + 3.05, z, 13, 0.46, 0.32, '#f4e1ca')
    for (const a of [132.67, 145.29]) m.box(a, h + 1.66, z, 0.48, 3.38, 0.45, cornice)
    if (j === 6) break
    for (const k of [-1, 1]) m.box(146.1, 10.6, z + k * 0.3, 0.18, 11.3, 0.138, cornice)
    for (let i = 0; i < 4; i++) sideWindow(m, 146.07, z + 1.64, 1.31 + i * 3.92, 1.91, 2.13, pi / 2, 3)
  }
  for (const y of [4.46, 8.55, 12.54]) m.box(146.09, y, -22, 0.22, 0.15, 40, cornice)
  if (m.soft) {
    for (const side of [-1, 1]) {
      m.round(139, h + 3.67, -22 + side * 22.32, 14.05, 0.86, 6.67, ivory)
      m.round(139, h + 3.97, -22 + side * 22.32, 14.62, 0.51, 6.97, enamel)
    }
    for (const edge of [132.67, 145.29]) {
      m.round(edge, h + 3.28, -22, 1.05, 0.67, 40.57, '#f1b776')
      m.round(edge, h + 0.32, -22, 1.11, 0.83, 41.31, enamel)
      for (let i = -2; i <= 2; i++) {
        flowers(m, edge, h + 0.79, -22 + i * 6.56, edge < 139 ? -pi / 2 : pi / 2, 5.31, '#c25233')
      }
    }
  }
}

export function thirdCollege(m: Model) {
  for (const z of cabins) {
    m.footprint(90, z, 4.65, 4.36, 2.86, '#ca5945')
    m.box(90, 1.45, z, 4.65, 2.9, 4.36, '#e4e2d4')
    m.roof(90, z, 4.99, 4.82, 2.95, 0.56, 0.12, '#ffae95')
    m.box(90, 2.92, z, 4.78, 0.19, 4.56, '#a14536')
    m.box(90, 0.18, z, 4.83, 0.37, 4.47, '#776256')
    m.box(87.65, 1.29, z - 0.8, 0.12, 2.23, 1.08, '#d3c6aa')
    m.opening(87.65, z + 0.81, 1.11, 1.11, 1.28, -pi / 2, 0, 2)
  }
  westHall(m)
  gallery(m)
  base(m, 121, -54, 50, 14)
  const entry = 4
  facade(m, 121, -47, 50, 0, thirdFaces.courtyard, entry)
  if (m.soft) courtEntry(m, 96 + (entry + 0.5) * (50 / thirdFaces.courtyard.length), -47)
  facade(m, 121, -61, 50, pi, thirdFaces.courtyard)
  base(m, 110, 10, 72, 14)
  facade(m, 110, 17, 72, 0, thirdFaces.south)
  facade(m, 110, 3, 44, pi, 'waaawwawaaaw')
  base(m, 81, -5.1, 14, 16.2)
  facade(m, 74, 1.9, 30.2, -pi / 2, thirdFaces.returning)
  facade(m, 88, -5.1, 16.2, pi / 2, 'waaw')
  facade(m, 81, -13.2, 14, pi, 'waw', 1)
  doors(m, 81, -13.34, pi, 4.2)
  if (m.soft) {
    // Two exposed ends along the east road, beyond the open frame.
    for (const z of [-54, 10]) {
      for (const u of [-3.37, 0, 3.37])
        for (let i = 0; i < 4; i++)
          m.opening(146.04, z + u, 0.94 + i * 4.03, 2.14, 2.61, pi / 2, i ? 0 : 1.07, 2)
      m.round(146, 4.78, z, 1.09, 0.61, 14.34, ivory)
    }
  }
}
