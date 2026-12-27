// Prepare the GLBs supplied with the local project. No extraction, networking
// or resampling. Keep the original vertex weights, inverse binds and key data.
import { fireData } from './pack-fire.mjs'
import { inspectionData } from './pack-inspect.mjs'
import { packAudio } from './pack-kit-audio.mjs'
import { existsSync } from 'node:fs'
import { readFile, mkdir, writeFile, rename, cp } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const source = new URL('../vendor/CS2-Assets/', import.meta.url)
if (!existsSync(source)) {
  throw Error('Missing optional source kit in vendor/CS2-Assets/. Run npm run dev to use the included sample props.')
}
const folder = new URL('../src/real3d/kit/project.local/', import.meta.url)
const name = 'viewmodels.glb'
const items = [
  {
    path: 'ak47/weapon_rif_ak47',
    clips: 'rifle/rifle_ak',
    files: [
      'idle_ak',
      'draw_ak',
      'lookat01_ak',
      'lookat03_ak',
      'lookat01_draw_ak',
      'lookat03_draw_ak',
      'lookat01_transfix_ak',
      'lookat03_transfix_ak',
      'reload_ak',
      'shoot1_ak',
    ],
  },
  {
    path: 'deagle/weapon_pist_deagle',
    clips: 'pistol/pistol_deagle',
    files: [
      'idle_deagle',
      'draw_deagle',
      'lookat01_deagle',
      'lookat02_deagle',
      'reload_deagle',
      'reload_empty_deagle',
      'shoot1_deagle',
      'shoot_empty_deagle',
      'idle_slide_back_deagle',
    ],
  },
  {
    path: 'knife/knife_butterfly/weapon_knife_butterfly',
    clips: 'knife/knife_butterfly',
    files: [
      'idle1_butterfly',
      'idle2_butterfly',
      'draw_butterfly',
      'draw2_butterfly',
      'lookat01_butterfly',
      'lookat02_butterfly',
      'lookat03_butterfly',
      'light_miss1_butterfly',
      'light_miss2_butterfly',
      'light_hit1_butterfly',
      'light_hit2_butterfly',
      'heavy_miss1_butterfly',
      'heavy_hit1_butterfly',
    ],
  },
]
const doc = {
  asset: { version: '2.0', generator: 'Campus viewmodel assembly' },
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [],
  meshes: [],
  skins: [],
  textures: [],
  materials: [],
  images: [],
  animations: [],
  accessors: [],
  bufferViews: [],
  buffers: [],
}
const output = [],
  cached = new Map()
let size = 0
function append(list, value) {
  return list.push(value) - 1
}
function store(view, bytes) {
  const key = [view.byteStride, view.target, createHash('sha256').update(bytes).digest('hex')].join('/')
  if (cached.has(key)) return cached.get(key)
  const id = append(doc.bufferViews, { ...view, buffer: 0, byteOffset: size, byteLength: bytes.length })
  const padding = Buffer.alloc(-bytes.length & 3)
  output.push(bytes, padding)
  size += bytes.length + padding.length
  cached.set(key, id)
  return id
}

const pictures = new Map()
const handMap = new URL('Kit/Rig/fingerless-normal.webp', source)
const fineNormal = existsSync(handMap) ? await readFile(handMap) : undefined
function textureIndex(image) {
  const key = image.bufferView
  if (pictures.has(key)) return pictures.get(key)
  const index = append(doc.images, image)
  let entry = { source: index }
  if (image.mimeType === 'image/webp') {
    doc.extensionsUsed = doc.extensionsRequired = ['EXT_texture_webp']
    entry = { extensions: { EXT_texture_webp: { source: index } } }
  }
  const id = append(doc.textures, entry)
  pictures.set(key, id)
  return id
}

