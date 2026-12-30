import * as T from 'three'
import { type Model, pi } from '../binhai3d/model'
import type { facadeSections } from './facadeSections'
import { Joinery } from './entrance'
import { stucco } from './stucco'
import { refectoryPrints } from './refectoryPrints'

type Sections = ReturnType<typeof facadeSections>
type Face = ReturnType<Sections['position']>
const vermilion = '#b84d26',
  clay = '#a4422e',
  chalk = '#f3ead3',
  red = '#84202a'
const aluminium = '#505052',
  rubber = '#28252a'
const strip = (i: number) => 3.57 + i * 1.05
const sill = 4.06,
  head = 7.83,
  spring = 6.39,
  arch = 1.18

export function firstRefectory(
  m: Model,
  maps: Record<string, T.Texture>,
  sections: Sections,
  east: number,
  z: number,
  h: number,
) {
  const f = sections.position(east, z, pi / 2)
  const { frameBar: bar, detail, glassPane: pane } = f
  const { add, rectangle, finish } = stucco()
  const prints = refectoryPrints(m.scene, east, z, m.budget?.atlasEdge)
  const peak = h + 5.13
  // The east parapet rises above the tiled roof. Its two half-gables
  // are separated by a notch at the paired vertical fins.
  const gable = new T.Shape()
    .moveTo(-9.38, 0)
    .lineTo(-2.78, 0)
    .lineTo(-2.78, 3.08)
    .lineTo(2.78, 3.08)
    .lineTo(2.78, 0)
    .lineTo(9.38, 0)
    .lineTo(9.38, h + 0.17)
    .lineTo(1.95, peak)
    .lineTo(0.45, peak)
    .lineTo(0.45, peak - 0.62)
    .lineTo(-0.45, peak - 0.62)
    .lineTo(-0.45, peak)
    .lineTo(-1.95, peak)
    .lineTo(-9.38, h + 0.17)
    .closePath()
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = strip(i) * s
      gable.holes.push(rectangle(u - 0.298, sill, u + 0.298, head))
      gable.holes.push(rectangle(u - 0.292, 8.31, u + 0.292, 8.81))
      bar(u, 8.56, -0.087, 0.619, 0.54, 0.092, '#7e2a1b')
      pane(u, sill, 0.596, head - sill, 0.122, 'clerestory')
      for (const t of [-1, 1]) {
        bar(u + 0.28 * t, (sill + head) / 2, 0.134, 0.035, head - sill, 0.065, aluminium)
        detail(u + 0.261 * t, (sill + head) / 2, 0.147, 0.012, head - sill, 0.03, rubber)
      }
      for (const y of [sill + 0.02, 5.23, 5.55, 6.09, head - 0.012])
        bar(u, y, 0.126, 0.566, 0.041, 0.066, aluminium)
      detail(u, sill + 0.002, 0.238, 0.602, 0.022, 0.223, '#898783', 0.074)
    }
    bar(0.109 * s, peak - 1.091, 0.463, 0.086, 2.96, 0.133, chalk)
    bar(1.02 * s, peak - 0.683, 0.357, 0.368, 0.4, 0.057, chalk)
    // Lightning protection rail following the slope, mounted on standoffs.
    const run = 7.43,
      rise = 4.92
    m.box(
      east + 0.17,
      peak + 0.135 - rise / 2,
      z - 5.665 * s,
      0.025,
      0.023,
      Math.hypot(run, rise),
      '#3b3d41',
      0,
      0,
      -s * Math.atan2(rise, run),
    )
    bar(1.2 * s, peak + 0.135, 0.17, 1.51, 0.024, 0.024, '#3b3d41')
    for (let j = 0; j <= 10; j++)
      bar((1.95 + (j * run) / 10) * s, peak + 0.069 - (j * rise) / 10, 0.17, 0.025, 0.15, 0.024, '#424445')
  }
  gable.holes.push(rectangle(3.53, 1.17, 7.92, 3.08))
  gable.holes.push(rectangle(-8.56, 2.91, -7.95, 5.36))
  // Back of the opening is cut away too, so it remains transparent from
  // the dining room. The outer arch clips the rectangular glazing.
  gable.holes.push(rectangle(-arch, 5.55, arch, spring + arch + 0.02))
  add(gable, 0.34, 0.38, vermilion)
  bar(0, peak - 1.25, 0.368, 0.33, 2.81, 0.13, '#b9977f')
  bar(0, peak + 0.57, 0.387, 0.03, 1.4, 0.03, '#bfb9ac')
  for (let i = 0; i < 3; i++) bar(0, peak - 2.89 + i * 0.142, 0.431, 0.57, 0.064, 0.182, chalk)
  const surround = new T.Shape()
    .moveTo(-3.16, 4.13)
    .lineTo(3.16, 4.13)
    .lineTo(3.16, 8.57)
    .lineTo(-3.16, 8.57)
    .closePath()
  surround.holes.push(
    new T.Path().moveTo(-arch, 5.55).lineTo(arch, 5.55).absarc(0, spring, arch, 0, pi, false).closePath(),
  )
  add(surround, 1.05, 0.732, '#b54a2d')
  add(rectangle(-3.33, 8.89, 3.33, 9.07), 1.24, 0.96, clay)
  add(rectangle(-3.17, 3.94, 3.17, 4.15), 0.92, 0.6, clay)
  for (const s of [-1, 1]) {
    add(rectangle(s * 2.96 - 0.185, 0, s * 2.96 + 0.185, 4.08), 0.93, 0.61, clay)
    bar(s * 1.59, 7.34, 1.063, 0.043, 2.45, 0.032, chalk)
    bar(s * 1.27, 7.56, 1.069, 0.164, 0.157, 0.057, chalk)
  }
  bar(0, 7.89, 1.065, 6.36, 0.043, 0.034, chalk)
  pane(0, 5.55, 2 * arch, spring + arch - 5.55, 0.788, 'clear')
  m.arch(east + 0.861, spring, z, arch, 0.041, chalk, false, pi / 2)
  bar(0, 6.61, 0.869, 0.054, 1.93, 0.067, chalk)
  for (const s of [-1, 1]) {
    bar(s * 1.164, 5.994, 0.851, 0.036, 0.804, 0.074, chalk)
    for (const [j, width] of [1.16, 1.14, 1.02, 0.79, 0.45].entries())
      m.box(
        east + 0.849,
        5.96 + j * 0.328 + width * 0.253,
        z - (s * width) / 2,
        0.047,
        0.031,
        width * 1.12,
        chalk,
        0,
        0,
        s * 0.47,
      )
  }
  // Porcelain fascia, proud of the render, with individually raised glyphs.
  bar(0, 5.59, 1.154, 6.36, 1.27, 0.202, '#d5c6a4')
  for (const u of [-2.13, -1.06, 0, 1.06, 2.13]) detail(u, 5.59, 1.258, 0.009, 1.256, 0.006, '#ad9f85')
  prints.title()
  lobby(m, f, sections, east, z, prints)
  landing(f, prints, add, rectangle)
  m.obstacles.push({ x: east + 1.58, z: z - 9.21, w: 1.51, d: 2.32, h: 0.37 })
  finish(m.scene, maps, 'dining-shell-first-gable', east, z, pi / 2)
  speedSign(m, z, prints)
  prints.finish()
}

