import type { MobileBudget } from '../mobile'
import { modelTextures } from '../mobileTextures'
import * as T from 'three'
import { armPose, sourceWeight } from './armPose'
import { fireEffects } from './fireEffects'
import { rifleSight } from './rifleSight'
import { weapons, arsenalURL } from '../arsenal'
import { downloadKit, equipmentBytes } from './download'
import { wardrobe } from './wardrobe'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  belt,
  gearSlots,
  motions,
  type FireProfile,
  type Inspection,
  type Item,
  type Markers,
  type Strafe,
  type Timing,
  type Variants,
  type PreviewClip,
} from '../strafe'

// Vite resolves this optional local file at build time. No disk paths or
// raw export folders are needed at runtime, and no GLB is fetched on foot.
const files = import.meta.glob<string>('@campus-project/viewmodels.glb', {
  eager: true,
  query: '?url',
  import: 'default',
})
export const projectURL = Object.values(files)[0]
type Action = (typeof groups)[number]
// Older colour-only bundles use constant surface parameters. When the
// matching metal/roughness maps are present, keep their authored channels.
const finish: Record<string, [number, number]> = {
  weapon_rif_ak47: [0.42, 0.48],
  weapon_pist_deagle: [0.72, 0.365],
  weapon_knife_butterfly: [0.67, 0.37],
}
const groups = [
  'idle',
  'draw',
  'inspect',
  'reload',
  'shoot',
  'slash',
  'stab',
  'prime',
  'throw',
  'silence',
  'cock',
] as const

function classify(clip: T.AnimationClip) {
  const knife = /^(light|heavy)_(hit|miss)[12]_butterfly$/.exec(clip.name)
  if (knife) return { item: belt[2], kind: (knife[1] === 'light' ? 'slash' : 'stab') as Action }
  const result =
    /^(idle|lookat|draw|reload|shoot)\d*_(?:empty_|slide_back_|draw_|transfix_)?(ak|deagle|butterfly)$/.exec(
      clip.name,
    )
  if (!result) throw Error('Invalid viewmodel animation ' + clip.name)
  const index = ['ak', 'deagle', 'butterfly'].indexOf(result[2]!)
  return { item: belt[index]!, kind: (result[1] === 'lookat' ? 'inspect' : result[1]) as Action }
}

function takeLabel(kind: Action, variant: number, multiple: boolean, name: string) {
  if (name === 'idle_slide_back_deagle') return '空仓挂机'
  if (kind === 'slash' || kind === 'stab') {
    const outcome = name.includes('_hit') ? '命中' : '挥空'
    return motions[kind] + ' · ' + outcome + (kind === 'slash' ? ' ' + ((variant % 2) + 1) : '')
  }
  if (kind === 'inspect' && /_(draw|transfix)_/.test(name))
    return (name.includes('_draw_') ? '取出检视 ' : '衔接检视 ') + ((variant % 2) + 1)
  if (kind === 'throw') return variant ? '低抛' : '高抛'
  if (kind === 'silence') return variant ? '装上消音器' : '拆下消音器'
  if (kind === 'shoot' && name.includes('elite'))
    return '开火 · ' + (variant % 2 ? '左手' : '右手') + (variant > 1 ? '最后一发' : '')
  if (kind === 'shoot' && name.includes('revolver')) return variant ? '速射' : '开火'
  if (kind === 'shoot') return variant ? '开火 · 最后一发' : motions.shoot
  if (kind === 'reload') return variant ? '空仓换匣' : motions.reload
  if (name === 'idle_deagle') return motions.idle
  return motions[kind] + (multiple ? ' ' + (variant + 1) : '')
}

type AnimationTable = Record<Action, T.AnimationClip[]>
function entry() {
  const clips: AnimationTable = {
    idle: [],
    draw: [],
    inspect: [],
    reload: [],
    shoot: [],
    slash: [],
    stab: [],
    prime: [],
    throw: [],
    silence: [],
    cock: [],
  }
  const timing: Timing = {}
  const variants: Variants = {}
  const choices: PreviewClip[] = []
  return { clips, timing, variants, choices, profile: undefined as FireProfile | undefined }
}

