import type { Vector3 } from 'three'
import type { Footprint } from './model'
import type { RagBody } from './ragdoll'

const { abs, cos, sin, max, min, hypot, floor, sign } = Math
const tile = (x: number, z: number) => floor(x / 8) + 256 * floor(z / 8)

// The route grid rounds to whole metres. Use the actual, possibly rotated,
// wall for the last metre, including the part of the muzzle ahead of the feet.
export function wallContact(obstacles: Footprint[]) {
  const tiles = new Map<number, Footprint[]>()
  for (const wall of obstacles) {
    if (wall.h < .48) continue
    const c = abs(cos(wall.yaw ?? 0)), s = abs(sin(wall.yaw ?? 0))
    const dx = .5 * (c * wall.w + s * wall.d) + 2
    const dz = .5 * (c * wall.d + s * wall.w) + 2
    for (let i = floor((wall.x - dx) / 8); i <= floor((wall.x + dx) / 8); ++i) {
      for (let j = floor((wall.z - dz) / 8); j <= floor((wall.z + dz) / 8); ++j) {
        const key = i + 256 * j
        let bucket = tiles.get(key)
        if (!bucket) tiles.set(key, bucket = [])
        bucket.push(wall)
      }
    }
  }
  let nx = 0, nz = 0
  function distance(w: Footprint, x: number, z: number) {
    const c = cos(w.yaw ?? 0), s = sin(w.yaw ?? 0)
    const u = c * (x - w.x) - s * (z - w.z), v = s * (x - w.x) + c * (z - w.z)
    const dx = abs(u) - w.w / 2, dz = abs(v) - w.d / 2
    const corner = dx > 0 && dz > 0
    const d = corner ? hypot(dx, dz) : max(dx, dz)
    const a = sign(u) * (corner ? dx / d : dx >= dz ? 1 : 0)
    const b = sign(v) * (corner ? dz / d : dz > dx ? 1 : 0)
    nx = c * a + s * b
    nz = c * b - s * a
    return d
  }

  const empty: Footprint[] = []
  function fits(from: Vector3, x: number, z: number, radius: number) {
    for (const wall of tiles.get(tile(x, z)) ?? empty) {
      const d = distance(wall, x, z)
      // A spawn or a route can end closer to a wall. Allow a step out.
      if (d < (wall.h < .9 ? min(radius, .52) : radius) && d < distance(wall, from.x, from.z) - 1e-8) return false
    }
    return true
  }
  function prepare(body: RagBody, x: number, z: number, facing: number, scale: number) {
    const c = cos(facing), s = sin(facing)
    let count = 0
    for (const wall of tiles.get(tile(x, z)) ?? empty) {
      const gap = distance(wall, x, z) / scale
      if (gap > 1.65 || gap < .5) continue
      const plane = body.walls[count] ??= { x: 0, z: 0, gap: 0, top: 0 }
      plane.x = c * nx - s * nz
      plane.z = s * nx + c * nz
      plane.gap = gap
      plane.top = wall.h / scale
      ++count
    }
    body.walls.length = count
  }
  // Only slender upright supports (for example the trellis posts)
  // fit inside a paw. A wall or a low kerb never becomes a handhold.
  function postGap(x: number, y: number, z: number) {
    let gap = Infinity
    for (const w of tiles.get(tile(x, z)) ?? empty) {
      if (w.h >= max(1.35, y) && max(w.w, w.d) <= .65 && min(w.w, w.d) >= .12) {
        gap = min(gap, distance(w, x, z))
      }
    }
    return gap
  }
  return { fits, prepare, postGap }
}
