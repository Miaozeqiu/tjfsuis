import { unrotate } from './footprint'
import type { XZ, Footprint } from './model'
import type { Paths } from './routes'
import { island, lakeApproach } from '../campus/binhaiPlan'
import { stepHeight } from './lakeside'

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
const approach = (from: number, to: number, step: number) => from + clamp(to - from, -step, step)
export const shortest = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export type Input = { gas: number; turn: number; brake: boolean; boost: boolean }
export const plaza: XZ = [-27, 74]

// Keep the pedestrian pathfinder independent: the cart needs room for its
// wheelbase, cannot climb staircases, and has a wider turning circle.
function byPier(x: number, z: number) {
  return x >= -167 && x <= -115 && z >= -152 && z <= -87
}
export type DrivingArea = { origin: XZ; lanes?: XZ[][]; allows: (x: number, z: number) => boolean }
// Include street trees and the buildings across the road. Allow for
// projecting cornices without taking the pavement away from the car.
export function streetCameraBlocks(obstacles: Footprint[]) {
  return obstacles.filter(o => o.h >= 2.5).map(o => {
    const overhang = o.w > 2 && o.d > 2 ? 1 : 0.26
    return { ...o, w: o.w + 2 * overhang, d: o.d + 2 * overhang }
  })
}
export class Driving {
  private area?: DrivingArea
  private real: boolean
  pos: XZ = [...plaza]
  heading = 0.47
  speed = 0
  steer = 0
  roll = 0
  pitch = 0
  spin = 0
  bump = 0
  braking = false
  private travel = 0
  private islandPath = new Path2D(island)
  private coast = document.createElement('canvas').getContext('2d')!
  private free: (x: number, z: number) => boolean
  private blocks: Footprint[]
  private checkpoint: XZ = [...plaza]
  private resetAngle = this.heading
  constructor(paths: Pick<Paths, 'free'>, blocks: Footprint[], area?: DrivingArea, real = false) {
    this.real = real
    this.area = area
    this.free = (x, z) => paths.free(x, z)
    this.blocks = blocks
  }

  fits(x: number, z: number, yaw: number) {
    if (!this.area && byPier(x, z)) return false
    // Both bridges are stepped footpaths. Keep cars off the pedestrian island.
    if (
      !this.area &&
      x < -135 &&
      x > -190 &&
      z < 0 &&
      z > -62 &&
      this.coast.isPointInPath(this.islandPath, x, z)
    )
      return false
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (let i = -2; i <= 2; i++) {
      const a = x + i * 0.79 * s,
        b = z - i * 0.79 * c
      for (let j = -1; j <= 1; j++) {
        const u = a + j * 0.91 * c,
          v = b + j * 0.91 * s
        if (!this.free(u, v) || (this.area ? !this.area.allows(u, v) : stepHeight(u, v, this.real) > 0.065))
          return false
      }
    }
    return true
  }
  place([x, z]: XZ, angle: number) {
    // Passengers leave the pedestrian canopy at the inbound lane.
    if (!this.area && Math.abs(x) <= 10.5 && z >= 181 && z < 200) {
      x = 2.78
      z = 196
      angle = 0
    }
    // A Euclidean search from the end of the pier can land the cart
    // across the water. Pick it up where the path meets the court road.
    if (!this.area && byPier(x, z)) {
      ;[x, z] = lakeApproach[0]
      angle = 0
    }
    // A walking stop can be inside a pedestrian arcade or on the island.
    // Find a nearby level, clear spot instead of teleporting into scenery.
    for (let radius = 0; radius <= 54; radius++) {
      const n = Math.max(1, radius * 8)
      for (let i = 0; i < n; i++) {
        const a = angle + (2 * Math.PI * i) / n
        const u = x - Math.sin(a) * radius,
          v = z + Math.cos(a) * radius
        if (!this.fits(u, v, angle) || !this.fits(u + Math.sin(angle) * 2, v - Math.cos(angle) * 2, angle))
          continue
        this.checkpoint = [u, v]
        this.resetAngle = angle
        if (this.area?.lanes && !this.real) this.clearStart(this.area.lanes, radius)
        this.reset()
        return
      }
    }
    this.checkpoint = [...(this.area?.origin ?? plaza)]
    this.resetAngle = this.area ? 0 : 0.47
    this.reset()
  }
  // A pedestrian arrival can face a doorway across the street. Keep the
  // car on the same approach if it has a clear lane and room for the camera.
  private clearStart(lanes: XZ[][], setback: number) {
    const origin = this.checkpoint
    const heading = this.resetAngle
    const clear = (p: XZ, s: number, c: number, angle: number) => {
      for (let d = 0; d <= 7.5; d += 1.25)
        if (!this.fits(p[0] + d * s, p[1] - d * c, angle)) return false
      return this.cameraSpace(-13 * s, 6.9, 13 * c, p) >= 0.73
    }
    // A long search from a pedestrian court often first touches the kerb.
    const forward = Math.sin(heading), north = Math.cos(heading)
    const aligned = clear(origin, forward, north, heading)

    // Follow the same street segments as the paving, on the right side
    // of the centre line. Never move a vehicle that's already in motion.
    let best = aligned ? (setback < 4 ? 7 : 5) : 18
    let choice: { point: XZ; heading: number } | undefined
    for (const points of lanes) {
      for (let i = 1; i < points.length; i++) {
        const [x, z] = points[i - 1], [u, v] = points[i]
        const length = Math.hypot(u - x, v - z)
        if (length < 1) continue
        const dx = (u - x) / length, dz = (v - z) / length
        const t = clamp((origin[0] - x) * dx + (origin[1] - z) * dz, 0, length)
        if (aligned && setback < 4) {
          const parallel = Math.abs(forward * dx - north * dz)
          if (parallel > 0.72) {
            // This includes junctions where another lane crosses the one we already occupy.
            if (Math.hypot(origin[0] - x - t * dx, origin[1] - z - t * dz) < 3.3) return
            continue
          }
        }
        for (const side of [-1, 1]) {
          const s = side * dx, c = -side * dz
          const angle = Math.atan2(s, c)
          for (const shift of [0, 3, -3]) {
            const at = t + shift
            if (at < 0 || at > length) continue
            const p: XZ = [x + at * dx + 1.38 * c, z + at * dz + 1.38 * s]
            const distance = Math.hypot(p[0] - origin[0], p[1] - origin[1])
            const cost = distance + 0.75 * (1 - Math.cos(angle - heading))
            if (cost >= best || !clear(p, s, c, angle)) continue
            best = cost
            choice = { point: p, heading: angle }
          }
        }
      }
    }
    if (choice) {
      this.checkpoint = choice.point
      this.resetAngle = choice.heading
    }
  }
  stop() {
    this.roll = this.pitch = this.bump = this.steer = this.speed = 0
    this.braking = false
  }
  reset() {
    this.pos = [...this.checkpoint]
    this.heading = this.resetAngle
    this.travel = 0
    this.stop()
  }

