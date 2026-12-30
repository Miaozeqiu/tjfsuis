// node scripts/bake-jacaranda.mjs /path/to/extracted/jacaranda_tree
// Poly Haven Jacaranda Tree, Rico Cilliers (CC0), glTF with 1K textures.
// The input uses flat filenames without a resolution suffix. Include
// the separate leaf alpha mask alongside the glTF material maps.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { MeshoptSimplifier as simplify } from 'meshoptimizer'
import { readFile, writeFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const source = (ext) => join(process.argv[2], 'jacaranda_tree' + ext)
const out = (name) => new URL('../public/game/real/' + name, import.meta.url)
const data = JSON.parse(await readFile(source('.gltf'), 'utf8')),
  bin = await readFile(source('.bin'))
// The exporter repeats the trunk and uses a small set of fixed UV islands.
if (createHash('md5').update(bin).digest('hex') !== 'ae25eacd5e67ea2e9bbbaa2854b6ed99')
  throw Error('Different Jacaranda mesh layout')
function attr(id, type = Float32Array) {
  const a = data.accessors[id],
    b = data.bufferViews[a.bufferView]
  return new type(
    bin.buffer,
    bin.byteOffset + (b.byteOffset || 0) + (a.byteOffset || 0),
    a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type],
  )
}
const group = new T.Group()
const vector = T.Vector3
// Scale the flared root to a tree pit, retain the low fork and lift roadside foliage.
function street(p, normal) {
  const t = Math.max(0, p.y)
  const growth = Math.exp(-t * 0.39),
    rise = Math.exp(-t * 1.18)
  const s = 0.35 + 0.122 * (1 - growth)
  if (normal) {
    // Inverse transpose of the local deformation. The lateral growth
    // also changes with height, most noticeably around the root flare.
    const ds = t > 0 ? 0.122 * 0.39 * growth : 0
    const lift = 0.51 + (t > 0 ? 3.12 * 1.18 * rise : 0)
    normal.y = (s * normal.y - ds * (p.x * normal.x + (p.z + 0.35) * normal.z)) / lift
    normal.normalize()
  }
  return p.set(s * p.x, 0.51 * p.y + 3.12 * (1 - rise), s * (p.z + 0.35))
}

// Preserve whole UV islands around the forks. Globally simplifying the
// interleaved twig chains collapses thin tubes into slivers. The threshold
// is surface area in the original scan, before fitting to the street.
function structuralLimbs(indices, p) {
  const parent = Uint32Array.from({ length: p.length / 3 }, (_, i) => i)
  function find(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = find(indices[i]),
      b = find(indices[i + 1]),
      c = find(indices[i + 2])
    parent[a] = parent[b] = parent[c] = Math.min(a, b, c)
  }
  const area = new Float64Array(parent.length)
  const a = new vector(),
    b = new vector(),
    c = new vector()
  for (let i = 0; i < indices.length; i += 3) {
    a.fromArray(p, 3 * indices[i])
    b.fromArray(p, 3 * indices[i + 1]).sub(a)
    c.fromArray(p, 3 * indices[i + 2]).sub(a)
    area[find(indices[i])] += 0.5 * b.cross(c).length()
  }
  return indices.filter((i) => area[find(i)] > 0.09)
}

function trunk(indices, p) {
  const [reduced] = simplify.simplify(indices.subarray(0, indices.length / 2), p, 3, 20000 * 3, 0.018)
  const a = new vector(),
    b = new vector(),
    c = new vector()
  let count = 0
  for (let i = 0; i < reduced.length; i += 3) {
    a.fromArray(p, 3 * reduced[i])
    b.fromArray(p, 3 * reduced[i + 1]).sub(a)
    c.fromArray(p, 3 * reduced[i + 2]).sub(a)
    if (b.cross(c).lengthSq() < 1e-20) continue
    reduced[count++] = reduced[i]
    reduced[count++] = reduced[i + 1]
    reduced[count++] = reduced[i + 2]
  }
  return reduced.subarray(0, count)
}

