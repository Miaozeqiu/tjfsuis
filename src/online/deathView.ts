import * as T from 'three'
import { contains } from '../binhai3d/footprint'
import type { Footprint } from '../binhai3d/model'
import type { Floor } from './players'
import type { Pose } from './protocol'
import type { Defeat } from './defeat'

// Keep the camera on the victim. In particular, don't continue tracking
// the shooter's subsequent movement through cover or while respawning.
export function deathView(
  hit: Defeat, p: Pose, eye: T.PerspectiveCamera, floor: Floor, obstacles: Footprint[],
) {
  const start = eye.position.clone(), rotation = eye.quaternion.clone()
  const feet = new T.Vector3(p.x, p.y, p.z)
  const target = new T.Vector3(), offset = new T.Vector3(), probe = new T.Vector3()
  // The local camera may be ahead of the last heading acknowledged by
  // the room. Start on that exact view axis, including when scoped.
  const behind = new T.Vector3(0, 0, 1).applyQuaternion(rotation).setY(0)
  if (behind.lengthSq() < .001) behind.set(-Math.sin(p.yaw), 0, Math.cos(p.yaw))
  behind.normalize()
  const side = Math.sign(behind.z * hit.dx - behind.x * hit.dz) || 1
  const walls = obstacles.filter(b => contains(b, p.x, p.z, 7) && !contains(b, p.x, p.z))
  function clearance(from: T.Vector3, delta: T.Vector3) {
    const length = delta.length()
    const n = Math.max(1, Math.ceil(length / .12))
    for (let i = 1; i <= n; i++) {
      probe.copy(from).addScaledVector(delta, i / n)
      if (probe.y < floor(probe.x, probe.z) + .16 ||
          walls.some(b => probe.y < b.h + .15 && contains(b, probe.x, probe.z, .19)))
        return (i - 1) / n
    }
    return 1
  }
  const { smoothstep } = T.MathUtils
  return {
    hit,
    frame(camera: T.PerspectiveCamera, now: number, centre: T.Vector3 | undefined, reduced: boolean) {
      const age = Math.max(0, (now - hit.time) / 1000)
      const still = reduced || !hit.witnessed
      const head = hit.headshot
      const pull = still ? 1 : 1 - (1 - Math.min(1, age / .29)) ** 3
      const snap = still ? 0 : Math.sin(Math.PI * Math.min(1, age / .20))
      const range = 1.84 * Math.max(1, .76 / camera.aspect)
      target.copy(feet).y += .94
      if (centre && !reduced) target.lerp(centre, .82)
      target.y += .17
      offset.copy(behind).multiplyScalar(range)
      offset.y = .76 + .38 * smoothstep(age, .1, .55)
      offset.add(target).lerp(start, 1 - pull).sub(target)
      const room = clearance(target, offset)
      camera.position.copy(target).addScaledVector(offset, room)
      // Retreat upwards against a wall. Never switch to the far side of
      // the victim, which reverses the apparent direction of the shot.
      if (room < 1) camera.position.y += 1.48 * (1 - room) * pull
      camera.position.y = Math.max(camera.position.y, floor(camera.position.x, camera.position.z) + .32)
      camera.lookAt(target)
      if (!still) {
        camera.quaternion.slerp(rotation, 1 - smoothstep(age, 0, .16))
        camera.rotateX(snap * (head ? .059 : -.023))
        camera.rotateZ(side * snap * (head ? .088 : .024))
      }
      camera.fov = 74 - 10 * pull + snap * (head ? 6.5 : 1.5)
    },
  }
}
