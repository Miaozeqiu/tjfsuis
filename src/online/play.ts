import type * as T from 'three'
import { arsenalURL } from '../real3d/arsenal'
import type { companions } from '../binhai3d/companions'
import type { Footprint, XZ } from '../binhai3d/model'
import type { Attack } from '../binhai3d/combat'
import type { FirstPerson } from '../real3d/firstPerson'
import type { Floor, Roster } from './players'
import type { Room } from './session'
import { buttons, flags, skins } from './protocol'
import { deathView } from './deathView'

type Students = ReturnType<typeof companions>
export type BindRoom = (scene: T.Object3D, floor: Floor, cast?: Students, walls?: Footprint[]) => Play
export type FieldPrograms = typeof import('./fieldActors').fieldPrograms
type WarmPlayers = (build: FieldPrograms) => Promise<void> | undefined

// Only link programs while choosing a room. Cloth images and multiplayer
// physics are loaded on an explicit join. Solo shadows need neither.
export function primePlayers(warm: WarmPlayers) {
  if (!arsenalURL('squad.bin')) return
  void import('./fieldActors').then(m => warm(m.fieldPrograms)).catch(error => {
    if (import.meta.env.DEV) console.warn('Deferring player preparation until join', error)
  })
}

export async function preparePlayers(room: Room, warm?: WarmPlayers): Promise<BindRoom> {
  if (room.mode === 'cs2') {
    const fieldPlayers = arsenalURL('squad.bin')
      ? await import('./fieldActors').then(async m => {
          const [create] = await Promise.all([m.prepareField(), warm?.(m.fieldPrograms)])
          return create
        })
      : (await import('./runners')).fieldPlayers
    return (scene, floor, _cast, walls) => new Play(room, fieldPlayers(scene, floor, walls), floor)
  }
  const { partyPlayers } = await import('./partyPlayers')
  return (_scene, floor, cast) => new Play(room, partyPlayers(cast!, floor), floor)
}

export class Play {
  death?: ReturnType<typeof deathView>
  readonly room: Room
  readonly roster: Roster
  readonly floor: Floor
  private edges = 0
  private life = -1
  private generation = -1
  private stopped = false
  private shot?: object
  private swing?: object
  private aim = 0
  private elevation = 0
  private lift = 0
  private bank = 0
  constructor(room: Room, roster: Roster, floor: Floor) {
    this.room = room
    this.roster = roster
    this.floor = floor
  }

