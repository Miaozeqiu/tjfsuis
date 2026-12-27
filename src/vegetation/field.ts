import * as T from 'three'
import { randomSource, type Wind } from './wind'
import { bladeMaterial, bladeStrip } from './blades'

export type Grassland = {
  // A non-positive height means bare ground. Sampled when a cell first appears or gains detail.
  height: (x: number, z: number) => number
  ground: (x: number, z: number) => number
  campus?: boolean
  autumn?: boolean
  compact?: boolean
  layer?: number
}

const stride = 12
const cell = 1.8

// Progressive Poisson-disc sampling on a wrapped patch. Neighbours across
// an edge count too, so cells join without a line of gaps or double roots.
function seedBed(counts: readonly number[]) {
  const random = randomSource(0xbce301)
  const span = 5,
    area = span * span
  const tiles = Array.from({ length: area }, () => ({ sites: [] as number[], ends: [] as number[] }))
  const capacity = area * counts[counts.length - 1]
  const x = new Float64Array(capacity),
    z = new Float64Array(capacity)
  const next = new Int32Array(capacity)
  let used = 0
  for (const count of counts) {
    const radius = 0.62 / Math.sqrt(count)
    // A bucket is at least one exclusion radius wide, so the surrounding
    // eight buckets and our own contain every possible overlap.
    const side = Math.floor(span / radius)
    const buckets = new Int32Array(side * side).fill(-1)
    const bin = (pos: number) => Math.floor((pos * side) / span)
    const wrap = (n: number) => (n + side) % side

    function add(k: number) {
      const index = bin(x[k]) + side * bin(z[k])
      next[k] = buckets[index]
      buckets[index] = k
    }
    function crowded(u: number, v: number) {
      const col = bin(u),
        row = bin(v)
      for (let b = row - 1; b <= row + 1; b++)
        for (let a = col - 1; a <= col + 1; a++) {
          const index = wrap(a) + side * wrap(b)
          for (let k = buckets[index]; k >= 0; k = next[k]) {
            const dx = Math.abs(u - x[k]),
              dz = Math.abs(v - z[k])
            if (Math.min(dx, span - dx) ** 2 + Math.min(dz, span - dz) ** 2 < radius * radius) return true
          }
        }
      return false
    }
    // Seed the finer grid with all coarser sites. Only fill empty spaces.
    for (let k = 0; k < used; k++) add(k)
    const goal = count * area
    for (let tries = 0; used < goal && tries < goal * 12; tries++) {
      const u = random() * span,
        v = random() * span
      if (crowded(u, v)) continue
      x[used] = u
      z[used] = v
      add(used)
      used++
      const i = Math.floor(u),
        j = Math.floor(v)
      tiles[i + span * j].sites.push(u - i, v - j)
    }
    for (const tile of tiles) tile.ends.push(tile.sites.length)
  }
  const index = (n: number) => ((n % span) + span) % span
  return (i: number, j: number) => tiles[index(i) + span * index(j)]
}

function populate(
  i: number,
  j: number,
  land: Grassland,
  sitesAt: ReturnType<typeof seedBed>,
  tierLimit: number,
) {
  const random = randomSource(Math.imul(i, 0x7155171d) ^ Math.imul(j, 0x37b92737) ^ 0xce54b6)
  const tile = sitesAt(i, j)
  const data = new Float32Array((tile.ends[tierLimit] / 2) * stride)
  let k = 0,
    site = 0
  const ends: number[] = []
  for (let tier = 0; tier <= tierLimit; tier++) {
    while (site < tile.ends[tier]) {
      // Continuous shears vary the repeated patch without stretching its
      // area or introducing a jump at a tile boundary.
      const u = cell * (i + tile.sites[site++]),
        v = cell * (j + tile.sites[site++])
      const x = u + 0.136 * Math.sin(1.097 * v) + 0.075 * Math.sin(1.743 * v)
      const z = v + 0.107 * Math.sin(1.364 * x) + 0.093 * Math.sin(0.716 * x)
      const h = land.height(x, z)
      if (h <= 0) continue
      data[k++] = x
      data[k++] = land.ground(x, z)
      data[k++] = z
      data[k++] = h
      for (let q = 0; q < 7; q++) data[k++] = random()
      data[k++] = tier
    }
    ends.push(k)
  }
  return { data: k < data.length * 0.7 ? data.slice(0, k) : data, ends }
}

