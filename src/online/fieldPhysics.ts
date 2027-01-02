import * as T from 'three'
import init from 'jolt-physics/wasm'
import wasm from 'jolt-physics/jolt-physics.wasm.wasm?url'
import { utility, weapons } from '../real3d/arsenal'
import { readField, type Segment as BufferRange } from '../real3d/fieldPack'
import { flags } from './protocol'
import type { Footprint } from '../binhai3d/model'
import type { Floor } from './players'
import type { Pose } from './protocol'
import type { Defeat } from './defeat'
import { fieldWorld, position, transform, vector, type Engine, type Island } from './fieldWorld'
import { fitOutfit, fitSkeleton, inch, skinPose, type Padding, type Segment, type SkeletonSpec } from './fieldPose'

type Prop = { mass: number; inertia: number; linear: number; angular: number; hull?: BufferRange }
type Hitbox = { bone: string; a: number[]; b: number[]; radius: number; group: number }
type PhysicsPack = { models: SkeletonSpec[]; gear?: Record<number, Prop>; hitboxes?: Hitbox[] }
let module: Promise<Engine> | undefined

// A disconnected or older room can still show the local rig. These
// estimates are used only when the server did not send the actual ray.
function estimate(hit: Defeat) {
  const w = weapons[hit.weapon]
  if (hit.weapon >= utility.id) return hit.weapon === utility.id ? 8200 : 0
  let force = 24000
  if (w?.key === 'awp') force = 28000
  else if (w?.key === 'mac10' || w?.key === 'ump45') force = 21000
  else if (w?.slot === 2 || w?.group === 'shock') force = 8000
  else if (w?.group === 'smg' || (w?.group === 'pistol' && w.key !== 'deagle' && w.key !== 'revolver')) force = 20000
  return hit.headshot ? force * 1.3 : force
}

// Resolve the confirmed region against the unmodified pose. The cstrike
// hitboxes in MDAT and the 15 PHYS rigid bodies are different sets.
// This refines where to apply an impulse, never the server's damage.
function struck(parts: Segment[], hit: Defeat, p: Pose, boxes: Hitbox[] | undefined, nodes: Map<string, T.Bone>) {
  if (hit.headshot || hit.impact?.zone === 3) return parts.findIndex(part => part.spec.bone === 'head_0')
  const seed = hit.impact, zone = seed?.zone ?? 2
  const core = zone === 0 ? 'leg_lower_l' : zone === 1 ? 'pelvis' : 'spine_2'
  let selected = parts.findIndex(part => part.spec.bone === core)
  if (!seed || !boxes) return selected
  const dir = new T.Vector3(seed.dx, seed.dy, seed.dz).normalize()
  const ray = new T.Ray(new T.Vector3(p.x + seed.x, p.y + seed.y, p.z + seed.z).addScaledVector(dir, -.6), dir)
  const a = new T.Vector3(), b = new T.Vector3(), point = new T.Vector3()
  let best = Infinity
  for (const box of boxes) {
    const { bone, group } = box
    const eligible = zone === 0 ? group === 6 || group === 7 :
      zone === 1 ? group === 3 || bone.startsWith('leg_upper') : group !== 1 && group !== 6 && group !== 7
    const node = nodes.get(bone)
    if (!eligible || !node) continue
    a.fromArray(box.a).multiplyScalar(inch).applyMatrix4(node.matrixWorld)
    b.fromArray(box.b).multiplyScalar(inch).applyMatrix4(node.matrixWorld)
    const d2 = ray.distanceSqToSegment(a, b, point)
    const along = point.distanceTo(ray.origin)
    const radius = box.radius * inch
    const slack = radius * radius - d2
    // When the coarse ray misses the skin, choose the nearest eligible
    // capsule instead of hitting the first arm in the bone array.
    const score = slack >= 0 ? along - Math.sqrt(slack) : 2 + Math.sqrt(d2) - radius
    if (along > 1.2 || score >= best) continue
    const parent = bone === 'spine_0' ? 'pelvis' : /^(neck|spine)_/.test(bone) ? 'spine_2' : bone
    const index = parts.findIndex(part => part.spec.bone === parent)
    if (index < 0) continue
    best = score
    selected = index
  }
  return selected
}

