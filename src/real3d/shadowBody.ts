import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const flags = { duck: 1, air: 4, refill: 32 }
type BodyPose = { flags: number; vx: number; vz: number; anim: number; weapon: number }
// The light pass only needs positions, weights and bone indices.
const { sin, min, max, exp, hypot } = Math

function bones() {
  const list: T.Bone[] = []
  function joint(parent: T.Bone | undefined, x: number, y: number, z: number) {
    const b = new T.Bone()
    b.position.set(x, y, z)
    if (parent) parent.add(b)
    list.push(b)
    return b
  }
  const hips = joint(undefined, 0, .918, 0)
  const chest = joint(hips, 0, .122, 0)
  const head = joint(chest, 0, .445, .045)
  const arms = joint(chest, 0, .33, .072)
  const legs = [1, -1].map(s => {
    const thigh = joint(hips, s * .108, -.01, 0)
    const shin = joint(thigh, 0, -.395, .018)
    const shoe = joint(shin, 0, -.4, -.018)
    return { thigh, shin, shoe, s }
  })
  const items = [0, 1, 2].map(() => joint(arms, 0, .044, .264))
  return { list, hips, chest, head, arms, legs, items }
}

function silhouette(bind: ReturnType<typeof bones>) {
  const parts: T.BufferGeometry[] = []
  let on = bind.chest
  function add(geo: T.BufferGeometry, x: number, y: number, z: number, pitch = 0, roll = 0) {
    geo.rotateX(pitch).rotateZ(roll).translate(x, y, z)
    geo.deleteAttribute('uv').deleteAttribute('normal')
    const n = geo.getAttribute('position').count
    const index = new Uint16Array(n * 4), weight = new Uint8Array(n * 4)
    const slot = bind.list.indexOf(on)
    for (let i = 0; i < n; i++) {
      index[i * 4] = slot
      weight[i * 4] = 1
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(index, 4))
    geo.setAttribute('skinWeight', new T.BufferAttribute(weight, 4))
    parts.push(geo)
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, a = 0) =>
    add(new T.BoxGeometry(w, h, d), x, y, z, a)
  const oval = (x: number, y: number, z: number, w: number, h: number, d: number, a = 0) =>
    add(new T.SphereGeometry(1, 10, 7).scale(w / 2, h / 2, d / 2), x, y, z, a)
  const wrap = (x: number, y: number, z: number, w: number, h: number, d: number, a = 0, r = 0) =>
    add(new T.CylinderGeometry(.5, .46, 1, 10).scale(w, h, d), x, y, z, a, r)
  const pipe = (x: number, y: number, z: number, w: number, d: number) =>
    wrap(x, y, z, w, d, w, Math.PI / 2)
  on = bind.hips
  oval(0, .925, -.006, .397, .293, .301)
  wrap(0, 1, 0, .41, .07, .34)
  box(0, 1, .169, .08, .056, .018)
  for (const { thigh, shin, shoe, s } of bind.legs) {
    const x = .108 * s
    on = thigh
    oval(x, .745, 0, .205, .513, .22)
    wrap(x, .714, .004, .192, .259, .22)
    wrap(x, .796, .004, .205, .035, .234)
    box(x + s * .084, .724, .004, .05, .155, .122)
    box(x + s * .092, .762, .004, .051, .046, .135)
    on = shin
    oval(x, .352, -.01, .165, .428, .195)
    wrap(x, .48, .019, .196, .16, .191)
    oval(x, .492, .106, .135, .167, .076)
    wrap(x, .168, -.009, .159, .158, .168)
    wrap(x, .226, 0, .174, .041, .184)
    on = shoe
    oval(x, .091, .032, .164, .162, .285)
    oval(x, .059, .094, .159, .09, .176)
    box(x, .031, .035, .15, .045, .257)
    on = bind.chest
  }
  oval(0, 1.254, 0, .465, .543, .32)
  wrap(0, 1.229, 0, .481, .359, .386)
  box(0, 1.262, .136, .323, .282, .109)
  box(0, 1.224, -.147, .313, .346, .148)
  box(0, 1.248, -.205, .255, .234, .086)
  box(0, 1.315, -.252, .183, .03, .014)
  for (let i = -1; i <= 1; i++) {
    box(i * .099, 1.162, .19, .088, .149, .069)
    box(i * .099, 1.209, .215, .084, .049, .025)
    box(0, 1.173 + i * .04, -.251, .23, .015, .014)
  }
  wrap(0, 1.441, .023, .278, .114, .265)
  on = bind.head
  oval(0, 1.586, .049, .255, .314, .276)
  oval(0, 1.57, .126, .206, .21, .163)
  oval(0, 1.692, .043, .301, .216, .334)
  wrap(0, 1.662, .05, .314, .068, .334)
  oval(0, 1.627, .152, .252, .112, .167)
  oval(0, 1.64, .175, .21, .056, .128)
  box(-.04, 1.649, .237, .061, .009, .008)
  box(0, 1.698, .211, .069, .071, .032)
  box(0, 1.698, .225, .034, .048, .011)
  for (const s of [-1, 1]) {
    oval(.138 * s, 1.602, .049, .055, .144, .104)
    box(.16 * s, 1.602, .049, .018, .074, .052)
    on = bind.arms
    oval(s * .229, 1.345, .03, .179, .197, .212)
    wrap(.239 * s, 1.256, .094, .155, .228, .165, -.62, s * .09)
    wrap(.234 * s, 1.289, .085, .166, .06, .184, -.62, s * .09)
    wrap(.234 * s, 1.277, .091, .169, .011, .184, -.62, s * .09)
    oval(s * .237, 1.172, .173, .164, .153, .157)
    const wrist = s === 1 ? .475 : .314
    const from = new T.Vector3(s * .238, 1.177, .17)
    const to = new T.Vector3(s * .047, 1.349, wrist)
    const mid = from.clone().lerp(to, .5)
    const forearm = new T.CapsuleGeometry(.066, from.distanceTo(to) - .055, 2, 8)
    forearm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize()))
    add(forearm, mid.x, mid.y, mid.z)
    oval(s * .047, 1.356, wrist, .121, .128, .142)
    on = bind.head
  }
  on = bind.items[0]!
  box(-.023, 1.427, .35, .083, .099, .44)
  box(-.023, 1.433, .579, .076, .073, .2)
  box(-.023, 1.492, .342, .057, .05, .101)
  box(-.023, 1.288, .398, .055, .221, .092, -.21)
  box(-.023, 1.446, .589, .081, .018, .156)
  pipe(-.023, 1.425, .724, .036, .217)
  pipe(-.023, 1.425, .829, .047, .066)
  on = bind.items[1]!
  box(-.02, 1.399, .419, .064, .088, .229)
  box(-.02, 1.431, .419, .065, .024, .201)
  box(-.02, 1.309, .354, .054, .132, .068, -.16)
  on = bind.items[2]!
  box(-.06, 1.347, .326, .037, .13, .04)
  box(-.06, 1.435, .428, .015, .047, .225, -.25)
  const shape = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  return shape
}

