import { MathUtils, Vector3 as V, type Group, type Vector2 } from 'three'
import { activeRig } from './activeRig'
import { Stride } from './stride'
import type { Friend } from './plush'
import type { RagBody } from './ragdoll'
import type { wallContact } from './wallContact'
import type { XZ } from './model'

export type Classmate = {
  root: Group
  puppet: { pads: V[], reset(): void }
  kind: Friend
  u: number
  v: number
  angle: number
  roaming: boolean
  aside: Vector2
  push: Vector2
}
type Mass = RagBody['hips']
type Walls = ReturnType<typeof wallContact>
const { sin, cos, max, min, hypot, abs } = Math
const { clamp, smoothstep } = MathUtils

// Positions and velocities in a RagBody use metres in its own, scaled
// heading frame. Do all inter-body contact work in world space.
export class Frame {
  private c = 1
  private s = 0
  private origin = new V()
  size = 1
  set(root: Group, lift = 0) {
    const { x, y, z } = root.position
    this.place(x, y - lift, z, root.rotation.y, root.scale.x)
  }
  place(x: number, y: number, z: number, heading: number, size: number) {
    this.c = cos(heading)
    this.s = sin(heading)
    this.size = size
    this.origin.set(x, y, z)
  }
  world(out: V, p: V, vector = false) {
    const { x, y, z } = p
    out.set(this.c * x + this.s * z, y, this.c * z - this.s * x).multiplyScalar(this.size)
    return vector ? out : out.add(this.origin)
  }
  local(out: V, p: V, vector = false) {
    out.copy(p)
    if (!vector) out.sub(this.origin)
    const { x, y, z } = out
    return out.set(this.c * x - this.s * z, y, this.c * z + this.s * x).multiplyScalar(1 / this.size)
  }
}

export type Part = 'head' | 'belly' | 'hip' | 'foot' | 'paw' | 'shoulder'
export type Contact = {
  part: Part
  mass: Mass
  radius: number
  side: number
  center: V
}

function contact(part: Part, mass: Mass, radius: number, side = 0): Contact {
  return { part, mass, radius, side, center: new V() }
}

const normal = new V(), delta = new V(), velocity = new V(), push = new V()
const spin = new V(), couple = new V(), from = new V(), speed = new V()
const support = new V(), cross = new V()

// One point in the material of a particular body segment per paw. Keeping
// the offset in that segment's axes lets the far end swing below the grip.
export class Attachment {
  readonly part: Contact
  private readonly local = new V()
  private readonly previous = new V()
  private readonly impulse = new V()
  private readonly lever = new V()
  private readonly turn = new V()
  private twist = 0
  private scoop = 0
  readonly position = new V()
  error = 0
  gap = 0

  constructor(target: Passenger, part: Contact, palm: V) {
    this.part = part
    const body = target.rig.body
    target.frame.local(this.previous, palm).sub(part.mass.p)
    this.local.set(this.previous.dot(body.right), this.previous.dot(body.up), this.previous.dot(body.forward))
    this.position.copy(palm)
  }

