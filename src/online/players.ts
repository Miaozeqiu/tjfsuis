import * as T from 'three'
import { flags, type Pose } from './protocol'
import { utility } from '../real3d/arsenal'
import { obscured } from '../real3d/throwPhysics'
import type { Room } from './session'
import { type Defeat, captureDefeat } from './defeat'

type Report = (weapon: number, pan: number, distance: number, bare?: boolean) => void
export type FallCue = (kind: 'attacker' | 'onlooker' | 'body' | 'gear', weapon: number, head: boolean,
  pan: number, distance: number, soft: boolean) => void
export type Roster = {
  focus?: T.Vector3
  project?(pose: Pose): Actor
  update(room: Room, now: number, dt: number, camera: T.Camera, report?: Report, cue?: FallCue,
    casts?: (root: T.Group) => boolean): boolean
  dispose(): void
}
export type Actor = {
  root: T.Group
  collapse?(p: Pose, hit: Defeat, fromView: boolean): Fall
  update(p: Pose, elapsed: number, dt: number, time: number, distance: number): boolean
  dispose(): void
}
type Fall = {
  centre: T.Vector3
  readonly landed?: number
  readonly dropped?: number
  readonly soft?: boolean
  advance?(age: number): boolean
  dispose?(): void
}
export type Floor = (x: number, z: number) => number

// An ordinary depth-tested sprite. Neither player numbers nor the spawn
// shield can be seen through scenery. Textures are only made once per seat.
function numberPlate(id: number, party: boolean, bot: boolean) {
  const c = document.createElement('canvas')
  c.width = 112
  c.height = 80
  const ctx = c.getContext('2d')!
  ctx.fillStyle = party ? '#462332' : '#0c1925'
  ctx.beginPath()
  ctx.roundRect(6, 5, 100, 58, party ? 25 : 7)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(44, 60)
  ctx.lineTo(56, 76)
  ctx.lineTo(68, 60)
  ctx.fill()
  ctx.fillStyle = 'white'
  ctx.font = bot ? 'bold 29px sans-serif' : 'bold 44px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText((bot ? 'BOT ' : '') + String(id).padStart(2, '0'), 56, bot ? 44 : 50, 90)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const plate = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, toneMapped: false }))
  return plate
}

