import { flags, type Pose, type Snapshot } from './protocol'
import { utility } from '../real3d/arsenal'

// Wire v1 uses the original three one-based IDs and a second encoding for
// the expanded arsenal. The same byte carries flash intensity while alive.
export function fatalHit(fatal: number) {
  const extended = !!(fatal & 128)
  const weapon = extended ? fatal & 63 : (fatal & 3) - 1
  const headshot = extended ? !!(fatal & 64) : (weapon === 0 || weapon === 1) && !!(fatal & 4)
  return { weapon, headshot }
}

export type Defeat = ReturnType<typeof captureDefeat>
export function captureDefeat(p: Pose, time: number, frame?: Snapshot, before?: Snapshot) {
  const prev = before?.players.get(p.id)
  const witnessed = !!(frame && before && frame.round === before.round && frame.phase === 1 &&
    prev?.hp && prev.life === p.life && prev.deaths + 1 === p.deaths &&
    !((prev.flags ^ p.flags) & flags.bot))
  const killer = frame?.players.get(p.by) ?? before?.players.get(p.by)
  const impact = frame?.impacts?.get(p.id)
  const { weapon, headshot } = fatalHit(p.fatal)
  const source = weapon >= utility.id
    ? before?.projectiles?.find(g => g.weapon === weapon && g.owner === p.by)
    : killer
  let dx = impact?.dx ?? (source ? p.x - source.x : 0)
  let dz = impact?.dz ?? (source ? p.z - source.z : 0)
  const length = Math.hypot(dx, dz)
  if (length < .01) {
    dx = -Math.sin(p.yaw)
    dz = Math.cos(p.yaw)
  } else {
    dx /= length
    dz /= length
  }
  // The simulation stops the victim on the lethal tick. Retain momentum
  // and the incoming direction before the next snapshot can erase them.
  const moving = witnessed ? prev : undefined
  const vy = moving && before && frame && p.flags & flags.air
    ? (p.y - moving.y) * 64 / Math.max(1, frame.tick - before.tick)
    : 0
  const elapsed = impact && frame ? Math.min(2500, (frame.tick - impact.tick) * 1000 / 64)
    : !frame || witnessed ? 0 : Math.max(0, 25 - p.ammo) * 100
  const bearing = length < .01 || p.by === p.id || !p.by ? undefined :
    Math.atan2(-dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), dz * Math.cos(p.yaw) - dx * Math.sin(p.yaw))
  return {
    life: p.life, deaths: p.deaths, by: p.by, bot: !!((killer?.flags ?? 0) & flags.bot),
    weapon, headshot, dx, dz, bearing, impact, vx: impact?.vx ?? moving?.vx ?? 0, vz: impact?.vz ?? moving?.vz ?? 0,
    vy: impact?.vy ?? Math.max(-6, Math.min(4, vy)), time: time - elapsed, witnessed,
  }
}
