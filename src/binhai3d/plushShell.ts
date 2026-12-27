import * as T from 'three'

// Surface nets for the seamless skin. Each intersected cell contributes
// one vertex. A sign change along a grid edge joins its four neighbouring
// cells, so even the junction between two volumes shares vertices.
export function plushShell(
  field: (x: number, y: number, z: number) => number,
  grid = { step: 0.018, centre: 60, halfDepth: 29, floor: 6.5, height: 77 },
  mirror = true,
) {
  // Leave at least one empty cell on every side. The default half-step
  // keeps the flat soles between grid planes in the body mesh.
  const { step, centre, halfDepth, floor, height } = grid
  const width = centre * 2 + 1, layer = width * height
  const distance = new Float32Array(layer * (halfDepth * 2 + 1))
  const cells = new Int32Array(distance.length)
  const stride = [1, width, layer]
  const vertices: number[] = [], indices: number[] = []
  for (let z = 0; z <= halfDepth * 2; ++z) {
    for (let y = 0; y < height; ++y) {
      const mid = z * layer + y * width + centre
      for (let x = 0; x <= centre; ++x) {
        const value = field(x * step, (y - floor) * step, (z - halfDepth) * step)
        distance[mid + x] = value
        // The rabbit has one folded ear. Only that mesh needs both halves sampled.
        distance[mid - x] = mirror || x === 0 ? value : field(-x * step, (y - floor) * step, (z - halfDepth) * step)
      }
    }
  }

  const corners = [0, 1, width, width + 1, layer, layer + 1, layer + width, layer + width + 1]
  const offset = new T.Vector3()
  for (let z = 0; z < halfDepth * 2; ++z) {
    for (let y = 0; y < height - 1; ++y) {
      for (let x = 0; x < width - 1; ++x) {
        const i = x + y * width + z * layer
        let mask = 0
        for (let k = 0; k < 8; ++k) if (distance[i + corners[k]!]! < 0) mask |= 1 << k
        if (!mask || mask === 255) continue
        // Average the crossings of the twelve edges of the cell.
        offset.setScalar(0)
        let count = 0
        for (let axis = 0; axis < 3; ++axis) {
          const bit = 1 << axis
          for (let k = 0; k < 8; ++k) {
            if (k & bit) continue
            const start = i + corners[k]!
            const a = distance[start]!, b = distance[start + stride[axis]!]!
            if ((a < 0) === (b < 0)) continue
            const t = a / (a - b)
            offset.x += (k & 1) + (axis === 0 ? t : 0)
            offset.y += ((k >> 1) & 1) + (axis === 1 ? t : 0)
            offset.z += (k >> 2) + (axis === 2 ? t : 0)
            ++count
          }
        }
        offset.multiplyScalar(1 / count)
        const v = vertices.length / 3
        cells[i] = v
        vertices.push((x - centre + offset.x) * step, (y - floor + offset.y) * step, (z - halfDepth + offset.z) * step)
        // Only emit faces along the three edges at the low corner.
        // All four contributing vertices have been visited in scan order.
        for (let axis = 0; axis < 3; ++axis) {
          if ((distance[i]! < 0) === (distance[i + stride[axis]!]! < 0)) continue
          const a = stride[(axis + 1) % 3]!, b = stride[(axis + 2) % 3]!
          const u = cells[i - a]!, w = cells[i - b]!, d = cells[i - a - b]!
          if (distance[i]! < 0) indices.push(v, u, d, v, d, w)
          else indices.push(v, w, d, v, d, u)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  return geo
}

export function smoothMin(a: number, b: number, width: number) {
  const overlap = Math.max(0, width - Math.abs(a - b))
  return Math.min(a, b) - (0.25 * overlap * overlap) / width
}
