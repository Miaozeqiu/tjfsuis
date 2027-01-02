import * as T from 'three'
import { cycle } from '../binhai3d/cycles'
import { bayCentre, clinicZ } from '../campus/services'
import { pattern, type Model } from '../binhai3d/model'
import { facadeSections } from './facadeSections'
import type { WindowMirror } from './windowMirror'
import { artwork, finishCoat, framed, entry, type Face, type Maps, type Print } from './shopMaterials'
import { stock } from './stock'
import { parcelInterior } from './courier'

const ivory = '#dedcd0',
  dark = '#282b30',
  silver = '#bdbeb6',
  oak = '#8d6b4e'
const west = -Math.PI / 2
type Shops = readonly (readonly [string, string, string])[]
const tones = [
  '#214b79',
  '#a8413e',
  '#355586',
  '#356958',
  '#35747b',
  '#995569',
  '#16635b',
  '#385061',
  '#211b1c',
  '#934438',
  '#41654d',
  '#476460',
]

// Keep fabricated names generic. P32 shows shallow box signs with
// different lengths and lettering, rather than continuous fabric blinds.
function nameplates(row: Shops, limit?: number) {
  return pattern(1024, 2048, (c) => {
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    for (const [i, [name]] of row.entries()) {
      const y = 160 * i
      c.fillStyle = tones[i]
      c.fillRect(0, y, 1024, 160)
      const span = [114, 114, 114, 134, 130, 123, 132, 118, 115, 110, 114, 122][i]
      const offset = ((name.length - 1) * span) / 2
      c.font = i === 7 || i === 9 ? 'bold 106px "Songti SC",serif' : 'bold 96px "PingFang SC",sans-serif'
      for (const [k, ch] of [...name].entries()) {
        const x = 512 - offset + k * span
        c.fillStyle = '#16171981'
        c.fillText(ch, x + 3, y + 84)
        c.fillStyle = '#f5f2e6'
        c.fillText(ch, x, y + 79)
      }
      if (i < 3 || i === 6) {
        c.fillStyle = i === 6 ? '#dfb049' : '#d2e2ea'
        c.fillRect(16, y + 138, 992, 4)
      }
    }
  }, limit)
}

function sidewalkBoard(m: Model, f: Face, print: Print, u: number, z: number, photo = false) {
  const d = 1.14
  const body = photo ? '#c0aa73' : '#845839'
  for (const s of [-1, 1]) {
    f.frameBar(u + s * 0.374, 0.704, d - 0.02, 0.049, 1.368, 0.054, body, 0.125)
    f.frameBar(u + s * 0.374, 0.683, d + 0.107, 0.046, 1.319, 0.042, body, -0.095)
  }
  f.shell(u, 0.858, d + 0.118, 0.812, 1.065, 0.081, body)
  f.shell(u, 0.855, d + 0.162, 0.745, 0.994, 0.024, '#38443c')
  f.detail(u, 0.306, d + 0.187, 0.825, 0.07, 0.164, body)
  if (photo) {
    print('P41', u, 0.854, d + 0.18, 0.729, 0.97, [448, 358, 539, 358, 545, 495, 448, 495])
    print('P41', u, 0.227, d + 0.191, 0.77, 0.162, [444, 512, 546, 511, 550, 536, 445, 536])
  } else m.sign(9 - d - 0.186, 0.889, z + u, '烘焙', 0.711, 0.286, west, '', '#efe9cf')
  m.obstacles.push({ x: 7.86, z: z + u, w: 0.38, d: 0.86, h: 1.4 })
}

