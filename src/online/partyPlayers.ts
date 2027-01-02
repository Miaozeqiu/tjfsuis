import type { companions } from '../binhai3d/companions'
import { flags, skins } from './protocol'
import { roster, type Floor } from './players'

const { sin, cos, atan2, hypot, min, max, exp } = Math
const peak = (t: number, at: number, end: number) => t < at
  ? .5 - .5 * cos(Math.PI * t / at)
  : .5 + .5 * cos(Math.PI * min(1, (t - at) / (end - at)))

export function partyPlayers(students: ReturnType<typeof companions>, floor: Floor) {
  return roster(true, first => {
    const kind = skins[first.skin]!
    const { root, puppet, contact } = students.remote(kind)
    const { torso, sides, skin } = puppet.joints
    let reach = 0, stagger = 0, carried = 0, last = 0, serial = first.serial
    root.name = 'visitor-' + first.id
    const coat = root.getObjectByName('undercoat')
    return {
      root,
      update(p, t, dt, time, distance) {
        if (coat) coat.visible = distance < 9
        if (distance > 40 && last && time - last < .074) return false
        dt = last ? Math.min(.1, time - last) : dt
        last = time
        const speed = hypot(p.vx, p.vz)
        const facing = root.rotation.y
        const turn = speed > .01 ? atan2(p.vx, p.vz) - facing : 0
        if (serial !== p.serial) {
          serial = p.serial
          if (p.anim === 12) puppet.trigger('roll')
        }
        const held = !!(p.flags & flags.held)
        const air = !!(p.flags & flags.air)
        // The height of a held, jumping or thrown player comes from the
        // room. Adding a second local jump would double the flight arc.
        const ground = floor(p.x, p.z)
        const lift = max(0, p.y - ground)
        const ease = 1 - exp(-dt * 17)
        reach += (Number(!!(p.flags & flags.reach)) - reach) * ease
        carried += (Number(held) - carried) * ease
        stagger += (Number(!!(p.flags & flags.stunned)) - stagger) * ease
        puppet.advance(air || held ? 0 : speed * dt, dt, atan2(sin(turn), cos(turn)), { facing })
        puppet.pose(time + p.id * 1.71, dt, 0, false, false)
        const jab = p.anim === 1 || p.anim === 4 ? peak(t, .14, .39) : 0
        const boot = p.anim === 2 || p.anim === 5 ? peak(t, .2, .55) : 0
        const ram = p.anim === 3 ? peak(t, .24, .65) : 0
        const toss = p.anim === 7 ? peak(t, .12, .42) : 0
        const float = air ? min(1, lift * 2) : 0
        torso.rotation.x += .5 * ram + .29 * toss - .34 * boot - .58 * stagger
        torso.rotation.z += .22 * carried * sin(time * 6) + .12 * jab
        torso.rotation.y += .42 * jab * (serial % 2 ? 1 : -1)
        for (const [i, limb] of sides.entries()) {
          const forward = i === serial % 2
          const stretch = max(reach, toss, forward ? jab : 0)
          limb.arm.rotation.x += (-1.56 - limb.arm.rotation.x) * stretch
          limb.arm.rotation.z += limb.s * (.75 * (stagger + carried) + .4 * float - .24 * stretch)
          limb.hand.rotation.x -= .32 * stretch
          limb.leg.rotation.x -= (forward || p.anim === 5 ? 1.27 * boot : 0) + float * .46
          limb.knee.rotation.x += .54 * float + carried * sin(time * 9 + i * Math.PI) * .3
        }
        contact.position.y = .024 - lift
        contact.material.uniforms.lift!.value = lift
        contact.material.uniforms.chest!.value.copy(torso.position)
        return true
      },
      dispose() {
        // Geometry, fur shaders and undercoat belong to the campus templates.
        skin.skeleton.dispose()
        contact.material.dispose()
      },
    }
  })
}
