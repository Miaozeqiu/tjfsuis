import { archSpan, classWing, courtBays } from './arcadeDecor'
import { amber, enamel, ivory } from './enamel'
import { doors } from './doors'
import { academyGable, academyPortal } from './academy'
import { clayRoof } from './kiln'
import { type Model, pi } from './model'
const white = '#ffefd7',
  light = '#e7ceba',
  red = '#b66156',
  rose = '#c67563',
  h = 15.8

// A14–16, B01–02, P19. Each range has four continuous bands of
// rectangular classroom windows. The inner end carries the vertical name.
function range(m: Model, side: number, z: number, outer = false) {
  const x = (outer ? 148 : 116) * side,
    w = outer ? 12 : 52,
    d = outer ? 59 : 12
  const long = outer ? d : w
  m.footprint(x, z, w, d, h)
  const school = m.finishMaps?.school
  const gallery = school && !outer && side < 0 && z === 69
  const recess = school ? 0.6 : 0
  m.box(x, h / 2, z, w - recess, h, d - recess, rose)
  if (!school) m.box(x, 0.32, z, w + 0.3, 0.64, d + 0.32, '#877671')
  if (school && !outer) m.box(side * 142, h / 2, z, 0.67, h, d - 0.59, rose)
  const count = outer ? 14 : 13
  const pitch = long / count
  for (const face of [-1, 1]) {
    const yaw = outer ? (face * pi) / 2 : face === 1 ? 0 : pi
    const a = x + (outer ? face * 6 : 0),
      b = school && outer && face === -side ? 92.5 : z + (outer ? 0 : face * 6)
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const yard = !outer && face === (z < 90 ? 1 : -1)
    const entrance = yard || (outer && face === -side)
    if (m.soft) classWing(m, a, b, yaw, long, entrance, side < 0 ? '#15888a' : '#ab4735')
    else if (school) {
      if (gallery && face === -1) school.northGallery(m, a, b, long, h)
      else if (outer && entrance) school.wall(a, b, yaw, 35, 9, true, true)
      else school.wall(a, b, yaw, long, count, entrance, outer)
    } else {
      m.wall(
        a + s * 0.02,
        b + c * 0.02,
        0.35,
        long,
        h - 0.35,
        yaw,
        'brick',
        yard ? rose : '#bd6153',
        long / 4.7,
        4,
      )
      for (let j = 0; j < 4; j++) {
        const y = 3.96 * j
        if (j) {
          m.box(a + s * 0.089, y, b + c * 0.089, long + 0.18, 0.24, 0.49, white, yaw)
          m.box(a + s * 0.081, y - 0.18, b + c * 0.081, long, 0.104, 0.34, '#874737', yaw)
        }
        for (let i = 0; i < count; i++) {
          const u = (i + 0.5) * pitch - long / 2
          if (!j && ((yard && Math.abs(u) < 2.71) || (outer && face === -side && Math.abs(u) < 3.5))) continue
          const wide = outer && Math.abs(u) < 7.9
          const width = wide ? 2.86 : 2.02
          const px = a + c * u,
            pz = b - s * u
          m.opening(px + s * 0.04, pz + c * 0.04, y + 0.94, width, 2.11, yaw, 0, wide ? 4 : 3)
          m.box(px + s * 0.148, y + 3.18, pz + c * 0.148, width + 0.44, 0.14, 0.35, light, yaw)
          if ((i % 3 === 1 || wide) && j === 3) {
            for (const k of [-1, 1]) {
              const r = k * (pitch / 2 - 0.2)
              m.box(px + c * r + s * 0.094, 9.88, pz - s * r + c * 0.094, 0.184, 11.44, 0.26, white, yaw)
            }
          }
          if (j > 0 && !wide && (yard || i % 3 === 0)) {
            const ax = px + c * 0.41,
              az = pz - s * 0.41
            m.box(ax + s * 0.31, y + 0.64, az + c * 0.31, 1.09, 0.63, 0.52, '#aca39b', yaw)
            m.box(ax + s * 0.58, y + 0.64, az + c * 0.58, 1.12, 0.62, 0.095, '#e5d8c6', yaw)
            m.disk(ax + s * 0.66, y + 0.64, az + c * 0.66, 0.24, '#8c8980', yaw)
          }
        }
      }
    }
    if (entrance) {
      if (!school) doors(m, a + s * 0.12, b + c * 0.12, yaw, 5.91)
      if (!m.soft) {
        m.box(a + s * 1.42, 3.49, b + c * 1.42, 7.8, 0.32, 3.07, white, yaw)
        m.box(a + s * 1.42, 3.73, b + c * 1.42, 7.54, 0.18, 2.92, '#9b4839', yaw)
        for (const k of [-1, 1])
          m.box(a + c * 3.4 * k + 2.55 * s, 1.72, b - s * 3.4 * k + 2.55 * c, 0.39, 3.46, 0.44, light, yaw)
      }
    }
    if (!school && !m.soft)
      m.box(a + s * 0.175, h - 0.21, b + c * 0.175, long + 0.4, 0.32, 0.6, '#914933', yaw)
    // Gables face the central avenue or the return road, never across the eaves.
    const ex = x + (outer ? 0 : (face * long) / 2),
      ez = z + (outer ? (face * long) / 2 : 0)
    const u = outer ? 1 : 0,
      v = outer ? 0 : 1
    const ridge = outer ? 3.08 : 2.46
    m.quad(
      school ? 'classroom-tile' : 'solid',
      [
        [ex - 6 * u, h, ez - 6 * v],
        [ex + 6 * u, h, ez + 6 * v],
        [ex, h + ridge, ez],
        [ex, h + ridge, ez],
      ],
      school ? '#b57060' : rose,
    )
    if (outer || face === -side) {
      const dir = outer ? (face === 1 ? 0 : pi) : (face * pi) / 2
      const dx = Math.sin(dir),
        dz = Math.cos(dir)
      if (!school) m.wall(ex + dx * 0.037, ez + dz * 0.037, 0.3, 12, h - 0.3, dir, 'brick', rose, 3, 4)
      if (m.soft) {
        academyGable(m, ex, ez, dir, side, !outer && z < 90, outer)
        continue
      }
      const offset = outer ? side * -2.39 : -2.7 * side
      if (school) school.gable(ex, ez, dir, offset)
      else
        for (let j = 0; j < 4; j++) {
          m.opening(
            ex + dx * 0.068 + offset * dz,
            ez + dz * 0.068 - offset * dx,
            1 + j * 3.95,
            1.85,
            2,
            dir,
            0,
            2,
          )
        }
      if (!outer && z < 90) {
        const label = side < 0 ? '一号教学楼' : '二号教学楼'
        Array.from(label).forEach((letter, j) =>
          m.sign(
            ex + dx * 0.14,
            13.79 - j * 1.32,
            ez + 2.14,
            letter,
            1.12,
            1.17,
            dir,
            '',
            school ? '#f4eee5' : '#ffde8e',
          ),
        )
      }
      if (outer) {
        const y = h + ridge / 2
        for (const i of [-1, 1]) m.box(ex + i * 3, y, ez + face * 0.32, 6.86, 0.24, 0.28, light, 0, -i * 0.47)
      }
    }
  }
  if (m.soft) {
    clayRoof(m, x, z, w + 0.47, d + 0.52, h, outer ? 3.1 : 2.5, 0, 0, outer && side < 0 ? 'slate' : undefined)
    return
  }
  if (gallery) return // The gallery includes the revised roof and terrace.
  m.roof(x, z, w + 0.47, d + 0.52, h, outer ? 3.1 : 2.5, 0, '#ffdcc2')
  // The ridge has a pale masonry cap and two small vents.
  m.box(x, h + (outer ? 3.16 : 2.56), z, outer ? 0.3 : w + 0.77, 0.26, outer ? d + 0.77 : 0.32, white)
  for (const k of [-1, 1])
    m.box(x + (outer ? 1.53 : k * 19), h + 1.95, z + (outer ? k * 23 : 1.49), 0.68, 0.81, 0.72, '#a65343')
}

