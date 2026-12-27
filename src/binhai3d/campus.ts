import { squareBuilding } from './boyu'
import { diningHalls } from './dining'
import { teaching, roundWing } from './teaching'
import { thirdCollege } from './thirdCollege'
import { eastEdge } from './eastEdge'
import { northYard } from './northYard'
import { buildWest } from './westWings'
import { shuttle } from './shuttle'
import { serviceYard } from './yard'
import { services } from './services'
import { tennisEntry } from './tennis'
import { courtHall } from './courtHall'
import { shops } from './shops'
import { parcelStation } from './parcel'
import { goals } from './field'
import { stands } from './grandstands'
import { staffHomes } from './teachers'
import { apartments } from './apartments'
import { dormPorch } from './residenceDetails'
import { Model, pi } from './model'
import { doors } from './doors'
const sand = '#f3dec1',
  white = '#fff4e1',
  red = '#a34137'
function entry(m: Model, x: number, z: number, dir: number, id: number, w: number) {
  const s = Math.sin(dir),
    c = Math.cos(dir)
  const label = id + ' 号楼'
  doors(m, x, z, dir, w)
  for (const i of [-1, 1])
    m.obstacles.push({
      x: x + 2.64 * s + (c * w * i) / 2,
      z: z + 2.64 * c - (s * w * i) / 2,
      w: 0.43,
      d: 0.43,
      h: 3.55,
    })
  if (m.soft) return dormPorch(m, x, z, id, label)
  m.box(x + s * 1.46, 3.55, z + c * 1.46, w + 1, 0.42, 3.24, sand, dir)
  for (const i of [-1, 1])
    m.box(x + 2.64 * s + (c * w * i) / 2, 1.78, z + 2.64 * c - (s * w * i) / 2, 0.43, 3.55, 0.43, sand, dir)
  const signW = Math.min(w + 0.2, label.length * 1.19 + 1.12)
  const accent = '#74352e'
  m.box(x + s * 3.064, 3.845, z + c * 3.064, signW + 0.137, 1.322, 0.159, '#d8aa6a', dir)
  m.box(x + s * 3.16, 3.855, z + c * 3.16, signW + 0.044, 1.23, 0.118, accent, dir)
  m.box(x + s * 2.93, 3.295, z + c * 2.93, w - 0.27, 0.048, 0.138, '#ffe5a4', dir)
  m.sign(x + s * 3.23, 3.86, z + c * 3.23, label, signW, 1.206, dir, accent, white)
}
function schools(m: Model) {
  // M04. Two open courtyards on either side of the entrance, mirrored curved ends at the forks.
  for (const s of [-1, 1]) {
    teaching(m, s)
    roundWing(m, s)
  }
  thirdCollege(m)
  staffHomes(m)
  eastEdge(m)
  buildWest(m)
}
function residences(m: Model) {
  apartments(m, entry)
  services(m)

  diningHalls(m)
  squareBuilding(m)
}
function classicHall(m: Model) {
  // A21/B07/P15. Barrel roof, white end caps and high louvres.
  const y = (u: number) => 10.12 + 5.55 * (1 - u * u)
  m.footprint(75, -126, 66, 46, 15.7)
  if (m.soft) {
    courtHall(m)
    return tennisEntry(m)
  }
  m.box(75, 5, -126, 66, 10, 46, red)
  for (let j = 0; j < 32; j++) {
    const u = j / 16 - 1,
      v = u + 1 / 16
    const a = -126 + u * 23,
      b = -126 + v * 23
    m.quad(
      'roof',
      [
        [41.55, y(u), a],
        [41.55, y(v), b],
        [108.45, y(v), b],
        [108.45, y(u), a],
      ],
      '#cc9895',
      0.15,
      4,
    )
    for (const x of [42, 108]) {
      m.quad(
        'solid',
        [
          [x, 9.98, a],
          [x, 9.98, b],
          [x, y(v), b],
          [x, y(u), a],
        ],
        '#f3eee5',
      )
      m.box(
        x,
        (y(u) + y(v)) / 2,
        (a + b) / 2,
        1,
        0.29,
        Math.hypot(b - a, y(v) - y(u)) + 0.03,
        '#8d3532',
        0,
        0,
        Math.atan2(y(u) - y(v), b - a),
      )
    }
  }
  for (const s of [-1, 1]) {
    const x = 75 + s * 33,
      z = -126 + s * 23
    m.wall(75, z + s * 0.03, 0, 66, 10, s > 0 ? 0 : pi, 'brick', '#dc8770', 16, 3)
    for (let j = -5; j <= 5; j++) m.box(75 + j * 6.46, 5, z, 0.32, 10, 0.55, '#d69b7e')
    m.box(75, 10, z, 67, 0.37, 0.8, '#732e2b')
    m.box(x, 11.23, -126, 0.26, 3.38, 23.4, '#354348')
    for (let j = -4; j <= 4; j++) {
      const b = -126 + j * 3.42
      m.box(x, 7.55, b, 0.17, 3.16, 1.18, '#442f2d')
      for (let k = 0; k < 6; k++) m.box(x + s * 0.12, 6.17 + k * 0.51, b, 0.16, 0.1, 1.17, sand)
      m.box(x, 11.1, -126 + j * 2.55, 0.37, 3.37, 0.13, '#465856')
    }
  }
  for (let i = 0; i < 4; i++)
    for (const j of [-1, 0, 1]) {
      const x = 53 + 14 * i,
        h = y(j * 0.54),
        z = -126 + j * 12.42
      m.pole(x, h + 0.3, z, 0.48, 0.75, '#553c36')
      m.pole(x, h + 0.76, z, 0.66, 0.21, white)
    }
  tennisEntry(m)
  for (const x of [41.8, 108.2]) {
    for (let j = 0; j < 8; j++) m.box(x, 9.84 + 0.376 * j, -126, 0.214, 0.089, 23.42, '#817672', 0, 0.16)
    for (const y of [9.7, 12.89]) m.box(x, y, -126, 0.35, 0.139, 23.81, white)
  }
}
function athletics(m: Model) {
  if (m.finishMaps?.gym) m.finishMaps.gym.build(m)
  else classicHall(m)
  shops(m)
  stands(m)
  goals(m)
  serviceYard(m)
  northYard(m)
}
export function buildings(m: Model) {
  schools(m)
  residences(m)
  athletics(m)
  parcelStation(m)
  shuttle(m, 41, 174, true)
}
