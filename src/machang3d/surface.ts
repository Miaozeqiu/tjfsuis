import { details, rubberHeight } from './markings'
import { pavingMaterial } from './paving'
import { outerStreets } from '../campus/cityBoundary'
import * as T from 'three'
import { type Model, pattern, type XZ } from '../binhai3d/model'
import { left, top, width, depth } from '../binhai3d/ground'
import { adminCars, gymCars } from '../campus/cityParking'
import { saloon } from '../binhai3d/saloon'
import { X, Z, unit, town, walk, coords, streets } from './layout'

// Rasterise the centre lines once. The driving surface has a slight crown,
// a low gutter at the edges, and a raised verge outside the carriageway.
const x0 = -220,
  z0 = -440,
  nx = 923,
  nz = 805
const offsets = new Float32Array(nx * nz).fill(12)
function lane([x, z]: XZ, [u, v]: XZ) {
  const dx = u - x,
    dz = v - z
  const a = Math.floor((Math.min(x, u) - 8 - x0) * 2),
    b = Math.ceil((Math.max(x, u) + 8 - x0) * 2)
  const c = Math.floor((Math.min(z, v) - 8 - z0) * 2),
    d = Math.ceil((Math.max(z, v) + 8 - z0) * 2)
  for (let i = a; i <= b; i++)
    for (let j = c; j <= d; j++) {
      const fx = x0 + i * 0.5 - x,
        fz = z0 + j * 0.5 - z
      const t = Math.max(0, Math.min(1, (fx * dx + fz * dz) / (dx * dx + dz * dz || 1)))
      const p = i + j * nx
      offsets[p] = Math.min(offsets[p], Math.hypot(fx - t * dx, fz - t * dz))
    }
}
for (const { points } of streets)
  for (let i = 1; i < points.length; i++) lane(coords(...points[i - 1]), coords(...points[i]))