  // The force acts on the part that was touched. Give a small share to
  // the adjoining masses so a soft foot can lift a much heavier pelvis.
  pull(
    target: Passenger, palm: V, palmVelocity: V, partner: Contact | undefined,
    h: number, reaction: V, base: Frame, sign: number, age: number,
  ) {
    const share = partner ? .5 : 1
    const { frame, rig: { body } } = target
    const { part, local } = this
    const { mass } = part
    from.copy(body.right).multiplyScalar(local.x).addScaledVector(body.up, local.y).addScaledVector(body.forward, local.z)
    // The wrist rolls under the part as the forearm rises. A soft palm
    // cups the near surface, leaving the gripped part free to swivel.
    const roll = smoothstep(age, .02, .3)
    const foot = part.part === 'foot'
    const narrow = foot || part.part === 'paw'
    normal.set(sign * (narrow ? .54 : .89), part.part === 'head' ? -1.17 : -.78, -.76).normalize()
    base.world(normal, normal, true)
    frame.local(normal, normal, true).normalize().multiplyScalar(part.radius + .101)
    if (part.part === 'belly') normal.addScaledVector(body.up, .19)
    from.lerp(normal, roll * (part.part === 'belly' ? .58 : narrow ? .72 : .84))
    // Squash the mitt on the surface. If the weight rolls between
    // two hands let each contact slide a little under shear.
    const belly = part.part === 'belly' ? .222 : 0
    frame.local(normal, palm).sub(mass.p).addScaledVector(body.up, -belly)
    const distance = normal.length()
    const radius = part.radius + .114
    if (distance > 1e-4) {
      normal.multiplyScalar(radius / distance)
      from.addScaledVector(body.up, -belly)
      from.lerp(normal, roll * .38 * smoothstep(from.distanceTo(normal), .095, .36))
      from.clampLength(radius - .066, radius)
      from.addScaledVector(body.up, belly)
    }
    // When both ankles roll across the forearms, distribute the support
    // across them. The original ankle still determines stretch and slip.
    if (foot && partner?.part === 'foot' && partner.side !== part.side) {
      const across = base.local(delta, frame.world(delta, body.right, true), true).x
      const slide = 1 - smoothstep(across * sign * (part.side ? 1 : -1), -.45, .5)
      from.addScaledVector(delta.subVectors(partner.mass.p, mass.p), slide)
    }
    this.position.addVectors(mass.p, from)
    frame.local(delta, palm).sub(this.position)
    frame.world(this.position, this.position)
    this.error = delta.length()
    frame.local(velocity, palmVelocity, true).sub(mass.v)
    velocity.addScaledVector(speed.subVectors(this.previous, from).clampLength(0, h * 10), 1 / h)
    this.previous.copy(from)
    // The two hands share one lifting effort. At the catch the second
    // hand can still be on its way, so neither requires a partner.
    push.copy(delta).multiplyScalar(1380).addScaledVector(velocity, 31)
    this.gap = max(0, distance - radius - .015)
    push.addScaledVector(normal, 1100 * this.gap / radius)
    push.y += 21.6
    push.clampLength(0, 130).multiplyScalar(share * h)
    frame.world(reaction, push, true)
    this.impulse.copy(push).multiplyScalar(body.mass)
    this.lever.copy(from).multiplyScalar(.42 - .34 * roll)
    this.balance(target, base, palm, palmVelocity, share, age, h, reaction)
  }

  private rotateTrunk = false
  private upperInverse = 0

