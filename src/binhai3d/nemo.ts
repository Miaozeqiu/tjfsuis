import * as T from 'three'
import { plushShell, smoothMin } from './plushShell'
import { faceGroom, Part } from './plushPart'
import { assembleStudent, collarRest } from './plushBody'

const { abs, sin, cos, exp, hypot, max, sqrt, PI } = Math
const { smoothstep, clamp } = T.MathUtils
const bell = (n: number) => exp(-n * n)
const patch = (x: number, y: number, w: number, h: number) => bell(x / w) * bell(y / h)
const shade = (color: T.Color, occlusion: number) => color.multiplyScalar(1 - clamp(occlusion, 0, 0.91))
// Keep the chest a little darker than the paws, with less baked-in yellow.
const cream = new T.Color('#e2d6c5')
const honey = new T.Color('#f3a933')
const toast = new T.Color('#cc4a0b')
const amber = '#df690d'
const ruby = '#b8141c'
const eyeLine = 0.188
const eyeSpacing = 0.355
const height = 0.777
const tuft = (x: number, y: number) => 0.015 * sin(39 * x + 9 * y) + 0.009 * cos(51 * y - 17 * x)

// Shared centre of the nose mesh and its contact mass, relative to the skull.
export const noseOffset = { x: 0, y: -0.1, z: 0.59 } as const

// The eyes and the fur sample the same deformed surface in skull space.
function sculpt(p: T.Vector3, c?: T.Color) {
  const { x, y, z } = p
  const a = abs(x)
  const front = smoothstep(z, 0.013, 0.657)
  // Give the lower cheeks a soft flare below the ears. Keep the nape
  // round even when it tips towards the camera.
  const ruff =
    0.69 * bell((y + 0.232) / 0.356) +
    smoothstep(z, -0.41, 0.32) * (0.47 * bell((y + 0.232 + 0.074 * z) / 0.102) + 0.22 * bell((y + 0.042) / 0.068))
  const cheek = patch(a - 0.59, y + 0.265, 0.44, 0.328)
  const orbital = patch(a - eyeSpacing, y - eyeLine, 0.133, 0.166)
  // Form a stop below the eyes. The brow stays upright while the narrow
  // bridge meets the top of the nose, clear of the two wider cheek pads.
  const brow = patch(x, y - 0.34, 0.75, 0.355)
  const bridge = patch(x, y - 0.116, 0.232, 0.275)
  const ridge = patch(x, y + 0.13, 0.21, 0.14)
  const stop = smoothstep(-y + 0.025 * bell(x / 0.25), -0.12, 0.1)
  const barrel = exp(-((x / 0.56) ** 4 + ((y + 0.3) / 0.445) ** 4))
  const pad = hypot((hypot(x, 0.066) - 0.24) / 0.314, (y + 0.35) / 0.3)
  const lobe = bell(pad) + 0.16 * (1 - smoothstep(pad, 0.742, 1.24))
  const cleft = patch(x, y + 0.584, 0.035, 0.09)
  const mouth = patch(x, y + 0.665 - 0.072 * bell(x / 0.132), 0.174, 0.039)
  const jaw = patch(x, y + 0.69, 0.455, 0.28)
  const muzzle = stop * (0.108 * barrel + 0.069 * lobe)
  p.set(
    0.418 * x * (1 + 0.087 * ruff + 0.119 * y * y - 0.052 * y + 0.26 * front * lobe + 0.106 * front * jaw),
    0.394 * (y + 0.046 * y * (1 - y * y) + front * (0.009 * cleft - 0.078 * lobe - 0.038 * jaw + 0.008 * bridge)),
    0.38 * z * (1 - 0.034 * y + 0.096 * y * y) +
      front *
        (0.052 * brow +
          0.012 * bridge +
          0.051 * ridge +
          muzzle +
          0.03 * cheek +
          0.054 * jaw -
          0.007 * orbital -
          0.014 * (cleft + mouth)),
  )
  if (!c) return
  const fuzz = tuft(x, y)
  // A narrow stripe over the forehead fans out into both muzzle pads.
  const blaze =
    0.102 + 0.01 * y + 0.061 * bell((y - 0.066) / 0.137) - hypot(x + 0.009 * sin(5 * y), max(0, y - 0.782))
  const lip = 0.141 - 1.098 * a ** 1.936 - y + 0.07 * bell((a - 0.58) / 0.21)
  const mask = max(blaze, lip) + 0.76 * fuzz
  c.lerp(honey, 0.92 * smoothstep(y, -0.047, 0.73))
  c.lerp(toast, 0.714 * smoothstep(-y, 0.047, 0.571) + 0.057 * (1 - front))
  const temple = patch(a - 0.661, y - 0.676, 0.244, 0.246) * smoothstep(z, -0.452, 0.126)
  c.lerp(toast, 0.42 * temple)
  c.lerp(cream, smoothstep(mask, -0.079, 0.087) * smoothstep(z, 0.24, 0.46))
  // As the head nods, a pale wedge of undercoat opens above the collar.
  const nape = 0.402 + 0.822 * a
  const boundary = T.MathUtils.lerp(nape, 0.741, smoothstep(z, -0.562, 0.044))
  c.lerp(cream, smoothstep(-y + 0.43 * fuzz, boundary - 0.078, boundary + 0.071))
  const underPad = smoothstep(-y, 0.377, 0.631) * bell((pad - 1.14) / 0.237)
  shade(
    c,
    front *
      (0.4 * orbital +
        0.39 * cleft +
        0.31 * mouth +
        0.133 * underPad +
        0.18 * patch(x, y + 0.246, 0.212, 0.135)) +
      0.199 * smoothstep(-y, 0.368, 0.959) +
      0.107 * (1 - front) * ruff +
      0.057 * cheek +
      0.16 * temple,
  )
}