  get holding() {
    const target = this.room.self?.holding
    return target ? '玩家 ' + String(target).padStart(2, '0') : undefined
  }
  get blocked() { return this.room.blocked }
  get frozen() { return this.room.frozen }
  updateDeath(camera: T.PerspectiveCamera, walls: Footprint[], now: number, sound?: (head: boolean) => void) {
    const me = this.room.self, hit = me && this.room.falls.get(me.id)
    if (this.death?.hit === hit) return false
    this.death = me && hit ? deathView(hit, me, camera, this.floor, walls) : undefined
    if (hit?.witnessed && now - hit.time < 180) sound?.(hit.headshot)
    return true
  }
  action(name: Attack | 'toss' | 'roll' | 'jump') {
    if (!this.frozen && !this.blocked) this.edges |= buttons[name]
  }
  stop() { this.edges = 0 }
  sync(eye: XZ, dt: number, release: () => void, spawn: (yaw: number, weapon: number, fresh: boolean) => void) {
    const { room } = this
    const me = room.self
    if (!me) return false
    const fresh = this.life !== me.life
    if (fresh || this.generation !== room.generation) {
      release()
      this.generation = room.generation
      this.life = me.life
      this.lift = this.bank = 0
      eye[0] = me.x
      eye[1] = me.z
      room.resetError()
      spawn(me.yaw, me.weapon, fresh)
      return true
    }
    const stop = this.blocked || this.frozen
    if (stop !== this.stopped) {
      this.stopped = stop
      if (stop) release()
    }
    this.bank += ((this.frozen ? (me.flags & flags.held ? .25 : -.53) : 0) - this.bank) * (1 - Math.exp(-dt * 16))
    const raised = this.frozen || (this.lift > .025 && !!(me.flags & flags.air))
    const offset = raised ? Math.max(0, me.y - this.floor(me.x, me.z)) : 0
    this.lift += (offset - this.lift) * (1 - Math.exp(-dt * 32))
    return room.correct(eye, dt) || Math.abs(this.bank) > .004 || this.lift > .004
  }
  localPose(students: Students) {
    const local = students.local
    if (!local) return
    local.root.position.y += this.lift
    local.root.rotation.set(this.bank, students.stride.facing, this.bank * .43, 'YXZ')
    local.contact.position.y = .024 - this.lift
    local.contact.material.uniforms.lift!.value = this.lift
  }
  idle(eye: XZ) {
    const p = this.room.self
    this.stop()
    if (!p || this.blocked) return
    this.room.send({ dx: 0, dz: 0, yaw: p.yaw, pitch: 0, skin: p.skin, weapon: p.weapon, mask: buttons.idle }, eye)
  }
  party(eye: XZ, cast: Students, intent: XZ, grabbing: boolean) {
    const mask = this.edges | (grabbing ? buttons.grip : 0)
    this.room.send({
      dx: intent[0] / 6.12, dz: intent[1] / 6.12, yaw: Math.PI - cast.stride.facing, pitch: 0,
      skin: skins.indexOf(cast.playing ?? 'nemo'), weapon: 0, mask,
    }, eye, !!this.edges)
    this.edges = 0
  }
  sight(walker: FirstPerson, yaw: number, pitch: number, reduced: boolean) {
    // Use the aim at the trigger edge, before this shot adds recoil.
    const kick = walker.match.punch
    this.aim = yaw + (reduced ? 0 : kick.yaw)
    this.elevation = pitch - (reduced ? 0 : kick.pitch)
  }
  shooter(
    eye: XZ,
    walker: FirstPerson,
    yaw: number,
    u: number,
    v: number,
    slow: boolean,
    low: boolean,
    skin = 0,
  ) {
    const { match, motion } = walker
    const { shot, swing } = match
    const fired = shot && !shot.dry && shot !== this.shot
    const cut = swing && swing !== this.swing
    this.shot = shot
    this.swing = swing
    let mask = 0
    if (fired || cut) mask |= buttons.fire
    if ((cut && swing.heavy) || (fired && shot.alternate)) mask |= buttons.alt
    if (match.scope) mask |= buttons.scope
    if (match.unsilenced.has(match.weaponId)) mask |= buttons.bare
    if (match.bursts.has(match.weaponId)) mask |= buttons.burst
    if (motion.launched) mask |= buttons.jump
    if (match.playing === 'reload') mask |= buttons.reload
    if (low || match.low) mask |= buttons.duck
    if (slow || match.quiet) mask |= buttons.quiet
    const len = Math.hypot(u, v)
    const force = len <= .08 ? 0 : Math.min(1, (len - .08) / .92) / len
    const weapon = match.weaponId
    this.room.send({
      dx: (Math.cos(yaw) * u + Math.sin(yaw) * v) * force,
      dz: (Math.sin(yaw) * u - Math.cos(yaw) * v) * force,
      yaw: this.aim, pitch: this.elevation, mask, skin, weapon,
    }, eye, !!(fired || cut || motion.launched))
    const p = this.room.self
    const mag = match.magazine
    if (mag && p && p.weapon === weapon && this.room.canSyncAmmo && !(p.flags & flags.refill) &&
        match.playing !== 'reload' && mag.rounds !== p.ammo) {
      mag.rounds = p.ammo
      return true
    }
    return false
  }
  dispose(students?: Students) {
    this.roster.dispose()
    if (students) {
      students.network(false)
      const actor = students.local
      if (actor) {
        actor.root.rotation.set(0, students.stride.facing, 0, 'XYZ')
        actor.contact.position.y = .024
        actor.contact.material.uniforms.lift!.value = 0
      }
    }
  }
}
