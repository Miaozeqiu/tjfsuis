import { MathUtils, Vector3, type Group, type Object3D } from 'three'
import type { XZ } from './model'
import type { playthings } from './playthings'
import { names } from './plush'
import type { RagBody } from './ragdoll'
import type { wallContact } from './wallContact'
import { Attachment, Frame, Passenger, type Classmate, type Contact } from './passenger'

type Item = ReturnType<typeof playthings>[number]
type Target = {
  root: Group
  name: string
  radius: number
  heading?: number
  center: number
  velocity: Vector3
  lift: number
  friend?: Classmate
  item?: Item
  thrown?: boolean
  doll?: Passenger
  sleeping?: boolean
}
type Hand = {
  held?: Target
  attachment?: Attachment
  fixed: boolean
  anchor: Vector3
  pad: Vector3
  speed: Vector3
  start: Vector3
  age: number
  slipping: number
}
function hand(): Hand {
  return {
    anchor: new Vector3(), pad: new Vector3(), speed: new Vector3(), start: new Vector3(),
    age: 0, slipping: 0, fixed: false,
  }
}

function boxGap(t: Target, p: Vector3) {
  const angle = t.root.rotation.y + t.item!.mesh.rotation.y
  const center = t.root.position
  const dx = p.x - center.x, dz = p.z - center.z
  const u = abs(cos(angle) * dx - sin(angle) * dz) - .35
  const v = abs(sin(angle) * dx + cos(angle) * dz) - .29
  return hypot(max(0, u), max(0, v), max(0, abs(p.y - center.y - t.center) - t.center))
}
const { abs, atan2, cos, exp, hypot, max, min, sin } = Math
const { clamp, lerp, smoothstep } = MathUtils

