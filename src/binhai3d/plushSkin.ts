import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { earBend, earLevel } from './nemo'
import { earTipOffset, earWeight } from './plushEars'
import { alongArm, armInfluence, markCream } from './plushBody'
import { addUndercoat, coatCentre } from './plushCoat'
import type { Friend } from './plush'

type Limbs<T> = { arm: T; hand: T; wrist: T; leg: T; knee: T; foot: T; toes: T }
type Piece = {
  source: T.Mesh
  joint: T.Bone
  blend?: (p: T.Vector3) => number
  chain: T.Bone[]
  limbs?: Limbs<T.Bone>[]
}
const { clamp, smoothstep } = T.MathUtils
const legTop = 0.48

function armWeight(distance: number) {
  return smoothstep(distance, 0.18, 0.444) + smoothstep(distance, 0.449, 0.662)
}

// Blend the continuous lower body from the pelvis to the planted pads.
function paintLeg(
  p: T.Vector3,
  hip: number,
  side: Limbs<number>,
  otherFoot: number,
  index: T.Uint8BufferAttribute,
  weight: T.Uint8BufferAttribute,
  i: number,
) {
  const u = clamp((legTop - p.y) / (legTop - 0.007), 0, 1)
  const t = u * u * (2 - u)
  const q = 1 - t
  const x = Math.abs(p.x)

  // Let both ankles lift the fabric between the legs. Narrow the
  // transition at floor level so each sole stays on its own foot.
  const thighStart = 0.23
  const rise = smoothstep(p.y, 0, thighStart)
  const width = 0.2 + 0.04 * rise - 0.05 * smoothstep(-p.y, 0, 0.05)
  const lateral = smoothstep(x, 0, width)
  const sharedFoot = 0.68 * (1 - lateral) * (1 - rise)
  const farAnkle = sharedFoot * smoothstep(-x, -width, width)

  const flank = smoothstep(Math.abs(p.z - 0.029), 0.187, 0.421)
  const legWeight = lateral * (1 - 0.16 * rise * flank)
  const thigh = 1.4 * t * q * q * legWeight * smoothstep(p.y, thighStart, 0.31)

  // The heel bends with the shin while the forefoot rolls onto the toes.
  const toeTop = 0.085,
    toeStart = 0.088
  const roll = (1 - smoothstep(p.y, toeTop, 0.25)) * smoothstep(p.z, -0.198, toeStart)
  const bend = 1.4 * t * t * q * legWeight
  const shin = bend * (1 - roll)
  const foot = t * t * (t + 1.6 * q) * legWeight + 0.47 * bend * roll
  const toe = smoothstep(p.z, toeStart, 0.212) * (1 - smoothstep(p.y, 0.016, toeTop)) * lateral * foot
  const nearAnkle = foot - toe + sharedFoot - farAnkle

  // The far ankle fades out before the thigh engages. The shin and
  // toes also use disjoint regions. Keep the nearer leg in the second
  // slot for contacts and round cumulative weights to sum to 255.
  const both = farAnkle > 0
  const a = Math.round(255 * (1 - foot - sharedFoot - shin - thigh))
  const b = Math.round(255 * (1 - shin - toe - (both ? farAnkle : nearAnkle)))
  const c = Math.round(255 * (1 - shin - toe))
  index.setXYZW(i, hip, both ? side.foot : side.leg, both ? otherFoot : side.foot, toe ? side.toes : side.knee)
  weight.setXYZW(i, a / 255, (b - a) / 255, (c - b) / 255, (255 - c) / 255)
}