async function file(path) {
  const bytes = await readFile(new URL(path + '.glb', source))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', path)
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.length, bytes.readUInt32LE(8))
  const offset = 20 + bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, offset))
  assert.equal(gltf.buffers.length, 1)
  const data = bytes.subarray(offset + 8)
  const map = new Map()
  function move(index) {
    const view = gltf.bufferViews[index]
    const at = view.byteOffset || 0
    assert(!view.extensions && at + view.byteLength <= data.length)
    return store(view, data.subarray(at, at + view.byteLength))
  }
  function accessor(index) {
    if (map.has(index)) return map.get(index)
    const a = gltf.accessors[index]
    assert(!a.sparse && a.bufferView != null)
    const id = append(doc.accessors, { ...a, bufferView: move(a.bufferView) })
    map.set(index, id)
    return id
  }
  const materials = new Map()
  function material(index) {
    if (materials.has(index)) return materials.get(index)
    const m = structuredClone(gltf.materials[index])
    for (const info of [
      m.pbrMetallicRoughness?.baseColorTexture,
      m.pbrMetallicRoughness?.metallicRoughnessTexture,
      m.normalTexture,
      m.occlusionTexture,
      m.emissiveTexture,
    ]) {
      if (!info) continue
      const texture = gltf.textures[info.index]
      const webp = texture.extensions?.EXT_texture_webp
      const image = gltf.images[webp?.source ?? texture.source]
      assert(image.bufferView != null && !image.uri)
      info.index =
        fineNormal && image.name?.startsWith('glove_fingerless_normal_')
          ? textureIndex({ name: image.name, mimeType: 'image/webp', bufferView: store({}, fineNormal) })
          : textureIndex({ ...image, bufferView: move(image.bufferView) })
    }
    const result = append(doc.materials, m)
    materials.set(index, result)
    return result
  }
  function bind(meshNode, jointMap, label, paintOnly = false) {
    const skin = gltf.skins[meshNode.skin]
    const joints = skin.joints.map(i => jointMap.get(gltf.nodes[i].name))
    assert(
      joints.every(i => i !== undefined),
      'Unbound joint ' + label,
    )
    const skinIndex = append(doc.skins, { joints, inverseBindMatrices: accessor(skin.inverseBindMatrices) })
    const model = gltf.meshes[meshNode.mesh]
    const primitives = model.primitives
      .filter(p => gltf.materials[p.material].name !== 'sticker_gaps')
      .map(p => ({
        attributes: Object.fromEntries(
          Object.entries(p.attributes).map(([k, index]) => [k, accessor(index)]),
        ),
        material: paintOnly
          ? append(doc.materials, {
              name: label + '_paint',
              pbrMetallicRoughness: { metallicFactor: 0.38, roughnessFactor: 0.45 },
            })
          : material(p.material),
        indices: accessor(p.indices),
        mode: p.mode,
      }))
    assert(
      primitives.length &&
        primitives.every(p => p.attributes.JOINTS_0 != null && p.attributes.WEIGHTS_0 != null),
    )
    const mesh = append(doc.meshes, { name: model.name, primitives })
    return append(doc.nodes, { name: label, skin: skinIndex, mesh })
  }
  return { gltf, accessor, material, bind }
}

function child(parent, id) {
  ;(doc.nodes[parent].children ??= []).push(id)
}
function hierarchy(gltf, prefix = '') {
  const map = new Map()
  function visit(id) {
    const { children = [], ...node } = gltf.nodes[id]
    assert(node.mesh == null && node.name && !map.has(node.name))
    const index = append(doc.nodes, { ...node, name: prefix + node.name })
    map.set(node.name, index)
    for (const sub of children) child(index, visit(sub))
    return index
  }
  visit(0)
  return map
}

const hands = await file('Textured/weapons/models/shared/arms/weapon_arms')
const armJoints = hierarchy(hands.gltf)
doc.scenes[0].nodes.push(armJoints.get('weapon_arms'))
const glove = process.argv.find(arg => arg.startsWith('--glove='))?.slice(8) || 'default'
assert(/^[a-z_]+$/.test(glove))
const suit =
  glove === 'default'
    ? hands
    : await file('Textured/agents/models/shared/arms/glove_' + glove + '/glove_' + glove)
const limb = suit.gltf.nodes.find(v => v.mesh != null && (suit === hands || v.name.endsWith('.viewmodel')))
if (suit !== hands) {
  // The extra helper joints are children of the matching upper arm.
  // Preserve their own local bind transforms from the glove file.
  for (const [i, n] of suit.gltf.nodes.entries()) {
    if (n.mesh != null || armJoints.has(n.name) || !i) continue
    const parent = suit.gltf.nodes.find(o => o.children?.includes(i))
    assert(parent && armJoints.has(parent.name) && !n.children?.length, n.name)
    const id = append(doc.nodes, n)
    armJoints.set(n.name, id)
    child(armJoints.get(parent.name), id)
  }
}
doc.scenes[0].nodes.push(suit.bind(limb, armJoints, 'view_hands'))

const costumes = existsSync(new URL('Kit/Rig/outfits.glb', source))
if (costumes) {
  const suits = await file('Kit/Rig/outfits')
  for (const node of suits.gltf.nodes) {
    if (node.mesh != null) doc.scenes[0].nodes.push(suits.bind(node, armJoints, node.name))
  }
}

