// Wire version 1. Keep in sync with backend/internal/arena/wire.go.
// All movement is intent in world axes. The server alone chooses positions,
// damage, ammunition, participants and the start/end of a round.
import { utility, weapons } from '../real3d/arsenal'
import type { Volume } from '../real3d/smoke/volume'
import type { Disruption } from '../real3d/smoke/events'
import { readVolumes, type SmokeCache } from './smokeWire'
export type Rules = 'party' | 'cs2'
export const skins = ['nemo', 'capy', 'bunny', 'panda', 'otter'] as const
export const buttons = {
  jump: 1, scope: 2, bare: 4, burst: 16, grip: 4, toss: 8, punch: 16, kick: 32, headbutt: 64,
  fire: 128, alt: 256, reload: 512, duck: 1024, quiet: 2048, idle: 4096, roll: 8192,
} as const
export const flags = {
  duck: 1,
  shield: 2,
  air: 4,
  bot: 8,
  reach: 8,
  stunned: 16,
  refill: 32,
  bare: 64,
  held: 64,
  idle: 128,
} as const
export const roomPattern = /^[A-Z2-7]{10}$/
export type Pose = {
  id: number; flags: number; skin: number; weapon: number
  x: number; y: number; z: number; yaw: number; vx: number; vz: number
  hp: number; ammo: number; holding: number; fatal: number; anim: number; serial: number
  life: number; hit: number; by: number; kills: number; deaths: number; ack: number
}
export type Projectile = {
  volume?: Volume
  cuts?: Disruption
  fieldClock?: number
  id: number
  weapon: number
  owner: number
  x: number
  y: number
  z: number
  active: boolean
  remaining: number
  age: number
}
// Optional server-authored seed. Keep impact points relative to the victim
// and the force in replay units until it enters the rigid-body simulation.
export type Impact = {
  tick: number; zone: number; force: number
  dx: number; dy: number; dz: number
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
}
export type Snapshot = {
  projectiles?: Projectile[]
  impacts?: Map<number, Impact>
  tick: number; time: number; left: number; phase: number; round: number
  players: Map<number, Pose>
}
export type Input = {
  dx: number; dz: number; yaw: number; pitch: number
  mask: number; skin: number; weapon: number
}
const angle = Math.PI / 32768
export function encode(seq: number, tick: number, cmd: Input) {
  const out = new DataView(new ArrayBuffer(16))
  out.setUint16(0, seq, true)
  out.setUint32(2, tick, true)
  const scale = 127 / Math.max(1, Math.hypot(cmd.dx, cmd.dz))
  out.setInt8(6, Math.round(cmd.dx * scale))
  out.setInt8(7, Math.round(cmd.dz * scale))
  out.setInt16(8, Math.round(cmd.yaw / angle), true)
  out.setInt16(10, Math.round(cmd.pitch / angle), true)
  out.setUint16(12, cmd.mask, true)
  out.setUint8(14, cmd.weapon)
  out.setUint8(15, cmd.skin)
  return out.buffer
}

