import { belt } from './strafe'
import { flags, shadowBody } from './shadowBody'
import type { FirstPerson } from './firstPerson'

type Body = ReturnType<typeof shadowBody>
type Projector = { project: () => Body }

// The hands are rendered through a different lens. Project a complete
// body in world space, with no dependence on the imported view model.
export function localCaster(casterLayer: number) {
  let actor: Body | undefined, source: Projector | undefined
  let previous = -1,
    settleUntil = 0,
    version = 0
  const pose = { skin: 0, flags: 0, weapon: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, anim: 0 }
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
    hide() {
      if (actor) release()
    },
    update(
      walker: FirstPerson,
      x: number,
      y: number,
      z: number,
      yaw: number,
      skin: number,
      time: number,
      team?: Projector,
    ) {
      if (source !== team || pose.skin !== skin) release()
      const { motion, match } = walker
      const weapon = Math.max(0, belt.indexOf(match.item))
      const mask =
        (walker.crouch > 0.48 || match.low ? flags.duck : 0) |
        (motion.airborne ? flags.air : 0) |
        (match.playing === 'reload' ? flags.refill : 0)
      const anim = match.playing === 'shoot' ? 8 : match.playing === 'stab' ? 9 : match.playing === 'slash' ? 10 : 0
      const vx = motion.velocity.x,
        vz = motion.velocity.z
      const moving = vx * vx + vz * vz > 0.22 ** 2
      const change =
        !actor ||
        pose.weapon !== weapon ||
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
      pose.weapon = weapon
      pose.anim = anim
      if (!actor) {
        source = team
        actor = team?.project() ?? shadowBody(casterLayer)
      }
      const root = actor.root
      root.position.set(x, y, z)
      root.rotation.y = Math.PI - yaw
      const dt = previous < 0 ? 0 : Math.max(0, time - previous)
      const changed = (change || time <= settleUntil) && actor.update(pose, anim ? match.seconds : 2, dt, time)
      if (moved || changed) {
        root.updateMatrixWorld(true)
        version++
      }
      previous = time
    },
    dispose: release,
  }
}
