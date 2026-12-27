import { type Model, type XZ } from '../binhai3d/model'
import { eastShrubs, westTree } from '../real3d/clockGarden'
import { poolRow } from '../campus/clockGarden'
import { clockFront } from './clockFront'
import { Planting } from '../binhai3d/scenery'
import { height } from './surface'
import { town, X, Z, unit, places } from './layout'

const blush = ['#57443c', '#b96c77', '#ffdbd3']
const ivory = ['#495840', '#bfbea0', '#fff7e9']
const plum = ['#4b343f', '#8f505a', '#d5918a']

// Broadleaf street canopies and pale lower trunks (M21 and M22).
// Use the same points as the pixel map, then fill long gaps along the kerbs.
export function planting(m: Model) {
  const plants = new Planting()
  const trees: XZ[] = []
  const reserved = [...m.obstacles]
  const clear = (x: number, z: number, r: number) =>
    !reserved.some((p) => Math.abs(x - p.x) < r + p.w / 2 && Math.abs(z - p.z) < r + p.d / 2) &&
    !places.some((p) => Math.hypot(x - p.stand[0], z - p.stand[1]) < 3.02)
  function tree(i: number, j: number, size = 1, bloom?: string[], row = false) {
    if ((i >= 47.3 && i <= 71.45 && j >= 60.5 && j <= 92.5) || (i >= 47.9 && i < 52.9 && j >= 28 && j <= 46))
      return
    // Protect the museum doorway and the view of the side entrance beyond the gym drive.
    if (i > 22.76 && i < 27.33 && j > 15.45 && j < 19.86) return
    if (i > 95 && i < 104.5 && j > 90 && j < 98.4) return
    // M17 shows open paving across the central columns and one tree by the west bay.
    if (i > 104.7 && i < 112.06 && j >= 84 && j < 96.5) return
    if (i > 101 && i < 118 && j > 88 && j < 95) size *= 0.79
    if (i > 85.6 && i < 92.4 && j >= 64 && j < 71.5) return
    if (i > 78.4 && i < 99.7 && j > 84 && j < 91 && Math.abs(i - 89) < 8.3) return
    if (
      (i > 34.12 && i < 38.21 && j > 22 && j < 29.7) ||
      (i > 101.5 && i < 104.4 && j > 80.04 && j < 84.89) ||
      (i > 30 && i < 36 && j > 68 && j < 74) ||
      (i > 56.6 && i < 59.9 && j > 29.7 && j < 33.52) ||
      (i > 71.4 && i < 74.75 && j > 74.1 && j < 77.8) ||
      (i > 42.4 && i < 47.1 && j > 24 && j < 28.5)
    )
      return
    const clockTree = !!m.finishMaps?.branches && i === 51.42 && j === 14.32
    const x = clockTree ? X(45) + clockFront.tree[0] : X(i)
    const z = clockTree ? clockFront.upper - clockFront.tree[1] : Z(j)
    if (!clear(x, z, 1.79) || height(x, z) < 0.127) return
    if (trees.some(([a, b]) => Math.hypot(a - x, b - z) < 5.76)) return
    const h = (8.45 + 2.72 * m.rand()) * size,
      b = h * 0.329
    const trunk = 0.216 * size
    if (!m.grove && !m.finishMaps?.branches) m.pole(x, h * 0.26, z, trunk, h * 0.52, '#645044')
    if (!m.grove && !m.finishMaps?.branches) m.pole(x, 0.71, z, trunk + 0.017, 1.42, '#e1daca')
    if (row) {
      m.box(x, 0.135, z, 1.14, 0.084, 1.14, '#816856')
      for (const s of [-1, 1]) {
        m.box(x + s * 0.59, 0.16, z, 0.09, 0.069, 1.27, '#c7b9a4')
        m.box(x, 0.16, z + s * 0.59, 1.14, 0.069, 0.09, '#c7b9a4')
      }
    }
    // M56/M60: the tree beside the east gable reaches the third storey.
    // Both diagonal views put the trunk in front of the landing sash.
    // Keep its root, crown, obstacle and map marker together.
    plants.crown(
      m,
      x,
      h * 0.618,
      z,
      clockTree ? 5.34 : b,
      Math.floor(8 * m.rand()),
      clockTree ? 14.89 : h,
      clockTree || !bloom ? undefined : m.grove ? { leaves: bloom, petals: bloom[2] } : bloom,
      row,
      clockTree ? { leanX: -3.96, azimuth: 4.78, coverage: 0.29 } : undefined,
    )
    trees.push([x, z])
    m.obstacles.push({ x, z, w: 0.51, d: 0.51, h: clockTree ? 14.89 : h })
  }
  function hedges(i: number, j: number, count: number, dir: number) {
    for (let k = 0; k < count; k++) {
      const x = X(i + dir * k * 0.206),
        z = Z(j + (1 - dir) * k * 0.206)
      if (!clear(x, z, 0.69) || height(x, z) < 0.137) continue
      m.shrub(x, 0.61, z, 0.62, 0.61 + 0.14 * m.rand(), 0.62, k % 3 ? '#466539' : '#5c7d35', true)
      plants.contact(x, z, 2.02, 2.14)
    }
  }
  // Flowers named by location in the spring guide.
  for (const [i, j, c] of [
    [51.42, 14.32, blush],
    [35.5, 28.9, blush],
    [42.2, 28.9, blush],
    [26.5, 50.74, ivory],
    [39, 50.71, ivory],
    [42.55, 50.76, blush],
    [48, 50.61, ivory],
    [53.91, 50.5, ivory],
    [73.36, 17, blush],
    [73.36, 21, blush],
    [78, 36, plum],
    [85, 36, plum],
    [81.4, 76, ivory],
    [86.6, 75, ivory],
    [118.02, 72, blush],
    [118.02, 80, blush],
    [118.02, 83, blush],
  ] as const)
    tree(i, j, 0.72, c)
  for (const p of town.props) {
    const i = p.x,
      j = p.y - 1
    if (p.kind === 'tree' || p.kind === 'blossom')
      tree(i, j, p.kind === 'tree' ? 1 : 0.86, p.kind === 'blossom' ? blush : undefined)
    if (p.kind === 'bush' && clear(X(i), Z(j), 0.87)) {
      for (let k = 0; k < 3; k++)
        m.shrub(X(i) + 1.12 * (k - 1), 0.72, Z(j), 1, 0.87, 0.87, k % 2 ? '#607e42' : '#557c36')
      plants.contact(X(i), Z(j), 5, 3)
    }
  }
  // Rows set into the stone verge outside the gutter. Leave junctions,
  // sightlines between gates and entrances and the stadium corners open.
  for (const { points, name, surface, radius } of town.roads) {
    if (surface !== 'paving' || radius !== 1 || /食堂北|图书馆 . 区北|体育馆南|医务室南/.test(name)) continue
    for (let k = 1; k < points.length; k++) {
      const [i, j] = points[k - 1],
        [u, v] = points[k]
      const length = Math.hypot(u - i, v - j)
      for (let l = 2.54; l < length - 1.86; l += 2.69)
        for (const s of [-1, 1]) {
          const a = i + ((u - i) * l + (v - j) * 1.39 * s) / length
          const b = j + ((v - j) * l - (u - i) * 1.39 * s) / length
          if ((a > 37 && a < 53 && b < 18) || (a > 87 && a < 91 && b > 78)) continue
          if (town.centers[Math.round(b)]?.[Math.round(a)]) continue
          if (
            town.courts.some(
              (q) => a > q.x - 0.5 && a < q.x + q.w - 0.5 && b > q.y - 0.5 && b < q.y + q.h - 0.5,
            )
          )
            continue
          tree(a, b, 0.86, undefined, true)
        }
    }
  }
  hedges(117.96, 70, 65, 0)
  hedges(54.18, 28.88, 82, 0)
  hedges(72.78, 68, 32, 0)
  hedges(72.78, 79, 37, 0)
  hedges(25, 61, 76, 1)
  hedges(46.97, 29, 26, 0)
  hedges(86.2, 91.46, 22, 0)
  hedges(91.85, 91.45, 23, 0)
  hedges(76.82, 68.17, 94, 1)
  // Shade along the south-facing side of the sports hall, including the
  // approach to its west door.
  for (let k = 0; k < 6; k++) tree(103.21 + k * 2.26, 90, 0.89)
  if (m.finishMaps?.branches) {
    const x = X(45) + westTree.x, z = Z(poolRow) + westTree.z
    const foliage = ['#3e2828', '#66302d', '#782d35']
    plants.crown(m, x, 3.45, z, 1.813, 3, 5.69, foliage)
    plants.contact(x, z, 3.2, 3.09)
    trees.push([x, z])
    m.obstacles.push({ x: x + 0.38, z: z + 0.424, w: 3.55, d: 1.47, h: 0.91 })
    for (const [dx, dz, r, rise] of eastShrubs)
      m.obstacles.push({ x: X(45) + dx, z: Z(poolRow) + dz, w: 2 * r, d: 1.9 * r, h: 0.25 + rise * 2 })
  }
  for (const p of m.blocks) plants.contact(p.x, p.z, p.w + unit * 4, p.d + unit * 4)
  plants.finish(m, height)
  return trees
}
