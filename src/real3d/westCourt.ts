import * as T from 'three'
import type { Planting } from '../binhai3d/scenery'
import { type Model, type XZ, pi } from '../binhai3d/model'
import { courtShelter } from './courtShelter'
import { historyFace, monument } from './historyRelief'

// A11, A13, A17. Rectified to the two southern wings. The straight part
// of the wall faces east. Both returns fall away towards the street.
const rear = -86.9
const mid = 38
const half = 6.46
const segments = 36
function returnPoint(side: number, t: number): XZ {
  const a = (t * pi) / 2
  return [rear + 14.4 * (1 - Math.cos(a)), mid + side * (half + 9.08 * Math.sin(a))]
}

export function westCourt() {
  const court = new Path2D()
  court.moveTo(-67.84, 22.46)
  for (const side of [-1, 1])
    for (let i = 0; i <= segments; i++)
      court.lineTo(...returnPoint(side, side > 0 ? i / segments : 1 - i / segments))
  court.lineTo(-67.84, 53.54)
  court.closePath()
  const verge = new Path2D(
    'M-65.4 16.3 L-65.4 63.3 L-87 63.3 L-95 58.6 L-103.8 58.6 L-103.8 53.8 ' +
      'Q-96 53.1 -94 48.1 L-92.3 36 L-86 39 Q-85 53 -72.5 53.5 L-72.5 22.4 Z',
  )
  const test = document.createElement('canvas').getContext('2d')!
  test.lineWidth = 1.88
  const courtBounds = (x: number, z: number) =>
    x >= -105 &&
    x <= -64 &&
    z >= 15 &&
    z <= 64 &&
    (test.isPointInPath(court, x, z) || test.isPointInPath(verge, x, z) || test.isPointInStroke(court, x, z))
  // Root boxes are flush with the paved border on the teaching side.
  const pits = [
    [-90.68, 48.74, 7.68, 2],
    [-84.78, 54.04, 6.35, 5],
    [-77.19, 55.25, 6.77, 0],
  ]
  const soil = new Path2D()
  for (const [x, z] of pits) soil.rect(x - 0.78, z - 0.78, 1.56, 1.56)
  const underRoof = (x: number, z: number) => x < -92 && x > -121 && z > 31 && z < 50.2
  return {
    paved: (x: number, z: number) => courtBounds(x, z) && !test.isPointInPath(soil, x, z),
    shelter: courtShelter,
    transplant(x: number, z: number) {
      return (
        courtBounds(x, z) ||
        underRoof(x, z) ||
        (x < -66 && x > -77 && z > 16 && z < 22.4) ||
        (x > -88.8 && x < -83 && z > 22 && z < 30)
      )
    },
    // The ground atlas also defines the grass and litter masks. Both
    // materials sit on the terrain itself, including the lip at the kerb.
    paint(c: CanvasRenderingContext2D) {
      c.fillStyle = '#bd6b59'
      c.fill(verge)
      c.fillStyle = '#624634'
      c.fill(soil)
      c.fillStyle = '#bea998'
      c.fillRect(-104.1, 33.3, 9.42, 14.04)
      c.fillStyle = '#afbabf'
      c.fill(court)
      c.strokeStyle = '#ece0cf'
      c.lineWidth = 0.25
      c.stroke(court)
    },
    // Transplant the old grove onto the bank behind the wall. Keep the
    // seeded crown draws so no other district changes with this footprint.
    bank(x: number, z: number, trees: XZ[]): XZ | undefined {
      for (let i = 0; i < 27; i++) {
        const u = -90.6 - 4.49 * (i % 3) + 0.68 * Math.sin(i + x)
        const v = 15.83 + ((i * 5.271 + z) % 33)
        if (
          !underRoof(u, v) &&
          !courtBounds(u, v) &&
          trees.every(([a, b]) => Math.hypot(a - u, b - v) > 3.72)
        )
          return [u, v]
      }
    },
    install(m: Model, nav: CanvasRenderingContext2D, planting: Planting, trees: XZ[]) {
      nav.save()
      nav.fillStyle = '#fff'
      nav.fill(court)
      nav.fill(verge)
      nav.fillRect(-104.1, 33.3, 9.42, 14.04)
      nav.restore()
      for (const [x, z, h, index] of pits) {
        trees.push([x, z])
        planting.crown(m, x, h * 0.61, z, h * 0.284, index, h)
        planting.contact(x, z, 2.09, 2.09)
        m.box(x, 0.045, z, 1.56, 0.036, 1.56, '#624634')
        for (const s of [-1, 1]) {
          m.box(x + s * 0.764, 0.089, z, 0.126, 0.126, 1.65, '#928675')
          m.box(x, 0.089, z + s * 0.764, 1.406, 0.126, 0.126, '#b0a491')
        }
        m.obstacles.push({ x, z, w: 1.61, d: 1.61, h })
      }
      whiteWall(m)
    },
  }
}

