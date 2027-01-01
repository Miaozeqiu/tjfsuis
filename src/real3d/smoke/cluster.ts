// World-aligned volumes share a single march when they overlap. One
// channel per cloud keeps different expansion times and HE masks intact.
// Store a second set of up to four fields above the first when needed.
// A wide cluster uses 40 x 40 horizontal cells and the same 0.5 m spacing.
import * as T from 'three'
import { cells, plane, side, type Volume } from './volume'
import type { Disruption } from './events'

export type Plume = {
  id: number
  grid: Volume
  floor: number
  reach: number
  scale: number
  clock: number
  delay: number
  cuts?: Disruption
}

export type Batch = { fields: Plume[]; bounds: T.Box3 }

export function cluster(fields: ReadonlySet<Plume>): Batch[] {
  const groups: Batch[] = []
  const size = new T.Vector3(),
    span = new T.Box3()
  for (const p of fields) {
    const { min, max, origin } = p.grid
    const box = new T.Box3(new T.Vector3().copy(min), new T.Vector3().copy(max)).expandByScalar(0.5)
    let join: Batch | undefined
    for (const group of groups) {
      if (group.fields.length === 8 || !group.bounds.intersectsBox(box)) continue
      const first = group.fields[0]!
      if (Math.abs(first.grid.origin.y - origin.y) > 0.001 || Math.abs(first.floor - p.floor) > 0.001) continue
      span.copy(group.bounds).union(box).getSize(size)
      if (Math.max(size.x, size.z) > 20) continue
      join = group
      break
    }
    if (join) {
      join.bounds.union(box)
      join.fields.push(p)
    } else groups.push({ fields: [p], bounds: box })
  }
  return groups
}

export function gridWidth({ fields, bounds }: Batch) {
  if (fields.length === 1) return side
  return Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) > side / 2 ? 40 : side
}
export function atlas({ fields, bounds }: Batch, origin: T.Vector3, width: number) {
  const first = fields[0]!.grid
  origin.copy(first.origin)
  if (fields.length === 1) return first.arrival
  origin.x = bounds.min.x
  origin.z = bounds.min.z
  const floor = width * width
  const bytes = new Uint8Array((fields.length > 4 ? 8 : 4) * floor * side).fill(255)
  for (const [k, p] of fields.entries()) {
    const { arrival, origin: offset } = p.grid
    const dx = Math.round(2 * (offset.x - origin.x)),
      dz = Math.round(2 * (offset.z - origin.z))
    for (let i = 0; i < cells; i++) {
      if (arrival[i] === 255) continue
      const x = (i % side) + dx,
        z = (Math.floor(i / side) % side) + dz
      const j = (Math.floor(i / plane) + (k >= 4 ? side : 0)) * floor + z * width + x
      bytes[4 * j + (k & 3)] = arrival[i]!
    }
  }
  return bytes
}

// An axis-aligned box contains large empty corners around a spherical
// plume, especially when several grids share a draw. Project occupied
// cell centres onto eight more axes once. The unions stay conservative
// for asymmetric clouds that have spread around a wall.
function emptyHull() {
  const lo = () => new T.Vector4().setScalar(Infinity)
  const hi = () => new T.Vector4().setScalar(-Infinity)
  return { diagMin: lo(), diagMax: hi(), sidesMin: lo(), sidesMax: hi() }
}
type Hull = ReturnType<typeof emptyHull>
const hulls = new WeakMap<Volume, Hull>()

function occupiedHull(grid: Volume) {
  const existing = hulls.get(grid)
  if (existing) return existing
  const h = emptyHull()
  const { origin, arrival } = grid
  const v = new T.Vector4()
  for (let i = 0; i < cells; i++) {
    if (arrival[i] === 255) continue
    const x = origin.x + (i & 31) * 0.5 + 0.25
    const y = origin.y + (i >> 10) * 0.5 + 0.25
    const z = origin.z + ((i >> 5) & 31) * 0.5 + 0.25
    v.set(x + y + z, x + y - z, x - y + z, -x + y + z)
    h.diagMin.min(v)
    h.diagMax.max(v)
    v.set(x + z, x - z, y + x, y - x)
    h.sidesMin.min(v)
    h.sidesMax.max(v)
  }
  hulls.set(grid, h)
  return h
}

export function clusterHull(fields: readonly Plume[]) {
  if (fields.length === 1) return occupiedHull(fields[0]!.grid)
  const hull = emptyHull()
  // The precompile meshes never render. Still use finite uniforms there.
  if (!fields.length) {
    for (const vector of Object.values(hull)) vector.setScalar(0)
    return hull
  }
  for (const { grid } of fields) {
    const h = occupiedHull(grid)
    hull.diagMin.min(h.diagMin)
    hull.diagMax.max(h.diagMax)
    hull.sidesMin.min(h.sidesMin)
    hull.sidesMax.max(h.sidesMax)
  }
  return hull
}