// A single field owns the skull and both ears. The root blends through
// the temple, while a shallow depression in the front leaves a soft rim.
const scalpRadius = 0.4
const innerEar = new T.Color('#e79570')
function earField(x: number, y: number, z: number, color?: T.Color) {
  if (x < 0.036 || y < 0.012 || z < -0.14 || z > 0.335) return 1
  const v = (y - 0.304) / 0.266
  const u = (x - 0.25 - 0.014 * v * v) / (0.173 * (1 - 0.345 * v))
  const depth = (z - 0.087 + 0.042 * u - 0.023 * u * u - 0.081 * smoothstep(v, -0.59, 1)) / 0.147
  const bowl = hypot(1.18 * u, 1.15 * (v + 0.075))
  const front = smoothstep(depth, -0.22, 0.36)
  const hollow = front * (1 - smoothstep(bowl, 0.49, 1.08))
  const w = depth + 0.765 * hollow
  if (color) {
    color.set(amber).lerp(honey, 0.84 * smoothstep(v, -0.26, 0.92))
    const inner = 1 - smoothstep(bowl + tuft(u, v), 0.84, 1.12)
    const rim = smoothstep(v + 0.41 * u, -0.51, 0.16)
    color.lerp(cream, inner * rim * smoothstep(w, 0.18, 0.48))
    color.lerp(innerEar, 0.64 * hollow * smoothstep(-v, -0.77, 0.15))
    shade(color, 0.2 * smoothstep(-v, -0.08, 0.76) + 0.17 * hollow + 0.1 * smoothstep(-w, -0.43, 0.5) + 0.04)
  }
  return 0.148 * (sqrt(u * u + v * v + w * w) - 1)
}

// Follow the slope of the temple, fading into the skull at the midline.
export function earLevel(p: T.Vector3) {
  return p.y + 0.19 * (abs(p.x) - 0.25) - 0.65 * (p.z - 0.12) ** 2
}

// The same continuous head → root → tip coordinate drives skin and fur.
export function earBend(p: T.Vector3, level = earLevel(p)) {
  return smoothstep(abs(p.x), 0.01, 0.153) * smoothstep(level, 0.181, 0.412) + smoothstep(level, 0.412, 0.603)
}

