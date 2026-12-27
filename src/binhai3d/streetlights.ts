import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Streetlight = 'lantern' | 'garden' | 'shore' | 'street' | 'avenue' | 'boulevard'

// Shared landmark for the lantern socket and banner bracket, in metres.
export const lanternHeight = 3.5

const iron = '#455968'
const slate = '#344653'
const brass = '#c79759'
const steel = '#7e8e9b'
const rim = '#243848'
const milk = '#fff2ce'

function solid(g: T.BufferGeometry, paint: string) {
  g.deleteAttribute('uv')
  const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
  const tint = new T.Color(paint)
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, tint.r, tint.g, tint.b)
  return g.setAttribute('color', colors)
}

// Rotate an ordered cross-section about Y. Split the normals at each ledge
// and paint the two ends of a band independently for the glass and recesses.
type Course = [radius: number, height: number, paint: string, topPaint?: string]
function turn(sides: number, radius: number, height: number, ...steps: Course[]) {
  const normals: number[] = [],
    pos: number[] = [],
    col: number[] = [],
    tri: number[] = []
  for (const [r, y, paint, topPaint = paint] of steps) {
    const start = pos.length / 3
    const low = new T.Color(paint),
      high = new T.Color(topPaint)
    const slope = new T.Vector2(y - height, radius - r).normalize()
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides
      const x = Math.cos(a),
        z = -Math.sin(a)
      // On the axis, adjacent wedges share the same vertical normal.
      for (const rad of [radius, r]) {
        if (rad === 0) normals.push(0, Math.sign(slope.y), 0)
        else normals.push(slope.x * x, slope.y, slope.x * z)
      }
      pos.push(radius * x, height, radius * z, r * x, y, r * z)
      col.push(low.r, low.g, low.b, high.r, high.g, high.b)
      const u = start + i * 2,
        v = start + ((i + 1) % sides) * 2
      if (radius) tri.push(u, v, u + 1)
      if (r) tri.push(v, v + 1, u + 1)
    }
    radius = r
    height = y
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(tri)
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return g
}

// A cast foot and a continuous, gently tapered shaft. Bury the bottom as
// the plaza, pavements and verge have slightly different elevations.
function column(h: number, paint: string, base: number, tip: number) {
  const post = turn(
    12,
    0.225,
    -0.05,
    [0.225, 0.165, slate],
    [0.216, 0.185, iron],
    [0.161, 0.185, iron],
    [0.152, 0.625, slate, iron],
    [0.163, 0.64, iron],
    [0.163, 0.688, brass],
    [0.148, 0.704, iron],
    [base, 0.775, iron],
    [tip, h, paint],
  )
  // Leave a narrow, raised fastening lip on the pavement.
  const parts = [post]
  for (let i = 0; i < 4; i++) {
    const bolt = new T.CylinderGeometry(0.016, 0.02, 0.023, 6)
    parts.push(solid(bolt.translate(0.188, 0.193, 0).rotateY((i * Math.PI) / 2), '#827361'))
  }
  return parts
}

// The lantern stiles and the open supports under a garden reflector both
// splay out from the stem. Their ends are inside the metal sockets.
function struts(count: number, y: number, h: number, r: number, spread: number, gauge: number) {
  const parts: T.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const rib = new T.CylinderGeometry(gauge, gauge, Math.hypot(h, spread), 6, 1, true)
    rib.rotateZ(-Math.atan2(spread, h)).translate(r + spread * 0.5, y + h * 0.5, 0)
    parts.push(solid(rib.rotateY((i * 2 * Math.PI) / count), slate))
  }
  return parts
}