// The optional Arsenal exports still store metal / roughness / occlusion
// in RGB. The main rig and wardrobe have already been converted to glTF ORM.
// Swizzle at the two existing reads, including on the reduced mobile atlas.
function arsenalSurface(m: T.MeshStandardMaterial) {
  if (!m.metalnessMap || m.metalnessMap !== m.aoMap || m.roughnessMap !== m.aoMap) return
  const awp = m.name === 'weapon_snip_awp'
  const lens = m.name === 'shared_scope_lens'
  m.customProgramCacheKey = () => 'arsenal-mro-' + (awp ? 'awp' : lens ? 'glass' : 'body')
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', T.ShaderChunk.metalnessmap_fragment.replace('texelMetalness.b', 'texelMetalness.r'))
      .replace('#include <aomap_fragment>', T.ShaderChunk.aomap_fragment.replace('vAoMapUv ).r', 'vAoMapUv ).b'))
    if (!awp && !lens) return
    // The AWP eyepiece shares its material with the rest of the rifle.
    // Its circular UV island is separate from the adjustment ring. Keep
    // the curved normals so the sky reflection moves during inspection.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      ${awp ? `
        // The polymer and metal share one atlas. Retain the olive finish
        // under the outdoor sky without tinting worn metal or fasteners.
        float stock = smoothstep(.005,.023,min(diffuseColor.r, diffuseColor.g) - diffuseColor.b);
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.22,1.34,.78), stock * (1. - metalnessFactor));
        vec2 pane = (vMapUv - vec2(.24082,.03736)) / .0147;
        float glass = 1. - smoothstep(.995,1.08,length(pane));
      ` : 'float glass = 1.;'}
      if(glass > 0.){
        vec3 ray = reflect(-normalize(vViewPosition),normal);
        float sky = smoothstep(-.19,.2,ray.y + .38*ray.x);
        float glint = smoothstep(.065,.15,ray.y + .38*ray.x);
        vec3 tint = mix(vec3(.017,.036,.05),vec3(.055,.165,.21),sky);
        tint += vec3(.042,.068,.068)*glint;
        ${awp ? 'tint *= 1. - .55*smoothstep(.66,1.,length(pane));' : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb,tint,glass);
        roughnessFactor = mix(roughnessFactor,.13,glass);
        metalnessFactor = mix(metalnessFactor,.46,glass);
      }
      `,
    )
  }
}

function prepareSurfaces(root: T.Object3D, attachment = false) {
  const meshes = new Set<T.BufferGeometry>()
  const skeletons = new Set<T.Skeleton>()
  const materials = new Set<T.Material>()
  const maps = new Set<T.Texture>()
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    obj.castShadow = obj.receiveShadow = true
    obj.frustumCulled = false
    meshes.add(obj.geometry)
    if (obj instanceof T.SkinnedMesh) skeletons.add(obj.skeleton)
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (attachment && m instanceof T.MeshStandardMaterial && !materials.has(m)) arsenalSurface(m)
      materials.add(m)
      const pbr = finish[m.name] ?? (attachment ? ([0.55, 0.48] as const) : undefined)
      if (pbr && m instanceof T.MeshStandardMaterial && !m.metalnessMap && !m.roughnessMap) {
        m.metalness = pbr[0]
        m.roughness = pbr[1]
      }
      for (const v of Object.values(m))
        if (v instanceof T.Texture) {
          maps.add(v)
          v.anisotropy = 4
        }
    }
  })
  const hooks = [...materials].map((material) => {
    const { onBeforeCompile, customProgramCacheKey } = material
    return () => {
      material.onBeforeCompile = onBeforeCompile
      material.customProgramCacheKey = customProgramCacheKey
      material.needsUpdate = true
    }
  })
  return {
    hooks,
    dispose() {
      for (const resource of [...meshes, ...skeletons, ...materials, ...maps]) resource.dispose()
      for (const texture of maps) texture.image?.close?.()
    },
  }
}