function level(d: number, i: number) {
  if (d < 3.2) {
    const x = x0 + (i % nx) / 2,
      z = z0 + Math.floor(i / nx) / 2
    const roll = 0.028 * Math.sin(0.17 * x + 0.082 * z) * Math.cos(0.069 * x - 0.055 * z)
    return (0.065 + roll) * (1 - (d / 3.2) ** 2)
  }
  return Math.min(0.138, Math.max(0, (d - 3.25) * 0.46))
}
const heights = offsets.map(level)
export function height(x: number, z: number) {
  return roadHeight(x, z) + rubberHeight(x, z)
}
export function laneDistance(x: number, z: number) {
  const i = Math.round((x - x0) * 2), j = Math.round((z - z0) * 2)
  return i < 0 || j < 0 || i >= nx || j >= nz ? 12 : offsets[i + j * nx]
}
function roadHeight(x: number, z: number) {
  const u = (x - x0) * 2,
    v = (z - z0) * 2
  if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return 0.138
  const i = Math.floor(u),
    j = Math.floor(v),
    p = i + j * nx
  const a = u - i,
    b = v - j
  return (
    (1 - b) * ((1 - a) * heights[p] + a * heights[p + 1]) +
    b * ((1 - a) * heights[p + nx] + a * heights[p + nx + 1])
  )
}
function terrain(m: Model) {
  const verge: number[] = []
  const positions: number[] = [],
    uv: number[] = [],
    triangles: number[] = []
  const ids = new Map<number, number>()
  function corner(i: number, j: number) {
    const p = i + j * nx
    const hit = ids.get(p)
    if (hit !== undefined) return hit
    const x = x0 + i / 2,
      z = z0 + j / 2,
      id = positions.length / 3
    verge.push(offsets[p])
    positions.push(x, heights[p], z)
    uv.push((x - left) / width, 1 - (z - top) / depth)
    ids.set(p, id)
    return id
  }
  // Edge vertices at half-metre spacing only near roads. The 2 m buffer
  // ensures all transitions to coarse faces are flat.
  function patch(i: number, j: number, n: number) {
    const k = n / 2
    if (n > 1 && offsets[i + k + (j + k) * nx] < 4 + k * 0.72) {
      patch(i, j, k)
      patch(i + k, j, k)
      patch(i, j + k, k)
      patch(i + k, j + k, k)
      return
    }
    const a = corner(i, j),
      b = corner(i, j + n),
      c = corner(i + n, j + n),
      d = corner(i + n, j)
    triangles.push(a, b, c, a, c, d)
  }
  for (let j = 0; j < nz - 8; j += 8) for (let i = 0; i < nx - 8; i += 8) patch(i, j, 8)
  if (m.soft) {
    // Carry the verge past the edge of the street mesh. Sample the same
    // grass texel at both ends so the distant ground has no rectangular
    // seam and doesn't compete with the street surface for depth.
    const w = Math.floor((nx - 1) / 8) * 4
    const d = Math.floor((nz - 1) / 8) * 4
    const start = positions.length / 3
    for (const margin of [0, 840]) {
      for (const [u, v] of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
        positions.push(x0 + w * u + (2 * u - 1) * margin, level(12, 0), z0 + d * v + (2 * v - 1) * margin)
        verge.push(12)
        uv.push((x0 - left) / width, 1 - (z0 - top) / depth)
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = start + i, b = start + (i + 1) % 4
      triangles.push(a, a + 4, b + 4, a, b + 4, b)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('laneDistance', new T.Float32BufferAttribute(verge, 1))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(triangles)
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, pavingMaterial(m.materials.get('terrain')!, m.soft))
  mesh.receiveShadow = true
  mesh.name = 'machang-ground'
  m.scene.add(mesh)
  if (!m.soft) m.box(10, -0.22, -240, 2100, 0.34, 2100, '#899862')
}
type Canvas = CanvasRenderingContext2D
function paving(m: Model, c: Canvas, atlas: Canvas) {
  c.fillStyle = '#96ae6f'
  c.fillRect(left, top, width, depth)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const tile = (w: number, h: number, base: string, stroke: string) => {
    const a = document.createElement('canvas')
    a.width = w
    a.height = h
    const k = a.getContext('2d')!
    k.fillStyle = base
    k.fillRect(0, 0, w, h)
    k.strokeStyle = stroke
    k.lineWidth = 0.6
    k.strokeRect(0, 0, w, h)
    const repeat = atlas.createPattern(a, 'repeat')!
    repeat.setTransform(new DOMMatrix().scale(0.25))
    return repeat
  }
  // The street shader draws the joints in metres. A second four-pixel
  // repeat underneath them leaves a soft grid across the paving.
  const brick = m.soft ? '#b99681' : tile(4, 2, '#cdab94', '#866855'),
    stone = m.soft ? '#cbc2b1' : tile(5, 5, '#d7cdbb', '#a49d8e')
  const paint = (x: number, y: number, w: number, h: number, color: string | CanvasPattern) => {
    c.fillStyle = color
    c.fillRect(X(x - 0.5), Z(y - 0.5), w * unit, h * unit)
  }
  const path = (points: XZ[]) => {
    const p = new Path2D()
    points.forEach(([i, j], k) => (k ? p.lineTo(X(i), Z(j)) : p.moveTo(X(i), Z(j))))
    return p
  }
  const stroke = (p: Path2D, d: number, ink: string | CanvasPattern) => {
    c.lineWidth = d
    c.strokeStyle = ink
    c.stroke(p)
  }
  // City streets frame the campus but fall outside the route network.
  const streetscape = path(outerStreets)
  stroke(streetscape, 23, '#c8b8a8')
  stroke(streetscape, 13.85, '#e7ddce')
  stroke(streetscape, 13.12, '#77787b')
  stroke(streetscape, 0.14, '#e7d899')
  c.setLineDash([3.2, 4.2])
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(0, dir * 3.28)
    stroke(streetscape, 0.125, '#f0ece0')
    c.restore()
  }
  c.setLineDash([])
  paint(43, 1, 5, 5, stone)
  paint(61, 1, 5, 6, stone)
  paint(87, 96, 5, 6, stone)
  for (const { points, radius, surface } of town.roads) {
    const p = path(points)
    const w = (radius * 2 + 1) * unit
    stroke(p, w + 0.45, '#867b6a')
    stroke(p, w, surface === 'brick' ? brick : stone)
  }
  const granite = m.soft ? '#a5a19c' : tile(4, 3, '#aca8a3', '#94908a')
  // The museum forecourt continues to the side doorway under the arch.
  paint(41, 23.75, 7, 2.33, granite)
  paint(80, 84, 19, 6, granite)
  paint(84, 79, 11, 7, granite)
  paint(103, 84, 13, 4, stone)
  paint(88, 80, 3, 8, granite)
  paint(81, 84, 3, 4, granite)
  for (const i of [33, 51]) paint(i - 2, 49, 5, 4, stone)
  paint(31, 68, 5, 4, stone)
  paint(29, 73, 5, 5, stone)
  paint(59, 45, 9, 3, stone)
  paint(64, 54, 8, 4, stone)
  paint(24, 15, 3, 4, stone)
  paint(22, 33, 3, 3, stone)
  paint(22, 38, 3, 3, stone)
  paint(23, 15, 5, 3, stone)
  paint(22, 25, 5, 2, stone)
  paint(57, 16, 3, 3, stone)
  paint(57, 30, 3, 4, stone)
  paint(95, 84, 3, 4, granite)
  paint(101, 80, 4, 6, stone)
  paint(71, 75, 4, 3, stone)
  paint(74, 14, 11, 7, '#918e87')
  paint(118, 70, 4, 16, '#8c8a84')
  paint(118, 70, 0.68, 14, '#72924f')
  for (let j = 0; j < 16; j++) {
    c.fillStyle = '#fff8dd'
    c.fillRect(X(120), Z(69.5 + j), unit * 1.5, 0.143)
  }
  for (const [i, j, col] of gymCars) saloon(m, X(i) - 0.52, Z(j), col, j % 3 === 0, true, height)
  paint(87, 92, 5, 5, brick)
  paint(97, 91, 6, 3, '#968c7b')
  c.strokeStyle = '#f4eaca'
  c.lineWidth = 0.13
  c.strokeRect(X(97.8), Z(91.36), 14.22, 4.15)
  paint(35, 33, 9, 3, granite)
  paint(39, 9, 13, 7, stone)
  paint(42, 16, 7, 4, stone)
  paint(38, 16, 3, 4, stone)
  for (let j = 0; j < 12; j++) {
    c.fillStyle = '#fff8dd'
    c.fillRect(X(73.5 + j), Z(13.5), 0.16, 4.85)
  }
  for (const [i, j, col] of adminCars)
    saloon(m, X(i), Z(j) + (j === 14 ? 0.86 : 0), col, i % 2 === 0, j !== 14, height)
  const all = new Path2D()
  for (const { points } of streets) all.addPath(path(points))
  stroke(all, 7.92, '#928e82')
  stroke(all, 7.54, '#eee2ca')
  stroke(all, 6.92, '#696c70')
  stroke(all, 6.38, '#797c7e')
  for (let n = 0; n < 165000; n++) {
    atlas.fillStyle = n % 2 ? '#49412e14' : '#faf4ca22'
    atlas.fillRect(X(m.rand() * 138 - 6), Z(m.rand() * 120 - 8), m.rand() * 0.61 + 0.08, m.rand() * 0.28 + 0.08)
  }
}
export function ground(m: Model, fields: (c: Canvas) => void) {
  const nav = document.createElement('canvas')
  nav.width = width
  nav.height = depth
  const a = nav.getContext('2d')!
  a.translate(-left, -top)
  for (let j = 0; j < town.data.height; j++)
    for (let i = 0; i < town.data.width; i++) {
      if (!walk(i, j)) continue
      a.fillStyle = town.centers[j][i] ? '#fff' : '#aaa'
      const x = Math.ceil(X(i - 0.5)),
        z = Math.ceil(Z(j - 0.5))
      a.fillRect(x, z, Math.ceil(X(i + 0.5)) - x, Math.ceil(Z(j + 0.5)) - z)
    }
  // Walkable loggia in front of Heping's recessed ground-floor wall.
  a.fillStyle = '#fff'
  a.fillRect(X(58.3), Z(27.82), unit * 1.45, unit * 6.51)
  // The elevation of the 2D sprite covers the recessed courtyard.
  // Stop at the physical columns in this view instead.
  a.fillStyle = '#fff'
  a.fillRect(X(84.4), Z(80.15), unit * 9.2, unit * 4.6)
  for (const i of [82, 96]) a.fillRect(X(i - 1.3), Z(83.8), unit * 2.6, unit)
  const scale = m.budget?.atlasScale ?? 4
  m.tile('terrain', () =>
    pattern(width * scale, depth * scale, (atlas) => {
      atlas.scale(scale, scale)
      atlas.translate(-left, -top)
      const c = m.groundPlan?.record(atlas) ?? atlas
      paving(m, c, atlas)
      fields(c)
    }),
  )
  terrain(m)
  details(m, streets, roadHeight)
  return nav
}