// Six flush panes share a warm centre and cooler sky at the upper edge.
// The gradient lives on the glass, so the effect needs no light sources
// or overlapping transparent passes.
function glazing() {
  const sides = []
  const sky = new T.Color('#b4d1dd')
  const warm = new T.Color('#fff1b7').multiplyScalar(1.65)
  for (let i = 0; i < 6; i++) {
    const pane = new T.PlaneGeometry(1, 1, 4, 6)
    const { position, uv } = pane.attributes
    const colors = []
    for (let k = 0; k < position.count; k++) {
      const u = uv.getX(k) - 0.5
      const v = uv.getY(k)
      const radius = 0.178 + v * 0.114
      position.setXYZ(k, u * radius, 0.375 + 0.73 * v, radius * Math.cos(Math.PI / 6))
      const bulb = Math.exp(-u * u * 6 - (v - 0.38) ** 2 * 7)
      const tint = new T.Color('#ddaf78').lerp(sky, v).lerp(warm, bulb)
      tint.multiplyScalar(1.04 - 0.18 * Math.abs(u) - 0.33 * Math.pow(v, 6) - 0.21 * Math.pow(1 - v, 6))
      colors.push(tint.r, tint.g, tint.b)
    }
    pane.deleteAttribute('uv')
    pane.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    pane.computeVertexNormals()
    sides.push(pane.rotateY((i * Math.PI) / 3))
  }
  return sides
}

function lantern() {
  // Build the head relative to the socket so the post can change height.
  const cup = turn(
    12,
    0.075,
    -0.01,
    [0.119, -0.01, rim],
    [0.125, 0.04, brass],
    [0.108, 0.065, iron],
    [0.088, 0.14, slate],
    [0.135, 0.257, iron],
    [0.226, 0.326, slate],
    [0.226, 0.372, iron],
    [0.221, 0.393, brass],
    [0.145, 0.393, rim],
  )
  const roof = turn(
    6,
    0,
    1.075,
    [0.383, 1.075, rim],
    [0.396, 1.099, slate],
    [0.396, 1.126, brass],
    [0.42, 1.147, iron],
    [0.42, 1.192, iron],
    [0.335, 1.213, slate],
    [0.116, 1.351, iron],
    [0.066, 1.351, slate],
    [0.066, 1.416, brass],
    [0, 1.445, brass],
  )
  const light = [cup, ...glazing(), roof, ...struts(6, 0.359, 0.745, 0.186, 0.117, 0.027)]
  return [...column(lanternHeight, iron, 0.1, 0.076), ...light.map((g) => g.translate(0, lanternHeight, 0))]
}

function garden() {
  const neck = turn(
    10,
    0.072,
    3.64,
    [0.148, 3.712, slate],
    [0.148, 3.754, brass],
    [0.155, 3.796, iron],
    [0, 3.796, rim],
  )
  const canopy = turn(
    16,
    0,
    3.94,
    [0.151, 3.953, milk],
    [0.234, 4.05, milk, '#ffdfa0'],
    [0.28, 4.09, slate],
    [0.439, 4.09, '#e8c894'],
    [0.494, 4.115, rim],
    [0.506, 4.176, iron],
    [0.469, 4.209, steel],
    [0.123, 4.273, iron],
    [0, 4.273, iron],
  )
  return [...column(3.68, steel, 0.103, 0.078), neck, canopy, ...struts(4, 3.773, 0.348, 0.125, 0.267, 0.029)]
}

