import { wayfinding } from './lettering'
import * as T from 'three'
import { type Model, pi, pattern } from './model'
import { doors } from './doors'
import { facade, pottery } from './facade'
import { clayRoof } from './kiln'
import { awning } from './arcadeDecor'
import type { Restaurant } from '../campus/dining'

const cream = '#f0dcc3',
  coral = '#ba5543',
  cherry = '#8f443b',
  honey = '#d7a155',
  teal = '#325d69',
  mint = '#588773',
  cocoa = '#522a39'

// A shallow foot keeps the bowl on the ledge. The cheeks follow the
// taper of the porcelain, including from the road along the north side.
function noodleBowl(m: Model, x: number, z: number) {
  const { pt, round, rod } = facade(m, x, z, pi / 2)
  const puff = (u: number, y: number, d: number, w: number, h: number, r: number, c: string) =>
    m.oval(...pt(u, y, d), r, h, w, c, false, 0)
  round(0, 5.52, -0.22, 5.46, 0.33, 3.23, honey)
  m.pole(x, 5.8, z, 1.29, 0.52, teal)
  pottery(
    m,
    x,
    0,
    z,
    [
      [1.14, 5.96],
      [1.42, 6.08],
      [1.73, 6.32],
      [2, 6.69],
      [2.24, 7.19],
      [2.38, 7.71],
      [2.42, 8.06],
      [2.31, 8.14],
      [2.22, 8.02],
      [2.19, 7.89],
    ],
    cream,
  )
  pottery(
    m,
    x,
    0,
    z,
    [
      [2.37, 7.708],
      [2.439, 7.748],
      [2.46, 7.926],
      [2.401, 7.962],
    ],
    '#ce5038',
  )
  m.pole(x, 7.953, z, 2.21, 0.105, '#c67338')
  for (const s of [-1, 1]) {
    puff(s * 0.84, 7.16, 2.043, 0.173, 0.249, 0.147, cocoa)
    puff(s * 0.84 - 0.041, 7.24, 2.174, 0.064, 0.076, 0.048, '#ffffff')
    puff(s * 1.288, 6.83, 1.6, 0.259, 0.131, 0.146, '#ff8073')
    for (let j = 0; j < 5; j++)
      puff(s * 0.084 * j, 6.871 + 0.014 * j * j, 2.112 + 0.009 * j * j, 0.086, 0.084, 0.082, cocoa)
  }
  // Half an egg, a few folds of greens and noodles lifted by two
  // chopsticks project above the lip, so the contents read from below.
  puff(-0.91, 8.68, 0.897, 1.02, 1.077, 0.512, '#fff5da')
  puff(-0.91, 8.71, 1.306, 0.58, 0.571, 0.234, '#ffb32e')
  for (let j = 0; j < 3; j++) {
    round(
      -0.25 + j * 0.5,
      8.62 + 0.21 * Math.sin(j * 2),
      -0.71,
      0.82,
      1.57,
      0.47,
      j === 1 ? '#477f52' : '#77a54b',
      0.42 - j * 0.48,
    )
    const top = 9.59 + j * 0.089
    const a = 0.39 + j * 0.257
    rod(a - 0.149, 7.91, 0.67, a + 0.118, 8.7, 0.189, honey)
    rod(a + 0.118, 8.69, 0.67, a, top, 0.184, honey)
    m.oval(...pt(a, top, 0.604), 0.179, 0.126, 0.133, honey, true, 0)
  }
  for (const s of [-1, 1]) {
    const d = 0.6 + s * 0.192
    const height = 10.85 - s * 0.219
    rod(0.041, 9.43, d, 3.29, height, 0.148, '#8d4130')
    rod(2.67, height - (height - 9.43) * 0.191, d, 3.29, height, 0.186, honey)
  }
  for (const u of [-1.52, -0.27, 1.37]) puff(u, 8.11, 1.164, 0.316, 0.232, 0.356, '#68a650')
}

