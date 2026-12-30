import { canteen } from './canteen'
import { dining, type Restaurant } from '../campus/dining'
import { type Model, pi } from './model'
import { doors } from './doors'

const tile = '#8c3533',
  warm = '#c36d52',
  brick = '#a14739',
  ivory = '#f7e5c8',
  ash = '#ae8872'
const east = -15,
  west = -61,
  width = east - west,
  center = (east + west) / 2,
  half = 9.15

function roof(m: Model, z: number, h: number, first: boolean) {
  const high = h + 4.9
  const top = 1.94
  for (const s of [-1, 1]) {
    // Narrow, dark central strip between two planes of red tiles.
    m.quad(
      m.finishMaps?.dining ? 'hall-roof' : 'roof',
      [
        [center - s * 23.21, h, z + s * 9.37],
        [center + s * 23.21, h, z + s * 9.37],
        [center + s * 23.21, high, z + s * top],
        [center - s * 23.21, high, z + s * top],
      ],
      first ? '#ffdfcc' : '#cd9ab0',
      6,
      1.36,
    )
    m.box(center, h - 0.046, z + s * 9.38, 46.64, 0.2, 0.25, tile)
    m.box(center, high, z + s * top, 46.77, 0.17, 0.18, tile)
    if (first && s === 1 && m.finishMaps?.dining) continue
    const x = center + s * 23.22
    m.quad(
      m.finishMaps?.dining ? 'classroom-tile' : 'brick',
      [
        [x, h - 0.15, z + s * 9.39],
        [x, h - 0.15, z - s * 9.39],
        [x, high, z - s * top],
        [x, high, z + s * top],
      ],
      m.finishMaps?.dining ? '#ac5550' : '#de8270',
      5,
      1.66,
    )
    for (const dir of [-1, 1]) m.box(x, h + 2.43, z + dir * 5.66, 0.45, 0.24, 9.11, tile, 0, 0, dir * 0.583)
    m.box(x, high, z, 0.44, 0.24, 4.1, tile)
  }
  m.box(center, high - 0.116, z, width + 0.46, 0.26, 3.97, '#534a4b')
  if (!m.finishMaps?.dining)
    for (let j = 0; j < 7; j++) {
      const x = west + 3 + j * 6.34
      m.box(x, high + 0.33, z, 1.36, 0.69, 1.14, '#76635a')
      m.box(x, high + 0.7, z, 1.59, 0.12, 1.31, '#b99b81')
    }
  if (first && m.finishMaps?.dining) return
  const end = east + 0.26
  if (first || m.finishMaps?.dining) {
    m.box(end, high - 0.86, z, 0.35, 3.23, 0.29, ash)
    for (const s of [-1, 1]) {
      m.box(end + 0.13, high - 1.09, z + s * 0.135, 0.26, 3.49, 0.086, ivory)
      m.box(end + 0.085, high - 0.67, z + s * 1.13, 0.18, 0.44, 0.43, ivory)
    }
    for (const y of [-2.4, -2.27, -2.14]) m.box(end + 0.15, high + y, z, 0.27, 0.061, 0.55, ivory)
  } else {
    m.opening(end, z, high - 3.86, 3.44, 2.59, pi / 2, 1.23, 5)
    for (const s of [-1, 1]) m.opening(end, z + s * 2.56, high - 3.94, 1.01, 1.62, pi / 2, 0, 2)
  }
}

