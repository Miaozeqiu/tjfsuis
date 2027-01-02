import { contains } from '../binhai3d/footprint'
import type { Footprint, XZ } from '../binhai3d/model'
import type { Projectile } from '../online/protocol'
import type { FirstPerson } from './firstPerson'
import { fillVolume } from './smoke/volume'
import { obscures } from './smoke/events'
import { practiceEvents } from './smoke/practice'
import { utility } from './arsenal'

export const he = utility.id,
  flash = he + 1,
  smoke = he + 2,
  molotov = he + 3,
  incendiary = he + 4,
  decoy = he + 5
export const burning = (id: number) => id === molotov || id === incendiary
export const smokeLife = 18
const extinguishRadius = 144 * 0.0254
export type Ground = (x: number, z: number) => number
type Pos = { x: number; y: number; z: number }
type Local = Projectile & { vx: number; vy: number; vz: number }
export function obscured(items: readonly Projectile[] | undefined, a: Pos, b: Pos) {
  return !!items?.length && obscures(items, a, b)
}

// Only single-player uses this fixed-step integrator. In a room the client
// renders server positions and fuses, including for the local thrower.
export function practice(floor: Ground, obstacles: Footprint[]) {
  const objects: Local[] = []
  const events = practiceEvents(objects, obstacles)
  const dt = 1 / 64
  let id = 0,
    clock = 0,
    carry = 0
  function throughFire(p: Pos) {
    return objects.some(
      f =>
        f.active &&
        f.remaining > 0 &&
        burning(f.weapon) &&
        Math.abs(f.y - p.y) < 1.6 &&
        (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < (f.weapon === incendiary ? 3.1 : 3.6) ** 2,
    )
  }
  function wall(x: number, y: number, z: number) {
    for (const b of obstacles) {
      if (b.h < y || Math.abs(x - b.x) > (b.d + b.w) / 2 || Math.abs(z - b.z) > (b.d + b.w) / 2) continue
      if (contains(b, x, z)) return true
    }
    return false
  }
  function simulate(p: Local) {
    p.age += dt
    p.remaining -= dt
    if (p.active) {
      if (
        burning(p.weapon) &&
        objects.some(
          s =>
            s.active &&
            s.remaining > 0 &&
            s.weapon === smoke &&
            Math.abs(s.y - p.y) < 1.6 &&
            (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < extinguishRadius ** 2,
        )
      )
        p.remaining = 0
      return
    }
    p.vy -= 13.5 * dt
    const x = p.x + p.vx * dt,
      y = p.y + p.vy * dt,
      z = p.z + p.vz * dt
    if (wall(x, y, z)) {
      if (wall(x, p.y, p.z)) p.vx *= -0.47
      else p.vz *= -0.47
      p.vy *= 0.8
    } else {
      p.x = x
      p.y = y
      p.z = z
    }
    const bottom = floor(p.x, p.z) + 0.084
    const landed = p.y <= bottom
    if (landed) {
      p.y = bottom
      p.vx *= 0.67
      p.vz *= 0.67
      p.vy = Math.abs(p.vy) * 0.39
      if (p.vy < 0.54) p.vy = 0
    }
    if (p.weapon === smoke) {
      // Wait out a high lob or a bounce. Do not leave a projectile stuck
      // against invalid collision geometry in the simulation indefinitely.
      if (p.age >= 8) {
        p.remaining = 0
        return
      }
      if (landed && throughFire(p)) p.remaining = 0
      else if (p.remaining <= 0 && (!landed || p.vy || p.vx ** 2 + p.vz ** 2 > 0.85 ** 2)) p.remaining = dt
    }
    if (p.remaining <= 0 || (landed && burning(p.weapon))) {
      if (burning(p.weapon) && !landed) return
      if (p.weapon === smoke) {
        p.volume = fillVolume(p, floor, obstacles)
        if (!p.volume) return
        p.cuts = events.cuts
      }
      p.active = true
      p.age = 0
      p.remaining = [0.375, 0.375, smokeLife, 6, 5, 9][p.weapon - he]!
    }
  }
  return {
    has(weapon: number) {
      return objects.some(p => p.weapon === weapon)
    },
    pierce: events.pierce,
    launch(
      walker: { motion: FirstPerson['motion']; match: { weaponId: number; low: boolean; shot?: { alternate?: boolean } } },
      [x, z]: XZ,
      yaw: number,
      pitch: number,
    ) {
      const { motion, match } = walker
      const weapon = match.weaponId
      const low = !!match.shot?.alternate,
        power = low ? 8 : 18
      const y = floor(x, z) + motion.lift + 1.49 - (match.low ? 0.5 : 0) - (low ? 0.23 : 0)
      const h = Math.cos(pitch - 0.16) * power
      objects.push({
        id: ++id,
        owner: 0,
        weapon,
        active: false,
        age: 0,
        x,
        y,
        z,
        remaining: burning(weapon) ? 3 : weapon === decoy ? 2 : 1.5,
        vx: Math.sin(yaw) * h + motion.velocity.x,
        vy: -Math.sin(pitch - 0.16) * power + motion.verticalSpeed,
        vz: -Math.cos(yaw) * h + motion.velocity.z,
      })
    },
    blind(p: Projectile, eye: Pos, yaw: number) {
      const dx = p.x - eye.x,
        dy = p.y - eye.y,
        dz = p.z - eye.z
      const d = Math.hypot(dx, dy, dz)
      if (d >= 22) return 0
      const count = Math.ceil(d * 3)
      for (let i = 1; i < count; i++) {
        const t = i / count
        if (wall(eye.x + dx * t, eye.y + dy * t, eye.z + dz * t)) return 0
      }
      const facing = (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / Math.max(0.01, d)
      return (1 - d / 22) * (0.18 + 0.82 * Math.max(0, facing)) * (obscured(objects, p, eye) ? 0.16 : 1) * 3
    },
    advance(seconds: number) {
      if (!objects.length) return objects
      carry += seconds
      while (carry >= dt) {
        carry -= dt
        clock = (clock + dt) % 100
        events.advance(dt)
        for (let i = objects.length - 1; i >= 0; i--) {
          const p = objects[i]!
          simulate(p)
          if (p.volume) p.fieldClock = clock
          if (p.remaining <= 0) objects.splice(i, 1)
        }
        for (const p of objects) if (p.weapon === he && p.active && !p.age) events.blast(p)
        if (!objects.length) events.clear()
      }
      return objects
    },
    clear() {
      events.clear()
      objects.length = 0
      carry = 0
    },
  }
}
