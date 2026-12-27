import { bath, clinicZ, hotWater } from '../campus/services'
import { Model, pi } from './model'
import { doors } from './doors'
import { awning } from './arcadeDecor'
import { facade, plaque, vault } from './facade'
import { enamel, amber, ivory } from './enamel'

const cream = '#eee2d0',
  brick = '#ac5446',
  red = '#843a34',
  silver = '#bcbdaf'
const west = -pi / 2

// The south elevation is visible in B08. A21 shows the flat parapet
// and a tall round-headed stair window near the west corner.
export function services(m: Model) {
  const { x, z, w, d, west: a, south: b } = bath
  m.footprint(x, z, w, d, 12.9)
  m.box(x, 6.22, z, w - 0.18, 12.44, d - 0.18, brick)
  if (m.soft) bathWalls(m)
  else {
    m.walls(x, z, w, d, 4.23, 8.2, 'bay', brick, 3.8, 2)
    m.walls(x, z, w, d, 0, 4.22, 'bay', '#a05041', 4.45, 1)
  }
  for (const [h, t, c] of [
    [0.25, 0.47, '#89776b'],
    [4.13, 0.27, cream],
    [8.28, 0.14, '#d7bc9e'],
    [12.39, 0.49, cream],
    [12.74, 0.21, '#fcf1e6'],
  ] as const)
    m.box(x, h, z, w + 0.46, t, d + 0.48, c)
  m.box(x, 12.9, z, w - 0.36, 0.17, d - 0.4, '#5b5854')
  for (const side of [-1, 1]) {
    m.box(x + side * (w / 2 - 0.14), 13.18, z, 0.32, 0.62, d, red)
    m.box(x + side * (w / 2 - 0.14), 13.51, z, 0.48, 0.11, d + 0.4, cream)
    m.box(x, 13.18, z + side * (d / 2 - 0.14), w, 0.62, 0.32, red)
    m.box(x, 13.51, z + side * (d / 2 - 0.14), w + 0.2, 0.11, 0.48, cream)
  }
  for (let i = 0; i < 10; i++) {
    const p = z - 21 + i * 4.57
    m.box(x + 5.8, 13.64, p, 1.72, 1.29, 1.7, '#b2aea0')
    m.pole(x + 5.8, 14.32, p, 0.59, 0.12, '#40464a')
  }
  // West entrance from the main lane opposite the second canteen.
  const gate = z + 6
  doors(m, a, gate, west, 5.34, 0, 3.17, 0.24)
  m.box(a - 1.18, 3.38, gate, 2.8, 0.25, 7.3, cream)
  if (m.soft) {
    m.round(a - 1.24, 3.56, gate, 3.55, 0.65, 8.21, enamel)
    plaque(m, a - 3.04, 3.92, gate, west, '学生浴室', 7.21, 1.91, '#217578')
  } else m.sign(a - 2.62, 3.81, gate, '学生浴室', 6.8, 1.15, west, '#80352b', cream)
  for (const side of [-1, 1]) {
    if (m.soft) {
      m.pole(a - 2.19, 1.74, gate + side * 3.29, 0.36, 3.48, ivory)
      m.pole(a - 2.19, 0.37, gate + side * 3.29, 0.46, 0.74, enamel)
    } else m.box(a - 2.19, 1.64, gate + side * 3.29, 0.39, 3.3, 0.39, cream)
    m.obstacles.push({ x: a - 2.19, z: gate + side * 3.29, w: 0.39, d: 0.39, h: 3.3 })
  }
  if (!m.soft)
    for (let i = 0; i <= 11; i++) {
      if (i === 7) continue
      const u = z - 23 + i * 4.18
      m.box(a - 0.15, 6.18, u, 0.32, 12.36, 0.24, '#b85b4b')
      m.box(a - 0.15, 11.91, u, 0.52, 0.19, 0.58, cream)
    }
  // Bright vertical stair shaft, raised lintel and an arch at its crown.
  const sx = x - 5.54
  m.footprint(sx, b + 0.62, 4.92, 1.52, 14.12)
  m.box(sx, 7.13, b + 0.64, 4.92, 14.26, 1.5, brick)
  m.box(sx, 14.2, b + 0.7, 5.34, 0.3, 1.86, cream)
  m.box(sx, 13.42, b + 1.51, 4.74, 0.2, 0.32, cream)
  m.wall(sx, b + 1.44, 3.25, 3.25, 8.09, 0, 'glass', cream, 3, 4)
  m.disk(sx, 11.35, b + 1.46, 1.51, '#537484')
  m.arch(sx, 11.35, b + 1.59, 1.55, 0.13, cream)
  for (const s of [-1, 1]) {
    m.box(sx + s * 1.57, 7.32, b + 1.57, 0.24, 8.14, 0.18, cream)
    m.box(sx + s * 0.51, 8.12, b + 1.6, 0.079, 9.22, 0.08, silver)
  }
  for (let i = 0; i < 6; i++) m.box(sx, 3.33 + i * 1.6, b + 1.59, 3.1, 0.1, 0.11, cream)
  doors(m, sx, b + 1.42, 0, 3.28, 0, 3.15)
  // South-facing shopfront below the bathhouse.
  const cx = x + 2.28
  doors(m, cx, b, 0, 4.62, 0, 3.08, 0.39)
  for (const s of [-1, 1]) m.wall(cx + 4.01 * s, b + 0.12, 0.59, 3.21, 2.48, 0, 'glass', cream, 3, 1, 0.4)
  m.box(cx, 3.24, b + 0.79, 11.88, 0.22, 1.88, '#f4dcc0')
  m.box(cx, 3.84, b + 1.6, 11.74, 1.11, 0.23, '#245d54')
  if (m.soft) {
    plaque(m, cx, 3.96, b + 1.88, 0, '超市', 5.56, 1.83, '#276758')
    m.round(cx, 4.41, b + 1.25, 12.4, 0.31, 1.48, ivory)
  } else m.sign(cx, 3.84, b + 1.74, '超  市', 5.4, 1.06, 0, '#245d54')
  for (let i = -11; i <= 11; i++)
    m.box(cx + i * 0.5, 2.97, b + 1.6, 0.49, 0.31, 0.21, i % 2 ? cream : '#367967')
  for (const s of [-1, 1]) {
    const k = cx + s * 5.34
    m.box(k, 0.37, b + 1.1, 1.54, 0.71, 1.01, '#985337')
    m.shrub(k, 0.95, b + 1.1, 0.89, 0.53, 0.6, '#598340', true, 0)
    m.obstacles.push({ x: k, z: b + 1.1, w: 1.54, d: 1, h: 1.4 })
  }
  const h = hotWater
  const front = h.z + h.d / 2
  m.footprint(h.x, h.z, h.w, h.d, 4.25)
  if (m.soft) waterRoom(m, front)
  else m.walls(h.x, h.z, h.w, h.d, 0, 4.21, 'bay', '#bd7356', 3.42, 1)
  m.box(h.x, 4.22, h.z, h.w + 0.43, 0.33, h.d + 0.47, cream)
  m.roof(h.x, h.z, h.w + 0.5, h.d + 0.48, 4.4, 1.2, 0, '#b34936')
  doors(m, h.x, front, 0, 4.37, 0, 3.12)
  m.box(h.x, 3.27, front + 0.57, 5.64, 0.21, 1.55, cream)
  if (m.soft) plaque(m, h.x + 1.03, 3.68, front + 1.49, 0, '开水房', 4.85, 1.59, enamel)
  else m.sign(h.x, 3.72, front + 1.39, '开水房', 4.21, 0.98, 0, '#275866')
}

