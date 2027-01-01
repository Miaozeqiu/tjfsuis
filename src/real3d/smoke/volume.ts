// Volume mode port of SLVoxel.cpp and SLSmoke.cpp, GTL-Render-VolumetricSmoke.
// Copyright (c) 2026 RudAns (MIT). See LICENSE.txt.
import type { Footprint } from '../../binhai3d/model'

export type Point = { x: number; y: number; z: number }
export type Volume = {
  origin: Point
  min: Point
  max: Point
  arrival: Uint8Array
  maxCost: number
}
export const side = 32,
  plane = side * side,
  cells = plane * side
const seed = 4 * plane + 16 * side + 16

export function volume(origin: Point, arrival: Uint8Array, maxCost: number): Volume {
  let x0 = 16,
    x1 = 16,
    z0 = 16,
    z1 = 16,
    y0 = 4,
    y1 = 4
  for (let i = 0; i < cells; i++) {
    if (arrival[i] === 255) continue
    const x = i & 31,
      z = (i >> 5) & 31,
      y = i >> 10
    x0 = Math.min(x, x0)
    x1 = Math.max(x, x1)
    y0 = Math.min(y, y0)
    y1 = Math.max(y, y1)
    z0 = Math.min(z, z0)
    z1 = Math.max(z, z1)
  }
  return {
    origin,
    arrival,
    maxCost,
    min: { x: origin.x + x0 / 2, y: origin.y + y0 / 2, z: origin.z + z0 / 2 },
    max: { x: origin.x + (x1 + 1) / 2, y: origin.y + (y1 + 1) / 2, z: origin.z + (z1 + 1) / 2 },
  }
}
export function radius(grid: Volume, age: number) {
  const t = 1 - Math.min(1, Math.max(0, age / 1.6))
  return (grid.maxCost * 0.1 + 1.5) * (1 - t * t * t) * (0.35 + 0.65 * fade(age))
}
export function fade(age: number) {
  return Math.min(1, Math.max(0, (18 - age) / 2.5))
}
// Round a point on a shared voxel face into the higher cell. The server
// may fuse the ray multiply-add. Match smoke_grid.go within half a nanometre.
export function density(v: Volume, x: number, y: number, z: number, r: number, scale: number) {
  const i = Math.floor(2 * (x - v.origin.x) + 1e-9),
    j = Math.floor(2 * (z - v.origin.z) + 1e-9),
    k = Math.floor(2 * (y - v.origin.y) + 1e-9)
  if (i < 0 || j < 0 || k < 0 || i >= 32 || j >= 32 || k >= 32) return 0
  const a = v.arrival[i + j * side + k * plane]!
  return a === 255 ? 0 : Math.min(1, Math.max(0, (r - a * 0.125) / 1.5)) * scale
}

// Only the offline simulation needs the fill queue. Room clients receive
// exactly the bytes used by the server for bot and flash visibility.
function workspace() {
  let budget = 0
  for (let y = 0; y <= 6; y++)
    for (let z = -7; z <= 7; z++)
      for (let x = -7; x <= 7; x++) {
        if ((x * x + z * z) / 7.5 ** 2 + (y - 2) ** 2 / 4.5 ** 2 <= 1) budget++
      }
  const steps = []
  for (let dy = -1; dy <= 1; dy++)
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy && !dz) continue
        steps.push({ dx, dz, dy, cost: Math.round(10 * Math.sqrt(dx * dx + dz * dz + (dy * dy * 25) / 9)) })
      }
  return {
    budget,
    steps,
    solid: new Float64Array(plane),
    costs: new Uint16Array(cells),
    buckets: [] as number[][],
  }
}
let buffers: ReturnType<typeof workspace> | undefined