// The lamp sits on the tangent of the bend. Its lower lens is recessed
// inside a dark gasket, and the casing closes all the way over the top.
function arm(y: number, reach: number, size: number, distant: boolean) {
  const tilt = 0.124
  const bend = 0.475
  const endAngle = Math.PI / 2 - tilt
  const elbow = bend * (1 - Math.cos(endAngle))
  const level = y + bend * Math.sin(endAngle) + (reach - elbow) * Math.tan(tilt)
  // Concentrate the rings in the elbow. The straight reach only needs
  // its end ring, regardless of how far it projects over the road.
  const turns = distant ? 7 : 10
  const tube = solid(new T.CylinderGeometry(1, 1, 1, distant ? 8 : 12, turns + 1, true), steel)
  const { position, normal } = tube.attributes
  for (let i = 0; i < position.count; i++) {
    const ring = Math.round((0.5 + position.getY(i)) * (turns + 1))
    const a = Math.min(1, ring / turns) * endAngle
    const sin = Math.sin(a),
      cos = Math.cos(a)
    const x = position.getX(i),
      z = position.getZ(i)
    const along = ring > turns ? (reach - 0.24 * size - elbow) / sin : 0
    const r = ring > turns ? 0.062 : 0.075
    position.setXYZ(
      i,
      bend * (1 - cos) + along * sin + r * x * cos,
      y + bend * sin + along * cos - r * x * sin,
      r * z,
    )
    normal.setXYZ(i, x * cos, -x * sin, z)
  }
  const head = distant
    ? turn(
        12,
        0,
        -0.132,
        [0.101, -0.122, milk],
        [0.165, -0.078, milk],
        [0.233, -0.046, rim],
        [0.243, 0.012, iron],
        [0.216, 0.073, '#94a4ad'],
        [0.141, 0.14, '#93a0aa'],
        [0, 0.16, steel],
      )
    : turn(
        12,
        0,
        -0.132,
        [0.121, -0.12, '#fdf1d2'],
        [0.166, -0.078, '#f8f0da', '#cfccc6'],
        [0.18, -0.078, rim],
        [0.226, -0.057, slate],
        [0.243, -0.034, rim],
        [0.243, 0.012, iron],
        [0.222, 0.073, '#93a0aa'],
        [0.156, 0.134, '#94a4ad'],
        [0.078, 0.155, '#889ba8'],
        [0, 0.155, steel],
      )
  head
    .scale(size * 2.12, size, size)
    .rotateZ(tilt)
    .translate(reach, level, 0)
  if (distant) return [tube, head]
  const socket = turn(
    10,
    0.059,
    -0.075,
    [0.087, -0.075, rim],
    [0.087, -0.043, iron],
    [0.092, 0.033, iron],
    [0.083, 0.076, slate],
    [0.055, 0.076, rim],
  )
  const offset = reach - 0.563
  socket.rotateZ(tilt - Math.PI / 2).translate(offset, level - 0.563 * Math.tan(tilt), 0)
  return [tube, socket, head]
}

export function streetlightGeometry(kind: Streetlight) {
  if (kind === 'lantern') return mergeGeometries(lantern())
  if (kind === 'garden') return mergeGeometries(garden())
  // The promenade beyond the west lake is outside the walking boundary.
  // Keep the silhouette and the open support, omit the small trim rings.
  if (kind === 'shore') {
    const stem = turn(
      7,
      0.19,
      -0.05,
      [0.153, 0.695, slate],
      [0.104, 0.774, iron],
      [0.078, 3.654, steel],
      [0.15, 3.784, slate],
      [0, 3.791, brass],
    )
    const cap = turn(
      9,
      0,
      3.94,
      [0.234, 4.054, milk],
      [0.482, 4.101, '#dac194'],
      [0.506, 4.182, iron],
      [0, 4.28, steel],
    )
    return mergeGeometries([stem, cap, ...struts(3, 3.725, 0.401, 0.087, 0.288, 0.043)])
  }
  // The long arm follows local +X. The secondary arm on Xuefu Road
  // sits lower and reaches back over the pedestrian side.
  const campus = kind === 'street'
  const h = campus ? 4.48 : kind === 'avenue' ? 8.32 : 9.17
  const parts = campus
    ? column(h, steel, 0.109, 0.075)
    : [
        turn(
          8,
          0.24,
          -0.05,
          [0.24, 0.17, slate],
          [0.185, 0.217, iron],
          [0.161, 0.735, slate],
          [0.129, 0.797, iron],
          [0.075, h, steel],
        ),
      ]
  // Clear the kerb even at the wide verge on the service road.
  const reach = campus ? 2.2 : kind === 'boulevard' ? 3.46 : 2.57
  parts.push(...arm(h, reach, campus ? 1 : 1.24, !campus))
  if (kind === 'boulevard') {
    const joint = turn(
      10,
      0.07,
      7.43,
      [0.117, 7.467, slate],
      [0.117, 7.604, iron],
      [0.105, 7.623, slate],
      [0.072, 7.623, iron],
    )
    parts.push(joint, ...arm(7.52, 1.69, 1, true).map((g) => g.rotateY(Math.PI)))
  }
  return mergeGeometries(parts)
}
