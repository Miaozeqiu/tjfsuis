import * as T from 'three'
import type { Footprint, XZ } from '../binhai3d/model'
import type { FirstPerson } from './firstPerson'
import type { Projectile } from './smoke/particle'
import type { SmokeBank } from './smokeScreen'
import { throwEffects } from './throwEffects'
import { practice, smoke, type Ground } from './throwPhysics'

// Standalone demonstration. Share the volume and collision simulation
// with the renderer, and use a small procedural canister for the flight.
export function practiceScreen(
  scene: T.Object3D,
  floor: Ground,
  walls: Footprint[],
  mobile: boolean,
  clouds: SmokeBank,
) {
  const local = practice(floor, walls)
  const relative = new T.Vector3()
  const can = new T.CylinderGeometry(.041, .041, .135, 10)
  const shell = new T.IcosahedronGeometry(.061, 1)
  const metal = new T.MeshStandardMaterial({ color: '#526048', roughness: .58 })
  const events = new Map<number, ReturnType<typeof create>>()
  let effects: ReturnType<typeof throwEffects> | undefined
  let airborneOrLit = false
  let cooldown = 0
  function create(first: Projectile) {
    const root = new T.Group()
    root.name = 'throw-' + first.id
    const prop = new T.Mesh(first.weapon === smoke ? can : shell, metal)
    root.add(prop)
    scene.add(root)
    let effect: ReturnType<ReturnType<typeof throwEffects>['make']> | ReturnType<SmokeBank['create']>
    return {
      present: true,
      advance(p: Projectile) {
        root.position.set(p.x, p.y, p.z)
        if (!p.active) {
          prop.rotation.set(p.age * 6, 0, p.age * 10)
          return
        }
        if (prop.parent) {
          prop.removeFromParent()
          if (p.weapon === smoke) {
            if (p.volume) effect = clouds.create(p, floor(p.x, p.z))
          } else {
            effects ??= throwEffects(floor, mobile)
            const burst = effects.make(p)
            if (burst) root.add(burst.mesh)
            effect = burst
          }
        }
        if (effect && 'events' in effect) effect.events(p.cuts, 0, p.fieldClock)
        effect?.advance(p.age, p.remaining)
      },
      dispose() {
        root.removeFromParent()
        effect?.dispose()
      },
    }
  }
  return {
    toss(walker: FirstPerson, eye: XZ, yaw: number, pitch: number, weaponId: number) {
      // Limit simultaneous 3D textures on phones. Allow a blast in flight
      // while a previously deployed smoke screen is still present.
      if (cooldown > 0 || local.has(weaponId)) return
      const match = { weaponId, low: walker.match.low, shot: { alternate: true } }
      local.launch({ motion: walker.motion, match }, eye, yaw, pitch)
      cooldown = .8
    },
    pierce(camera: T.Camera) {
      camera.getWorldDirection(relative).multiplyScalar(120).add(camera.position)
      local.pierce(camera.position, relative, false)
    },
    update(dt: number) {
      cooldown -= dt
      const list = local.advance(dt)
      if (!list.length && !events.size) return false
      // Keep the last solid canister in the dirty set for one more
      // frame. Otherwise its final pose leaks through the fading mist.
      const hadGeometry = airborneOrLit
      airborneOrLit = false
      for (const e of events.values()) e.present = false
      for (const p of list) {
        if (!p.active || p.weapon !== smoke) airborneOrLit = true
        let current = events.get(p.id)
        if (!current) {
          current = create(p)
          events.set(p.id, current)
        }
        current.present = true
        current.advance(p)
      }
      for (const [id, e] of events)
        if (!e.present) {
          e.dispose()
          events.delete(id)
        }
      return airborneOrLit || hadGeometry ? 'actors' : 'smoke'
    },
    dispose() {
      for (const e of events.values()) e.dispose()
      events.clear()
      local.clear()
      effects?.dispose()
      metal.dispose()
      can.dispose()
      shell.dispose()
    },
  }
}
