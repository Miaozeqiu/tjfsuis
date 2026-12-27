import { MathUtils, Vector3 } from 'three'
import type { RagBody } from './ragdoll'
import { takeoff, touchdown } from './stridePoses'

export type Attack = 'punch' | 'kick' | 'headbutt'
export type Strike = Attack | 'heavy' | 'dropkick'

// Seconds in the fixed-step simulation. The contact window limits when
// a real joint can hit. Reaching the end of the wind-up never scores a hit.
const moves = {
  punch:    { wind: .077, extend: .157, close: .222, end: .392, step: .107, force: 2.26, lift: .62 },
  heavy:    { wind: .135, extend: .244, close: .336, end: .697, step: .304, force: 5.63, lift: 3.18 },
  kick:     { wind: .116, extend: .205, close: .315, end: .558, step: .169, force: 3.27, lift: 1.16 },
  dropkick: { wind: .073, extend: .166, close: .416, end: .657, step: .724, force: 6.48, lift: 2.63 },
  headbutt: { wind: .146, extend: .241, close: .357, end: .686, step: .094, force: 4.16, lift: 1.51 },
}
const { smoothstep, lerp, clamp } = MathUtils
const { min, max } = Math

// Effort, twist and weight transfer drive the existing springs. Only
// the attacking limb gets a reach target, never a locked world transform.
export class Combat {
  move?: Strike
  side = -1
  elapsed = 0
  landed = false
  private queued = false
  private nextHand = -1
  private nextFoot = 1
  private recoil = 0
  private load = 0
  private extend = 0
  weight = 0
  pitch = 0
  twist = 0
  roll = 0
  dip = 0
  nod = 0
  lean = 0
  private readonly toe = new Vector3()

  start(move: Strike, jumpTime = 0) {
    if (this.move) {
      // A second tap can land during wind-up. Ignore duplicates in the same
      // simulation step and keep just one follow-up. Input filters key repeat.
      if (move !== 'punch' || this.move !== 'punch' || !this.elapsed || this.queued) return false
      this.queued = true
      return true
    }
    this.move = move
    this.elapsed = move === 'dropkick' ? min(0, jumpTime - takeoff + .045) : 0
    if (move === 'punch' || move === 'heavy') {
      this.side = this.nextHand
      this.nextHand *= -1
    } else if (move === 'kick' || move === 'dropkick') {
      this.side = this.nextFoot
      this.nextFoot *= -1
    }
    return true
  }

  cancel() {
    this.move = undefined
    this.landed = this.queued = false
    this.elapsed = this.recoil = this.weight = this.extend = this.load = 0
    this.pitch = this.twist = this.roll = this.dip = this.nod = this.lean = 0
  }

  get active() {
    if (!this.move || this.landed || this.weight < .35) return false
    const m = moves[this.move]
    return this.elapsed > m.wind + (this.move === 'headbutt' ? .093 : .012) && this.elapsed < m.close
  }

  // Integrate a short push through the same wall sweep as normal travel.
  lunge(h: number) {
    if (!this.move || this.landed) return 0
    const { wind, close, step } = moves[this.move]
    return step * (smoothstep(this.elapsed + h, wind * .55, close) - smoothstep(this.elapsed, wind * .55, close))
  }

