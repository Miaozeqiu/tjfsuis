import type { MobileBudget } from '../mobile'
import { modelTextures } from '../mobileTextures'
import * as T from 'three'
import { armPose, sourceWeight } from './armPose'
import { fireEffects } from './fireEffects'
import { wardrobe } from './wardrobe'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  belt,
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
const files = import.meta.glob<string>('./project.local/viewmodels.glb', {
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
const groups = ['idle', 'draw', 'inspect', 'reload', 'shoot', 'slash', 'stab'] as const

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
  }
  const timing: Timing = {}
  const variants: Variants = {}
  const choices: PreviewClip[] = []
  return { clips, timing, variants, choices, profile: undefined as FireProfile | undefined }
}

export async function loadProjectRig(url: string, signal?: AbortSignal, budget?: MobileBudget) {
  const { scene, animations } = await modelTextures(new GLTFLoader(), budget, signal).loadAsync(url)
  const mixer = new T.AnimationMixer(scene)
  const pose = armPose(scene, animations)
  const catalog = new Map(belt.map(i => [i, entry()]))
  for (const clip of animations) {
    const { item, kind } = classify(clip)
    if (!Number.isFinite(clip.duration) || clip.duration < 0 || (!clip.duration && kind !== 'idle'))
      throw Error('Invalid viewmodel timeline')
    catalog.get(item)!.clips[kind].push(clip)
  }
  const mounted = belt.map((item, i) => {
    const slot = scene.getObjectByName('mounted_' + i)
    const { clips, timing, variants, choices } = catalog.get(item)!
    if (!slot || !clips.idle.length || !clips.draw.length || !clips.inspect.length)
      throw Error('Incomplete viewmodel ' + item)
    slot.name = item
    const profile: FireProfile | undefined = slot.userData.profile
    if (profile && clips.shoot.length) {
      if (
        profile.reloadAt.length !== clips.reload.length ||
        !profile.reloadAt.every((at, j) => at > 0 && at <= clips.reload[j]!.duration)
      )
        throw Error('Invalid reload marker ' + item)
      catalog.get(item)!.profile = profile
    }
    const markers: Record<string, Markers> | undefined = slot.userData.markers
    if (markers) timing.markers = {}
    if (clips.inspect.some(c => c.name.includes('_draw_'))) {
      const base = clips.inspect.filter(c => /^lookat\d+_ak$/.test(c.name)).length
      if (base * 3 !== clips.inspect.length) throw Error('Incomplete draw inspection ' + item)
      timing.inspectBase = base
    }
    const inspection: Inspection | undefined = slot.userData.inspection
    if (inspection) {
      if (
        inspection.weights.length !== (timing.inspectBase ?? clips.inspect.length) ||
        !inspection.weights.every(v => Number.isFinite(v) && v > 0) ||
        ![inspection.enter, inspection.restart, inspection.cancel].every(t => t > 0 && Number.isFinite(t)) ||
        !(inspection.offset >= 0 && inspection.offset < 1)
      )
        throw Error('Invalid inspect graph ' + item)
      timing.inspection = inspection
    }
    for (const id of groups) {
      const takes = clips[id]
      if (!takes.length) continue
      if (markers && timing.markers)
        timing.markers[id] = takes.map(c => {
          const mark = markers[c.name] ?? {}
          if (mark.loop && !(mark.loop[0] >= 0 && mark.loop[0] < mark.loop[1] && mark.loop[1] <= c.duration))
            throw Error('Invalid loop ' + c.name)
          return mark
        })
      // The two single-sample resting poses need no advancing clock.
      if (takes[0]!.duration > 0) timing[id] = takes[0]!.duration
      if (takes.length > 1) variants[id] = takes.map(c => c.duration)
      takes.forEach((clip, variant) => {
        const label = takeLabel(id, variant, takes.length > 1, clip.name)
        choices.push({ motion: id, variant, duration: clip.duration, label })
      })
    }
    return slot
  })
  scene.name = 'project-viewmodel'
  scene.rotation.y = Math.PI
  scene.scale.setScalar(100)
  const meshes = new Set<T.BufferGeometry>()
  const skeletons = new Set<T.Skeleton>()
  const materials = new Set<T.Material>()
  const maps = new Set<T.Texture>()
  scene.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    obj.castShadow = obj.receiveShadow = true
    obj.frustumCulled = false
    meshes.add(obj.geometry)
    if (obj instanceof T.SkinnedMesh) skeletons.add(obj.skeleton)
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      materials.add(m)
      const pbr = finish[m.name]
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
  // These are templates for the transient ejection layer only.
  const casings = [0, 1].map(i => scene.getObjectByName('slot' + i + '_casing') as T.Mesh | undefined)
  for (const casing of casings) casing?.removeFromParent()
  const uniforms = wardrobe(scene, budget, signal)
  const [effects] = await Promise.all([fireEffects(scene, casings), uniforms?.restore()])
  const hooks = [...materials].map(material => {
    const { onBeforeCompile, customProgramCacheKey } = material
    return () => {
      material.onBeforeCompile = onBeforeCompile
      material.customProgramCacheKey = customProgramCacheKey
      material.needsUpdate = true
    }
  })
  let active: T.AnimationAction | undefined
  const stack: T.AnimationClip[] = []
  const detach = () => {
    effects?.scene.removeFromParent()
    effects?.clear()
    scene.removeFromParent()
    pose.reset()
    active?.stop()
    active = undefined
    for (const restore of hooks) restore()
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
  function draw(w: Strafe, camera: T.PerspectiveCamera, aspect: number) {
    const list = catalog.get(w.item)!.clips
    const source = selected(w)
    const lockedOpen = w.magazine?.rounds === 0 && list.idle.length > 1
    const rest = list.idle[lockedOpen ? 1 : 0]!
    const index = belt.indexOf(w.item)
    for (let i = 0; i < mounted.length; i++) mounted[i]!.visible = i === index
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
    const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.44, 1.4)
    // Make room for the support wrist and the grip on portrait displays.
    // This offset is constant for a viewport, independent of time or take.
    const portrait = 1 - T.MathUtils.smoothstep(aspect, 0.46, 0.93)
    scene.position.set(-2.8 * portrait, -5 * portrait, -14 * portrait)
    camera.fov = 52 + narrow * 19
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    return false
  }
  return {
    scene,
    uniforms,
    effects,
    clipName: (w: Strafe) => selected(w)?.name,
    draw,
    detach,
    forItem: (item: Item) => catalog.get(item)!,
    dispose() {
      detach()
      effects?.dispose()
      uniforms?.dispose()
      mixer.uncacheRoot(scene)
      for (const resource of [...meshes, ...skeletons, ...materials, ...maps]) resource.dispose()
      for (const texture of maps) texture.image?.close?.()
    },
  }
}
