import type { MobileBudget } from '../mobile'
import { MobileTextures } from '../mobileTextures'
import { equipmentTexture } from './download'
import * as T from 'three'
import { belt, gearSlots, type Item } from '../strafe'

// Keep heavy textures and full-body models out of the first-person startup.
const sources = import.meta.glob<string>('@campus-project/{Actors,Finishes,Cards,Surfaces}/*.{glb,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})
// Keep keys independent of the developer's asset directory.
const urls = new Map(Object.entries(sources).map(([path, url]) => [path.split('/').slice(-2).join('/'), url]))
const asset = (part: string) => urls.get(part)
const card = (id: string) => asset('Cards/' + id + '.webp')
export type Agent = {
  id: string
  name: string
  unit: string
  suit: string
  url: string
  image?: string
}
export type Paint = { id: string; name: string; legacy: boolean; url?: string; image?: string }
const available: Agent[] = []
for (const [id, unit, name, suit] of [
  ['bureau', 'FBI', '护目镜', 'bureau'],
  ['field', 'FBI', '面罩', 'field'],
  ['diver', '潜水队', '呼吸器', 'diver'],
  ['rescue', '潜水队', '双气瓶', 'diver'],
] as const) {
  const url = asset('Actors/' + id + '.glb')
  if (url) available.push({ id, name, unit, suit, url, image: card(id) })
}

export type Gloves = 'uniform' | 'fingerless' | 'full'
const paints = [
  [
    ['ak-bloodsport', '血腥运动'],
    ['ak-asiimov', '二西莫夫'],
    ['ak-empress', '女皇'],
    ['ak-nightwish', '夜愿'],
    ['ak-anubis', '阿努比斯军团'],
    ['ak-serpent', '火蛇'],
    ['ak-point', '混沌点阵'],
  ],
  [
    ['de-enigma', '蓝色谜题'],
    ['de-fennec', '沙漠之狐'],
    ['de-code', '红色代号'],
  ],
  [
    ['knife-lore', '传说'],
    ['knife-auto', '自动化'],
    ['knife-black', '黑色层压板'],
  ],
] as const
const key = 'campus.kit.'
function stored(id: string) {
  try {
    return localStorage.getItem(key + id)
  } catch {
    return null
  }
}
function save(id: string, value: string) {
  try {
    localStorage.setItem(key + id, value)
  } catch {
    /* Private browsing may disable storage. */
  }
}
export type Wardrobe = NonNullable<ReturnType<typeof wardrobe>>
export function wardrobe(root: T.Group, budget?: MobileBudget, signal?: AbortSignal) {
  const nodes = (name: string) => root.getObjectByName(name)
  const suits = ['bureau', 'field', 'diver']
  const optional = suits.flatMap(s => ['hands_' + s, 'sleeve_' + s])
  for (const name of [...optional, 'slot0_legacy', 'slot1_legacy', 'hands_full']) {
    const part = nodes(name)
    if (part) part.visible = false
  }
  if (!available.length || !optional.every(name => nodes(name))) return
  let closed = false
  const agents = available
  let agent = agents.find(a => a.id === stored('agent')) ?? agents[0]!
  const full = nodes('hands_full')
  const gloves: { id: Gloves; name: string }[] = [
    { id: 'uniform', name: '人物配套' },
    { id: 'fingerless', name: '露指手套' },
  ]
  if (full) gloves.push({ id: 'full', name: '全指手套' })
  let glove = gloves.find(g => g.id === stored('gloves')) ?? gloves[0]!
  function dress() {
    nodes('view_hands')!.visible = glove.id === 'fingerless'
    if (full) full.visible = glove.id === 'full'
    for (const name of suits) {
      const show = glove.id === 'uniform' && agent.suit === name
      nodes('hands_' + name)!.visible = show
      nodes('sleeve_' + name)!.visible = show
    }
  }
  dress()
  const loader = budget ? new MobileTextures(() => budget.gear, signal) : new T.TextureLoader()
  async function texture(url: string | undefined, color = false) {
    if (!url) return
    const map = await equipmentTexture(loader, url, signal)
    if (color) map.colorSpace = T.SRGBColorSpace
    map.flipY = false
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = color ? 8 : 4
    return map
  }
  const slots = belt.map((_, i) => {
    const standard = nodes('slot' + i + '_body') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const legacy = nodes('slot' + i + '_legacy') as typeof standard | undefined
    const base = standard.material.clone()
    const old = legacy?.material.clone()
    const options: Paint[] = [{ id: 'original', name: '原版', legacy: false, image: card('original-' + i) }]
    for (const [id, name] of paints[i]!) {
      const url = asset('Finishes/' + id + '.webp')
      if (url) options.push({ id, name, legacy: !!legacy && id !== 'de-enigma', url, image: card(id) })
    }
    let current = options[0]!
    let release = () => {}
    let revision = 0
    async function equip(id: string, remember = true) {
      const spec = options.find(o => o.id === id)
      if (!spec || closed) return false
      const request = ++revision
      if (current === spec) {
        if (remember) save('paint.' + i, id)
        return true
      }
      const [color, normal, orm] = await Promise.allSettled([
        texture(spec.url, true),
        texture(asset('Surfaces/' + id + '-normal.webp')),
        texture(asset('Surfaces/' + id + '-orm.webp')),
      ])
      const discard = () => {
        for (const part of [color, normal, orm]) if (part.status === 'fulfilled') part.value?.dispose()
      }
      if (request !== revision || closed || color.status === 'rejected') {
        discard()
        if (color.status === 'rejected' && request === revision && !closed) throw color.reason
        return false
      }
      // Commit colour, relief, roughness and UV layout in one frame.
      // Preserve the shader hooks installed by the first-person renderer.
      standard.visible = !spec.legacy
      if (legacy) legacy.visible = spec.legacy
      const target = spec.legacy ? legacy!.material : standard.material
      const defaults = spec.legacy ? old! : base
      if (spec.legacy) standard.material.map = base.map
      else if (legacy) legacy.material.map = null
      target.map = color.value ?? defaults.map
      target.normalMap = (normal.status === 'fulfilled' && normal.value) || defaults.normalMap
      const detail = orm.status === 'fulfilled' && orm.value
      target.roughnessMap = detail || defaults.roughnessMap
      target.aoMap = detail || defaults.aoMap
      target.metalnessMap = detail || defaults.metalnessMap
      target.metalness = color.value && !spec.legacy ? (i === 2 ? 0.62 : 0.49) : defaults.metalness
      target.roughness = target.roughnessMap ? defaults.roughness : color.value ? 0.41 : defaults.roughness
      target.needsUpdate = true
      release()
      release = discard
      current = spec
      if (remember) save('paint.' + i, id)
      return true
    }
    return {
      options,
      equip,
      get mesh() {
        return (current.legacy ? legacy! : standard) as T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>
      },
      get active() {
        return current
      },
      dispose() {
        revision++
        release()
      },
    }
  })
  return {
    agents,
    budget,
    // The supplied full-body idle holds a rifle. Its skeleton includes
    // cliprelease, which the older paintable AK mesh also animates.
    dressRifle(actor: T.Group) {
      const primary = slots[0]!
      if (!primary.active.legacy) return
      const rifle = actor.getObjectByName('rifle')
      if (!rifle) return
      const source = primary.mesh
      const bones = source.skeleton.bones.map(bone => {
        const name = bone.name.replace(/^slot0_/, '')
        return actor.getObjectByName(name === 'ag1_hand_r' ? 'econ' : name)
      })
      if (bones.some(b => !b)) return
      const skin = new T.Skeleton(bones as T.Bone[], source.skeleton.boneInverses)
      const mat = new T.MeshStandardMaterial({
        map: source.material.map!.clone(),
        metalness: source.material.metalness,
        roughness: source.material.roughness,
      })
      const painted = new T.SkinnedMesh(source.geometry.clone(), mat)
      painted.name = 'painted_rifle'
      painted.bind(skin, new T.Matrix4())
      actor.add(painted)
      rifle.visible = false
    },
    get agent() {
      return agent
    },
    gloves,
    gloveImage(id: Gloves) {
      return card('glove-' + (id === 'uniform' ? agent.suit : id))
    },
    get glove() {
      return glove
    },
    choose(id: string) {
      const selected = agents.find(a => a.id === id)
      if (!selected || closed) return
      agent = selected
      glove = gloves[0]!
      dress()
      save('agent', agent.id)
      save('gloves', 'uniform')
    },
    wear(id: Gloves) {
      const selected = gloves.find(g => g.id === id)
      if (!selected || closed) return
      glove = selected
      dress()
      save('gloves', id)
    },
    slot: (item: Item) => slots[gearSlots.indexOf(item)]!,
    async restore() {
      await Promise.allSettled(slots.map((s, i) => s.equip(stored('paint.' + i) ?? 'original', false)))
    },
    dispose() {
      closed = true
      for (const slot of slots) slot.dispose()
    },
  }
}