function applyImpact(J: Engine, p: Pose, hit: Defeat, parts: Segment[], bodies: init.Body[], index: number) {
  const seed = hit.impact
  const force = seed?.force ?? estimate(hit)
  if (!force) return
  const dir = seed ? new T.Vector3(seed.dx, seed.dy, seed.dz).normalize() : new T.Vector3(hit.dx, 0, hit.dz)
  const at = seed ? new T.Vector3(p.x + seed.x, p.y + seed.y, p.z + seed.z) :
    parts.find(a => a.spec.bone === (hit.headshot ? 'head_0' : 'spine_2'))!.p.clone()
  const mass = parts.reduce((m, v) => m + v.spec.mass, 0)
  // The replay exposes one impulse, not the solver's internal distribution.
  // Conserve that impulse: share one part by mass, apply the balance at the
  // wound. Clamp the lever to the shape so a rewound ray cannot lever a
  // small limb from a point that's now several bone lengths away.
  const impulse = new J.Vec3()
  const point = new J.RVec3()
  const total = dir.multiplyScalar(force * inch)
  const common = index < 0 ? 1 : .5
  for (const [i, body] of bodies.entries()) {
    const part = parts[i]!
    vector(impulse, total.clone().multiplyScalar(common * part.spec.mass / mass))
    body.AddImpulse(impulse)
    if (i !== index) continue
    const arm = at.sub(part.p).clampLength(0, part.radius)
    vector(point, arm.add(part.p))
    vector(impulse, total.clone().multiplyScalar(1 - common))
    body.AddImpulse(impulse, point)
  }
  J.destroy(point)
  J.destroy(impulse)
}

function drop(J: Engine, scene: Island, root: T.Group, gear: T.Mesh[], velocity: T.Vector3,
  detached: (cfg: init.BodyCreationSettings) => void, phase: number,
  spec?: Prop, points?: Int16Array) {
  const main = gear[0]
  if (!main) return
  const item = new T.Group()
  item.name = 'dropped'
  item.quaternion.copy(main.getWorldQuaternion(new T.Quaternion()))
  const toLocal = new T.Matrix4().makeRotationFromQuaternion(item.quaternion.clone().invert())
  const bounds = new T.Box3(), box = new T.Box3()
  for (const mesh of gear) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(new T.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld))
    bounds.union(box)
  }
  const half = bounds.getSize(new T.Vector3()).multiplyScalar(.5).max(new T.Vector3(.018, .018, .018))
  bounds.getCenter(item.position).applyQuaternion(item.quaternion)
  const setup = (s: init.BodyCreationSettings) => {
    detached(s)
    s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia
    s.mMassPropertiesOverride.mMass = spec?.mass ?? 3.5
    s.mInertiaMultiplier = spec?.inertia ?? 1
    s.mAngularDamping = spec?.angular ?? 0
    s.mLinearDamping = spec?.linear ?? 0
    s.mRestitution = .95 * .2
    s.mMotionQuality = J.EMotionQuality_LinearCast
    // Two-tick position and rotation deltas from 67 recorded drops:
    // ~half the carrier's velocity, an upward toss and ~3 rad/s spin.
    s.mLinearVelocity.Set(.5 * velocity.x, 2.4 + .5 * velocity.y, .5 * velocity.z)
    s.mAngularVelocity.Set(2.4 * Math.cos(phase), 1.75, 2.4 * Math.sin(phase))
  }
  // PHYS is considerably cheaper and stabler than processing the visible
  // triangles. A separate left/right grip or removed suppressor changes
  // the outline, so fit just its remaining meshes in those cases.
  const hull = new J.ConvexHullShapeSettings(), v = new J.Vec3()
  hull.mMaxConvexRadius = .005
  hull.mHullTolerance = .002
  const relative = new T.Matrix4(), pt = new T.Vector3()
  item.updateMatrixWorld(true)
  toLocal.copy(item.matrixWorld).invert()
  if (points) {
    relative.multiplyMatrices(toLocal, main.matrixWorld)
    box.makeEmpty()
    for (let i = 0; i < points.length; i += 3)
      box.expandByPoint(pt.fromArray(points, i).multiplyScalar(.0001).applyMatrix4(relative))
    // SG and Nova world props have a different origin from their held
    // counterparts. Rebase large offsets only, keeping small asymmetries.
    const shift = box.getCenter(new T.Vector3())
    if (shift.lengthSq() < .05 ** 2) shift.setScalar(0)
    for (let i = 0; i < points.length; i += 3) {
      vector(v, pt.fromArray(points, i).multiplyScalar(.0001).applyMatrix4(relative).sub(shift))
      hull.mPoints.push_back(v)
    }
  } else {
    for (const mesh of gear) {
      const attr = mesh.geometry.getAttribute('position')
      relative.multiplyMatrices(toLocal, mesh.matrixWorld)
      for (let i = 0; i < attr.count; i++) {
        vector(v, pt.fromBufferAttribute(attr, i).applyMatrix4(relative))
        hull.mPoints.push_back(v)
      }
    }
  }
  const result = hull.Create()
  const body = result.IsValid() ? scene.add(result.Get(), item.position, item.quaternion, setup)
    : scene.box(half, item.position, item.quaternion, setup)
  result.Clear()
  J.destroy(hull)
  J.destroy(v)
  for (const mesh of gear) item.attach(mesh)
  root.attach(item)
  const position = new T.Vector3(), q = new T.Quaternion()
  const fromWorld = root.matrixWorld.clone().invert()
  const inverse = root.getWorldQuaternion(new T.Quaternion()).invert()
  const axis = half.x >= half.y && half.x >= half.z ? 0 : half.y >= half.z ? 1 : 2
  return {
    body, position, q, half, axis,
    sync() {
      transform(body, position, q)
      item.position.copy(position).applyMatrix4(fromWorld)
      item.quaternion.copy(inverse).multiply(q)
    },
  }
}

