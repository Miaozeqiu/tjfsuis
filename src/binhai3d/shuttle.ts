import * as T from 'three'
import { machangdaoOpen } from '../campus/access'
import { type Model, pi } from './model'
import { Parts } from './vehicleParts'

const axles = [-3.97, 3.82] as const
const axleY = 0.56,
  well = 0.625,
  lip = 0.03
// Keep the step, doors and interruption in the rub strip on one centreline.
const door = axles[0] + well + lip + 0.57
const teal = '#327a69',
  metal = '#adb1af'

// Cut both wheel wells into the actual skirt. The dark chassis ends inside
// the tyres, so the gap stays open even from a low, oblique camera.
function skirt() {
  const body = new Parts()
  const outline = new T.Shape()
  outline.moveTo(-5.9, 0.415)
  for (const u of axles) {
    outline.lineTo(u - well, 0.415)
    outline.lineTo(u - well, axleY)
    outline.absarc(u, axleY, well, pi, 0, true)
    outline.lineTo(u + well, 0.415)
  }
  outline.lineTo(5.9, 0.415)
  outline.lineTo(5.9, 1.22)
  outline.lineTo(-5.9, 1.22)
  outline.closePath()
  const shell = new T.ExtrudeGeometry(outline, {
    depth: 2.51,
    curveSegments: 16,
    bevelSegments: 2,
    bevelThickness: 0.015,
    bevelSize: 0.014,
  })
  body.add(shell.translate(0, 0, -1.255), teal)
  body.box(0, 0.81, 0, 11.64, 0.81, 2.06, '#211f29')
  for (const u of axles) body.rod([u, axleY, -1.12], [u, axleY, 1.12], 0.135, '#292832', 0, 12)
  const trim = '#215950'
  for (const s of [-1, 1]) {
    const z = s * 1.28
    for (const u of axles) {
      body.add(new T.TorusGeometry(well, lip, 8, 32, pi).translate(u, axleY, z), trim)
      for (const t of [-1, 1]) {
        const x = u + t * well
        body.rod([x, 0.4, z], [x, axleY, z], lip, trim)
      }
    }
  }
  return body.geometry().deleteAttribute('gloss')
}

// The four wheels share a single outward-facing profile. Roll the shoulder
// into the sidewall and recess the hub instead of stacking flat cylinders.
function wheel() {
  const p = new Parts()
  p.lathe(
    'z',
    0,
    0,
    0,
    [
      [-0.16, 0.43, '#23212b'],
      [-0.15, 0.52, '#2b2932'],
      [-0.109, axleY, '#35343e'],
      [0.109, axleY, '#35343e'],
      [0.15, 0.533, '#3b3944'],
      [0.17, 0.487, '#34323c'],
      [0.17, 0.38, '#2b2934'],
      [0.152, 0.332, '#1d1c26'],
    ],
    0,
    32,
  )
  p.lathe(
    'z',
    0,
    0,
    0,
    [
      [0.143, 0.323, '#464753'],
      [0.178, 0.335, '#919596'],
      [0.188, 0.315, '#dddcd1'],
      [0.18, 0.266, metal],
      [0.164, 0.245, '#5d6362'],
      [0.164, 0.16, '#61696b'],
      [0.194, 0.146, metal],
      [0.202, 0.128, '#d3d2c9'],
    ],
    0,
    32,
  )
  for (let j = 0; j < 8; j++) {
    const x = 0.203 * Math.cos((j * pi) / 4),
      y = 0.203 * Math.sin((j * pi) / 4)
    p.rod([x, y, 0.16], [x, y, 0.19], 0.024, '#e4e0d4')
  }
  return p.geometry().deleteAttribute('gloss')
}