function describe(item: Item, slot: T.Object3D, data: ReturnType<typeof entry>) {
  const { clips, timing, variants, choices } = data
  if (!slot || !clips.idle.length || !clips.draw.length || !clips.inspect.length)
    throw Error('Incomplete viewmodel ' + item)
  const profile: FireProfile | undefined = slot.userData.profile
  if (profile && (clips.shoot.length || clips.throw.length)) {
    if (
      profile.reloadAt.length !== clips.reload.length ||
      !profile.reloadAt.every((at, j) => at > 0 && at <= clips.reload[j]!.duration)
    )
      throw Error('Invalid reload marker ' + item)
    data.profile = profile
  }
  const markers: Record<string, Markers> | undefined = slot.userData.markers
  if (markers) timing.markers = {}
  if (!slot.userData.kinds && clips.inspect.some((c) => c.name.includes('_draw_'))) {
    const base = clips.inspect.filter((c) => /^lookat\d+_ak$/.test(c.name)).length
    if (base * 3 !== clips.inspect.length) throw Error('Incomplete draw inspection ' + item)
    timing.inspectBase = base
  }
  const inspection: Inspection | undefined =
    slot.userData.inspection ??
    (slot.userData.kinds && clips.inspect.length
      ? { weights: clips.inspect.map(() => 1), enter: 0.11, cancel: 0.15, restart: 0.13, offset: 0 }
      : undefined)
  if (inspection) {
    if (
      inspection.weights.length !== (timing.inspectBase ?? clips.inspect.length) ||
      !inspection.weights.every((v) => Number.isFinite(v) && v > 0) ||
      ![inspection.enter, inspection.restart, inspection.cancel].every((t) => t > 0 && Number.isFinite(t)) ||
      !(inspection.offset >= 0 && inspection.offset < 1)
    )
      throw Error('Invalid inspect graph ' + item)
    timing.inspection = inspection
  }
  for (const id of groups) {
    const takes = clips[id]
    if (!takes.length) continue
    if (markers && timing.markers)
      timing.markers[id] = takes.map((c) => {
        const mark = markers[c.name] ?? {}
        if (
          mark.loop &&
          !(mark.loop[0] >= 0 && mark.loop[0] < mark.loop[1] && mark.loop[1] <= c.duration + 1e-5)
        )
          throw Error('Invalid loop ' + c.name)
        return mark
      })
    // The two single-sample resting poses need no advancing clock.
    if (takes[0]!.duration > 0) timing[id] = takes[0]!.duration
    if (takes.length > 1) variants[id] = takes.map((c) => c.duration)
    takes.forEach((clip, variant) => {
      const label = takeLabel(id, variant, takes.length > 1, clip.name)
      choices.push({ motion: id, variant, duration: clip.duration, label })
    })
  }
}

