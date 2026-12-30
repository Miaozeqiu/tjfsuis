import * as T from 'three'
import { type Model, pi } from '../binhai3d/model'
import type { facadeSections } from './facadeSections'
import { Joinery } from './entrance'
import { stucco } from './stucco'

type Face = ReturnType<ReturnType<typeof facadeSections>['position']>
const paint = '#932e34',
  plum = '#b1544a',
  white = '#e3e2d9'
const steel = '#484240',
  powder = '#dadfda'

// The flank behind the multilingual wall. The tall, almost blind ends
// bracket an open colonnade. Depth is positive towards the camera (north).
export function academicGallery(
  m: Model,
  maps: Record<string, T.Texture>,
  f: Face,
  x: number,
  z: number,
  length: number,
  h: number,
) {
  const { frameBar: bar, detail } = f
  const { add, rectangle, finish } = stucco(new T.Vector4(-length / 2 + 0.1, h + 0.462, 7.675, 2.12))
  const start = -length / 2 + 11.53,
    end = length / 2 - 2.63
  const bays = 11,
    pitch = (end - start) / bays,
    middle = (start + end) / 2
  const width = 2.04,
    height = 2.17,
    top = h + 3.28
  const wall = rectangle(start, 0, end, h)

  for (let floor = 0; floor < 4; floor++) {
    const bottom = (floor * h) / 4 + 0.92
    for (let j = 0; j < bays; j++) {
      const u = start + pitch * (j + 0.5)
      wall.holes.push(rectangle(u - width / 2, bottom, u + width / 2, bottom + height))
      f.glassPane(u, bottom, width, height, -0.218)
      for (const offset of [-0.97, 0, 0.97])
        bar(u + offset, bottom + height / 2, -0.175, 0.083, height, 0.099, powder)
      for (const dy of [0.043, 1.58, 2.126]) bar(u, bottom + dy, -0.166, width, 0.088, 0.116, powder)
      bar(u, bottom - 0.035, -0.086, width + 0.046, 0.068, 0.316, '#aea59e')
      detail(u + 0.115, bottom + 0.913, -0.093, 0.107, 0.034, 0.081, '#738182')
      if (j === bays - 1) continue
      const joint = u + pitch / 2
      if ((j + 1) % 3 === 0) {
        bar(joint, bottom + 1.01, 0.088, 0.16, 3.95, 0.182, '#642529')
        for (const s of [-1, 1])
          for (const [dy, height] of [
            [0.67, 1.83],
            [2.04, 0.681],
          ])
            bar(joint + 0.334 * s, bottom + dy, 0.046, 0.157, height, 0.11, white)
      } else if (floor === 3) bar(joint, bottom + 2.04, 0.073, 0.176, 0.766, 0.165, white)
    }
    if (floor === 3) continue
    const y = ((floor + 1) * h) / 4
    bar(middle, y - 0.06, 0.015, end - start, 0.114, 0.356, '#66212b')
    bar(middle, y + 0.044, 0.096, end - start, 0.108, 0.352, white)
  }
  add(wall, 0, 0.321, paint)
  // Panel joints are recessed behind the outer coat. Keep the existing
  // side-wall lettering and the four storeys facing the inner courtyard.
  const left = -length / 2
  add(rectangle(left, 0, start, top), 0.137, 0.445, '#76262c')
  for (let i = 0; i < 9; i++) {
    add(rectangle(left + 0.04, (i * top) / 9, start, ((i + 1) * top) / 9 - 0.031), 0.196, 0.063, plum)
  }
  bar(left + 0.026, top / 2, 0.162, 0.094, top, 0.191, '#b36249')
  // A narrow parapet return, with its coping and rainwater conductor.
  bar(left + 5.778, top + 0.024, 0.01, 11.59, 0.062, 0.49, '#aaa999')
  bar(start + 0.042, 7.88, 0.062, 0.092, 15.71, 0.171, steel)
  add(rectangle(end, 0, length / 2, h + 0.02), 0.057, 0.384, paint)
  // A solid abutment returns to the rear of the roof behind the square
  // end wall. The lean-to on the yard side retains its original ridge.
  bar(left + 5.81, h + 1.37, -2.86, 11.51, 2.81, 5.74, '#a8503d')
  bar(left + 5.81, top - 0.446, -2.86, 11.49, 0.081, 5.81, '#9b9180')
  const rake = new T.Shape()
    .moveTo(end, h)
    .lineTo(length / 2 + 0.24, h)
    .lineTo(end, top + 0.25)
    .closePath()
  add(rake, 0.221, 0.396, '#852b36')
  bar(end, top - 1.39, 0.082, 0.19, 3.54, 0.369, '#bcad9a')
  finish(m.scene, maps, 'classroom-shell-north-gallery', x, z, pi)

  const grey = '#bbbcb8'
  const terrace = h - 0.112
  bar(middle, terrace, -1.62, end - start + 0.13, 0.25, 3.86, white)
  bar(middle, terrace - 0.18, 0.121, end - start, 0.085, 0.49, grey)
  bar(middle, top - 0.32, 0.103, end - start + 0.22, 0.427, 0.389, white)
  bar(middle, top - 0.08, 0.115, end - start + 0.23, 0.083, 0.434, '#c8c9c5')
  bar(middle, top - 0.197, 0.032, end - start, 0.19, 0.211, '#d6d5cf')
  bar(middle, h + 1.54, -3.43, end - start, 3.21, 0.236, '#cdc9c1')
  bar(middle, top - 0.147, -4.736, end - start, 0.204, 2.828, '#aeaaa1')
  for (let j = 0; j <= bays; j++) {
    const u = start + j * pitch
    bar(u, h + 1.41, 0.091, 0.284, 2.87, 0.347, white)
    bar(u, top - 0.363, -1.647, 0.241, 0.334, 3.48, white)
    bar(u, h + 0.15, 0.094, 0.32, 0.154, 0.381, grey)
    if (j === bays) continue
    const mid = u + pitch / 2
    for (const y of [0.26, 0.51, 0.76, 1.012])
      bar(mid, h + y, 0.115, pitch, y === 1.012 ? 0.053 : 0.021, 0.047, steel)
    for (let k = 1; k <= 6; k++) bar(u + (k * pitch) / 7, h + 0.515, 0.106, 0.041, 1.012, 0.043, steel)
    if (j === 1 || j === bays - 2) {
      bar(mid, h + 1.139, -3.278, 1.167, 2.208, 0.149, '#312c2a')
      for (const s of [-1, 1]) bar(mid + s * 0.604, h + 1.11, -3.217, 0.078, 2.241, 0.104, '#acaea7')
    }
  }
  // The lean-to stops at the ridge. Leave the gallery floor flat and
  // the passage between the railings and the rear wall unobstructed.
  const ridge = h + 2.46
  const a = length / 2,
    t = z + 12.12
  m.quad(
    'roof',
    [
      [x - a, h, t],
      [x + a, h, t],
      [x + a, ridge, z + 6],
      [x - a, ridge, z + 6],
    ],
    '#e2aaa0',
    7,
    1.2,
  )
  bar(0, ridge + 0.323, -6.01, length, 0.678, 0.19, '#908478')
  bar(0, ridge + 0.71, -6.03, length + 0.073, 0.12, 0.299, '#c2c1b6')
  bar(end + 1.31, h + 1.08, -3.01, 2.61, 2.18, 6.04, '#98473d')
  bar(end + 1.31, h + 2.21, -3.01, 2.65, 0.11, 6.11, '#aea59e')
  mast(m, x - 16.6, top - 0.06, z + 4.68)
}