// P41 is a local reference from 2019. The exact bay was not identified.
// Discs, jambs, blind, writing boards and counter occupy independent depths.
function kiosk(m: Model, f: Face, print: Print, z: number) {
  const c = 0.12,
    orange = '#d5724b'
  const { shell, frameBar: bar, detail } = f
  // Face the counter from the street. The barred light is on the left,
  // the single leaf and its opaque kick panel are on the right.
  framed(f, -3.23, 0.977, 1.251, 1.954, -0.164, 2)
  shell(-3.23, 0.49, -0.003, 1.267, 0.981, 0.205, ivory)
  for (let i = -3; i <= 3; i++) bar(-3.23 + i * 0.174, 1.975, 0.081, 0.018, 1.958, 0.021, '#747570')
  for (const y of [1.01, 1.483, 2.813]) bar(-3.23, y, 0.077, 1.251, 0.022, 0.023, silver)
  entry(f, 3.373, 1.037, -0.168, 0.171, 2.777, 1)
  bar(3.373, 0.574, -0.101, 0.906, 0.778, 0.058, '#e3e1d9')
  bar(3.373, 0.967, -0.063, 1.029, 0.054, 0.057, silver)
  shell(c, 3.506, 0.184, 5.493, 0.962, 0.39, '#241e1d')
  for (let i = 0; i < 4; i++) {
    const x = c + (i - 1.5) * 0.805
    m.disk(8.513, 3.52, z + x, 0.392, '#dddbc9', west)
    const px = [256, 340, 423, 508][i]
    print('P41', x, 3.52, 0.531, 0.762, 0.762, [px - 40, 76, px + 40, 153], true)
  }
  print('P41', c + 2.14, 3.268, 0.399, 0.843, 0.266, [545, 129, 632, 155])
  shell(c, 0.597, -0.036, 5.441, 1.194, 0.442, orange)
  shell(c, 2.929, -0.044, 5.467, 0.296, 0.47, orange)
  for (const s of [-1, 1]) {
    const jamb = c + s * 2.195
    shell(jamb, 1.966, -0.023, 1.048, 1.913, 0.414, orange)
    bar(c + s * 1.642, 2.017, 0.133, 0.06, 1.735, 0.101, ivory)
    bar(jamb, 1.954, 0.212, 0.947, 1.143, 0.059, '#aa926f')
    print('P41', jamb, 1.954, 0.247, 0.897, 1.087, s < 0 ? [91, 243, 183, 360] : [556, 243, 642, 360])
  }
  // Upper frosted pane, roller slats and the actual gap to the service area.
  bar(c, 2.29, 0.084, 3.232, 1.028, 0.104, '#bebbb0')
  print('P41', c, 2.289, 0.143, 3.203, 1.016, [219, 188, 541, 188, 541, 300, 219, 303])
  for (let j = 0; j < 6; j++) bar(c, 1.53 + 0.039 * j, 0.099, 3.229, 0.036, 0.118, '#b8b3ae')
  bar(c, 1.357, 0.036, 0.047, 0.355, 0.082, silver)
  shell(c, 1.18, 0.301, 3.711, 0.077, 0.666, '#eae1cc')
  detail(c, 1.139, 0.618, 3.718, 0.044, 0.042, '#777470')
  for (let j = 0; j < 7; j++) {
    const x = c - 0.885 + j * 0.29
    bar(x, 1.313, -0.237, 0.107, 0.213, 0.131, j % 2 ? '#ac8e65' : ivory)
    detail(x, 1.432, -0.237, 0.141, 0.029, 0.144, dark)
  }
  f.ac(c - 1.013, 0.575, 0.438)
  for (let j = 0; j < 2; j++) {
    detail(c + 0.508, 0.326 + j * 0.052, 0.221, 2.015, 0.032, 0.051, '#9a8670')
    detail(c + 1.504, 0.391, 0.216, 0.055, 0.184, 0.077, '#a0876c')
  }
  // P41, bicycle at the edge of the window. Fit it entirely in the
  // existing frontage footprint and keep the door and the pavement free.
  cycle(m, 8.551, z - 3.85, -1, 5)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const theta = (i * Math.PI) / 12
      m.box(8.551, 0.33, z - 3.85 + side * 0.55, 0.005, 0.493, 0.005, '#a1a6a6', 0, 0, theta)
    }
  }
  sidewalkBoard(m, f, print, 1.27, z, true)
}