  advance(h: number, jumpTime: number) {
    const move = this.move
    if (!move) return
    const { wind, extend, close, end } = moves[move]
    this.elapsed += h
    const t = this.elapsed
    if (move === 'dropkick' && jumpTime >= touchdown.jump + .045) {
      this.cancel()
      return
    }
    if (t >= end || (this.queued && t > .313)) {
      const repeat = this.queued
      this.cancel()
      if (repeat) this.start('punch')
      return
    }
    const flying = move === 'dropkick'
    const landing = flying ? 1 - smoothstep(jumpTime, touchdown.jump - .115, touchdown.jump + .028) : 1
    const drive = smoothstep(t, wind * .73, extend)
    const settle = 1 - smoothstep(t, close - .015, end - .04)
    this.weight = smoothstep(t, 0, wind * .72) * settle * landing
    this.load = this.weight * (1 - drive)
    this.extend = this.weight * drive
    this.recoil *= Math.exp(-h * 12)
    const a = this.load, b = this.extend, r = this.recoil, s = this.side
    if (move === 'headbutt') {
      this.pitch = -.35 * a + .82 * b - .74 * r
      this.nod = -.39 * a + 1.18 * b - .33 * r
      this.dip = .049 * a + .077 * b
      this.lean = -.04 * a + .101 * b
    } else if (move === 'kick' || flying) {
      this.pitch = .18 * a - (flying ? 1.39 : .52) * b + .14 * r
      this.nod = .18 * a - (flying ? .72 : .16) * b
      this.twist = s * (.22 * a - (flying ? .08 : .367) * b)
      this.roll = s * (flying ? .081 : .188) * this.weight
      this.dip = .053 * a + .014 * b
      this.lean = (flying ? .113 : .135) * b
    } else {
      const heavy = move === 'heavy'
      this.pitch = -.13 * a + (heavy ? .22 : .30) * b - .31 * r
      this.nod = -.12 * a + (heavy ? -.22 : .15) * b
      this.twist = s * ((heavy ? .84 : .46) * a - (heavy ? .99 : .65) * b + .33 * r)
      this.roll = s * (-.17 * a + (heavy ? .26 : .14) * b)
      this.dip = (heavy ? .124 : .051) * a - .026 * b
      this.lean = -.032 * a + .068 * b
    }
  }

  // Targets relative to each moving shoulder. Let the opposite elbow
  // trail behind the turn, and the wrist fold back after contact.
  arm(goal: Vector3, side: number) {
    const b = this.extend, a = this.load
    if (this.move === 'punch' || this.move === 'heavy') {
      const heavy = this.move === 'heavy'
      if (side === this.side) {
        goal.set(side * (.23 * a - .126 * b), -.31 * a + (heavy ? .244 : .125) * b,
          -.34 * a + .704 * b - .17 * this.recoil)
        return 1.32 * this.weight
      }
      goal.set(side * .18, -.42, .395 * a - .4 * b)
    } else if (this.move === 'headbutt') {
      goal.set(side * .194, -.397, .394 * a - .52 * b)
    } else {
      goal.set(side * (.24 + .14 * b), -.38 + .3 * b, (side === this.side ? -.45 : .4) *
        (this.move === 'dropkick' && side !== this.side ? 1 - 2 * b : 1))
    }
    return .68 * this.weight
  }

  foot(goal: Vector3, hips: Vector3, side: number) {
    if (this.move === 'kick' && side !== this.side) {
      goal.y = lerp(goal.y, .135, this.weight)
      goal.z -= this.weight * .064
    }
    if (!this.kicking(side)) return
    const flying = this.move === 'dropkick'
    const b = this.extend
    this.toe.set(side * (flying ? .219 : .245), -.17 + (flying ? .19 : .154) * b,
      lerp(.09, flying && side !== this.side ? .374 : .434, b)).add(hips)
    this.toe.y = max(.135, this.toe.y)
    goal.lerp(this.toe, this.weight)
  }

  kicking(side: number) {
    return this.move === 'dropkick' || (this.move === 'kick' && side === this.side)
  }

  toeLift(side: number) {
    return this.kicking(side) ? this.extend : 0
  }

  impact(body: RagBody, speed: number) {
    const move = moves[this.move!]
    const power = clamp(.85 + speed * .026, .85, 1.2)
    this.landed = true
    this.recoil = 1
    const recoil = move.force * power
    body.hips.v.z -= recoil * .16
    body.skull.v.z -= recoil * (this.move === 'headbutt' ? .86 : .12)
    const arm = body.arms[this.side > 0 ? 1 : 0]!
    if (this.move === 'punch' || this.move === 'heavy') {
      arm.pad.v.z -= recoil * 1.42
      arm.elbow.v.z -= recoil * .75
      arm.shoulder.v.z -= recoil * .54
    }
    return { force: recoil, lift: move.lift * power }
  }
}