// P19, P33 and W01. The arcade continues to the gable at each end.
// Slender paired piers leave the central opening clear.
function arcade(m: Model, side: number) {
  const x = 88 * side,
    yaw = (-side * pi) / 2
  const mid = 99.5
  const school = m.finishMaps?.school
  const prior = m.boxBatch
  if (school) m.boxBatch = 'academic-stone'
  for (const [from, to, top] of [
    [64, 94.84, 4.94],
    [94.84, 104.16, 6.23],
    [104.16, 121, 4.94],
  ]) {
    const z = (from + to) * 0.5,
      length = to - from,
      high = top > 5
    const lintel = high ? 1.19 : 1.54
    if (m.soft) {
      m.round(x, top - lintel / 2, z, 3.84, lintel + 0.15, length + 0.37, ivory)
      m.round(x, top + 0.12, z, 4.26, 0.42, length + 0.65, enamel)
      m.round(x, top - 0.16, z, 4.14, 0.17, length + 0.48, amber)
      continue
    }
    m.box(x, top - lintel / 2, z, 3.66, lintel, length, light)
    if (!school)
      for (const k of [-1, 1]) {
        m.wall(
          x + side * k * 1.84,
          z,
          top - lintel,
          length,
          lintel,
          (side * k * pi) / 2,
          'stone',
          '#fffbea',
          length / 6.71,
          0.47,
        )
      }
    m.box(x, top, z, 3.91, 0.17, length + 0.1, white)
    m.box(x, top + 0.11, z, 3.52, 0.11, length, '#50494a')
    m.box(x, top - lintel - 0.05, z, 3.62, 0.11, length, '#d0b294')
  }
  const piers = [
    64.5, 68.84, 73.18, 77.52, 81.86, 86.2, 90.54, 94.5, 95.8, 103.2, 104.5, 108.45, 112.46, 116.55, 120.56,
  ]
  for (const [index, z] of piers.entries()) {
    const paired = Math.abs(z - mid) < 5.12
    const height = paired ? 6.66 : 4.87
    const depth = paired ? 0.59 : 0.74
    for (const k of [-1, 1]) {
      const a = x + k * 1.46
      if (m.soft) {
        m.round(a, height / 2, z, 0.76, height, depth + 0.058, ivory)
        m.round(a, 0.359, z, 0.938, 0.718, depth + 0.19, '#e6ae79')
        m.round(a, 2.62, z, 0.91, 0.34, depth + 0.19, '#f5bd80')
        if (index && z - piers[index - 1] > 3)
          archSpan(m, a, piers[index - 1] + 0.28, z - 0.28, z - piers[index - 1] > 6 ? 4.91 : 3.39)
      } else m.box(a, height * 0.5, z, 0.69, height, depth, light)
      if (!school && !m.soft)
        m.wall(
          a + k * 0.356,
          z,
          0.32,
          depth,
          height - 0.35,
          (k * pi) / 2,
          'stone',
          '#fffdf6',
          0.17,
          height / 4.58,
        )
      if (!m.soft) {
        m.box(a, 0.185, z, 0.87, 0.37, depth + 0.18, '#a89785')
        if (paired) m.box(a, height, z, 0.76, 0.2, depth + 0.11, white)
      }
      m.obstacles.push({ x: a, z, w: 0.81, d: depth + 0.13, h: height })
    }
    m.box(x, 3.44, z, 3.55, 0.28, depth, white)
  }
  // Small lamps beneath the stone walk. The centres of the paired
  // piers are recessed and separated by the width of a paving slab.
  for (const z of [66.67, 75.35, 84.03, 92.5, 106.46, 114.51, 118.55]) {
    m.box(x, 3.27, z, 0.63, 0.105, 0.63, '#796755')
    m.box(x, 3.204, z, 0.45, 0.046, 0.45, '#fff3c0')
  }
  if (!m.soft)
    for (const z of [95.8, 103.2]) {
      for (const y of [4.92, 5.23, 5.83]) m.box(x, y, z, 3.87, 0.081, 0.69, '#a79278')
    }
  m.boxBatch = prior
  const label = side === -1 ? '天津外国语大学国际关系学院' : '国际商学院'
  if (m.soft) {
    const length = side < 0 ? 14.36 : 8.77
    const accent = side < 0 ? enamel : '#af4433'
    academyPortal(m, x, mid, yaw, side)
    m.round(x - side * 2.12, 5.96, mid, length, 2.21, 0.74, amber, yaw)
    m.round(x - side * 2.38, 5.96, mid, length - 0.29, 1.92, 0.63, accent, yaw)
    m.sign(x - side * 2.717, 5.96, mid, label, length - 1.18, 1.58, yaw, '', ivory)
    return
  }
  m.sign(
    x - side * 1.93,
    4.17,
    side < 0 ? (school ? 90.18 : 87.87) : 110.1,
    label,
    side < 0 ? (school ? 7.91 : 11.21) : 6.19,
    school ? 0.83 : 1.11,
    yaw,
    '',
    side < 0 ? '#8d2e2a' : '#2e456a',
  )
}

