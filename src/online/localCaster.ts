import { Group } from 'three'
import type { Actor, Roster } from './players'
import { flags, type Pose } from './protocol'
import { arsenalURL } from '../real3d/arsenal'
import type { FirstPerson } from '../real3d/firstPerson'

// The first person arms belong to a second lens. The sun instead sees the
// same full-length, world-space rig and clips that other players see.
export function localCaster(lite: boolean) {
  const detached = new Group()
  let solo: Roster | undefined, source: Roster | undefined, actor: Actor | undefined
  let loading = false,
    disposed = false,
    failed = false,
    ready = false
  let previous = -1,
    settleUntil = 0,
    version = 0
  const pose: Pose = {
    id: 0,
    hp: 100,
    life: 1,
    skin: 0,
    flags: 0,
    weapon: 0,
    ammo: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    anim: 0,
    serial: 0,
    holding: 0,
    fatal: 0,
    hit: 0,
    by: 0,
    kills: 0,
    deaths: 0,
    ack: 0,
  }
  async function load() {
    if (loading || failed || disposed) return
    loading = true
    try {
      // Never decode outfit images or boot the physics module for a solo
      // projection. The memory recovery path uses the built-in field rig.
      const fallback = async () => (await import('./runners')).fieldPlayers
      const make =
        !lite && arsenalURL('squad.bin')
          ? await import('./fieldActors').then(m => m.prepareField(true)).catch(fallback)
          : await fallback()
      if (disposed) return
      solo = make(detached, () => 0)
      ready = true
    } catch (error) {
      failed = true
      if (import.meta.env.DEV) console.warn('Unable to prepare local shadow', error)
    } finally {
      loading = false
    }
  }
  function release() {
    actor?.dispose()
    actor = source = undefined
    previous = -1
    version++
  }
  return {
    get root() {
      return actor?.root
    },
    get version() {
      return version
    },
    get pending() {
      return ready
    },
    hide() {
      if (actor) release()
      ready = false
      failed = false
    },
    update(
      walker: FirstPerson,
      x: number,
      y: number,
      z: number,
      yaw: number,
      skin: number,
      time: number,
      team?: Roster,
    ) {
      ready = false
      const next = team?.project ? team : solo
      if (source !== next || pose.skin !== skin) release()
      if (!next?.project) {
        void load()
        return
      }
      const { motion, match } = walker
      const mask =
        (walker.crouch > 0.48 || match.low ? flags.duck : 0) |
        (motion.airborne ? flags.air : 0) |
        (match.playing === 'reload' ? flags.refill : 0) |
        (match.unsilenced.has(match.weaponId) ? flags.bare : 0)
      const anim =
        match.playing === 'shoot'
          ? 8
          : match.playing === 'stab'
            ? 9
            : match.playing === 'slash'
              ? 10
              : match.playing === 'throw'
                ? match.variant
                  ? 13
                  : 8
                : 0
      const vx = motion.velocity.x,
        vz = motion.velocity.z
      const moving = vx * vx + vz * vz > 0.22 ** 2
      const change =
        !actor ||
        pose.weapon !== match.weaponId ||
        pose.flags !== mask ||
        pose.anim !== anim ||
        moving !== pose.vx * pose.vx + pose.vz * pose.vz > 0.22 ** 2
      const moved = pose.x !== x || pose.y !== y || pose.z !== z || pose.yaw !== yaw
      if (change || moving || anim || mask & flags.refill) settleUntil = time + 0.32
      if (!change && !moved && time > settleUntil) return
      pose.x = x
      pose.y = y
      pose.z = z
      pose.yaw = yaw
      pose.vx = vx
      pose.vz = vz
      pose.flags = mask
      pose.skin = skin
      pose.weapon = match.weaponId
      pose.anim = anim
      pose.ammo = match.magazine?.rounds ?? 0
      if (!actor) {
        source = next
        actor = next.project(pose)
      }
      const root = actor.root
      root.position.set(x, y, z)
      root.rotation.y = Math.PI - yaw
      const dt = previous < 0 ? 0 : Math.max(0, time - previous)
      const changed = (change || time <= settleUntil) && actor.update(pose, anim ? match.seconds : 2, dt, time, 0)
      if (moved || changed) {
        root.updateMatrixWorld(true)
        version++
      }
      previous = time
    },
    dispose() {
      disposed = true
      release()
      solo?.dispose()
      solo = undefined
    },
  }
}
