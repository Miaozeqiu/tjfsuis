import * as T from 'three'
import type { Model, XYZ } from './model'
import { distantProfile } from './projectedDetail'

// One moulded pitch is shared by the four sloping surfaces. The profile
// runs across the roof, with a separate, sharp leading edge on each row.
// Texture frequencies follow the 27 flutes and 16 rows in the clay scan.
function pitch(run: number, length: number, rise: number) {
  const rows = Math.round(Math.hypot(run, rise) / 0.343)
  const columns = Math.round(length / 0.271)
  const position: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    index: number[] = []
  const ripple = [0, 0.012, 0.058, 0.066, 0.022, 0.003]
  const n = columns * ripple.length
  for (let row = 0; row < rows; row++) {
    const lip = 0.045 + 0.004 * Math.cos(3.15 * row)
    const first = position.length / 3
    for (let j = 0; j <= n; j++) {
      const z = length * (j / n - 0.5),
        flute = ripple[j % ripple.length]
      const baked = 1 + 0.062 * Math.sin(7.41 * row + Math.floor(j / ripple.length) * 3.32)
      function vertex(at: number, offset: number, value: number) {
        position.push(run * (1 - at / rows), (rise * at) / rows + flute + offset, z)
        uv.push(-j / (ripple.length * 27), (at + offset * 0.78) / 16)
        const k = value * baked
        color.push(k, k * (0.97 + 0.035 * baked), k)
      }
      // Duplicate the nose to keep the contact line sharp. The lowest
      // row has a closed, deep fascia so the sky cannot show under it.
      vertex(row, row ? 0 : -0.132 - flute, 0.34)
      vertex(row, lip, 0.59)
      vertex(row, lip, 1)
      vertex(row + 1, 0, 0.74)
      if (j)
        for (const k of [0, 2]) {
          const a = first + (j - 1) * 4 + k
          index.push(a, a + 1, a + 4, a + 4, a + 1, a + 5)
        }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // Retain every trough and crest, including the sharp vertical lips.
  // The intermediate bevels are smaller than a pixel on the far approach.
  return distantProfile(g, 0.091, () => {
    const far: number[] = []
    for (let row = 0; row < rows; row++)
      for (let j = 0; j < n; j += 3) {
        const a = (row * (n + 1) + j) * 4
        const b = a + 12
        far.push(a, a + 1, b, b, a + 1, b + 1, a + 2, a + 3, b + 2, b + 2, a + 3, b + 3)
      }
    return far
  })
}

export function libraryPitches(
  m: Model,
  center: number,
  z: number,
  run: number,
  length: number,
  y: number,
  rise: number,
) {
  const tiles = new T.InstancedMesh(
    pitch(run, length, rise),
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    4,
  )
  tiles.name = 'library-clay'
  tiles.userData.surface = 'library-clay'
  tiles.castShadow = tiles.receiveShadow = true
  m.scene.add(tiles)
  let instance = 0
  for (const s of [-1, 1]) {
    const x = center * s
    for (const sign of [-1, 1]) {
      tiles.setMatrixAt(
        instance++,
        new T.Matrix4().makeRotationY(sign < 0 ? Math.PI : 0).setPosition(x, y, z),
      )
      // Open zinc eaves trough, rolled outer lip and hanging straps. The
      // inward gutter stops where the central block crosses the wing.
      const edge = x + sign * run
      const start = z - length / 2,
        end = sign === s ? z + length / 2 : -66.22
      const mid = (start + end) / 2,
        d = end - start
      m.box(edge + 0.087 * sign, y - 0.106, mid, 0.212, 0.036, d, '#4f5150')
      m.box(edge + 0.186 * sign, y - 0.043, mid, 0.024, 0.15, d, '#817970')
      m.box(edge + 0.186 * sign, y + 0.032, mid, 0.051, 0.036, d + 0.03, '#aea598')
      for (let k = 0; k < d; k += 1.18)
        m.box(edge + 0.1 * sign, y - 0.128, start + k + 0.03, 0.24, 0.039, 0.055, '#675c52')
      // Barge capping follows the rake, closing the ends of each course.
      for (const endZ of [z - length / 2, z + length / 2])
        m.box(
          x + (sign * run) / 2,
          y + rise / 2 + 0.01,
          endZ,
          Math.hypot(run, rise) + 0.08,
          0.188,
          0.13,
          '#8c3830',
          0,
          -sign * Math.atan2(rise, run),
        )
    }
    // Overlapping half-round ridge caps including the shadowed end lips.
    const count = Math.ceil(length / 0.446)
    for (let k = 0; k < count; k++) {
      const a = z - length / 2 + (length * k) / count,
        b = a + length / count
      const at = (j: number, t: number, r: number): XYZ => [
        x + r * Math.cos((j * Math.PI) / 8),
        y + rise + 0.045 + r * Math.sin((j * Math.PI) / 8),
        t,
      ]
      for (let j = 0; j < 8; j++) {
        m.quad(
          'solid',
          [at(j, a, 0.194), at(j + 1, a, 0.194), at(j + 1, b, 0.169), at(j, b, 0.169)],
          k % 3 ? '#a74433' : '#9b4032',
        )
        m.quad(
          'solid',
          [at(j, a, 0.194), at(j, a, k ? 0.169 : 0), at(j + 1, a, k ? 0.169 : 0), at(j + 1, a, 0.194)],
          '#71332b',
        )
        if (k === count - 1)
          m.quad('solid', [at(j, b, 0.169), at(j + 1, b, 0.169), at(j, b, 0), at(j, b, 0)], '#81342c')
      }
    }
  }
}