export async function preparePhysics() {
  const [J, { meta, i16 }] = await Promise.all([
    module ??= init({ locateFile: () => wasm }).catch(error => { module = undefined; throw error }),
    readField<PhysicsPack>('squad-physics'),
  ])
  return (floor: Floor, walls: Footprint[]) => {
    const sim = fieldWorld(J)
    function capture(p: Pose, root: T.Group, bones: T.Bone[]) {
      const spec = meta.models[p.skin] ?? meta.models[0]!
      const nodes = new Map(bones.map(b => [b.name.toLowerCase(), b]))
      root.updateMatrixWorld(true)
      return { spec, nodes, ...fitSkeleton(spec, nodes, floor) }
    }
    function release(p: Pose, hit: Defeat, root: T.Group, bones: T.Bone[], shadow: T.InstancedMesh, gear: T.Mesh[],
      padding: Padding, previous?: Segment[], displayed?: Segment[]) {
      const { spec, nodes, order, parts } = capture(p, root, bones)
      const index = hit.weapon >= utility.id ? -1 : struck(parts, hit, p, meta.hitboxes, nodes)
      fitOutfit(parts, padding)
      // Preserve the last displayed limb pose for the handoff only. Never
      // let delayed interpolation change the shared rigid-body simulation.
      if (displayed) for (const [i, part] of parts.entries()) {
        part.startP.copy(displayed[i]!.startP)
        part.startQ.copy(displayed[i]!.startQ)
      }
      const skin = skinPose(order, shadow, floor)
      const velocity = new T.Vector3(hit.vx, hit.vy, hit.vz)
      let bodies: init.Body[] = []
      const drops: NonNullable<ReturnType<typeof drop>>[] = []
      let landed: number | undefined, dropped: number | undefined
      let soft = false, descent = -velocity.y
      const head = parts.findIndex(a => a.spec.bone === 'head_0')
      const chest = parts.findIndex(a => a.spec.bone === 'spine_2')
      const feet = parts.flatMap((part, i) => part.spec.bone.startsWith('ankle') ? [i] : [])
      const supports = parts.flatMap((part, i) => /^(head|arm_upper|leg_upper)_/.test(part.spec.bone) ? [i] : [])
      const top = new T.Vector3(), hip = new T.Vector3(), ankle = new T.Vector3()
      let supported = 0
      let escape: T.Vector3 | undefined
      const remove = sim.add({
        id: p.id, born: hit.time,
        start(scene) {
          scene.ground(p, floor, walls)
          const rig = scene.skeleton(spec, parts, velocity, previous)
          bodies = rig.bodies
          // A sidearm in each hand must detach independently. Keep a
          // suppressor on its parent gun, and never duplicate a thrown prop.
          if (weapons[p.weapon]?.slot === 3) {
            for (const mesh of gear) mesh.visible = false
          } else {
            const separate = ['elite', 'push'].includes(weapons[p.weapon]!.key)
            const groups = separate ? gear.map(m => [m]) : [gear]
            const prop = meta.gear?.[p.weapon]
            const hull = prop?.hull && !(p.flags & flags.bare) ? i16(prop.hull) : undefined
            for (const group of groups) {
              const phase = ((hit.impact?.tick ?? p.life) + p.id + drops.length) * 2.399963
              const propBody = drop(J, scene, root, group, velocity, rig.detached, phase, prop, hull)
              if (propBody) drops.push(propBody)
            }
          }
          applyImpact(J, p, hit, parts, bodies, index)
        },
        contacts(time, scene) {
          if (landed === undefined) {
            const pelvis = bodies[spec.root]!, torso = bodies[chest]!
            // A shoulder or thigh can take the entire load when the
            // character lands on their side. Ignore the standing feet.
            if (scene.touchesFloor(pelvis) || scene.touchesFloor(torso) ||
                (time > .08 && supports.some(i => scene.touchesFloor(bodies[i]!)))) {
              landed = time
              soft = descent < 1.5
            } else descent = Math.max(-pelvis.GetLinearVelocity().GetY(), -torso.GetLinearVelocity().GetY())
          }
          if (dropped === undefined) for (const prop of drops) if (scene.touchesFloor(prop.body)) {
            dropped = time
            break
          }
        },
        probe(time, scene) {
          // Check head-to-ankle progress every quarter second during the
          // initial 1.5 s. Only nudge a stalled, upright, supported body.
          const skull = bodies[head]!
          position(skull, top)
          position(bodies[spec.root]!, hip)
          const nearFloor = hip.y - floor(hip.x, hip.z) < .39 && top.y - floor(top.x, top.z) < .65
          supported = nearFloor ? supported + 1 : 0
          // Dampen residual rocking once the core has stayed down for two
          // consecutive checks. Don't brake a fall in midair or on a ledge.
          if (supported >= 2 && time >= 1 && time <= 2) {
            for (const body of bodies) {
              const motion = body.GetMotionProperties()
              motion.SetLinearDamping(time >= 1.75 ? 9 : time >= 1.25 ? 4.5 : 2.5)
              motion.SetAngularDamping(time >= 1.75 ? 10 : time >= 1.25 ? 7 : 4)
            }
          }
          if (time > 1.5 || nearFloor || Math.abs(bodies[spec.root]!.GetLinearVelocity().GetY()) > .42) return
          if (!feet.some(i => {
            position(bodies[i]!, ankle)
            return top.y - ankle.y >= 35 * inch && ankle.y - floor(ankle.x, ankle.z) < .23
          })) return
          const lean = new T.Vector3(top.x - hip.x, 0, top.z - hip.z)
          if (lean.lengthSq() < .008) lean.set(hit.dx, 0, hit.dz)
          const direction = escape ??= scene.releaseDirection(top, lean.normalize())
          // Move the whole stalled island by the same delta in velocity.
          // Pulling its head alone rocks the shoulders against the wall
          // while the knees and the backpack continue to support it.
          const impulse = new J.Vec3()
          const speed = 500 * inch / parts[head]!.spec.mass
          for (const [index, body] of bodies.entries()) {
            const scale = speed * parts[index]!.spec.mass
            impulse.Set(direction.x * scale, 0, direction.z * scale)
            body.AddImpulse(impulse)
          }
          J.destroy(impulse)
        },
        sample(time) {
          for (let i = 0; i < parts.length; i++) transform(bodies[i]!, parts[i]!.p, parts[i]!.q)
          for (const prop of drops) prop.sync()
          skin.apply(time, drops)
        },
      })
      return {
        centre: skin.centre,
        get landed() { return landed },
        get dropped() { return dropped },
        get soft() { return soft },
        dispose: remove,
      }
    }
    return { capture, release, step: sim.step, dispose: sim.dispose }
  }
}
