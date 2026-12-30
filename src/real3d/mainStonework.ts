import * as T from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { pattern, type Model } from '../binhai3d/model'
import { mainPorch, towerFront } from '../binhai3d/details'
import lettering from './gateType.json'

// W01 / P02. The pale attic band is deep enough to shade the red piers.
// Keep its silhouette and the returns when the open sashes switch to the
// distant elevation. Each profile is measured from the face, in metres.
const ivory = '#e1d9c8',
  chalk = '#eee8d9',
  buff = '#c4b7a2',
  shade = '#837462'

// W01. Distances from the centreline to the inner edge of the stone
// mullion, its outer edge and the end of the narrow side light. The two
// mullions continue across the floor slabs up to the springing.
export const frontLights = {
  tower: { inner: 1.44, outer: 1.977, edge: 2.531 },
  wing: { inner: 1.392, outer: 1.911, edge: 2.432 },
}
export const stackedSash = { rise: 1.152, spandrel: 0.64, transom: 0.76, lower: 0.44 }

function mullions(
  m: Model,
  x: number,
  z: number,
  foot: number,
  top: number,
  stack: keyof typeof frontLights,
) {
  const { inner, outer } = frontLights[stack]
  const spring = top - stackedSash.rise - 0.49 * stackedSash.spandrel
  const projection = stack === 'tower' ? 3.264 : 2.593
  for (const s of [-1, 1]) {
    const bar = (left: number, right: number, base: number, end: number, front: number, colour: string) => {
      const back = -0.373
      m.box(
        x + (s * (left + right)) / 2,
        (base + end) / 2,
        z + (front + back) / 2,
        right - left,
        end - base,
        front - back,
        colour,
      )
    }
    bar(inner - 0.012, outer, foot, spring, 0.284, chalk)
    bar(inner + 0.044, outer - 0.044, foot + 0.19, spring - 0.29, 0.316, ivory)
    bar(inner - 0.045, outer + 0.045, foot, foot + 0.204, 0.361, buff)
    bar(inner - 0.024, outer + 0.024, spring - 0.323, spring - 0.203, 0.362, buff)
    bar(inner - 0.058, outer + 0.177, spring - 0.217, spring - 0.074, 0.394, ivory)
    bar(inner - 0.061, projection - 0.112, spring - 0.083, spring + 0.171, 0.421, chalk)
    bar(inner - 0.075, projection, spring + 0.157, spring + 0.251, 0.469, ivory)
  }
}
type Course = readonly [height: number, thickness: number, projection: number, tint: string]
const attic: Course[] = [
  [-0.119, 0.086, 0.303, buff],
  [-0.043, 0.07, 0.431, shade],
  [0.108, 0.268, 0.463, ivory],
  [0.248, 0.057, 0.507, buff],
  [0.317, 0.087, 0.59, chalk],
  [0.397, 0.077, 0.637, ivory],
]
const roof: Course[] = [
  [-0.59, 0.096, 0.37, shade],
  [-0.499, 0.097, 0.505, buff],
  [-0.331, 0.249, 0.565, ivory],
  [-0.166, 0.086, 0.634, buff],
  [-0.054, 0.151, 0.744, chalk],
  [0.074, 0.118, 0.772, ivory],
]
function band(
  m: Model,
  x: number,
  z: number,
  h: number,
  start: number,
  end: number,
  profile: Course[],
  turn = 0,
) {
  for (const [dy, thickness, d, tint] of profile) {
    const a = start - (turn < 0 ? d : 0),
      b = end + (turn > 0 ? d : 0)
    m.box(x + (a + b) / 2, h + dy, z + (d - 0.053) / 2, b - a, thickness, d + 0.053, tint)
  }
}

export function wingStonework(m: Model, x: number, h: number) {
  const z = 29,
    ledge = h - 3.65
  mullions(m, x, z, 5, h, 'wing')
  for (const s of [-1, 1]) {
    // The front band stops against the arched light. At the corner
    // it wraps the full return, including the outer bay facing away.
    for (const [at, profile, gap] of [
      [ledge, attic, 1.973],
      [h, roof, 2.323],
    ] as const) {
      band(m, x, z, at, s < 0 ? -10 : gap, s < 0 ? -gap : 10, profile, s)
      const back = x * s > 0 ? 0 : 9
      for (const [dy, t, d, c] of profile) {
        m.box(x + s * (10 + (d - 0.045) / 2), at + dy, (z + back) / 2, d + 0.045, t, z - back, c)
      }
    }
    // The window heads form the pale bottom of the deep shadow slots.
    m.box(x + s * 6.09, ledge - 0.627, z + 0.096, 8.227, 0.114, 0.357, ivory)
    for (const u of [2.321, 6, 9.7]) {
      const width = u === 6 ? 0.96 : 0.681
      m.box(x + s * u, ledge - 0.31, z + 0.159, width, 0.582, 0.348, ivory)
      m.box(x + s * u, ledge - 0.166, z + 0.188, width + 0.126, 0.131, 0.456, chalk)
      m.box(x + s * u, ledge - 0.544, z + 0.148, width + 0.072, 0.077, 0.362, buff)
    }
    // W01. A slim central console splits the recess above each of the
    // four windows. The heads project beyond the brick between consoles.
    for (const u of [4, 8]) {
      const at = x + s * u
      m.box(at, ledge - 0.382, z + 0.122, 0.287, 0.451, 0.367, ivory)
      m.box(at, ledge - 0.19, z + 0.151, 0.366, 0.103, 0.441, chalk)
      m.box(at, ledge - 0.558, z + 0.121, 0.329, 0.066, 0.343, buff)
    }
    // Raking moulding, with a narrow shadow gap below its projecting lip.
    const pitch = -s * Math.atan(3.46 / 10.35)
    const at = x + s * 5.175
    m.box(at, h + 1.706, z + 0.262, 11.03, 0.264, 0.477, ivory, 0, pitch)
    m.box(at, h + 1.93, z + 0.276, 11.297, 0.191, 0.598, chalk, 0, pitch)
    m.box(at, h + 1.47, z + 0.188, 10.293, 0.127, 0.386, buff, 0, pitch)
    m.box(x + s * 2.132, h - 0.18, z + 0.184, 0.427, 0.697, 0.713, buff)
  }
}

