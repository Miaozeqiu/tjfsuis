import { inscription } from './lettering'
import * as T from 'three'
import { type Model, pattern } from './model'

// P05, and the earlier photograph of the stone in the museum garden.
// Use the two different silhouettes. Pigment follows the front of the
// rock, so a reverse view does not show floating or reversed characters.
function mineral(city: boolean, photo: boolean) {
  let seed = city ? 53 : 102
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return pattern(896, 768, (c) => {
    const g = c.createLinearGradient(51, 0, 246, 768)
    g.addColorStop(0, city ? '#eab69c' : '#f4d6a3')
    g.addColorStop(0.55, city ? '#ca917a' : '#c9a67e')
    g.addColorStop(1, city ? '#895a56' : '#9e7258')
    c.fillStyle = g
    c.fillRect(0, 0, 896, 768)
    for (let i = 0; i < 132; i++) {
      const y = rand() * 871
      c.beginPath()
      c.lineWidth = rand() * 6 + 0.5
      c.strokeStyle = i % 3 ? '#76462a29' : '#fff0d443'
      const incline = (rand() - 0.65) * 0.28
      for (let x = 0; x < 904; x += 13)
        c.lineTo(x, y + incline * x + 6 * Math.sin(x * 0.05 + y) + Math.sin(x * 0.018 - y) * 17 + rand() * 9)
      c.stroke()
    }
    for (let i = 0; i < 7200; i++) {
      c.fillStyle = i % 2 ? '#fff7dd39' : '#632f241e'
      c.fillRect(896 * rand(), 768 * rand(), rand() * 7, rand() * 4)
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = photo ? 'bold 106px "Kaiti SC","STKaiti",serif' : '118px ' + inscription
    c.save()
    c.transform(city ? 0.87 : 0.71, -0.028, city ? 0.015 : 0.087, 1, city ? 448 : 435, 0)
    for (const [j, col] of ['德业竞进', '中外求索'].entries()) {
      for (const [i, t] of [...col].entries()) {
        const x = j * 158 - 79,
          y = 167 + i * 132
        c.fillStyle = '#fbe2b380'
        c.fillText(t, x, y + 3)
        c.fillStyle = '#762a25'
        c.fillText(t, x - 2, y - 2)
        c.fillStyle = '#ab3e33'
        c.fillText(t, x, y)
      }
    }
    c.restore()
  })
}

export function motto(m: Model, x: number, z: number, city = false) {
  const contour = city
    ? [
        [-1.37, 0.03],
        [-1.52, 0.36],
        [-1.29, 1.39],
        [-1.36, 2.18],
        [-1.06, 2.49],
        [-0.36, 2.56],
        [0.12, 2.7],
        [0.87, 2.79],
        [1.16, 2.63],
        [1.24, 2],
        [1.49, 1.86],
        [1.33, 0.47],
        [1.49, 0.03],
      ]
    : [
        [-2.38, 0.05],
        [-2.09, 0.69],
        [-1.82, 1.35],
        [-1.28, 1.92],
        [-0.77, 2.16],
        [0.06, 2.11],
        [0.46, 1.96],
        [0.83, 1.57],
        [1.14, 1.32],
        [1.95, 1.17],
        [2.24, 0.31],
        [1.78, 0.04],
      ]
  const shape = new T.Shape(contour.map(([a, b]) => new T.Vector2(a, b)))
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 1.15,
    bevelSize: 0.116,
    bevelThickness: 0.16,
    bevelSegments: 2,
  })
  const pos = geometry.getAttribute('position'),
    uv = geometry.getAttribute('uv')
  const w = city ? 3.18 : 4.66,
    h = city ? 2.9 : 2.26
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i),
      b = pos.getY(i),
      d = pos.getZ(i)
    const u = d > 1.18 ? 0.5 + a / w : 0.09 + 0.076 * Math.sin(2 * a + d)
    uv.setXY(i, Math.max(0.01, Math.min(0.99, u)), Math.max(0.01, Math.min(0.99, b / h)))
    // Keep the inscribed face coplanar. Vary only the flanks and back,
    // or the triangulation diagonals show through the characters.
    const relief = Math.min(1, Math.max(0, (1.31 - d) * 5))
    pos.setZ(
      i,
      d - 0.57 - 0.13 * b + relief * (0.078 * Math.sin(a * 5 + b * 2) + 0.033 * Math.cos(b * 12 + a * 7)),
    )
  }
  geometry.computeVertexNormals()
  const rock = new T.Mesh(geometry, new T.MeshLambertMaterial({ map: mineral(city, !!m.finishMaps), flatShading: true }))
  rock.position.set(x, 0.08, z)
  rock.castShadow = rock.receiveShadow = true
  rock.name = 'campus-motto'
  m.scene.add(rock)
  m.obstacles.push({ x, z, w: w + 0.28, d: 1.96, h })
  const color = city ? '#a9725d' : '#c49d71'
  m.oval(x + w * 0.41, 0.73, z - 0.49, 1.02, city ? 0.67 : 0.94, 0.78, color, true)
  m.oval(x - w * 0.46, 0.43, z - 0.48, 0.71, 0.66, 0.74, color, true)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const u = x + side * (0.42 * w + 0.5 + j * 0.44)
      m.shrub(u, 0.56, z + 0.37, 0.55, 0.56 + j * 0.17, 0.61, j === 1 ? '#475f30' : '#427248')
    }
  }
  if (!city) {
    // Both rows keep their original planting sites and orientations. Only
    // open buds with enough space, leaving the lower inscription clear.
    const open: [number, number][] = []
    function plant(a: number, b: number, y: number, tall: boolean, colour: string) {
      if (!m.grove) {
        if (tall) {
          m.shrub(a, 0.34, b, 0.27, 0.28, 0.31, '#447434', true)
          m.oval(a, y + 0.12, b, 0.094, 0.21, 0.102, colour, true)
        } else {
          m.shrub(a, 0.2, b, 0.28, 0.24, 0.25, '#41743b', true)
          m.oval(a, y + 0.04, b, 0.056, 0.174, 0.061, colour, true)
        }
        return
      }
      const yaw = m.rand() * 2 * Math.PI
      const tilt = 0.13 + 0.38 * m.rand()
      const h = y * (Math.abs(a - x) < 0.8 ? 0.59 : 0.97)
      m.grove.foliage(a, 0, b, 0.263, h * 0.94, yaw)
      if (open.some(([u, v]) => Math.hypot(a - u, b - v) < 0.286)) return
      open.push([a, b])
      const radius = (tall ? 0.136 : 0.108) + 0.014 * Math.cos(yaw)
      const tint = Math.cos((a - x) * 3.2 + b * 1.31) > 0.23 ? '#ff7359' : '#ed4e40'
      m.pole(a, h * 0.5, b, 0.013, h, '#56833c')
      m.grove.flower('tulip', a, h, b, radius, yaw, tilt, tint)
    }
    for (let i = 0; i < 70; i++) {
      const a = x - 3.34 + (6.74 * ((i * 17) % 71)) / 71,
        b = z + 1.68 + 0.35 * Math.cos(i * 1.535)
      const y = 0.35 + 0.085 * Math.sin(i * 0.23)
      plant(a, b, y, false, i % 3 ? '#cc3230' : '#eb371f')
    }
    for (let i = 0; i < 79; i++) {
      const a = x + (i % 2 ? 1 : -1) * (0.63 + 2.66 * Math.abs(Math.cos(i * 1.43) * Math.sin(i * 1.18))),
        b = z + 1.34 + 0.33 * Math.cos(i * 1.063)
      const y = 0.44 + 0.18 * Math.sin(i)
      plant(a, b, y, true, i % 2 ? '#c82128' : '#ec4134')
    }
  }
}