// Only the rest shape is common to the class. Each student has an
// independent bone palette, including both eyes and the loose scarf ends.
const shapes = new WeakMap<T.BufferGeometry, ReturnType<typeof sew>>()
function sew(pieces: Piece[], bones: T.Bone[], base: T.Matrix4) {
  const toLocal = base.clone().invert()
  const chunks = pieces.map(({ source, joint, blend, chain, limbs }) => {
    const geo = source.geometry.clone()
    const pos = geo.getAttribute('position')
    const comb = geo.getAttribute('plushComb')
    const bindPose = new T.Matrix4().multiplyMatrices(toLocal, joint.matrixWorld)
    const index = new T.Uint8BufferAttribute(new Uint8Array(4 * pos.count), 4)
    const weight = new T.Uint8BufferAttribute(new Uint8Array(4 * pos.count), 4, true)
    const ids = chain.map((b) => bones.indexOf(b))
    const sides = limbs?.map(({ arm, hand, wrist, leg, knee, foot, toes }) => ({
      arm: bones.indexOf(arm),
      hand: bones.indexOf(hand),
      wrist: bones.indexOf(wrist),
      leg: bones.indexOf(leg),
      knee: bones.indexOf(knee),
      foot: bones.indexOf(foot),
      toes: bones.indexOf(toes),
    }))
    const point = new T.Vector3()
    // The shell lives in chest space. Use the ankle to locate the sole.
    const sole = limbs
      ? limbs[0]!.leg.position.y + limbs[0]!.foot.position.y - 0.135 - joint.position.y
      : -Infinity
    for (let i = 0; i < pos.count; i++) {
      if (comb.getW(i)) {
        point.fromBufferAttribute(comb, i).transformDirection(bindPose)
        comb.setXYZ(i, point.x, point.y, point.z)
      }
      if (pos.getY(i) < sole) pos.setY(i, sole)
      point.fromBufferAttribute(pos, i)
      if (sides) {
        const y = point.y + joint.position.y
        const j = point.x < 0 ? 0 : 1
        const side = sides[j]!
        const arm = armInfluence(point.x, y)
        if (arm) {
          // Each point can share a pair of arm bones and a pair of
          // trunk bones. Taper the existing chest/pelvis blend all the
          // way to the crease instead of cutting it off at the armpit.
          const bend = armWeight(alongArm(point.x, y))
          const upper = bend < 1 ? side.arm : side.hand
          const lower = bend < 1 ? side.hand : side.wrist
          const carried = Math.round(255 * arm)
          const distal = Math.round(carried * (bend < 1 ? bend : bend - 1))
          const pelvis = arm < 1 && blend ? Math.round((255 - carried) * blend(point)) : 0
          // Contact resolution chooses one of the first two slots.
          // Keep the pair carrying most of the weight first.
          const chest = 255 - carried - pelvis
          if (carried >= 128) {
            index.setXYZW(i, upper, lower, ids[0]!, ids[1]!)
            weight.setXYZW(i, (carried - distal) / 255, distal / 255, chest / 255, pelvis / 255)
          } else {
            index.setXYZW(i, ids[0]!, ids[1]!, upper, lower)
            weight.setXYZW(i, chest / 255, pelvis / 255, (carried - distal) / 255, distal / 255)
          }
          continue
        }
        if (y < legTop) {
          point.y = y
          paintLeg(point, ids[1]!, side, sides[1 - j]!.foot, index, weight, i)
          continue
        }
      }
      const t = blend ? clamp(blend(point), 0, ids.length - 1) : 0
      const j = Math.floor(t)
      index.setXY(i, ids[j]!, ids[j + 1] ?? ids[j]!)
      const mix = Math.round((t - j) * 255) / 255
      weight.setXY(i, 1 - mix, mix)
    }
    geo.setAttribute('skinIndex', index)
    geo.setAttribute('skinWeight', weight)
    return geo.applyMatrix4(bindPose)
  })
  return mergeGeometries(chunks)
}

