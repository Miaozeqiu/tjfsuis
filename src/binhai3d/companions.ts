import { Stride } from './stride'
import { grip } from './grip'
import { playthings } from './playthings'
import { companionRadius, wallContact } from './wallContact'
import { activeRig } from './activeRig'
import type { Attack } from './combat'
import { touchdown } from './stridePoses'
import { pawEffects } from './pawEffects'
import { left, top } from './ground'
import { castLayer } from './portrait'
import { fleece } from './fleece'
import * as T from 'three'
import { rig, type Trick } from './gait'
import { student, names, type Friend } from './plush'
import { roadMargin } from './roads'
import type { XZ } from './model'
import type { Paths, View } from './routes'
import { surfaceHeight } from './lakeside'
const pi = Math.PI

const friendsView: View = {
  name: '主楼',
  at: [-3.93, 69],
  stand: [0, 74],
  angle: -8,
  tilt: 9,
  elevation: 1.16,
  distance: 6.59,
  fov: 35,
}

const classmatesView: View = {
  ...friendsView,
  at: [3.69, 69],
  angle: -14,
  tilt: 11,
  elevation: 1.06,
  distance: 6.11,
}

// A single subject is framed closer than the pairs and can be selected
// from the dock immediately, without a second hit test on a small screen.
export const nemoView: View = {
  ...friendsView, at: [.2, 77.28], angle: 2, tilt: 4.16, distance: 6.23,
  elevation: 1.018, fov: 29.7, framingAspect: .742,
}
type Spot = [kind: Friend, x: number, z: number, facing: number, size: number]
const plaza: Spot[] = [
  ['capy', -4.91, 69.28, 0.18, 1.06],
  ['bunny', -3.07, 68.83, -0.44, 0.94],
  ['panda', 2.86, 69.3, -0.35, 1],
  ['otter', 4.5, 68.6, -0.71, 0.91],
]
const portraits = plaza.map(([kind, , , , size]) => {
  const height = (kind === 'bunny' ? 1.27 : 1.018) * size
  const view: View = {
    ...nemoView, elevation: height,
    distance: (kind === 'bunny' ? 7.33 : 6.23) * size,
  }
  return { preset: kind, label: names[kind], view, solo: kind }
})
export const encounters: { preset: string; label: string; view: View; solo?: Friend }[] = [
  { preset: 'nemo', label: names.nemo, view: nemoView, solo: 'nemo' },
  ...portraits,
  { preset: 'friends', label: '水豚和垂耳兔', view: friendsView },
  { preset: 'classmates', label: '小熊猫和水獭', view: classmatesView },
  {
    preset: 'meadow',
    label: '林间小伙伴',
    view: {
      ...friendsView,
      name: '学府路南门',
      at: [-19.55, 112.4],
      stand: [-20, 118],
      angle: -8,
      distance: 6.45,
      elevation: 1.15,
      tilt: 13,
    },
  },
]

// A rounded enamel heart floats over a student's head during a greeting.
function heart() {
  const outline = new T.Shape()
  outline.moveTo(0, -0.19)
  outline.bezierCurveTo(-0.38, 0.04, -0.14, 0.29, 0, 0.12)
  outline.bezierCurveTo(0.14, 0.29, 0.38, 0.04, 0, -0.19)
  const geometry = new T.ExtrudeGeometry(outline, {
    depth: 0.036,
    bevelSize: 0.028,
    bevelThickness: 0.026,
    bevelSegments: 3,
  })
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: '#ee3754', emissive: '#a62832' }))
  mesh.visible = false
  mesh.name = 'greeting-heart'
  return mesh
}

