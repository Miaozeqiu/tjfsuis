import * as T from 'three'
import { towerFront } from './details'
import type { Model, XYZ } from './model'

const edge = '#d9d6c6',
  iron = '#788184',
  seal = '#383e41'

function brace(m: Model, a: XYZ, b: XYZ, r: number, color = iron) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  m.pole(
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    r,
    Math.hypot(dx, dy, dz),
    color,
    -Math.atan2(dx, Math.hypot(dy, dz)),
    Math.atan2(dz, dy),
  )
}

// A18 and A30. The dishes face out over the square. Keep the whole
// reflector (including the lip and its reinforcing ribs) off the rooms.
const receivers = [
  [-26.9, 2.18, 2.91, 1.13, 0.26],
  [-26.9, 5.35, 2.12, 1.06, 0.38],
  [-18.63, 5.06, 2.04, 1.08, -0.33],
  [25.39, 5.16, 2.07, 1.41, -0.32],
  [26.38, 1.06, 2.22, 0.85, -0.91],
] as const

function dishes(m: Model, h: number) {
  const profile: T.Vector2[] = []
  // Parabolic section z = .32 r². Revolve about Y then point the axis along Z.
  for (let i = 0; i <= 10; i++) profile.push(new T.Vector2(i / 10, 0.32 * (i / 10) ** 2))
  profile.push(new T.Vector2(1.018, 0.32), new T.Vector2(1.018, 0.279))
  const geo = new T.LatheGeometry(profile, 48)
  geo.rotateX(Math.PI / 2)
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.61,
    metalness: 0.16,
    envMapIntensity: 0.53,
  })
  const reflectors = new T.InstancedMesh(geo, material, receivers.length)
  reflectors.name = 'main-roof-reflectors'
  reflectors.castShadow = reflectors.receiveShadow = true
  const pose = new T.Object3D()
  receivers.forEach(([x, z, y, r, yaw], index) => {
    pose.position.set(x, h + y, z)
    pose.rotation.set(-0.53, yaw, 0, 'YXZ')
    pose.scale.setScalar(r)
    pose.updateMatrix()
    reflectors.setMatrixAt(index, pose.matrix)
    reflectors.setColorAt(index, new T.Color('#becdcd').multiplyScalar(0.84 + 0.19 * m.rand()))
    const point = (u: number, v: number, w: number): XYZ =>
      new T.Vector3(u, v, w).applyMatrix4(pose.matrix).toArray()
    const hub = point(0, 0, -0.12)
    m.box(hub[0], h + 0.46, hub[2], 1.7, 0.38, 1.43, '#9e9c91')
    m.box(hub[0], h + 0.69, hub[2], 0.73, 0.1, 0.68, iron)
    brace(m, [hub[0], h + 0.73, hub[2]], hub, 0.102)
    brace(m, point(0, 0, -0.25), point(0, 0, 0.04), 0.16, seal)
    const focal = 1 / (4 * 0.32)
    brace(m, point(0, 0, focal - 0.04), point(0, 0, focal + 0.16), 0.093, seal)
    brace(m, point(0, 0, focal - 0.07), point(0, 0, focal), 0.117, edge)
    for (let k = 0; k < 12; k++) {
      const t = (k * Math.PI) / 6
      const rib = (q: number, offset: number) =>
        point(q * Math.cos(t), q * Math.sin(t), 0.32 * q * q + offset)
      if (k % 4 === 1) brace(m, rib(0.94, 0), point(0, 0, focal + 0.06), 0.018, seal)
      for (let j = 0; j < 3; j++) brace(m, rib(j / 3, -0.049), rib((j + 1) / 3, -0.049), 0.021)
    }
  })
  m.scene.add(reflectors)
}

