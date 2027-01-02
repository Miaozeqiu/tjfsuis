import { weapons } from './arsenal'
import { ViewPunch, type KickProfile } from './viewPunch'

export const belt = ['AK-47', '沙漠之鹰', '蝴蝶刀'] as const
// The classic labels are stable slot keys for local uploads and skins.
// A wire ID identifies the actual attachment. They are not interchangeable.
export const gearSlots = [...belt, '投掷物'] as const
export type Item = (typeof gearSlots)[number]
export type Handling = Item | 'alternate' | 'next' | 'previous' | 'reload' | 'quiet' | 'crouch'
const localMotions = {
  idle: '待机',
  draw: '取出',
  inspect: '检视',
  reload: '换匣',
  walk: '静步',
  run: '跑动',
  crouch: '蹲姿',
  jump: '跳跃',
  land: '落地',
  holster: '收起',
} as const
// A firing take also needs weapon data, event markers and attachment
// points. A separately imported animation is only a pose, never a trigger.
export const motions = {
  ...localMotions,
  shoot: '开火',
  slash: '轻击',
  stab: '重击',
  prime: '准备投掷',
  throw: '投掷',
  silence: '消音器',
  cock: '预压扳机',
} as const
export type Motion = keyof typeof motions
export type LocalMotion = keyof typeof localMotions
export const motionIds = Object.keys(localMotions) as LocalMotion[]
export type FireProfile = {
  capacity: number
  interval: number
  automatic: boolean
  reloadAt: number[]
  recoil?: KickProfile
}
export type Magazine = FireProfile & { rounds: number }
export const lowAmmo = (rounds: number, capacity: number) => rounds <= Math.ceil(capacity / 5)
export type Shot = { dry: boolean; low: boolean; alternate?: boolean }
export const armSlot = (item: Item) => `手臂/${item}` as const
export type ModelSlot = Item | ReturnType<typeof armSlot>
export const modelSlots = [...belt, ...belt.map(armSlot)]
export type Swing = { heavy: boolean; hit: boolean; reach: number; contactAt: number }
export type Markers = { loop?: [number, number]; lock?: number; draw?: number; fix?: number }
export type Inspection = {
  weights: number[]
  enter: number
  cancel: number
  restart: number
  offset: number
  draw?: number
  recover?: number
  reload?: number
}
type Outgoing = {
  motion?: Motion
  variant: number
  seconds: number
  duration: number
  age: number
  linear: boolean
  frozen?: boolean
}
export type Timing = Partial<Record<Motion, number>> & {
  markers?: Partial<Record<Motion, Markers[]>>
  inspectBase?: number
  inspection?: Inspection
}
export type Variants = Partial<Record<Motion, number[]>>
export type PreviewClip = { motion: Motion; variant: number; duration: number; label: string }
const { max, min, hypot } = Math
export const unit = 0.0254

// Treat sums such as ten 100 ms ticks as the exact one-second edge.
const clockTolerance = 1e-8
// The last moving hammer key in prepare_shoot_revolver is frame 9.
const cockTime = 9 / 30
const looped = new Set<Motion>(['idle', 'walk', 'run', 'crouch'])