function goods(
  stockroom: ReturnType<typeof stock>,
  m: Model,
  z: number,
  f: Face,
  i: number,
  kind: string,
  u: number,
) {
  const { shell, frameBar: bar, detail } = f
  if (kind === 'phone') {
    shell(u, 0.614, -1.062, 4.37, 0.903, 0.755, ivory)
    shell(u, 1.092, -1.062, 4.442, 0.076, 0.816, tones[i])
    for (const j of [-1, 0, 1]) {
      const t = u + j * 1.434
      bar(t, 1.323, -1.184, 0.06, 0.42, 0.08, dark)
      bar(t, 1.591, -1.064, 0.851, 0.497, 0.048, dark)
      bar(t, 1.59, -1.034, 0.81, 0.456, 0.019, '#536c80')
      detail(t, 1.524, -1.019, 0.78, 0.025, 0.017, '#98b5c2')
      for (const s of [-1, 1]) {
        const v = t + s * 0.221
        detail(v, 1.15, -0.774, 0.156, 0.026, 0.107, ivory)
        bar(v, 1.222, -0.774, 0.082, 0.157, 0.019, dark, -0.29)
      }
    }
    return
  }
  if (kind === 'care') {
    for (const j of [-1, 0, 1]) {
      const t = u + j * 1.433
      shell(t, 0.935, -1.145, 1.395, 1.522, 1.123, '#d5d7ce')
      m.pole(9.515, 0.931, z + t, 0.456, 0.164, '#3c4143', Math.PI / 2)
      m.pole(9.424, 0.931, z + t, 0.374, 0.031, '#50626a', Math.PI / 2)
      m.pole(9.392, 0.931, z + t, 0.308, 0.043, '#24343e', Math.PI / 2)
      bar(t, 1.479, -0.552, 1.356, 0.289, 0.077, '#363636')
    }
    return
  }
  for (let section = 0; section < 3; section++) {
    const centre = u + (section - 1) * 1.629
    const wood = kind === 'books' || kind === 'bread'
    shell(centre, 1.265, -1.119, 1.604, 2.18, 0.112, wood ? oak : '#77726c')
    for (const s of [-1, 1]) bar(centre + s * 0.773, 1.265, -0.866, 0.051, 2.162, 0.473, wood ? oak : silver)
    for (let k = 0; k < 4; k++) {
      const y = 0.548 + k * 0.458
      shell(centre, y, -0.858, 1.58, 0.043, 0.471, wood ? '#ba9670' : ivory)
      detail(centre, y + 0.023, -0.619, 1.576, 0.065, 0.036, wood ? '#ad8662' : '#c9c5b7')
      if (kind !== 'flowers') {
        stockroom.shelf(kind, z, centre, y + 0.024, section, k)
        continue
      }
      for (let j = 0; j < 8; j++) {
        const seed = 31 * i + section * 53 + k * 13 + j
        const t = centre + ((j - 3.5) * 1.46) / 8
        const d = -0.825 - 0.046 * Math.sin(seed)
        bar(t, y + 0.111, d, 0.15, 0.183, 0.15, '#8f5741')
        m.oval(9 - d, y + 0.284, z + t, 0.094, 0.11 + 0.032 * Math.sin(seed), 0.081, '#618547', false, seed)
      }
    }
  }
}

