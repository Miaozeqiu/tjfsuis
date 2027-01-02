import * as T from 'three'
import type { FirstPerson } from './firstPerson'
import type { Footprint, XZ } from '../binhai3d/model'
import type { Projectile } from '../online/protocol'
import { readField, fieldGear, type Gear } from './fieldPack'
import { throwEffects } from './throwEffects'
import { practice, decoy, flash, smoke, type Ground } from './throwPhysics'
import { screenAge } from './smoke/events'
import { fillVolume } from './smoke/volume'
import { arsenalURL, type WeaponSpec } from './arsenal'
import type { SmokeBank } from './smokeScreen'

type Report = (id: number, pan: number, distance: number) => void
export function ordnance(
  scene: T.Object3D,
  floor: Ground,
  walls: Footprint[],
  mobile: boolean,
  clouds: SmokeBank,
) {
  const local = practice(floor, walls)
  // A standalone checkout has no optional mesh library.
  const simple = !arsenalURL('ordnance.bin') ? {
    can: new T.CylinderGeometry(.041, .041, .135, 10),
    shell: new T.IcosahedronGeometry(.061, 1),
    metal: new T.MeshStandardMaterial({ color: '#526048', roughness: .58 }),
  } : undefined
  let cooldown = 0
  let effects: ReturnType<typeof throwEffects> | undefined
  let library: ReturnType<typeof fieldGear> | undefined
  let loading = false,
    closed = false,
    airborneOrLit = false,
    blind = 0
  const right = new T.Vector3(),
    relative = new T.Vector3()
  const events = new Map<number, ReturnType<typeof create>>()
  async function prepare() {
    if (simple || library || loading || closed) return
    loading = true
    try {
      const file = await readField<Gear>('ordnance')
      if (!closed) library = fieldGear([file])
    } catch {
      // The next throw retries. Flight and effects are independent of the mesh.
    } finally {
      loading = false
    }
  }
  function create(first: Projectile) {
    const root = new T.Group()
    root.name = 'throw-' + first.id
    root.position.set(first.x, first.y, first.z)
    scene.add(root)
    let effect: ReturnType<ReturnType<typeof throwEffects>['make']> | ReturnType<SmokeBank['create']>
    let prop: T.Mesh | undefined
    let field = first.volume
    let deployed = false,
      age = 0,
      period = -1,
      remaining = first.remaining,
      sampled = remaining
    return {
      present: true,
      advance(p: Projectile, dt: number, camera: T.Camera, yaw: number, report?: Report) {
        const arrive = !deployed && p.active
        if (field && !p.volume) p.volume = field
        const blend = p.active ? 1 : 1 - Math.exp(-dt * 47)
        root.position.x += (p.x - root.position.x) * blend
        root.position.y += (p.y - root.position.y) * blend
        root.position.z += (p.z - root.position.z) * blend
        // The wire format saturates age at 255 ticks. Remaining ticks
        // preserve the phase of a cloud even for a late arrival.
        const phase = p.active && p.weapon === smoke ? screenAge(p) : p.age
        // Clamp extrapolation on a stalled socket. Rejoining an old
        // volume must immediately recover the server phase.
        age = arrive || p.owner === 0 ? phase : Math.min(phase + 0.09, Math.max(age + dt, phase))
        remaining = arrive || p.remaining !== sampled ? p.remaining : Math.max(0, remaining - dt)
        sampled = p.remaining
        if (!p.active || p.weapon === decoy) {
          if (!prop && simple) {
            prop = new T.Mesh(p.weapon === smoke ? simple.can : simple.shell, simple.metal)
            root.add(prop)
          }
          if (!prop && library) {
            prop = library.parts(p.weapon)[0]?.mesh
            if (prop) {
              prop.geometry.computeBoundingBox()
              prop.geometry.boundingBox!.getCenter(prop.position).negate()
              root.add(prop)
            }
          }
          if (!p.active) {
            root.rotation.set(age * 12, p.id, age * 7)
            return
          }
        }
        if (arrive) {
          deployed = true
          if (p.weapon !== decoy) {
            prop?.removeFromParent()
            root.rotation.set(0, 0, 0)
            if (p.weapon === smoke) {
              // Older room servers send only the canister. Use the same
              // local collision raster as practice in that case.
              p.volume ??= fillVolume(p, floor, walls)
              field = p.volume
              if (p.volume) effect = clouds.create(p, floor(p.x, p.z))
            } else {
              effects ??= throwEffects(floor, mobile)
              const burst = effects.make(p)
              if (burst) root.add(burst.mesh)
              effect = burst
            }
          }
          if (!p.owner && p.weapon === flash) blind = Math.max(blind, local.blind(p, camera.position, yaw))
        }
        const pulse = p.weapon === decoy ? Math.floor(((9 - p.remaining) * 64) / 36) : 0
        if (pulse !== period) {
          period = pulse
          if (!arrive || age < 0.32) {
            relative.subVectors(root.position, camera.position)
            const distance = relative.length()
            if (distance < 95) report?.(p.weapon, relative.dot(right) / Math.max(1, distance), distance)
          }
        }
        if (p.weapon === smoke && effect && 'events' in effect)
          effect.events(p.cuts, Math.max(0, age - phase), p.fieldClock)
        effect?.advance(age, remaining)
      },
      dispose() {
        root.removeFromParent()
        effect?.dispose()
      },
    }
  }
  function clear() {
    for (const e of events.values()) e.dispose()
    events.clear()
    local.clear()
    cooldown = 0
    airborneOrLit = false
    blind = 0
  }
  return {
    prepare,
    pierce(camera: T.Camera, spec: WeaponSpec) {
      if (spec.slot > 1 || spec.group === 'shock') return
      camera
        .getWorldDirection(relative)
        .multiplyScalar((spec.range ?? 0) * 0.0254)
        .add(camera.position)
      local.pierce(camera.position, relative, (spec.pellets ?? 1) > 1)
    },
    launch: local.launch,
    toss(walker: FirstPerson, eye: XZ, yaw: number, pitch: number, weaponId: number) {
      if (cooldown > 0 || local.has(weaponId)) return
      const match = { weaponId, low: walker.match.low, shot: { alternate: true } }
      local.launch({ motion: walker.motion, match }, eye, yaw, pitch)
      cooldown = .8
    },
    clear,
    get flash() {
      return blind
    },
    update(dt: number, camera: T.Camera, yaw: number, server: Projectile[] | undefined, report?: Report) {
      cooldown = Math.max(0, cooldown - dt)
      const list = server ?? local.advance(dt)
      blind = Math.max(0, blind - dt)
      if (!list.length && !events.size) return false
      if (!library) void prepare()
      // Keep the last solid canister in the dirty set for one more
      // frame. Otherwise its final pose leaks through the fading mist.
      const hadGeometry = airborneOrLit
      airborneOrLit = false
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      for (const e of events.values()) e.present = false
      for (const p of list) {
        if (!p.active || p.weapon !== smoke) airborneOrLit = true
        let current = events.get(p.id)
        if (!current) {
          current = create(p)
          events.set(p.id, current)
        }
        current.present = true
        current.advance(p, dt, camera, yaw, report)
      }
      for (const [id, e] of events)
        if (!e.present) {
          e.dispose()
          events.delete(id)
        }
      return airborneOrLit || hadGeometry ? 'actors' : 'smoke'
    },
    dispose() {
      closed = true
      clear()
      effects?.dispose()
      library?.dispose()
      simple?.can.dispose()
      simple?.shell.dispose()
      simple?.metal.dispose()
    },
  }
}