export function decode(data: ArrayBuffer, time: number, mode: Rules, cache?: SmokeCache): Snapshot | undefined {
  if (data.byteLength < 12) return
  const limit = mode === 'party' ? 12 : 24
  const view = new DataView(data)
  const extended = !!(view.getUint8(8) & 128)
  const phase = view.getUint8(8) & 127
  if (extended && (mode !== 'cs2' || data.byteLength < 20)) return
  const length = extended ? view.getUint16(data.byteLength - 8, true) : data.byteLength
  if (extended && length > data.byteLength - 8) return
  const n = view.getUint8(9)
  const end = 12 + n * 28,
    tail = length - end
  if (
    !n ||
    n > limit ||
    tail < 0 ||
    tail > (48 + n) * 14 ||
    tail % 14 ||
    (mode === 'party' && tail) ||
    phase > 2
  )
    return
  const players = new Map<number, Pose>()
  for (let start = 12; start < end; start += 28) {
    const id = view.getUint8(start)
    if (
      !id ||
      id > limit ||
      players.has(id) ||
      view.getUint8(start + 2) > 4 ||
      view.getUint8(start + 3) >= (mode === 'party' ? 3 : weapons.length)
    )
      return
    players.set(id, {
      id, flags: view.getUint8(start + 1), skin: view.getUint8(start + 2), weapon: view.getUint8(start + 3),
      x: view.getUint16(start + 4, true) / 100 - 256, z: view.getUint16(start + 6, true) / 64 - 768,
      y: view.getInt16(start + 8, true) / 100, yaw: view.getInt16(start + 10, true) * angle,
      vx: view.getInt8(start + 12) / 10, vz: view.getInt8(start + 13) / 10,
      hp: view.getUint8(start + 14), ammo: view.getUint8(start + 15),
      // v1 byte 16 is a grip target in party rooms, a fatal hit in CS2.
      holding: mode === 'party' ? view.getUint8(start + 16) : 0,
      fatal: mode === 'cs2' ? view.getUint8(start + 16) : 0,
      anim: view.getUint8(start + 17), serial: view.getUint8(start + 18),
      life: view.getUint8(start + 19), hit: view.getUint8(start + 20), by: view.getUint8(start + 21),
      kills: view.getUint16(start + 22, true), deaths: view.getUint16(start + 24, true),
      ack: view.getUint16(start + 26, true),
    })
  }
  const projectiles: Projectile[] = []
  const tick = view.getUint32(0, true)
  let impacts: Map<number, Impact> | undefined
  for (let at = end; at < length; at += 14) {
    const weapon = view.getUint8(at + 2),
      owner = view.getUint8(at + 3),
      state = view.getUint8(at + 12)
    if (weapon & 128) {
      const id = weapon & 31, p = players.get(id)
      if (!p || p.hp || impacts?.has(id)) return
      const blast = (p.fatal & 128) !== 0 && (p.fatal & 63) >= utility.id
      const scale = blast ? 8 : 100
      const age = (tick - view.getUint16(at, true)) & 65535
      if (age > 160 && phase !== 2) return
      impacts ??= new Map()
      impacts.set(id, {
        tick: tick - age, zone: (weapon >> 5) & 3, force: view.getUint16(at + 6, true),
        dx: view.getInt8(at + 3) / 127, dy: view.getInt8(at + 4) / 127, dz: view.getInt8(at + 5) / 127,
        x: view.getInt8(at + 8) / scale, y: view.getInt8(at + 9) / scale + (blast ? 0 : 1),
        z: view.getInt8(at + 10) / scale,
        vx: view.getInt8(at + 11) / 10, vy: view.getInt8(at + 12) / 10, vz: view.getInt8(at + 13) / 10,
      })
      continue
    }
    if (projectiles.length >= 48 || weapon < utility.id || weapon >= weapons.length || !owner || owner > limit || state > 1) return
    projectiles.push({
      // The three noise offsets advance .05, .011 and .032 cycles/s.
      // All wrap together after 1,000 seconds, even across room rounds.
      fieldClock: (tick % 64000) / 64,
      id: view.getUint16(at, true),
      weapon,
      owner,
      active: state === 1,
      x: view.getUint16(at + 4, true) / 100 - 256,
      z: view.getUint16(at + 6, true) / 64 - 768,
      y: view.getInt16(at + 8, true) / 100,
      remaining: view.getUint16(at + 10, true) / 64,
      age: view.getUint8(at + 13) / 64,
    })
  }
  if ((extended || cache?.size) && !readVolumes(view, length, projectiles, cache, utility.id + 2, extended)) return
  return {
    projectiles,
    impacts,
    tick,
    time,
    left: Math.ceil(view.getUint32(4, true) / 1000),
    phase,
    round: view.getUint16(10, true),
    players,
  }
}

// Stay two snapshots behind, never guess across a teleport or a respawn.
// Interpolate the shortest angular arc, including the -π / π wrap.
export function blendPose(a: Pose | undefined, b: Pose, f: number): Pose {
  if (!a || a.life !== b.life || f >= 1 || Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 4) return b
  if (f <= 0) return a
  const d = b.yaw - a.yaw
  return { ...(f < .5 ? a : b), x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f, yaw: a.yaw + Math.atan2(Math.sin(d), Math.cos(d)) * f }
}