type Prints = ReturnType<typeof refectoryPrints>

// The slim glazed return is aligned to the original porch columns. The
// opening in the outer wall is offset to the left of the inner doors.
function lobby(m: Model, f: Face, sections: Sections, east: number, z: number, prints: Prints) {
  const { frameBar: bar, detail, glassPane: pane } = f
  pane(0, 0.05, 5.56, 3.03, 0.545, 'clear')
  for (let j = -2; j <= 2; j++) bar(j * 1.39, 1.55, 0.599, 0.068, 3.06, 0.136, aluminium)
  for (const y of [0.24, 1.09, 2.31, 3.04]) bar(0, y, 0.604, 5.56, 0.074, 0.103, aluminium)
  for (const u of [-1.39, 1.39])
    for (const s of [-1, 1]) bar(u + 0.109 * s, 1.08, 0.703, 0.043, 0.66, 0.048, '#cccac3')

  const left = -8.46,
    right = 3.09,
    front = 3.06,
    pitch = (right - left) / 13
  const center = (left + right) / 2
  const roof = right - left + 0.23
  bar(center, 3.171, 1.78, roof, 0.115, 3.01, '#746355')
  bar(center, 3.188, front + 0.21, roof, 0.091, 0.064, red)
  for (let i = 0; i < 36; i++) detail(left + 0.329 * i, 3.242, 1.76, 0.046, 0.047, 3.02, '#a2a299')
  for (const u of [left, right, -3.09]) bar(u, 1.57, front, 0.127, 3.15, 0.153, red)

  function panels(face: Face, a: number, step: number, count: number, offset: number, posters: boolean) {
    const frame = face.frameBar
    const length = step * count,
      middle = a + length / 2
    frame(middle, 0.514, offset - 0.048, length, 1.03, 0.15, '#973f34')
    // The transparent glazing pass draws the pleats 112 mm behind the pane.
    // Give the fabric an opaque back for the sun and the irradiance bake.
    // Only the fixed panels have drapes, leaving the open doorway sunlit.
    frame(middle, 2.061, offset - 0.135, length, 2.038, 0.012, '#c6bbaa')
    // Close the reveal between the recessed drape and the end mullions.
    for (const end of [a, a + length]) frame(end, 2.061, offset - 0.093, 0.042, 2.038, 0.114, '#76382c')
    for (const y of [1.038, 2.318, 3.081])
      frame(middle, y, offset, length + 0.053, 0.069, 0.093, y > 1.1 ? red : '#cfbba5')
    for (let i = 0; i <= count; i++) {
      const u = a + step * i
      frame(u, 2.064, offset, 0.063, 2.113, 0.108, red)
      if (i === count) break
      face.glassPane(u + step / 2, 1.06, step - 0.032, 2.026, offset - 0.023, 'curtain')
      if (posters) prints.poster(u + step / 2, step, offset + 0.012)
    }
  }
  panels(f, left, pitch, 6, front, true)
  panels(f, left + pitch * 9, pitch, 4, front, true)
  for (const s of [-1, 1]) {
    const u = s < 0 ? left : right
    const side = sections.position(east + 1.69, z - u, s < 0 ? 0 : pi)
    panels(side, -1.369, 0.6845, 4, 0, false)
    const start = s < 0 ? left : left + pitch * 9
    const end = s < 0 ? left + pitch * 6 : right
    m.obstacles.push({ x: east + 1.69, z: z - (start + end) / 2, w: 2.78, d: end - start, h: 3.22 })
  }
  bar(center, 3.055, front + 0.137, roof, 0.129, 0.126, '#991826')
  const entrance = left + pitch * 7.5
  for (const s of [-1, 1]) {
    const door = entrance + s * 1.268
    bar(door, 1.498, front, 0.123, 3.012, 0.19, '#682328')
    // A folded, dark wind curtain pulled back from the opening.
    for (let j = 0; j < 6; j++)
      m.box(
        east + front + 0.06 + (j % 2) * 0.032,
        1.269,
        z - door + s * (0.103 + j * 0.06),
        0.075,
        2.522,
        0.094,
        j % 2 ? '#392f33' : '#4d4243',
        0,
        0,
        -s * 0.092,
      )
  }
  bar(entrance, 2.807, front + 0.054, pitch * 3, 0.508, 0.111, '#433c3b')
  detail(entrance, 2.535, front + 0.135, pitch * 3, 0.081, 0.072, '#57403d')
  bar(entrance, 0.053, 1.94, pitch * 3, 0.105, 2.64, '#a79986')

  pane(5.725, 1.17, 4.39, 1.91, 0.14, false)
  for (let i = 0; i <= 7; i++) bar(3.53 + (i * 4.39) / 7, 2.116, 0.209, 0.049, 1.901, 0.078, aluminium)
  for (const y of [1.19, 2.49, 3.05]) bar(5.725, y, 0.215, 4.39, 0.054, 0.082, aluminium)
  f.ac(5.74, 0.735, 0.562)
  bar(6.25, 0.934, 0.414, 0.067, 0.541, 0.055, '#cbb8a2')
  bar(6.78, 0.301, 0.653, 0.572, 0.598, 0.619, clay)
  bar(6.78, 0.61, 0.653, 0.601, 0.044, 0.641, '#b4b4ae')
  bar(5.69, 3.477, 0.421, 2.91, 0.352, 0.171, '#6f573a')
  for (const y of [3.301, 3.662]) detail(5.69, y, 0.496, 2.958, 0.03, 0.046, aluminium)
  pane(-8.255, 2.91, 0.61, 2.45, 0.157)
  for (const u of [-8.53, -7.98]) bar(u, 4.128, 0.193, 0.062, 2.45, 0.09, aluminium)
  for (const u of [-8.76, -7.76])
    for (let j = 0; j < 3; j++) bar(u, 3.425 + j * 0.863, 0.358, 0.14, 0.14, 0.044, chalk)
  // Galvanised exhaust beside the left strip windows.
  bar(-4.88, 3.957, 0.745, 0.502, 1.79, 0.414, '#aea594')
  bar(-4.88, 4.862, 0.664, 0.506, 0.452, 0.51, '#98928a', -0.71)
  for (const y of [3.268, 4.13, 4.623]) bar(-4.88, y, 0.744, 0.518, 0.034, 0.444, aluminium)
}