export async function loadProjectRig(url: string, signal?: AbortSignal, budget?: MobileBudget) {
  const bytes = await downloadKit('rig', url, signal)
  signal?.throwIfAborted()
  const { scene, animations } = await modelTextures(new GLTFLoader(), budget, signal).parseAsync(
    bytes,
    T.LoaderUtils.extractUrlBase(url),
  )
  const mixer = new T.AnimationMixer(scene)
  const originalPose = armPose(scene, animations)
  let pose = originalPose
  const catalog = new Map<Item, ReturnType<typeof entry>>(belt.map((i) => [i, entry()]))
  for (const clip of animations) {
    const { item, kind } = classify(clip)
    if (!Number.isFinite(clip.duration) || clip.duration < 0 || (!clip.duration && kind !== 'idle'))
      throw Error('Invalid viewmodel timeline')
    catalog.get(item)!.clips[kind].push(clip)
  }
  const mounted = belt.map((item, i) => {
    const slot = scene.getObjectByName('mounted_' + i)!
    describe(item, slot, catalog.get(item)!)
    slot.name = item
    return slot
  })
  const originals = new Map(catalog)
  scene.name = 'project-viewmodel'
  scene.rotation.y = Math.PI
  scene.scale.setScalar(100)
  const surfaces = prepareSurfaces(scene)
  // These are templates for the transient ejection layer only.
  const casings = [0, 1].map((i) => scene.getObjectByName('slot' + i + '_casing') as T.Mesh | undefined)
  for (const casing of casings) casing?.removeFromParent()
  const uniforms = wardrobe(scene, budget, signal)
  const [effects] = await Promise.all([fireEffects(scene, casings, signal), uniforms?.restore()])
  const hooks = surfaces.hooks
  let active: T.AnimationAction | undefined
  const stack: T.AnimationClip[] = []
  type Addon = {
    mount: T.Object3D
    sight?: ReturnType<typeof rifleSight>
    pose: ReturnType<typeof armPose>
    silencer?: T.Object3D
    surfaces: ReturnType<typeof prepareSurfaces>
    animations: T.AnimationClip[]
  }
  const extras = new Map<Item, Addon>()
  const socket = scene.getObjectByName('wpn')!
  function release(addon: Addon) {
    addon.mount.removeFromParent()
    for (const clip of addon.animations) mixer.uncacheClip(clip)
    addon.surfaces.dispose()
  }
  function stop() {
    pose.reset()
    active?.stop()
    active = undefined
  }
  // Parse off the live hierarchy. An interrupted download or invalid bundle
  // leaves the weapon, magazine and mixer of the current frame intact.
  async function prepareWeapon(id: number, request: AbortSignal) {
    const weapon = weapons[id]!
    const item = gearSlots[weapon.slot]!
    if (id < 3)
      return {
        dispose() {},
        apply() {
          stop()
          const current = extras.get(item)
          if (current) release(current)
          extras.delete(item)
          const data = originals.get(item)!
          catalog.set(item, data)
          pose = originalPose
          return data
        },
      }
    const path = arsenalURL(weapon.key + '.glb')
    if (!path) throw Error('Missing equipment')
    const bytes = await equipmentBytes(path, request)
    request.throwIfAborted()
    const { scene: source, animations: takes } = await modelTextures(
      new GLTFLoader(),
      budget,
      request,
    ).parseAsync(bytes, T.LoaderUtils.extractUrlBase(path))
    const surfaces = prepareSurfaces(source, true)
    const prefix = 'armory' + id + '_'
    const mount = source.getObjectByName(prefix + 'mount')!
    const data = entry()
    try {
      request.throwIfAborted()
      if (mount?.userData.id !== id) throw Error('Invalid model')
      const kinds: Partial<Record<Action, string[]>> = mount.userData.kinds
      for (const k of groups)
        for (const name of kinds[k] ?? []) {
          const clip = takes.find((t) => t.name === name)
          if (!clip || !Number.isFinite(clip.duration) || (k !== 'idle' && clip.duration <= 0))
            throw Error('Invalid clip ' + name)
          data.clips[k].push(clip)
        }
      describe(item, mount, data)
    } catch (error) {
      surfaces.dispose()
      throw error
    }
    return {
      dispose: surfaces.dispose,
      apply() {
        stop()
        // Reparent without preserving world coordinates. The supplied
        // local socket transform already references this exact hand rig.
        socket.add(mount)
        mount.visible = false
        let constraints: ReturnType<typeof armPose>
        try {
          constraints = armPose(scene, takes, prefix)
        } catch (error) {
          mount.removeFromParent()
          throw error
        }
        const current = extras.get(item)
        if (current) release(current)
        extras.set(item, {
          mount,
          sight: weapon.group === 'rifle' && weapon.scope ? rifleSight(mount) : undefined,
          pose: constraints,
          surfaces,
          animations: takes,
          silencer: mount.getObjectByName(prefix + 'silencer'),
        })
        catalog.set(item, data)
        pose = originalPose
        return data
      },
    }
  }
  const detach = () => {
    effects?.scene.removeFromParent()
    effects?.clear()
    scene.removeFromParent()
    stop()
    for (const restore of hooks) restore()
    for (const extra of extras.values()) for (const restore of extra.surfaces.hooks) restore()
  }
  function selected(w: Strafe) {
    return w.playing && catalog.get(w.item)!.clips[w.playing as keyof AnimationTable]?.[w.variant]
  }
  function sample(clip: T.AnimationClip, seconds: number) {
    const action = mixer.clipAction(clip)
    if (active !== action) {
      active?.stop()
      active = action
      action.reset().setLoop(T.LoopOnce, 1).play()
      action.clampWhenFinished = action.paused = true
    }
    // One mixer on one skeleton. The original wpn, wrist, fingers, bolt,
    // clip and hinge keys are all sampled at the same unscaled second.
    action.time = Math.min(seconds, clip.duration)
    mixer.update(0)
  }
  const aperture = new T.Vector4(0, 0, 0, 0)
  function draw(w: Strafe, camera: T.PerspectiveCamera, aspect: number, focus = 0) {
    const list = catalog.get(w.item)!.clips
    const source = selected(w)
    const lockedOpen = w.magazine?.rounds === 0 && list.idle.length > 1
    const rest = list.idle[lockedOpen ? 1 : 0]!
    const index = gearSlots.indexOf(w.item)
    const addon = extras.get(w.item)
    const desired = addon?.pose ?? originalPose
    if (pose !== desired) {
      stop()
      pose = desired
    }
    scene.visible = !w.scope || !!addon?.sight
    scene.rotation.set(0, Math.PI, 0)
    for (let i = 0; i < mounted.length; i++) mounted[i]!.visible = i === index && !addon
    for (const extra of extras.values()) extra.mount.visible = extra === addon
    pose.before(w)
    // Evaluate interrupted actions oldest first. Each pass uses the same
    // grip constraints, even when F restarts the very same clip.
    let weight = 0
    stack.length = 0
    for (const layer of w.outgoing) {
      const clip = (layer.motion && list[layer.motion as Action]?.[layer.variant]) ?? rest
      stack.push(clip)
      sample(clip, layer.seconds)
      if (weight) pose.mix(w.melee, weight)
      pose.capture(w.melee)
      weight = sourceWeight(layer)
    }
    sample(source || rest, source ? w.seconds : 0)
    if (weight) {
      pose.mix(w.melee, weight)
      stack.push(source || rest)
      pose.alignSpins(w, stack)
    }
    pose.after(w)
    if (addon?.silencer)
      addon.silencer.scale.setScalar(w.unsilenced.has(w.weaponId) && w.playing !== 'silence' ? 0.0001 : 1)
    const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.44, 1.4)
    // Make room for the support wrist and the grip on portrait displays.
    // This offset is constant for a viewport, independent of time or take.
    const portrait = 1 - T.MathUtils.smoothstep(aspect, 0.46, 0.93)
    scene.position.set(-2.8 * portrait, -5 * portrait, -14 * portrait)
    camera.fov = 52 + narrow * 19
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    aperture.set(0, 0, 0, 0)
    if (focus > 0) addon?.sight?.(scene, camera, focus, aperture)
    return false
  }
  return {
    scene,
    aperture,
    uniforms,
    effects,
    clipName: (w: Strafe) => selected(w)?.name,
    draw,
    prepareWeapon,
    detach,
    forItem: (item: Item) => catalog.get(item)!,
    dispose() {
      detach()
      effects?.dispose()
      uniforms?.dispose()
      mixer.uncacheRoot(scene)
      for (const addon of extras.values()) release(addon)
      extras.clear()
      surfaces.dispose()
    },
  }
}