// The animated canteens keep their west service block, side stair and
// walkable east forecourt. Local axes are right, up, out from the east wall.
export function canteen(m: Model, { name, z, side }: Restaurant, h: number) {
  const east = -15
  const block = (
    u: number,
    y: number,
    v: number,
    w: number,
    height: number,
    d: number,
    c: string,
    roll = 0,
  ) => m.round(east + v, y, z - u, d, height, w, c, 0, 0, roll)
  const puff = (u: number, y: number, v: number, w: number, height: number, d: number, c: string) =>
    m.oval(east + v, y, z - u, d, height, w, c, false, 0)
  const first = side < 0
  const accent = first ? coral : mint
  const paint = first ? '#c9846c' : '#c67760'
  const tile = first ? coral : '#425c6a'
  const ridge = first ? cherry : '#364c61'
  // A continuous clay pitch sits over a stone course. Leave the two
  // food sculptures at the doors as the distinctive part of each hall.
  block(0, h * 0.5, -23, 18.3, h, 46, paint)
  block(0, 0.46, -23, 18.7, 0.92, 46.4, '#a15a4c')
  block(0, h - 0.61, -23, 18.78, 0.48, 46.62, '#d6b192')
  block(0, h - 0.23, -23, 19.33, 0.36, 47.1, cream)
  clayRoof(m, east - 23, z, 46, 18.53, h, 4.71, 0, 0, first ? undefined : 'slate')
  for (const s of [-1, 1]) {
    m.wall(east - 23, z + s * 9.18, 0.94, 45.88, h - 1.06, s > 0 ? 0 : pi, 'brick', paint)
    // Flat headers upstairs, with fanlights over the lower dining room.
    for (let i = 0; i < 8; i++) {
      const x = -18.2 - i * 5.62
      for (const y of [1.32, 5.05])
        m.opening(x, z + s * 9.2, y, 2.68, 2.68, s > 0 ? 0 : pi, y > 3 ? 0 : 1.32, 2)
      if (i % 2 && i < 7) m.round(x - 2.81, h / 2, z + s * 9.26, 0.64, h - 0.29, 0.56, '#e2c7a8')
    }
    block(s * 9.18, 4.55, -23, 0.38, 0.32, 45.76, cream)
    block(s * 8.8, 4.4, -0.02, 0.75, 8.17, 0.77, cream)
    // Display windows below a short canvas awning.
    const u = 6.08 * s
    block(u, 4.22, 0.09, 4.59, 6.53, 0.47, cream)
    for (const y of [1.41, 4.95]) m.opening(-14.63, z - u, y, 3.27, y > 3 ? 2.18 : 2.74, pi / 2, 0, 2)
    block(u, 1.27, 0.37, 4.69, 0.36, 0.77, honey)
    m.round(-14.06, 4.48, z - u, 1.69, 0.34, 4.78, accent, 0, -0.29)
    for (let i = -3; i <= 3; i++) block(u + i * 0.68, 4.17, 1.71, 0.71, 0.62, 0.34, accent)
    for (let i = -2; i <= 2; i++)
      m.shrub(east + 0.76, 1.24, z - u - i * 0.75, 0.4, 0.38, 0.54, i % 2 ? '#77bd55' : '#539542', false, 0)
    block(u, 0.89, 0.76, 4.14, 0.58, 0.68, '#a94a31')
  }
  block(0, 5.94, 0.43, 7.23, 10.2, 1.34, cream)
  block(0, 6.13, 1.1, 6.35, 9.23, 0.51, first ? teal : coral)
  m.footprint(-14.45, z, 1.14, 6.38, h)
  doors(m, -13.76, z, pi / 2, 5.38, 0, 3.16)
  for (const s of [-1, 1]) {
    const x = -11.94,
      b = z + s * 3.09
    m.obstacles.push({ x, z: b, w: 0.48, d: 0.54, h: 3.16 })
    m.pole(x, 1.7, b, 0.28, 3.4, cream)
    m.pole(x, 0.38, b, 0.38, 0.76, teal)
    m.pole(x, 2.96, b, 0.38, 0.23, honey)
    for (const y of [1.62, 2.42]) block(s * 3.11, y, 1.51, 0.47, 0.59, 0.4, honey)
  }
  // Enamel lettering painted onto a raised plaque. Its face is kept
  // upright and unlit so it reads from both the street and the orbit view.
  block(0, 3.5, 2.3, 7.69, 0.62, 3.16, cream)
  block(0, 4.37, 3.68, 7.64, 2.24, 0.67, honey)
  block(0, 4.37, 3.92, 7.28, 1.94, 0.45, teal)
  for (const s of [-1, 1]) puff(3.09 * s, 4.37, 4.16, 0.17, 0.17, 0.082, cream)
  const letters = pattern(768, 192, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '135px ' + wayfinding
    c.lineJoin = 'round'
    c.lineWidth = 3
    for (let i = 0; i < name.length; i++) {
      const x = 384 + (i - 1) * 201
      c.strokeStyle = '#123c49'
      c.strokeText(name[i], x, 109)
      c.fillStyle = '#fff0bb'
      c.strokeStyle = '#fff0bb'
      c.strokeText(name[i], x, 98)
      c.fillText(name[i], x, 98)
    }
  })
  const plaque = new T.Mesh(
    new T.PlaneGeometry(5.49, 1.42),
    new T.MeshBasicMaterial({ map: letters, transparent: true, depthWrite: false }),
  )
  plaque.position.set(-10.84, 4.37, z)
  plaque.rotation.y = pi / 2
  m.scene.add(plaque)

  // A dumpling in a bamboo basket. Pinched top, blush and two bead eyes.
  if (first) {
    const face = 2.68
    block(0, 5.8, 2.13, 5.33, 1.02, 2.61, '#d88230')
    for (const y of [5.42, 6.16]) block(0, y, 2.13, 5.56, 0.32, 2.76, honey)
    for (let j = -4; j <= 4; j++) block(j * 0.51, 5.8, 3.449, 0.095, 0.49, 0.095, '#ffb946')
    puff(0, 7.66, face, 2.32, 2.06, 1.9, '#fff2cc')
    for (let j = 0; j < 7; j++) {
      const a = (j * 2 * pi) / 7
      puff(Math.cos(a) * 0.63, 9.01, face + 0.55 * Math.sin(a), 0.68, 0.84, 0.68, '#ffedc6')
    }
    puff(0, 9.65, face, 0.63, 0.52, 0.52, mint)
    for (const s of [-1, 1]) {
      puff(s * 0.85, 7.74, face + 1.76, 0.205, 0.29, 0.135, cocoa)
      puff(s * 0.85 - 0.048, 7.84, face + 1.875, 0.069, 0.075, 0.04, '#ffffff')
      puff(s * 1.31, 7.21, face + 1.49, 0.31, 0.174, 0.099, '#ff847a')
      for (let j = 0; j < 5; j++)
        puff(s * (0.07 * j), 7.19 + 0.013 * j * j, face + 1.85, 0.082, 0.083, 0.066, cocoa)
      for (let j = 0; j < 3; j++)
        puff(
          s * (2.6 + 0.31 * j),
          7.96 + 1.24 * j,
          1.54,
          0.44 - 0.079 * j,
          0.44 - 0.079 * j,
          0.44 - 0.079 * j,
          honey,
        )
    }
  } else noodleBowl(m, east + 2.71, z)
  // The upper rooms look over the square. Match each cap to its main roof.
  const tx = -16.21,
    tz = z + side * 12.65
  m.footprint(tx, tz, 5.07, 5.07, h + 5.63)
  m.footprint(tx, z + side * 9.57, 4.2, 1.41, h - 1.1)
  m.round(tx, 3.83, z + side * 9.57, 4.23, 7.66, 1.49, cream)
  m.round(tx, 5.23, tz, 5.07, 10.46, 5.07, paint)
  m.round(tx, 0.85, tz, 5.26, 1.7, 5.26, '#d6b192')
  m.round(tx, 9.87, tz, 5.34, 0.41, 5.34, ridge)
  m.round(tx, 10.34, tz, 5.64, 0.57, 5.64, cream)
  m.round(tx, 12, tz, 4.83, 3.35, 4.83, '#e6c4aa')
  for (const a of [0, pi / 2, pi, -pi / 2]) {
    const { pos } = facade(m, tx, tz, a)
    m.opening(...pos(0, 2.469), 11.04, 2.67, 2.12, a, 0, 2)
    if (a !== (side === 1 ? pi : 0)) {
      for (const y of [2.48, 6.18]) m.opening(...pos(0, 2.56), y, 2.04, 2.59, a, y > 3 ? 0 : 1.02, 2)
    }
  }
  clayRoof(m, tx, tz, 5.05, 5.18, 13.51, 1.85, 0, 0.441, first ? undefined : 'slate')
  m.footprint(-65.48, z, 9, 19.31, h + 0.8)
  m.round(-65.48, h * 0.5, z, 9, h, 19.31, paint)
  m.round(-65.48, h, z, 9.73, 1.21, 20.02, tile)
  m.round(-65.48, h + 0.53, z, 8.81, 0.28, 19.15, ridge)
  for (const s of [-1, 1]) {
    const wall = z + s * 9.72
    const yaw = s > 0 ? 0 : pi
    for (const y of [1.27, 5.21]) m.opening(-65.48, wall, y, 4.69, 2.33, yaw, 0, 3)
    awning(m, -65.48, 4.19, wall, yaw, 6.02, first ? teal : coral)
    for (const j of [-1, 1]) m.round(-65.48 + 3.72 * j, h * 0.5, wall, 0.73, h, 0.63, cream)
  }
  for (let j = -2; j <= 2; j++) m.opening(-70, z + j * 3.58, 2, 2.46, 4.4, -pi / 2, 1.2, 2)
}