// The little dark rectangles in A18 are separate windows with a pale
// central mullion. The matching doors and pipe runs are visible in A30.
function plantRoom(m: Model, h: number, s: number) {
  const x = 17.8 * s,
    z = -1.67
  // Recess the panes by 19 cm. Keep the wall clear of the projected
  // sills and reuse the campus glazing shader for the view into each bay.
  const render = '#c7c7ba'
  m.box(x, h + 1.79, z, 9.56, 3.07, 5.66, render)
  m.box(x, h + 0.49, z, 9.68, 0.43, 6.29, iron)
  m.box(x, h + 3.33, z, 9.87, 0.21, 6.45, edge)
  m.box(x, h + 3.47, z, 9.66, 0.09, 6.26, seal)
  for (let k = -3; k <= 3; k++) m.box(x + 1.3 * k, h + 3.525, z, 0.048, 0.042, 6.17, '#545959')
  for (const face of [-1, 1]) {
    const b = z + face * 3.106,
      skin = z + face * 2.955
    m.box(x, h + 0.5925, skin, 9.56, 0.675, 0.25, render)
    m.box(x, h + 2.9875, skin, 9.56, 0.675, 0.25, render)
    m.box(x, h + 1.79, skin, 3.04, 1.72, 0.25, render)
    for (const k of [-1, 1]) {
      const u = x + 2.54 * k
      m.box(x + 4.17 * k, h + 1.79, skin, 1.22, 1.72, 0.25, render)
      m.opening(u, z + face * 2.865, h + 0.93, 2.04, 1.72, face > 0 ? 0 : Math.PI, 0, 2, 0.81)
      m.box(u, h + 1.79, z + face * 2.931, 0.064, 1.72, 0.091, edge)
      m.box(u, h + 1.79, z + face * 2.935, 2.04, 0.056, 0.096, edge)
      m.box(u, h + 0.822, b + face * 0.09, 2.38, 0.12, 0.29, '#b0b1a8')
    }
    m.pole(x + s * 4.6, h + 1.85, b + face * 0.12, 0.083, 3.1, '#929597')
  }
  const end = x + s * 4.798
  m.box(end, h + 1.55, z, 0.085, 2.58, 1.82, '#657477')
  for (const j of [-1, 1]) {
    m.box(end + s * 0.062, h + 1.56, z + j * 0.429, 0.056, 2.45, 0.807, '#909c9a')
    m.box(end + s * 0.137, h + 1.41, z + j * 0.116, 0.112, 0.34, 0.038, seal)
    m.box(end + s * 0.097, h + 2.12, z + j * 0.429, 0.035, 0.54, 0.59, seal)
    for (let i = 0; i < 6; i++)
      m.box(end + s * 0.142, h + 1.92 + i * 0.079, z + j * 0.429, 0.09, 0.025, 0.57, iron)
  }
  m.box(end + s * 0.4, h + 0.355, z, 0.8, 0.18, 2.12, '#aba8a0')
  for (let i = 0; i < 3; i++) {
    const a = s * (24.95 + 2.9 * i),
      b = -4.88
    for (const j of [-1, 1]) m.box(a + j * 0.86, h + 0.43, b, 0.32, 0.34, 2.32, '#aaa399')
    m.box(a, h + 1.04, b, 2.43, 0.91, 2.08, '#b0b7ae')
    m.box(a, h + 1.04, b + 1.045, 2.27, 0.66, 0.08, seal)
    for (let k = -3; k <= 3; k++) m.box(a, h + 1.04 + k * 0.085, b + 1.106, 2.28, 0.031, 0.071, iron)
    m.pole(a, h + 1.513, b, 0.881, 0.075, seal)
    for (let k = -5; k <= 5; k++)
      m.box(a + k * 0.145, h + 1.568, b, 0.043, 0.039, 2 * Math.sqrt(0.765 - (k * 0.145) ** 2), iron)
  }
  for (let j = 0; j < 2; j++) {
    const b = -3.43 + j * 0.235
    brace(m, [x + s * 4.71, h + 0.66, b], [s * 31.2, h + 0.66, b], 0.088)
    for (let i = 0; i < 3; i++) {
      const a = s * (24.86 + 2.9 * i + j * 0.23)
      brace(m, [a, h + 0.66, b], [a, h + 0.89, -3.93], 0.088)
    }
  }
  // Antenna stays run to the rear edge rather than crossing the dishes.
  const tip: XYZ = [x + s * 3.96, h + 7.33, z - 2.52]
  m.pole(tip[0], h + 5.41, tip[2], 0.043, 3.98, iron)
  for (const i of [-1, 1]) brace(m, tip, [x + i * 4.23, h + 3.53, z + 2.87], 0.015, iron)
  brace(m, tip, [s * 27, h + 1.46, -7.77], 0.015, iron)
}

