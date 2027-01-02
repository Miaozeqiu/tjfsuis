import type Jolt from 'jolt-physics/wasm'
import * as T from 'three'
import { contains, unrotate } from '../binhai3d/footprint'
import type { Footprint } from '../binhai3d/model'
import type { Floor } from './players'
import type { Pose } from './protocol'
import { anchor, inch, padRadius, type Segment, type SkeletonSpec } from './fieldPose'

export type Engine = typeof Jolt
const seats = 24, layers = seats * 2
export const frequency = 128

// One allocator and one fixed-step clock per scene, not a WASM heap per
// player. Each seat has a static and a moving layer. Bodies can hit their
// surroundings and themselves but cannot move another player's corpse.
function world(J: Engine) {
  const config = new J.JoltSettings()
  config.mMaxWorkerThreads = 0
  config.mMaxBodies = 2048
  config.mMaxBodyPairs = 4096
  config.mMaxContactConstraints = 2048
  const pairs = new J.ObjectLayerPairFilterTable(layers)
  const broad = new J.BroadPhaseLayerInterfaceTable(layers, 2)
  for (let i = 0; i < 2; i++) {
    const layer = new J.BroadPhaseLayer(i)
    for (let k = 0; k < seats; k++) broad.MapObjectToBroadPhaseLayer(2 * k + i, layer)
    J.destroy(layer)
  }
  for (let k = 0; k < layers; k += 2) {
    pairs.EnableCollision(k, k + 1)
    pairs.EnableCollision(k + 1, k + 1)
  }
  config.mObjectLayerPairFilter = pairs
  config.mBroadPhaseLayerInterface = broad
  config.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, layers)
  const sim = new J.JoltInterface(config)
  J.destroy(config)
  const system = sim.GetPhysicsSystem()
  const gravity = new J.Vec3(0, -800 * inch, 0)
  system.SetGravity(gravity)
  J.destroy(gravity)
  const settings = system.GetPhysicsSettings()
  settings.mNumVelocitySteps = 14
  settings.mNumPositionSteps = 4
  settings.mPenetrationSlop = .004
  settings.mTimeBeforeSleep = .45
  system.SetPhysicsSettings(settings)
  return sim
}

export function vector(out: Jolt.RVec3 | Jolt.Vec3, v: T.Vector3) {
  out.Set(v.x, v.y, v.z)
}
// The WASM binding returns a shared scratch vector for GetPosition().
// Copy it before querying a second body, including in the progress check.
export function position(body: Jolt.Body, out: T.Vector3) {
  const p = body.GetPosition()
  return out.set(p.GetX(), p.GetY(), p.GetZ())
}
export function transform(body: Jolt.Body, pos: T.Vector3, rot: T.Quaternion) {
  position(body, pos)
  const q = body.GetRotation()
  rot.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()).normalize()
}

function torso(J: Engine, base: Jolt.Shape, pads: T.Vector3[]) {
  if (!pads.length) return base
  const settings = new J.StaticCompoundShapeSettings()
  const offset = new J.Vec3(0, 0, 0), identity = new J.Quat(0, 0, 0, 1)
  settings.AddShapeShape(offset, identity, base, 0)
  const pad = new J.SphereShape(padRadius)
  for (const v of pads) {
    vector(offset, v)
    settings.AddShapeShape(offset, identity, pad, 0)
  }
  const compound = settings.Create()
  // Jolt centres compound shapes by mass. Return the COM to the authored
  // capsule centre so the same joint anchors and skin transforms still fit.
  const c = compound.Get().GetCenterOfMass()
  offset.Set(-c.GetX(), -c.GetY(), -c.GetZ())
  const shape = new J.OffsetCenterOfMassShape(compound.Get(), offset)
  compound.Clear()
  J.destroy(settings)
  J.destroy(identity)
  J.destroy(offset)
  return shape
}