// Replace the southern retail windows with a single clinic frontage.
export function clinic(m: Model) {
  const z = clinicZ
  m.box(10.01, 1.88, z, 2, 3.76, 23.93, '#eadacc')
  m.box(8.97, 0.33, z, 0.36, 0.68, 23.97, '#977e72')
  m.box(8.87, 3.68, z, 0.76, 0.66, 23.89, '#247e84')
  doors(m, 9, z, west, 3.6, 0, 2.95, 0.33)
  m.box(8.48, 3.09, z, 1.56, 0.2, 6.6, cream)
  if (m.soft) {
    plaque(m, 7.57, 3.69, z, west, '医务室', 6.22, 1.77, '#217c78', ivory)
    m.round(7.93, 5.24, z, 0.78, 2.34, 2.33, ivory)
    for (const t of [0, pi / 2]) m.round(7.49, 5.24, z, 1.66, 0.56, 0.34, '#1e9584', west, t)
    for (const s of [-1, 1]) awning(m, 8.76, 3.46, z + s * 7.76, west, 7.28, '#428d87')
  } else m.sign(7.65, 3.59, z, '医务室', 5.46, 1, west, '#247e84', '#fffdf0')
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const u = z + s * (3.9 + 3 * k)
      m.wall(8.98, u, 0.89, 2.63, 2.07, west, 'glass', cream, 3, 1, 0.7)
      m.box(8.91, 1.45, u, 0.075, 1.08, 2.64, '#9ec8c4')
      m.box(8.85, 2.01, u, 0.098, 0.08, 2.72, cream)
      m.box(8.83, 0.85, u, 0.49, 0.15, 2.89, cream)
      for (const off of [-1.32, -0.44, 0.44, 1.32]) m.box(8.84, 1.93, u + off, 0.1, 2.17, 0.068, cream)
    }
    m.box(8.79, 1.6, z + s * 2.13, 0.43, 3.2, 0.28, cream)
  }
  m.box(8.34, 3.09, z - 3.8, 1.66, 0.15, 0.15, '#3e4b53')
  m.box(7.65, 2.47, z - 3.8, 0.9, 1.13, 0.18, '#21746e')
  for (const a of [-1, 1]) {
    m.box(7.65, 2.47, z - 3.8 + a * 0.108, 0.56, 0.16, 0.06, cream)
    m.box(7.65, 2.47, z - 3.8 + a * 0.11, 0.16, 0.59, 0.06, cream)
  }
}

