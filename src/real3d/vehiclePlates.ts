import * as T from 'three'
import { pattern } from '../binhai3d/model'

// One atlas and one draw for the entire car park. These are campus fleet
// numbers, deliberately distinct from the plates of real vehicles.
export function plates(parent: T.Object3D, cars: { matrix: T.Matrix4; utility: boolean }[], start: number) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const cols = Math.ceil(Math.sqrt(cars.length)),
    rows = Math.ceil(cars.length / cols)
  const tile = 192,
    h = 64
  const map = pattern(cols * tile, rows * h, (c) => {
    c.fillStyle = '#164489'
    c.fillRect(0, 0, tile * cols, h * rows)
    c.textAlign = 'center'
    c.fillStyle = c.strokeStyle = '#e4ecd9'
    c.lineWidth = 2
    c.font = 'bold 37px Arial, sans-serif'
    for (const [i, { matrix, utility }] of cars.entries()) {
      const col = i % cols,
        row = Math.floor(i / cols)
      const x = col * tile,
        y = row * h
      c.strokeRect(x + 7, y + 7, 178, 50)
      c.fillText('TFSU · ' + String(i + start).padStart(2, '0'), x + 96, y + 46, 149)
      for (const s of [-1, 1]) {
        const k = pos.length / 3
        for (const v of [0, 1])
          for (const u of [0, 1]) {
            const p = new T.Vector3(
              s * (u - 0.5) * 0.438,
              (s > 0 ? 0.468 : 0.569) + (utility ? 0.062 : 0) + (v - 0.5) * 0.138,
              s > 0 ? 2.297 : -2.227,
            )
            pos.push(...p.applyMatrix4(matrix).toArray())
            uv.push((col + u) / cols, 1 - (row + 1 - v) / rows)
          }
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    }
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      map,
      roughness: 0.41,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  mesh.name = 'vehicle-tags'
  mesh.receiveShadow = true
  parent.add(mesh)
}