function face(material: T.Material) {
  const earBrush = new T.Vector3()
  const head = new Part((p, brush) => {
    const length = faceGroom(p, brush)
    const ear = smoothstep(earBend(p), 0, 0.9)
    if (!ear) return length
    earBrush.set(Math.sign(p.x) * (0.55 - 1.64 * abs(p.x)), 1, 0.19)
    brush.lerp(earBrush, ear)
    return T.MathUtils.lerp(length, 0.95, ear)
  })
  const eyes = new Part()
  const socket = onFace(eyeSpacing, eyeLine)
  const shell = plushShell((x, y, z) => {
    const scalp = sqrt(x * x + y * y + z * z) - scalpRadius
    return smoothMin(scalp, earField(x, y, z), 0.055)
  }, { step: 0.015, centre: 31, halfDepth: 29, floor: 29, height: 71 })

  // Sculpt the face in the same unit coordinates as the eye sockets.
  // Away from the skull only the ear profile shapes the surface.
  const pos = shell.getAttribute('position')
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const point = new T.Vector3(), unit = new T.Vector3(), detail = new T.Vector3()
  const c = new T.Color(), earTone = new T.Color()
  for (let i = 0; i < pos.count; ++i) {
    point.fromBufferAttribute(pos, i)
    const { x, y, z } = point
    const radius = point.length()
    unit.copy(point).divideScalar(radius)
    c.set(amber)
    sculpt(detail.copy(unit), c)
    const lift = radius - scalpRadius
    const ear = earField(abs(x), y, z, earTone)
    c.lerp(earTone, smoothstep(lift - ear, -0.074, 0.117))
    point.addScaledVector(detail.addScaledVector(unit, -scalpRadius), 1 - smoothstep(lift, 0, 0.103))
    pos.setXYZ(i, point.x, point.y, point.z)
    colors.setXYZ(i, c.r, c.g, c.b)
  }
  head.coat(shell, colors)
  head.fibres(shell, 39480, (p) => {
    const ruff =
      0.73 +
      0.69 * bell((p.y + 0.092) / 0.084) * smoothstep(abs(p.x), 0.21, 0.407) +
      0.13 * bell((p.y - 0.245) / 0.134)
    const eye = hypot((abs(p.x) - socket.x) / 0.068, (p.y - socket.y) / 0.089)
    const face = (0.115 + 0.605 * smoothstep(eye, 0.74, 1.13)) * (1 - 0.58 * smoothstep(p.z, 0.465, 0.57))
    const length = T.MathUtils.lerp(ruff, face, smoothstep(p.z, 0.18, 0.314))
    const fringe = 0.9 - 0.42 * smoothstep(p.y, 0.338, 0.557)
    return T.MathUtils.lerp(length, fringe, smoothstep(earBend(p), 0, 1))
  })
  function onFace(x: number, y: number) {
    const p = new T.Vector3(x, y, sqrt(max(0, 1 - x * x - y * y)))
    sculpt(p)
    return p
  }
  const iris = new T.Color('#ff8737')
  for (const side of [-1, 1]) {
    eyes.form(
      '#100d12',
      side * socket.x,
      0,
      socket.z + 0.004,
      0.04,
      0.059,
      0.031,
      -5,
      (p, c) => {
        const r = hypot(p.x, p.y)
        const crescent = bell((r - 0.786) / 0.124) * smoothstep(-p.y, 0.161, 0.635)
        c.lerp(iris, 0.86 * crescent)
        p.x *= 1 - 0.033 * p.y
        p.z -= 0.09 * p.y
      },
      -0.04 * side,
      0.36 * side,
    )
  }
  // Inset twin nostrils in a single soft triangular wedge of leather.
  head.form('#252327', noseOffset.x, noseOffset.y, noseOffset.z, 0.093, 0.089, 0.072, -4, (p, c) => {
    const { x, y, z } = p
    const pore = patch(abs(x) - 0.471, y + 0.378, 0.167, 0.14) * smoothstep(z, 0.26, 0.806)
    p.x *= 1 + 0.178 * y + 0.041 * (1 - y * y)
    p.y += (0.061 - 0.026 * y * y) * x * x - 0.038 * y * y * y
    // Tuck the underside and both corners into the white muzzle.
    const recess = 0.19 * Math.min(0, y) ** 2 + 0.09 * x * x
    p.z = z * (1 + 0.115 * y) + 0.2 * y - recess - 0.19 * pore
    shade(c, 0.54 * smoothstep(-y, -0.79, 0.57) + 0.37 * pore)
  })
  const mesh = head.assemble(material)
  mesh.position.set(0, height, 0.06)
  const look = eyes.assemble(material)
  look.position.y = socket.y
  mesh.add(look)
  for (const s of [-1, 1]) {
    const ear = new T.Group()
    ear.position.set(0.25 * s, 0.324, 0.115)
    mesh.add(ear)
  }
  return mesh
}

