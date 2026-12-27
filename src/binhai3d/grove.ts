import { inPicnic } from './meadow'
import { grandstands } from '../campus/binhaiPlan'
import { leafAtlas } from './leafAtlas'
import { flowerMaterial, flowerShape, HerbShape, type Flower, type Herb } from './flowers'
import * as T from 'three'

const { sin, cos, PI } = Math
const V = T.Vector3
const up = new V(0, 1, 0)
const gold = 2.39996323
const radial = (a: number, r: number, y: number) => new V(r * cos(a), y, r * sin(a))
// Build a handful of reusable sculptures. Colours are in linear space, multiplied
// by the planting's own tint. Leaf normals follow the crown even on the reverse.
class Shape {
  blossoms?: HerbShape
  shootScale = 1
  private points: number[] = []
  private uv: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private faces: number[] = []
  point(p: T.Vector3, n: T.Vector3, c: T.Color) {
    this.points.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.colors.push(c.r, c.g, c.b)
    return this.points.length / 3 - 1
  }
  join(i: number, j: number, stride: number) {
    this.faces.push(i, i + stride, j, j, i + stride, j + stride)
  }
  // One radial envelope per species, shared by the leaves and woody parts.
  crownBounds(rootLimit: number) {
    let radius = 0,
      bottom = Infinity,
      top = -Infinity
    for (let i = 0; i < this.points.length; i += 3) {
      const y = this.points[i + 1]
      if (y < rootLimit) continue
      radius = Math.max(radius, Math.hypot(this.points[i], this.points[i + 2]))
      bottom = Math.min(bottom, y)
      top = Math.max(top, y)
    }
    return new V(radius, bottom, top)
  }
  geometry(canopy?: T.Vector3, layered = false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    const normals = new T.Float32BufferAttribute(this.normals, 3)
    if (canopy) {
      // Blend the twigs into a single light field. On a tiered tree the
      // lower bough needs its own bright shoulder below the upper skirt.
      const crownWeight = layered ? 0.18 : 0.94
      const centre = canopy.y + 0.46 * (canopy.z - canopy.y)
      const local = new V(),
        broad = new V()
      for (let i = 0; i < normals.count; i++) {
        broad.fromArray(this.points, i * 3)
        broad.y = (broad.y - centre) * 0.7
        broad.normalize()
        local
          .fromBufferAttribute(normals, i)
          .addScaledVector(broad, crownWeight)
          .addScaledVector(up, 0.27)
          .normalize()
        normals.setXYZ(i, local.x, local.y, local.z)
      }
    }
    g.setAttribute('normal', normals)
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.faces)
    return g
  }

  limb(path: [T.Vector3, number][]) {
    const trunk = path[0]![1] > 0.3
    const sides = trunk ? 16 : 7
    const side = new V(1, 0, 0)
    for (let k = 0; k < path.length; k++) {
      const [center, r] = path[k]!
      const axis = path[Math.min(k + 1, path.length - 1)]![0].clone()
        .sub(path[Math.max(k - 1, 0)]![0])
        .normalize()
      const front = new V().crossVectors(side, axis).normalize()
      side.crossVectors(axis, front)
      const start = this.points.length / 3
      for (let j = 0; j < sides; j++) {
        const a = (2 * PI * j) / sides + (trunk ? 0.12 * sin(center.y * 2.3) : 0)
        const n = side.clone().multiplyScalar(cos(a)).addScaledVector(front, sin(a))
        const c = new T.Color('#bca384')
          .lerp(new T.Color('#f7dfb6'), Math.min(1, Math.max(0, center.y) * 1.26, 2.4 / Math.max(1, center.y)))
          .multiplyScalar(
            trunk
              ? 0.99 + 0.071 * cos(5 * a + center.y * 0.53) + 0.028 * sin(11 * a)
              : 0.94 + 0.07 * cos(3 * a),
          )
        this.point(center.clone().addScaledVector(n, trunk ? r * (1 + 0.045 * cos(5 * a)) : r), n, c)
        if (k > 0) this.join(start + j - sides, start + ((j + 1) % sides) - sides, sides)
      }
    }
  }

  // Actual folded ribbons give each spray a readable profile at grazing angles.
  // Point the normals up and out of the tussock, including the reverse side.
  blade(base: T.Vector3, a: number, h: number, width: number, bend: number, value: number) {
    const side = radial(a + PI / 2, 1, 0)
    const direction = radial(a, 1, 0)
    const start = this.points.length / 3
    for (let k = 0; k < 4; k++) {
      const t = k / 3
      const mid = base.clone().addScaledVector(direction, t * (0.2 + t * 0.8) * bend)
      mid.y += h * t * (1.44 - 0.44 * t)
      const col = new T.Color().setRGB(0.23 + 0.99 * t, 0.38 + 0.81 * t, 0.53 + 0.34 * t).multiplyScalar(value)
      for (const s of [-1, 1]) {
        const normal = radial(a, 0.3 + t * 0.35, 0.86)
          .addScaledVector(side, s * 0.11)
          .normalize()
        const p = mid.clone().addScaledVector(side, s * width * [0.78, 1, 0.64, 0.03][k]!)
        p.y += s * t * width * 0.38
        this.point(p, normal, col)
      }
      if (k > 0) this.join(start + 2 * k - 2, start + 2 * k - 1, 2)
    }
  }

  // A cutout spray fans out from inside the crown. It stays in branch
  // space as the player walks around the tree, with the same light field on
  // the two faces. The upper vertices point towards the sky at the tips.
  spray(base: T.Vector3, n: T.Vector3, span: number, reach: number, phase: number, shade: T.Color, bloom = false) {
    const across = new V().crossVectors(n, up).normalize().applyAxisAngle(n, phase)
    const growth = new V().crossVectors(across, n).multiplyScalar(0.84).addScaledVector(n, 0.54)
    const root = this.points.length / 3
    const offset = sin(phase * 9) > 0 ? 0.5 : 0
    if (this.blossoms && bloom) {
      const tip = base.clone().addScaledVector(growth, reach * 0.223)
      const r = 0.134 + 0.037 * cos(9 * phase)
      this.blossoms.orchard(tip, n, r, phase)
      if (sin(phase * 3.77) > 0.12) {
        const bud = tip.clone().addScaledVector(across, r * 1.64).addScaledVector(growth, -0.082)
        const facing = n.clone().addScaledVector(across, 0.56).normalize()
        this.blossoms.orchard(bud, facing, r * 0.68, phase + 0.63)
      }
    }
    for (const t of [0, 1]) {
      const along = base.clone().addScaledVector(growth, reach * (t - 0.52))
      for (const side of [-1, 1]) {
        const p = along.clone().addScaledVector(across, side * span * 0.5)
        const normal = n
          .clone()
          .addScaledVector(across, side * 0.31)
          .addScaledVector(growth, t * 0.52 - 0.27)
        this.point(
          p,
          normal.addScaledVector(up, 0.28).normalize(),
          shade.clone().multiplyScalar(t ? 1.12 : 0.88),
        )
        this.uv.push(offset + 0.25 + side * 0.247, 0.506 + 0.49 * t)
      }
    }
    this.join(root, root + 1, 2)
  }

  // The core has gaps in its foliage. Stagger a second layer of twig tips
  // over it so a backlit branch can show both individual leaves and sky.
  crown(
    centre: T.Vector3,
    radius: number,
    height: number,
    phase: number,
    value: number,
    sides: number,
    rings: number,
    sprays = 0,
    slope = 0,
  ) {
    const stride = sides + 1
    const lower = new T.Color().setRGB(0.69, 0.77, 0.89)
    const upper = new T.Color().setRGB(1.35, 1.23, 0.97)
    const tint = (y: number) =>
      lower
        .clone()
        .lerp(upper, T.MathUtils.smoothstep(y, -0.98, 0.96))
        .multiplyScalar(value)
    const aspect = 0.94 + 0.09 * sin(phase * 3.6)
    const normal = (a: number, y: number) => {
      const n = radial(a, Math.sqrt(Math.max(0, 1 - y * y)), ((y + 0.24) * radius) / height)
      // Transform the normals with the same shear as the tilted bough.
      n.x -= slope * n.y
      return n.normalize()
    }
    const at = (a: number, y: number) => {
      const width = Math.pow(Math.max(0, 1 - y * y), 0.405)
      const lobe = sin(3 * a + phase + y * 1.7) + 0.53 * cos(5 * a - y * 3.1)
      const d = width * (1 + 0.088 * lobe + 0.038 * cos(9 * y + phase + 2 * a)) * (1 - 0.13 * y)
      const h = y + width * (0.103 * cos(a + phase) + 0.063 * sin(4 * a + phase))
      return new V(
        centre.x + radius * (d * cos(a) + 0.16 * y * sin(phase)),
        centre.y + height * h + slope * radius * d * cos(a),
        centre.z + radius * aspect * (d * sin(a) + 0.1 * y * cos(phase)),
      )
    }
    const repeat = radius > 1.64 ? 2 : 1
    // Keep a leaf roughly the same size on a tall crown as on a low
    // branch. Split the UVs at the equator to stay in the atlas's lower half.
    const bands = height > 1.68 && rings >= 6 ? 2 : 1
    for (let band = 0; band < bands; band++) {
      const start = this.points.length / 3
      const first = Math.max(1, Math.floor((rings * band) / bands))
      const last = Math.min(rings - 1, Math.floor((rings * (band + 1)) / bands))
      for (let j = first; j <= last; j++) {
        const v = j / rings
        const y = -cos(PI * v)
        const row = (j - first) / (last - first)
        for (let i = 0; i <= sides; i++) {
          const u = i / sides
          const a = phase + u * PI * 2 + 0.17 * y
          this.point(at(a, y), normal(a, y), tint(y))
          this.uv.push(u * repeat + phase + 0.43 * band, 0.008 + row * 0.484)
          const k = start + (j - first - 1) * stride + i - 1
          if (j > first && i) this.join(k, k + 1, stride)
        }
      }
    }
    // Project both caps from above to avoid a pinched UV at the poles.
    for (const side of [-1, 1]) {
      const cap = (a: number, y: number) => {
        const p = at(a, y)
        const k = this.point(p, normal(a, y), tint(y))
        const scale = repeat / (6 * radius)
        this.uv.push(phase + (p.x - centre.x) * scale, 0.25 + (p.z - centre.z) * scale)
        return k
      }
      const hub = cap(phase, side)
      const y = side * cos(PI / rings)
      for (let i = 0; i < sides; i++) {
        const k = cap(phase + (i / sides) * PI * 2 + 0.17 * y, y)
        const next = i + 1 === sides ? hub + 1 : k + 1
        if (side < 0) this.faces.push(hub, k, next)
        else this.faces.push(hub, next, k)
      }
    }
    for (let j = 0; j < sprays; j++) {
      const a = phase + gold * j
      const y = 1 - (2 * (j + 0.5)) / sprays
      const w = this.shootScale * Math.min(radius, 1.46) * (0.71 + 0.146 * sin(2.8 * a))
      const n = normal(a, y)
      const tip = at(a, y)
      // A few longer sprigs catch light above the main silhouette. Keep
      // their roots buried in the outer shell at grazing angles.
      if (radius > 1.6) tip.addScaledVector(n, 0.12 * w * (0.5 + 0.5 * sin(4.31 * a)))
      const bloom = !!this.blossoms && value === 1 && y > -0.87 && sin(3 * a + 1.93 * sin(5.49 * a) + y) > -0.09
      this.spray(tip, n, w, w * 0.93, 1.89 * sin(1.77 * a), tint(y), bloom)
    }
  }

  // The outer sprays define the ragged silhouette. Stagger two smaller
  // shells under them to fill the interior without a solid sphere or a
  // second material. All three follow one broad lighting gradient.
  bough(centre: T.Vector3, r: number, h: number, phase: number, slope = 0) {
    const sprays = Math.round(10 * r * (r + h))
    this.crown(centre, r, h, phase, 1, 16, 10, sprays, slope)
    this.crown(centre, r * 0.88, h * 0.92, phase + 1.57, 0.96, 12, 8, Math.round(sprays * 0.3), slope)
    this.crown(centre, r * 0.77, h * 0.83, phase - 0.98, 0.91, 9, 6, 0, slope)
  }

  // Long, separated sprays hang from the outside of the waterside boughs.
  // The shoulders curve out of the canopy before the leaves turn down.
  willowTips(root: T.Vector3, angle: number, length: number, light: number) {
    for (let j = 0; j < 8; j++) {
      const a = j * gold + angle
      const start = this.points.length / 3
      const offset = radial(a, 0.22 + 0.062 * sin(a * 12), 0)
      const drop = length * (1.82 + 0.39 * cos(7.51 * a))
      const shade = new T.Color().setRGB(0.93, 1.015, 0.78).multiplyScalar(light * (1 + 0.133 * sin(a)))
      const side = radial(a + PI / 2, 0.31, 0)
      for (let i = 0; i <= 4; i++) {
        const t = i / 4
        const p = root.clone().addScaledVector(offset, 0.44 + t)
        p.add(radial(angle, 0.98 - 0.66 * (1 - t) ** 3 + 0.087 * sin(a + 4 * t), 0.19 - t * drop))
        const normal = radial(angle, 1, 0.68 - t * 1.13).normalize()
        const color = shade.clone().multiplyScalar(0.97 - 0.25 * t)
        for (const s of [-1, 1]) {
          this.point(p.clone().addScaledVector(side, s * (1 - 0.38 * t * t)), normal, color)
          this.uv.push(0.25 + (j % 2) * 0.5 + s * 0.247, 0.506 + 0.49 * t)
        }
        if (i > 0) this.join(start + 2 * i - 2, start + 2 * i - 1, 2)
      }
    }
  }

  // A dark interior behind the leaf gaps, on the same page as the hedge lining.
  heart(sides = 9, rings = 5) {
    const start = this.uv.length
    this.crown(new V(-0.02, -0.13, 0), 0.83, 0.85, 0.61, 0.53, sides, rings)
    for (let i = start; i < this.uv.length; i += 2) {
      this.uv[i] = 0.5
      this.uv[i + 1] = 0.25
    }
  }

  // The buried centre overlaps the next plant. Pull the shoulders in
  // below the leaf tips, including at the exposed ends of a row.
  hedge(coreOnly = false) {
    const shade = new T.Color().setRGB(0.54, 0.61, 0.53)
    const row = this.points.length / 3
    for (const y of [-1.04, 0.722]) {
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) * PI) / 4
        const side = Math.abs(cos(a)) > 0.6
        const x = cos(a) * (y > 0 ? 0.52 : 0.642)
        const z = sin(a) * 0.78
        const p = new V(x, y > 0 && side ? 0.14 : y, z)
        this.point(p, radial(a, 1, y > 0 ? 0.65 : 0.03).normalize(), shade)
        this.uv.push(0.5, 0.25)
      }
    }
    const peak = this.point(new V(-0.12, 0.81, 0.1), up, shade)
    this.uv.push(0.5, 0.25)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      this.join(row + i, row + j, 8)
      this.faces.push(peak, row + 8 + j, row + 8 + i)
    }

    if (coreOnly) return
    // Fans of leaves cover the two ends. The off-centre crowns lean
    // across their neighbours and rise on opposite sides.
    const fresh = new T.Color().setRGB(1.14, 1.095, 0.97)
    for (const side of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        const n = new V(0.32 * j, 0.69, side).normalize()
        const bud = new V(0.255 * j, 0.64 - 0.067 * j * j, side * 0.732)
        this.spray(bud, n, 0.54, 0.59, 0.73 * j + 0.19 * side, fresh)
      }
    }
    this.shootScale = 0.625
    this.crown(new V(-0.045, -0.07, 0.01), 1.025, 1.16, 1.87, 0.99, 8, 5, 21, -0.215)
    this.crown(new V(0.47, 0.08, -0.3), 0.596, 0.893, 0.61, 1.04, 6, 3, 10, 0.185)
    this.crown(new V(-0.384, 0.39, 0.315), 0.517, 0.874, 2.12, 1.04, 5, 3, 9, -0.125)
  }
}

