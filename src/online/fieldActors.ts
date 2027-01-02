import * as T from 'three'
import { arsenalURL, weapons } from '../real3d/arsenal'
import { readField, fieldGear, type Gear, type FieldPack, type Segment } from '../real3d/fieldPack'
import { flags } from './protocol'
import { roster, type Floor } from './players'
import type { Footprint } from '../binhai3d/model'
import { ragdoll } from './ragdoll'
import { contactShadows } from './contactShadows'
import { throwEffects } from '../real3d/throwEffects'
import { he, incendiary } from '../real3d/throwPhysics'
import { smokePrograms } from '../real3d/smokeScreen'
import { casterLayer, casterMaterial } from '../real3d/playerShadows'

type Joint = { name: string; parent: number; p?: number[]; q?: number[] }
type Outfit = {
  name: string
  bones: Joint[]
  eyes: number[][]
  texture: Segment
  positions: Segment
  indices: Segment
  normal: Segment
  uv: Segment
  skin: Segment
  weight: Segment
}
type Take = { time: number; frames: number; base: Segment; channels: Segment; data: Segment }
type Squad = { models: Outfit[]; clips: Record<string, Take> }
const bonesPerPose = 72
const stride = bonesPerPose * 7
const directions = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const strideLength = (mask: number, speed: number) => mask & flags.duck ? 1.39 : speed < 3.15 ? 1.76 : 3.85

// Expand only actions that are actually played. All peers sampling the same
// take share one array regardless of their life, outfit or animation clock.
function tracks(file: FieldPack<Squad>) {
  const cache = new Map<number, Int16Array>()
  return function read(name: string, elapsed: number, loop = false) {
    const spec = file.meta.clips[name]!
    const key = spec.base[0]
    let data = cache.get(key)
    if (!data) {
      const base = file.i16(spec.base),
        delta = file.i16(spec.data)
      data = new Int16Array(stride * spec.frames)
      for (let frame = 0; frame < spec.frames; frame++) data.set(base, frame * stride)
      let at = 0
      for (const channel of file.u16(spec.channels)) {
        for (let i = channel + stride; i < data.length; i += stride)
          data[i] = data[i - stride]! + delta[at++]!
      }
      cache.set(key, data)
    }
    const progress = loop ? elapsed % 1 : Math.min(1, elapsed / Math.max(0.0001, spec.time))
    const frame = progress * (spec.frames - 1),
      left = Math.floor(frame)
    return { data, at: left * stride, next: Math.min(spec.frames - 1, left + 1) * stride, t: frame - left }
  }
}