  private balance(target: Passenger, base: Frame, palm: V, palmVelocity: V, share: number, age: number, h: number, reaction: V) {
    const { frame, rig: { body }, leadSide } = target
    const { hips: hip, skull: head } = body
    const { part } = this.part
    const gain = part === 'foot' ? 1 : part === 'hip' ? .6 : 0
    const height = base.local(delta, palm).y
    const lever = smoothstep(height, .78, 1.32)
    cross.subVectors(head.p, hip.p)
    speed.subVectors(head.v, hip.v)
    this.turn.setScalar(0)
    this.twist = 0

    if (gain > 0) {
      // A loose neck may still be swinging back as the shoulders pass
      // the hips. Combine the skull and shoulder axes on the same scale.
      const left = body.arms[0]!.shoulder, right = body.arms[1]!.shoulder
      cross.lerp(from.addVectors(left.p, right.p).multiplyScalar(.5).sub(hip.p).multiplyScalar(1.8), .5)
      speed.lerp(from.addVectors(left.v, right.v).multiplyScalar(.5).sub(hip.v).multiplyScalar(1.8), .5)
      // The first hand to make contact leads the turn. As the head
      // clears the hips, the forearms roll the weight to that side.
      const lift = clamp(palmVelocity.y / base.size, 0, 5)
      this.scoop += (lift - this.scoop) * (1 - Math.exp(-h * (lift > this.scoop ? 12 : 5.1)))
      const swivel = gain * smoothstep(cross.y, .18, .83) * smoothstep(age, .15, .28)
      normal.set(-1 + .92 * swivel, -leadSide * 1.1 * swivel, -leadSide * .42 * swivel)
      base.world(normal, normal, true)
      frame.local(normal, normal, true).normalize()
      support.crossVectors(normal, cross).normalize()

      // Fade the lifting torque once the trunk passes over the wrists.
      // Brake angular velocity and tip without locking the far end.
      const over = -base.local(delta, frame.world(delta, cross, true), true).z
      const effort = min(13, this.scoop * 7.2) * (1 - smoothstep(over, .32, .83)) * (1 - smoothstep(age, .63, .98))
      const torque = clamp(44 * (effort - speed.dot(support)), -205, 385)
      this.turn.copy(support).multiplyScalar(gain * torque * lever)
      normal.set(0, 1, 0).addScaledVector(cross, -cross.y / max(.001, cross.lengthSq())).normalize()
      const bend = clamp(288 * (.46 - cross.y) - 23 * speed.dot(normal), -280, 235)
      this.turn.addScaledVector(normal, gain * lever * bend * smoothstep(age, .24, .38))

      // Counter the twist transmitted up the legs. One remaining hand
      // can still slow the roll but offers little sideways support.
      const rate = delta.subVectors(right.v, left.v).dot(body.forward)
      const stress = clamp(20 * rate - 160 * body.right.y, -320, 320)
      const single = share === 1
      this.twist = share * h * gain * lever * stress * (single ? .6 : 1) / (right.inverse + left.inverse)
      const offset = base.local(delta, frame.world(delta, hip.p)).x
      const lateral = base.local(delta, frame.world(delta, hip.v, true), true).x
      const brake = smoothstep(age, .30, .54) * smoothstep(height, .81, 1.25)
      const force = clamp(-315 * offset - 22 * lateral, -140, 140) * (single ? .04 : 1)
      base.world(delta, delta.set(force, 0, 0), true).multiplyScalar(share * brake * h)
      reaction.add(delta)
      this.impulse.addScaledVector(frame.local(delta, delta, true), body.mass)
    } else if (part === 'head') {
      // Roll the wrists up under the chin. The hips and feet hang free.
      base.world(normal, normal.set(-1, 0, 0), true)
      frame.local(normal, normal, true).normalize()
      support.crossVectors(normal, cross).normalize()
      const work = smoothstep(height, 1.19, 1.55)
      const wrist = clamp(94 * (cross.y - .68) - 8 * speed.dot(support), -20, 75)
      this.turn.copy(support).multiplyScalar(work * wrist * (1 - smoothstep(age, .65, 1.1)))
    }
    this.turn.addScaledVector(speed, -4.4)
    // A lift by the legs rotates the shoulder girdle as well as the
    // skull. Driving only the skull spends the turn at the neck stop.
    // Use the effective mass of the three driven points for the couple.
    this.rotateTrunk = gain > 0
    const upperMass = 1 / head.inverse + (this.rotateTrunk
      ? 1 / body.arms[0]!.shoulder.inverse + 1 / body.arms[1]!.shoulder.inverse : 0)
    this.upperInverse = 1 / upperMass
    // The shoulders sit closer to the hip. Give their shorter lever
    // less drive so a relaxed neck can settle over the wrists.
    const drive = this.rotateTrunk ? .88 : 1
    this.turn.multiplyScalar(drive * share * h / (this.upperInverse + hip.inverse))
  }