// This clock only selects clips that exist on the active model. There are
// no default clip lengths or procedurally generated poses.
export class Strafe {
  tracks = new Map<Item, Timing>()
  variants = new Map<Item, Variants>()
  sequence = new Map<Item, Timing>()
  magazines = new Map<Item, Magazine>()
  equipped = [0, 1, 2]
  reserves = new Map<number, Magazine>()
  recharge = new Map<number, number>()
  unsilenced = new Set<number>()
  bursts = new Set<number>()
  scope = 0
  cue?: 'zoom' | 'unzoom' | 'burst'
  private burstLeft = 0
  private cadence = 0
  private resumeScope = 0
  private shellLoaded = false
  private thrown = false
  get slot() {
    return gearSlots.indexOf(this.item)
  }
  get weaponId() {
    return this.equipped[this.slot] ?? 0
  }
  get spec() {
    return weapons[this.weaponId]!
  }
  get throwable() {
    return this.spec.slot === 3
  }
  get canAltFire() {
    return this.melee || this.throwable || !!this.spec.altInterval
  }
  get zoom() {
    return this.scope ? (this.spec.scope?.[this.scope - 1] ?? 90) / 90 : 1
  }
  get cyclingBolt() {
    return this.cadence > clockTolerance && !!this.spec.bolt
  }
  get alternate() {
    if (this.spec.scope) return this.scope === this.spec.scope.length ? '关镜' : '开镜'
    if (this.spec.burst)
      return this.bursts.has(this.weaponId) ? (this.spec.automatic ? '自动' : '单发') : '三连发'
    if (this.tracks.get(this.item)?.silence)
      return this.unsilenced.has(this.weaponId) ? '安装消音器' : '拆下消音器'
    if (this.throwable) return '低抛'
    if (this.spec.altInterval) return '速射'
    return undefined
  }
  get cooldownLeft() {
    if (!this.spec.charge) return 0
    const since = this.recharge.get(this.spec.slot)
    return since ? Math.max(0, Math.ceil((since - performance.now()) / 1000)) : 0
  }
  refillAll() {
    this.recharge.clear()
    for (const mag of this.reserves.values()) mag.rounds = mag.capacity
    for (const mag of this.magazines.values()) mag.rounds = mag.capacity
  }
  equip(id: number, profile?: FireProfile) {
    const slot = weapons[id]!.slot,
      item = gearSlots[slot]!
    const prev = this.magazines.get(item)
    const old = this.equipped[slot]
    if (prev && old !== undefined) this.reserves.set(old, prev)
    this.equipped = this.equipped.slice()
    this.equipped[slot] = id
    this.sequence.delete(item)
    if (profile) {
      const mag = this.reserves.get(id) ?? { ...profile, rounds: profile.capacity }
      this.magazines.set(item, mag)
      this.reserves.set(id, mag)
    } else this.magazines.delete(item)
  }
  drawEquipped(item: Item) {
    this.cancelTrigger()
    this.inspectHeld = false
    this.pending = undefined
    this.select(item)
  }
  // A fresh edge per discharge, including when a short tap began and
  // ended between frames, or two automatic shots have identical times.
  shot?: Shot
  private held = false
  private pressed = false
  variant = 0
  item: Item = belt[0]
  last: Item = belt[2]
  quiet = false
  low = false
  playing?: Motion
  seconds = 0
  private target?: Item
  private pending?: 'reload' | 'inspect'
  private pose: Motion = 'idle'

  // Seeking and switching equipment always use the requested source pose.
  // Interactive inspections can have multiple live, interrupted takes.
  serial = 0
  fade = 0
  fadeAge = 0
  loopStart?: number
  readonly outgoing: Outgoing[] = []
  private sampledTime = 0
  private returning = false
  private readonly random: () => number
  private inspectHeld = false
  private heavy = false
  private cooldown = 0
  private reverse = false
  swing?: Swing
  readonly punch = new ViewPunch()

  constructor(random: () => number = Math.random) {
    this.random = random
  }

  get melee() {
    const t = this.tracks.get(this.item)
    return !!(t?.slash && t?.stab)
  }
  get contact() {
    const swing = this.swing
    return swing?.hit && this.seconds >= swing.contactAt ? swing : undefined
  }
  private get marker() {
    return this.playing && this.tracks.get(this.item)?.markers?.[this.playing]?.[this.variant]
  }
  // Split the viewmodel clock at input edges. A short R between two
  // frames still gets its actual share of the cancellation, without
  // advancing shots, cooldowns, movement or recoil a second time.
  sampleInspectInput(offset: number) {
    if (!this.tracks.get(this.item)?.inspection || this.target || this.pending) return
    if (this.playing && this.playing !== 'inspect' && this.playing !== 'idle') return
    const dt = min(0.1, offset) - this.sampledTime
    if (dt <= 0) return
    this.advancePose(dt, this.pose, false, false)
    this.sampledTime += dt
  }
  holdInspect(down: boolean) {
    this.inspectHeld = down
    if (down) this.action('inspect')
  }