await simplify.ready
for (const [base, name] of [
  [6, 'trunk'],
  [0, 'limbs'],
]) {
  const count = data.accessors[base].count / (base === 6 ? 2 : 1)
  const p = attr(base).subarray(0, count * 3),
    st = attr(base + 2),
    normal = attr(base + 1)
  const indices = attr(base + 5, Uint32Array)
  const reduced = base === 6 ? trunk(indices, p) : structuralLimbs(indices, p)
  const [remap, n] = simplify.compactMesh(reduced)
  const g = new T.BufferGeometry()
  const coords = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    normals = new Float32Array(n * 3)
  const point = new vector(),
    up = new vector()
  for (let i = 0; i < count; i++) {
    const k = remap[i]
    if (k >= n) continue
    up.fromArray(normal, i * 3)
    street(point.fromArray(p, i * 3), up).toArray(coords, k * 3)
    up.toArray(normals, k * 3)
    uv[k * 2] = st[i * 2]
    uv[k * 2 + 1] = 1 - st[i * 2 + 1]
  }
  g.setAttribute('position', new T.BufferAttribute(coords, 3))
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(reduced) : reduced, 1))
  const m = new T.Mesh(g)
  m.name = name
  group.add(m)
  console.log(name, n, reduced.length / 3)
}
// Locate the three compound leaf islands by their petiole UVs. Keep the
// author's individual sockets, directions and normals, then reuse one
// folded leaflet mesh for all of them. Density is measured before thinning.
const p = attr(12),
  st = attr(14),
  normal = attr(13)
const samples = [],
  density = new Float32Array(40 ** 3)
let seed = 319
function random() {
  return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const cell = (v) =>
  Math.floor(v.x * 2.4 + 20) + 40 * (Math.floor(v.z * 2.4 + 20) + 40 * Math.floor(v.y * 2.4))
for (let i = 0; i < st.length / 2; i++) {
  let root = i,
    tip
  if (st[i * 2] === st[0]) tip = i + 22
  else if (st[i * 2] === st[80]) tip = i + (st[2 * (i + 15)] < 0.3 ? 15 : 13)
  else if (st[i * 2] === st[420] && st[i * 2 - 2] !== st[420]) {
    root = i + 10
    tip = i + 22
  } else continue
  const up = new vector().fromArray(normal, 3 * root)
  const b = street(new vector().fromArray(p, 3 * root), up)
  const dir = street(new vector().fromArray(p, 3 * tip)).sub(b)
  density[cell(b)]++
  samples.push({ b, dir, up })
}
if (samples.length !== 60378) throw Error('Leaf layout')
const positions = [],
  axes = [],
  normals = [],
  light = []
for (const { b, dir, up } of samples) {
  if (random() > 0.263) continue
  let cover = 0
  const j = cell(b)
  for (let h = 0; h <= 6; h++)
    for (let z = -1; z <= 1; z++)
      for (let x = -1; x <= 1; x++)
        cover += (density[j + h * 1600 + z * 40 + x] || 0) / (1 + 0.23 * h + x * x + z * z)
  const ambient = 0.39 + 0.71 * Math.exp(-cover / 122)
  const l = T.MathUtils.clamp(dir.length() * 2.17, 0.157, 0.58)
  positions.push(...b.toArray())
  axes.push(...dir.setLength(l).toArray())
  normals.push(...up.toArray())
  light.push(ambient)
}
console.log('shoots', light.length, Math.min(...light), Math.max(...light))
const sockets = new T.BufferGeometry()
sockets.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
sockets.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
sockets.setAttribute('axis', new T.Float32BufferAttribute(axes, 3))
sockets.setAttribute('exposure', new T.Float32BufferAttribute(light, 1))
const points = new T.Points(sockets)
points.name = 'sockets'
group.add(points)
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const bytes = await new GLTFExporter().parseAsync(group, { binary: true })
await writeFile(out('jacaranda.glb'), new Uint8Array(bytes))
for (const part of ['trunk', 'branches', 'leaves']) {
  const channels = ['diff', 'nor_gl', 'arm']
  if (part === 'leaves') channels.push('alpha')
  for (const key of channels) {
    const file = '_' + part + '_' + key + '.jpg'
    await copyFile(source(file), out('jacaranda_tree' + file))
  }
}
