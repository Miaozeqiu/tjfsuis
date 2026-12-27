import * as T from 'three'
import { randomSource } from './wind'

const V = T.Vector3
const golden = Math.PI * (3 - Math.sqrt(5))
export type Habit = 'round' | 'poplar' | 'wide' | 'garden'
type Lobe = [x: number, y: number, z: number, rx: number, ry: number, rz: number, weight: number]
// Crown centres and half-axes in the same 8 metre space as the avenue trees.
const lobes: Record<Habit, Lobe[]> = {
  garden: [
    [0.0, 4.97, 0.0, 2.34, 2.02, 2.04, 184],
    [0.42, 6.28, -0.18, 1.41, 1.39, 1.37, 96],
    [-1.19, 5.6, 0.37, 1.31, 1.3, 1.19, 78],
    [-1.62, 4.23, -0.04, 1.39, 1.27, 1.35, 87],
    [1.77, 4.08, 0.27, 1.38, 1.32, 1.2, 94],
    [-0.38, 4.38, 1.29, 1.51, 1.47, 1.04, 58],
    [0.28, 4.14, -1.28, 1.32, 1.31, 1, 43],
  ],
  round: [
    [0.15, 5.12, -0.12, 2.29, 2.63, 2.08, 175],
    [-1.1, 4.15, 0.42, 1.42, 1.56, 1.34, 74],
    [1.1, 4.53, 0.07, 1.5, 1.69, 1.62, 78],
    [-0.53, 5.5, 1.05, 1.5, 1.51, 1.2, 56],
    [0.08, 4.36, -1.28, 1.82, 1.4, 1.02, 70],
  ],
  poplar: [
    [-0.08, 5.06, 0, 1.72, 2.97, 1.62, 216],
    [0.39, 4, 0.1, 1.49, 1.61, 1.65, 79],
    [-0.69, 4.73, -0.21, 1.27, 1.65, 1.41, 66],
  ],
  wide: [
    [0.47, 5.95, -0.2, 2.48, 1.99, 2.24, 184],
    [1.71, 5.76, 0.04, 1.4, 1.44, 1.51, 70],
    [-0.73, 5.32, 0.43, 1.64, 1.38, 1.66, 66],
    [-1.11, 3.24, 0.31, 2.04, 1.08, 1.96, 126],
    [0.43, 3.35, 0.04, 1.29, 1.27, 1.53, 71],
  ],
}

// Four connected leaf clusters. Alpha defines the silhouette. Variations
// inside the cutout are intentionally small compared with the canopy light.
export function leafPrint() {
  const tile = 256,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2 * tile
  const c = canvas.getContext('2d')!,
    random = randomSource(3541)
  for (let q = 0; q < 4; q++) {
    c.save()
    c.translate((q % 2) * tile, Math.floor(q / 2) * tile)
    c.beginPath()
    c.rect(3, 3, 250, 250)
    c.clip()
    c.lineCap = 'round'
    c.lineWidth = 5
    c.strokeStyle = '#a9b4a4'
    c.beginPath()
    c.moveTo(123, 214)
    c.quadraticCurveTo(132, 180, 126, 71)
    c.stroke()
    function leaf(x: number, y: number, a: number, r: number, w: number, k: number) {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      c.scale(w, r)
      c.beginPath()
      c.moveTo(0, 0.06)
      c.quadraticCurveTo(-0.38, -0.02, -0.48, -0.41)
      c.lineTo(-0.34, -0.38)
      c.quadraticCurveTo(-0.43, -0.55, -0.33, -0.73)
      c.lineTo(-0.26, -0.67)
      c.lineTo(0.05, -1)
      c.quadraticCurveTo(0.39, -0.68, 0.37, -0.5)
      c.lineTo(0.29, -0.53)
      c.quadraticCurveTo(0.45, -0.36, 0.43, -0.26)
      c.quadraticCurveTo(0.28, -0.03, 0, 0.06)
      const tone = Math.round(147 + 89 * random() + k)
      c.fillStyle = 'rgb(' + tone + ',' + tone + ',' + tone + ')'
      c.fill()
      c.beginPath()
      c.moveTo(0, 0.03)
      c.lineTo(0.04, -0.96)
      c.quadraticCurveTo(0.4, -0.52, 0.25, -0.18)
      c.closePath()
      c.fillStyle = '#ffffff3d'
      c.fill()
      c.restore()
    }
    const drift = (q - 1.5) * 0.09
    for (const side of [-1, 1]) {
      leaf(128, 182, side * (1.34 + 0.15 * random()), 110, 68, -8)
      leaf(128, 139, side * (0.91 + 0.23 * random()), 127, 81, 4)
      leaf(128, 106, side * (0.69 + 0.18 * random()), 101, 61, 8)
    }
    leaf(127, 116, drift, 103, 73, 14)
    leaf(134, 196, drift + 0.33, 108, 79, 8)
    leaf(127, 193, drift - 0.76, 91, 67, -1)
    if (q % 2) leaf(123, 202, 1.85, 72, 39, -8)
    if (q > 1) leaf(128, 208, -1.94, 69, 52, 1)
    c.restore()
  }
  const atlas = new T.CanvasTexture(canvas)
  atlas.anisotropy = 4
  return atlas
}