// Low range along Xuefu Road, separate from the taller classrooms.
function lowRange(m: Model, side: number) {
  const school = m.finishMaps?.school
  const inset = school ? 0.62 : 0
  const level = 8.28
  for (const end of [false, true]) {
    const x = (end ? 148 : 122) * side,
      w = end ? 15 : 39,
      d = end ? 16 : 11
    m.footprint(x, 147, w, d, level, end ? undefined : '#726969')
    m.box(x, level / 2, 147, w - inset, level, d - inset, '#ba6b59')
    m.box(x, 2.28, 147, w + 0.1 - inset, 4.52, d + 0.1 - inset, m.soft ? '#e4ae82' : '#8a8883')
    for (const face of [-1, 1]) {
      const yaw = face > 0 ? 0 : pi
      const edge = 147 + (face * d) / 2,
        n = end ? 3 : 9
      if (m.soft && end) courtBays(m, x, edge, yaw, w, n)
      else if (school) school.low(x, edge, yaw, w, n)
      else
        for (let i = 0; i < n; i++) {
          const u = x + w * ((i + 0.5) / n - 0.5)
          const width = (w / n) * 0.62
          for (const y of [1.1, 5.26]) m.opening(u, edge + face * 0.082, y, width, 2.23, yaw, 0, 4)
          m.box(u, 7.62, edge + face * 0.12, width + 0.45, 0.15, 0.41, white)
        }
      for (let j = 0; j <= n; j++)
        m.box(x + w * (j / n - 0.5), 2.26, edge + face * 0.17, 0.45, 4.57, 0.52, white)
      if (end) {
        if (school) school.low(x + face * w * 0.5, 147, face * pi * 0.5, d, 3)
        else
          for (let j = -1; j < 2; j++) {
            const a = x + face * w * 0.5
            for (const y of [1.1, 5.26])
              m.opening(a + face * 0.076, 147 + 4.8 * j, y, 2.77, 2.2, (face * pi) / 2, 0, 4)
          }
      }
    }
    m.box(x, 4.46, 147, w + 0.4, 0.27, d + 0.57, light)
    m.box(x, 8.29, 147, w + 0.5, 0.18, d + 0.4, white)
    if (end) m.roof(x, 147, 15.51, 16.45, 8.39, 3.21, 0.49, '#ffdfac')
    else if (m.soft) {
      clayRoof(m, x, 147, w + 0.51, d + 0.59, 8.37, 2.09, 0, 0.28, side > 0 ? 'slate' : undefined)
    } else {
      m.box(x, 8.49, 147, w + 0.42, 0.34, d + 0.33, '#715556')
      m.box(x, 8.68, 147, w - 0.62, 0.12, d - 0.55, '#776966')
      for (let i = -5; i <= 5; i++) m.box(x + i * 3.36, 8.78, 147, 0.05, 0.08, d - 0.59, '#60595b')
    }
  }
}

