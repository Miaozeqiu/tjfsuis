import * as T from 'three'
import { prepareField } from '../src/online/fieldActors'
import { fieldPlayers } from '../src/online/runners'
import { weapons } from '../src/real3d/arsenal'
import { decode, flags } from '../src/online/protocol'
import { captureDefeat } from '../src/online/defeat'
import { deathView } from '../src/online/deathView'
import { contains } from '../src/binhai3d/footprint'

export async function fieldTest() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.05, 100)
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(480, 480)
  document.body.append(renderer.domElement)
  scene.background = new T.Color(0x8795a1)
  const hemi = new T.HemisphereLight(0xe8f5ff, 0xf5e6de, 2.1)
  const sun = new T.DirectionalLight(0xffe9cc, 2.9)
  sun.position.set(3, 5, 4)
  const rim = new T.DirectionalLight(0xb8dbff, 2.35)
  rim.position.set(-3, 3, -3)
  scene.add(hemi, sun, rim)
  const wall = { x: 0, z: -.98, w: 5, d: 1, h: 4, yaw: .21 }
  const walls = []
  const create = await prepareField()
  const field = create(scene, () => 0, walls)
  let now = 1000
  let peers = []
  const cues = []
  const room = {
    hud: { status: 'connected', phase: 1 },
    get blocked() { return !this.self?.hp },
    visit: (t, draw) => peers.forEach(draw),
  }
  function advance(dt = 30, roster = field) {
    now += dt
    camera.updateMatrixWorld()
    roster.update(room, now, dt / 1000, camera, undefined, kind => cues.push(kind))
  }
  function make(id, skin, weapon, x = 0, z = 0) {
    return {
      id,
      x,
      y: 0,
      z,
      yaw: Math.PI,
      vx: 0,
      vz: 0,
      weapon,
      flags: flags.bot,
      hp: 100,
      ammo: 10,
      deaths: 0,
      by: 0,
      fatal: 0,
      life: 1,
      serial: 0,
      anim: 0,
      skin,
    }
  }
  function check(weapon, skin, mode = 'idle') {
    camera.position.set(-1.45, 1.42, 2.05)
    camera.lookAt(0, 1.29, 0.3)
    const p = make(24, skin, weapon)
    const w = weapons[weapon]
    peers = [p]
    advance()
    p.serial++
    switch (mode) {
      case 'duck':
        p.flags |= flags.duck
        break
      case 'run':
        p.vz = 5
        break
      case 'reload':
        p.flags |= flags.refill
        break
      case 'shoot':
        p.anim = w.slot === 2 ? 10 : 8
        break
      case 'bare':
        p.flags |= flags.bare
        break
      case 'dead':
        p.hp = 0
        camera.position.set(-1.5, 1.9, 1.86)
        camera.lookAt(0, .4, -.35)
        break
    }
    for (let i = 0; i < (mode === 'shoot' ? 3 : mode === 'reload' ? 30 : mode === 'dead' ? 60 : 14); i++)
      advance()
    renderer.render(scene, camera)
    const root = scene.getObjectByName('runner-24')
    const body = root.children.find((b) => b.isSkinnedMesh)
    body.computeBoundingBox()
    const height = body.boundingBox.getSize(new T.Vector3()).y
    if (
      !isFinite(height) ||
      height > 2.3 ||
      height < 0.16 ||
      (mode === 'idle' && (height < 1.53 || Math.abs(body.boundingBox.min.y) > 0.14))
    )
      throw Error(w.key + ' invalid height ' + JSON.stringify(body.boundingBox))
    const parts = []
    const props = []
    root.traverseVisible((x) => {
      if (x.name === 'dropped') props.push(new T.Box3().setFromObject(x, true))
      if (x.name.startsWith('gear-')) {
        if (x.parent?.name !== 'dropped') parts.push(x.name)
        const pos = x.getWorldPosition(new T.Vector3())
        if (!Number.isFinite(pos.x)) throw Error('bad mount')
      }
    })
    if (!parts.includes('gear-' + weapon) && mode !== 'dead') throw Error('missing ' + w.key + ' ' + mode)
    if ((w.key === 'elite' || w.key === 'push') && parts.length !== 2 && mode !== 'dead')
      throw Error('missing pair')
    if (mode === 'bare' && parts.length > 1) throw Error('suppressor not removed')
    if (mode === 'dead' && (parts.length || body.boundingBox.max.y > 1.22 || body.boundingBox.min.y < -.17))
      throw Error('Invalid resting pose ' + w.key + ' ' + JSON.stringify(body.boundingBox))
    const expected = mode !== 'dead' || w.slot === 3 ? 0 : ['elite', 'push'].includes(w.key) ? 2 : 1
    if (props.length !== expected || props.some(({ min }) => !(min.y >= -.085 && min.y < .32)))
      throw Error('Invalid dropped item ' + w.key + ' ' + JSON.stringify(props))
    return { height, parts, img: renderer.domElement.toDataURL('image/jpeg', 0.92) }
  }
  function victim(head, nearWall, dt, lightweight = false) {
    cues.length = 0
    peers = []
    advance()
    if (nearWall) walls.push(wall)
    const actors = lightweight ? fieldPlayers(scene, () => 0, walls) : field
    const me = make(1, 1, 7)
    me.flags = 0
    const shooter = make(2, 0, 9, .4, 6)
    const frame = () => ({ round: 1, time: now, phase: 1, players: new Map([[1, { ...me }], [2, shooter]]) })
    const before = frame()
    Object.assign(me, { hp: 0, by: 2, deaths: 1, ammo: 25, fatal: 128 | 9 | (head ? 64 : 0) })
    const hit = captureDefeat(me, now, frame(), before)
    if (hit.headshot !== head || hit.weapon !== 9 || !hit.witnessed) throw Error('Bad lethal hit')
    room.self = me
    room.falls = new Map([[1, hit]])
    camera.position.set(0, 1.65, 0)
    camera.lookAt(0, 1.65, 1)
    camera.aspect = nearWall ? .48 : 1.6
    const view = deathView(hit, me, camera, () => 0, walls)
    const trace = []
    for (const ms of [100, 400, 800, 1600, 2200]) {
      while (now < hit.time + ms) {
        advance(Math.min(dt, hit.time + ms - now), actors)
        if (!actors.focus) throw Error('Missing local ragdoll')
        view.frame(camera, now, actors.focus, false)
        if (!Number.isFinite(camera.position.length()) || (nearWall && contains(wall, camera.position.x, camera.position.z)))
          throw Error('Death camera in wall')
      }
      const root = scene.getObjectByName('runner-1')
      root.updateMatrixWorld(true)
      const body = root.children.find(node => node.isSkinnedMesh)
      const top = body.skeleton.bones[lightweight ? 2 : 8].getWorldPosition(new T.Vector3())
      if (nearWall && contains(wall, top.x, top.z)) throw Error('Head in wall')
      trace.push([...top.toArray(), camera.fov])
    }
    room.self = undefined
    room.falls.clear()
    walls.length = 0
    camera.aspect = 1
    camera.fov = 35
    camera.updateProjectionMatrix()
    advance(30, actors)
    if (scene.getObjectByName('runner-1') || actors.focus) throw Error('Local body survived respawn')
    if (lightweight) actors.dispose()
    if (cues.filter(kind => kind === 'body').length !== 1 ||
        cues.filter(kind => kind === 'gear').length !== (lightweight ? 0 : 1))
      throw Error('Expected one landing per body and prop, got ' + cues)
    return trace
  }
  function paired() {
    // One death just before the short tick wraps, received three ticks
    // later. The tagged tail must never be interpreted as ordnance.
    const raw = new ArrayBuffer(54), wire = new DataView(raw)
    wire.setUint32(0, 65537, true)
    wire.setUint8(8, 1)
    wire.setUint8(9, 1)
    wire.setUint8(12, 2)
    wire.setUint8(14, 3)
    wire.setUint8(15, 7)
    wire.setUint16(16, 25600, true)
    wire.setUint16(18, 49152, true)
    wire.setInt16(22, 32767, true)
    wire.setUint8(28, 5)
    wire.setUint8(31, 1)
    wire.setUint8(33, 1)
    wire.setUint16(36, 1, true)
    wire.setUint16(40, 65534, true)
    wire.setUint8(42, 128 | (3 << 5) | 2)
    wire.setInt8(45, -127)
    wire.setUint16(46, 31200, true)
    wire.setInt8(49, 62)
    wire.setInt8(51, 38)
    const frame = decode(raw, 5000, 'cs2')
    if (!frame || frame.projectiles.length || !decode(raw.slice(0, 40), 5000, 'cs2') ||
        decode(raw.slice(0, 53), 5000, 'cs2') || decode(raw, 5000, 'party'))
      throw Error('Impact and legacy packet handling')
    const duplicate = new Uint8Array(68)
    duplicate.set(new Uint8Array(raw))
    duplicate.set(new Uint8Array(raw, 40), 54)
    if (decode(duplicate.buffer, 5000, 'cs2')) throw Error('Duplicate contact')
    wire.setUint8(42, 129)
    if (decode(raw, 5000, 'cs2')) throw Error('Orphan contact')
    const p = frame.players.get(2)
    const alive = { ...p, hp: 100, deaths: 0, vx: 1, by: 0, fatal: 0 }
    const before = { ...frame, tick: 65533, players: new Map([[2, alive]]) }
    const hit = captureDefeat(p, frame.time, frame, before)
    if (hit.impact.tick !== 65534 || hit.impact.zone !== 3 || hit.impact.force !== 31200 ||
        hit.time !== 5000 - 3000 / 64 || hit.vx !== 3.8 || hit.impact.y !== 1.62 || hit.dz !== -1)
      throw Error('Wrong impact ' + JSON.stringify(hit))
    function run(role, dt, slope) {
      const local = role === 'victim'
      const floor = x => slope ? x * .085 : 0
      const actors = create(scene, floor, [])
      const samples = []
      now = 4900
      peers = local ? [] : [alive]
      room.self = local ? alive : make(role === 'attacker' ? 1 : 3, 0, 0)
      camera.position.set(0, 1.5, local ? 0 : 5)
      camera.lookAt(0, 1, -1)
      cues.length = 0
      advance(10, actors)
      if (local) room.self = p
      else peers = [p]
      room.falls.set(2, hit)
      advance(90, actors)
      for (const ms of [100, 250, 510, 900, 1750, 2400]) {
        while (now < hit.time + ms) advance(Math.min(dt, hit.time + ms - now), actors)
        const root = scene.getObjectByName('runner-2')
        root.updateMatrixWorld(true)
        const body = root.children.find(x => x.isSkinnedMesh)
        const state = [2, 6, 8, 12, 36, 59, 64].map(i => body.skeleton.bones[i].getWorldPosition(new T.Vector3()))
        state.push(root.getObjectByName('dropped').getWorldPosition(new T.Vector3()))
        if (!state.every(v => isFinite(v.length()))) throw Error('Nonfinite pose')
        if (ms === 2400 && state[2].y - floor(state[2].x) > .8) throw Error('Head still elevated')
        samples.push(state.flatMap(v => v.toArray()))
      }
      if (cues.slice().sort().join() !== (local ? 'body,gear' : [role, 'body', 'gear'].sort().join()))
        throw Error(role + ' got ' + cues)
      room.self = undefined
      room.falls.clear()
      peers = []
      actors.dispose()
      return samples
    }
    for (const slope of [false, true]) {
      const victim = run('victim', 10, slope)
      for (const [role, dt] of [['attacker', 50], ['onlooker', 33]]) {
        const trace = run(role, dt, slope)
        if (trace.some((sample, i) => sample.some((v, j) => Math.abs(v - victim[i][j]) > 1e-5)))
          throw Error('Clients disagree on body or prop trajectory for ' + role)
      }
    }
    return true
  }
  // A good result for a stationary player facing the shooter can still
  // hide a jammed pack against a wall, or a second landing on a side roll.
  function motion() {
    camera.position.set(0, 1.5, 3)
    camera.lookAt(0, 1, 0)
    peers = []
    let cases = 0, lowVertices = 0, vertices = 0, worstY = 0, highestHead = 0
    const v = new T.Vector3()
    for (let skin = 0; skin < 4; skin++) {
      for (const headshot of [false, true]) {
        for (let angle = 0; angle < 8; angle++) {
          const dx = Math.sin(angle * Math.PI / 4), dz = -Math.cos(angle * Math.PI / 4)
          for (const pose of ['idle', 'duck', 'moving', 'wall']) {
            const label = [skin, headshot, angle, pose].join('/')
            const duck = pose === 'duck', vx = pose === 'moving' ? 4 : 0
            if (pose === 'wall') walls.push({ x: 0, z: -.94, w: 8, d: 1, h: 3, yaw: .25 })
            const p = make(2, skin, 0)
            Object.assign(p, { hp: 0, ammo: 25, flags: duck ? flags.duck : 0, life: pose === 'idle' ? 1 : 3 })
            room.self = p
            cues.length = 0
            const hit = {
              time: now, headshot, dx, dz, vx, vz: 0, vy: 0, weapon: 0, witnessed: true,
              impact: {
                tick: 9074 + angle * 17, zone: headshot ? 3 : 2, x: -dx * .21, z: -dz * .21,
                y: duck ? (headshot ? 1.106 : .805) : (headshot ? 1.61 : 1.182),
                vx, vz: 0, vy: 0, dx, dy: 0, dz, force: headshot ? 31200 : 24000,
              },
            }
            room.falls = new Map([[2, hit]])
            for (let tick = 0; tick < 60; tick++) advance(40)
            const root = scene.getObjectByName('runner-2')
            root.updateMatrixWorld(true)
            const mesh = root.children.find(x => x.isSkinnedMesh)
            const head = mesh.skeleton.bones[8].getWorldPosition(v).y
            const spine = mesh.skeleton.bones[6].getWorldPosition(v).y
            if (!(head < .8 && spine < .8)) throw Error('Still upright ' + label)
            if (cues.slice().sort().join() !== 'body,gear') throw Error('Contact sounds ' + label + ' ' + cues)
            highestHead = Math.max(highestHead, head)
            const count = mesh.geometry.attributes.position.count
            for (let i = 0; i < count; i++) {
              mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
              if (!Number.isFinite(v.lengthSq())) throw Error('Invalid skin ' + label)
              if (v.y < -.042) lowVertices++
              worstY = Math.min(worstY, v.y)
            }
            vertices += count
            cases++
            room.falls.clear()
            walls.length = 0
            room.self = undefined
            advance()
          }
        }
      }
    }
    return { cases, vertices, lowVertices, worstY, highestHead }
  }
  function stress() {
    camera.position.set(0, 3.9, 9)
    camera.lookAt(0, 1, -2.3)
    peers = Array.from({ length: 23 }, (_, i) => ({
      ...make(i + 2, i % 4, i, ((i % 5) - 2) * 1.74, -Math.floor(i / 5) * 2),
      vx: i % 2 ? -3 : 3,
      vz: 2,
    }))
    const start = performance.now()
    for (let i = 0; i < 120; i++) advance(16.67)
    const ms = (performance.now() - start) / 120
    renderer.render(scene, camera)
    const { calls, triangles } = renderer.info.render
    const img = renderer.domElement.toDataURL('image/jpeg', 0.94)
    for (const p of peers) p.hp = 0
    const fall = performance.now()
    for (let i = 0; i < 120; i++) advance(16.67)
    const fallMs = (performance.now() - fall) / 120
    field.dispose()
    renderer.render(scene, camera)
    const left = scene.children.filter((v) => v.name.startsWith('runner-')).length
    renderer.dispose()
    return { img, ms, fallMs, calls, triangles, left }
  }
  return { check, stress, victim, paired, motion }
}