export function mainDeck(m: Model, h: number) {
  const original = m.boxBatch
  m.boxBatch = 'main-deck'
  cornices(m, h)
  for (const s of [-1, 1]) {
    // A08: a continuous red apron wraps the two short sides too.
    for (const face of [-1, 1]) {
      const eave: XYZ = [s * 35.38, h + 0.23, face * 9.34],
        cap: XYZ = [s * 33.53, h + 1.49, face * 7.76]
      m.quad(
        'roof-apron',
        [[s * 12.42, h + 0.23, face * 9.34], eave, cap, [s * 12.42, h + 1.49, face * 7.76]],
        '#ffffff',
      )
      m.quad('roof-apron', [eave, [s * 35.38, h + 0.23, 0], [s * 33.53, h + 1.49, 0], cap], '#ffffff')
      m.box(s * 22.99, h + 1.46, face * 7.76, 21.21, 0.14, 0.27, edge)
      m.box(s * 22.99, h + 0.86, face * 7.76, 21.21, 1.21, 0.19, '#d6d3c6')
      brace(m, eave, cap, 0.062, '#88443e')
    }
    m.box(s * 33.53, h + 0.86, 0, 0.19, 1.21, 15.63, '#d6d3c6')
    m.box(s * 33.53, h + 1.46, 0, 0.27, 0.14, 15.72, edge)
    m.box(s * 23.1, h + 0.275, 0, 20.99, 0.046, 15.47, '#505255')
    for (let k = -6; k <= 6; k++) m.box(s * 23.1, h + 0.307, k * 1.147, 20.97, 0.025, 0.071, '#636565')
    plantRoom(m, h, s)
  }
  dishes(m, h)
  m.boxBatch = original
}

// A07: the north half-gable and its oculus stop at the tower wall.
export function wingTrim(m: Model, s: number, h: number) {
  const dx = 9.45,
    rise = (3.24 * dx) / 10.45
  m.quad(
    'solid',
    [
      [35 * s, h, 0],
      [44.45 * s, h, 0],
      [35 * s, h + 0.16 + rise, 0],
      [35 * s, h + 0.16 + rise, 0],
    ],
    '#953f36',
  )
  const pitch = -s * Math.atan(rise / dx)
  m.box(s * 39.725, h + 0.22 + rise / 2, 0, 10.22, 0.37, 0.58, edge, 0, pitch)
  m.box(s * 39.725, h + rise / 2 - 0.096, 0, 10, 0.14, 0.39, '#baab96', 0, pitch)
  m.arch(s * 36.91, h + 1.17, -0.097, 0.752, 0.146, edge, true)
  m.disk(s * 36.91, h + 1.17, -0.098, 0.71, seal)
  for (const a of [-1, 1]) m.box(s * 36.91 + a * 0.189, h + 1.17, -0.164, 0.065, 1.28, 0.069, edge)
  for (const j of [-1, 1]) {
    const x = 34 * s + 10.23 * j,
      start = s === j ? 0 : 9
    m.box(x, h + 0.22, (start + 29) / 2, 0.45, 0.13, 29 - start, '#675453')
    m.box(x + 0.19 * j, h + 0.3, (start + 29) / 2, 0.074, 0.19, 29 - start, '#91887b')
  }
  for (let i = 0; i < 44; i++)
    m.pole(34 * s, h + 3.43, 9.23 + i * 0.453, 0.171, 0.485, i % 2 ? '#9d4a40' : '#a85248', 0, Math.PI / 2)
}