for (const [slot, def] of items.entries()) {
  const weapon = await file('Textured/weapons/models/' + def.path)
  const { nodes } = weapon.gltf
  const prefix = 'slot' + slot + '_'
  const joints = hierarchy(weapon.gltf, prefix)
  const body =
    nodes.find(n => n.name.endsWith('.body_hd')) ?? nodes.find(n => n.name.endsWith('.body_legacy'))
  assert(body, 'Missing mesh ' + def.path)
  const model = weapon.bind(body, joints, prefix + 'body')
  // Both exported skeletons have the same glTF basis transform. Cancel
  // the second occurrence at the native wpn socket, without changing keys.
  const initial = await file('GLB/animation/anims/viewmodel/' + def.clips + '/' + def.files[0])
  const root = initial.gltf.nodes.find(n => n.name === 'weapon')
  const [x, y, z, w] = root.rotation
  const mount = append(doc.nodes, {
    name: 'mounted_' + slot,
    children: [joints.get(nodes[0].name), model],
    rotation: [-x, -y, -z, w],
  })
  child(armJoints.get('wpn'), mount)
  // Older finishes use a different UV layout. Keep its native mesh and bind
  // it to the exact same joints, without embedding a second base texture.
  const legacy = nodes.find(n => n.name.endsWith('.body_legacy'))
  if (costumes && legacy && legacy !== body)
    child(mount, weapon.bind(legacy, joints, prefix + 'legacy', true))
  // The accessory marker is named econ on the animation skeleton. Keep
  // unweighted markers as well, so every input channel has a destination.
  const sockets = initial.gltf.nodes
  for (const [i, n] of sockets.entries()) {
    if (n.name === 'econ' && joints.has('ag1_hand_r')) joints.set('econ', joints.get('ag1_hand_r'))
    if (joints.has(n.name) || armJoints.has(n.name) || n.mesh != null) continue
    const parent = sockets.find(v => v.children?.includes(i))
    if (!parent || !joints.has(parent.name)) continue
    const { children, ...helper } = n
    const id = append(doc.nodes, { ...helper, name: prefix + n.name })
    joints.set(n.name, id)
    child(joints.get(parent.name), id)
  }
  if (def.files.some(label => label.startsWith('shoot'))) {
    const { profile, single, socket } = await fireData(source, def)
    def.single = single
    doc.nodes[mount].extras = { profile }
    assert(joints.has('muzzle') && joints.has(socket.parent), 'Missing effect attachment')
    child(
      joints.get(socket.parent),
      append(doc.nodes, {
        name: prefix + 'eject',
        translation: socket.translation,
        extras: { direction: socket.direction },
      }),
    )

    const casing = await file('Kit/Effects/' + def.path.split('/')[0] + '_casing')
    const part = casing.gltf.meshes[0].primitives[0]
    const shell = casing.gltf.materials[part.material]
    assert(shell.normalTexture && shell.occlusionTexture && shell.pbrMetallicRoughness.baseColorTexture)
    const mesh = append(doc.meshes, {
      primitives: [
        {
          attributes: Object.fromEntries(
            Object.entries(part.attributes).map(([k, i]) => [k, casing.accessor(i)]),
          ),
          indices: casing.accessor(part.indices),
          material: casing.material(part.material),
        },
      ],
    })
    doc.scenes[0].nodes.push(append(doc.nodes, { name: prefix + 'casing', mesh }))
  }
  // Store just the authored timeline windows. AnimationClip does not
  // retain glTF animation extras, so keep these on the weapon mount.
  const markers = {}
  const inspection = await inspectionData(source, def)
  doc.nodes[mount].extras = { ...doc.nodes[mount].extras, markers, inspection }
  for (const label of def.files) {
    const text = await readFile(
      new URL('Source/animation/anims/viewmodel/' + def.clips + '/' + label + '.vnmclip', source),
      'utf8',
    )
    const rules = {}
    let introEnd
    for (const [, start, length, key] of text.matchAll(
      /_class = "CNmClipDocEvent_ID"\s+m_flStartTime = (\S+)\s+m_flDuration = (\S+)[^}]*?m_ID = "(.*?)"/gs,
    )) {
      const end = (Number(start) + Number(length)) / 30
      if (key === 'WPN_INSPECT_INTRO' && Number(start) === 0) introEnd = end
      if (key === 'WPN_INSPECT_LOOP') rules.loop = [Number(start) / 30, end]
      if (key === 'WPN_BLOCK_INSPECT' && Number(start) === 0) rules.lock = end
      if (key === 'WPN_INSPECT_USE_DRAW_VERSION') rules.draw = end
      if (key === 'WPN_INSPECT_USE_FIXUP_VERSION') rules.fix = end
    }
    if (label.startsWith('lookat')) {
      assert(rules.loop, 'Missing inspect loop ' + label)
      assert.equal(introEnd, rules.loop[0], 'Unexpected inspect sync track ' + label)
    }
    if (Object.keys(rules).length) markers[label] = rules
    const src =
      label === def.files[0]
        ? initial
        : await file('GLB/animation/anims/viewmodel/' + def.clips + '/' + label)
    assert.equal(src.gltf.animations.length, 1)
    const { channels, samplers } = src.gltf.animations[0]
    const used = new Set()
    const animation = {
      name: label,
      extras: { slot },
      channels: channels.map(c => {
        const bone = src.gltf.nodes[c.target.node].name
        const dest = armJoints.get(bone) ?? joints.get(bone)
        assert(dest != null, 'Missing ' + bone + ' in ' + label)
        const key = dest + '/' + c.target.path
        assert(!used.has(key), 'Duplicate channel: ' + key)
        used.add(key)
        return { sampler: c.sampler, target: { node: dest, path: c.target.path } }
      }),
      samplers: samplers.map(s => ({ ...s, input: src.accessor(s.input), output: src.accessor(s.output) })),
    }
    doc.animations.push(animation)
  }
}