// Below a leaf's readable size keep the same lining, silhouette and
// off-centre shoulder. The near material still supplies wind and tint.
export function distantShrub(hedge: boolean) {
  const bush = new Shape()
  bush.shootScale = 0.63
  if (hedge) {
    bush.hedge(true)
    bush.crown(new V(-0.045, -0.07, 0.01), 1.08, 1.22, 1.87, 1.02, 7, 4, 7, -0.215)
    bush.crown(new V(-0.384, 0.39, 0.315), 0.55, 0.9, 2.12, 1.04, 5, 3)
  } else {
    bush.heart(6, 3)
    bush.crown(new V(-0.07, -0.13, 0), 1.035, 1.11, 2.6, 1.06, 7, 4, 8)
    bush.crown(new V(-0.39, 0.22, -0.18), 0.61, 0.83, 1.85, 1.06, 5, 3)
  }
  return bush.geometry()
}

// Keep the skyline to 80 triangles per tree. Unequal heights and spacing
// keep the tree line broken even after the leaf pattern minifies.
export function distantCrown() {
  const bush = new Shape()
  bush.crown(new V(0.2, 0.31, 0.06), 0.69, 0.77, 1.4, 1.02, 5, 3)
  for (let i = 0; i < 3; i++) {
    const a = 0.45 + i * gold
    bush.crown(radial(a, 0.52, -0.22 + 0.26 * sin(a)), 0.61, 0.75, a, 0.89 + i * 0.035, 5, 3)
  }
  return bush.geometry()
}