export function fillVolume(at: Point, floor: (x: number, z: number) => number, walls: readonly Footprint[]) {
  const { budget, steps, solid, costs, buckets } = (buffers ??= workspace())
  const nearby = []
  const half = 0.21
  for (const w of walls) {
    const reach = 10 + (w.w + w.d) * 0.5
    if (Math.abs(w.x - at.x) > reach || Math.abs(w.z - at.z) > reach) continue
    const c = Math.cos(w.yaw ?? 0),
      s = Math.sin(w.yaw ?? 0)
    const a = Math.abs(c),
      b = Math.abs(s),
      ext = half * (a + b)
    nearby.push({
      w,
      c,
      s,
      rx: w.w / 2 + ext,
      rz: w.d / 2 + ext,
      sx: (w.w * a + w.d * b) / 2 + half,
      sz: (w.w * b + w.d * a) / 2 + half,
    })
  }
  // One SAT test per column. At most 1024 columns per throw.
  const obstructions = nearby
  function top(x: number, z: number) {
    let h = floor(x, z)
    for (const { w, c, s, rx, rz, sx, sz } of obstructions) {
      if (w.h <= h) continue
      const dx = x - w.x,
        dz = z - w.z
      if (
        Math.abs(dx) <= sx &&
        Math.abs(dz) <= sz &&
        Math.abs(dx * c - dz * s) <= rx &&
        Math.abs(dx * s + dz * c) <= rz
      )
        h = w.h
    }
    return h
  }
  let center = {
    x: Math.floor(at.x * 2) * 0.5 + 0.25,
    y: floor(at.x, at.z) + 0.25,
    z: Math.floor(at.z * 2) * 0.5 + 0.25,
  }
  if (top(center.x, center.z) >= center.y - half) {
    let closest = 13,
      free: Point | undefined
    for (let y = -2; y <= 2; y++)
      for (let z = -2; z <= 2; z++)
        for (let x = -2; x <= 2; x++) {
          const d = x * x + z * z + y * y
          if (d >= closest) continue
          const p = { x: center.x + x * 0.5, y: center.y + y * 0.5, z: center.z + z * 0.5 }
          if (top(p.x, p.z) < p.y - half) {
            closest = d
            free = p
          }
        }
    if (!free) return
    center = free
  }
  const origin = { x: center.x - 8.25, y: center.y - 2.25, z: center.z - 8.25 }
  for (let i = 0; i < plane; i++) {
    solid[i] = top(origin.x + (i & 31) * 0.5 + 0.25, origin.z + (i >> 5) * 0.5 + 0.25)
  }
  for (let y = 0; y < side; y++) {
    const base = origin.y + y * 0.5 + 0.04
    for (let i = 0; i < plane; i++) costs[y * plane + i] = solid[i]! >= base ? 0 : 65535
  }

  const arrival = new Uint8Array(cells).fill(255)
  // Integer chamfer distances. A diagonal may only cross free axial
  // neighbours. Preserve neighbour and FIFO order for equal cost paths.
  for (const b of buckets) if (b) b.length = 0
  ;(buckets[0] ??= []).push(seed)
  costs[seed] = 0
  let maxCost = 0,
    remaining = budget
  for (let cost = 0; cost < buckets.length && remaining; cost++) {
    const bucket = buckets[cost]
    if (!bucket) continue
    for (const i of bucket) {
      if (costs[i] !== cost) continue
      costs[i] = 0
      maxCost = cost
      arrival[i] = Math.min(254, Math.floor((cost * 8 + 5) / 10))
      if (!--remaining) break
      const x = i & 31,
        z = (i >> 5) & 31,
        y = i >> 10
      const base = origin.y + y * 0.5 + 0.04
      for (const e of steps) {
        const nx = x + e.dx,
          nz = z + e.dz,
          ny = y + e.dy
        if (nx < 0 || ny < 0 || nz < 0 || nx >= 32 || ny >= 32 || nz >= 32) continue
        const j = ny * plane + nz * side + nx,
          nc = cost + e.cost
        if (nc >= costs[j]! || nc >= 2048) continue
        if (
          (e.dx && solid[z * side + nx]! >= base) ||
          (e.dz && solid[nz * side + x]! >= base) ||
          (e.dy && solid[z * side + x]! >= base + e.dy * 0.5)
        )
          continue
        costs[j] = nc
        ;(buckets[nc] ??= []).push(j)
      }
    }
  }
  return volume(origin, arrival, maxCost)
}
