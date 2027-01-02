import * as T from 'three'
import { profileOf } from './facadeLod'

type Tile = { box: T.Box3; start: number; end: number; depth?: number }
type Range = { start: number; count: number; materialIndex: number }

// Neighbouring pieces of the ground tend to enter a view together. Store
// them together once. Rewriting a large element buffer while it is still
// in flight would stall both cameras and force another index validation.
function landscape(source: T.BufferGeometry) {
  const index = source.index!.array,
    p = source.attributes.position
  const cells = new Map<number, Tile>()
  const v = new T.Vector3()
  // Kerbs rise above the lake's clip plane even where every adjacent
  // asphalt triangle is below it. Pack low triangles contiguously so a
  // mirror can reject those ranges without a second set of indices.
  // This split is only a sort key. The actual frustum decides visibility.
  const key = (i: number) => {
    const a = index[i]
    const low = p.getY(a) < .025 && p.getY(index[i + 1]) < .025 && p.getY(index[i + 2]) < .025
    const cell = Math.floor(p.getX(a) / 20) * 4096 + Math.floor(p.getZ(a) / 20)
    return cell * 2 + Number(low)
  }
  for (let i = 0; i < index.length; i += 3) {
    const k = key(i)
    let cell = cells.get(k)
    if (!cell) {
      cell = { box: new T.Box3(), start: 0, end: 0 }
      cells.set(k, cell)
    }
    // The tile owns the whole triangle, including edges across a cell boundary.
    for (let j = i; j < i + 3; j++) cell.box.expandByPoint(v.fromBufferAttribute(p, index[j]))
    cell.end += 3
  }
  // Within each height band preserve the previous cell order. A different
  // traversal can change which coplanar surfaces win at a shared edge.
  const tiles = Array.from(cells.entries())
    .sort(([a], [b]) => (a & 1) - (b & 1) || a - b)
    .map(([, cell]) => cell)
  let offset = 0
  for (const tile of tiles) {
    tile.start = offset
    offset += tile.end
    tile.end = tile.start
  }
  const packed = index.slice()
  for (let i = 0; i < index.length; i += 3) {
    const c = cells.get(key(i))!
    packed[c.end++] = index[i]
    packed[c.end++] = index[i + 1]
    packed[c.end++] = index[i + 2]
  }
  return { tiles, index: new T.BufferAttribute(packed, 1) }
}

// Consecutive strips on the facades include coplanar trim. Preserve their
// authored index order, including at equal depth and in reflections.
function strips(source: T.BufferGeometry) {
  const index = source.index!,
    p = source.attributes.position
  const tiles: Tile[] = [],
    v = new T.Vector3()
  const cells = profileOf(source)?.cells
  let level = 0
  for (let start = 0; start < index.count; ) {
    const box = new T.Box3()
    const tier = cells?.[level]
    const end = tier?.end ?? Math.min(index.count, start + 384)
    for (let i = start; i < end; i++) box.expandByPoint(v.fromBufferAttribute(p, index.array[i]))
    tiles.push({ box, start, end, depth: tier?.depth })
    if (end === tier?.end) level++
    start = end
  }
  return { tiles, index }
}

export function visibleTiles(mesh: T.Mesh) {
  const source = mesh.geometry
  const profile = profileOf(source)
  const point = new T.Vector3()
  const { tiles, index } = mesh.name === 'campus-terrain' ? landscape(source) : strips(source)
  for (const { box } of tiles) box.applyMatrix4(mesh.matrixWorld).expandByScalar(0.015)
  // Keep the original run order, including coplanar trim. One coarse
  // rejection saves ten frustum and building tests along long facades.
  const stride = 10
  const bounds: T.Box3[] = []
  if (tiles.length >= 48) {
    for (let i = 0; i < tiles.length; i += stride) {
      const box = new T.Box3()
      for (let j = i; j < Math.min(tiles.length, i + stride); j++) box.union(tiles[j].box)
      bounds.push(box)
    }
  }
  const part = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(source.attributes)) part.setAttribute(name, attr)
  if (!source.boundingSphere) source.computeBoundingSphere()
  part.boundingSphere = source.boundingSphere
  part.setIndex(index)
  source.addEventListener('dispose', () => part.dispose())
  const material = mesh.material as T.Material
  const materials = [material]
  // WebGLRenderer retains the group references until the outer render
  // returns. Give the nested lake camera its own list and reuse the
  // already selected main ranges without a third visibility scan.
  const main: Range[] = [],
    lake: Range[] = []
  const pools: Range[][] = [[], []]
  function select(visible: (box: T.Box3) => boolean, reflected = false) {
    // Merge small gaps. A few extra triangles cost less than another draw.
    let last: Range | undefined
    const ranges = reflected ? lake : main
    const pool = pools[reflected ? 1 : 0]
    if (profile) point.set(profile.eye.x, profile.eye.y, profile.eye.z)
    ranges.length = 0
    let end = 0, group = 0
    for (let i = 0; i < tiles.length; i++) {
      if (bounds.length && i === end) {
        end += stride
        if (!visible(bounds[group++])) {
          i = end - 1
          continue
        }
      }
      const tile = tiles[i]
      if (profile && tile.depth !== Infinity) {
        if (tile.start >= source.drawRange.count) break
        if (tile.box.distanceToPoint(point) > tile.depth! * profile.eye.w + 0.01) continue
      }
      if (!visible(tile.box)) continue
      if (!last || tile.start - last.start - last.count > (profile ? 2200 : 3072)) {
        last = pool[ranges.length] ??= { start: 0, count: 0, materialIndex: 0 }
        last.start = tile.start
        ranges.push(last)
      }
      last.count = tile.end - last.start
    }
    part.groups = ranges
    mesh.visible = !!last
    mesh.geometry = part
    mesh.material = materials
  }
  function resume() {
    part.groups = main
    mesh.visible = main.length > 0
  }
  function restore() {
    mesh.geometry = source
    mesh.material = material
    mesh.visible = true
  }
  return { mesh, select, resume, restore }
}