function mast(m: Model, x: number, y: number, z: number) {
  const pole = new Joinery()
  const steel = '#766e63',
    grey = '#a5a6a7'
  pole.add(new T.CylinderGeometry(0.119, 0.344, 7.97, 12), x, y + 3.92, z, grey)
  pole.add(new T.CylinderGeometry(0.027, 0.046, 2.44, 8), x, y + 8.31, z, steel)
  for (const ring of [0.16, 1.65, 2.93, 3.65, 4.13, 5.26, 6.18])
    pole.add(new T.CylinderGeometry(0.362, 0.362, 0.109, 12), x, y + ring, z, '#49443c')
  for (let i = 0; i < 6; i++) {
    const angle = (i * pi) / 3,
      a = Math.sin(angle),
      b = Math.cos(angle)
    const arm = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 7, 0),
      new T.Vector3(a * 0.91, 7.79, b * 0.91),
      new T.Vector3(1.81 * a, 7.8, 1.81 * b),
    )
    pole.add(new T.TubeGeometry(arm, 7, 0.035, 5, false), x, y, z, '#474743')
    pole.add(
      new T.BoxGeometry(0.219, 0.102, 0.53).rotateY(angle),
      x + a * 1.89,
      y + 7.79,
      z + b * 1.89,
      '#373c3a',
    )
    for (const h of [2.38, 5.05]) {
      pole.add(
        new T.BoxGeometry(0.321, 1.46, 0.18).rotateY(angle),
        x + a * 0.548,
        y + h,
        z + b * 0.548,
        '#cac5b5',
      )
      for (const dy of [-0.549, 0.543])
        pole.add(
          new T.BoxGeometry(0.094, 0.089, 0.53).rotateY(angle),
          x + a * 0.31,
          y + h + dy,
          z + b * 0.31,
          steel,
        )
    }
  }
  pole.finish(
    m.scene,
    'academic-gallery-aerial',
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.35,
    }),
  )
}