// The long fascia needs square character cells even at the lower mobile
// texture budget. Use the gate outlines so the type is independent of OS fonts.
function porchInscription(m: Model) {
  const { height, depth } = mainPorch(true)
  const y = height + 1.19,
    z = 9 + depth + 0.48,
    w = 16,
    h = 1.15625
  m.box(0, y, z - 0.083, w + 0.075, h + 0.078, 0.159, '#572c26')
  for (const s of [-1, 1]) {
    m.box(0, y + s * (h / 2 + 0.012), z - 0.011, w + 0.056, 0.03, 0.066, '#b98856')
    m.box(s * (w / 2 + 0.011), y, z - 0.012, 0.029, h, 0.064, '#b98856')
  }
  const map = pattern(
    2048,
    148,
    (c) => {
      c.fillStyle = '#a8211b'
      c.fillRect(0, 0, 2048, 148)
      c.translate(1024, 74)
      c.scale(128, -128)
      const font = new Font(lettering)
      const characters = '天津外国语大学·滨海校区'
      const ink = new Path2D()
      for (const [i, glyph] of [...characters].entries()) {
        const x = (i - (characters.length - 1) / 2) * 1.275
        if (glyph === '·') {
          ink.moveTo(x + 0.079, 0)
          ink.arc(x, 0, 0.079, 0, 2 * Math.PI)
          continue
        }
        for (const shape of font.generateShapes(glyph, 0.948)) {
          for (const part of [shape, ...shape.holes]) {
            const points = part.getPoints(4)
            points.forEach(({ x: u, y: v }, j) =>
              j ? ink.lineTo(x + u - 0.474, v - 0.334) : ink.moveTo(x + u - 0.474, v - 0.334),
            )
            ink.closePath()
          }
        }
      }
      c.fillStyle = c.strokeStyle = '#ffe499'
      c.lineWidth = 0.012
      c.lineJoin = 'round'
      c.fill(ink)
      c.stroke(ink)
    },
    m.budget?.atlasEdge,
  )
  // Reuse the enamel/letter contrast for shallow relief. No second
  // texture or thousands of tiny extruded stroke triangles in distant views.
  const face = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.009, roughness: 0.49, metalness: 0.12 }),
  )
  face.name = 'main-inscription'
  face.position.set(0, y, z)
  face.receiveShadow = true
  m.scene.add(face)
}

export function towerStonework(m: Model, h: number) {
  porchInscription(m)
  const edge = 35 / 3,
    at = h - 3.65
  band(m, 0, towerFront, at, -edge, edge, attic)
  mullions(m, 0, towerFront, mainPorch(true).height + 0.765, at, 'tower')
  for (const s of [-1, 1]) {
    band(m, 0, 9, at, s < 0 ? -35 : edge, s < 0 ? -edge : 35, attic, s)
    for (const [y, t, d, c] of attic) {
      m.box(s * (edge + d / 2), at + y, (9 + towerFront) / 2 + d, d, t, towerFront - 9, c)
      m.box(s * (35 + d / 2), at + y, 0, d, t, 18, c)
    }
    // Corbels align with alternating brick piers below the attic lights.
    for (let i = 0; i <= 6; i++) {
      const u = edge + ((35 - edge) * i) / 6
      const a = i ? u : edge - 0.37
      const z = i ? 9 : towerFront
      m.box(s * a, at - 0.351, z + 0.123, 0.866, 0.473, 0.451, ivory)
      m.box(s * a, at - 0.216, z + 0.177, 1.074, 0.182, 0.557, chalk)
      m.box(s * a, at - 0.536, z + 0.119, 0.934, 0.126, 0.427, buff)
    }
    // Thin coping over the ends of the roof screen, visible in profile.
    for (const a of [13.595, 21.376, 29.155, 34.698]) {
      const u = s * a
      m.box(u, h + 0.235, 9.27, 0.362, 0.256, 0.411, ivory)
      m.box(u, h + 0.413, 9.27, 0.282, 0.128, 0.333, buff)
      m.pole(u, h + 0.72, 9.27, 0.067, 0.532, '#9d9483')
      m.oval(u, h + 1.02, 9.27, 0.116, 0.135, 0.116, ivory, false, 0)
    }
  }
}