// Frosted bottom lights and a recessed centre entry in the southern three bays.
function clinic(m: Model, f: Face) {
  const green = '#297374'
  f.shell(0, 1.521, -2.191, 24, 3.042, 0.175, '#dddace')
  f.shell(0, 0.087, -1.062, 23.99, 0.174, 2.286, '#937969')
  f.shell(0, 3.52, 0.056, 23.989, 0.993, 0.59, green)
  f.shell(0, 3.08, 0.408, 6.222, 0.166, 1.141, ivory)
  f.shell(0, 3.577, 0.533, 6.014, 0.912, 0.231, green)
  m.sign(8.334, 3.573, clinicZ, '医 务 室', 4.297, 0.817, west, '', '#f0f2e9')
  entry(f, 0, 3.656, -0.337, 0.171, 2.836)
  for (const s of [-1, 1]) {
    f.shell(s * 2.22, 1.533, -0.925, 0.79, 3.066, 2.17, ivory)
    f.shell(s * 7.289, 0.445, -0.94, 9.385, 0.89, 2.11, '#a6a199')
    for (let j = 0; j < 3; j++) {
      const u = s * (4.16 + 3.088 * j)
      f.shell(u + s * 1.489, 1.895, -1, 0.349, 2.294, 2.277, ivory)
      framed(f, u, 0.923, 2.732, 2.096, -0.146, 3)
      f.frameBar(u, 1.487, -0.178, 2.732, 1.167, 0.042, '#9eb9b1')
      f.shell(u, 0.883, 0.057, 2.83, 0.112, 0.59, '#bebdad')
      f.frameBar(u, 2.049, -0.107, 2.736, 0.06, 0.081, silver)
    }
  }
  f.frameBar(-3.8, 3.014, 0.81, 0.086, 0.083, 1.7, dark)
  f.shell(-3.8, 2.439, 1.379, 0.158, 1.019, 0.8, green)
  for (const s of [-1, 1]) {
    f.frameBar(-3.8 + s * 0.091, 2.437, 1.379, 0.028, 0.138, 0.554, ivory)
    f.frameBar(-3.8 + s * 0.093, 2.437, 1.379, 0.029, 0.554, 0.138, ivory)
  }
}