// The normal and packed occlusion/roughness/metalness images correspond
// to distinct UV layouts, even when the two meshes share a skeleton.
const surfaces = new URL('Kit/Surfaces/', source)
async function surface(filename) {
  const path = new URL(filename + '.webp', surfaces)
  if (!existsSync(path)) return
  const bufferView = store({}, await readFile(path))
  return { index: textureIndex({ name: filename, bufferView, mimeType: 'image/webp' }) }
}
for (const [name, id, metal] of [
  ['weapon_rif_ak47', 'ak', 0.78],
  ['weapon_pist_deagle', 'de', 0.79],
  ['weapon_knife_butterfly', 'knife', 0.78],
  ['slot0_legacy_paint', 'ak-old', 0.43],
  ['slot1_legacy_paint', 'de-old', 0.48],
]) {
  const m = doc.materials.find(m => m.name === name)
  if (!m) continue
  const normal = await surface(id + '-normal'),
    orm = await surface(id + '-orm')
  if (normal) m.normalTexture = { ...normal, scale: 0.84 }
  if (orm) {
    m.occlusionTexture = { ...orm, strength: 0.68 }
    Object.assign(m.pbrMetallicRoughness, {
      metallicRoughnessTexture: orm,
      metallicFactor: metal,
      roughnessFactor: 0.92,
    })
  }
}

doc.buffers.push({ byteLength: size })
const json = Buffer.from(JSON.stringify(doc))
const count = (json.length + 3) & ~3
const header = Buffer.alloc(20)
for (const [i, v] of [0x46546c67, 2, 28 + count + size, count, 0x4e4f534a].entries())
  header.writeUInt32LE(v, i * 4)
const bin = Buffer.alloc(8)
bin.writeUInt32LE(size)
bin.writeUInt32LE(0x004e4942, 4)
const glb = Buffer.concat([header, json, Buffer.alloc(count - json.length, 32), bin, ...output])
await mkdir(folder, { recursive: true })
packAudio(source, folder, items)
await cp(new URL('Kit/Effects/muzzle.webp', source), new URL('muzzle.webp', folder))
for (const section of ['Actors', 'Finishes', 'Cards']) {
  const from = new URL('Kit/' + section + '/', source)
  if (existsSync(from)) await cp(from, new URL(section + '/', folder), { recursive: true })
}
// Only a few finishes have their own engraved normals or roughness.
if (existsSync(surfaces))
  await cp(surfaces, new URL('Surfaces/', folder), {
    recursive: true,
    filter: src =>
      !src.endsWith('.webp') || /(de-(fennec|code)-normal|knife-black-orm|de-enigma-orm)\.webp$/.test(src),
  })
const path = new URL(name, folder)
const pending = new URL(name + '.tmp', folder)
await writeFile(pending, glb)
await rename(pending, path)
console.log(
  fileURLToPath(path),
  glb.byteLength,
  'bytes',
  doc.meshes.length,
  'meshes',
  doc.animations.length,
  'clips',
  doc.animations.reduce((n, c) => n + c.channels.length, 0),
  'channels',
)