function collar(material: T.Material) {
  const band = new Part(),
    coin = new Part()
  // A flat leather strap with rolled edges and a shallow pressed channel.
  const halfWidth = 0.048
  const profile = ([
    [-.039, -1], [-.011, -1], [-.003, -.96], [.001, -.86], [.001, -.73],
    [-.002, -.66], [-.002, -.58], [0, -.50], [.002, 0], [0, .50],
    [-.002, .58], [-.002, .66], [.001, .73], [.001, .86], [-.003, .96],
    [-.011, 1], [-.039, 1], [-.05, .82], [-.05, -.82], [-.039, -1],
  ] as const).map(([r, y]) => new T.Vector2(0.296 + r, halfWidth * y))
  const strap = new T.LatheGeometry(profile, 88).scale(1.026, 1, 1.055)
  const colour = new T.Color(ruby)
  const shape = strap.getAttribute('position'), normals = strap.getAttribute('normal')
  const normal = new T.Vector3()
  const count = shape.count
  const leather = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; ++i) {
    const x = shape.getX(i), z = shape.getZ(i)
    shape.setY(i, shape.getY(i) + 0.111 * x * x - 0.4 * max(0, z) ** 3)
    // The band rises over the shoulders, then dips at the pendant.
    // Transform the profile normals by the inverse transpose of that bend.
    normal.fromBufferAttribute(normals, i)
    normal.x -= 0.222 * x * normal.y
    normal.z += 1.2 * max(0, z) ** 2 * normal.y
    normal.normalize()
    normals.setXYZ(i, normal.x, normal.y, normal.z)
    const edge = abs(profile[i % profile.length]!.y) / halfWidth
    const value = 1 + .27 * bell((edge - .81) / .092) - .32 * bell((edge - .61) / .09)
    leather.setXYZ(i, value * colour.r, value * colour.g, value * colour.b)
  }
  strap.setAttribute('color', leather)
  band.add(strap, ruby, 0, 0, 0)
  const buckle = band.assemble(material)
  buckle.position.set(0, collarRest.y, collarRest.z)
  buckle.rotation.x = collarRest.angle
  const gold = (geo: T.BufferGeometry, color: string, y: number, z: number) => {
    geo.setAttribute(
      'plushSurface',
      new T.Float32BufferAttribute(new Float32Array(geo.attributes.position!.count).fill(4), 1),
    )
    coin.add(geo, color, 0, y, z)
  }
  const disk = new T.CylinderGeometry(0.078, 0.078, 0.024, 48).rotateX(PI * 0.5)
  gold(disk, '#a75111', -0.086, 0.006)
  gold(new T.TorusGeometry(0.073, 0.011, 10, 56), '#ffb832', -0.086, 0.018)
  gold(new T.TorusGeometry(0.049, 0.0038, 8, 44), '#864209', -0.086, 0.018)
  gold(new T.TorusGeometry(0.018, 0.0047, 9, 22).rotateY(PI * 0.5), '#fec340', -0.008, 0.007)
  // Raised lettering on the struck face. Fit the strokes within
  // the recessed centre, including the small counters of the O.
  const glyphs = [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ],
    [
      [0, 0.5],
      [0.81, 0.5],
    ],
    [
      [0, 0],
      [0, 1],
      [0.5, 0.35],
      [1, 1],
      [1, 0],
    ],
    [
      [0.25, 0],
      [0, 0.24],
      [0, 0.78],
      [0.25, 1],
      [0.75, 1],
      [1, 0.78],
      [1, 0.24],
      [0.75, 0],
      [0.25, 0],
    ],
  ]
  glyphs.forEach((path, i) => {
    const letter = [0, 1, 1, 2, 3][i]!
    const pts = path.map(
      ([x, y]) => new T.Vector3(-0.034 + 0.0185 * letter + 0.013 * x!, 0.016 * (y! - 0.5), 0.018),
    )
    for (let k = 1; k < pts.length; k++) {
      const stroke = new T.TubeGeometry(new T.LineCurve3(pts[k - 1]!, pts[k]!), 1, 0.00174, 5)
      gold(stroke, '#ec9c27', -0.086, 0)
    }
  })
  const tag = coin.assemble(material)
  tag.position.set(0, -0.042, 0.314)
  tag.rotation.x = -0.186
  buckle.add(tag)
  return buckle
}

// Keep the standard campus joint order so selection, collisions, skinning
// and cast shadows all use the very same model at every distance.
export function corgi(material: T.Material) {
  const band = collar(material)
  const dock = new T.Group()
  dock.position.set(0, -0.171, -0.345)
  return assembleStudent('nemo', material, face(material), noseOffset, dock, band)
}