export function grip(
  cast: Classmate[], items: Item[], free: (x: number, z: number) => boolean, walls: ReturnType<typeof wallContact>,
  onImpact: (point: Vector3) => void,
) {
  const actors = new Map(cast.map((friend): [Object3D, Target] => {
    const root = friend.root
    return [root, { root, friend, name: names[friend.kind], radius: .485 * root.scale.x,
      center: 0, lift: 0, velocity: new Vector3() }]
  }))
  const props: Target[] = items.map((item) => ({
    item, root: item.root, name: item.name, radius: item.radius,
    center: item.mesh.position.y, lift: 0, velocity: new Vector3(),
  }))
  const targets = [...actors.values(), ...props]
  const awake = new Set<Target>()
  const hands = [hand(), hand()] as const
  const base = new Frame()
  const axis = new Vector3(), midpoint = new Vector3(), point = new Vector3()
  const local = new Vector3(), impulse = new Vector3(), strain = new Vector3()
  const up = new Vector3(0, 1, 0)
  const rayFrom = new Vector3()
  let remotes = false, carrying = false
  let reaching = false
  let winding = false
  function held(t: Target) {
    return hands[0].held === t || hands[1].held === t
  }

  function separateHands() {
    return !!hands[0].held && !!hands[1].held && hands[0].held !== hands[1].held
  }

  function clearLine(x: number, z: number, toX: number, toZ: number) {
    const dx = toX - x, dz = toZ - z
    const n = Math.ceil(hypot(dx, dz) / .1)
    rayFrom.set(x, 0, z)
    for (let i = 1; i <= n; ++i) {
      const u = x + dx * i / n, v = z + dz * i / n
      if (!free(u, v) || !walls.fits(rayFrom, u, v, .05)) return false
    }
    return true
  }

  function detach(paw: Hand) {
    paw.held = undefined
    paw.fixed = false
    paw.attachment = undefined
    paw.age = paw.slipping = 0
  }
  function release(facing = 0, power = 0, body?: RagBody) {
    reaching = winding = false
    if (power > 0) {
      body?.toss(power, hands.some(paw => !!paw.held?.friend))
      for (const t of awake) {
        if (!held(t)) continue
        if (t.doll) t.doll.throw(facing, power, base)
        else {
          t.thrown = true
          const speed = (t.item?.round ? 11.3 : 8.4) * power
          const v = t.velocity.clampLength(0, 5.4)
          v.x = .45 * v.x + speed * sin(facing)
          v.z = .45 * v.z + speed * cos(facing)
          v.y = 2.2 + 3.1 * power
        }
      }
    }
    for (const paw of hands) detach(paw)
  }

  function settle(t: Target) {
    awake.delete(t)
    t.thrown = false
    t.sleeping = false
    t.doll?.restore()
    t.doll = undefined
    t.velocity.setScalar(0)
    t.lift = 0
  }

  function fits(t: Target, x: number, z: number, from = t.root.position) {
    const radius = t.friend ? .68 * t.root.scale.x : t.item?.round ? t.radius : .43
    return free(x, z) && walls.fits(from, x, z, radius)
  }

  function passenger(t: Target) {
    return t.doll ??= new Passenger(t.friend!, (x, z) => fits(t, x, z), walls.support)
  }

  const tip = new Vector3(), sweep = new Vector3(), closest = new Vector3(), contact = new Vector3()
  function hit(t: Target, part: Contact) {
    t.sleeping = false
    awake.add(t)
    t.doll!.hit(part, impulse)
    onImpact(contact)
  }
  // Test each striking mass over the last physics tick. The grab and
  // strike solvers share the same contacts, even for a tumbling student.
  function strike(root: Group, body: RagBody, h: number) {
    if (remotes) return
    const { combat, arms } = body
    const { move, side } = combat
    base.set(root)
    const lead = side < 0 ? 0 : 1
    const kick = combat.kicking(side)
    const head = move === 'headbutt'
    const count = head || move === 'dropkick' ? 2 : 1
    let best = Infinity, victim: Target | undefined, part: Contact | undefined, speed = 0
    for (let i = 0; i < count; i++) {
      const arm = arms[i ? 1 - lead : lead]!
      const mass = head ? i ? body.nose : body.skull : kick ? arm.foot : arm.pad
      const radius = (head ? i ? .122 : .462 : kick ? .213 : .189) * base.size
      base.world(tip, mass.p)
      base.world(sweep, mass.v, true).multiplyScalar(h).clampLength(0, .09)
      const len = sweep.lengthSq()
      for (const t of targets) {
        if (t.root === root || (t.item && held(t))) continue
        const p = t.root.position
        if (abs(p.x - tip.x) > 2.5 || abs(p.z - tip.z) > 2.5) continue
        if (t.friend && !awake.has(t)) passenger(t).update()
        const parts = t.doll?.parts
        for (let j = 0; j < (parts?.length ?? 1); ++j) {
          const hit = parts?.[j]
          const center = hit ? hit.center : point.copy(p).setY(p.y + t.center)
          const r = hit ? hit.radius * t.root.scale.x : t.radius
          if (base.local(local, center).z < .06 && !held(t)) continue
          const u = len ? clamp(local.subVectors(tip, center).dot(sweep) / len, 0, 1) : 0
          closest.copy(tip).addScaledVector(sweep, -u)
          const gap = t.item && !t.item.round ? boxGap(t, closest) : closest.distanceTo(center) - r
          if (gap > radius) continue
          const cost = gap - radius + (hit?.part === 'paw' ? .06 : 0)
          if (cost >= best || !clearLine(root.position.x, root.position.z, center.x, center.z)) continue
          best = cost
          victim = t
          part = hit
          contact.copy(closest).lerp(center, radius / (radius + r))
          speed = sweep.length() / h
        }
      }
    }
    if (!victim) return
    const { force, lift } = combat.impact(body, speed)
    const lateral = clamp(base.local(local, contact).x * .36 - (kick || head ? 0 : side * .21), -.44, .44)
    base.world(impulse, local.set(lateral, 0, 1).normalize().multiplyScalar(force).setY(lift), true)
    if (part) hit(victim, part)
    else if (victim.item) {
      awake.add(victim)
      victim.thrown = true
      const round = victim.item.round
      victim.velocity.multiplyScalar(.26).addScaledVector(impulse, round ? 2.95 : 1.56)
      victim.velocity.y += round ? .89 : .34
      onImpact(contact)
    }
  }

  // Kicked and thrown props keep their velocity after leaving the player.
  // Redirect the normal component, leaving a glancing ball free to spin
  // past. A rebound cannot keep stunning the same body every tick.
  function bounceOffStudent(prop: Target, player: Group) {
    const v = prop.velocity
    if (v.lengthSq() < .04) return
    const round = prop.item!.round
    const p = prop.root.position
    point.copy(p)
    point.y += prop.center
    let victim: Target | undefined, part: Contact | undefined, speed = 0
    for (const t of actors.values()) {
      if (t.root === player || held(t)) continue
      const origin = t.root.position
      if (abs(origin.x - p.x) > 2.5 || abs(origin.z - p.z) > 2.5) continue
      const doll = passenger(t)
      if (!awake.has(t)) doll.update()
      for (const c of doll.parts) {
        const radius = c.radius * doll.frame.size
        const gap = round ? point.distanceTo(c.center) - prop.radius : boxGap(prop, c.center)
        if (gap > radius) continue
        local.subVectors(c.center, point).normalize()
        const closing = v.dot(local)
        if (closing <= speed || !clearLine(p.x, p.z, c.center.x, c.center.z)) continue
        speed = closing
        victim = t
        part = c
        axis.copy(local)
        contact.copy(c.center).addScaledVector(axis, -radius)
      }
    }
    if (!part || !victim) return
    v.addScaledVector(axis, -speed * (round ? 1.54 : 1.16))
    if (!prop.thrown || speed < 1.65) return
    prop.thrown = false
    impulse.copy(axis).multiplyScalar(min(5.2, speed * (round ? .38 : .63)))
    impulse.y = clamp(impulse.y + speed * .105, .14, 2.7)
    hit(victim, part)
  }

  // Let the same passive body settle on the plaza before either
  // practice start. Only the initial placement differs between views.
  function lieDown(friend: Classmate) {
    const t = actors.get(friend.root)!
    const doll = passenger(t)
    doll.catch(false)
    for (const m of doll.rig.body.masses) {
      const { x, y, z } = m.p
      m.p.set(x, .57 - z, y - .8)
    }
    for (let i = 0; i < 132; ++i) doll.step(walls, true, 1 / 240)
    for (const m of doll.rig.body.masses) m.v.setScalar(0)
    t.sleeping = true
    awake.add(t)
    return doll
  }

  function move(t: Target, h: number) {
    const { root, velocity: v, item } = t
    const p = root.position
    const bounce = item?.round ? .64 : .19
    const dx = v.x * h, dz = v.z * h
    if (dx && fits(t, p.x + dx, p.z)) p.x += dx
    else if (dx) v.x *= -bounce
    if (dz && fits(t, p.x, p.z + dz)) p.z += dz
    else if (dz) v.z *= -bounce
    const ground = walls.support(p.x, p.z, 1, t.radius * .5)
    p.y += v.y * h
    if (p.y <= ground) {
      p.y = ground
      v.y = v.y < -1.05 ? -v.y * bounce : max(0, v.y)
      const friction = exp(-(item?.round ? 1.65 : 9) * h)
      v.x *= friction
      v.z *= friction
    }
    t.lift = p.y - ground
    if (item) {
      if (item.round && !held(t)) {
        const speed = hypot(v.x, v.z)
        if (speed > .001) {
          axis.set(v.z / speed, 0, -v.x / speed)
          item.mesh.rotateOnWorldAxis(axis, h * speed / t.radius * (t.lift > .02 ? .23 : 1))
        }
      }
      item.shadow.position.y = .023 - t.lift
      item.shadow.material.opacity = .62 / (1 + 3 * t.lift)
    }
    if (!held(t) && !t.lift && v.lengthSq() < .0025) settle(t)
  }

  function coast(root: Group, body: RagBody, h: number) {
    if (!reaching) {
      if (awake.size) base.set(root)
      const r = body.reach
      r.weight = max(0, r.weight - 5.6 * h)
      r.grip = 0
      for (const c of r.contacts) c.radius = 0
      r.windup = max(0, r.windup - 10 * h)
      r.strain.multiplyScalar(exp(-10 * h))
      for (let i = 0; i < 2; i++) r.raise[i] = max(0, r.raise[i]! - 4.5 * h)
      const decay = exp(-16 * h)
      r.low = r.low < .0001 ? 0 : r.low * decay
      r.load = r.load < .0001 ? 0 : r.load * decay
    }
    if (separateHands()) {
      const a = hands[0].held!, b = hands[1].held!
      if (a.doll && b.doll) a.doll.separate(b.doll, h)
      else if (a.doll || b.doll) {
        const prop = a.item ? a : b
        point.copy(prop.root.position)
        point.y += prop.center
        const doll = a.doll ?? b.doll!
        doll.avoid(point, prop.radius, prop.velocity, h)
      }
    }
    for (const t of awake) {
      if (t.doll) {
        if (t.sleeping) continue
        if (held(t)) t.doll.supportLoad(base, winding ? body.reach.windup : 0, h)
        t.doll.collide(body, base, h)
        if (t.doll.step(walls, held(t), h)) settle(t)
        else t.lift = t.doll.lift
      } else if (!held(t)) {
        t.velocity.y -= 21.6 * h
        move(t, h)
        bounceOffStudent(t, root)
      }
    }
  }

  function reset() {
    release()
    for (const t of awake) {
      if (t.doll) settle(t)
      else {
        t.velocity.setScalar(0)
        const p = t.root.position
        p.y = walls.support(p.x, p.z, 1, t.radius * .5)
        move(t, 0)
      }
    }
    for (const t of actors.values()) t.doll = undefined
  }

  // Reach towards a nearby surface. A candidate is never a grasp until
  // this particular palm touches a collision volume on the next solve.
  function seek(paw: Hand, index: number, root: Group, body: RagBody, height: number) {
    const sign = index ? 1 : -1
    const size = base.size
    const r = body.reach, goal = r.palms[index]!
    const pad = body.arms[index]!.pad
    const origin = root.position
    const other = hands[1 - index]!
    const palm = (.029 + pad.radius) * size
    let best = Infinity, candidate: Target | undefined, part: Contact | undefined
    let caught = false, low = 0
    // If a hand slips during a lift, keep it under the load while it
    // searches for another contact. This does not create a new grip.
    if (other.attachment && other.age > .34) goal.set(sign * .32, height + 1.65, .34)
    else goal.set(sign * .34, .89 + height, .64)
    for (const t of targets) {
      if (other.fixed) break
      if (t.root === root) continue
      const p = t.root.position
      if (hypot(p.x - origin.x, p.z - origin.z) > 1.5 * size + (t.friend ? 1.6 : t.radius)) continue
      if (!clearLine(origin.x, origin.z, p.x, p.z)) continue
      if (t.friend) passenger(t)
      if (t.doll && !awake.has(t)) t.doll.update()
      const parts = t.doll?.parts
      for (let j = 0; j < (parts?.length ?? 1); ++j) {
        const hit = parts?.[j]
        const center = hit ? hit.center : point.copy(p).setY(p.y + t.center)
        const radius = hit ? hit.radius * t.root.scale.x : t.radius
        base.local(local, center)
        const { x, y, z } = local
        const rad = radius / size
        if (z < .045 || z > 1.21 + rad || sign * x < -rad - .08 || abs(x) > .63 + rad) continue
        if (y - height > 1.04 + rad || y - height < -.22 - rad) continue
        const touches = t.item && !t.item.round ? boxGap(t, paw.pad) <= palm :
          paw.pad.distanceToSquared(center) < (radius + palm) ** 2
        const cost = hypot(x - .33 * sign, y - height - .78, z - .6) - rad +
          (hit?.part === 'paw' ? .24 : 0) - (other.held === t ? .16 : 0) - (touches ? .76 : 0)
        if (cost >= best || !clearLine(origin.x, origin.z, center.x, center.z)) continue
        candidate = t
        part = hit
        best = cost
        caught = touches && r.weight > .34
        low = clamp((.78 + height - y) * 2.7, 0, 1)
        const scoop = t.item?.round ? low : 0
        const spread = clamp(.75 * rad + .04, .19, .4) - .094 * scoop
        goal.set(sign * clamp(spread + sign * x, .205, .65), clamp(y + .11 * scoop, height + .29, height + 1),
          clamp(z - .77 * rad, .36, .77))
      }
    }
    if (!candidate && !other.held) {
      const p = paw.pad
      const gap = walls.postGap(p.x, p.y - origin.y, p.z)
      if (gap < .48 * size) {
        goal.set(sign * .26, height + .91, .8)
        if (gap <= palm && r.weight > .34 && pad.p.z > .24) {
          paw.fixed = true
          paw.anchor.copy(p)
        }
      }
    }
    if (candidate && caught) {
      if (candidate.doll && !held(candidate)) candidate.doll.leadSide = sign
      if (candidate.item && !held(candidate)) {
        candidate.heading = candidate.root.rotation.y - root.rotation.y
        candidate.thrown = false
      }
      paw.held = candidate
      paw.start.copy(pad.p)
      if (part && candidate.doll) {
        candidate.sleeping = false
        candidate.doll.catch()
        paw.attachment = new Attachment(candidate.doll, part, paw.pad)
      } else {
        paw.anchor.copy(paw.pad).sub(candidate.root.position)
        paw.anchor.y -= candidate.center
        paw.anchor.applyAxisAngle(up, -candidate.root.rotation.y)
      }
      awake.add(candidate)
    }
    return low
  }

  function separation(t: Target, root: Object3D) {
    return t.radius + (t.friend ? .642 : .56) * root.scale.x
  }

  // Compact props have just one rigid body. Each attached hand has its
  // own lever in that body, so even one paw can pick up a corner.
  function carryProp(t: Target, pos: XZ, facing: number, root: Group, body: RagBody, height: number, h: number) {
    const p = t.root.position, v = t.velocity
    const [x, z] = pos
    const gap = separation(t, root) - .132 * body.reach.windup * base.size
    const angle = facing + (t.heading ?? 0) - t.root.rotation.y
    const bearing = atan2(p.x - x, p.z - z)
    const orbit = bearing + clamp(atan2(sin(facing - bearing), cos(facing - bearing)), -.77, .77)
    t.root.rotation.y += atan2(sin(angle), cos(angle)) * (1 - exp(-14 * h))
    midpoint.setScalar(0)
    let count = 0
    for (const paw of hands) {
      if (paw.held !== t) continue
      midpoint.add(paw.pad).sub(axis.copy(paw.anchor).applyAxisAngle(up, t.root.rotation.y))
      count++
    }
    midpoint.divideScalar(count)
    const rest = (.84 + height + .17 * body.reach.windup) * base.size
    const blend = body.reach.grip * .38
    // A single load can roll between two palms. With a different
    // load in each hand there must be room for both through a turn.
    const side = separateHands() ? (hands[0].held === t ? -1 : 1) : 0
    const spread = side * (t.radius + .235 * base.size)
    const tx = lerp(x + gap * sin(orbit) + spread * cos(facing), midpoint.x, blend)
    const tz = lerp(z + gap * cos(orbit) - spread * sin(facing), midpoint.z, blend)
    const level = lerp(walls.support(x, z, root.scale.x) + rest, midpoint.y, blend) - t.center
    v.x += h * 36 * (36 * (tx - p.x) + 1.63 * (.96 * (x - root.position.x) / h - v.x))
    v.z += h * 36 * (36 * (tz - p.z) + 1.63 * (.96 * (z - root.position.z) / h - v.z))
    v.y += h * 36 * (36 * (level - p.y) - 1.61 * v.y)
    v.clampLength(0, 15)
    move(t, h)
    if (hypot(p.x - x, p.z - z) > gap + .58 * base.size || abs(level - p.y) > .85 * base.size || !clearLine(x, z, p.x, p.z)) {
      for (const paw of hands) if (paw.held === t) detach(paw)
    }
  }

  function aim(body: RagBody, root: Group, pos: XZ, facing: number, height: number, h: number) {
    const r = body.reach
    r.windup = clamp(r.windup + (winding ? 2.3 : -10) * h, 0, 1)
    r.weight = min(1, r.weight + 7.4 * h)
    let low = 0, load = 0
    strain.setScalar(0)
    for (let i = 0; i < 2; ++i) {
      const paw = hands[i]!, pad = body.arms[i]!.pad
      base.world(paw.pad, pad.p)
      base.world(paw.speed, pad.v, true)
      if (remotes) {
        // Remote bodies are authoritative. Only animate the local arms here.
        load = carrying ? .76 : 0
        r.palms[i]!.set((i ? 1 : -1) * .34, height + (carrying ? 1.12 : .89) + .12 * r.windup, .65)
      } else if (!paw.held && !paw.fixed) low = max(low, seek(paw, i, root, body, height))
    }
    const split = separateHands()
    for (let i = 0; i < 2; ++i) {
      const paw = hands[i]!, t = paw.held
      const goal = r.palms[i]!, arm = body.arms[i]!
      if (paw.fixed) {
        r.raise[i] = 0
        base.local(goal, paw.anchor)
        impulse.subVectors(goal, arm.pad.p)
        paw.slipping = impulse.lengthSq() > .38 ** 2 ? paw.slipping + h : 0
        if (paw.slipping > .12) detach(paw)
        else {
          // A narrow post supplies a stationary handhold. The player
          // feels the pull, but the post has no movable body to lift.
          impulse.multiplyScalar(265).addScaledVector(arm.pad.v, -10).clampLength(0, 64)
          arm.shoulder.v.addScaledVector(impulse, .42 * h)
          body.hips.v.addScaledVector(impulse, .24 * h)
          strain.z += clamp(impulse.z * .004, -.13, .13)
          strain.x += clamp(impulse.x * .004, -.12, .12)
          load = .2
        }
        continue
      }
      if (!t) {
        r.raise[i] = goal.y > height + 1.1 ? min(1, r.raise[i]! + h * 7) : max(0, r.raise[i]! - h * 5)
        continue
      }
      const partner = hands[1 - i]!
      const share = partner.held === t ? .5 : 1
      paw.age += h
      if (paw.attachment && t.doll) {
        const joint = paw.attachment
        const ankle = joint.part.part === 'foot'
        const chin = joint.part.part === 'head'
        const other = partner.held === t ? partner.attachment?.part : undefined
        joint.pull(t.doll, paw.pad, paw.speed, other, h, impulse, base, arm.s, paw.age)
        base.local(impulse, impulse, true)
        // Transmit the reaction back down the active chain. The shoulder
        // can yield, and the belly must still support the off-axis load.
        const weight = 1.55 * t.root.scale.x
        arm.pad.v.addScaledVector(impulse, -.18 * weight * arm.pad.inverse)
        arm.elbow.v.addScaledVector(impulse, -.13 * weight * arm.elbow.inverse)
        arm.shoulder.v.addScaledVector(impulse, -.43 * weight * arm.shoulder.inverse)
        body.hips.v.addScaledVector(impulse, -.26 * weight * body.hips.inverse)
        const raise = smoothstep(paw.age, .012, .33)
        const curl = smoothstep(paw.age, .14, .43)
        r.raise[i] = min(1, paw.age * 7.6)
        load = 1
        strain.x += clamp(impulse.x / h * -.006, -.23, .23)
        strain.y += clamp(impulse.x / h * -.007, -.21, .21)
        const heave = sin(raise * Math.PI)
        strain.z -= share * (chin ? .24 * raise + .31 * heave : .18 * raise + .22 * heave)
        base.local(local, joint.position)
        const spread = split ? .68 : ankle ? .36 : .31 + .055 * curl
        const level = split ? 1.33 : chin ? 1.87 : 1.62
        goal.set(arm.s * spread, height + level + .09 * r.windup, .66 - (chin ? .29 : .19) * curl - .1 * r.windup)
        goal.lerp(paw.start, 1 - raise).lerp(local, .19 + .65 * smoothstep(joint.error, .10, .34))
        paw.slipping = (joint.error > .395 && joint.gap > .16) || !clearLine(pos[0], pos[1], joint.position.x, joint.position.z)
          ? paw.slipping + h : 0
        if (paw.slipping > .1) detach(paw)
      } else {
        r.raise[i] = 0
        load = max(load, .34)
        point.copy(paw.anchor).applyAxisAngle(up, t.root.rotation.y).add(t.root.position)
        point.y += t.center
        base.local(local, point)
        goal.set(arm.s * (split ? .53 : .32), height + .84 + .15 * r.windup, .62 - .09 * r.windup).lerp(local, .49)
        goal.lerp(paw.start, 1 - smoothstep(paw.age, 0, .2))
      }
    }
    for (const paw of hands) {
      if (paw.held?.doll && paw.attachment) paw.attachment.apply(paw.held.doll)
    }
    const follow = 1 - exp(-16 * h)
    r.grip = load ? min(1, r.grip + 8 * h) : 0
    r.low += (low * r.weight * (1 - r.grip) - r.low) * follow
    r.load += (load - r.load) * follow
    if (!load) winding = false
    if (split) strain.multiplyScalar(.65)
    r.strain.lerp(strain, follow)
    for (const t of awake) if (t.item && held(t)) carryProp(t, pos, facing, root, body, height, h)
  }

  function step(root: Group, body: RagBody, pos: XZ, facing: number, height: number, h: number) {
    if (reaching) {
      base.set(root)
      aim(body, root, pos, facing, height, h)
    }
    coast(root, body, h)
    if (reaching) {
      // The arm solver runs in the incoming heading, after both
      // characters have advanced. Use that same frame for each palm.
      base.place(pos[0], walls.support(...pos, root.scale.x), pos[1], facing, root.scale.x)
      for (let i = 0; i < 2; ++i) {
        const paw = hands[i]!, contact = body.reach.contacts[i]!
        const t = paw.held, part = paw.attachment?.part
        if (!t) contact.radius = 0
        else if (part) {
          base.local(contact.center, part.center)
          contact.radius = part.radius * t.root.scale.x / base.size
        } else {
          point.copy(t.root.position)
          point.y += t.center
          base.local(contact.center, point)
          contact.radius = t.radius / base.size
        }
      }
    }
    // The little props never obstruct a route. Walking into a loose one
    // imparts the component of the player's speed along the contact normal.
    if (remotes) return reaching
    for (const t of props) {
      if (held(t) || t.lift > .85 || height > t.lift + .58) continue
      const p = t.root.position
      const x = p.x - pos[0], z = p.z - pos[1]
      const gap = t.radius + .405 * root.scale.x
      if (x * x + z * z > gap * gap) continue
      const d = max(.001, hypot(x, z))
      const speed = ((pos[0] - root.position.x) * x + (pos[1] - root.position.z) * z) / (h * d)
      const v = t.velocity
      const delta = max(0, speed * (t.item?.round ? 1.23 : .83) + 15 * (gap - d) - (v.x * x + v.z * z) / d)
      if (delta > 0) {
        v.x += x / d * delta
        v.z += z / d * delta
        awake.add(t)
      }
    }
    return !!awake.size || reaching
  }

  return {
    step, release, coast, reset, lieDown, strike,
    start() { reaching = true },
    network(online: boolean, holding = false) {
      if (online !== remotes) reset()
      remotes = online
      carrying = holding
    },
    charge() { winding = carrying || hands.some(paw => paw.held) },
    get reaching() { return reaching },
    get anchored() { return hands[0].fixed || hands[1].fixed },
    get holding() {
      const a = hands[0].held, b = hands[1].held
      return a && b && a !== b ? a.name + '和' + b.name : (a ?? b)?.name
    },
    get speed() {
      if (remotes && reaching) return carrying ? .48 : .8
      return hands.some(paw => paw.held?.friend) ? .61 : hands.some(paw => paw.held) ? .91 : 1
    },
    moving(root: Object3D) {
      const t = actors.get(root)
      return t && awake.has(t) ? t.doll : undefined
    },
    canStep(root: Object3D, x: number, z: number) {
      const dx = x - root.position.x, dz = z - root.position.z
      for (const paw of hands) {
        if (!paw.fixed) continue
        const u = x - paw.anchor.x, v = z - paw.anchor.z
        if (u * u + v * v > (1.02 * root.scale.x) ** 2 && dx * u + dz * v > 0) return false
      }
      for (const t of awake) {
        if (!held(t)) continue
        const p = t.root.position
        if (hypot(x - p.x, z - p.z) > separation(t, root) - .056) continue
        if (dx * (p.x - x) + dz * (p.z - z) <= 0) continue
        if (t.doll) {
          // Leave a clear lane for the front of a passenger, even if
          // the trunk is currently pitched up above the carrier.
          const ax = sin(root.rotation.y), az = cos(root.rotation.y)
          const reach = separation(t, root) - .055
          if (dx * ax + dz * az > 0) {
            // Measure the leading point from its own previous position.
            // A load already against a wall must still slide along it.
            point.copy(root.position)
            point.x += reach * ax
            point.z += reach * az
            if (!fits(t, point.x + dx, point.z + dz, point)) return false
          }
        }
        const ahead = .04 / hypot(dx, dz)
        if (!fits(t, p.x + dx * ahead, p.z + dz * ahead)) return false
      }
      return true
    },
  }
}