export function teaching(m: Model, side: number) {
  range(m, side, 69)
  range(m, side, 116)
  range(m, side, 93, true)
  arcade(m, side)
  lowRange(m, side)
}

// B01, B02, B10 and M04. The street edge curves around a solid sector.
// The two straight backs face the arcade and the small service court.
export function roundWing(m: Model, side: number) {
  const point = (i: number, r: number, y: number): [number, number, number] => {
    const a = (pi * i) / 18
    return [side * (103 - (26 + r) * Math.cos(a)), y, 126 + (21 + r) * Math.sin(a)]
  }
  const school = m.finishMaps?.school
  const deck = 'teaching-deck'
  const centre: [number, number, number] = [side * 103, 8.38, 126]
  const lip = 1.55
  for (let i = 0; i < 9; i++) {
    function band(r: number, y: number, er: number, ey: number, color: string, key = 'solid') {
      m.quad(key, [point(i, r, y), point(i + 1, r, y), point(i + 1, er, ey), point(i, er, ey)], color)
    }
    if (school) {
      // A flat roof under the raised parapet and the shallow terracotta skirt.
      const left = point(i, lip, 8.38),
        right = point(i + 1, lip, 8.38)
      m.quad(deck, [left, right, centre, centre], side < 0 ? '#827b73' : '#615e60')
      band(lip, 8.38, lip, 9.28, '#74433a', deck)
      band(lip, 9.28, lip + 0.21, 9.28, '#d9c5b2', deck)
      band(lip + 0.21, 9.28, 6.23, 8.16, '#cc6443', deck)
      band(6.23, 8.16, 6.23, 7.96, '#96442e', deck)
      band(6.23, 7.96, 5.52, 7.96, white, deck)
      // Fill behind the rotated facade footprints. These overlapping
      // rectangles feed the walk grid, the minimap and the sky probes.
      const [inner, , end] = point(i + 1, 0, 0)
      const width = 103 - Math.abs(inner)
      if (width > 0.01)
        m.footprint(side * (103 - width / 2), (126 + end) / 2, width, end - 126, 8.38, '#756e69')
    } else {
      band(-5.57, 0, -5.57, 8.38, '#c27359')
      band(-5.6, 8.38, 4.1, 8.38, '#685c59')
      band(-5.65, 8.4, -5.65, 8.64, '#674e4a')
      band(-5.65, 8.63, -5.37, 8.63, light)
      band(3.41, 8.38, 3.41, 8.99, '#824338')
      band(3.36, 9.02, 6.23, 8.19, '#ffdaab', 'roof')
      band(6.23, 8.19, 6.23, 7.96, '#c56340')
      band(6.23, 7.96, 5.52, 7.96, '#d2814d')
      band(5.52, 0, 5.52, 4.41, m.soft ? '#e5b081' : '#727e80')
      band(5.52, 4.4, 5.52, 7.99, '#b95f50')
    }
    const [a, , b] = point(i, 5.52, 0),
      [c, , d] = point(i + 1, 5.52, 0)
    const yaw = -side * Math.atan2(d - b, Math.abs(c - a)),
      x = (a + c) / 2,
      z = (b + d) / 2
    const span = Math.hypot(c - a, d - b),
      nx = Math.sin(yaw),
      nz = Math.cos(yaw)
    m.box(x + nx * 0.06, 4.44, z + nz * 0.06, span + 0.1, 0.26, 0.51, white, yaw)
    m.box(x, 7.85, z, span + 0.04, 0.19, 0.39, light, yaw)
    if (school) school.low(x, z, yaw, span + 0.026, 1, true)
    else if (m.soft) {
      m.opening(x + 0.067 * nx, z + 0.067 * nz, 4.99, 2.22, 2.31, yaw, 0, 2)
      m.opening(x + 0.067 * nx, z + 0.067 * nz, 0.96, 2.58, 2.96, yaw, 1.29, 2)
      const [u, , v] = point(i, -5.57, 0)
      const [p, , q] = point(i + 1, -5.57, 0)
      const angle = pi - side * Math.atan2(q - v, Math.abs(p - u))
      courtBays(m, (u + p) / 2, (v + q) / 2, angle, Math.hypot(q - v, p - u), 1)
    } else {
      m.opening(x + 0.052 * nx, z + 0.052 * nz, 5.21, span * 0.74, 2.12, yaw, 0, 5)
      m.opening(x + 0.052 * nx, z + 0.052 * nz, 1.18, span * 0.79, 2.29, yaw, 0, 5)
    }
    m.box(a + nx * 0.22, 2.23, b + nz * 0.22, 0.49, 4.45, 0.54, white, yaw)
    m.box(a + nx * 0.23, 0.29, b + nz * 0.23, 0.74, 0.58, 0.84, light, yaw)
    const [cx, , cz] = point(i + 0.5, 0, 0)
    m.footprint(cx, cz, span, 11.1, 8.37, '#715953', yaw)
  }
  if (school) {
    // B02 shows paired rows of windows on the court side. Estimate bay
    // spacing from the adjacent low range where the rear is obscured.
    const back = (x: number, z: number, yaw: number, length: number, bays: number) => {
      school.low(x, z, yaw, length, bays)
      m.box(x, 4.44, z, length, 0.22, 0.37, white, yaw)
      m.box(x, 8.29, z, length, 0.19, 0.39, light, yaw)
      m.box(x, 8.54, z, length, 0.34, 0.22, '#815854', yaw)
      m.box(x, 8.73, z, length + 0.08, 0.065, 0.31, '#d6cbbd', yaw)
    }
    back(side * 87.24, 126, pi, 31.52, 7)
    back(side * 103, 133.75, (side * pi) / 2, 15.5, 3)
    // The L-shaped roof strip and the higher rim run into the curved eave.
    const [u, , v] = point(1, lip, 0)
    const [a, , b] = point(8, lip, 0)
    const previous = m.boxBatch
    m.boxBatch = deck
    for (const [height, thick, width, tint] of [
      [8.78, 0.8, 0.18, '#684444'],
      [9.21, 0.08, 0.25, '#b59f92'],
    ] as const) {
      m.box((u + a) / 2, height, v, Math.abs(a - u) + width, thick, width, tint)
      m.box(a, height, (v + b) / 2, width, thick, b - v, tint)
    }
    m.boxBatch = previous
    for (const end of [0, 9]) {
      m.quad(
        deck,
        [point(end, lip, 8.28), point(end, 6.23, 7.96), point(end, 6.23, 8.16), point(end, lip, 9.28)],
        '#9b4c3b',
      )
    }
    return
  }
  m.box(side * 77, 4.16, 125.86, 11.12, 8.34, 0.38, red)
  if (m.soft) {
    courtBays(m, side * 77, 125.67, pi, 11.12, 3)
    courtBays(m, side * 103.195, 147, (side * pi) / 2, 11.21, 3)
  } else m.box(side * 77, 8.49, 125.86, 11.19, 0.29, 0.43, white)
  m.box(side * 103, 4.16, 147, 0.39, 8.34, 11.21, red)
}