function bind(root: T.Group, kind: Friend) {
  const bones: T.Bone[] = [],
    pieces: Piece[] = []
  // Keep semantic joint order for picking, attachments and animation.
  function joint(parent: T.Object3D, i: number, name: string) {
    const old = parent.children[i]!
    const b = new T.Bone().copy(old, false)
    b.name = name
    parent.remove(old)
    parent.add(b)
    parent.children.pop()
    parent.children.splice(i, 0, b)
    for (const child of [...old.children]) b.add(child)
    bones.push(b)
    if (old instanceof T.Mesh) pieces.push({ source: old, joint: b, chain: [b] })
    return b
  }
  function control(parent: T.Bone, name: string, x: number, y: number, z: number) {
    const b = new T.Bone()
    b.name = name
    b.position.set(x, y, z)
    parent.add(b)
    bones.push(b)
    return b
  }
  function paint(
    part: T.Bone, chain: T.Bone[], blend: NonNullable<Piece['blend']>, limbs?: Limbs<T.Bone>[],
  ) {
    const piece = pieces.find((p) => p.joint === part)
    if (!piece) return
    piece.chain = chain
    piece.blend = blend
    piece.limbs = limbs
  }

  const corgi = kind === 'nemo'
  const torso = joint(root, 0, 'chest')
  const socket = joint(torso, 0, 'neck.socket')
  const neck = joint(socket, 0, 'neck')
  const head = joint(neck, 0, 'head')
  const headY = head.position.y + socket.position.y
  const eyes = joint(head, 0, 'eyes')
  const crown = head.children[3] instanceof T.Mesh ? joint(head, 3, 'crown') : undefined
  // Face markings and stitched detail are part of the same continuous
  // surface. Feather brow and muzzle controls to zero at the eye socket.
  const muzzle = control(head, 'muzzle', 0, -0.12, 0.434)
  const brows = [-1, 1].map((s) => control(head, s < 0 ? 'brow.R' : 'brow.L', s * 0.165, 0.152, 0.328))
  const hip = control(torso, 'pelvis', 0, -0.21, 0)
  // The head and ears form one surface. Each side appends a skull →
  // root → tip chain after the brow and muzzle controls.
  const faceBones = [head, brows[0]!, head, brows[1]!, head, muzzle, head]
  const earStart = faceBones.length
  function faceWeight(p: T.Vector3) {
    const x = Math.abs(p.x)
    if (p.y > 0.05) {
      // Let the brow fade back to the skull before the ear gains weight.
      // The two controls can then turn in opposite directions at landing.
      const level = corgi ? earLevel(p) : 0
      const bend = kind === 'nemo' ? earBend(p, level) : earWeight(kind, p)
      if (bend > 0) return earStart + (p.x < 0 ? 0 : 3) + bend
      const brow =
        (1 - smoothstep(level, 0.105, 0.181)) *
        smoothstep(x, 0.03, 0.142) *
        (1 - smoothstep(x, 0.219, 0.329)) *
        smoothstep(p.y, 0.06, 0.14) *
        (1 - smoothstep(p.y, 0.17, 0.318))
      return (p.x < 0 ? 0 : 2) + brow * smoothstep(p.z, 0.13, 0.36)
    }
    const nose = smoothstep(p.z, 0.285, 0.417) * (1 - smoothstep(x, 0.119, 0.252))
    if (nose > 0 && p.y > -0.29)
      return 4 + nose * smoothstep(-p.y, -0.047, 0.064) * (1 - smoothstep(-p.y, 0.2, 0.29))
    return 6
  }
  const tail = joint(torso, 3, 'tail')
  const longTail = kind === 'panda' || kind === 'otter'
  const tailMid = control(tail, 'tail.mid', 0, 0, longTail ? -0.32 : -0.036)
  const tailEnd = control(tailMid, 'tail.tip', 0, 0, longTail ? -0.35 : -0.046)
  paint(tail, [tail, tailMid, tailEnd], (p) => 2 * smoothstep(-p.z, 0, longTail ? 0.92 : 0.154))
  // The collar has its own pivot. Its pendant swings independently
  // without bending the metal as the fabric and neck compress.
  const collar = corgi ? joint(torso, 4, 'collar') : undefined
  const tag = collar && joint(collar, 0, 'medallion')
  const scarf = !collar && torso.children[4] instanceof T.Mesh ? joint(torso, 4, 'scarf') : undefined
  const ribbon = scarf && control(scarf, 'scarf.tip', 0, -0.14, -0.06)
  if (scarf && ribbon) paint(scarf, [scarf, ribbon], (p) => smoothstep(-p.y, 0.047, 0.25))

  // The root of the brush follows the rump through a bank or a roll.
  hip.add(tail)
  tail.position.sub(hip.position)
  const sides = [0, 1].map((j) => {
    const suffix = j === 0 ? '.R' : '.L'
    const arm = joint(torso, j + 1, 'shoulder' + suffix)
    const hand = joint(arm, 0, 'elbow' + suffix)
    const wrist = control(hand, 'wrist' + suffix, 0, -0.56 - hand.position.y, 0)

    const leg = joint(root, j + 1, 'thigh' + suffix)
    const foot = joint(leg, 0, 'ankle' + suffix)
    const knee = control(leg, 'knee' + suffix, 0, foot.position.y / 2, 0)
    const toes = control(foot, 'toes' + suffix, 0, -0.046, 0.118)
    const ear = joint(head, j + 1, 'ear' + suffix)
    const offset = kind === 'nemo' ? new T.Vector3(0, .104, .031) : earTipOffset(kind, j * 2 - 1)
    const earTip = control(ear, 'ear.tip' + suffix, offset.x, offset.y, offset.z)
    faceBones.push(head, ear, earTip)
    return { s: j * 2 - 1, arm, hand, wrist, leg, knee, foot, toes, ear, earTip }
  })
  paint(head, faceBones, faceWeight)
  const pelvisStart = torso.position.y - legTop
  paint(torso, [torso, hip], (p) => smoothstep(-p.y, -0.11, pelvisStart), sides)

  const bandRest = collar?.quaternion.clone()
  function fitCollar() {
    if (!collar || !bandRest) return
    // Follow part of the neck tilt. Yaw stays with the chest so the
    // pendant hangs in front even when the player looks over a shoulder.
    axis.copy(up).applyQuaternion(neck.quaternion).lerp(up, 0.52)
    axis.y = Math.max(0.72, axis.y)
    collar.quaternion.setFromUnitVectors(up, axis.normalize()).multiply(bandRest)
  }
  function fitHead() {
    fitCollar()
    // A deep fold would invert the skin at the temple. Pass excess
    // rotation along the ear instead of abruptly stopping its motion.
    for (const { ear, earTip } of sides) {
      ear.scale.y = 1
      const angle = ear.rotation.x
      const flex = kind === 'bunny' ? .764 : .58
      const bend = flex * Math.tanh(angle / flex)
      ear.rotation.x = bend
      ear.rotation.z = 0.36 * Math.tanh(ear.rotation.z / 0.36)
      const tip = kind === 'bunny' ? .96 : .74
      earTip.rotation.x = tip * Math.tanh((earTip.rotation.x + .62 * (angle - bend)) / tip)
    }
  }

  root.updateWorldMatrix(true, true)
  const key = pieces[0]!.source
  let shape = shapes.get(key.geometry)
  if (!shape) {
    shape = sew(pieces, bones, root.matrixWorld)
    markCream(shape)
    shapes.set(key.geometry, shape)
  }
  const skin = new T.SkinnedMesh(shape, key.material)
  skin.name = 'plush-' + kind
  skin.receiveShadow = true
  skin.castShadow = key.castShadow
  // Keep the chest subtree pickable. Use the actor's coordinate frame
  // for skinning so y=0 stays at the ground even when the chest rolls.
  torso.add(skin)
  skin.matrixWorldAutoUpdate = false
  skin.matrixWorld = root.matrixWorld
  skin.bind(new T.Skeleton(bones), root.matrixWorld)
  // Conservative local envelope avoids a CPU skinning pass for bounds.
  skin.boundingSphere = new T.Sphere(new T.Vector3(0, coatCentre, 0), 3.6)
  addUndercoat(skin)
  return {
    skin,
    torso,
    socket,
    neck,
    head,
    headY,
    eyes,
    crown,
    muzzle,
    brows,
    tail,
    tailMid,
    tailEnd,
    longTail,
    hip,
    collar,
    fitHead,
    fitCollar,
    tag,
    scarf,
    ribbon,
    sides,
  }
}