export function retail(maps: Maps, mirror: WindowMirror) {
  const section = facadeSections(maps, mirror, 'retail', () => finishCoat(maps))
  const decals = artwork(maps)
  const stockroom = stock()
  function street(m: Model, row: Shops) {
    maps.shopSigns = nameplates(row, m.budget?.atlasEdge)
    const band = section.position(9, -296, west)
    const { shell, frameBar: bar, detail } = band
    // Clear the back of the grandstand. The rear of the row is at X=11.1.
    shell(0, 3.452, -2.282, 128, 6.904, 0.427, '#88756a')
    for (const s of [-1, 1]) shell(s * 62, 3.45, -1.066, 4, 6.91, 2.24, '#af6254')
    shell(0, 3.941, -1.048, 120, 0.324, 2.13, ivory)
    shell(0, 6.612, -1.055, 120, 1.144, 2.21, '#b96362')
    shell(0, 7.206, -1.021, 128, 0.269, 2.292, ivory)
    for (const y of [4.083, 6.079]) shell(0, y, 0.039, 120.031, 0.111, 0.419, '#cfcdc1')
    const pitch = 120 / 45
    for (let i = 0; i < 45; i++) {
      const u = -60 + (i + 0.5) * pitch
      shell(u - pitch / 2, 5.051, -0.476, 0.127, 2.051, 1.214, ivory)
      framed(band, u, 4.145, pitch - 0.152, 1.893, -0.214, 3, false)
      bar(u, 4.121, -0.052, pitch - 0.079, 0.057, 0.453, '#aaa9a1')
      if (i % 5 === 0) {
        bar(u - pitch / 2, 4.993, 0.179, 0.104, 4.511, 0.107, '#a2a29c')
        for (const y of [4.199, 5.943, 6.891]) detail(u - pitch / 2, y, 0.205, 0.161, 0.042, 0.142, '#696964')
      }
    }
    shell(60, 5.051, -0.476, 0.127, 2.051, 1.214, ivory)
    // Move the location label above the glazed ribbon so it no longer seals a window.
    m.sign(8.914, 6.62, -296, '体 育 场', 4.93, 0.859, west, '', '#eee8d8')
    clinic(m, section.position(9, clinicZ, west))
    for (const [i, [, , kind]] of row.entries()) {
      const z = bayCentre(i)
      const f = section.position(9, z, west)
      const print = decals.at(9, z, west)
      const left = i % 4 === 0 || i % 4 === 3
      const door = left ? -2.61 : 2.61,
        display = left ? 1.04 : -1.04
      const color = tones[i]
      f.shell(0, 0.084, -0.956, 7.99, 0.168, 2.429, '#998573')
      f.shell(0, 3.026, -1.064, 7.994, 0.158, 2.514, '#ccc8c2')
      f.shell(-3.944, 1.73, -0.998, 0.166, 3.457, 2.374, '#ddd9ca')
      f.shell(0, 3.523, 0.187, 7.966, 0.967, 0.317, color)
      f.frameBar(0, 4.012, 0.242, 7.97, 0.074, 0.589, '#b5b6b3')
      f.frameBar(0, 3.02, 0.263, 7.97, 0.058, 0.476, '#767571')
      f.frameBar(0, 2.943, 0.191, 7.941, 0.076, 0.732, '#9c9284')
      f.frameBar(0, 2.919, 0.549, 7.908, 0.076, 0.049, silver)
      f.detail(0, 2.892, 0.301, 7.747, 0.019, 0.138, '#fbefcf')
      for (const u of [-2.73, 0, 2.73]) {
        f.frameBar(u, 2.83, -1.224, 1.587, 0.081, 0.223, '#888582')
        f.frameBar(u, 2.781, -1.224, 1.49, 0.032, 0.172, '#fffbea')
      }
      if (i === 8) {
        kiosk(m, f, print, z)
        continue
      }
      entry(f, door, 1.931, -0.168, 0.171, 2.777)
      f.shell(door + Math.sign(door) * 1.117, 1.497, -0.541, 0.265, 2.99, 1.31, ivory)
      f.frameBar(door, 1.056, -0.086, 1.934, 0.068, 0.029, color)
      print('shopSigns', 0, 3.515, 0.353, 7.677, 0.932, [13, 160 * i + 5, 1010, 160 * i + 155])
      f.shell(display, 0.395, -0.149, 5.33, 0.79, 0.466, color)
      f.shell(display, 0.768, 0.029, 5.392, 0.075, 0.52, '#cdc9c1')
      framed(f, display, 0.81, 5.24, 2.12, -0.157, 4)
      for (const s of [-1, 1]) {
        f.shell(display + s * 2.677, 1.539, -0.268, 0.117, 3.024, 0.697, ivory)
      }
      goods(stockroom, m, z, f, i, kind, display)
      if (kind === 'bread' || kind === 'coffee')
        sidewalkBoard(m, f, print, display + 1.77, z, kind === 'coffee')
    }
    m.obstacles.push({ x: 8.62, z: -296, w: 0.76, d: 120, h: 3.2 })
  }
  // P32. Twin curved heads above the north-south residential avenue.
  function lamp(m: Model, x: number, z: number) {
    const f = section.position(x, z, 0)
    const steel = '#596064'
    m.pole(x, 3.209, z, 0.072, 6.418, steel)
    m.pole(x, 0.44, z, 0.125, 0.876, '#424749')
    for (const y of [0.098, 0.82, 6.31]) m.pole(x, y, z, 0.145, 0.095, '#484e54')
    for (const sign of [-1, 1]) {
      const at = (i: number) => [(sign * 1.37 * i) / 8, 6.29 + 0.796 * (1 - (1 - i / 8) ** 3)]
      for (let i = 0; i < 8; i++) {
        const [a, b] = at(i),
          [c, d] = at(i + 1)
        m.pole(
          x + (a + c) / 2,
          (b + d) / 2,
          z,
          0.058,
          Math.hypot(c - a, d - b) + 0.028,
          steel,
          -Math.atan2(c - a, d - b),
        )
      }
      f.frameBar(1.603 * sign, 7.098, 0, 0.68, 0.117, 0.266, steel)
      f.frameBar(1.603 * sign, 7.025, 0, 0.567, 0.054, 0.213, '#e4e4d3')
    }
  }
  return {
    lamp,
    street,
    station: (m: Model) => parcelInterior(m, section, decals, maps),
    finish(scene: T.Scene) {
      section.finish(scene)
      decals.finish(scene)
      stockroom.finish(scene)
    },
    update(camera: T.Camera, height?: number) {
      section.update(camera, height)
      stockroom.update(camera)
    },
  }
}