// Sweep the same cross-section along the curve, including the end faces.
// Texture distance follows the inside of the wall so type turns the corner
// without stretching. The plinth stays level as the coping falls away.
function whiteWall(m: Model) {
  const spine: { x: number; z: number; nx: number; nz: number; h: number }[] = []
  for (const side of [1, -1]) {
    if (side === -1) spine.push({ x: rear, z: mid, nx: 1, nz: 0, h: 3.72 })
    for (let i = 0; i <= segments; i++) {
      const t = side > 0 ? 1 - i / segments : i / segments
      const [x, z] = returnPoint(side, t)
      const a = (t * pi) / 2
      const nx = 9.08 * Math.cos(a),
        nz = -side * 14.4 * Math.sin(a)
      const l = Math.hypot(nx, nz)
      spine.push({ x, z, nx: nx / l, nz: nz / l, h: 3.72 - 3.02 * t ** 1.24 })
    }
  }
  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const lengths = [0]
  for (let i = 1; i < spine.length; i++) {
    const a = spine[i - 1],
      b = spine[i]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const d = Math.hypot(dx, dz)
    lengths.push(lengths[i - 1] + d)
    m.obstacles.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      w: 0.49,
      d,
      h: Math.max(a.h, b.h),
      yaw: Math.atan2(dx, dz),
    })
  }
  const span = lengths[lengths.length - 1]
  // A negative y is measured down from the top edge.
  type Section = [offset: number, y: number]
  const foot: Section = [0.21, 0]
  const profile: [Section, string][] = [
    [[0.21, 0.085], '#a9a499'],
    [[0.19, 0.1], '#dfd9c8'],
    [[0.19, -0.158], '#ffffff'],
    [[0.218, -0.158], '#b7b4a8'],
    [[0.218, -0.13], '#ded9ca'],
    [[0.268, -0.13], '#b1a99b'],
    [[0.268, -0.026], '#f3f0e7'],
    [[0.245, -0.001], '#fffdf4'],
    [[-0.235, -0.001], '#efece1'],
    [[-0.253, -0.02], '#e1ddcf'],
    [[-0.253, -0.13], '#d5cec1'],
    [[-0.19, -0.13], '#bfb7a8'],
    [[-0.19, 0], '#e5e4dc'],
  ]
  function point(i: number, [offset, y]: Section, tint: T.Color, strip = -1) {
    const a = spine[i]
    const height = y < 0 ? a.h + y : y
    vertices.push(a.x + a.nx * offset, height, a.z + a.nz * offset)
    colors.push(tint.r, tint.g, tint.b)
    if (strip >= 0) uv.push((2 * lengths[i]) / span - strip, (height / 4 + 1 - strip) * 0.5)
    else uv.push(0.002, 0.955)
  }
  let prev = foot
  for (const [end, color] of profile) {
    const tint = new T.Color(color)
    // Duplicate the centre seam behind the badge to start a new UV strip.
    const middle = segments + 1
    for (let strip = 0; strip < 2; strip++) {
      for (let j = 0; j <= middle; j++) {
        const i = strip * middle + j
        const k = vertices.length / 3
        point(i, prev, tint, color === '#ffffff' ? strip : -1)
        point(i, end, tint, color === '#ffffff' ? strip : -1)
        if (j) indices.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
    }
    prev = end
  }
  for (const i of [0, spine.length - 1]) {
    const tint = new T.Color('#eeeade')
    const k = vertices.length / 3
    point(i, [0, 0.4], tint)
    const rim = [foot, ...profile.map(([p]) => p), foot]
    if (i) rim.reverse()
    for (const p of rim) {
      const j = vertices.length / 3
      point(i, p, tint)
      if (j > k + 1) indices.push(k, j - 1, j)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const wall = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map: historyFace(span, m.budget?.atlasEdge),
      vertexColors: true,
      roughness: 0.89,
    }),
  )
  wall.name = 'west-court-wall'
  wall.castShadow = wall.receiveShadow = true
  m.scene.add(wall)
  monument(m, rear, mid)
}