type Species =
  | 'round'
  | 'poplar'
  | 'wide'
  | 'willow'
  | 'shrub'
  | 'hedge'
  | 'vine'
  | 'belt'
  | 'grass'
  | Herb

function sculpt(species: Species, blossoms?: HerbShape) {
  const leaves = new Shape(),
    wood = new Shape()
  leaves.blossoms = blossoms
  if (species === 'grass') {
    for (let i = 0; i < 4; i++) {
      const base = radial(i * gold, 0.244 * Math.sqrt(i), -0.04)
      for (let k = 0; k < 5; k++) {
        const a = i * 1.65 + gold * k
        const t = (k + 1) / 5
        const length = (0.15 + 0.22 * t) * (0.91 + 0.17 * sin(i * 2.25 + k * 1.16))
        leaves.blade(
          base.clone().add(radial(a, 0.068 * (1 - t), 0)),
          a,
          length,
          0.027 + 0.03 * t,
          0.198 - 0.16 * t,
          1 + 0.19 * cos(a),
        )
      }
    }
    return { leaves }
  }
  if (species === 'hedge') {
    leaves.hedge()
    return { leaves }
  }
  if (species === 'vine') {
    leaves.crown(new V(0, -0.02, 0), 0.89, 0.87, 0.34, 1.06, 9, 5, 10)
    return { leaves }
  }
  if (species === 'shrub') {
    // A low continuous dome, with a smaller shoulder and loose shoots on
    // one side. Rotate the shoulder with each individual planting.
    leaves.shootScale = 0.64
    leaves.heart()
    leaves.crown(new V(-0.07, -0.13, 0), 0.95, 1.01, 2.6, 1.04, 11, 6, 85)
    leaves.crown(new V(0.46, -0.19, 0.2), 0.59, 0.72, 0.37, 0.99, 7, 5, 25)
    leaves.crown(new V(-0.39, 0.22, -0.18), 0.56, 0.77, 1.85, 1.06, 7, 4, 26)
    return { leaves }
  }
  if (species === 'belt') {
    wood.limb([
      [new V(0, -0.06, 0), 0.072],
      [new V(0.03, 0.51, 0), 0.053],
      [new V(0, 1.26, 0), 0.023],
    ])
    leaves.crown(new V(0, 1.1, 0), 0.82, 0.94, 1, 1.01, 9, 5, 9)
    for (let k = 0; k < 3; k++)
      leaves.crown(radial(k * gold, 0.53, 0.84 + 0.19 * k), 0.46, 0.55, k, 0.9, 7, 4, 5)
    return { leaves, wood }
  }

  if (species !== 'round' && species !== 'wide' && species !== 'willow' && species !== 'poplar')
    return { flowers: flowerShape(species) }

  const fork = new V(0.055, 1.92, 0.035)
  const crook = new V(0.31, 3.61, -0.09)
  const head = new V(0.05, 5.71, 0.02)
  wood.limb([
    [new V(0, -0.16, 0), 0.515],
    [new V(-0.028, 0.28, 0.015), 0.392],
    [new V(-0.059, 1.03, 0.027), 0.328],
    [fork, 0.285],
    [crook, 0.182],
    [head, 0.083],
    [new V(-0.04, 7.07, 0), 0.018],
  ])
  for (let i = 0; i < 4; i++) {
    const a = i * gold
    wood.limb([
      [radial(a, 0.63, -0.105), 0.072],
      [radial(a, 0.34, 0.091), 0.132],
      [new V(-0.03, 0.45, 0), 0.121],
    ])
  }

  if (species !== 'willow') {
    // Short branches disappear into the skirt. Keep the tall crown
    // continuous, and offset the lower tier of the wider avenue trees.
    if (species === 'wide') {
      leaves.bough(new V(0.6, 5.94, -0.24), 2.58, 2.05, 1.22, 0.27)
      leaves.bough(new V(-1.06, 2.99, 0.27), 2.2, 1.05, 3.8, 0.19)
      leaves.crown(new V(0.32, 3.17, 0.41), 1.16, 0.94, 4.2, 1.03, 10, 6, 30)
      wood.limb([
        [fork, 0.167],
        [new V(-0.48, 2.55, 0.1), 0.13],
        [new V(-1.19, 2.89, 0.27), 0.047],
      ])
      return { leaves, wood }
    }
    if (species === 'round') {
      leaves.bough(new V(0.18, 4.98, -0.07), 2.46, 2.83, 2.78)
      leaves.crown(new V(-1.14, 3.57, 0.39), 1.26, 1.22, 1.5, 0.96, 10, 6, 32)
    } else {
      leaves.bough(new V(-0.08, 4.91, 0.08), 1.93, 3.04, 0.79)
    }
    for (let i = 0; i < 3; i++) {
      const a = 3.04 + gold * i
      const span = species === 'poplar' ? 0.89 : 1.46
      wood.limb([
        [fork.clone().lerp(crook, 0.17 * i), 0.157],
        [radial(a, span * 0.46, 2.68 + 0.33 * i), 0.116],
        [radial(a + 0.18, span, 3.48 + 0.53 * i), 0.024],
      ])
    }
    return { leaves, wood }
  }

  // Keep the weeping willow's long branches and hanging fringe distinct.
  const count = 11
  for (let k = 0; k < count; k++) {
    const a = k * gold
    const t = k / (count - 1)
    const span = 2.02 * (1 - 0.86 * t * t) * (0.98 + 0.198 * cos(7.28 * k))
    const y = 4.51 + 2.54 * t + 0.29 * sin(k * 8.23)
    const pos = radial(a, span, y)
    const jointY = Math.max(fork.y, y - 1.94)
    const joint =
      jointY < crook.y
        ? fork.clone().lerp(crook, (jointY - fork.y) / (crook.y - fork.y))
        : crook.clone().lerp(head, (jointY - crook.y) / (head.y - crook.y))
    const knee = radial(a + 0.17 * sin(k * 5), span * 0.8, y - 0.82)
    wood.limb([
      [joint, 0.109 - 0.046 * t],
      [radial(a - 0.15, span * 0.42, y - 1.27), 0.081 - 0.028 * t],
      [knee, 0.049 - 0.016 * t],
      [pos, 0.016],
    ])
    const r = 1.15 * (1 + 0.12 * sin(a * 3))
    const height = r * 0.956
    const light = 0.96 + 0.14 * t + 0.046 * cos(5 * a)
    leaves.crown(pos, r, height, a, light, 9, 5, 23)
    if (k % 2 === 0 && k < count - 1) {
      const twig = pos.clone().add(radial(a + 1.47, r * 0.8, height * 0.26))
      wood.limb([
        [knee, 0.034],
        [twig, 0.012],
      ])
      leaves.crown(twig, r * 0.49, height * 0.65, a + 1.12, light, 7, 4, 7)
    }
    if (k < 7) {
      for (let i = -1; i <= 1; i++) {
        const az = a + i * 0.31
        const len = 1.16 + 0.38 * cos(k * 5 + i * 2)
        leaves.willowTips(radial(az, span, y), az, len, light)
      }
    }
  }
  return { leaves, wood }
}
type Plant = { matrix: T.Matrix4; tint: T.Color }
const greens = ['#b0c56f', '#9cba72', '#b7c977', '#aabe73', '#bacb72', '#9eb870', '#b4c66e', '#a4bc72']
const autumn = ['#c67840', '#789542', '#c79b35', '#8f9a43', '#e39834', '#729346', '#d36347', '#b49746']