// Sunlight casts the silhouette in the portrait pass. The much smaller
// patches where the paws screen skylight need to stay under the actual
// ankles, even when they are outside the outline of the body.
const uprightContacts = [new T.Vector3(0, 1.5, 0), new T.Vector3(0, .55, 0), new T.Vector3(0, .55, 0)]
function groundShadow(plane: T.PlaneGeometry, puppet: ReturnType<typeof rig>) {
  const contact = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        lift: { value: 0 },
        pads: { value: puppet.pads },
        contact: { value: uprightContacts },
        chest: { value: new T.Vector3(0, 0.676, 0) },
      },
      vertexShader: `
      varying vec2 floorPoint;
      void main(){
        floorPoint = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
      fragmentShader: `
      varying vec2 floorPoint;
      uniform vec3 pads[2];
      uniform vec3 contact[3];
      uniform vec3 chest;
      uniform float lift;
      void main(){
        float riseBody = smoothstep(.74, 1.72, chest.y + lift);
        vec2 p = (floorPoint-chest.xz) / (vec2(.64, .51) * (1. + .2 * lift));
        float light = 1. - (.47 - .35 * riseBody) * exp(-2.2 * dot(p,p));
        for(int i = 0; i < 2; ++i){
          float rise = smoothstep(.135, .42, pads[i].y + lift);
          vec2 offset = floorPoint - pads[i].xz - vec2(0., .024);
          vec2 d = offset / (vec2(.235, .284) * (1. + .39 * rise));
          light *= 1. - .81 * (1. - rise) * exp(-1.7 * dot(d,d));
        }
        // The forehead and palms occlude light only close to the ground.
        for(int i = 0; i < 3; ++i){
          float radius = i == 0 ? .447 : .159;
          float touch = 1. - smoothstep(radius, radius + .22, contact[i].y + lift);
          vec2 d = (floorPoint-contact[i].xz) / (radius*1.22);
          light *= 1. - .68 * touch * exp(-1.92*dot(d,d));
        }
        gl_FragColor = vec4(.081, .044, .094, 1. - light);
      }`,
    }),
  )
  contact.position.y = 0.024
  return contact
}

export function companions(scene: T.Scene, paths: Paths) {
  const walls = paths.walls ?? wallContact(paths.obstacles ?? [])
  const free = (x: number, z: number) => paths.onLand ? paths.onLand(x, z) : paths.free(x, z)
  const clear = (x: number, z: number, scale: number) => free(x, z) && walls.clear(x, z, companionRadius * scale)
  const cloth = fleece()
  const templates = new Map<Friend, ReturnType<typeof student>>()
  // Pairs wait beside the approach, leaving its central axis open.
  const spots: Spot[] = [
    ...plaza,
    ['capy', -20.42, 112.06, -0.03, 1.02],
    ['bunny', -18.59, 112.8, -0.88, 0.99],
    ['panda', -6.7, 26.4, 0.48, 1.04],
    ['bunny', 7.36, 26.9, -0.65, 0.95],
    ['capy', -10.65, -387.9, 1.2, 0.98],
    ['panda', -10.26, -384, 1.95, 1.1],
    ['bunny', -10.03, -250, 1.85, 1],
    ['otter', -9.72, -253.8, 1.23, 1.08],
    ['otter', -2, -82, 2.8, 1.06],
    ['bunny', 1.5, -82, -2.86, 0.98],
    ['capy', 8.4, 178, -0.13, 1.11],
    ['panda', -8.4, 178, 0.2, 0.99],
    ['otter', -24, -322, 1.3, 1],
    ['bunny', -27, -325, 1.45, 1],
    ['capy', -153, -23, -1, 1],
    ['panda', -150, -23, -1.3, 0.92],
    ['panda', 67.3, -18, -1.66, 1],
    ['capy', 67.3, -24, -1, 1],
    ['nemo', ...nemoView.at, -.369, 1],
  ]
  const shade = new T.PlaneGeometry(3, 3).rotateX(-pi / 2)
  const cast = spots.map(([kind, x, z, angle, size], i) => {
    let sample = templates.get(kind)
    if (!sample) {
      sample = student(kind, cloth)
      templates.set(kind, sample)
    }
    const root = sample.clone()
    const puppet = rig(root, kind)
    root.userData.classmate = true
    root.traverse((part) => {
      if (part instanceof T.Mesh) part.layers.enable(castLayer)
    })
    const [u, v] = !paths.nearest || clear(x, z, size)
      ? [x, z]
      : paths.nearest([Math.round(x), Math.round(z)])
    root.position.set(u, walls.support(u, v, size), v)
    root.rotation.y = angle
    root.scale.setScalar(size)
    const contact = groundShadow(shade, puppet)
    root.add(contact)
    scene.add(root)
    const roaming =
      i >= 6 && kind !== 'nemo' &&
      [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].every((d) => {
        const x = u + d * Math.cos(angle),
          z = v - d * Math.sin(angle)
        return clear(x, z, size) && roadMargin(x, z) > 1.05
      })
    return {
      root,
      puppet,
      home: { u, v, angle },
      clockOffset: i * 1.713,
      angle,
      u,
      v,
      roaming,
      kind,
      contact,
      aside: new T.Vector2(),
      push: new T.Vector2(),
    }
  })
  const effects = pawEffects(scene)
  // The minimap retains the painted lawn boundary even on walkable grass.
  const pixels = paths.map?.getContext('2d')?.getImageData(0, 0, paths.map.width, paths.map.height)
  function grassAt(x: number, z: number) {
    if (!pixels) return false
    const i = (Math.floor(x) - left + (Math.floor(z) - top) * pixels.width) * 4
    return pixels.data[i + 1]! > Math.max(pixels.data[i]!, pixels.data[i + 2]!) + 5
  }
  const badge = heart()
  scene.add(badge)
  type Student = (typeof cast)[number]
  const host = cast.find(a => a.kind === 'nemo')!
  function place(friend: Student, { u, v, angle }: Student['home']) {
    friend.u = u
    friend.v = v
    friend.angle = angle
    friend.root.position.set(u, walls.support(u, v, friend.root.scale.x), v)
    friend.root.rotation.y = angle
  }
  let greeted: Student | undefined
  // Hand over the actual student under the pointer, keeping one model,
  // one contact shadow and one navigation position for the whole walk.
  let selected: typeof greeted, player: typeof greeted
  const stride = new Stride()
  let controlledRig: ReturnType<typeof activeRig> | undefined
  let stillFrame = false
  const items = playthings(scene, paths)
  let online = false, carried = false
  const hands = grip(cast, items, free, walls, (point) => {
    if (!stillFrame) effects.impact(point)
  })
  function canStep(x: number, z: number) {
    const combat = controlledRig?.body.combat
    if (!online && player && combat?.move && !combat.landed && combat.move !== 'dropkick' && !hands.reaching) {
      // The belly-driven rig has more forward travel beyond the braking
      // foot than a hip-driven rig. Reserve that travel on a charge, but
      // let short arms finish their stroke. Always allow a step away.
      const reach = combat.move === 'heavy' ? (controlledRig?.belly ? .91 : .63) : .45
      const from = player.root.position
      for (const mate of cast) {
        if (mate === player || hands.moving(mate.root)) continue
        const p = mate.root.position
        const gap = reach * player.root.scale.x + .568 * mate.root.scale.x
        if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap ** 2 &&
          (p.x - from.x) * Math.sin(stride.facing) + (p.z - from.z) * Math.cos(stride.facing) > 0 &&
          (p.x - from.x) * (x - from.x) + (p.z - from.z) * (z - from.z) > 0) return false
      }
    }
    return !!player && free(x, z) && walls.fits(player.root.position, x, z, companionRadius * player.root.scale.x)
      && hands.canStep(player.root, x, z)
  }
  const laden: XZ = [0, 0]
  function slide(pos: XZ, delta: XZ) {
    walls.slide(pos, delta, companionRadius * player!.root.scale.x)
  }
  let remainder = 0
  let pendingGrab = false
  function take() {
    if (!selected) return
    effects.clear()
    player = selected
    remainder = 0
    selected = greeted = undefined
    badge.visible = false
    stride.reset(player.root.rotation.y, player.kind)
    player.aside.set(0, 0)
    player.push.set(0, 0)
    player.puppet.reset()
    controlledRig = activeRig(player.root, player.kind, player.puppet.pads, walls.support)
    const { skull, arms } = controlledRig.body
    player.contact.material.uniforms.contact!.value = [skull.p, arms[0]!.pad.p, arms[1]!.pad.p]
    const pos = player.root.position
    return [pos.x, pos.z] as XZ
  }
  function practice(pos: XZ, end: 'head' | 'feet' | 'attack' | 'attack-run' | 'attack-ball') {
    if (!player) return
    const opponent = player.kind === 'panda' ? 'nemo' : 'panda'
    const mate = cast.find(a => a.kind === opponent)!
    mate.root.position.set(12, surfaceHeight(12, 78), 78)
    mate.root.rotation.y = 0
    if (end !== 'head' && end !== 'feet') {
      mate.u = 12
      mate.v = 78
      mate.angle = 0
      pos[0] = mate.u
      pos[1] = mate.v + (end === 'attack' ? 1.16 : 5.3)
      if (end === 'attack-ball') {
        const ball = items.find(item => item.round)!.root
        pos[0] += .2
        pos[1] = mate.v + 4.5
        const x = pos[0] - .1, z = pos[1] - .99
        ball.position.set(x, surfaceHeight(x, z), z)
      }
      stride.reset(pi, player.kind)
      follow(pos, 0)
      return
    }
    const { frame, rig: { body } } = hands.lieDown(mate)
    const head = frame.world(new T.Vector3(), body.skull.p)
    const hips = frame.world(new T.Vector3(), body.hips.p)
    const feet = frame.world(new T.Vector3(), body.arms[0]!.foot.p.clone().lerp(body.arms[1]!.foot.p, .5))
    const up = head.clone().sub(hips).setY(0).normalize()
    const start = end === 'head' ? head.addScaledVector(up, 1.08) : feet.addScaledVector(up, -.81)
    pos[0] = start.x
    pos[1] = start.z
    stride.reset(Math.atan2(up.x, up.z) + (end === 'head' ? pi : 0), player.kind)
    follow(pos, 0)
  }
  function leave() {
    pendingGrab = false
    hands.reset()
    stride.stop()
    for (const friend of cast) {
      // Put the portrait pair and any sparring partner back on leaving.
      if (friend.u !== friend.home.u || friend.v !== friend.home.v) place(friend, friend.home)
      friend.contact.material.uniforms.contact!.value = uprightContacts
      friend.contact.position.y = .024
      friend.contact.material.uniforms.lift!.value = 0
      friend.aside.set(0, 0)
      friend.push.set(0, 0)
    }
    effects.clear()
    if (player) {
      controlledRig?.restore()
      controlledRig = undefined
      player.puppet.reset()
      const { root, u, v, angle } = player
      root.position.set(u, walls.support(u, v, root.scale.x), v)
      root.rotation.y = angle
    }
    player = selected = greeted = undefined
    badge.visible = false
  }
  function walk(pos: XZ, velocity: XZ, dt: number) {
    if (!player || !controlledRig || dt <= 0) return false
    // Feed the rig each part of the turn. Net frame displacement can
    // cancel to zero during a reversal, losing an entire support step.
    // Step constraints on a fixed clock. A 75 Hz panel alternates three
    // and four solves, preserving the same impacts as a 60 Hz panel.
    const h = 1 / 240
    const carry = remainder
    const count = Math.floor((dt + carry) / h + 1e-8)
    remainder = dt + carry - count * h
    let active = false
    for (let i = 1; i <= count; ++i) {
      const { action, elapsed, air, down, height } = controlledRig.query()
      // A held grab can follow a punch without requiring another tap.
      // Leave the hand free to finish its stroke first.
      if (pendingGrab && !controlledRig.body.combat.move && !down) {
        pendingGrab = false
        hands.start()
      }
      const roll = action === 'roll' && elapsed < 0.82 ? (tumble(h) ?? ([0, 0] as XZ)) : undefined
      if (down) {
        // As balance is lost, keep the map and camera with the mass that
        // is still moving. Moving the reference frame leaves the actual
        // limbs in world space. Respect the campus navigation boundary.
        stride.stop()
        controlledRig.carry(pos, stride.facing, h, canStep)
      } else {
        const { combat } = controlledRig.body
        const speed = hands.speed
        laden[0] = velocity[0] * speed
        laden[1] = velocity[1] * speed
        const push = hands.reaching ? 0 : combat.lunge(h)
        stride.move(pos, laden, h, canStep, air, roll, controlledRig.body.bellyVelocity, push, slide)
      }
      if (hands.step(player.root, controlledRig.body, pos, stride.facing, height, h)) active = true
      if (follow(pos, h, true, i * h - carry, i === count)) active = true
      if (controlledRig.body.combat.active) hands.strike(player.root, controlledRig.body, h)
    }
    return active
  }
  function follow([x, z]: XZ, dt: number, manual = false, offset = dt, render = true) {
    if (!player || !controlledRig) return false
    const root = player.root
    const dx = x - root.position.x,
      dz = z - root.position.z
    const travel = Math.hypot(dx, dz)
    const moving = travel > 0.00001
    let turn = 0
    if (moving && dt > 0) {
      const angle = Math.atan2(dx, dz)
      if (!manual) {
        stride.x = dx / dt
        stride.z = dz / dt
        stride.steer(angle, dt)
      }
      const delta = angle - stride.facing
      turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    }
    const prev = controlledRig.query()
    const ground = walls.support(x, z, root.scale.x)
    if (dt > 0) walls.prepare(controlledRig.body, x, z, stride.facing, root.scale.x, ground)
    if (!manual && dt > 0) {
      stride.pushX = stride.pushZ = 0
      const steps = Math.ceil(dt * 240)
      for (let i = 0; i < steps; ++i) hands.coast(root, controlledRig.body, dt / steps)
    }
    const clock = time + player.clockOffset + (stillFrame ? 0 : offset)
    root.position.set(x, ground, z)
    const active = controlledRig.advance(travel / root.scale.x, dt, turn, stride, clock, stillFrame, render)
    root.rotation.y = stride.facing
    if (dt > 0) {
      const now = controlledRig.query()
      if (!stillFrame && (now.action || (now.run > 0.35 && now.push))) {
        effects.ground(root, prev, now, grassAt(x, z))
      }
    }
    return moving || active || Math.abs(stride.turnRate) > 0.005 || stride.braking > 0.01
  }
  let start = 0
  function greet(point: T.Vector2, camera: T.Camera) {
    const ray = new T.Raycaster()
    // Moving the boom back should not put a nearby classmate out of reach.
    ray.far = player && controlledRig?.belly
      ? Math.max(14, camera.position.distanceTo(player.root.position) + 5)
      : 14
    ray.setFromCamera(point, camera)
    const near = cast.filter(
      (a) => a !== player && a.root.visible && a.root.position.distanceTo(camera.position) < ray.far + 1,
    )
    const hit = ray.intersectObjects(
      near.flatMap((a) => a.root.children.slice(0, 3)),
      true,
    )[0]
    if (!hit) return false
    let part = hit.object
    while (part.parent && part.parent !== scene) part = part.parent
    greeted = near.find((a) => a.root === part)
    selected = greeted
    if (greeted && !stillFrame) effects.greet(greeted.root, camera)
    start = performance.now()
    return !!greeted
  }
  function reaction(camera: T.Camera, still: boolean) {
    if (!greeted) return false
    const t = (performance.now() - start) / 1350
    badge.visible = t < 1 && greeted.root.visible
    if (t >= 1) {
      greeted = undefined
      return true
    }
    badge.quaternion.copy(camera.quaternion)
    badge.position.copy(greeted.root.position)
    badge.position.y +=
      greeted.root.scale.y * (greeted.root.name === 'student-bunny' ? 2.84 : 2.43) + (still ? 0 : t * 0.46)
    badge.scale.setScalar(still ? 1 : Math.min(1, t * 6, (1 - t) * 4) * (1 + 0.08 * Math.sin(t * 20)))
    return !still
  }
  let time = 0
  const view = new T.Vector3()
  function animate(dt: number, camera: T.Camera, still = false) {
    time += dt
    stillFrame = still
    if (still) effects.clear()
    let active = effects.update(dt, camera)
    cast.forEach(({ root, puppet, clockOffset, contact, angle, u, v, roaming, aside, push,kind }, i) => {
      const controlled = player?.root === root
      const carried = hands.moving(root)
      const lift = (carried?.lift ?? 0) / root.scale.y
      if (!controlled) contact.material.uniforms.contact!.value = carried?.contacts ?? uprightContacts
      contact.position.y = .024 - lift
      contact.material.uniforms.lift!.value = lift
      const dist = camera.position.distanceTo(root.position)
      root.visible = controlled || (!online && dist < 170 && dist > 1.02)
      if (!root.visible || dist > 51) return
      view.copy(root.position)
      view.y += 1.1
      view.project(camera)
      if (Math.abs(view.x) > 1.21 || Math.abs(view.y) > 1.35 || view.z > 1) return
      active = true
      const a = time + clockOffset
      const step = roaming ? Math.cos(0.81 * a) : 0
      const greeting =
        !controlled && !carried &&
        aside.lengthSq() < 0.04 &&
        (greeted?.root === root || (kind !== 'nemo' && selected?.root !== root &&
          !roaming && (i % 2 === 0 || dist < 4.8) && Math.sin(a * 1.33 + 1.3) > 0.54))
      if (carried) {
        carried.skin(still)
        contact.material.uniforms.chest!.value.copy(root.children[0]!.position)
        return
      }
      if (!controlled) {
        const offset = roaming ? Math.sin(0.81 * a) : 0
        const baseX = u + Math.cos(angle) * offset
        const baseZ = v - Math.sin(angle) * offset
        // A classmate gives way, settles, then comes back to its spot. Use
        // the last contact normal, so moving through the centre does not
        // switch sides and pull a friend straight through the player.
        if (player && dt > 0) {
          const p = player.root.position
          const dx = baseX + aside.x - p.x,
            dz = baseZ + aside.y - p.z
          const gap = Math.hypot(dx, dz)
          const radius = (root.scale.x + player.root.scale.x) * 0.555
          // Give a classmate a side to step towards before a head-on
          // encounter. Otherwise the blocker rides along in front of the
          // player until it snaps back through the player at its tether.
          const approach = Math.hypot(stride.x, stride.z)
          const engaging = hands.reaching || !!controlledRig?.body.combat.move
          if (!engaging && gap < radius + 0.83 && approach > 0.6) {
            const nx = stride.x / approach,
              nz = stride.z / approach
            const across = dx * nz - dz * nx
            const along = dx * nx + dz * nz
            if (along > 0 && Math.abs(across) < radius) {
              const side = Math.sign(across) || 1
              const speed = Math.min(4.8, ((radius - Math.abs(across)) * approach) / Math.max(0.28, along))
              const change = Math.max(0, speed - side * (push.x * nz - push.y * nx))
              const impulse = side * change * (1 - Math.exp(-dt * 13))
              push.x += nz * impulse
              push.y -= nx * impulse
            }
          }
          if (gap < radius && (!engaging || gap < .78 * radius)) {
            const nx = gap > 0.001 ? dx / gap : 1,
              nz = gap > 0.001 ? dz / gap : 0
            const penetration = radius - gap
            const speed = Math.max(0, stride.x * nx + stride.z * nz)
            const nudge = Math.min(3.6, penetration * 10 + speed * 0.61)
            const add = Math.max(0, nudge - push.x * nx - push.y * nz)
            push.x += nx * add
            push.y += nz * add
            aside.x += nx * penetration * 0.77
            aside.y += nz * penetration * 0.77
          }
          if (aside.lengthSq() + push.lengthSq() > 0.000001) {
            push.addScaledVector(aside, -dt * 12).multiplyScalar(Math.exp(-5.1 * dt))
            aside.addScaledVector(push, dt).clampLength(0, 1.6)
            if (!clear(baseX + aside.x, baseZ + aside.y, root.scale.x)) {
              aside.multiplyScalar(0.6)
              push.set(0, 0)
              if (!clear(baseX + aside.x, baseZ + aside.y, root.scale.x)) aside.set(0, 0)
            }
          }
        }
        const dx = baseX + aside.x - root.position.x
        const dz = baseZ + aside.y - root.position.z
        root.position.x = baseX + aside.x
        root.position.z = baseZ + aside.y
        root.position.y = walls.support(root.position.x, root.position.z, root.scale.x)
        const facing = angle + Math.atan(step * 5)
        const travel = Math.hypot(dx, dz)
        // Reappearing walkers may have crossed the whole patrol since
        // they were culled. Do not turn that gap into a single footstep.
        if (dt && travel > 8 * dt + 0.05) puppet.reset()
        else puppet.advance(travel / root.scale.x, dt, travel ? Math.atan2(dx, dz) - facing : 0, { facing })
        root.rotation.y = facing
      }
      const yaw =
        Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z) - root.rotation.y
      const attention = controlled ? 0 : (kind === 'nemo' ? .174 : .55) * T.MathUtils.smoothstep(14 - dist, 0, 6) * Math.sin(yaw)
      if (!controlled) puppet.pose(a, dt, attention, greeting, still)
      if (!controlled && player && !still) {
        const chest = root.children[0]!
        const { x: dx, y: dz } = push
        chest.rotation.z += 0.115 * (dx * Math.cos(root.rotation.y) - dz * Math.sin(root.rotation.y))
        chest.rotation.x -= 0.093 * (dx * Math.sin(root.rotation.y) + dz * Math.cos(root.rotation.y))
      }
      if (!controlled && dist < 12) {
        const elevation = Math.atan2(camera.position.y - root.position.y - 1.24, dist)
        puppet.swivel.rotation.x -=
          T.MathUtils.clamp(elevation * 0.67, -0.1, 0.35) * T.MathUtils.smoothstep(12 - dist, 0, 5)
      }
      contact.material.uniforms.chest!.value.copy(root.children[0]!.position)
    })
    return active
  }
  function trick(action: Trick | 'drop') {
    const started = controlledRig?.trigger(action)
    if (started && action !== 'jump') grab(false)
    return started
  }
  function sprinting() {
    return !hands.reaching && Math.hypot(stride.x, stride.z) > stride.walkSpeed + .42
  }
  function attack(action: Attack) {
    if (!controlledRig) return false
    const { down, action: trickName, elapsed } = controlledRig.query()
    if (down || pendingGrab || trickName === 'roll' || (hands.reaching && action === 'punch')) return false
    const jumping = trickName === 'jump' && elapsed < touchdown.jump
    const sprint = !jumping && sprinting()
    if (sprint && action === 'headbutt') return !!trick('roll')
    const move = sprint && action === 'punch' ? 'heavy' : jumping && action === 'kick' ? 'dropkick' : action
    return controlledRig.body.combat.start(move, elapsed)
  }
  function grab(pressed: boolean) {
    if (!pressed) {
      pendingGrab = false
      return hands.release()
    }
    const state = controlledRig?.query()
    if (!state || state.down || state.action === 'roll' || hands.reaching) return
    if (state.attack) pendingGrab = true
    else hands.start()
  }
  function tumble(dt: number) {
    if (!controlledRig) return
    const { action, elapsed } = controlledRig.query()
    if (action !== 'roll') return
    const roll = (t: number) => T.MathUtils.smoothstep(t, 0.05, 0.82)
    const ds = 2.94 * (roll(elapsed + dt) - roll(elapsed))
    if (ds > 0) return [ds * Math.sin(stride.facing), ds * Math.cos(stride.facing)] as XZ
  }
  return {
    // Reuse the same five meshes, coat materials and cached skin weights.
    // Each player only needs an independent pose and a contact shadow.
    network(active: boolean, holding = false) {
      online = active
      carried = holding
      hands.network(active, holding)
      if (active) { greeted = undefined; badge.visible = false }
    },
    remote(kind: Friend) {
      const root = templates.get(kind)!.clone()
      const puppet = rig(root, kind)
      root.userData.classmate = true
      root.traverse(part => { if (part instanceof T.Mesh) part.layers.enable(castLayer) })
      const contact = groundShadow(shade, puppet)
      root.add(contact)
      scene.add(root)
      return { root, puppet, contact }
    },
    get local() { return player },
    attack,
    get sprinting() { return sprinting() },
    grab,
    charge: hands.charge,
    toss(power = 1) {
      if (hands.holding || carried) hands.release(stride.facing, T.MathUtils.clamp(power, 0, 1), controlledRig?.body)
    },
    get grabbing() { return hands.reaching || pendingGrab },
    get holding() { return hands.holding },
    get anchored() { return hands.anchored },
    trick,
    tumble,
    stride,
    get playing() { return player?.kind },
    get belly() { return controlledRig?.belly },
    get ground() { return player?.root.position.y },
    walk,
    motion: () => controlledRig?.query(),
    animate,
    greet,
    reaction,
    take,
    practice,
    leave,
    follow,
    select(kind: Friend, portrait = false) {
      selected = cast.find(a => a.kind === kind)
      // Use the same clear spot and lighting for all five close-ups.
      // Swap the actual students so play continues from the portrait.
      if (portrait && selected && selected !== host) {
        place(host, selected.home)
        place(selected, host.home)
      }
      return selected && names[selected.kind]
    },
    choice: () => selected && names[selected.kind],
  }
}