  apply(target: Passenger) {
    const { part } = this, { mass } = part
    const body = target.rig.body
    push.copy(this.impulse)
    const hips = body.hips
    hips.v.addScaledVector(this.turn, -hips.inverse)
    const left = body.arms[0]!.shoulder, right = body.arms[1]!.shoulder
    body.skull.v.addScaledVector(this.turn, this.upperInverse)
    if (this.rotateTrunk) {
      left.v.addScaledVector(this.turn, this.upperInverse)
      right.v.addScaledVector(this.turn, this.upperInverse)
    }
    const limb = part.part === 'foot' || part.part === 'paw'
    const direct = limb ? .07 : part.part === 'belly' ? .59 : .84
    mass.v.addScaledVector(push, direct * mass.inverse)
    if (part.part === 'foot' || part.part === 'hip') hips.v.addScaledVector(push, (1 - direct) * hips.inverse)
    else if (part.part === 'paw') {
      body.arms[part.side]!.elbow.v.addScaledVector(push, .12 * body.arms[part.side]!.elbow.inverse)
      const shoulder = body.arms[part.side]!.shoulder
      shoulder.v.addScaledVector(push, .81 * shoulder.inverse)
    } else {
      left.v.addScaledVector(push, .5 * (1 - direct) * left.inverse)
      right.v.addScaledVector(push, .5 * (1 - direct) * right.inverse)
    }

    // A pair of opposite impulses across the shoulder line and spine
    // carries the off-centre torque without adding linear momentum.
    spin.crossVectors(this.lever, push)
    couple.crossVectors(spin, body.up).multiplyScalar(1 / .534)
    hips.v.addScaledVector(couple, -hips.inverse)
    left.v.addScaledVector(couple, .5 * left.inverse)
    right.v.addScaledVector(couple, .5 * right.inverse)
    const yaw = this.twist + spin.dot(body.up) / max(.5, left.p.distanceTo(right.p))
    left.v.addScaledVector(body.forward, yaw * left.inverse)
    right.v.addScaledVector(body.forward, -yaw * right.inverse)
  }
}

// Only students involved in an interaction need a second active simulation.
// Their original walking skeleton and shadow stay attached to the same root.
export class Passenger {
  readonly rig: ReturnType<typeof activeRig>
  readonly frame = new Frame()
  readonly parts: Contact[]
  readonly contacts = [new V(), new V(), new V()] as const
  readonly friend: Classmate
  readonly motion = new Stride()
  leadSide = 1
  private readonly pos: XZ = [0, 0]
  private readonly fits: (x: number, z: number) => boolean
  private readonly support: Walls['support']
  private readonly stance = new V()
  private braced = false
  private stagger = 0
  private readonly stumble = new V()
  private time = 0
  private rest = 0
  private recovering = false
  lift = 0

  constructor(friend: Classmate, fits: (x: number, z: number) => boolean, support: Walls['support']) {
    const { root, kind, puppet } = friend
    this.friend = friend
    this.fits = fits
    this.support = support
    this.motion.reset(root.rotation.y, kind)
    this.rig = activeRig(root, kind, puppet.pads)
    const { body } = this.rig
    this.parts = [
      contact('head', body.skull, .452),
      contact('belly', body.hips, .44),
      contact('hip', body.hips, .374),
      ...body.arms.flatMap((a, i) => [
        contact('shoulder', a.shoulder, .236, i),
        contact('foot', a.foot, .202, i),
        contact('paw', a.pad, .174, i),
      ]),
    ]
    this.update()
  }

  update() {
    this.frame.set(this.friend.root, this.lift)
    for (const p of this.parts) {
      p.center.copy(p.mass.p)
      if (p.part === 'belly') p.center.addScaledVector(this.rig.body.up, .222)
      this.frame.world(p.center, p.center)
    }
  }

  catch(standing = true) {
    const { body } = this.rig
    this.stagger = 0
    if (standing && (!body.passenger || (this.recovering && body.up.y > .8))) {
      this.braced = true
      this.frame.world(this.stance, body.hips.p)
    }
    this.rest = 0
    this.recovering = false
    this.rig.passive(true)
  }