// Keep three contiguous instance streams. A camera move copies only visible
// tiles. Animation, wind, foot interaction and lighting stay entirely on GPU.
function stream(parent: T.Object3D, mat: T.Material, segments: number, layer = 0) {
  const mesh = new T.Mesh(bladeStrip(segments), mat)
  mesh.name = 'meadow-' + segments
  mesh.receiveShadow = true
  mesh.layers.set(layer)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = segments === 7 ? 2 : segments === 4 ? 3 : 4
  parent.add(mesh)
  let batch: T.InstancedInterleavedBuffer | undefined
  let size = 0
  function reserve(total: number) {
    mesh.visible = total > 0
    size = 0
    if (!total) return
    if (batch && batch.array.length >= total) return
    if (batch) {
      mesh.geometry.dispose()
      mesh.geometry = bladeStrip(segments)
    }
    const vertices = Math.ceil(total / stride / 2048) * 2048 + 2048
    batch = new T.InstancedInterleavedBuffer(new Float32Array(vertices * stride), stride)
    batch.setUsage(T.DynamicDrawUsage)
    for (const [i, name] of ['root', 'form', 'habit'].entries())
      mesh.geometry.setAttribute(name, new T.InterleavedBufferAttribute(batch, 4, i * 4))
  }
  return {
    reserve,
    append(data: Float32Array, count: number) {
      if (!count || !batch) return
      batch.array.set(data.subarray(0, count), size)
      size += count
    },
    upload() {
      mesh.geometry.instanceCount = size / stride
      if (batch && size) {
        batch.clearUpdateRanges()
        batch.addUpdateRange(0, size)
        batch.needsUpdate = true
      }
      return size / stride
    },
    dispose() {
      mesh.removeFromParent()
      mesh.geometry.dispose()
    },
  }
}

export function grassField(scene: T.Object3D, wind: Wind, land: Grassland) {
  const campus = !!land.campus
  const compact = !!land.compact
  const reach = campus ? (compact ? 24 : 31) : compact ? 26 : 33
  // The campus follow camera can sit 29 m behind the player. Let the
  // sparse outer tier extend beyond that without expanding the dense ones.
  const drawDistance = campus ? (compact ? 39 : 46) : compact ? 29 : 38
  const density = campus ? [58, 172, 556] : [75, 263, 666]
  const counts = density.map((d) => Math.round(cell * cell * d * (compact ? 0.64 : 1)))
  const sitesAt = seedBed(counts)
  const width = (campus ? 0.00432 : 0.00491) * (compact ? 1.22 : 1)
  const mat = bladeMaterial(wind, reach, drawDistance, width, campus, !!land.autumn)
  const streams = [2, 4, 7].map((n) => stream(scene, mat, n, land.layer))
  const tiles = new Map<number, ReturnType<typeof populate>>()
  const radius = cell * 0.72 + (campus ? 0.54 : 0.83)
  const frustum = new T.Frustum(),
    proj = new T.Matrix4(),
    sphere = new T.Sphere()
  const last = new T.Vector3(Infinity, 0, 0),
    dir = new T.Vector3(),
    previous = new T.Vector3()
  let aspect = 0,
    fov = 0,
    visible = 0
  function update(camera: T.PerspectiveCamera) {
    const at = camera.position
    camera.getWorldDirection(dir)
    if (
      aspect === camera.aspect &&
      fov === camera.fov &&
      at.distanceToSquared(last) < 0.45 &&
      previous.dot(dir) > 0.9996
    ) {
      return
    }
    last.copy(at)
    previous.copy(dir)
    aspect = camera.aspect
    fov = camera.fov
    const selected: { id: number; distance: number; i: number; j: number; tier: number }[] = []
    const r = Math.ceil(drawDistance / cell) + 1
    frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const cx = Math.floor(at.x / cell),
      cz = Math.floor(at.z / cell)
    if (at.y < drawDistance + 3)
      for (let i = cx - r; i <= cx + r; i++)
        for (let j = cz - r; j <= cz + r; j++) {
          const x = (i + 0.5) * cell,
            z = (j + 0.5) * cell
          sphere.center.set(x, land.ground(x, z) + 0.26, z)
          const distance = Math.max(0, sphere.center.distanceTo(at) - radius)
          if (distance > drawDistance) continue
          // Cover the short camera movement allowed between stream updates.
          sphere.radius = radius + 0.53 + 0.029 * distance
          if (!frustum.intersectsSphere(sphere)) continue
          const tier = distance < reach * 0.307 ? 2 : distance < reach * 0.635 ? 1 : 0
          selected.push({ id: i * 65536 + j, i, j, distance, tier })
        }
    // Near to far for early depth rejection. No instance reordering between
    // frames while idling. Bound the cache even for an unbroken drive.
    selected.sort((a, b) => a.distance - b.distance)
    const totals = [0, 0, 0]
    const active = new Set<number>()
    for (const { id, i, j, tier } of selected) {
      active.add(id)
      // Allocate the denser strata only when a cell gets close enough.
      let tile = tiles.get(id)
      if (!tile || tile.ends.length <= tier) {
        tile = populate(i, j, land, sitesAt, tier)
        tiles.set(id, tile)
      }
      totals[tier] += tile.ends[tier]
    }
    if (tiles.size > Math.max(256, active.size + 162)) {
      for (const key of tiles.keys()) if (!active.has(key)) tiles.delete(key)
    }
    streams.forEach((s, i) => s.reserve(totals[i]))
    for (const { id, tier } of selected) {
      const tile = tiles.get(id)!
      streams[tier].append(tile.data, tile.ends[tier])
    }
    visible = streams.reduce((n, s) => n + s.upload(), 0)
  }
  return {
    update,
    invalidate() {
      tiles.clear()
      last.x = Infinity
    },
    get visible() {
      return visible
    },
    dispose() {
      for (const s of streams) s.dispose()
      tiles.clear()
      mat.dispose()
    },
  }
}
