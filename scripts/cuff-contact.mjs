import { Box3, Ray, Vector3 } from 'three'

// Track actual surface contact instead of the distance between two fixed
// vertices. The separate glove and skin may slide past one another.
function patch(mesh, wrist) {
  const points = new Map()
  const index = mesh.geometry.index.array
  for (const id of new Set(index)) {
    const point = new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, id)
    if (point.distanceTo(wrist) < 0.062) points.set(id, point)
  }
  const faces = []
  for (let i = 0; i < index.length; i += 3) {
    const vertices = [points.get(index[i]), points.get(index[i + 1]), points.get(index[i + 2])]
    if (vertices.every(Boolean)) faces.push({ vertices, bounds: new Box3() })
  }
  return {
    faces,
    deform() {
      for (const [id, v] of points) mesh.getVertexPosition(id, v).applyMatrix4(mesh.matrixWorld)
    },
    bound() {
      for (const f of faces) f.bounds.setFromPoints(f.vertices)
    },
  }
}
const ray = new Ray(),
  point = new Vector3()
function crosses(segmentFace, surface) {
  const [a, b, c] = surface.vertices
  for (let i = 0; i < 3; ++i) {
    const p = segmentFace.vertices[i],
      q = segmentFace.vertices[(i + 1) % 3]
    ray.origin.copy(p)
    ray.direction.subVectors(q, p).normalize()
    if (ray.intersectTriangle(a, b, c, false, point) && point.distanceToSquared(p) <= p.distanceToSquared(q))
      return true
  }
  return false
}

export function cuffContact(arm, glove, wrist) {
  const skin = patch(arm, wrist),
    fabric = patch(glove, wrist)
  let previous
  return () => {
    skin.deform()
    fabric.deform()
    // Most consecutive frames share an intersecting pair of triangles.
    if (previous && crosses(...previous)) return true
    skin.bound()
    fabric.bound()
    for (const a of skin.faces) {
      for (const b of fabric.faces) {
        if (!a.bounds.intersectsBox(b.bounds)) continue
        if (crosses(a, b)) previous = [a, b]
        else if (crosses(b, a)) previous = [b, a]
        else continue
        return true
      }
    }
    return false
  }
}