  // A light strike moves the stance before the feet catch up. A second
  // blow during that step, or a hard impact, takes away the support.
  hit(contact: Contact, impulse: V) {
    const { body } = this.rig
    const { hips, skull, arms } = body
    const head = contact.part === 'head'
    const foot = contact.part === 'foot'
    if (!body.passenger && !this.stagger && impulse.length() * (head ? 1.1 : 1) < 3.16) {
      this.stagger = .54
      this.stumble.copy(impulse).setY(0).multiplyScalar(.59)
    } else {
      this.catch(false)
      this.braced = false
    }
    this.frame.local(delta, impulse, true)
    // Impulse at the touched part plus a couple around the centre of
    // mass. A low kick pulls the legs out, a high hit tips the head back.
    const lever = clamp((contact.mass.p.y - hips.p.y - .27) * 1.35, -.95, .94)
    normal.copy(delta).setY(0).normalize()
    spin.crossVectors(body.up, normal).multiplyScalar(lever * min(5.4, delta.length()))
    for (const m of body.masses) {
      from.subVectors(m.p, hips.p).addScaledVector(body.up, -.34)
      couple.crossVectors(spin, from)
      m.v.add(delta).add(couple)
    }
    contact.mass.v.addScaledVector(delta, min(1.78, 2.85 * contact.mass.inverse))
    if (foot) hips.v.addScaledVector(delta, .51)
    if (head || this.stagger) skull.v.addScaledVector(delta, this.stagger ? 1.53 : .21)
    for (const a of arms) a.elbow.v.x += a.s * .68
  }

  // A conscious student can resist only through a planted foot. Push
  // back towards the stance, keep the spine upright and brace the arms.
  // Once tipped or lifted, the same joints as a prone grab go slack.
  private brace(h: number) {
    const { body } = this.rig
    const { hips, skull, arms } = body
    const low = min(arms[0]!.foot.p.y, arms[1]!.foot.p.y)
    const support = (1 - smoothstep(low, .145, .315)) *
      (1 - smoothstep(hips.p.y, .565, .87)) * smoothstep(body.up.y, .53, .86)
    if (!support) {
      this.braced = false
      return
    }
    this.frame.local(from, this.stance)
    push.subVectors(from, hips.p).multiplyScalar(310).addScaledVector(hips.v, -18)
    push.clampLength(0, 72)
    hips.v.addScaledVector(push, h * support)
    push.subVectors(hips.p, skull.p)
    push.y = 0
    push.multiplyScalar(114).addScaledVector(speed.subVectors(hips.v, skull.v), -8)
    skull.v.addScaledVector(push, h * support)
    hips.v.addScaledVector(push, -h * support * hips.inverse / skull.inverse)
    for (const a of arms) {
      delta.copy(from).addScaledVector(body.right, a.s * .245)
      delta.y = a.foot.radius
      delta.sub(a.foot.p).clampLength(0, .35)
      a.foot.v.addScaledVector(delta, 530 * h * support).multiplyScalar(1 - 32 * h * support)
      delta.copy(a.shoulder.p).addScaledVector(body.forward, .39).addScaledVector(body.right, a.s * .125)
      delta.y -= .22
      a.pad.motor(delta, a.shoulder.v, 20, .62, h * support)
    }
  }

  // If a turn leaves the load low behind the neck, the forearms need
  // to lift it clear before they can drive it forward. Only while held.
  supportLoad(base: Frame, windup: number, h: number) {
    const { frame, rig: { body } } = this
    const pos = base.local(delta, frame.world(delta, body.hips.p))
    if (pos.z >= .42 || pos.y <= .65) return
    const scoop = (1 - smoothstep(pos.z, -.53, .42)) * smoothstep(windup, .03, .56)
    const brace = (1 - smoothstep(pos.z, -.33, .17)) * (1 - smoothstep(pos.y, 1.74, 2.08))
    const weight = max(scoop, 1.4 * brace) * smoothstep(pos.y, .65, 1.04)
    if (!weight) return
    const v = base.local(speed, frame.world(speed, body.hips.v, true), true)
    const high = smoothstep(pos.y, 1.15, 2.35)
    const rise = clamp(140 * (2.45 - pos.y) - 14 * v.y, 0, 100)
    const front = clamp(90 * (.55 - pos.z) - 13 * v.z, 0, 115)
    const side = 22 * Math.sign(pos.x) * (1 - high) - 8 * v.x
    base.world(push, push.set(side, rise, front * (.22 + .78 * high)), true)
    frame.local(push, push, true).multiplyScalar(weight * h)
    for (const m of body.masses) m.v.add(push)
  }