export function shadowBody(casterLayer: number) {
  const actor = bones()
  const shape = silhouette(actor)
  const cloth = new T.MeshBasicMaterial()
  const root = new T.Group()
  root.name = 'body-shadow'
  root.userData.fieldCaster = true
  const { hips, chest, head, arms, legs, items } = actor
  const skin = new T.SkinnedMesh(shape, cloth)
  skin.layers.set(casterLayer)
  skin.add(hips)
  skin.bind(new T.Skeleton(actor.list))
  skin.boundingSphere = new T.Sphere(new T.Vector3(0, .89, 0), 2.2)
  root.add(skin)
  let stride = 0, duck = 0, run = 0, bob = 0, prevMask = -1, prevWeapon = -1
  let last = 0
  return {
    root,
    update(p: BodyPose, t: number, dt: number, time: number) {
      const mask = p.flags
      const moving = hypot(p.vx, p.vz)
      const ducked = Number(!!(p.flags & flags.duck))
      const air = !!(p.flags & flags.air)
      if (mask === prevMask && p.weapon === prevWeapon && !air && !moving && run < .004 &&
        Math.abs(duck - ducked) < .004 && t > .56 &&
        !(mask & flags.refill) && time - last < .09) return false
      dt = last ? min(.1, time - last) : dt
      last = time
      prevMask = mask
      prevWeapon = p.weapon
      const swing = p.anim === 9 || p.anim === 10 ? sin(Math.PI * min(1, t / .32)) : 0
      const kick = p.anim === 8 ? exp(-t * 27) : 0
      const away = p.flags & flags.refill ? .5 : 0
      const ease = 1 - exp(-dt * 15)
      run += (min(1, moving / 4) - run) * ease
      duck += (ducked - duck) * ease
      stride += moving * dt * 3.97
      const step = sin(stride) * run * (air ? .3 : 1)
      bob = .025 * Math.abs(step) + .003 * sin(time * 3)
      hips.position.y = .918 - duck * .43 - bob
      hips.rotation.x = -.04
      hips.rotation.z = .036 * step
      chest.rotation.x = .079 + duck * .26 + .076 * run - .04 * kick
      chest.rotation.y = -.12 + .043 * step + swing * .63
      head.rotation.x = -.025 - duck * .17
      head.rotation.y = .1
      arms.rotation.x = -.04 - kick * .2 + away - duck * .18 + .035 * step - swing * .33
      arms.position.z = .072 - .065 * kick + .071 * swing
      for (const { thigh, shin, shoe, s } of legs) {
        const stride = step * s
        thigh.rotation.x = -.12 - .68 * stride - duck * 1.04 - (air ? .52 + s * .15 : 0)
        shin.rotation.x = .21 + max(0, -.61 * stride) + duck * 1.87 + (air ? .83 : 0)
        shoe.rotation.x = -.11 - duck * .86 - .21 * stride
        thigh.rotation.z = s * (.077 + duck * .13)
      }
      for (const [i, item] of items.entries()) item.scale.setScalar(i === p.weapon ? 1 : .0001)
      return true
    },
    dispose() {
      skin.skeleton.dispose()
      shape.dispose()
      cloth.dispose()
    },
  }
}
