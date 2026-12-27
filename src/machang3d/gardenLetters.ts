import * as T from 'three'
import { type Model } from '../binhai3d/model'
import { X, Z } from './projection'
import { gardenSign } from '../campus/cityGarden'

// M31. The garden-side installation rests on a narrow dark blue plinth.
// Place it at the end of the orange bed, behind the southern walk.
export function gardenLetters(m: Model) {
  const x = X(gardenSign.x),
    z = Z(gardenSign.y),
    blue = '#205e99'
  const height = 1.07,
    base = 0.416
  function letter(offset: number, path: T.Shape, color = blue) {
    const geo = new T.ExtrudeGeometry(path, {
      depth: 0.156,
      bevelSegments: 1,
      bevelSize: 0.012,
      bevelThickness: 0.019,
      curveSegments: 12,
    })
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color }))
    mesh.scale.set(height, height, 1)
    mesh.position.set(x + offset, base, z - 0.08)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = 'garden-letter'
    m.scene.add(mesh)
  }
  function letters(offset: number, coords: number[][]) {
    const shape = new T.Shape()
    for (const [j, [u, v]] of coords.entries()) {
      if (j) shape.lineTo(u, v)
      else shape.moveTo(u, v)
    }
    shape.closePath()
    letter(offset, shape)
  }
  letters(-3.35, [
    [0, 0],
    [0.55, 0],
    [0.55, 0.146],
    [0.36, 0.146],
    [0.36, 0.852],
    [0.55, 0.852],
    [0.55, 1],
    [0, 1],
    [0, 0.852],
    [0.19, 0.852],
    [0.19, 0.146],
    [0, 0.146],
  ])
  const heart = new T.Shape()
  heart.moveTo(0, 0)

  heart.bezierCurveTo(-0.36, 0.39, -0.55, 0.51, -0.55, 0.736)
  heart.bezierCurveTo(-0.55, 1.04, -0.21, 1.12, 0, 0.86)

  heart.bezierCurveTo(0.21, 1.12, 0.55, 1.04, 0.55, 0.736)
  heart.bezierCurveTo(0.55, 0.51, 0.36, 0.39, 0, 0)
  letter(-1.87, heart, '#ed402d')
  letters(-1.06, [
    [0.34, 0],
    [0.51, 0],
    [0.51, 0.84],
    [0.85, 0.84],
    [0.85, 1],
    [0, 1],
    [0, 0.84],
    [0.34, 0.84],
  ])
  letters(0.068, [
    [0, 0],
    [0.175, 0],
    [0.175, 0.43],
    [0.59, 0.43],
    [0.59, 0.58],
    [0.175, 0.58],
    [0.175, 0.84],
    [0.67, 0.84],
    [0.67, 1],
    [0, 1],
  ])
  const bend = new T.Shape()
  bend.moveTo(0.68, 0.85)
  bend.bezierCurveTo(0.51, 1.11, 0, 1.04, 0, 0.72)
  bend.bezierCurveTo(0, 0.41, 0.53, 0.46, 0.53, 0.265)
  bend.bezierCurveTo(0.53, 0.079, 0.225, 0.11, 0.118, 0.288)
  bend.lineTo(-0.016, 0.17)
  bend.bezierCurveTo(0.19, -0.1, 0.71, -0.06, 0.71, 0.27)
  bend.bezierCurveTo(0.71, 0.61, 0.18, 0.54, 0.18, 0.733)
  bend.bezierCurveTo(0.18, 0.902, 0.47, 0.89, 0.556, 0.743)
  bend.closePath()
  letter(1.09, bend)
  const end = new T.Shape()
  end.moveTo(0, 1)
  end.lineTo(0, 0.41)
  end.bezierCurveTo(0, -0.15, 0.82, -0.15, 0.82, 0.41)
  end.lineTo(0.82, 1)
  end.lineTo(0.645, 1)
  end.lineTo(0.645, 0.41)
  end.bezierCurveTo(0.645, 0.068, 0.175, 0.068, 0.175, 0.41)
  end.lineTo(0.175, 1)
  end.closePath()
  letter(2.19, end)
  m.box(x, 0.269, z, 7.43, 0.28, 0.54, '#1c4d70')
  m.box(x, 0.414, z, 7.38, 0.047, 0.496, '#457398')
  m.obstacles.push({ x, z, w: 7.43, d: 0.54, h: 1.51 })
}