// Lay out openings from the two real entrances. A regular window grid
// here would run the projecting sills through the doors and corner stair.
function bathWalls(m: Model) {
  const { x, z, w, d, west: a, south: b } = bath
  m.walls(x, z, w, d, 0, 12.44, 'brick', brick, 4, 3)
  const gate = z + 6,
    blue = '#457780'
  const { round, pt, pos } = facade(m, a, gate, west)
  for (const side of [-1, 1]) {
    m.round(x, 12.73, z + (side * d) / 2, w + 1.16, 0.84, 1.36, ivory)
    m.round(x + (side * w) / 2, 12.73, z, 1.29, 0.84, d + 1, ivory)
    m.round(x + side * (w / 2 - 0.31), 13.41, z, 0.83, 0.65, d + 0.48, blue)
    for (const k of [-1, 1])
      m.round(x + side * (w / 2 - 0.32), 6.25, z + k * (d / 2 - 0.32), 1.52, 12.51, 1.52, '#ffdfa9')
  }
  for (let floor = 0; floor < 3; floor++) {
    const base = floor * 4.12 + 1.06
    for (const u of [-22, -17, -12, -7, -2, 13, 17.5, 22]) {
      m.opening(a, z + u, base, 2.25, 2.56, west, floor ? 0 : 1.11, 2)
      if (floor === 0 && (u === -17 || u === 17.5)) awning(m, a, 3.98, z + u, west, 4.12, blue)
    }
    for (let j = -4; j <= 4; j++)
      m.opening(x + w / 2, z + j * 5.22, base, 2.42, 2.57, pi / 2, floor ? 0 : 1.18, 2)
    for (let i = -1; i <= 1; i++) {
      m.opening(x + i * 5.34, z - d / 2, base, 2.57, 2.56, pi, floor ? 0 : 1.23, 2)
      if (floor) m.opening(x + 2.52 + i * 3.79, b, base, 1.97, 2.44, 0, 0, 2)
    }
  }
  round(0, 9.08, 0.33, 9.11, 10.43, 2.18, '#d4b291')
  round(0, 13.86, 0.62, 9.69, 1, 2.61, ivory)
  vault(m, a + 1.51, 14.11, gate, west, 9.38, 2.19, 7.52, 2, blue, enamel, '#63b3b3', 0.43)
  for (const side of [-1, 1]) {
    round(4.24 * side, 8.74, 1.41, 0.96, 9.94, 1.04, ivory)
    m.opening(...pos(2.07 * side, 1.44), 5.46, 2.73, 7.32, west, 0, 2)
  }
  round(0, 8.63, 1.81, 8.26, 0.42, 0.82, ivory)
  m.disk(...pt(0, 8.97, 2.29), 2.13, enamel, west)
  m.arch(...pt(0, 8.97, 2.34), 2.08, 0.186, amber, true, west)
  // A shallow enamel basin and three bubbles.
  round(0, 8.45, 2.43, 2.36, 0.8, 0.31, ivory)
  round(0, 8.79, 2.46, 2.72, 0.27, 0.36, '#9cdedb')
  for (const [u, y, r] of [
    [-0.71, 9.4, 0.41],
    [0.22, 9.97, 0.51],
    [0.83, 9.22, 0.26],
  ])
    m.oval(...pt(u, y, 2.52), r, r, r, ivory, false, 0)
}

function waterRoom(m: Model, front: number) {
  const { x, z, w, d } = hotWater
  m.walls(x, z, w, d, 0, 4.23, 'brick', '#bc694a', 4, 1)
  for (const side of [-1, 1]) {
    m.opening(x + (side * w) / 2, z, 1, 3.18, 2.71, (side * pi) / 2, 1.35, 2)
    for (let i = 0; i < 4; i++) {
      const u = x + side * (4.71 + i * 3.34)
      m.opening(u, front, 1, 2.18, 2.56, 0, 1.03, 2)
      m.opening(u, z - d / 2, 1, 2.18, 2.56, pi, 1.03, 2)
    }
    m.round(x + side * 2.71, 1.94, front + 0.02, 0.64, 3.87, 1.02, ivory)
    awning(m, x + side * 9.72, 4.04, front + 0.29, 0, 6.61, '#2b8383')
  }
  m.round(x, 3.53, front + 0.62, 6.69, 0.81, 2.11, enamel)
  // Mount the kettle beside the lettering so it reads from the short
  // lane between this entrance and No. 8.
  const centre = front + 1.89,
    a = x - 2.28
  m.disk(a, 3.78, front + 1.65, 1.246, amber)
  m.disk(a, 3.78, front + 1.752, 1.143, ivory)
  m.oval(a, 3.714, centre, 0.69, 0.562, 0.514, '#3e9591', false, 0)
  m.pole(a, 4.149, centre, 0.45, 0.14, enamel)
  m.oval(a, 4.319, centre, 0.161, 0.161, 0.161, amber, true, 0)
  m.arch(a + 0.707, 3.77, centre, 0.356, 0.099, enamel, true)
  m.round(a - 0.81, 3.863, centre, 0.87, 0.32, 0.32, '#3e9591', 0, -0.69)
  m.round(a - 1.124, 4.13, centre, 0.116, 0.433, 0.394, enamel, 0, -0.69)
}