// Ease an entire tree away as its trunk crosses the camera boom. Use
// a shared threshold per pixel so layers of overlapping fronds have
// the same coverage as a single layer. The depth pass keeps full shade.
export function clearSightline(material: T.MeshLambertMaterial, subject: T.Vector3, crown?: T.Vector3) {
  const tree = !!crown
  const patch = material.onBeforeCompile
  const id = material.customProgramCacheKey()
  material.customProgramCacheKey = () => id + (tree ? ':tree' : ':bush')
  material.onBeforeCompile = (shader, renderer) => {
    patch.call(material, shader, renderer)
    shader.uniforms.subject = { value: subject }
    if (tree) shader.uniforms.crown = { value: crown }
    const header = 'uniform vec3 subject; varying float obstruction;\n'
    shader.vertexShader =
      header +
      (tree ? 'uniform vec3 crown;\n' : '') +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      // The orbit camera can pass right through a canopy even when
      // there is no active character. Only fade a tree at the lens.
      obstruction = 0.;
      ${
        tree
          ? `
      vec3 eye = cameraPosition - instanceMatrix[3].xyz;
      float radialScale = max(length(instanceMatrix[0].xz),length(instanceMatrix[2].xz));
      float base = crown.y * instanceMatrix[1].y;
      float top = crown.z * instanceMatrix[1].y;
      // An eye below the lowest leaves only intersects the trunk. Ease
      // out to the full width above the sparse tips, not a metre below.
      float skirt = smoothstep(base-.12,base+.24*(top-base),eye.y);
      float reachAtEye = mix(.84, crown.x*radialScale+.2, skirt);
      float inside = 1.-smoothstep(reachAtEye,reachAtEye+.91,length(eye.xz));
      obstruction = inside*(1.-smoothstep(top,top+1.3,eye.y));`
          : ''
      }
      if(subject.y > -50.){
        vec2 arm = cameraPosition.xz - subject.xz;
        vec2 delta = instanceMatrix[3].xz - subject.xz;
        float reach = max(.01, length(arm));
        float along = dot(delta, arm / reach);
        float t = clamp(along / reach,0.,1.);
        float d = length(delta - arm*t);
        float radius = ${tree ? 'mix(1.02, 2.62, t)' : '.78'};
        obstruction = max(obstruction, smoothstep(.0, .67, along) * (1.-smoothstep(radius, radius+.87, d)));
      }
      `,
      )
    shader.fragmentShader =
      header +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
      #include <alphatest_fragment>
      float fade = obstruction;
      #ifdef USE_MAP
        fade=max(fade,1.-smoothstep(.76,1.34,vViewPosition.z));
        if(subject.y > -50.){
          // Long boughs can reach the lens even with the trunk off to
          // one side. Mask those leaves along the actual view ray too.
          vec3 centre = -(viewMatrix * vec4(subject, 1.)).xyz;
          float depth = vViewPosition.z;
          if(depth < centre.z && centre.z > .01){
            float t = depth / centre.z;
            float d = length(vViewPosition.xy - t * centre.xy);
            float clear = max(1.-smoothstep(1.15,2.04,d), 1.-smoothstep(1.2,2.45,depth));
            fade = max(fade, clear * smoothstep(.05,.61,centre.z-depth));
          }
        }
      #endif
      // Interleaved gradient noise avoids diagonal stripes in the transition.
      float threshold = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(fade > threshold) discard;
      `,
      )
  }
}

