import { type Model, pi } from '../binhai3d/model'
import { building, town } from './layout'
import { brick, cornice, limestone, moulding, shade, steps } from './architecture'

// The street plan identifies these smaller buildings, but only partial
// side and roof views survive in M10 and M19. Heights are approximate.
function training(m: Model) {
  const { x, z, w, d } = building(town.props.find((p) => p.name === '培训中心')!)
  const h = 12.35,
    f = z + d / 2
  m.footprint(x, z, w, d, h)
  brick(m, x, z, w, d, 0, h, '#aa6049')
  for (const s of [-1, 1]) {
    const b = z + (s * d) / 2,
      face = x + (s * w) / 2
    for (let i = -5; i <= 5; i++) {
      const a = x + i * 3.114
      for (let j = 0; j < 3; j++) {
        if (!j && s > 0 && Math.abs(i) < 2) continue
        const y = j * 3.73 + 1.01
        m.opening(a, b, y, 2.32, 2.43, s > 0 ? 0 : pi, 0, 4)
        m.box(a, y + 2.55, b + s * 0.068, 2.67, 0.23, 0.22, limestone)
        m.box(a, y - 0.07, b + s * 0.069, 2.54, 0.16, 0.23, shade)
      }
      if (Math.abs(i) === 2 || Math.abs(i) === 5)
        m.box(a - Math.sign(i) * 1.46, h / 2, b, 0.32, h, 0.49, '#a14b3b')
    }
    m.wall(face, z, 0.12, d, 11.87, (s * pi) / 2, 'bay', '#b8664b', 3, 3)
    m.box(x + s * (w * 0.5 - 0.29), h / 2, z, 0.71, h, d + 0.32, limestone)
  }
  m.box(x, 0.46, z, w + 0.17, 0.81, d + 0.36, shade)
  cornice(m, x, z, w, d, h)
  m.box(x, h, z, w - 0.42, 0.21, d - 0.47, '#948a83')
  m.box(x - 6, h + 0.86, z - 1.44, 6.83, 1.86, 3.41, '#b47155')
  m.box(x - 6, h + 1.88, z - 1.44, 7.24, 0.27, 3.81, limestone)
  for (let i = -2; i <= 2; i++) m.box(x - 6, h + 0.97 + i * 0.161, z + 0.31, 4.73, 0.084, 0.071, '#67534c')
  m.wall(x, f + 0.02, 0.61, 6.72, 2.95, 0, 'entrance', '#473d36', 5)
  m.box(x, 3.84, f + 1.17, 9.26, 0.35, 2.47, limestone)
  m.sign(x, 3.78, f + 2.45, '培训中心', 3.62, 0.81, 0, '#77382d')
  for (const s of [-1, 1])
    for (const k of [3.68, 4.13]) {
      const a = x + s * k
      m.box(a, 1.91, f + 1.78, 0.37, 3.68, 0.47, limestone)
      m.obstacles.push({ x: a, z: f + 1.78, w: 0.37, d: 0.47, h: 3.67 })
    }
  steps(m, x, f + 0.12, 1, 6.81, 3)
}
function expert(m: Model) {
  const { x, z, w, d } = building(town.props.find((p) => p.name === '专家公寓')!)
  const h = 10.99,
    f = z + d / 2
  m.footprint(x, z, w, d, h)
  m.walls(x, z, w, d, 0, h, 'bay', '#bf7356', 3.32, 3)
  m.box(x, h, z, w, 0.31, d, '#afa59a')
  cornice(m, x, z, w, d, h, false)
  m.box(x, 0.43, z, w + 0.24, 0.76, d + 0.26, shade)
  // Projecting eastern stair bay.
  const a = x + w / 2 - 3.25,
    b = f + 0.79
  m.footprint(a, z, 6.51, d + 1.62, h + 1.22)
  m.box(a, h / 2 + 0.41, z, 6.51, h + 0.82, d + 1.62, '#cda780')
  for (let j = 0; j < 3; j++) {
    for (const k of [-1, 1]) {
      m.opening(a + 1.36 * k, b + 0.03, j * 3.49 + 1.12, 2.09, 2.51, 0, j === 2 ? 0.85 : 0)
      m.opening(a + 3.26, z + k * 4.52, j * 3.49 + 1.14, 1.72, 2.42, pi / 2)
    }
    m.box(a, j * 3.49 + 0.49, z, 6.86, 0.29, d + 1.97, limestone)
  }
  m.box(a, h + 0.85, z, 6.99, 0.29, d + 2.11, moulding)
  m.roof(a, z, 6.98, d + 2.04, h + 1, 1.69)
  m.box(x, 2.12, f + 0.13, 6.08, 4.07, 0.41, shade)
  m.wall(x, f + 0.35, 0.52, 4.82, 3.05, 0, 'entrance', '#513b30', 4)
  m.box(x, 3.67, f + 0.91, 6.29, 0.21, 1.89, limestone)
  m.sign(x, 3.97, f + 1.89, '专家公寓', 3.45, 0.76, 0, '#68332c')
  steps(m, x, f + 0.36, 1, 5.59, 3)
}
function westFacing(m: Model, name: string) {
  const residence = name === '留学生公寓'
  const { x, z, w, d } = building(town.props.find((p) => p.name === name)!)
  const floors = residence ? 3 : 2,
    h = floors * 3.43 + 0.99,
    a = x - w / 2
  const colour = residence ? '#ac7450' : '#a86350'
  m.footprint(x, z, w, d, h)
  brick(m, x, z, w, d, 0.14, h - 0.14, colour)
  m.box(x, 0.49, z, w + 0.36, 0.78, d + 0.39, shade)
  for (const s of [-1, 1]) {
    const b = z + (s * d) / 2,
      n = residence ? 7 : 5
    for (let i = 0; i < n; i++) {
      const u = x + ((i + 0.5 - n / 2) * w) / n
      for (let j = 0; j < floors; j++) {
        const y = 1.19 + j * 3.43
        m.opening(u, b, y, 1.83, 2.21, s > 0 ? 0 : pi, 0, 3)
        m.box(u, y - 0.12, b + s * 0.09, 2.18, 0.19, 0.25, limestone)
        m.box(u, y + 2.31, b + s * 0.08, 2.07, 0.19, 0.22, moulding)
      }
      m.box(u - w / n / 2 + 0.06, h / 2, b, 0.29, h, 0.31, '#954329')
    }
  }
  for (let j = 0; j < floors; j++)
    for (let t = -1; t <= 1; t++) {
      m.opening(a + w, z + t * 2.86, 1.19 + j * 3.43, 1.78, 2.17, pi / 2)
      if (t || j) m.opening(a, z + t * 2.86, 1.19 + j * 3.43, 1.77, 2.14, -pi / 2)
    }
  for (let j = 0; j < floors; j++) m.box(x, 0.59 + j * 3.43, z, w + 0.29, 0.19, d + 0.42, limestone)
  if (residence) {
    m.box(x, h, z, w + 0.63, 0.34, d + 0.59, '#613730')
    m.roof(x, z, w + 0.79, d + 0.78, h + 0.16, 2.63, 0.36, '#93877b', 0, true)
    for (const side of [-1, 1]) {
      const b = x + side * (w / 2 - 3.39)
      m.box(b, h + 0.17, z, 6.02, 0.36, d + 0.93, '#725343')
      m.roof(b, z, 6.02, d + 0.91, h + 0.35, 2.26, 0.32, '#93877b', 0, true)
    }
  } else {
    cornice(m, x, z, w, d, h, false)
    m.box(x, h + 0.06, z, w - 0.42, 0.142, d - 0.31, '#9d8f84')
    const b = z - d / 2 - 2.07
    m.footprint(a + 2.65, b, 5.3, 4.21, h)
    m.walls(a + 2.65, b, 5.3, 4.21, 0, h, 'bay', colour, 2.66, 2)
    m.box(a + 2.65, h, b, 5.66, 0.55, 4.41, limestone)
  }
  m.box(a - 0.14, 1.93, z, 0.41, 3.76, 3.87, limestone)
  m.wall(a - 0.36, z, 0.43, 3.27, 2.91, -pi / 2, 'entrance', '#463e34', 3)
  m.box(a - 0.88, 3.54, z, 2.09, 0.24, 4.23, moulding)
  m.sign(a - 1.96, 3.65, z, name, 3.26, 0.73, -pi / 2, '#674136')
  m.box(a - 0.74, 0.23, z, 1.04, 0.43, 3.72, shade)
  m.box(a - 1.36, 0.164, z, 0.31, 0.31, 3.73, limestone)
  m.obstacles.push({ x: a - 0.81, z, w: 1.52, d: 3.72, h: 0.43 })
}
export function west(m: Model) {
  training(m)
  expert(m)
  westFacing(m, '19 号楼')
  westFacing(m, '留学生公寓')
}
