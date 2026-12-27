import { type Model, pi } from '../binhai3d/model'
import { plaque, porchGable, vault } from '../binhai3d/facade'
import { flowers } from '../binhai3d/arcadeDecor'
import { town, building } from './layout'
import { residence, residenceNumber } from '../campus/cityResidences'
import { brick, cornice, limestone, moulding, pediment, shade, steps, stoneArch } from './architecture'
import { height } from './surface'

function door(m: Model, x: number, f: number, n: number) {
  m.box(x, 2.12, f + 0.11, 5.98, 3.96, 0.31, '#66514b')
  m.wall(x, f + 0.29, 0.56, 5.53, 3.06, 0, 'entrance', '#493c33', 4)
  for (const i of [-2, -1, 0, 1, 2]) m.box(x + i * 1.34, 2.09, f + 0.38, 0.091, 3.12, 0.134, limestone)
  m.box(x, 3.83, f + 0.94, 7.27, 0.23, 2.41, limestone)
  const name = '第' + n + '学生公寓'
  if (m.soft) {
    // Give the two pairs of similar walk-up views (2/4 and 3/5) distinct
    // eaves, leaving the original masonry, window bays and rooflines intact.
    const lintel = f + 2.145
    // Stop the raised fascia at the front of the slab, clear of the
    // upstairs sills and the outdoor AC units on the back wall.
    if (n === 4) {
      porchGable(m, x, 3.925, lintel, 7.22, 0.63, 0.82, '#9e4c3c', moulding)
    } else if (n === 5) {
      vault(m, x, 3.92, f + 1.81, 0, 7.02, 0.62, 0.61, 1, '#a35541', limestone, '#a35541', 0.24, 0.32)
    } else {
      m.round(x, 3.98, f + 1.01, 7.39, 0.123, 2.35, moulding)
    }
    for (const s of [-1, 1]) {
      const u = x + s * 3.23,
        v = f + 1.61
      m.round(u, 3.664, v, 0.54, 0.178, 0.54, limestone)
      if (n === 2) flowers(m, x + s * 2.71, 4.35, f + 1.51, 0, 1.37, '#a45d46')
      if (n === 3) {
        // A pendant on each side of the steps, hung from the soffit.
        const lamp = x + s * 2.528
        m.pole(lamp, 3.584, v, 0.049, 0.309, '#4e4943')
        m.round(lamp, 3.397, v, 0.446, 0.119, 0.446, '#55483d')
        m.round(lamp, 3.112, v, 0.328, 0.497, 0.328, '#ffdda0')
        m.round(lamp, 2.863, v, 0.366, 0.083, 0.366, '#55483d')
      }
    }
    plaque(m, x, 3.891, lintel + 0.084, 0, name, 3.71, 0.806, '#733a31', '#c4945c')
  } else {
    m.sign(x, 3.94, f + 2.16, name, 3.19, 0.64, 0, '#773c34', moulding)
  }
  steps(m, x, f + 0.28, 1, 6.24, 3)
  for (const s of [-1, 1]) {
    const u = x + s * 3.23,
      v = f + 1.61
    // The projecting stair bay at No. 6 reaches the lower road shoulder.
    // Sink each plinth into the slope without moving the canopy or steps.
    const ground = height(u, v)
    const plinth = ground < 0.1
    if (plinth) {
      const base = ground - 0.04
      m.round(u, (0.26 + base) / 2, v, 0.408, 0.26 - base, 0.408, shade)
      m.round(u, 0.269, v, 0.43, 0.055, 0.43, limestone)
    }
    const bottom = plinth ? 0.25 : 0.1
    m.box(u, (3.84 + bottom) / 2, v, 0.34, 3.84 - bottom, 0.34, limestone)
    const width = plinth ? 0.43 : 0.34
    m.obstacles.push({ x: u, z: v, w: width, d: width, h: 3.84 })
  }
}
function cooler(m: Model, x: number, z: number, y: number, s: number) {
  m.box(x, y, z, 0.93, 0.64, 0.45, '#ddd9c9')
  m.disk(x + s * 0.08, y, z + s * 0.195, 0.222, '#686863')
  for (let i = -2; i <= 2; i++) m.box(x, y + i * 0.075, z + s * 0.248, 0.88, 0.021, 0.02, '#aca798')
}
// Broad white frames and the arched line of windows above the stone base
// visible behind the athletics podium in M26/M28.
function highRise(m: Model, x: number, z: number, w: number, d: number, h: number) {
  for (const s of [-1, 1]) {
    const yaw = s === 1 ? 0 : pi
    const bays = Math.round(w / 3.77),
      step = w / bays,
      f = z + (s * d) / 2
    for (let i = 0; i < bays; i++) {
      const a = x + step * (i + 0.5 - bays / 2)
      for (let j = 0; j < 13; j++) {
        const level = 4.27 + j * 2.92
        m.opening(a, f, level, step - 0.77, 2.26, yaw, j ? 0 : 0.62, 4)
        if ((i + j * 3) % 5 === 1) cooler(m, a + step * 0.39, f + s * 0.24, level + 0.53, s)
      }
      if (Math.abs(a - x) > 3.81 || s === -1) m.opening(a, f, 0.69, step * 0.62, 2.36, yaw)
      m.box(a - step * 0.5, 22.73, f + s * 0.091, 0.17, h - 4.41, 0.253, limestone)
    }
    const sideCount = Math.round(d / 3.67),
      span = d / sideCount
    const face = x + (s * w) / 2
    for (let i = 0; i < sideCount; i++) {
      const a = z + span * (i + 0.5 - sideCount / 2)
      for (let j = 0; j < 13; j++) {
        const y = 4.27 + j * 2.92
        m.opening(face, a, y, span - 0.49, 2.26, (s * pi) / 2, j ? 0 : 0.52, 4)
        if ((i * 3 + j) % 4 === 0) {
          m.box(face + s * 0.243, y + 0.41, a + span * 0.36, 0.41, 0.52, 0.83, '#ccc6bf')
          m.disk(face + s * 0.44, y + 0.41, a + span * 0.36, 0.165, '#747370', pi / 2)
        }
      }
      m.opening(face, a, 0.69, span * 0.62, 2.36, (s * pi) / 2)
      m.box(face + s * 0.105, 22.73, a - span * 0.5, 0.259, h - 4.41, 0.17, moulding)
    }
    m.box(face + s * 0.08, 3.87, z, 0.38, 0.37, d + 0.35, limestone)
  }
  m.box(x, h + 0.97, z, 7.26, 2.46, 6.25, '#b9755b')
  m.box(x, h + 2.28, z, 7.69, 0.23, 6.59, moulding)
}
// The residents' photo M48 shows a light stair bay framed in stone,
// an arched sixth floor and a triangular pediment over the entrance.
function sixth(m: Model, x: number, z: number, w: number, d: number, h: number) {
  const f = z + d / 2
  m.box(x, h / 2, f + 0.43, 8.84, h, 0.96, '#e3ccaf')
  for (let j = 0; j < 5; j++) {
    const y = 4.41 + j * 3.12
    for (let i = -1; i <= 1; i++) m.opening(x + i * 2.33, f + 0.93, y, 2.03, 2.41, 0, 0, 3)
  }
  for (const s of [-1, 1]) {
    m.box(x + 4.03 * s, h / 2, f + 0.69, 0.97, h, 1.17, '#ceae8f')
    for (let j = 0; j < 36; j++) m.box(x + 4.03 * s, j * 0.54 + 0.32, f + 1.26, 1.04, 0.46, 0.18, limestone)
    for (let i = 0; i < 5; i++) {
      const a = x + s * (6.14 + 3.16 * i)
      for (let j = 0; j < 5; j++) {
        const y = j * 3.14 + 1.12
        m.opening(a, f, y, 2.14, 1.81, 0)
        m.box(a, y + 1.97, f + 0.062, 0.32, 0.34, 0.2, limestone)
        if ((j + i) % 3 === 1) cooler(m, a + 0.91, f + 0.22, y + 0.33, 1)
      }
      stoneArch(m, a, f, 16.57, 2.17, 2.45, 1)
      m.box(a + 1.48 * s, 9.81, f + 0.164, 0.41, 12.49, 0.36, '#a15542')
      for (let k = 0; k < 23; k++) m.box(a + s * 1.48, k * 0.54 + 3.93, f + 0.31, 0.55, 0.46, 0.19, '#b66345')
      m.box(a + 1.48 * s, 17.72, f + 0.12, 0.49, 3.25, 0.4, limestone)
    }
    m.wall(x + (s * w) / 2, z, 0, d, 19.4, (s * pi) / 2, 'bay', '#b46b50', 4, 6)
  }
  m.box(x, 15.93, z, w + 0.68, 0.42, d + 0.74, moulding)
  m.wall(x, z - d / 2 - 0.03, 0.22, w, 19.19, pi, 'residence', '#bd7155', 13, 6)
  m.box(x, h + 0.38, f - 0.45, 9.28, 1.12, 4, limestone)
  pediment(m, x, f + 1.65, h + 0.91, 11.73, 2.67, 1, '#b76646')
  m.disk(x, h + 1.92, f + 1.87, 0.58, '#5d5446')
  m.arch(x, h + 1.92, f + 1.94, 0.63, 0.1, limestone, true)
  m.roof(x, f - 1.51, 12.02, 6.1, h + 0.91, 2.42)
  m.roof(x, z, w + 0.52, d + 0.62, h, 2.08)
}
// Both views use a flat roof with vent banks on the long west blocks.
// Set the membrane above the cornice slab and finish the raised edge on all four sides.
function flatRoof(m: Model, x: number, z: number, w: number, d: number, h: number, long: boolean) {
  const a = w / 2, b = d / 2, y = h + 0.107
  m.quad('panelRoof', [
    [x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b],
  ], '#abb1b1', w / 12)
  for (const s of [-1, 1]) {
    const u = x + s * (a - 0.083), v = z + s * (b - 0.083)
    m.box(u, h + 0.23, z, 0.27, 0.35, d + 0.1, shade)
    m.box(x, h + 0.23, v, w - 0.41, 0.35, 0.27, shade)
    m.box(u, h + 0.44, z, 0.37, 0.093, d + 0.21, limestone)
    m.box(x, h + 0.44, v, w - 0.49, 0.093, 0.37, limestone)
  }
  const bays = Math.ceil(d / 6.5)
  for (let i = 1; i < bays; i++)
    m.box(x, y + 0.013, z - b + d * i / bays, w - 0.43, 0.045, 0.073, '#86878a')
  if (!long) return
  for (const t of [-0.31, 0, 0.31]) {
    const v = z + t * d
    m.box(x, y + 0.13, v, 4.52, 0.26, 2.37, '#87766d')
    m.box(x, y + 0.53, v, 4.26, 0.66, 2.12, '#52545a')
    for (const side of [-1, 1]) {
      m.box(x + 2.09 * side, y + 0.56, v, 0.19, 0.66, 2.21, shade)
      for (let i = 0; i < 3; i++)
        m.box(x, y + 0.319 + i * 0.19, v + 1.072 * side, 4.07, 0.065, 0.1, '#ad9c84')
    }
    m.box(x, y + 0.92, v, 4.61, 0.17, 2.46, limestone)
  }
}
export function dormitories(m: Model) {
  for (const p of town.props.filter((p) => p.kind === 'dorm')) {
    const n = residenceNumber(p.name)
    const { x, z, w, d } = building(p)
    const { floors, tint } = residence[n - 1]
    const tall = floors === 14
    const h = tall ? 42.42 : n === 6 ? 19.94 : 3.31 * floors + 1.01
    m.footprint(x, z, w, d, h)
    if (tall || n === 6) {
      m.walls(x, z, w, d, 0, 3.61, 'stone', '#efe1c5', 6, 1.25)
      brick(m, x, z, w, d, 3.61, h - 3.61, tint)
      m.box(x, 3.72, z, w + 0.54, 0.39, d + 0.54, limestone)
      if (tall) highRise(m, x, z, w, d, h)
      else sixth(m, x, z, w, d, h)
    } else {
      m.walls(x, z, w, d, 0, h, 'residence', tint, 3.48, floors)
      if (n === 1) m.roof(x, z, w + 0.25, d + 0.31, h, 1.92)
      for (const sign of [-1, 1]) {
        const a = x + sign * (w / 2 - 0.24)
        m.box(a, h / 2, z + d / 2, 0.39, h, 0.32, limestone)
        m.box(a, h / 2, z - d / 2, 0.39, h, 0.32, limestone)
      }
    }
    m.box(x, h - 0.11, z, w, 0.25, d, '#aba399')
    cornice(m, x, z, w, d, h)
    if (m.soft && n !== 1 && n !== 6) flatRoof(m, x, z, w, d, h, !tall)
    m.box(x, 0.24, z, w + 0.31, 0.47, d + 0.29, shade)
    door(m, x, z + d / 2 + (n === 6 ? 0.95 : 0), n)
  }
}