const existing = new WeakMap<T.Group, ReturnType<typeof bind>>()
export function bindStudent(root: T.Group, kind: Friend) {
  let joints = existing.get(root)
  if (!joints) {
    joints = bind(root, kind)
    existing.set(root, joints)
  }
  return joints
}

const up = new T.Vector3(0, 1, 0)
const legDown = new T.Vector3(0, -1, 0)
const axis = new T.Vector3()
const hipFrame = new T.Quaternion()
const hipInverse = new T.Quaternion()

// The ankle is in actor coordinates. A sewn thigh has an invariant
// position in its pelvis, even when the chest is squashed or upside down.
export function fitLeg(
  { s, leg, pad, knee, foot }: { s: number; leg: T.Bone; pad: T.Vector3; knee: T.Bone; foot: T.Bone },
  orientation: T.Quaternion,
  { hip, torso }: Pick<ReturnType<typeof bind>, 'torso' | 'hip'>,
) {
  leg.position.set(s * 0.19, -0.035, 0)
    .applyQuaternion(hip.quaternion).add(hip.position)
    .multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position)
  hipFrame.multiplyQuaternions(torso.quaternion, hip.quaternion)
  hipInverse.copy(hipFrame).invert()
  axis.subVectors(pad, leg.position)
  const span = axis.length()
  // Solve in the pelvis frame to keep the knee pointing forward
  // through a somersault. The sole keeps its own world-space orientation.
  axis.applyQuaternion(hipInverse)
  leg.quaternion.setFromUnitVectors(legDown, axis.normalize())
  knee.position.y = -span * 0.5
  const bend = .36 - .17 * smoothstep(axis.z, .08, .82)
  knee.position.z = Math.sqrt(Math.max(0, 0.224 ** 2 - (span * 0.5) ** 2)) * bend
  knee.rotation.x = -0.204 * leg.rotation.x
  leg.quaternion.premultiply(hipFrame)
  foot.position.y = -span
  foot.quaternion.copy(leg.quaternion).invert().multiply(orientation)
}
