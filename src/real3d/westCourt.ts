import * as T from 'three'
import { type Model, type XZ, pi } from '../binhai3d/model'
import { Joinery } from './entrance'

// A11, A13, A17. Rectified to the two southern wings. The straight part
// of the wall faces east. Both returns fall away towards the street.
const rear = -86.9
const mid = 38
const half = 6.46
const segments = 18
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
  const paved = (x: number, z: number) =>
    x >= -105 &&
    x <= -64 &&
    z >= 15 &&
    z <= 64 &&
    (test.isPointInPath(court, x, z) || test.isPointInPath(verge, x, z) || test.isPointInStroke(court, x, z))
  return {
    paved,
    // The ground atlas also defines the grass and litter masks. Both
    // materials sit on the terrain itself, including the lip at the kerb.
    paint(c: CanvasRenderingContext2D) {
      c.fillStyle = '#bd6b59'
      c.fill(verge)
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
        if (!paved(u, v) && trees.every(([a, b]) => Math.hypot(a - u, b - v) > 3.72)) return [u, v]
      }
    },
    install(m: Model, nav: CanvasRenderingContext2D) {
      nav.save()
      nav.fillStyle = '#fff'
      nav.fill(court)
      nav.fill(verge)
      nav.restore()
      whiteWall(m)
    },
  }
}

function whiteWall(m: Model) {
  const masonry = new Joinery()
  const chalk = '#efece2'
  // Cut sloping panels rather than stepping the top course at every joint.
  function panel(a: XZ, b: XZ, low: number, high: number, end: number, depth: number, color: string) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const yaw = Math.atan2(dx, dz)
    const length = Math.hypot(dx, dz)
    const geo = new T.BoxGeometry(depth, 1, length + 0.012)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) < 0 ? low : pos.getZ(i) < 0 ? high : end)
    geo.computeVertexNormals()
    masonry.add(geo.rotateY(yaw), (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, color)
  }
  function wall(a: XZ, b: XZ, h: number, end: number) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const yaw = Math.atan2(dx, dz)
    const d = Math.hypot(dx, dz)
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2
    panel(a, b, -0.06, h, end, 0.43, chalk)
    panel(a, b, -0.08, 0.28, 0.28, 0.57, '#81786e')
    const pitch = -Math.atan2(end - h, d)
    masonry.add(
      new T.BoxGeometry(0.56, 0.11, d / Math.cos(pitch) + 0.026).rotateX(pitch).rotateY(yaw),
      x,
      (h + end) / 2,
      z,
      '#e3daca',
    )
    m.obstacles.push({ x, z, w: 0.55, d, h: Math.max(h, end), yaw })
  }
  wall([rear, mid - half], [rear, mid + half], 3.88, 3.88)
  for (const side of [-1, 1]) {
    const height = (t: number) => 0.61 + 2.48 * (1 - t ** 1.16)
    for (let j = 0; j < segments; j++) {
      const a = j / segments,
        b = (j + 1) / segments
      wall(returnPoint(side, a), returnPoint(side, b), height(a), height(b))
    }
    // Recessed horizontal courses on either side of the round relief.
    for (const y of [1.23, 2.94]) masonry.box(rear + 0.23, y, mid + side * 3.68, 0.073, 0.07, 4.44, '#c6bca7')
    for (let j = 1; j < 6; j++) {
      const z = mid + side * j * 1.082
      masonry.box(rear + 0.218, 0.74, z, 0.012, 0.83, 0.013, '#aea596')
    }
  }
  masonry.finish(
    m.scene,
    'west-court-wall',
    new T.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.87,
      vertexColors: true,
    }),
  )
  // Only the silhouette of the medallion is resolved by the aerial views.
  m.disk(rear + 0.247, 2.18, mid, 0.914, '#b7a576', pi / 2)
  m.disk(rear + 0.292, 2.18, mid, 0.852, '#38434b', pi / 2)
  m.disk(rear + 0.34, 2.18, mid, 0.658, '#bbab7c', pi / 2)
  m.disk(rear + 0.381, 2.18, mid, 0.62, '#43545a', pi / 2)
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++)
      m.box(
        rear + 0.438,
        1.96 + i * 0.09,
        mid + 0.214 * side,
        0.042,
        0.05,
        0.431,
        '#d8c08c',
        0,
        0,
        -side * 0.32,
      )
  // Two short steps along the wall. Keep the main apron open to the road.
  for (const [i, h] of [0.15, 0.3].entries())
    m.box(rear + 0.71 - i * 0.19, h * 0.5, mid, 1.09 - i * 0.39, h, 13.04, '#aea89b')
  m.obstacles.push({ x: rear + 0.71, z: mid, w: 1.09, d: 13.04, h: 0.3 })
}