function landing(
  f: Face,
  prints: Prints,
  add: ReturnType<typeof stucco>['add'],
  rectangle: ReturnType<typeof stucco>['rectangle'],
) {
  const { glassPane: pane, frameBar: bar } = f
  const u = 9.21
  add(rectangle(8.38, 0, 10.23, 8.35), -0.008, 2.51, clay)
  add(rectangle(8.27, 5.54, 10.23, 6.49), 0.831, 0.73, '#a53c2c')
  add(rectangle(8.23, 8.15, 10.52, 8.32), 0.915, 1.57, clay)
  for (const [b, top] of [
    [0.357, 2.904],
    [4.106, 5.58],
    [6.47, 8.19],
  ]) {
    pane(u, b, 2.19, top - b, 0.68)
    for (let i = -2; i <= 2; i++) bar(u + i * 0.546, (b + top) / 2, 0.726, 0.046, top - b, 0.095, rubber)
    for (const y of [b, top - 0.338, top]) bar(u, y, 0.723, 2.19, 0.055, 0.12, rubber)
  }
  for (let i = -2; i <= 2; i++) bar(u + i * 0.404, 5.731, 0.863, 0.133, 0.131, 0.061, chalk)
  bar(u, 8.205, 0.779, 2.35, 0.097, 0.344, red)
  bar(u, 3.495, 1.46, 2.21, 1.238, 0.33, '#084634')
  bar(u, 2.842, 1.256, 2.46, 0.088, 1.43, red)
  bar(u, 4.112, 1.054, 2.22, 0.061, 1.193, '#727171')
  for (const s of [-1, 1]) {
    bar(u + s * 1.069, 3.486, 1.016, 0.069, 1.229, 0.863, '#243f37')
    bar(u + s * 0.041, 1.36, 0.849, 0.037, 0.47, 0.049, '#9c9788')
    bar(u + s * 0.27, 1.421, 0.797, 0.496, 0.083, 0.023, '#b53d33')
  }
  prints.landing(u)
  for (let i = 0; i < 3; i++) {
    bar(u, 0.06 + i * 0.12, 1.456 - 0.193 * i, 2.65, 0.118, 1.72 - i * 0.386, '#ab8664')
    bar(u, 0.119 + i * 0.12, 2.305 - i * 0.386, 2.679, 0.036, 0.093, '#e3be89')
  }
}

