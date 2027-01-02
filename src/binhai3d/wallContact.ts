import type { Vector3 } from 'three'
import type { Footprint, Model, XZ } from './model'
import type { RagBody } from './ragdoll'
import { surfaceHeight } from './lakeside'
import { roadMargin } from './roads'

const { abs, cos, sin, max, min, hypot, floor, sign } = Math
export const companionRadius = .83
// The route is shared, even after switching to the largest (1.11×) classmate.
export const routeRadius = Math.ceil(companionRadius * 1.11 * 100) / 100
const tile = (x: number, z: number) => floor(x / 8) + 256 * floor(z / 8)
type Wall = Footprint & { c: number; s: number }
const clearance = (wall: Footprint, radius: number) => wall.h < .9 ? min(radius, .64) : radius

// The route grid rounds to whole metres. Use the actual, possibly rotated,
// wall for the last metre, including the part of the muzzle ahead of the feet.
function index(obstacles: Footprint[]) {
  const tiles = new Map<number, Wall[]>()
  for (const box of obstacles) {
    const wall = { ...box, c: cos(box.yaw ?? 0), s: sin(box.yaw ?? 0) }
    const c = abs(wall.c), s = abs(wall.s)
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
  return tiles
}

export function wallContact(obstacles: Footprint[], kerbs: Footprint[] = []) {
  const tiles = index(obstacles)
  const steps = index(kerbs)
  let nx = 0, nz = 0
  function distance(w: Wall, x: number, z: number) {
    const { c, s } = w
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

  const empty: Wall[] = []
  // Round off the step over the depth of a paw. A foot planted on the
  // asphalt can still be lower than the opposite one on top of the stone.
  function support(x: number, z: number, scale = 1, radius = .085) {
    const ground = surfaceHeight(x, z)
    if (!steps.size || ground >= .14) return ground
    const stones = steps.get(tile(x, z))
    let y = ground
    const rise = (gap: number, top: number) => {
      const t = min(1, max(0, 1 - (gap / scale - radius) / .45))
      // Exact equality at full support keeps the contact plane active.
      y = max(y, t === 1 ? top : ground + (top - ground) * t * t * (3 - 2 * t))
    }
    if (stones) for (const stone of stones) rise(distance(stone, x, z), stone.h)
    // The curved returns have a raised pavement but no separate stones.
    if (ground < .066) {
      const margin = roadMargin(x, z)
      if (margin < .08 && margin > -1) rise(.045 - margin, .094)
    }
    return y
  }
  function clear(x: number, z: number, radius: number) {
    for (const wall of tiles.get(tile(x, z)) ?? empty)
      if (distance(wall, x, z) < clearance(wall, radius) - 1e-7) return false
    return true
  }

  // Sweep a disc against oriented footprints. Each supporting plane gives
  // a safe lower bound on first contact. Flat faces need just one step,
  // rounded corners refine the normal as the centre approaches the wall.
  let hitX = 0, hitZ = 0
  function sweep(x: number, z: number, dx: number, dz: number, radius: number): number {
    // The midpoint bucket has a two-metre apron. Subdivide a long move
    // so that both ends, including the actor's radius, fit in that apron.
    if (max(abs(dx), abs(dz)) > 2) {
      const a = sweep(x, z, dx / 2, dz / 2, radius)
      if (a < 1) return a / 2
      return .5 + .5 * sweep(x + dx / 2, z + dz / 2, dx / 2, dz / 2, radius)
    }
    let first = 1
    const cells = tiles.get(tile(x + dx / 2, z + dz / 2)) ?? empty
    for (const wall of cells) {
      const r = clearance(wall, radius)
      let t = 0
      for (let i = 0; i < 12; ++i) {
        const gap = distance(wall, x + t * dx, z + t * dz) - r
        const toward = -dx * nx - dz * nz
        if (toward <= 1e-10 || gap >= toward * (first - t)) break
        if (gap <= 1e-7 || i === 11) {
          if (t < first) {
            first = t
            hitX = nx
            hitZ = nz
          }
          break
        }
        t += gap / toward
      }
    }
    return first
  }

  // The stride clock limits each move to a few centimetres. Project the
  // remainder along the true wall tangent, then test the next wall too.
  function slide(pos: XZ, step: XZ, radius: number) {
    let x = 0, z = 0
    let [dx, dz] = step
    for (let pass = 0; pass < 3; ++pass) {
      const t = sweep(pos[0] + x, pos[1] + z, dx, dz, radius)
      if (t === 1 && !pass) return
      x += dx * t
      z += dz * t
      if (t === 1) break
      const dot = dx * hitX + dz * hitZ
      dx = (dx - dot * hitX) * (1 - t)
      dz = (dz - dot * hitZ) * (1 - t)
    }
    step[0] = x
    step[1] = z
  }

  function fits(from: Vector3, x: number, z: number, radius: number) {
    for (const wall of tiles.get(tile(x, z)) ?? empty) {
      const d = distance(wall, x, z)
      // A spawn or a route can end closer to a wall. Allow a step out.
      if (d < clearance(wall, radius) && d < distance(wall, from.x, from.z) - 1e-8) return false
    }
    return true
  }
  function prepare(body: RagBody, x: number, z: number, facing: number, scale: number, ground: number) {
    const c = cos(facing), s = sin(facing)
    let count = 0
    for (const wall of tiles.get(tile(x, z)) ?? empty) {
      const gap = distance(wall, x, z) / scale
      if (gap > 1.65 || gap < 0) continue
      const plane = body.walls[count] ??= { x: 0, z: 0, gap: 0, top: 0 }
      plane.x = c * nx - s * nz
      plane.z = s * nx + c * nz
      plane.gap = gap
      plane.top = wall.h / scale
      ++count
    }
    body.walls.length = count
    count = 0
    for (const stone of steps.get(tile(x, z)) ?? empty) {
      const top = (stone.h - ground) / scale
      if (top < 0) continue
      const gap = distance(stone, x, z) / scale
      if (gap > 1.45) continue
      const plane = body.steps[count] ??= { x: 0, z: 0, gap: 0, top: 0 }
      plane.x = c * nx - s * nz
      plane.z = s * nx + c * nz
      plane.gap = gap
      plane.top = top
      ++count
    }
    body.steps.length = count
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
  return { clear, sweep, slide, fits, prepare, postGap, support }
}

// The map has coarse building outlines. Include projecting bases, pillars
// and wall trim at walking height, without closing the space under arches.
export function companionWalls(m: Model) {
  const obstacles = m.obstacles.slice()
  for (const [key, batch] of m.geometries) {
    const post = key.startsWith('post:')
    if (!post && !key.startsWith('box:') && !key.startsWith('mould:')) continue
    for (const { elements: e } of batch.transforms) {
      const h = e[5], bottom = e[13] - h / 2, top = bottom + h
      if (h < .45 || bottom > 2.1 || top < .52 || abs(e[1]) + abs(e[9]) > 1e-5) continue
      const x = e[12], z = e[14], y = surfaceHeight(x, z)
      if (bottom > y + .86 || top < y + .63) continue
      const w = hypot(e[0], e[2]) * (post ? 2 : 1)
      const d = hypot(e[8], e[10]) * (post ? 2 : 1)
      if (min(w, d) < .028 || (post && w > 1.5)) continue
      obstacles.push({ x, z, w, d, h: top - y, yaw: Math.atan2(e[8], e[10]) })
    }
  }
  return wallContact(obstacles, m.kerbs)
}