  throw(facing: number, power: number, base: Frame) {
    this.braced = false
    const angle = facing - this.friend.root.rotation.y
    const c = cos(angle), s = sin(angle)
    const { frame, rig: { body } } = this
    // Absorb some of the incoming centre-of-mass velocity, particularly
    // after a reversal. A common impulse preserves relative joint motion.
    velocity.setScalar(0)
    for (const m of body.masses) velocity.addScaledVector(m.v, 1 / m.inverse)
    velocity.multiplyScalar(frame.size / body.mass)
    const forward = velocity.x * s + velocity.z * c
    const side = velocity.x * c - velocity.z * s
    const pos = base.local(delta, frame.world(delta, body.hips.p))
    const behind = (1 - smoothstep(pos.z, -.56, .25)) * (1 - smoothstep(pos.y, 1.5, 2.4))
    const boost = clamp(-forward * .82, -3.5, 8)
    const up = 2.2 + (3.1 + behind * 3.1) * power + clamp(-velocity.y * .74, -3, 4)
    const out = (clamp(-side * .5, -4, 4) + Math.sign(pos.x) * 3.5 * behind * power) / frame.size
    for (const m of body.masses) {
      const lever = m.p.y - body.hips.p.y
      const impulse = ((6.25 + 1.7 * lever) * power + boost) / frame.size
      m.v.x += impulse * s + out * c
      m.v.z += impulse * c - out * s
      m.v.y += up / frame.size
    }
  }

  // Contact survives release. A load can roll over the player's head,
  // rest on it or slide along the front before touching the ground.
  collide(player: RagBody, base: Frame, h: number) {
    if (this.recovering) return
    for (const other of [player.skull, player.nose, player.hips, player.arms[0]!.shoulder, player.arms[1]!.shoulder]) {
      from.copy(other.p)
      if (other === player.hips) from.addScaledVector(player.up, .19)
      base.world(from, from)
      base.world(speed, other.v, true)
      const radius = (other === player.hips ? .422 : other === player.nose ? .128 : other.radius) * base.size
      for (const p of this.parts) {
        if (p.part === 'hip') continue
        normal.subVectors(p.center, from)
        const gap = radius + p.radius * this.frame.size - .033
        if (normal.lengthSq() >= gap * gap) continue
        const distance = max(.001, normal.length())
        normal.multiplyScalar(1 / distance)
        this.frame.world(velocity, p.mass.v, true).sub(speed)
        const closing = velocity.dot(normal)
        const force = clamp(5200 * (gap - distance) - 66 * closing, 0, 420)
        velocity.addScaledVector(normal, -closing).multiplyScalar(-12).clampLength(0, .43 * force)
        push.copy(normal).multiplyScalar(force).add(velocity).multiplyScalar(h)
        p.mass.v.add(this.frame.local(delta, push, true))
        other.v.addScaledVector(base.local(delta, push, true), -.125 * other.inverse / p.mass.inverse)
      }
    }
  }