// The pedestrian approach has its own speed display and a single swept
// lamp arm. The posts are behind the kerb, outside the vehicle lane.
function speedSign(m: Model, z: number, prints: Prints) {
  const parts = new Joinery()
  const grey = '#9c9b93',
    dark = '#4b4d50',
    enamel = '#ebeee5'
  const x = -4.53,
    v = z - 3.48,
    y = 3.21,
    yaw = pi - 0.18
  const base = v + 0.12
  parts.add(new T.CylinderGeometry(0.046, 0.056, 4.36, 10), x, 2.18, base, grey)
  parts.add(new T.BoxGeometry(1.106, 1.727, 0.088).rotateY(yaw), x, y, v, '#986416')
  prints.radar(x, y, v, yaw)
  for (const dy of [-0.59, 0.59])
    parts.add(new T.BoxGeometry(0.91, 0.067, 0.153).rotateY(yaw), x, y + dy, base, grey)
  m.obstacles.push({ x, z: base, w: 0.25, d: 0.25, h: 4.36 })

  const lx = -4.47,
    lz = v + 1.79
  parts.box(lx, 0.179, lz, 0.457, 0.358, 0.457, '#918f84')
  parts.add(new T.CylinderGeometry(0.047, 0.091, 5.41, 12), lx, 3.028, lz, '#e1e2da')
  parts.add(new T.CylinderGeometry(0.086, 0.099, 0.76, 12), lx, 0.728, lz, '#34568b')
  for (const h of [1.108, 4.32, 5.3, 5.74])
    parts.add(new T.CylinderGeometry(0.084, 0.084, 0.045, 12), lx, h, lz, dark)
  const arm = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.37, 4.93, 0),
    new T.Vector3(0.68, 6.106, 0),
    new T.Vector3(1.78, 6.295, 0),
  )
  parts.add(new T.TubeGeometry(arm, 12, 0.028, 7, false), lx, 0, lz, grey)
  parts.add(new T.BoxGeometry(0.413, 0.036, 0.036).rotateZ(-0.33), lx - 0.186, 4.86, lz, grey)
  parts.add(new T.BoxGeometry(0.581, 0.085, 0.27).rotateZ(0.179), lx + 1.87, 6.293, lz, grey)
  parts.add(new T.BoxGeometry(0.46, 0.026, 0.225).rotateZ(0.179), lx + 1.89, 6.25, lz, enamel)
  parts.add(new T.CylinderGeometry(0.044, 0.044, 2.16, 10).rotateZ(pi / 2), lx + 0.96, 4.34, lz, grey)
  for (const d of [0.48, 1.91]) {
    parts.box(lx + d, 4.495, lz, 0.043, 0.29, 0.045, grey)
    parts.box(lx + d, 4.73, lz, 0.191, 0.143, 0.239, dark)
    parts.box(lx + d, 4.73, lz - 0.12, 0.147, 0.102, 0.024, '#cecbb2')
  }
  m.obstacles.push({ x: lx, z: lz, w: 0.46, d: 0.46, h: 5.74 })
  parts.finish(
    m.scene,
    'first-refectory-roadside',
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.32,
    }),
  )
}