function front(m: Model, hall: Restaurant, h: number) {
  const { name, z } = hall
  const x = east + 1.05
  m.footprint(east + 0.55, z, 1.14, 6.38, h)
  if (hall.levels === 2 && m.finishMaps?.dining) {
    // The two posts are now inside the glazed porch.
    for (const s of [-1, 1]) m.obstacles.push({ x: x + 2.01, z: z + s * 3.09, w: 0.48, d: 0.54, h: 3.16 })
    return
  }
  if (!m.finishMaps?.dining) {
    const wall = east + 0.06
    for (const s of [-1, 1]) {
      // Counts from P10. The four recesses sit above the tall openings.
      for (let j = 0; j < 4; j++) {
        const v = z + s * (3.46 + j * 0.978)
        m.opening(wall, v, 1.08, 0.526, h - 2.89, pi / 2, 0, 1)
        m.box(wall + 0.024, h - 1.14, v, 0.069, 0.37, 0.51, '#773328')
        for (const t of [-1, 1]) m.box(wall + 0.065, h - 1.14, v + t * 0.28, 0.105, 0.42, 0.059, brick)
        m.box(wall + 0.117, 3.86, v, 0.18, 0.136, 0.56, '#522e30')
      }
      m.box(wall + 0.07, 2.08, z + 7.94 * s, 0.21, 4.14, 0.53, warm)
      m.box(wall + 0.08, 0.48, z + 7.94 * s, 0.22, 0.95, 2.38, ash)
    }
    m.box(east + 0.54, h / 2, z, 1.16, h, 6.38, brick)
  }
  m.box(x, h + 0.09, z, 1.17, 0.21, 6.77, '#e8d3be')
  m.box(x, h - 0.235, z, 1.02, 0.42, 6.55, '#782a29')
  m.box(x + 0.13, h - 1.03, z, 0.22, 0.058, 6.49, ivory)
  for (const s of [-1, 1]) {
    m.box(x + 0.13, h - 2.09, z + 1.72 * s, 0.22, 2.94, 0.068, ivory)
    m.box(x + 0.16, h - 1.28, z + 1.38 * s, 0.232, 0.18, 0.17, ivory)
  }
  if (!m.finishMaps?.dining) {
    m.opening(x + 0.11, z, 4.11, 2.46, h - 5.55, pi / 2, 1.16, 2)
    // Pale, branching glazing bars under the upper arch.
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const span = j === 3 ? 0.7 : 1.11
        m.box(
          x + 0.218,
          4.55 + j * 0.503,
          z + span * 0.5 * s,
          0.059,
          0.057,
          span * 1.101,
          ivory,
          0,
          0,
          -s * 0.454,
        )
      }
    m.box(x + 0.24, 5.46, z, 0.095, 2.36, 0.081, ivory)
    m.arch(x + 0.22, h - 2.58, z, 1.24, 0.045, ivory, false, pi / 2)
    doors(m, x + 0.15, z, pi / 2, 5.58, 0, 3.07)
  }
  m.box(x + 1.17, 3.29, z, 2.56, 0.33, 6.86, ash)
  m.box(x + 1.17, 3.52, z, 2.69, 0.21, 7.15, ivory)
  for (const s of [-1, 1]) {
    const a = x + 2.01,
      b = z + s * 3.09
    m.box(a, 1.61, b, 0.36, 3.21, 0.41, warm)
    m.box(a + 0.18, 1.84, b, 0.06, 2.23, 0.21, ivory)
    m.box(a, 0.37, b, 0.5, 0.72, 0.53, ash)
    m.obstacles.push({ x: a, z: b, w: 0.48, d: 0.54, h: 3.16 })
  }
  m.box(x + 2.43, 4.03, z, 0.21, 1.2, 6.22, ivory)
  m.sign(x + 2.56, 4.06, z, '学生' + name, 5.95, 1.19, pi / 2, '#f2e4d2', '#97362b')
}

function stair(m: Model, { z, side: s }: Restaurant, h: number) {
  const x = -16.21,
    t = z + s * 12.65,
    w = 5.07,
    top = h + 1.25
  // The tower stands apart, connected by a glazed landing.
  const bridge = z + s * 9.57
  m.footprint(x, t, w, w, top + 4.38)
  m.footprint(x, bridge, 4.2, 1.41, h - 1.1)
  const photo = m.finishMaps?.dining
  if (!photo) {
    m.box(x, (h - 1.1) * 0.5, bridge, 4.23, h - 1.1, 1.47, brick)
    m.wall(x + 2.147, bridge, h - 3.08, 1.48, 1.62, pi / 2, 'glass', ivory, 2)
    m.box(x, h - 1.23, bridge, 4.6, 0.14, 1.61, ash)
    m.box(x, top / 2, t, w, top, w, brick)
  } else m.box(x, top / 2, t, w - 0.8, top, w - 0.8, brick)
  for (let i = 0; i < 4; i++) {
    const dir = (i * pi) / 2,
      dx = Math.sin(dir),
      dz = Math.cos(dir)
    const box = (u: number, y: number, v: number, a: number, b: number, c: number, col: string, roll = 0) =>
      m.box(x + u * dz + dx * v, y, t - u * dx + v * dz, a, b, c, col, dir, roll)
    const f = w / 2
    for (const k of [-1, 1]) {
      box(k * 1.48, top / 2, f, 0.27, top, 0.42, '#ae5143')
      box(k * 2.11, top * 0.4, f, 0.76, top * 0.82, 0.39, brick)
      box(k * 2.11, top * 0.81, f, 0.85, 0.19, 0.47, tile)
      box(k * 2.11, top - 2.61, f + 0.209, 0.24, 0.26, 0.07, ivory)
      if (!photo || i % 2 === 0) box(k * 1.28, top + 1.11, 1.37, 0.28, 2.37, 0.28, tile)
      box(0, top - 1.19 + 0.64 * k, f + 0.099, 1.38, 0.064, 0.06, ivory)
      box(0.64 * k, top - 1.19, f + 0.099, 0.063, 1.34, 0.063, ivory)
      for (const b of [-1, 1]) {
        box(0.266 * k, top - 1.19 + 0.266 * b, f + 0.114, 0.774, 0.052, 0.067, ivory, (-b * k * pi) / 4)
        box(1.02 * k, top - 1.19 + 0.6 * b, f + 0.12, 0.124, 0.12, 0.053, ivory)
      }
    }
    photo?.tower(x + dx * f, t + dz * f, dir, top, i !== 2 || s === 1)
    if (i !== 2 || s === 1) {
      if (!photo) m.opening(x + dx * (f + 0.04), t + dz * (f + 0.04), 1.04, 0.67, top - 4.45, dir, 0, 1)
      for (let j = 0; j < 2; j++) box(0, top - 3 + j * 0.135, f + 0.117, 0.9, 0.075, 0.12, ivory)
    }
    box(0, top - 0.11, f, 0.22 + w, 0.21, 0.18, tile)
    box(0, top + 0.17, 1.45, 2.94, 0.19, 0.18, ash)
    box(0, top + 1.81, 1.45, 3.16, 0.14, 0.23, tile)
  }
  if (photo) photo.spire(m, x, t, top)
  else m.roof(x, t, 3.47, 3.47, top + 1.89, 2.04, 0.49, '#eacabc')
  m.pole(x, top + 4.15, t, 0.053, 0.56, ivory)
}