// The central dormer sits over a projecting bay. All these dimensions
// follow the same setback as the masonry so the cornice wraps its cheeks.
function cornices(m: Model, h: number) {
  const cream = '#e4ddcb',
    shade = '#ac9f89',
    trim = '#f2edde'
  for (const sign of [-1, 1]) {
    const front = sign > 0 ? towerFront : 9
    const depth = front - 8.76
    // The courses on either side run under the rolled metal covering.
    for (const [y, thick, over, width, paint] of [
      [-0.51, 0.19, 0.24, 23.95, shade],
      [-0.38, 0.13, 0.4, 24.32, cream],
      [-0.17, 0.33, 0.54, 24.65, cream],
      [0.053, 0.119, 0.72, 25.02, trim],
      [0.21, 0.2, 0.64, 24.88, shade],
      [0.382, 0.18, 0.81, 25.28, cream],
      [0.56, 0.21, 0.83, 25.43, trim],
      [1.02, 0.73, 0.39, 24.94, cream],
      [1.427, 0.1, 0.56, 25.13, shade],
      [1.541, 0.14, 0.68, 25.39, trim],
    ] as const) {
      m.box(0, h + y, sign * (8.76 + (depth + over) / 2), width, thick, depth + over, paint)
    }
    for (const end of [-1, 1]) {
      const x = end * 12.04
      m.box(x, h + 1, sign * (front + 0.31), 0.74, 1.04, 0.48, trim)
      m.box(x, h + 1.59, sign * (front + 0.31), 0.91, 0.156, 0.72, cream)
      m.box(x, h + 1.71, sign * (front + 0.31), 0.73, 0.12, 0.54, trim)
      // Narrow vertical drip seams in the panel between the end blocks.
      for (let j = 0; j < 4; j++)
        m.box(end * (5.31 + 1.64 * j), h + 1.02, sign * (front + 0.399), 0.038, 0.66, 0.02, shade)
    }
    // Break the bright edge with a dark underside, an ogee and a drip lip.
    for (const [y, thick, over, paint] of [
      [-0.545, 0.106, 0.4, shade],
      [-0.418, 0.167, 0.48, cream],
      [-0.296, 0.086, 0.54, shade],
      [-0.193, 0.146, 0.62, cream],
      [-0.066, 0.11, 0.71, trim],
      [0.07, 0.17, 0.81, cream],
      [0.191, 0.074, 0.84, shade],
    ] as const) {
      for (const s of [-1, 1]) {
        const start = 11.83,
          end = 35 + over
        m.box(
          (s * (start + end)) / 2,
          h + y,
          sign * (9 + over * 0.5),
          end - start,
          thick,
          over + 0.028,
          paint,
        )
      }
      m.box(sign * (35 + over * 0.5), h + y, 0, over + 0.028, thick, 17.97, paint)
    }
    for (let j = -12; j <= 12; j++) {
      const x = j * 0.943
      m.box(x, h - 0.395, sign * (front + 0.278), 0.32, 0.31, 0.38, cream)
    }
    // The deep ledge at the foot of the attic casts a continuous shadow
    // over the piers, turning at the corners below each return.
    for (const [base, thick, out, paint] of [
      [-3.73, 0.11, 0.43, shade],
      [-3.61, 0.16, 0.5, cream],
      [-3.44, 0.18, 0.65, trim],
      [-3.31, 0.084, 0.72, shade],
    ] as const) {
      m.box(0, h + base, sign * (8.8 + (depth + out) / 2), 23.44 + out * 2, thick, depth + out, paint)
      m.box(sign * (35 + out * 0.5), h + base, 0, out, thick, 18 + out * 2, paint)
      for (const flank of [-1, 1])
        m.box(
          flank * (35 + 11.72 + out) * 0.5,
          h + base,
          sign * (9 + out * 0.5),
          35 - 11.72 - out,
          thick,
          out + 0.026,
          paint,
        )
    }
  }
}

// A08: 32 overlapping courses per pitch. The bottom edge of each course
// stands proud of the preceding tile. The same quads cast and receive sun.
export function wingPitch(m: Model, x: number, h: number) {
  const count = 32
  for (const sign of [-1, 1]) {
    const a = sign > 0 ? 29 : 0,
      b = 29 - a
    const p = (i: number, z: number, extra = 0): XYZ => [
      x + sign * 10.45 * (1 - i / count),
      h + 0.16 + (3.24 * i) / count + extra,
      z,
    ]
    for (let i = 0; i < count; i++) {
      const shift = 0.039 + 0.005 * Math.sin(i * 11.76 + x)
      const tone = ['#f4edeb', '#ede9dd', '#fffaf3', '#f8ece8'][i % 4]
      m.quad('roof', [p(i, a, shift), p(i, b, shift), p(i + 1, b), p(i + 1, a)], tone)
      m.quad('roof', [p(i, a), p(i, b), p(i, b, shift), p(i, a, shift)], '#88544d')
      for (const end of [a, b])
        m.quad('roof', [p(i, end), p(i, end, shift), p(i + 1, end), p(i + 1, end)], tone)
    }
  }
  m.box(x, h + 3.4, 14.5, 0.26, 0.23, 29.2, '#853e36')
}