type Entry = {
  actor: Actor; plate: T.Sprite; skin: number; serial: number; life: number; time: number; active: boolean
  posed?: number; fall?: Fall; hit?: Defeat
}
export function roster(party: boolean, make: (p: Pose) => Actor, release?: () => void, step?: (now: number) => boolean): Roster {
  const members = new Map<number, Entry>()
  const view = new T.Vector3(), right = new T.Vector3()
  const pending: { fall: Fall; age: number; pan: number; distance: number; weapon: number; body: boolean; gear: boolean }[] = []
  let lastFrame = -Infinity
  function remove(e: Entry) {
    e.fall?.dispose?.()
    e.plate.removeFromParent()
    e.plate.material.map?.dispose()
    e.plate.material.dispose()
    e.actor.root.removeFromParent()
    e.actor.dispose()
  }
  return {
    // Reuse the room's decoded outfit, clips and equipment for the local
    // sun caster. It has no plate, no draw in the colour camera and no seat.
    project: party ? undefined : (pose: Pose) => {
      const actor = make(pose)
      actor.root.removeFromParent()
      return actor
    },
    update(room, now, dt, camera, report, cue, casts) {
      // Pick the nearest new report per frame, including shots behind us.
      // Never replay old gunfire on resume, a new life or a new connection.
      const listen = (!!report || !!cue) && now - lastFrame < 190 && !room.blocked
      lastFrame = now
      let closest = 95,
        weapon = -1,
        pan = 0,
        bare = false
      let dirty = false
      pending.length = 0
      for (const e of members.values()) e.active = false
      this.focus = undefined
      const render = (p: Pose) => {
        let e = members.get(p.id)
        const local = room.self?.id === p.id
        const hit = !party && !p.hp ? room.falls?.get(p.id) : undefined
        const bot = !party && !!(p.flags & flags.bot)
        const skin = p.skin | (bot ? 8 : 0)
        if (e && (e.skin !== skin || (e.fall && (p.hp || p.life !== e.life || (hit && hit !== e.hit))))) {
          remove(e)
          e = undefined
        }
        if (!e) {
          const actor = make(p)
          const plate = numberPlate(p.id, party, bot)
          actor.root.add(plate)
          e = { actor, plate, skin, serial: p.serial, life: p.life, time: now - 2000, active: true }
          members.set(p.id, e)
          dirty = true
        }
        e.active = true
        const { actor, plate } = e
        const { root } = actor
        const distance = camera.position.distanceTo(view.set(p.x, p.y + 1, p.z))
        if (p.life !== e.life) {
          e.serial = p.serial
          e.life = p.life
          e.posed = undefined
          e.time = now - 2000
        } else if (p.serial !== e.serial) {
          e.serial = p.serial
          e.time = now
          if (listen && p.hp && p.anim === 8 && p.weapon < utility.id && distance < closest) {
            bare = !!(p.flags & flags.bare)
            closest = distance
            weapon = p.weapon
            right.setFromMatrixColumn(camera.matrixWorld, 0)
            pan = ((p.x - camera.position.x) * right.x + (p.z - camera.position.z) * right.z) / Math.max(1, distance)
          }
        }
        const visible = distance < (party ? 108 : 194)
        if (visible !== root.visible) dirty = true
        root.visible = visible
        if (!visible) return
        const x = root.position
        // The world-space simulation owns the pose after release. A late
        // interpolation sample must not move the model beneath them.
        if (!e.fall) {
          if (p.x !== x.x || p.y !== x.y || p.z !== x.z || root.rotation.y !== Math.PI - p.yaw) dirty = true
          root.position.set(p.x, p.y, p.z)
          root.rotation.y = Math.PI - p.yaw
        }
        const showNumber =
          !!p.hp &&
          distance < (party ? 28 : 18) &&
          (party ? room.self?.holding !== p.id : !obscured(room.projectiles, camera.position, view))
        if (plate.visible !== showNumber) dirty = true
        plate.visible = showNumber
        if (plate.visible) {
          const size = Math.min(.84, Math.max(party ? .43 : .27, distance * .035))
          plate.scale.set(size, size / 1.4, 1)
          plate.material.color.set(party ? '#ffe59b' : p.flags & 2 ? '#66f9ff' : '#ffdfa4')
          plate.position.y = party ? (p.skin === 2 ? 2.97 : 2.48) : (p.flags & 1 ? 1.56 : 2.05)
        }
        view.project(camera)
        // A runner to the side of the scope can still cast into its centre.
        // Freezing that rig here would leave the shadow in an old pose.
        if (p.hp && (Math.abs(view.x) > 1.55 && distance > 8 || view.z > 1 && distance > 5)) {
          if (!root.userData.fieldCaster || !casts?.(root)) return
        }
        if (!p.hp && actor.collapse) {
          const entering = !e.fall
          if (!e.fall) {
            // The local player and actors entering view for the first time
            // have no last rendered pose. Bind their actual loadout first.
            e.hit = hit ?? captureDefeat(p, now)
            const fromView = e.posed !== undefined && now - e.posed <= 180
            if (!fromView)
              actor.update({ ...p, hp: 1, vx: e.hit.vx, vz: e.hit.vz }, 2, dt, now / 1000, distance)
            e.fall = actor.collapse(p, e.hit, fromView)
            dirty = true
          }
          const age = (now - e.hit!.time) / 1000
          // blocked includes a dead player's input lock. Their own ragdoll
          // still makes contact sounds during this life.
          if (cue && e.hit!.witnessed && (local ? room.hud.status === 'connected' && room.hud.phase === 1 : listen)) {
            const attacker = room.self?.id === e.hit!.by
            const side = local ? 0 : view.set(p.x, p.y + 1, p.z).sub(camera.position)
              .dot(right.setFromMatrixColumn(camera.matrixWorld, 0)) / Math.max(1, distance)
            // The victim's fatal cue comes from updateDeath, even before
            // this rig has loaded. Don't play it a second time here.
            if (entering && !local && age < .18 && (attacker || distance < 30))
              cue(attacker ? 'attacker' : 'onlooker', e.hit!.weapon, e.hit!.headshot, side, distance, false)
            const body = e.fall.landed === undefined
            const gear = e.fall.dropped === undefined && p.weapon < utility.id
            if (distance < 30 && (body || gear)) pending.push({
              fall: e.fall, age, pan: side, distance: local ? 0 : distance, weapon: p.weapon, body, gear,
            })
          }
          if (e.fall.advance?.(age)) dirty = true
          if (local) {
            this.focus = e.fall.centre
            // The first person camera starts inside the head.
            if (e.hit!.witnessed && age < .055) root.visible = false
          }
          return
        }
        e.posed = now
        if (actor.update(p, (now - e.time) / 1000, dt, now / 1000, distance)) dirty = true
      }
      room.visit(now, render)
      const me = room.self
      if (!party && me && !me.hp) render(me)
      if (weapon >= 0) report?.(weapon, pan, closest, bare)
      for (const [id, e] of members) if (!e.active) {
        remove(e)
        members.delete(id)
        dirty = true
      }
      if (step?.(now)) dirty = true
      for (const c of pending) {
        if (c.body && c.fall.landed !== undefined && c.age - c.fall.landed < .16)
          cue?.('body', c.weapon, false, c.pan, c.distance, !!c.fall.soft)
        if (c.gear && c.fall.dropped !== undefined && c.age - c.fall.dropped < .16)
          cue?.('gear', c.weapon, false, c.pan, c.distance, false)
      }
      return dirty
    },
    dispose() {
      pending.length = 0
      for (const e of members.values()) remove(e)
      members.clear()
      release?.()
    },
  }
}