  get magazine() {
    return this.tracks.get(this.item)?.shoot || this.tracks.get(this.item)?.throw
      ? this.magazines.get(this.item)
      : undefined
  }
  get canReload() {
    return !!this.tracks.get(this.item)?.reload
  }
  get canInspect() {
    return !!this.tracks.get(this.item)?.inspect
  }
  get busy() {
    return (
      this.sampledTime > 0 ||
      this.pressed ||
      this.cyclingBolt ||
      (this.held && (this.melee || this.throwable)) ||
      this.cooldownLeft > 0 ||
      this.fadeAge < this.fade ||
      !!this.playing ||
      !!this.tracks.get(this.item)?.idle
    )
  }
  get limit() {
    return (this.scope ? (this.spec.scopedSpeed ?? this.spec.speed) : this.spec.speed) * unit
  }
  private duration(id: Motion) {
    return this.variants.get(this.item)?.[id]?.[this.variant] ?? this.tracks.get(this.item)?.[id] ?? 0
  }
  get progress() {
    const duration = this.playing && this.duration(this.playing)
    return duration ? min(1, this.seconds / duration) : 0
  }
  play(id?: Motion, previewIndex?: number, fade = 0, curve?: 'linear' | 'quad') {
    if (curve && fade > 0) {
      // Keep both clocks running through interruptions. An R and a new F
      // in the same frame must not insert an unsampled idle pose.
      const current = this.outgoing.at(-1)?.age === 0 ? this.outgoing.pop() : undefined
      this.outgoing.push({
        motion: current ? current.motion : this.playing,
        variant: current?.variant ?? this.variant,
        seconds: current?.seconds ?? this.seconds,
        frozen: current?.frozen,
        duration: fade,
        age: 0,
        linear: curve === 'linear',
      })
    } else this.outgoing.length = 0
    if (id === 'reload') this.shellLoaded = false
    if (id === 'prime') this.thrown = false
    if (id === 'inspect' || id === 'reload' || id === 'draw' || id === 'holster')
      this.scope = this.resumeScope = 0
    this.returning = false
    this.serial++
    this.fade = fade
    this.fadeAge = 0
    this.loopStart = undefined
    this.swing = undefined
    const timed = id && this.tracks.get(this.item)?.[id]
    // A static resting pose also has a selectable preview (e.g. slide back).
    this.playing = timed || (id === 'idle' && previewIndex !== undefined) ? id : undefined
    this.seconds = 0
    this.variant = 0
    if (!id || !this.playing) return
    const clips = this.variants.get(this.item)?.[id]
    if (!clips || clips.length <= 1) return
    // Choose the empty reload from the magazine, not a round-robin list.
    if (id === 'reload' && this.magazine && previewIndex === undefined) {
      this.variant = this.magazine.rounds === 0 ? 1 : 0
      return
    }
    const weights = id === 'inspect' && this.tracks.get(this.item)?.inspection?.weights
    if (weights && previewIndex === undefined) {
      let roll = this.random() * weights.reduce((a, b) => a + b)
      while (this.variant < weights.length - 1 && roll >= weights[this.variant]!)
        roll -= weights[this.variant++]!
      return
    }
    // An explicit preview never consumes the next in-game take.
    const cursor = this.sequence.get(this.item) ?? {}
    const count =
      id === 'inspect' && previewIndex === undefined
        ? (this.tracks.get(this.item)?.inspectBase ?? clips.length)
        : clips.length
    this.variant = (previewIndex ?? cursor[id] ?? 0) % count
    if (previewIndex === undefined) {
      cursor[id] = (this.variant + 1) % count
      this.sequence.set(this.item, cursor)
    }
  }
  trigger(down: boolean, heavy = false) {
    if (!down) {
      this.held = false
      return
    }
    if (this.playing === 'reload' && this.spec.shell && this.magazine?.rounds) {
      this.play()
      this.pending = undefined
    }
    if (
      this.held ||
      this.cyclingBolt ||
      this.playing === 'throw' ||
      this.playing === 'prime' ||
      this.playing === 'silence' ||
      (!this.melee && (!this.magazine || (heavy && !this.canAltFire))) ||
      this.target ||
      this.pending ||
      this.playing === 'reload'
    )
      return
    this.heavy = heavy
    this.held = true
    // A press begun on this draw can be held until the weapon is
    // ready. A tap released before then must never fire later.
    this.pressed = this.playing !== 'draw' && (!this.melee || this.cooldown <= 0.1)
  }
  cancelTrigger() {
    if (this.playing === 'cock') this.play('idle', 0, 0.06)
    this.held = this.pressed = false
    this.burstLeft = 0
    this.resumeScope = 0
    this.shot = undefined
  }
  private attack(dt: number, touches?: (reach: number) => boolean) {
    const wait = this.cooldown
    this.cooldown = max(0, wait - dt)
    if (!this.melee || (!this.held && !this.pressed) || this.cooldown > clockTolerance) return false
    this.pressed = false
    const heavy = this.heavy
    const reach = (heavy ? 32 : 48) * unit
    const hit = !!touches?.(reach)
    const action = heavy ? 'stab' : 'slash'
    // Follow through from the other side while the previous slash is
    // returning. A new combo after settling always starts on side one.
    const back = !heavy && this.playing === 'slash' && this.seconds < 0.82 && this.reverse
    this.reverse = !back
    const variant = heavy ? +hit : +back + (hit ? 2 : 0)
    const blend = this.playing === 'inspect' ? 0.115 : heavy ? 0.105 : 0.076
    this.play(action, variant, blend)
    this.swing = { heavy, hit, reach, contactAt: (heavy ? 5 : 3) / 30 }
    this.cooldown = (heavy ? 1 : 0.4) + (hit ? 0.1 : 0)
    this.fadeAge = this.seconds = wait > 0 ? max(0, dt - wait) : 0
    this.cooldown -= this.seconds
    return true
  }
  private inspect() {
    const list = this.tracks.get(this.target ?? this.item)
    if (
      this.playing === 'prime' ||
      this.playing === 'throw' ||
      this.playing === 'silence' ||
      this.playing === 'cock'
    )
      return
    if (!list?.inspect || this.playing === 'reload' || this.pending === 'reload') return
    if (this.playing === 'draw' && this.held) return
    if (this.playing === 'inspect' || this.pending === 'inspect') {
      this.cancelInspection()
      return
    }
    if (this.target || (this.playing === 'draw' && !list.markers)) {
      this.pending = 'inspect'
      return
    }
    const active = this.playing
    const marker = this.marker
    if (active === 'shoot' || active === 'slash' || active === 'stab') {
      if (this.held || this.pressed || this.seconds < (marker?.lock ?? this.duration(active))) return
    }
    // Draw and transition-fix takes have the same two variant indices
    // as the standard rifle takes. The clip supplies the cutover times.
    let offset = 0
    if (active === 'draw' && list.inspectBase) {
      if (this.seconds < (marker?.draw ?? 0)) offset = list.inspectBase
      else if (this.seconds < (marker?.fix ?? 0)) offset = list.inspectBase * 2
    }
    const graph = list.inspection
    const restart = this.returning && this.outgoing.length > 0
    if (graph) {
      const deploying = active === 'draw' && this.seconds < (marker?.fix ?? marker?.draw ?? 0)
      const fade = restart
        ? graph.restart
        : deploying
          ? (graph.draw ?? graph.enter)
          : active && active !== 'idle'
            ? (graph.recover ?? graph.enter)
            : graph.enter
      this.play('inspect', undefined, fade, !restart && (this.melee || active === 'draw') ? 'linear' : 'quad')
    } else this.play('inspect', undefined, list.markers ? (active === 'draw' && !offset ? 0.15 : 0.082) : 0)
    this.variant += offset
    if (restart && graph?.offset) this.seconds = graph.offset * (this.marker?.loop?.[0] ?? 0)
  }
  private cancelInspection() {
    this.inspectHeld = false
    if (this.pending === 'inspect') this.pending = undefined
    if (this.playing !== 'inspect') return
    const data = this.tracks.get(this.item)
    if (data?.inspection) {
      this.play(data.idle ? 'idle' : undefined, undefined, data.inspection.cancel, 'quad')
      this.returning = true
    } else this.play(data?.idle ? 'idle' : undefined, undefined, data?.markers ? 0.15 : 0)
  }
  private discharge(dt: number) {
    const mag = this.magazine
    const spec = this.spec
    const burst = this.bursts.has(this.weaponId)
    if (
      !mag ||
      this.throwable ||
      !(this.pressed || this.burstLeft || (!burst && mag.automatic && this.held && mag.rounds))
    )
      return
    const wait = this.cadence
    if (wait > dt + clockTolerance) return
    this.pressed = false
    if (mag.rounds === 0) {
      this.burstLeft = 0
      this.shot = { dry: true, low: false }
      return
    }
    mag.rounds--
    // Lower the optic on a live shot only. The next round, if any, uses
    // the previous magnification when the bolt has finished cycling.
    if (spec.bolt) {
      this.resumeScope = mag.rounds ? this.scope : 0
      this.scope = 0
    }
    if (spec.charge) this.recharge.set(spec.slot, performance.now() + spec.charge * 1000)
    if (burst && !this.burstLeft) this.burstLeft = 3
    if (this.burstLeft) this.burstLeft--
    const interval = burst
      ? this.burstLeft
        ? spec.burst!
        : spec.burstCycle! - 2 * spec.burst!
      : this.heavy
        ? spec.altInterval!
        : mag.interval
    this.cadence = interval + (wait || dt)
    this.shot = {
      dry: false,
      low: mag.rounds > 0 && lowAmmo(mag.rounds, mag.capacity),
      ...(this.heavy ? { alternate: true } : {}),
    }
    // Start the flash at the firing attachment even after an inspection.
    const variant =
      spec.key === 'elite'
        ? (mag.rounds <= 1 ? 2 : 0) + ((mag.rounds + 1) % 2)
        : spec.altInterval
          ? Number(this.heavy)
          : mag.rounds
            ? 0
            : 1
    this.play('shoot', variant)
    // The first tap starts at frame zero, even after an expensive frame.
    if (wait) this.seconds = Math.max(0, dt - wait)
    return true
  }
  private select(item: Item) {
    this.cooldown = this.cadence = this.scope = 0
    if (item !== this.item) this.last = this.item
    this.item = item
    this.target = undefined
    this.play('draw')
  }
  action(action: Handling | 'inspect' | 'swap') {
    if (action === 'alternate') {
      const { scope, burst, group } = this.spec
      const rifleOptic = group === 'rifle' && !!scope
      if (
        this.target ||
        this.pending ||
        this.cyclingBolt ||
        (this.held && !rifleOptic) ||
        this.playing === 'reload' ||
        this.playing === 'silence' ||
        this.playing === 'draw'
      )
        return
      if (scope) {
        if (this.playing === 'inspect') this.cancelInspection()
        this.scope = (this.scope + 1) % (scope.length + 1)
        this.cue = this.scope ? 'zoom' : 'unzoom'
      } else if (burst) {
        if (this.burstLeft) return
        if (!this.bursts.delete(this.weaponId)) this.bursts.add(this.weaponId)
        this.cue = 'burst'
      } else if (this.tracks.get(this.item)?.silence)
        this.play('silence', Number(this.unsilenced.has(this.weaponId)), 0.08)
      return
    }
    if (action === 'quiet') this.quiet = !this.quiet
    else if (action === 'crouch') this.low = !this.low
    else if (action === 'inspect') this.inspect()
    else if (action === 'reload') {
      const item = this.target ?? this.item
      const clips = this.tracks.get(item)
      const mag = clips?.shoot ? this.magazines.get(item) : undefined
      if (!clips?.reload || (mag && mag.rounds === mag.capacity)) {
        this.cancelInspection()
        return
      }
      if (this.playing === 'reload') return
      this.cancelTrigger()
      this.inspectHeld = false
      if (this.target || this.playing === 'draw' || this.playing === 'shoot') {
        this.pending = action
        return
      }
      const fade = this.playing === 'inspect' && clips.inspection?.reload
      if (fade) this.play(action, undefined, fade, 'linear')
      else this.play(action, undefined, this.playing === 'inspect' ? 0.13 : 0)
    } else {
      let next: Item
      if (action === 'next' || action === 'previous') {
        const index = gearSlots.indexOf(this.target ?? this.item),
          count = this.equipped.length
        next = gearSlots[(index + (action === 'next' ? 1 : count - 1)) % count]!
      } else next = action === 'swap' ? this.last : action
      if (gearSlots.indexOf(next) >= this.equipped.length || next === (this.target ?? this.item)) return
      this.cancelTrigger()
      this.inspectHeld = false
      this.pending = undefined
      if (this.tracks.get(this.item)?.holster) {
        if (!this.target) this.play('holster')
        this.target = next
      } else this.select(next)
    }
  }
  advance(dt: number, pace: Motion = 'idle', crouching = false, touches?: (reach: number) => boolean) {
    const remaining = max(0, dt - this.sampledTime)
    this.sampledTime = 0
    this.shot = undefined
    const landed = this.pose === 'jump' && pace !== 'jump'
    const entering = pace !== this.pose
    this.pose = pace
    const drawing = this.playing === 'draw'
    const ready = !drawing || this.seconds + dt + clockTolerance >= this.duration('draw')
    if (drawing && ready && this.held) this.pressed = true
    if (this.spec.charge && this.magazine) this.magazine.rounds = this.cooldownLeft ? 0 : 1
    if (this.throwable && ready && this.pressed) {
      this.pressed = false
      if (this.magazine?.rounds) this.play('prime', 0, 0.07)
      else this.shot = { dry: true, low: false }
    }
    if (ready && this.tracks.get(this.item)?.cock && !this.heavy && this.magazine?.rounds) {
      // Keep the trigger live during the hammer draw. A short tap or
      // cancelling a hold returns to rest without spending a round.
      this.pressed = false
      if (this.playing === 'cock') {
        if (!this.held) this.play('idle', 0, 0.06)
        else if (this.seconds + dt + clockTolerance >= cockTime) this.pressed = true
      } else if (this.held && this.cadence <= cockTime) {
        this.play('cock', 0, 0.045)
      }
    }
    const fired = ready && this.discharge(dt)
    this.cadence = max(0, this.cadence - dt)
    if (this.resumeScope && this.cadence <= clockTolerance) {
      if (this.magazine?.rounds) this.scope = this.resumeScope
      this.resumeScope = 0
    }
    if (fired) {
      const mag = this.magazine!
      const carry = this.seconds
      this.punch.step(dt - carry)
      if (mag.recoil) this.punch.add(mag.recoil, crouching, mag.automatic)
      this.punch.step(carry)
      return
    }
    this.punch.step(dt)
    if (ready && this.attack(dt, touches)) return
    this.advancePose(remaining, pace, landed, entering)
  }
  private advancePose(dt: number, pace: Motion, landed: boolean, entering: boolean) {
    this.fadeAge += dt
    for (let i = this.outgoing.length - 1; i >= 0; i--) {
      const source = this.outgoing[i]!
      if (!source.frozen) source.seconds += dt
      source.age += dt
      if (source.age + clockTolerance >= source.duration) {
        this.outgoing.splice(0, i + 1)
        break
      }
    }
    // A frame can span the end of holster, draw and a queued short
    // clip. Carry the unused time once, without inventing transition frames.
    while (this.playing && !looped.has(this.playing) && this.playing !== 'jump') {
      this.seconds += dt
      const duration = this.duration(this.playing)
      if (this.playing === 'inspect' && this.inspectHeld) {
        const loop = this.marker?.loop
        if (loop && this.seconds + clockTolerance >= loop[1]) {
          const length = loop[1] - loop[0]
          const over = max(0, this.seconds - loop[1])
          this.loopStart = loop[0]
          this.seconds = loop[0] + max(0, over - Math.floor((over + clockTolerance) / length) * length)
          // Some hand keys differ across the seam. Keep the actual last
          // key as a layer, so R can interrupt even during this blend.
          this.serial++
          this.fade = 0.12
          this.fadeAge = this.seconds - loop[0]
          this.outgoing.length = 0
          if (this.fadeAge < this.fade)
            this.outgoing.push({
              motion: 'inspect',
              variant: this.variant,
              seconds: loop[1],
              age: this.fadeAge,
              duration: this.fade,
              linear: false,
              frozen: true,
            })
        }
      }
      const mag = this.magazine
      if (this.playing === 'throw' && !this.thrown && this.seconds >= 2 / 30 && mag) {
        this.shot = { dry: false, low: false, alternate: this.heavy }
        this.thrown = true
        mag.rounds = 0
        this.recharge.set(3, performance.now() + this.spec.charge! * 1000)
      }
      if (this.playing === 'reload' && mag) {
        const shell = this.spec.shell
        if (!this.shellLoaded && this.seconds + clockTolerance >= (mag.reloadAt[this.variant] ?? duration)) {
          mag.rounds = shell ? min(mag.capacity, mag.rounds + 1) : mag.capacity
          this.shellLoaded = true
        }
        if (shell && this.seconds >= shell[1]! && this.shellLoaded) {
          if (mag.rounds < mag.capacity) {
            this.seconds -= shell[1]! - shell[0]!
            this.shellLoaded = false
            this.loopStart = shell[0]
            this.serial++
          } else if (this.spec.outro! > shell[1]! && this.seconds < this.spec.outro!) {
            this.seconds += this.spec.outro! - shell[1]!
            this.loopStart = this.spec.outro
            this.serial++
          }
        }
      }
      if (this.seconds + clockTolerance < duration) return
      dt = max(0, this.seconds - duration)
      if (this.playing === 'prime') {
        if (this.held) {
          this.seconds = duration
          return
        }
        this.play('throw', Number(this.heavy))
        continue
      }
      if (this.playing === 'silence') {
        if (!this.unsilenced.delete(this.weaponId)) this.unsilenced.add(this.weaponId)
      }
      if (this.playing === 'throw') {
        this.select(this.last === this.item ? belt[0] : this.last)
        return
      }
      if (this.target) this.select(this.target)
      else this.play()
      if (!this.playing && this.pending) {
        this.play(this.pending)
        this.pending = undefined
      }
    }
    const list = this.tracks.get(this.item)
    if (landed && list?.land) {
      this.play('land')
      return
    }
    const pose = list?.[pace] ? pace : list?.idle ? 'idle' : undefined
    if (pose !== this.playing || (entering && pose === 'jump')) this.play(pose)
    if (!pose) return
    const duration = this.duration(pose)
    this.seconds = looped.has(pose) ? (this.seconds + dt) % duration : min(this.seconds + dt, duration)
  }
}

