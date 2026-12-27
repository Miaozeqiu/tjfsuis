import * as T from 'three'
import type { XZ } from './model'

// One instanced draw for the whole trail. Use a contrasting border so
// direction remains legible against both light stone and dark asphalt.
export function waymarks(surface: (x: number, z: number) => number) {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function chevron(size: number, lift: number, tint: string) {
    const k = vertices.length / 3
    const col = new T.Color(tint)
    for (const [x, z] of [
      [-0.49, 0.12],
      [0, -0.45],
      [0.49, 0.12],
      [0.49, 0.45],
      [0, -0.07],
      [-0.49, 0.45],
    ]) {
      vertices.push(x * size, lift, z * size)
      colors.push(col.r, col.g, col.b)
    }
    for (const q of [0, 1, 4, 4, 5, 0, 1, 2, 3, 1, 3, 4]) indices.push(q + k)
  }
  chevron(1.16, 0, '#16594e')
  chevron(1, 0.006, '#fff8ce')
  chevron(0.752, 0.012, '#00a58d')
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const mesh = new T.InstancedMesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    1050,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  const matrix = new T.Matrix4()
  function draw(path: XZ[]) {
    let count = 0
    for (let j = path.length - 1; j >= 0 && count < mesh.instanceMatrix.count; j -= 3) {
      const [x, z] = path[j]
      const [a, b] = path[Math.max(0, j - 2)],
        [u, v] = path[Math.min(path.length - 1, j + 2)]
      matrix.makeRotationY(Math.atan2(a - u, b - v))
      matrix.setPosition(x, 0.106 + surface(x, z), z)
      mesh.setMatrixAt(count++, matrix)
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, draw }
}