  // Both hands can catch different things. Resolve contacts between
  // those loads in world space, sharing each impulse by inverse mass.
  avoid(center: V, radius: number, v: V, h: number, inverse = .63, other?: Frame) {
    for (const p of this.parts) {
      if (p.part === 'hip') continue
      const rest = p.radius * this.frame.size + radius - .03
      normal.subVectors(p.center, center)
      const d = normal.lengthSq()
      if (!d || d >= rest * rest) continue
      const distance = Math.sqrt(d)
      normal.multiplyScalar(1 / distance)
      this.frame.world(velocity, p.mass.v, true)
      if (other) velocity.sub(other.world(speed, v, true))
      else velocity.sub(v)
      const force = clamp(2400 * (rest - distance) - 56 * velocity.dot(normal), 0, 340)
      push.copy(normal).multiplyScalar(h * force / (inverse + p.mass.inverse))
      p.mass.v.addScaledVector(this.frame.local(delta, push, true), p.mass.inverse)
      v.addScaledVector(other ? other.local(delta, push, true) : push, -inverse)
    }
  }

  separate(other: Passenger, h: number) {
    for (const p of other.parts) {
      if (p.part !== 'hip') this.avoid(p.center, p.radius * other.frame.size, p.mass.v, h, p.mass.inverse, other.frame)
    }
  }

  step(walls: Walls, held: boolean, h: number) {
    const { root } = this.friend
    const { body } = this.rig
    const p = root.position
    if (this.braced && !held) {
      // A brief tug before the feet leave the floor need not topple a walker.
      if (body.up.y > .86 && body.hips.p.y < .61 && body.hips.v.lengthSq() < 3) return true
      this.braced = false
    }
    if (this.braced) this.brace(h)
    this.pos[0] = p.x
    this.pos[1] = p.z
    if (this.stagger) {
      this.stagger = max(0, this.stagger - h)
      const x = p.x + h * this.stumble.x, z = p.z + h * this.stumble.z
      if (this.fits(x, z)) {
        this.pos[0] = x
        this.pos[1] = z
      }
      this.stumble.multiplyScalar(Math.exp(-10 * h))
    } else this.rig.carry(this.pos, root.rotation.y, h, this.fits)
    const [x, z] = this.pos
    const dx = x - p.x, dz = z - p.z
    const ground = this.support(x, z, root.scale.x)
    walls.prepare(body, x, z, root.rotation.y, root.scale.x, ground)
    this.time += h
    const d = hypot(dx, dz)
    this.rig.advance(d / root.scale.x, h, d ? Math.atan2(dx, dz) - root.rotation.y : 0, this.motion, this.time, false, false)
    let clearance = Infinity
    for (const m of body.masses) clearance = min(clearance, m.p.y - m.radius)
    // A resting contact may leave a few nanometres of solver residue.
    // Snap only that noise to ground, including the contact shadow.
    this.lift = clearance > 1e-6 ? clearance * root.scale.x : 0
    p.set(x, ground + this.lift, z)
    this.update()
    if (this.stagger) return false
    if (!held && !this.recovering) {
      const settled = this.lift < .01 && body.hips.v.length() < 2 && abs(body.skull.v.y) < 2
      this.rest = settled ? this.rest + h : 0
      if (this.rest > .25) {
        const friction = Math.exp(-18 * h)
        for (const m of body.masses) m.v.multiplyScalar(friction)
      }
      if (this.rest > 2.6) {
        this.recovering = true
        this.rig.passive(false)
      }
    }
    return !this.rig.query().down
  }

  skin(still: boolean) {
    const clearance = this.lift / this.frame.size
    this.rig.skin(still, clearance)
    const { skull, arms } = this.rig.body
    this.contacts[0].copy(skull.p)
    this.contacts[1].copy(arms[0]!.pad.p)
    this.contacts[2].copy(arms[1]!.pad.p)
    for (const p of this.contacts) p.y -= clearance
  }

  restore() {
    const { friend } = this
    const p = friend.root.position
    p.y = this.support(p.x, p.z, friend.root.scale.x)
    friend.u = p.x
    friend.v = p.z
    friend.angle = friend.root.rotation.y
    friend.roaming = false
    friend.aside.set(0, 0)
    friend.push.set(0, 0)
    this.rig.restore()
    friend.puppet.reset()
  }
}