// All arguments use metres. The air limit applies only along the wish
// direction. Steering across the current velocity can build up speed,
// while holding forward on a straight jump cannot give a free boost.
export function strafeStep(
  velocity: { x: number; z: number },
  x: number,
  z: number,
  limit: number,
  air: boolean,
  dt: number,
) {
  let speed = hypot(velocity.x, velocity.z)
  if (!air && speed > 0) {
    const next = max(0, speed - 5.2 * max(80 * unit, speed) * dt)
    velocity.x *= next / speed
    velocity.z *= next / speed
    speed = next
  }
  const wish = hypot(x, z)
  if (wish < 0.001) return
  x /= wish
  z /= wish
  const gap = (air ? min(30 * unit, wish) : wish) - velocity.x * x - velocity.z * z
  if (gap <= 0) return
  const impulse = min(gap, (air ? 12 * wish : 5.5 * limit) * dt)
  velocity.x += x * impulse
  velocity.z += z * impulse
  // Do not erase overspeed the first tick after landing or switching
  // equipment. Ground drag will bring it back down at the usual rate.
  const bound = air ? 3500 * unit : max(speed, wish)
  const result = hypot(velocity.x, velocity.z)
  if (result > bound) {
    velocity.x *= bound / result
    velocity.z *= bound / result
  }
}