export type Island = ReturnType<typeof island>
function island(J: Engine, system: Jolt.PhysicsSystem, id: number) {
  const objects: Jolt.Body[] = [], constraints: Jolt.Constraint[] = []
  const api = system.GetBodyInterface()
  let obstacles: Footprint[] = []
  let generation = 0
  function add(shape: Jolt.Shape, p: T.Vector3, q: T.Quaternion, setup?: (s: Jolt.BodyCreationSettings) => void) {
    const pos = new J.RVec3(p.x, p.y, p.z), quat = new J.Quat(q.x, q.y, q.z, q.w)
    const layer = 2 * (id - 1) + (setup ? 1 : 0)
    const spec = new J.BodyCreationSettings(shape, pos, quat,
      setup ? J.EMotionType_Dynamic : J.EMotionType_Static, layer)
    J.destroy(pos)
    J.destroy(quat)
    // surfaceproperties.vsurf: concrete, playerflesh and all seven weapon
    // classes have 0.8 friction. Jolt takes the greater restitution of
    // each pair, so combine the two elasticities on the moving shape.
    spec.mFriction = .8
    spec.mRestitution = 0
    setup?.(spec)
    // Contact order depends on BodyID. Reserve 80 indices per seat
    // (floor + 48 nearby walls + 15 bones + up to two props), independent
    // of which other lives this browser has already simulated.
    const key = new J.BodyID((generation << 24) | ((id - 1) * 80 + objects.length))
    const b = api.CreateBodyWithID(key, spec)
    J.destroy(key)
    J.destroy(spec)
    api.AddBody(b.GetID(), setup ? J.EActivation_Activate : J.EActivation_DontActivate)
    objects.push(b)
    return b
  }
  function box(half: T.Vector3, pos: T.Vector3, q: T.Quaternion, setup?: (s: Jolt.BodyCreationSettings) => void) {
    const side = new J.Vec3(half.x, half.y, half.z)
    const shape = new J.BoxShape(side, Math.min(.01, half.x, half.y, half.z) * .75)
    J.destroy(side)
    return add(shape, pos, q, setup)
  }
  function ground(p: Pose, floor: Floor, walls: Footprint[]) {
    generation = p.life & 255
    const y = floor(p.x, p.z)
    // Flat plazas need only one box. Triangulate the actual local height
    // field near steps/ramps, including the area the victim can slide into.
    let flat = true
    for (let i = -5; i <= 5 && flat; i++) for (let k = -5; k <= 5; k++) {
      if (Math.abs(floor(p.x + i, p.z + k) - y) > .012) { flat = false; break }
    }
    if (flat) box(new T.Vector3(16, .5, 16), new T.Vector3(p.x, y - .5, p.z), new T.Quaternion())
    else {
      const triangles = new J.TriangleList()
      const a = new J.Vec3(), b = new J.Vec3(), c = new J.Vec3()
      const push = () => {
        const tri = new J.Triangle(a, b, c)
        triangles.push_back(tri)
        J.destroy(tri)
      }
      const at = (v: Jolt.Vec3, x: number, z: number) => v.Set(x, floor(p.x + x, p.z + z) - y, z)
      const axis = [-16, -8, ...Array.from({ length: 25 }, (_, i) => i * .5 - 6), 8, 16]
      triangles.reserve(2 * (axis.length - 1) ** 2)
      for (let i = 1; i < axis.length; i++) for (let j = 1; j < axis.length; j++) {
        const x = axis[i - 1]!, u = axis[i]!, z = axis[j - 1]!, v = axis[j]!
        at(a, x, z); at(b, x, v); at(c, u, v); push()
        at(b, u, v); at(c, u, z); push()
      }
      const mesh = new J.MeshShapeSettings(triangles)
      const result = mesh.Create()
      if (result.IsValid()) add(result.Get(), new T.Vector3(p.x, y, p.z), new T.Quaternion())
      else box(new T.Vector3(16, .5, 16), new T.Vector3(p.x, y - .5, p.z), new T.Quaternion())
      result.Clear()
      for (const resource of [mesh, triangles, a, b, c]) J.destroy(resource)
    }
    const up = new T.Vector3(0, 1, 0)
    obstacles = walls.filter(w => w.h > y && w.w > 0 && w.d > 0 &&
      contains(w, p.x, p.z, 7) && !contains(w, p.x, p.z))
    const distance = (w: Footprint) => Math.hypot(w.x - p.x, w.z - p.z) - Math.hypot(w.w, w.d) / 2
    if (obstacles.length > 48) obstacles.sort((a, b) => distance(a) - distance(b))
    for (const w of obstacles.slice(0, 48)) {
      const h = (w.h - y + 2) / 2
      box(new T.Vector3(w.w / 2, h, w.d / 2), new T.Vector3(w.x, w.h - h, w.z),
        new T.Quaternion().setFromAxisAngle(up, w.yaw ?? 0))
    }
  }
  // A nudge into the same wall that stopped the fall holds the head up.
  // Follow its tangent in the direction the upper body is already leaning.
  function releaseDirection(head: T.Vector3, lean: T.Vector3) {
    for (const w of obstacles) {
      if (head.y > w.h + .1 || !contains(w, head.x, head.z, .44)) continue
      const yaw = w.yaw ?? 0
      const [x, z] = unrotate(head.x - w.x, head.z - w.z, yaw)
      const a = Math.abs(x) - w.w / 2 > Math.abs(z) - w.d / 2
      const [nx, nz] = unrotate(a ? Math.sign(x) : 0, a ? 0 : Math.sign(z), -yaw)
      const normal = new T.Vector3(nx, 0, nz)
      if (lean.dot(normal) > .15) continue
      const sign = Math.sign(nz * lean.x - nx * lean.z) || 1
      lean.set(nz * sign, 0, -nx * sign).addScaledVector(normal, .72)
    }
    return lean.normalize()
  }
  function skeleton(spec: SkeletonSpec, parts: Segment[], velocity: T.Vector3, previous?: Segment[]) {
    const filter = new J.GroupFilterTable(parts.length + 1)
    for (const joint of spec.joints) filter.DisableCollision(joint.parent, joint.child)
    // The weapon is still inside the hand at release. Let it collide with
    // scenery, never use the overlap to launch the hands or weapon.
    for (let i = 0; i < parts.length; i++) filter.DisableCollision(i, parts.length)
    const assignGroup = (config: Jolt.BodyCreationSettings, index: number) => {
      config.mCollisionGroup.SetGroupFilter(filter)
      config.mCollisionGroup.SetGroupID(id)
      config.mCollisionGroup.SetSubGroupID(index)
    }
    // Sample the authored stride one server tick apart, independent of
    // display cadence. Preserve foot swing, while keeping total momentum
    // equal to the velocity on the lethal tick.
    const carry = velocity.clone()
    if (previous) {
      const mean = new T.Vector3()
      let mass = 0
      for (const [i, part] of parts.entries()) {
        mass += part.spec.mass
        mean.addScaledVector(part.p.clone().sub(previous[i]!.p), part.spec.mass)
      }
      carry.addScaledVector(mean, -64 / mass)
    }
    const bodies = parts.map(({ spec: s, p, q, half, radius, pads }, i) => {
      const shape = torso(J, half ? new J.CapsuleShape(half, radius) : new J.SphereShape(radius), pads)
      return add(shape, p, q, config => {
        assignGroup(config, i)
        config.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia
        config.mMassPropertiesOverride.mMass = s.mass
        config.mInertiaMultiplier = s.inertia
        config.mLinearDamping = s.linear
        config.mAngularDamping = s.angular
        config.mFriction = .8 * .6
        config.mRestitution = .25 * .2
        if (previous) {
          const last = previous[i]!
          vector(config.mLinearVelocity, p.clone().sub(last.p).multiplyScalar(64).add(carry))
          const delta = q.clone().multiply(last.q.clone().invert()).normalize()
          const axis = new T.Vector3(delta.x, delta.y, delta.z)
          const angle = 2 * Math.atan2(axis.length(), Math.abs(delta.w))
          vector(config.mAngularVelocity, axis.normalize().multiplyScalar((delta.w < 0 ? -64 : 64) * angle))
        } else vector(config.mLinearVelocity, velocity)
      })
    })
    for (const j of spec.joints) {
      const a = anchor(parts[j.parent]!, j.a), b = anchor(parts[j.child]!, j.b)
      const settings = j.hinge ? new J.HingeConstraintSettings() : new J.SwingTwistConstraintSettings()
      settings.mSpace = J.EConstraintSpace_LocalToBodyCOM
      if (settings instanceof J.HingeConstraintSettings) {
        vector(settings.mPoint1, a.point)
        vector(settings.mPoint2, b.point)
        vector(settings.mHingeAxis1, a.twist)
        vector(settings.mHingeAxis2, b.twist)
        vector(settings.mNormalAxis1, a.normal)
        vector(settings.mNormalAxis2, b.normal)
        settings.mLimitsMin = j.min
        settings.mLimitsMax = j.max
      } else {
        vector(settings.mPosition1, a.point)
        vector(settings.mPosition2, b.point)
        vector(settings.mTwistAxis1, a.twist)
        vector(settings.mTwistAxis2, b.twist)
        vector(settings.mPlaneAxis1, a.normal)
        vector(settings.mPlaneAxis2, b.normal)
        settings.mPlaneHalfConeAngle = settings.mNormalHalfConeAngle = j.swing
        settings.mTwistMinAngle = j.min
        settings.mTwistMaxAngle = j.max
      }
      settings.mMaxFrictionTorque = j.friction * .6
      const joint = settings.Create(bodies[j.parent]!, bodies[j.child]!)
      system.AddConstraint(joint)
      constraints.push(joint)
      J.destroy(settings)
    }
    return { bodies, detached: (cfg: Jolt.BodyCreationSettings) => assignGroup(cfg, parts.length) }
  }
  function dispose() {
    for (const joint of constraints) system.RemoveConstraint(joint)
    for (let i = objects.length - 1; i >= 0; i--) {
      const key = objects[i]!.GetID()
      api.RemoveBody(key)
      api.DestroyBody(key)
    }
    constraints.length = objects.length = 0
  }
  // ground() always creates the floor first. A boot scraping a wall or a
  // hand touching the vest must not trigger the sound of landing.
  function touchesFloor(body: Jolt.Body) {
    return system.WereBodiesInContact(body.GetID(), objects[0]!.GetID())
  }
  return { add, box, ground, skeleton, releaseDirection, touchesFloor, dispose }
}