export function markLeafCoverage(material: T.MeshLambertMaterial) {
  // The GPU needs unmodified alpha for edge coverage. Only scale it
  // when writing covered samples to the portrait material mask.
  material.blendSrc = T.OneFactor
  material.blendDst = T.ZeroFactor
  material.blendSrcAlpha = T.ConstantAlphaFactor
  material.blendDstAlpha = T.ZeroFactor
  material.blendAlpha = 0.2
  material.onBeforeRender = (renderer) => {
    material.blending = renderer.getRenderTarget()?.texture.userData.furMask
      ? T.CustomBlending
      : T.NormalBlending
  }
}

export class Grove {
  readonly atlas = leafAtlas()
  readonly breeze = new T.Vector3(0, -2000, -2000)
  readonly subject = new T.Vector3(0, -100, 0)
  private rows = new Map<Species, Map<string, Plant[]>>()
  private orchard = new Map<Species, Plant[]>()
  pruneStands = false
  private summer: boolean
  constructor(summer: boolean) {
    this.summer = summer
  }
  private add(
    species: Species,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    tint: T.Color,
  ) {
    // Flowers are culled per instance even on foot. Group them across
    // several blocks to avoid a separate draw for each small window box.
    const largeBatch = species === 'belt' || species === 'foliage' || species === 'bloom' || species === 'daisies'
    const cell = largeBatch ? 256 : species === 'shrub' || species === 'grass' ? 64 : 128
    const tile = Math.floor(x / cell) + ',' + Math.floor(z / cell)
    let cells = this.rows.get(species)
    if (!cells) this.rows.set(species, (cells = new Map()))
    let row = cells.get(tile)
    if (!row) cells.set(tile, (row = []))
    const matrix = new T.Matrix4()
      .makeRotationY(angle)
      .scale(new V(w, h, d))
      .setPosition(x, y, z)
    row.push({ matrix, tint })
    return matrix
  }
  // Face the blossom out of the bed. A turn around its local axis varies
  // the petal positions independently of the direction of the stem.
  flower(kind: Flower, x: number, y: number, z: number, r: number, yaw: number, tilt: number, colour: string) {
    const matrix = this.add(kind, x, y, z, r, r, r, yaw, new T.Color(colour))
    matrix.multiply(new T.Matrix4().makeRotationX(tilt))
    matrix.multiply(new T.Matrix4().makeRotationY(x * 7.19 + z * 5.71 + y * 3.03))
  }
  foliage(x: number, y: number, z: number, radius: number, height: number, angle: number) {
    const tint = new T.Color(this.summer ? '#fffdf5' : '#ffc49a').multiplyScalar(0.93 + 0.13 * sin(4.5 * angle))
    this.add('foliage', x, y, z, radius, height, radius, angle, tint)
  }
  stalk(x: number, y: number, z: number, radius: number, h: number, angle: number) {
    this.add('stalk', x, y, z, radius, h, radius, angle, new T.Color(this.summer ? '#fffde9' : '#e4aa88'))
  }
  grass(x: number, z: number, angle: number) {
    if (inPicnic(x, z, 0.45)) return
    const inGlade = Math.abs(x + 19.55) < 4 && Math.abs(z - 112.4) < 4
    const hero = Math.min(Math.hypot(x + 18.59, z - 112.8), Math.hypot(x + 20.42, z - 112.06))
    const size = (0.65 + 0.22 * sin(angle * 4)) * (inGlade && hero < 1.54 ? 0.55 : 1)
    const shade = new T.Color('#64994f').lerp(new T.Color('#b8d361'), 0.5 + 0.47 * sin(angle * 3.8))
    this.add('grass', x, 0, z, 1.09 * size, size, size, angle, shade)
    if (cos(angle * 6.1) > 0.61 && (!inGlade || (sin(angle * 1.91) > -0.46 && hero > 1.21))) {
      this.add(
        'daisies',
        x,
        0,
        z,
        size,
        size,
        size,
        angle,
        new T.Color(sin(angle) > 0.63 ? '#ff997f' : cos(3.72 * angle) > 0.56 ? '#ffce62' : '#fff9e9'),
      )
    }
  }
  belt(x: number, y: number, z: number, r: number, h: number, angle: number, i: number) {
    const tint = new T.Color((this.summer ? greens : autumn)[i]).multiplyScalar(0.87)
    this.add('belt', x, y, z, r, h, r * 0.96, angle, tint)
  }
  tree(x: number, z: number, h: number, index: number, bloom?: string, willow = false, petals?: string) {
    // Break the repeated sequence on evenly spaced avenues without
    // consuming any of the random draws used for other campus objects.
    const v = sin(x * 12.31 + z * 3.72 + 2.16 * sin(x * 1.66 + z * 1.89))
    const a = cos(z * 4.13 - x * 6.71)
    const species = willow ? 'willow' : !bloom && v < -0.83 ? 'poplar' : v > 0.66 ? 'wide' : 'round'
    const tint = new T.Color(this.summer ? (bloom ?? greens[index % 8]) : autumn[index % 8])
    tint.multiplyScalar(1.03 + 0.075 * a)
    const scale = h / 8
    // Prune the avenue between the east stand and the service road into
    // narrow crowns. Retain the full height and the trunk's collision point.
    const stand = grandstands[1]
    const clearance = x - (stand.x + stand.w / 2 + 0.33)
    const narrow = this.pruneStands && clearance > 0 && clearance < 3 && Math.abs(z - stand.z) < stand.d / 2 + 4
    const matrix = narrow
      ? this.add(species, x, 0, z, Math.min(scale, clearance / 4.53), scale, scale * 0.71, 0, tint)
      : this.add(species, x, 0, z, scale * (1 + 0.09 * a), scale, scale * (0.95 - 0.07 * a), a * PI, tint)
    if (this.summer && bloom && petals && !willow) {
      let row = this.orchard.get(species)
      if (!row) this.orchard.set(species, (row = []))
      row.push({ matrix, tint: new T.Color(petals) })
    }
  }
  bush(x: number, y: number, z: number, w: number, h: number, d: number, angle: number) {
    const v = sin(x * 2.71 + z * 13.26 + y * 16)
    const tint = new T.Color('#91ad57').lerp(new T.Color('#c2d55d'), 0.57 + 0.26 * v)
    const vine = y > 1.2 || w < 0.51
    const onLawn = !vine && y < 0.8 && w > 0.8
    const size = onLawn ? 0.94 + v * 0.21 : 1 + v * 0.1
    this.add(vine ? 'vine' : 'shrub', x, onLawn ? y * size : y, z, w, h * size, d, angle, tint)
  }
  hedge = (x: number, z: number, w: number, h: number, d: number, angle = 0, base = 0) => {
    const length = Math.max(w, d)
    const r = Math.min(w, d) * 0.5
    const n = Math.ceil(length / (r * 1.74))
    const yaw = angle + (w > d ? PI / 2 : 0)
    // Leave the raised kerb clear of leaf tips, even on the outside of a bend.
    const spread = base > 0 ? r * 0.8 : r
    const dx = sin(yaw),
      dz = cos(yaw)
    // Vary the spacing by moving shared boundaries. The inner shells
    // overlap at every joint and the outermost crowns round off the ends.
    const seed = x * 1.79 + z * 0.913
    const pitch = length / (n + 0.42)
    const reach = pitch * n * 0.5
    let start = -reach
    for (let i = 0; i < n; i++) {
      const phase = seed + i * gold
      const end = i + 1 === n ? reach : pitch * (i + 1 + 0.117 * sin(phase * 1.64)) - reach
      const t = (start + end) * 0.5
      const bend = sin(1.01 * t + seed + 0.61 * cos(phase))
      const offset = spread * (0.16 * bend + 0.068 * sin(phase * 2.23))
      const u = x + t * dx + offset * dz,
        v = z + t * dz - offset * dx
      // Broad patches of new growth, then the individual crown. Use
      // the bed coordinates so the rest of the planting keeps its seed.
      const patch = cos(1.21 * t + seed + 0.83 * sin(0.83 * t - seed))
      const peak = 0.51 * patch + 0.49 * sin(phase * 1.79 + bend * 1.17)
      const height = h * (1.016 + 0.097 * peak + 0.16 * Math.max(0, peak))
      const width = spread * (0.96 + 0.111 * cos(phase) + 0.052 * patch)
      const tint = new T.Color('#afc661').multiplyScalar(1 + 0.07 * patch + 0.05 * sin(phase))
      this.add(
        'hedge',
        u,
        base + height * 0.47,
        v,
        width,
        height * 0.52,
        0.78 * (end - start),
        yaw + 0.094 * cos(phase * 1.26) + (sin(phase * 3.1 + patch) > 0 ? PI : 0),
        tint,
      )
      start = end
    }
  }
  glade() {
    // A low fringe of grass in the glade. Draw a soft, irregular clearing
    // around the two standing positions so the feet remain visible.
    for (let i = 1; i < 480; i++) {
      const x = -25 + 10.5 * ((i * 0.754877666) % 1),
        z = 105.5 + 10.4 * ((i * 0.56984029) % 1)
      const aisle = Math.abs(z - 112.5 - 0.53 * sin((x + 21) * 1.11))
      const s = 0.16 + 0.31 * (0.5 + 0.5 * sin(x * 2.53 - z * 3.17)) + 0.18 * cos(x * 2.07 + z * 0.94)
      const size = s * T.MathUtils.smoothstep(aisle, 0.18, 1.68)
      if (size < 0.135 || inPicnic(x, z, 0.27)) continue
      const tint = new T.Color('#79a652').lerp(new T.Color('#bad865'), 0.51 + 0.44 * sin(i * 2.518))
      this.add('grass', x, 0, z, size * 1.37, size, size * 1.28, i * gold, tint)
    }
  }
  finish(scene: T.Scene) {
    for (const [species, cells] of this.rows) {
      const orchard = this.orchard.get(species)
      const blossoms = orchard && new HerbShape()
      const parts = sculpt(species, blossoms)
      const crown =
        'wood' in parts && parts.wood ? parts.leaves.crownBounds(species === 'belt' ? 0 : 0.82) : undefined
      const shapes = blossoms ? { ...parts, flowers: blossoms } : parts
      for (const [part, shape] of Object.entries(shapes)) {
        const foliage = part === 'leaves'
        const geometry = shape.geometry(foliage ? crown : undefined, species === 'wide')
        const cutout = foliage && species !== 'grass'
        const material = new T.MeshLambertMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          map: cutout ? this.atlas : null,
          alphaTest: cutout ? 0.319 : 0,
          alphaToCoverage: cutout,
        })
        if (cutout) markLeafCoverage(material)
        if (part === 'flowers') material.onBeforeCompile = flowerMaterial
        if (foliage) {
          material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\nnormal *= faceDirection;',
            )
            if (cutout) {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                'outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.8,.86,1.),.31);\n#include <opaque_fragment>',
              )
            }
          }
        }
        if (species === 'grass' || species === 'daisies') {
          // Anchor the root. Apply wind and foot displacement in metres so
          // neighbouring clumps and their flowers bend in the same direction.
          const patch = material.onBeforeCompile
          const id = material.customProgramCacheKey()
          material.customProgramCacheKey = () => id + ':breeze'
          material.onBeforeCompile = (shader, renderer) => {
            patch.call(material, shader, renderer)
            shader.uniforms.breeze = { value: this.breeze }
            shader.vertexShader =
              'uniform vec3 breeze;\n' +
              shader.vertexShader.replace(
                '#include <project_vertex>',
                `
              vec3 pos=(instanceMatrix*vec4(transformed,1.)).xyz;
              float tip=smoothstep(0.,.39,pos.y);
              float air=.029*sin(pos.x*1.29+pos.z*.69+breeze.x*2.2)+.012*sin(pos.z*2.9+breeze.x*4.8);
              vec2 offset=pos.xz-breeze.yz;
              float press=1.-smoothstep(.05,.74,length(offset));
              pos.xz+=tip*(vec2(air,.45*air)+offset*.94*press);
              pos.y*=1.-press*.64;
              vec4 mvPosition=modelViewMatrix*vec4(pos,1.);
              gl_Position=projectionMatrix*mvPosition;
            `,
              )
          }
        } else if (species !== 'shrub' && species !== 'hedge') {
          // Keep the low hedge visible. It marks the walkable edge of the lawn.
          clearSightline(material, this.subject, crown)
        }
        const groups = part === 'flowers' && orchard ? [orchard] : cells.values()
        for (const row of groups) {
          const mesh = new T.InstancedMesh(geometry, material, row.length)
          mesh.name = 'grove-' + species + '-' + part
          mesh.userData.grove = true
          mesh.userData.flower = part === 'flowers'
          mesh.userData.plant = foliage
          mesh.castShadow = species !== 'belt' && species !== 'grass' && species !== 'daisies'
          mesh.receiveShadow = true
          row.forEach(({ matrix, tint }, i) => {
            mesh.setMatrixAt(i, matrix)
            if (foliage || part === 'flowers') mesh.setColorAt(i, tint)
          })
          mesh.computeBoundingSphere()
          if (species === 'grass' || species === 'daisies') mesh.userData.sprays = true
          scene.add(mesh)
        }
      }
    }
    this.rows.clear()
    this.orchard.clear()
  }
}