// Transfer the analytic normal of a smooth union of ellipsoids. Shared
// lighting at a point is independent of which twig or side supplied it.
function envelope(habit: Habit) {
  const parts = lobes[habit].map(([x, y, z, rx, ry, rz]) => ({
    c: new V(x, y, z),
    inv: new V(1 / (rx * rx), 1 / (ry * ry), 1 / (rz * rz)),
    r: Math.min(rx, ry, rz),
  }))
  const d = new V(),
    local = new V(),
    broad = new V()
  const tall = habit === 'poplar'
  return (p: T.Vector3, out: T.Vector3) => {
    local.setScalar(0)
    for (const a of parts) {
      d.subVectors(p, a.c)
      const sq = d.x * d.x * a.inv.x + d.y * d.y * a.inv.y + d.z * d.z * a.inv.z
      const weight = Math.exp(-2.18 * (Math.sqrt(sq) - 1) * a.r)
      local.addScaledVector(d.multiply(a.inv), weight * a.r)
    }
    broad.set(p.x, (p.y - 4.8) * (tall ? 0.41 : 1.07), p.z * 1.18).normalize()
    return out
      .copy(broad)
      .lerp(local.normalize(), habit === 'wide' ? 0.62 : habit === 'garden' ? 0.64 : 0.51)
      .normalize()
  }
}

export function leafCards(habit: Habit) {
  const random = randomSource(2061 + habit.length * 213)
  const transfer = envelope(habit)
  const positions: number[] = [],
    normals: number[] = [],
    face: number[] = [],
    levers: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const up = new V(0, 1, 0),
    normal = new V()
  for (const [cx, cy, cz, rx, ry, rz, count] of lobes[habit]) {
    const phase = random() * 6.28
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count,
        a = phase + i * golden
      const w = Math.sqrt(1 - y * y)
      const radial = new V(w * Math.cos(a), y, w * Math.sin(a))
      const reach = 0.68 + 0.35 * Math.pow(random(), 0.68)
      const centre = new V(cx + rx * radial.x * reach, cy + ry * y * reach, cz + rz * radial.z * reach)
      const basis = new V().crossVectors(up, radial).normalize()
      const plane = radial.clone().applyAxisAngle(basis, (random() - 0.5) * 1.79 + 0.45 * y)
      basis.applyAxisAngle(plane, (random() - 0.5) * 2.92)
      const axis = new V().crossVectors(plane, basis).normalize()
      const size = (habit === 'garden' ? 1 : 1.09) * (0.765 + random() * 0.445)
      basis.multiplyScalar(size * 0.5)
      axis.multiplyScalar(size * (0.44 + 0.13 * random()))
      const offset = positions.length / 3,
        tile = i % 4,
        seed = random() * 6.283
      for (const v of [0, 1])
        for (const u of [0, 1]) {
          const p = centre
            .clone()
            .addScaledVector(basis, 2 * u - 1)
            .addScaledVector(axis, 2 * v - 1)
          transfer(p, normal)
          positions.push(p.x, p.y, p.z)
          normals.push(normal.x, normal.y, normal.z)
          face.push(plane.x, plane.y, plane.z)
          levers.push(seed, v)
          uv.push(((tile % 2) + u) * 0.5, (Math.floor(tile / 2) + v) * 0.5)
        }
      indices.push(offset, offset + 1, offset + 2, offset + 2, offset + 1, offset + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('planeNormal', new T.Float32BufferAttribute(face, 3))
  g.setAttribute('sprig', new T.Float32BufferAttribute(levers, 2))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeBoundingSphere()
  g.boundingSphere!.radius += 0.46
  return g
}