  update(dt: number, input: Input) {
    const n = Math.max(1, Math.ceil(dt * 100))
    for (let i = 0; i < n; i++) this.step(dt / n, input)
  }
  private step(h: number, { gas, turn, brake, boost }: Input) {
    const old = this.speed
    this.steer = approach(this.steer, clamp(turn, -1, 1), h * (turn ? 5.9 : 8.5))
    this.braking = brake || gas * old < -0.05
    const limit = gas >= 0 ? (boost ? 17 : 10.8) : 5.8
    const acceleration = brake ? 22 : this.braking ? 16 : gas ? (boost ? 10 : 7.8) : 4.65
    this.speed = approach(old, brake ? 0 : limit * clamp(gas, -1, 1), acceleration * h)
    const delta = h * this.speed
    const steerAngle = this.steer * (0.61 / (1 + Math.abs(this.speed) * 0.068))
    const yaw = this.heading + (delta * Math.tan(steerAngle)) / 2.28
    const [x, z] = this.pos
    const dx = Math.sin(yaw) * delta,
      dz = -Math.cos(yaw) * delta
    this.bump *= Math.exp(-10 * h)
    if (delta !== 0) {
      if (this.fits(x + dx, z + dz, yaw)) {
        this.pos[0] += dx
        this.pos[1] += dz
        this.heading = yaw
      } else if (this.fits(x + dx, z + dz, this.heading)) {
        this.pos[0] += dx
        this.pos[1] += dz
      } else {
        // Remove the velocity component that points into the wall. A
        // head-on collision gives a small recoil rather than skipping a kerb.
        const slipX = Math.abs(dx) > Math.abs(delta) * 0.62 && this.fits(x + dx, z, yaw)
        const slipZ = Math.abs(dz) > Math.abs(delta) * 0.62 && this.fits(x, z + dz, yaw)
        if (slipX || slipZ) {
          if (slipX) this.pos[0] += dx
          else this.pos[1] += dz
          this.heading = yaw
          this.speed *= Math.exp(-h * 3)
        } else {
          if (Math.abs(old) > 1) this.bump = Math.min(0.19, Math.abs(old) * 0.019)
          this.speed = Math.abs(old) > 0.95 ? -old * 0.13 : 0
        }
      }
      const distance = Math.hypot(x - this.pos[0], z - this.pos[1])
      this.spin += (Math.sign(delta) * distance) / 0.424
      this.travel += distance
      if (
        this.travel > 22 &&
        this.fits(this.pos[0] + Math.sin(yaw) * 4, this.pos[1] - Math.cos(yaw) * 4, yaw)
      ) {
        this.travel = 0
        this.checkpoint = [...this.pos]
        this.resetAngle = yaw
      }
    }
    const lean = clamp(this.speed * this.speed * Math.tan(steerAngle) * 0.0027, -0.154, 0.154)
    this.roll += (lean - this.roll) * (1 - Math.exp(-h * 7))
    this.pitch +=
      (clamp(((this.speed - old) / Math.max(h, 0.001)) * 0.005, -0.096, 0.056) - this.pitch) *
      (1 - Math.exp(-h * 9))
  }
  // Shorten the chase arm before a wall can hide the car. Slab intersections
  // use the same building bounds that are used for the map and collisions.
  cameraSpace(dx: number, dy: number, dz: number, origin: XZ = this.pos) {
    let t = 1
    for (const o of this.blocks) {
      let x = o.x - origin[0],
        z = o.z - origin[1],
        u = dx,
        v = dz
      if (o.yaw) {
        ;[x, z] = unrotate(x, z, o.yaw)
        ;[u, v] = unrotate(dx, dz, o.yaw)
      }
      if (Math.abs(x) > Math.abs(u) + o.w / 2 + 0.3 || Math.abs(z) > Math.abs(v) + o.d / 2 + 0.3) continue
      const lo = (x - o.w / 2 - 0.24) / (u || 1e-8),
        hi = (x + o.w / 2 + 0.24) / (u || 1e-8)
      const near = (z - o.d / 2 - 0.24) / (v || 1e-8),
        far = (z + o.d / 2 + 0.24) / (v || 1e-8)
      const entry = Math.max(Math.min(lo, hi), Math.min(near, far), 0)
      if (entry <= Math.min(Math.max(lo, hi), Math.max(near, far), t) && 1 + dy * entry < o.h + 0.9) t = entry
    }
    return t
  }
}
