import * as T from 'three'

// The street grid and the lakeside triangulation use different attributes.
// Partition only their index buffers, after normals and UVs are final. A
// triangle crossing a cell boundary stays whole and expands that cell's bounds.
export function terrainPatches(scene: T.Scene) {
  const ground = scene.getObjectByName('campus-terrain') ?? scene.getObjectByName('machang-ground')
  if (!(ground instanceof T.Mesh)) return
  const surface: T.BufferGeometry = ground.geometry
  const index = surface.index!
  const pos = surface.getAttribute('position')
  const cells = new Map<number, { box: T.Box3; faces: number[] }>()
  const point = new T.Vector3()
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    const key = Math.floor(pos.getX(a) / 96) + 1024 * Math.floor(pos.getZ(a) / 96)
    let cell = cells.get(key)
    if (!cell) cells.set(key, (cell = { box: new T.Box3(), faces: [] }))
    cell.faces.push(a, b, c)
    cell.box.expandByPoint(point.fromBufferAttribute(pos, a))
    cell.box.expandByPoint(point.fromBufferAttribute(pos, b))
    cell.box.expandByPoint(point.fromBufferAttribute(pos, c))
  }
  let first = true
  for (const { box, faces } of cells.values()) {
    const g = first ? surface : new T.BufferGeometry()
    if (!first) {
      for (const [name, attribute] of Object.entries(surface.attributes)) g.setAttribute(name, attribute)
      const patch = new T.Mesh(g, ground.material)
      patch.name = ground.name + ':patch'
      patch.receiveShadow = ground.receiveShadow
      ground.add(patch)
    }
    g.setIndex(faces)
    g.boundingBox = box
    g.boundingSphere = box.getBoundingSphere(new T.Sphere())
    first = false
  }
}
