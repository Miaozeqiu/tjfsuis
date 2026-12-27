import * as T from 'three'
import { belt, motionIds, type Item, type LocalMotion, type Motion, type Strafe, type Timing } from '../strafe'

type Source = { id: string; label: string; clip: T.AnimationClip; slot?: Item }
export type ClipFile = { file: Blob; name: string; slot: Item }
export type Choices = Partial<Record<Item, Partial<Record<Motion, string>>>>

const tags: Record<LocalMotion, RegExp> = {
  idle: /idle|stand|rest|待机/i,
  draw: /draw|deploy|equip|取出|装备/i,
  inspect: /inspect|lookat|examine|检视/i,
  reload: /reload|换匣|换弹/i,
  walk: /walk|静步/i,
  run: /run|sprint|跑动/i,
  crouch: /crouch|duck|蹲/i,
  jump: /jump|airborne|跳/i,
  land: /land|落地/i,
  holster: /holster|unequip|putaway|收起/i,
}
const strip = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
function identify(label: string) {
  return (
    ['holster', 'reload', 'inspect', 'draw', 'land', 'jump', 'crouch', 'walk', 'run', 'idle'] as LocalMotion[]
  ).find(id => tags[id].test(strip(label)))
}

// Bind only channels that actually exist. Keep the file's key times,
// tangents, interpolation and duration. Never synthesize missing joints.
function compatible(clip: T.AnimationClip, rig: T.Group, external: boolean) {
  if (!Number.isFinite(clip.duration) || clip.duration <= 0) return
  const tracks = clip.tracks.filter(track => {
    const binding = T.PropertyBinding.parseTrackName(track.name)
    const node = binding.nodeName && T.PropertyBinding.findNode(rig, binding.nodeName)
    if (
      !node ||
      binding.objectName ||
      !['position', 'scale', 'quaternion', 'morphTargetInfluences'].includes(binding.propertyName)
    )
      return false
    if (
      binding.propertyName === 'morphTargetInfluences' &&
      !(node instanceof T.Mesh && node.morphTargetInfluences)
    )
      return false
    if (external && node === rig) return false
    if (
      !track.times.length ||
      !track.times.every((t, i, a) => Number.isFinite(t) && t >= 0 && (!i || t > a[i - 1]!))
    )
      return false
    if (!track.values.every(Number.isFinite)) return false
    const size =
      binding.propertyName === 'morphTargetInfluences'
        ? (node as T.Mesh).morphTargetInfluences!.length
        : binding.propertyName === 'quaternion'
          ? 4
          : 3
    // glTF cubic-spline channels store incoming and outgoing tangents
    // alongside each sample. Do not convert them to linear tracks.
    const spline =
      'isInterpolantFactoryMethodGLTFCubicSpline' in
      (track as T.KeyframeTrack & { createInterpolant: object }).createInterpolant
    return track.getValueSize() === size * (spline ? 3 : 1)
  })
  if (!tracks.length || (external && tracks.length !== clip.tracks.length)) return
  return new T.AnimationClip(clip.name, clip.duration, tracks)
}

export function clipLibrary(rig: T.Group, embedded: T.AnimationClip[], saved?: Choices) {
  const sources = new Map<string, Source>()
  const mixer = new T.AnimationMixer(rig)
  const selection: Choices = saved ?? {}
  const files: ClipFile[] = []
  let current: T.AnimationAction | undefined
  const stop = () => {
    current?.stop()
    current = undefined
  }
  function add(clips: T.AnimationClip[], extra?: ClipFile) {
    const added: Source[] = []
    for (const [i, clip] of clips.entries()) {
      const native = compatible(clip, rig, !!extra)
      if (!native) continue
      const label = [extra?.name?.replace(/\.glb$/i, ''), clip.name || '片段 ' + (i + 1)]
        .filter(Boolean)
        .join(' · ')
      const id = JSON.stringify([extra?.slot, extra?.name, i])
      added.push({ id, label, clip: native, slot: extra?.slot })
    }
    if (extra && !added.length) throw Error('找不到与当前模型匹配的动作，请检查骨骼和节点名称。')
    if (extra) {
      const index = files.findIndex(f => f.slot === extra.slot && f.name === extra.name)
      if (index !== -1) remove(files[index]!)
      files.push(extra)
    }
    for (const source of added) sources.set(source.id, source)
    return added
  }
  function remove(file: ClipFile) {
    stop()
    for (const [key, src] of sources) {
      if (src.slot !== file.slot || JSON.parse(key)[1] !== file.name) continue
      mixer.uncacheClip(src.clip)
      sources.delete(key)
      for (const motion of motionIds)
        if (selection[file.slot]?.[motion] === key) delete selection[file.slot]![motion]
    }
    const index = files.indexOf(file)
    if (index >= 0) files.splice(index, 1)
  }
  add(embedded)
  const options = (item: Item) => [...sources.values()].filter(s => !s.slot || s.slot === item)
  const mapping = new Map<Item, Partial<Record<Motion, Source>>>()
  function resolve(item: Item) {
    const choices = options(item)
    const resolved: Partial<Record<Motion, Source>> = {}
    const durations: Timing = {}
    for (const id of motionIds) {
      const key = selection[item]?.[id]
      const source =
        key === undefined
          ? [...choices].reverse().find(s => (identify(s.clip.name) ?? identify(s.label)) === id)
          : choices.find(s => s.id === key)
      if (source) {
        resolved[id] = source
        durations[id] = source.clip.duration
      }
    }
    mapping.set(item, resolved)
    return durations
  }
  for (const item of belt) resolve(item)
  return {
    files,
    options,
    selection,
    resolve,
    remove,
    add,
    stop,
    selected(item: Item, kind: Motion) {
      return mapping.get(item)?.[kind]?.id ?? ''
    },
    bind(item: Item, kind: Motion, key: string) {
      const prefs = (selection[item] ??= {})
      prefs[kind] = key
      resolve(item)
    },
    play(w: Strafe) {
      const kind = w.playing
      const entry = kind && mapping.get(w.item)?.[kind]
      if (!entry) {
        stop()
        return
      }
      const action = mixer.clipAction(entry.clip)
      if (current !== action) {
        stop()
        current = action
        action.reset().setLoop(T.LoopOnce, 1).play()
        action.clampWhenFinished = action.paused = true
      }
      action.time = Math.min(entry.clip.duration, w.seconds)
      mixer.update(0)
    },
    dispose() {
      stop()
      mixer.uncacheRoot(rig)
      sources.clear()
      files.length = 0
    },
  }
}
