import { floorHeight } from './roads'
import * as T from 'three'
import { castLayer } from './portrait'
import { Parts } from './vehicleParts'
import { pattern, pi } from './model'
import type { Driving } from './drive'
import { halfWheelbase as roverBase, halfTrack as roverTrack, rover, tyreRadius as roverRadius } from './rover'

const cream = '#fff1cf',
  ink = '#352440'
const half = pi / 2
// A single contact texture follows the road surface below all four tyres.
// The moving shadow pass supplies the directional silhouette above it.
function contactShadow(halfTrack: number, halfWheelbase: number) {
  const w = 3.54,
    d = 5.18
  const map = pattern(192, 256, (c) => {
    c.scale(192 / w, 256 / d)
    c.translate(w / 2, d / 2)
    function oval(x: number, z: number, a: number, b: number, depth: number) {
      c.save()
      c.translate(x, z)
      c.scale(a, b)
      c.globalAlpha = depth
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, '#21182c')
      g.addColorStop(0.58, '#281f3399')
      g.addColorStop(1, '#33253600')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    oval(0, 0, 1.64, 2.44, 0.72)
    for (const x of [-halfTrack, halfTrack])
      for (const z of [-halfWheelbase, halfWheelbase]) oval(x, z, 0.426, 0.561, 0.81)
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d, 13, 16),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -half
  return mesh
}

function softShadow() {
  const map = pattern(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(40,12,43,.82)')
    g.addColorStop(0.54, 'rgba(61,26,47,.61)')
    g.addColorStop(1, 'rgba(71,18,48,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -half
  return mesh
}
type Vehicle = ReturnType<typeof import('../real3d/parkedCars').parkedCars>['drive']
export function makeCart(scene: T.Scene, surface?: typeof floorHeight, real = false, sky?: T.Texture, vehicle?: Vehicle) {
  const root = new T.Group(),
    body = new T.Group()
  scene.add(root)
  const level = surface ?? ((x: number, z: number) => floorHeight(x, z, real))
  const cones = surface ? undefined : slalom(scene, level)
  root.add(body)
  // Only the illustrated campus has the extra moving-shadow pass.
  const cast = !real && !surface
  const road = vehicle?.(body)
  const { tyre, signals } = road ?? rover(body, sky, cast ? castLayer : undefined)
  const halfTrack = road?.halfTrack ?? roverTrack
  const halfWheelbase = road?.halfWheelbase ?? roverBase
  const tyreRadius = road?.tyreRadius ?? roverRadius
  const wheels: { pivot: T.Group; mesh: T.Mesh; front: boolean }[] = []
  for (const x of [-halfTrack, halfTrack])
    for (const z of [-halfWheelbase, halfWheelbase]) {
      const pivot = new T.Group()
      pivot.name = z < 0 ? 'front-wheel' : 'rear-wheel'
      pivot.position.set(x, tyreRadius, z)
      root.add(pivot)
      const mesh = tyre.clone()
      mesh.scale.x = Math.sign(x)
      pivot.add(mesh)
      wheels.push({ pivot, mesh, front: z < 0 })
    }
  // The shadow map resolves a tyre's outline, but not treads or hub bolts.
  // Draw all four silhouettes together with the same axle and steering poses.
  const casters = cast
    ? new T.InstancedMesh(
        new T.CylinderGeometry(tyreRadius, tyreRadius, 0.348, 16).rotateZ(half),
        new T.MeshDepthMaterial(),
        wheels.length,
      )
    : undefined
  if (casters) {
    root.userData.drivable = true
    casters.name = 'tyre-shadows'
    casters.layers.set(castLayer)
    casters.frustumCulled = false
    root.add(casters)
  }
  const shadow = contactShadow(halfTrack, halfWheelbase)
  root.add(shadow)
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: '#ffdaac', transparent: true, opacity: 0.65, depthWrite: false }),
    32,
  )
  dust.frustumCulled = false
  dust.count = 0
  scene.add(dust)
  const puffs: { x: number; y: number; z: number; t: number; s: number }[] = []
  const temp = new T.Object3D()
  let timer = 0
  function pose(car: Driving, dt: number) {
    cones?.update(car, dt)
    const [x, z] = car.pos
    const c = Math.cos(car.heading),
      s = Math.sin(car.heading)
    const height = (u: number, v: number) => level(x + u * c - v * s, z + u * s + v * c)
    // Let the tyre roll up a lip before its centre passes the edge.
    // Each wheel moves independently. Opposite pairs define the sprung body plane.
    const levels = wheels.map(({ pivot }) => {
      const { x: u, z: v } = pivot.position
      return Math.max(
        height(u, v),
        height(u, v - 0.24) - 0.074,
        height(u, v + 0.24) - 0.074,
        height(u - 0.13, v) - 0.025,
        height(u + 0.13, v) - 0.025,
      )
    })
    const [lf, lr, rf, rr] = levels
    const average = (lf + lr + rf + rr) / 4
    const pitch = Math.atan((lf + rf - lr - rr) / (4 * halfWheelbase))
    const bank = Math.atan((rf + rr - lf - lr) / (4 * halfTrack))
    root.position.set(x, average, z)
    root.rotation.y = -car.heading
    // Rotate about the axle plane. Limit combined suspension travel so the
    // outside wheel stays inside its arch under hard braking in a bend.
    const dive = car.pitch - 0.65 * car.bump
    const travel = Math.abs(dive) * halfWheelbase + Math.abs(car.roll) * halfTrack
    const damping = road ? 0.057 / (0.057 + travel) : 0.083 / (0.083 + 0.55 * travel)
    body.rotation.set(pitch + damping * dive, 0, bank + damping * car.roll, 'ZXY')
    body.position.set(0, -tyreRadius, 0).applyQuaternion(body.quaternion)
    const bounce = 0.013 * Math.sin(car.spin * 1.73) * Math.min(1, Math.abs(car.speed) / 5)
    body.position.y += tyreRadius + 0.32 * car.bump + bounce
    const points = shadow.geometry.attributes.position
    for (let i = 0; i < points.count; i++)
      points.setZ(i, height(points.getX(i), -points.getY(i)) - average + 0.039)
    points.needsUpdate = true
    wheels.forEach(({ pivot, mesh, front }, i) => {
      pivot.position.y = levels[i] - average + tyreRadius
      if (front) {
        // The inside wheel follows a tighter circle than the outside one.
        const steer = Math.tan(car.steer * 0.49)
        pivot.rotation.y = -Math.atan2(steer, 1 - (pivot.position.x * steer) / (2 * halfWheelbase))
      }
      mesh.rotation.x = -car.spin * (road ? 0.424 / tyreRadius : 1)
      if (casters) {
        pivot.updateMatrix()
        casters.setMatrixAt(i, pivot.matrix)
      }
    })
    if (casters) casters.instanceMatrix.needsUpdate = true
    signals(car.braking, car.speed < -0.05)
    timer += dt
    if (timer > 0.052 && Math.abs(car.speed) > 4.5) {
      timer = 0
      for (const side of [-1, 1]) {
        temp.position
          .set(side * 0.92, 0.13, 1.4 * Math.sign(car.speed))
          .applyQuaternion(root.quaternion)
          .add(root.position)
        puffs.push({
          x: temp.position.x,
          y: level(temp.position.x, temp.position.z),
          z: temp.position.z,
          t: 0,
          s: Math.random() * 0.06 + Math.min(0.18, Math.abs(car.speed) * 0.013),
        })
      }
    }
    while (puffs.length && puffs[0].t >= 0.52) puffs.shift()
    puffs.forEach((p, i) => {
      p.t += dt
      temp.position.set(p.x, p.y + 0.1 + p.t * 0.88, p.z)
      temp.scale.setScalar(Math.max(0, 1 - p.t / 0.52) * p.s)
      temp.rotation.set(p.t, i, p.t * 3)
      temp.updateMatrix()
      dust.setMatrixAt(i, temp.matrix)
    })
    dust.count = puffs.length
    dust.instanceMatrix.needsUpdate = true
  }
  return {
    root,
    pose,
    clear() {
      cones?.reset()
      dust.count = 0
      puffs.length = 0
    },
    get moving() {
      return !!cones?.moving || puffs.length > 0
    },
  }
}
// A small slalom on the plaza. Soft props do not affect walking routes.
// Resolve contact in the car frame, then let friction and gravity take over.
function slalom(root: T.Object3D, level: (x: number, z: number) => number) {
  const shape = new Parts()
  shape.box(0, 0.063, 0, 0.88, 0.112, 0.88, ink, 0.04)
  shape.box(0, 0.14, 0, 0.792, 0.085, 0.792, '#fa5831', 0.036)
  for (let j = 0; j < 5; j++) {
    const radius = (i: number) => 0.35 - 0.054 * i
    shape.add(
      new T.CylinderGeometry(radius(j + 1), radius(j), 0.185, 12).translate(0, 0.27 + j * 0.184, 0),
      j % 2 ? cream : '#ff5428',
    )
  }
  shape.add(new T.CylinderGeometry(0.065, 0.065, 0.01, 16).translate(0, 1.106, 0), ink)
  const cone = new T.Mesh(shape.geometry(), new T.MeshLambertMaterial({ vertexColors: true }))
  cone.receiveShadow = true
  const holder = new T.Group()
  holder.name = 'plaza-cones'
  root.add(holder)
  const items = [-28, -25.4, -22.8, -20.2].map((x) => {
    const pivot = new T.Group()
    const mesh = cone.clone()
    pivot.add(mesh)
    const shadow = softShadow()
    shadow.scale.set(1.74, 1.55, 1)
    holder.add(pivot, shadow)
    return { x, pivot, mesh, shadow, speed: 0, lift: 0, tilt: 0, height: 0, dx: 0, dz: 0 }
  })
  function reset() {
    holder.visible = false
    for (const p of items) {
      p.speed = p.lift = p.tilt = p.height = 0
      p.pivot.position.set(p.x, level(p.x, 65.5) + 0.01, 65.5)
      p.pivot.rotation.set(0, 0, 0)
      p.mesh.rotation.x = 0
      p.shadow.position.set(p.x + 0.13, level(p.x, 65.5) + 0.025, 65.4)
    }
  }
  function update(car: Driving, dt: number) {
    holder.visible = true
    const s = Math.sin(car.heading),
      c = Math.cos(car.heading)
    for (const p of items) {
      const a = p.pivot.position
      const x = a.x - car.pos[0],
        z = a.z - car.pos[1]
      const side = x * c + z * s,
        forward = x * s - z * c
      if (!p.tilt && Math.abs(side) < 1.46 && Math.abs(forward) < 2.2 && Math.abs(car.speed) > 0.3) {
        const kick = car.heading + (car.speed < 0 ? pi : 0) + T.MathUtils.clamp(side, -1, 1) * 0.84
        p.pivot.rotation.y = kick + pi
        p.dx = Math.sin(kick)
        p.dz = -Math.cos(kick)
        p.speed = Math.min(9, 2 + Math.abs(car.speed) * 0.72)
        p.lift = p.speed * 0.48
      }
      if (!p.speed) continue
      const n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++) {
        const h = dt / n
        a.x += h * p.dx * p.speed
        a.z += h * p.dz * p.speed
        p.tilt = Math.min(half + 0.29, p.tilt + h * (3.8 + p.speed * 0.63))
        p.lift -= h * 15
        p.height += h * p.lift
        if (p.height < 0) {
          p.height = 0
          p.lift = p.lift < -0.6 ? -p.lift * 0.32 : 0
        }
        p.speed *= Math.exp(-h * (p.height ? 1.3 : 4.4))
        if (p.speed < 0.05 && p.height === 0 && p.tilt >= half) p.speed = 0
      }
      p.mesh.rotation.x = p.tilt
      const floor = level(a.x, a.z)
      a.y = floor + 0.01 + p.height + 0.44 * Math.sin(p.tilt)
      p.shadow.position.set(a.x + 0.13 + p.dx * 0.31, floor + 0.025, a.z - 0.1 + p.dz * 0.31)
    }
  }
  reset()
  return {
    reset,
    update,
    get moving() {
      return items.some((item) => item.speed > 0)
    },
  }
}