function fabric(map: T.Texture, eyes: number[][]) {
  const cloth = new T.MeshStandardMaterial({ map, roughness: 0.81, metalness: 0.035 })
  const shield = cloth.clone()
  shield.emissive.set('#0d4d60')
  // The original albedo has white sclera; align the dark irises with the
  // supplied eye sockets in bind space so no extra draw is needed per head.
  for (const mat of [cloth, shield])
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.eyeLeft = { value: new T.Vector3().fromArray(eyes[0]!) }
      shader.uniforms.eyeRight = { value: new T.Vector3().fromArray(eyes[1]!) }
      shader.vertexShader =
        'varying vec3 restPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nrestPosition = position;',
        )
      shader.fragmentShader =
        'varying vec3 restPosition; uniform vec3 eyeLeft, eyeRight;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      vec3 dEye=restPosition-(restPosition.x>0.?eyeLeft:eyeRight);
      if(dEye.z>.007 && dEye.z<.019 && dot(dEye.xy,dEye.xy)<.00024){
        float iris=1.-smoothstep(.005,.008,length(dEye.xy));
        diffuseColor.rgb *= mix(vec3(.58),vec3(.055,.045,.045),iris);
      }
    `,
        )
    }
  return { cloth, shield }
}
function muzzle() {
  return new T.MeshBasicMaterial({ color: '#ffd698', toneMapped: false })
}

// Keep one material for each program alive between spawns. These
// representatives only take part in compile(), never in a draw call.
// No player model, skeleton, clothing image or projectile is uploaded.
export function fieldPrograms(mobile: boolean) {
  const group = new T.Group()
  const map = new T.Texture()
  map.colorSpace = T.SRGBColorSpace
  const { cloth, shield } = fabric(map, [[0, 0, 0], [0, 0, 0]])
  const glow = muzzle()
  const plate = new T.SpriteMaterial({ map, depthWrite: false, toneMapped: false })
  const library = fieldGear()
  const contact = contactShadows(1.35, 1.1)
  const shade = contact.create()
  const effects = throwEffects(() => 0, mobile)
  const samples = [he, incendiary].map(weapon => effects.make({ id: 0, weapon, x: 0, y: 0, z: 0 })!)
  const smoke = smokePrograms(mobile, true)
  const geometry = new T.BufferGeometry()
  const caster = casterMaterial()
  smoke.screen.add(new T.SkinnedMesh(geometry, caster), new T.Mesh(geometry, caster))
  group.add(
    new T.SkinnedMesh(geometry, cloth),
    new T.Mesh(geometry, glow),
    new T.Mesh(geometry, library.material),
    new T.Sprite(plate),
    shade,
  )
  for (const effect of samples) group.add(effect.mesh)
  return {
    group,
    screen: smoke.screen,
    dispose() {
      for (const sample of samples) sample.dispose()
      effects.dispose()
      smoke.dispose()
      caster.dispose()
      for (const part of [geometry, map, cloth, shield, glow, plate, library, shade, contact])
        part.dispose()
    },
  }
}

// Reflection, colour and sun cameras render separately. As long as the
// actor has the same world transform and animation sample, all three can
// use one bone palette. Physics owns the joints following a fall.
class FieldSkeleton extends T.Skeleton {
  private readonly transform = new T.Matrix4()
  private uploaded = -1
  revision = 0
  physics = false
  private readonly body: T.SkinnedMesh

  constructor(bones: T.Bone[], body: T.SkinnedMesh) {
    super(bones)
    this.body = body
  }

  override update() {
    if (!this.physics && this.uploaded === this.revision && this.transform.equals(this.body.matrixWorld)) return
    super.update()
    this.transform.copy(this.body.matrixWorld)
    this.uploaded = this.revision
  }
}

// The room changes pose only in update(). The same character can
// appear in the water, colour buffer and sun within one tick. Reuse
// the existing joint transforms only for an unchanged standing rig.
class FieldBody extends T.SkinnedMesh {
  private revision = -1
  override updateMatrixWorld(force?: boolean) {
    const rig = this.skeleton as FieldSkeleton | undefined
    if (rig && !rig.physics && this.parent) {
      // The mesh has an identity local transform. Its parent is the
      // world-space runner, including any interpolation corrections.
      if (this.revision === rig.revision && this.matrixWorld.equals(this.parent.matrixWorld)) return
      this.revision = rig.revision
    } else this.revision = -1
    super.updateMatrixWorld(force)
  }
}

function uniform(file: FieldPack<Squad>, model: Outfit, image?: HTMLImageElement) {
  const map = new T.Texture(image)
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = !!image
  const { cloth, shield } = fabric(map, model.eyes)
  const shape = new T.BufferGeometry()
  shape.setIndex(new T.BufferAttribute(file.u16(model.indices), 1))
  const packed = file.i16(model.positions)
  const positions = new Float32Array(packed.length)
  for (let i = 0; i < packed.length; i++) positions[i] = packed[i]! / 10000
  shape.setAttribute('position', new T.BufferAttribute(positions, 3))
  if (image) {
    shape.setAttribute('normal', new T.BufferAttribute(file.i8(model.normal), 3, true))
    shape.setAttribute('uv', new T.BufferAttribute(file.u16(model.uv), 2, true))
  }
  shape.setAttribute('skinIndex', new T.BufferAttribute(file.u8(model.skin), 4))
  shape.setAttribute('skinWeight', new T.BufferAttribute(file.u8(model.weight), 4, true))
  // Find the flanks and pack of each *outfit* once, in bind space. Sample
  // just these vertices when a player falls, never the full skin per frame.
  const idx = shape.getAttribute('skinIndex')
  // Extra bones after the common skeleton vary with the outfit. A pouch
  // on one suit can have the same index as a thigh twist on another.
  const supports = ['pelvis', 'spine_2', 'spine_2', 'head_0', 'arm_upper_l', 'arm_upper_r', 'leg_upper_l', 'leg_upper_r']
  const groups = model.bones.map(({ name }) => {
    if (/^(pelvis|spine_[01]|jiggle_holster)$/.test(name)) return 0
    if (/^(spine_2|jiggle_(front|back|primary))/.test(name)) return 1
    if (/^(spine_3|clavicle_)/.test(name)) return 2
    if (name === 'head_0') return 3
    if (/^arm_upper_/.test(name)) return name.startsWith('arm_upper_L') ? 4 : 5
    if (/^leg_upper_/.test(name)) return name.startsWith('leg_upper_L') ? 6 : 7
    return -1
  })
  const directions: [number, number, number][] = []
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++)
    if (x || y || z) directions.push([x, y, z])
  // Oblique supports around the lower edge of a tank, pack or helmet.
  for (const side of [-1, 1]) for (const height of [-.5, .5])
    directions.push([side, height, 0], [0, height, side], [-.33, height, side], [.33, height, side])
  // Allocate each bone's contiguous range in first-vertex order. This
  // preserves which vertex wins a tie and the order of the support points.
  const ranges = new Int32Array(supports.length).fill(-1)
  const extremes = new Int32Array(supports.length * directions.length)
  let used = 0
  for (let i = 0; image && i < idx.count; i++) {
    const group = groups[idx.getX(i)] ?? -1
    // The divers' belt hangs below the hip. Use the binding, not a
    // height cut, to distinguish the belt from the upper leg.
    if (group < 0) continue
    const offset = ranges[group]!
    if (offset < 0) {
      ranges[group] = used
      extremes.fill(i, used, used + directions.length)
      used += directions.length
      continue
    }
    const px = positions[3 * i]!, py = positions[3 * i + 1]!, pz = positions[3 * i + 2]!
    for (let j = 0; j < directions.length; j++) {
      const dir = directions[j]!, at = extremes[offset + j]! * 3
      if ((px - positions[at]!) * dir[0] + (pz - positions[at + 2]!) * dir[2] + (py - positions[at + 1]!) * dir[1] > 0)
        extremes[offset + j] = i
    }
  }
  const vertices = [...new Set(extremes.subarray(0, used))]
  function create() {
    const body = new FieldBody(shape, cloth)
    body.layers.enable(casterLayer)
    body.name = model.name
    const bones = model.bones.map(({ name, p, q }) => {
      const b = new T.Bone()
      b.name = name
      if (p) b.position.fromArray(p)
      if (q) b.quaternion.fromArray(q)
      return b
    })
    model.bones.forEach(({ parent }, i) => (bones[parent] ?? body).add(bones[i]!))
    const skeleton = new FieldSkeleton(bones, body)
    body.bind(skeleton)
    // The packer re-bases the weapon pivot to the chest after binding.
    bones[6]!.add(bones[67]!)
    body.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 2.5)
    body.receiveShadow = true
    function padding(detailed = true) {
      body.parent!.updateMatrixWorld(true)
      return vertices.flatMap(i => {
        const group = groups[idx.getX(i)]!
        if (!detailed && group > 1) return []
        return [{ upper: group === 1, bone: supports[group]!,
          point: body.getVertexPosition(i, new T.Vector3()).applyMatrix4(body.matrixWorld) }]
      })
    }
    return { body, bones, padding, skeleton }
  }
  return {
    create,
    cloth,
    shield,
    dispose() {
      map.dispose()
      shape.dispose()
      cloth.dispose()
      shield.dispose()
    },
  }
}

export async function prepareField(projectionOnly = false) {
  const [file, primary, utility, simulation] = await Promise.all([
    readField<Squad>('squad'),
    readField<Gear>('equipment'),
    readField<Gear>('ordnance'),
    !projectionOnly && arsenalURL('squad-physics.bin') && typeof WebAssembly !== 'undefined'
      ? import('./fieldPhysics').then(m => m.preparePhysics()).catch(error => {
          if (import.meta.env.DEV) console.warn('Field physics unavailable', error)
          return undefined
        })
      : undefined,
  ])
  const images = projectionOnly ? [] : await Promise.all(
    file.meta.models.map(async (model) => {
      const url = URL.createObjectURL(new Blob([file.u8(model.texture)], { type: 'image/webp' }))
      try {
        const image = new Image()
        image.src = url
        await image.decode()
        return image
      } finally {
        URL.revokeObjectURL(url)
      }
    }),
  )
  return (scene: T.Object3D, floor: Floor, walls: Footprint[] = []) => {
    const physics = simulation?.(floor, walls)
    const sample = tracks(file)
    const suits = file.meta.models.map((m, i) => (projectionOnly ? undefined : uniform(file, m, images[i]!)))
    const library = fieldGear([primary, utility], projectionOnly)
    const contact = contactShadows(1.35, 1.1)
    const burst = new T.OctahedronGeometry(0.058)
    const glow = muzzle()
    const q = new T.Quaternion(),
      q2 = new T.Quaternion(),
      at = new T.Vector3(),
      to = new T.Vector3()
    return roster(
      false,
      (first) => {
        const root = new T.Group()
        root.name = 'runner-' + first.id
        root.userData.fieldCaster = true
        const slot = file.meta.models[first.skin] ? first.skin : 0
        const suit = (suits[slot] ??= uniform(file, file.meta.models[slot]!))
        const { body, bones, padding, skeleton } = suit.create()
        const shadow = contact.create(),
          flash = new T.Mesh(burst, glow)
        flash.visible = false
        flash.scale.set(2.5, 0.8, 0.8)
        bones[68]!.add(flash)
        root.add(body, shadow)
        scene.add(root)
        const anchors = new Map(bones.map((b) => [b.name, b]))
        let gear: ReturnType<typeof library.parts> = []
        let restKey = '',
          restSince = -Infinity,
          settled = false
        const restAt = new T.Vector3()
        let lastId = -1,
          life = -1,
          last = 0,
          refill = 0,
          step = 0,
          prevFlags = -1,
          changeAt = 0
        return {
          root,
          collapse(p, hit, fromView) {
            skeleton.physics = true
            let previous, displayed
            if (physics && hit.impact) {
              if (fromView) displayed = physics.capture(p, root, bones).parts
              // Use the same take and gait phase on both clients. The local
              // first-person actor has no third-person pose from last frame.
              const speed = Math.hypot(hit.vx, hit.vz)
              const poseAt = (tick: number) => {
                step = (tick / 64 * speed / strideLength(p.flags, speed)) % 1
                life = -1
                last = 0
                this.update({ ...p, vx: hit.vx, vz: hit.vz }, 2, 0, tick / 64, 0)
              }
              if (speed > .22 && !(p.flags & flags.air)) {
                poseAt(hit.impact.tick - 1)
                previous = physics.capture(p, root, bones).parts
              }
              poseAt(hit.impact.tick)
            }
            flash.visible = false
            body.material = suit.cloth
            if (physics) {
              body.frustumCulled = false
              return physics.release(p, hit, root, bones, shadow,
                gear.filter(g => g.mesh.visible).map(g => g.mesh), padding(), previous, displayed)
            }
            for (const part of gear) part.mesh.visible = false
            const chain = (...ids: number[]) => ids.map(i => bones[i]!)
            return ragdoll(p, hit, {
              pelvis: bones[2]!, chest: bones[6]!, neck: bones[7]!, head: bones[8]!, padding: padding(false),
              legs: [chain(57, 58, 59, 60), chain(62, 63, 64, 65)],
              arms: [chain(10, 11, 12, 14), chain(34, 35, 36, 38)],
            }, shadow, floor, walls)
          },
          update(p, elapsed, dt, time, distance) {
            const newLife = life !== p.life
            const different = lastId !== p.weapon
            const mask = p.flags
            if (
              !newLife &&
              !different &&
              mask === prevFlags &&
              elapsed > 0.12 &&
              !flash.visible &&
              time - last < (distance > 46 ? 0.08 : distance > 20 ? 0.04 : 0.016)
            )
              return false
            dt = last ? Math.min(0.12, time - last) : dt
            last = time
            const transition = newLife || different || mask !== prevFlags
            if (transition) changeAt = time
            prevFlags = mask
            if (different) {
              for (const part of gear) part.mesh.removeFromParent()
              gear = library.parts(p.weapon)
              for (const part of gear) {
                part.mesh.layers.enable(casterLayer)
                anchors.get(part.anchor)!.add(part.mesh)
              }
              lastId = p.weapon
            }
            life = p.life
            const low = !!(p.flags & flags.duck)
            const air = !!(p.flags & flags.air)
            const bare = !!(p.flags & flags.bare)
            const w = weapons[p.weapon]!
            for (const part of gear)
              part.mesh.visible =
                (!bare || !part.suppressor) &&
                !(w.slot === 3 && (p.anim === 8 || p.anim === 13) && elapsed > 0.12 && elapsed < 0.85)
            const speed = Math.hypot(p.vx, p.vz)
            const style = w.slot === 0 ? 'rifle' : w.slot === 1 ? 'pistol' : 'knife'
            let base = (low ? 'low' : 'idle') + p.weapon,
              playAt = 0
            if (p.flags & flags.refill) {
              if (!refill || different || newLife) refill = time
              const key = 'reload' + p.weapon
              if (file.meta.clips[key]) {
                base = key
                playAt = time - refill
              }
            } else {
              refill = 0
              let key = ''
              if (p.anim === 8 && w.slot < 2)
                key = w.key === 'elite' && p.ammo % 2 ? 'left' : 'shoot' + p.weapon
              if ((p.anim === 8 || p.anim === 13) && w.slot === 3) key = p.anim === 13 ? 'underhand' : 'throw'
              if ((p.anim === 9 || p.anim === 10) && w.slot === 2)
                key = (p.anim === 9 ? 'stab' : 'slash') + (w.key === 'push' ? 'Push' : '')
              if (key && elapsed < file.meta.clips[key]!.time) {
                base = key
                playAt = elapsed
              }
            }
            // The rest and crouch tracks always sample frame zero. Let a
            // change of pose finish blending before parking the skeleton.
            // Even without velocity a correction can move a runner up a
            // step and invalidate the contact patch.
            const parked = !air && speed <= .22 && !(mask & flags.refill) &&
              base === (low ? 'low' : 'idle') + p.weapon && !flash.visible
            if (!parked || transition || base !== restKey ||
                restAt.x !== p.x || restAt.y !== p.y || restAt.z !== p.z) {
              restKey = parked ? base : ''
              restSince = time
              restAt.set(p.x, p.y, p.z)
              settled = false
            } else if (settled) return false
            else if (time - restSince > .96) settled = true
            skeleton.revision++
            const arms = sample(base, playAt)
            let legs = arms
            if (air) legs = sample('air_' + style, 0)
            else if (speed > 0.22) {
              const direction = Math.atan2(p.vx, -p.vz) - p.yaw
              const sector = ((Math.round((direction * 4) / Math.PI) % 8) + 8) % 8
              const gait = low ? 'crouch' : speed < 3.15 ? 'walk' : 'run'
              step += (dt * speed) / strideLength(mask, speed)
              legs = sample(gait + '_' + directions[sector] + '_' + style, step, true)
            } else if (low && base !== 'low' + p.weapon) legs = sample('low' + p.weapon, 0)
            // Snap to the last pose once, even if a background tab skipped
            // the end of the transition. Only then can we skip skinning.
            const fade = settled || newLife || dt > 0.1 ? 1 : 1 - Math.exp(-dt * (time - changeAt < 0.13 ? 21 : 47))
            for (let i = 0; i < bonesPerPose; i++) {
              const track = i < 3 || (i >= 57 && i < 67) ? legs : arms
              const a = track.at + i * 7,
                b = track.next + i * 7
              const joint = bones[i]!
              at.fromArray(track.data, a)
                .lerp(to.fromArray(track.data, b), track.t)
                .multiplyScalar(1 / 8000)
              q.fromArray(track.data, a + 3)
                .normalize()
                .slerp(q2.fromArray(track.data, b + 3).normalize(), track.t)
              if (i === 3) q.premultiply(q2.copy(bones[2]!.quaternion).invert())
              joint.position.lerp(at, fade)
              joint.quaternion.slerp(q, fade)
            }
            body.material = p.flags & flags.shield ? suit.shield : suit.cloth
            flash.visible =
              !!p.hp &&
              elapsed < 0.065 &&
              p.anim === 8 &&
              w.slot < 2 &&
              (bare || !['m4a1_silencer', 'usp_silencer', 'mp5sd'].includes(w.key))
            if (flash.visible) flash.position.copy(bones[71]!.position)
            const lift = Math.max(0, p.y - floor(p.x, p.z))
            shadow.position.set(0, 0.018 - lift, 0)
            shadow.scale.set(1 + lift * 0.25, 1, 1)
            return true
          },
          dispose() {
            shadow.dispose()
            body.skeleton.dispose()
          },
        }
      },
      () => {
        physics?.dispose()
        for (const suit of suits) suit?.dispose()
        library.dispose()
        for (const resource of [contact, burst, glow]) resource.dispose()
      },
      physics?.step,
    )
  }
}