type Simulation = {
  id: number
  born: number
  start(scene: Island): void
  contacts(time: number, scene: Island): void
  probe(time: number, scene: Island): void
  sample(time: number): void
  island?: Island
}

// Queue all births before stepping. A joining player can receive several
// different ages in one snapshot. Start the oldest first, then insert each
// later body on its own substep, never advancing the world once per peer.
export function fieldWorld(J: Engine) {
  let engine: Jolt.JoltInterface | undefined
  let origin = 0, tick = 0
  const live = new Set<Simulation>()
  const at = (time: number) => Math.floor((time - origin) * frequency / 1000 + 1e-6)
  function remove(fall: Simulation) {
    if (!live.delete(fall)) return
    fall.island?.dispose()
    fall.island = undefined
  }
  function add(fall: Simulation) {
    if (!live.size) {
      // Flush the last step's contact pairs before reusing a seat after
      // an empty interval. No live body or gameplay clock advances here.
      engine?.Step(1 / frequency, 1)
      origin = fall.born
      tick = 0
    } else if (tick === 0) origin = Math.min(origin, fall.born)
    live.add(fall)
    return () => remove(fall)
  }
  function step(now: number) {
    if (!live.size) return false
    engine ??= world(J)
    const target = Math.max(tick, Math.min(tick + frequency * 2.5, at(now)))
    let dirty = false
    const start = tick
    for (;;) {
      for (const f of live) {
        if (!f.island && at(f.born) <= tick) {
          f.island = island(J, engine.GetPhysicsSystem(), f.id)
          f.born = origin + tick * 1000 / frequency
          f.start(f.island)
          dirty = true
        }
      }
      if (tick === target) break
      engine.Step(1 / frequency, 1)
      tick++
      for (const f of live) {
        const age = tick - at(f.born)
        if (!f.island) continue
        f.contacts(age / frequency, f.island)
        if (age % (frequency / 4) === 0) f.probe(age / frequency, f.island)
      }
    }
    if (!dirty && tick === start) return false
    for (const f of live) if (f.island) {
      const age = (tick - at(f.born)) / frequency
      f.sample(age)
      if (age >= 2.5) remove(f)
    }
    return true
  }
  return {
    add, step,
    dispose() {
      for (const fall of live) remove(fall)
      if (engine) J.destroy(engine)
      engine = undefined
    },
  }
}