function westWing(m: Model, hall: Restaurant, h: number) {
  const { z } = hall
  const x = west - 4.48,
    high = h + 0.8
  m.footprint(x, z, 9, 19.31, high)
  const photo = m.finishMaps?.dining
  const inset = photo ? 0.32 : 0
  m.box(x + inset * 0.5, high / 2, z, 9 - inset, high, 19.31, '#b65342')
  m.box(x, high, z, 9.32, 0.25, 19.63, ash)
  m.box(x, high + 0.096, z, 8.74, 0.18, 18.87, '#534d4c')
  for (const s of [-1, 1]) {
    const side = z + s * 9.66
    m.box(x, high + 0.33, side, 9.22, 0.72, 0.23, brick)
    m.box(x + 4.42 * s, high + 0.33, z, 0.24, 0.72, 19.31, brick)
    for (const j of [-1, 1]) m.opening(x + j * 1.87, side, high - 3.84, 0.98, 1.37, s === 1 ? 0 : pi, 0, 2)
    m.box(x + 1.4, 0.5 * high, side, 0.23, high, 0.24, ivory)
    m.box(x - 3.64, high * 0.59, side, 0.18, high * 0.82, 0.3, tile)
  }
  if (photo) return photo.service(z, h)
  for (const j of [-2, -1, 0, 1, 2]) {
    for (const y of [1.65, h - 3.19]) m.opening(x - 4.54, z + j * 2.52, y, 1.67, 1.68, -pi / 2, 0, 2)
  }
}

export function diningHalls(m: Model) {
  for (const hall of dining) {
    const { z, levels } = hall
    const first = levels === 2
    const h = first ? 8.74 : 8.97
    m.footprint(center, z, width, 2 * half, h + 4.9)
    if (m.soft) {
      canteen(m, hall, h)
      continue
    }
    const photo = m.finishMaps?.dining
    const prev = m.boxBatch
    if (photo) {
      m.boxBatch = 'dining-trim'
      photo.hall(m, hall, h)
    } else {
      m.box(center, h / 2, z, width, h, half * 2, brick)
      for (const s of [-1, 1]) {
        const face = z + s * half
        const dir = s === 1 ? 0 : pi
        m.wall(center, face + s * 0.02, 0, width, h, dir, 'brick', '#cd8478', 13, 3)
        m.box(center, 0.41, face, width, 0.82, 0.31, '#946557')
        for (const y of [1.03, 5.41]) {
          for (let i = 0; i < 9; i++) {
            const x = center + (i - 4) * 5
            m.opening(x, face + s * 0.092, y, 4.44, y > 4 ? 2.34 : 2.19, dir, 0, 5)
            m.box(x - 2.46, y + 1.16, face, 0.29, 2.71, 0.44, brick)
          }
          m.box(center, y - 0.08, face, width - 0.58, 0.14, 0.49, ash)
          m.box(center, y + 2.37, face, width - 0.62, 0.18, 0.55, tile)
        }
        m.box(center, h - 0.59, face, width + 0.1, 0.26, 0.44, ivory)
        if (!first) {
          // Glazing under the rear eaves indicates the extra floor without
          // raising the second hall a full storey above its neighbour.
          for (const j of [-1, 0, 1]) {
            const x = center + j * 6.75
            m.box(x, 9.09, z + s * 5.76, 5.5, 2.74, 2.81, brick)
            m.opening(x, z + s * 7.2, 9.02, 4.89, 1.25, dir, 0, 5)
            m.box(x, 10.51, z + s * 5.62, 5.86, 0.21, 3.69, tile)
          }
        }
      }
    }
    roof(m, z, h, first)
    front(m, hall, h)
    stair(m, hall, h)
    westWing(m, hall, h)
    m.boxBatch = prev
  }
}