// A shared game vehicle, independent of the public bus shelter outside
// Machang Road. The passenger doors and destination face the approach.
export function shuttle(m: Model, x: number, z: number, toCity: boolean, y = 0) {
  const enamel = '#f9edcf',
    light = '#8bbfab',
    black = '#2b2b32'
  function part(u: number, h: number, v: number, a: number, b: number, c: number, col: string, angle = 0) {
    m.box(x + u, h + y, z + v, a, b, c, col, 0, angle)
  }
  // The body already supplies the black surrounds. Use the glazing alone
  // to keep stone lintels, sills and room fittings off the shuttle.
  function pane(
    a: number,
    b: number,
    base: number,
    w: number,
    h: number,
    yaw: number,
    cols: number,
    sky: number,
  ) {
    if (m.soft) m.windows.wall(m, a, b, base, w, h, yaw, 'glass', 1, 1, sky)
    else m.opening(a, b, base, w, h, yaw, 0, cols, sky)
  }
  m.obstacles.push({ x, z, w: 11.84, d: 2.65, h: 3.46 })
  m.fitting('shuttle-skirt', skirt, x, y, z)
  part(0, 1.522, 0, 11.74, 0.606, 2.53, enamel)
  part(0, 2.39, 0, 11.67, 1.22, 2.44, black)
  part(0.04, 3.05, 0, 11.61, 0.23, 2.51, enamel)
  part(0.09, 3.21, 0, 11.32, 0.12, 2.33, enamel)
  part(0.34, 3.37, 0.09, 4.12, 0.32, 1.54, '#d2cfc0')
  for (let j = -6; j <= 6; j++) part(0.34 + j * 0.28, 3.55, 0.09, 0.12, 0.03, 1.04, '#818280')
  for (const s of [-1, 1]) {
    const face = z + s * 1.237
    const yaw = s === 1 ? 0 : pi
    part(0, 1.25, s * 1.28, 11.7, 0.106, 0.047, light)
    let start = -5.855
    for (const u of axles) {
      const end = u - well - lip
      part((start + end) / 2, 0.65, s * 1.28, end - start, 0.068, 0.051, light)
      m.fitting('shuttle-wheel', wheel, x + u, y + axleY, z + s * 1.22, yaw)
      start = s === 1 && u === axles[0] ? door + 0.545 : u + well + lip
    }
    part((start + 5.855) / 2, 0.65, s * 1.28, 5.855 - start, 0.068, 0.051, light)
    for (let j = 0; j < 10; j++) {
      const u = (j - 4.5) * 1.137
      if (j === 2 && s === 1) continue
      pane(x + u, face, y + 1.91, 1.036, 0.995, yaw, 1, 0.69)
      part(u, 2.63, s * 1.296, 1.06, 0.046, 0.057, black)
      if (j >= 3 && j <= 7) {
        part(u, 1.99, s * 1.298, 0.65, 0.19, 0.049, '#52627b')
        part(u, 2.11, s * 1.297, 0.43, 0.08, 0.047, enamel)
      }
    }
    for (const k of [-1, 1]) {
      const a = s * 5.94,
        b = k * 0.92
      part(a, 0.939, b, 0.09, 0.21, 0.46, s === 1 ? '#9f393b' : '#f9e49d')
      part(a, 0.716, b, 0.09, 0.076, 0.46, s === 1 ? '#dc573f' : '#f0a742')
    }
    part(s * 5.93, 1.3, 0, 0.087, 0.25, 2.44, enamel)
    part(s * 5.936, 0.83, 0, 0.075, 0.27, 0.67, '#e1a832')
    pane(x + s * 5.85, z, y + 1.64, 2.302, 1.31, (s * pi) / 2, 2, 0.72)
    part(-5.66, 2.81, 1.43 * s, 0.17, 0.084, 0.66, black)
    part(-5.67, 2.62, 1.74 * s, 0.13, 0.4, 0.23, black)
    m.sign(
      x + 1.21,
      y + 1.52,
      z + s * 1.285,
      machangdaoOpen && toCity ? '校车 · 马场道' : '校车 · 滨海',
      3.44,
      0.53,
      yaw,
      '#22665e',
    )
  }
  part(door, 1.68, 1.27, 1.09, 2.64, 0.09, black)
  for (const k of [-1, 1]) {
    const a = door + k * 0.252
    pane(x + a, z + 1.326, y + 1.27, 0.471, 1.57, 0, 1, 0.75)
    part(a, 0.82, 1.334, 0.49, 0.67, 0.063, teal)
  }
  m.round(x + door, y + 0.422, z + 1.38, 1.112, 0.104, 0.24, metal)
  m.sign(x - 5.946, y + 2.77, z, '校 车', 1.89, 0.33, -pi / 2, '#3b3c38', '#ffdc71')
}
