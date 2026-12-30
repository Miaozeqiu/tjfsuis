import * as T from 'three'
import { gardenMaterials, shootOutline } from './branchlets'
import type { MobileBudget } from './mobile'

// Only shared by the real Binhai planting batches. Keep a list of ground
// collars during construction so terrain, grass and foliage agree on the
// position of each bed without changing the walkable campus raster.
export function gardenPlants(
  maps: Record<string, T.Texture>,
  wind: T.IUniform<number>,
  sun: T.IUniform<T.Vector2>,
  budget?: MobileBudget,
) {
  const nearby: T.InstancedMesh[] = []
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  const bounds = new T.Sphere(new T.Vector3(), 1.6)
  return {
    ...gardenMaterials(maps, wind, sun),
    density: budget?.lite ? 0.4 : budget ? 0.65 : 1,
    beds: [] as T.Matrix4[],
    crowns: [] as T.Matrix4[],
    nearby,
    // A paved courtyard can have foliage but no visible grass or trees.
    // Inspect only the compacted near layers, never the whole campus.
    inView(camera: T.Camera) {
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const mesh of nearby) {
        for (let i = 0; i < mesh.count; i++) {
          bounds.center.fromArray(mesh.instanceMatrix.array, i * 16 + 12)
          bounds.center.y += 0.42
          if (bounds.center.distanceToSquared(camera.position) < 14 ** 2 && frustum.intersectsSphere(bounds))
            return true
        }
      }
      return false
    },
  }
}
export type Garden = ReturnType<typeof gardenPlants>

type Form = 'hedge' | 'ball' | 'bush'

// Keep the supporting wood in the same instance as its shoots. A zero
// atlas row identifies a solid stem. Both ends of a fork share the same
// wind socket, including the base of each folded spray attached to it.
function branches() {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    uv: number[] = []
  const twig: number[] = [],
    span: number[] = [],
    growth: number[] = [],
    indices: number[] = []
  const sky: number[] = []
  function vertex(
    p: T.Vector3,
    n: T.Vector3,
    socket: T.Vector3,
    tangent: T.Vector3,
    row: number,
    rank: number,
    bend: number,
    u: number,
    v: number,
    light: number,
    warm: number,
  ) {
    position.push(p.x, p.y, p.z)
    normal.push(n.x, n.y, n.z)
    color.push(light * warm, light, light * (1.64 - warm * 0.78))
    uv.push(u, v)
    twig.push(socket.x, socket.y, socket.z, rank)
    span.push(tangent.x, tangent.y, tangent.z, row)
    growth.push(Math.round(255 * bend))
    sky.push(54)
  }
  function quad(i: number, j: number) {
    indices.push(i, i + 1, j, j, i + 1, j + 1)
  }
  function build() {
    const g = new T.BufferGeometry()
    for (const [key, values] of Object.entries({ position, normal, color, uv, twig, span })) {
      const size = key === 'uv' ? 2 : key === 'span' || key === 'twig' ? 4 : 3
      g.setAttribute(key, new T.Float32BufferAttribute(values, size))
    }
    g.setAttribute('growth', new T.Uint8BufferAttribute(growth, 1, true))
    g.setAttribute('skyAccess', new T.Uint8BufferAttribute(sky, 1, true))
    g.setIndex(indices)
    return g
  }
  return { vertex, quad, build, sky, indices, next: () => growth.length }
}

// One prototype per pruning habit, in the coordinate space of the existing
// colliders. The foliage atlas already contains the terminal leaves and
// their petioles. Here we grow the woody framework up to those petioles.
export function shrubForm(form: Form, density: number) {
  const row = form === 'hedge',
    bush = form === 'bush'
  const detail = branches(),
    fringe = row ? branches() : detail
  const sprays: { point: T.Vector3; area: number; first: number; sky: number[] }[] = []
  let seed = row ? 2913 : bush ? 1247 : 5749
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const jitter = (radius: number) => radius * (rand() * 2 - 1)
  const up = new T.Vector3(0, 1, 0)
  const height = (p: T.Vector3) => T.MathUtils.clamp(bush ? 0.5 + p.y * 0.5 : p.y, 0, 1)
  function stem(a: T.Vector3, b: T.Vector3, start: number, end: number) {
    const axis = b.clone().sub(a).normalize()
    const side = new T.Vector3(-axis.z, 0, axis.x)
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
    side.normalize()
    const base = detail.next()
    const tint = 0.89 + jitter(0.19)
    for (let i = 0; i < 3; i++) {
      const n = side.clone().applyAxisAngle(axis, (i * Math.PI * 2) / 3)
      detail.vertex(a.clone().addScaledVector(n, start), n, a, axis, 0, 0, height(a), 0, 0, tint * 0.73, 1.2)
      if (end > 0) {
        detail.vertex(b.clone().addScaledVector(n, end), n, b, axis, 0, 0, height(b), 0, 0, tint, 1.2)
        detail.quad(base + i * 2, base + ((i + 1) % 3) * 2)
      } else {
        // Taper the last fork down to one point inside the petiole.
        detail.indices.push(base + i, base + 3, base + ((i + 1) % 3))
      }
    }
    if (!end) detail.vertex(b, axis, b, side, 0, 0, height(b), 0, 0, tint, 1.2)
  }

  // Multiple stools along a hedge, one radial shrub in an open bed, one
  // leader above the library tree pits. Avoid a continuous opaque plinth.
  const forks: T.Vector3[] = []
  const plants = row ? 3 : 1
  for (let k = 0; k < plants; k++) {
    const root = new T.Vector3(row ? jitter(0.09) : 0, bush ? -1.37 : 0, row ? (k - 1) * 0.34 : 0)
    const crotch = root.clone().add(new T.Vector3(jitter(0.054), bush ? 0.78 : 0.14 + jitter(0.048), jitter(0.04)))
    stem(root, crotch, row ? 0.029 : 0.043, 0.021)
    const count = row ? 4 : bush ? 13 : 8
    for (let i = 0; i < count; i++) {
      const angle = ((i + rand() * 0.45) * Math.PI * 2) / count
      const fork = crotch
        .clone()
        .add(
          new T.Vector3(
            Math.cos(angle) * (bush ? 0.42 : row ? 0.25 : 0.172),
            (bush ? 0.46 : 0.196) + jitter(bush ? 0.35 : 0.14),
            Math.sin(angle) * (row ? 0.116 : bush ? 0.42 : 0.17),
          ),
        )
      stem(crotch, fork, 0.016, 0.009)
      if (row && i % 2 === 0) {
        const lower = fork.clone().add(new T.Vector3(i ? -0.105 : 0.105, jitter(0.064), jitter(0.11)))
        // A suckering branch emerges from soil beside the older leader.
        const start = root.clone().add(new T.Vector3(jitter(0.07), 0, jitter(0.064)))
        const elbow = start
          .clone()
          .lerp(lower, 0.43)
          .add(new T.Vector3(jitter(0.065), 0.058, jitter(0.07)))
        stem(start, elbow, 0.014, 0.008)
        stem(elbow, lower, 0.008, 0.004)
        forks.push(lower)
      }
      forks.push(fork)
    }
  }

  const sideCount = Math.round(16 * density)
  const ends = Math.round(6 * density)
  const tips = row ? 3 * sideCount + 2 * ends : Math.round(bush ? 48 + 44 * density : 37 * density)
  for (let i = 0; i < tips; i++) {
    let outward: T.Vector3, socket: T.Vector3
    if (row) {
      // Stratify the pruning envelope. The branch sockets sit *inside*
      // the clipping plane, leaving room for the new growth above it.
      const cap = i >= sideCount * 3
      const face = cap ? 3 + Math.floor((i - sideCount * 3) / ends) : Math.floor(i / sideCount)
      const index = cap ? (i - sideCount * 3) % ends : i % sideCount
      const count = cap ? ends : sideCount
      const cols = Math.round(Math.sqrt(count)),
        rows = Math.ceil(count / cols)
      const u = ((index % cols) + 0.5 + jitter(0.29)) / cols - 0.5
      const v = (Math.floor(index / cols) + 0.5 + jitter(0.32)) / rows - 0.5
      const sign = face % 2 ? 1 : -1
      const tip =
        face === 0
          ? new T.Vector3(u * 0.98, 0.944, v * 1.05)
          : cap
            ? new T.Vector3(u * 0.89, 0.54 + 0.86 * v, sign * 0.56)
            : new T.Vector3(sign * 0.47, 0.554 + 0.824 * v, u * 1.056)
      const inside = tip.clone().clamp(new T.Vector3(-0.26, 0.31, -0.35), new T.Vector3(0.26, 0.74, 0.35))
      outward = tip.sub(inside).normalize()
      socket = inside.addScaledVector(outward, 0.081 + jitter(0.044))
    } else {
      const y = (bush ? 1.52 : 1.96) * ((i + 0.5) / tips) - (bush ? 0.52 : 0.96)
      const r = Math.sqrt(1 - y * y),
        phi = i * 2.399963 + jitter(0.18)
      outward = new T.Vector3(r * Math.cos(phi), y, r * Math.sin(phi))
      socket = outward.clone().multiplyScalar(bush ? 0.826 + jitter(0.123) : 0.365 + jitter(0.024))
      if (!bush) socket.y += 0.5
    }
    let parent = forks[0]
    for (const fork of forks) if (socket.distanceToSquared(fork) < socket.distanceToSquared(parent)) parent = fork
    stem(parent, socket, 0.01, 0)

    const right = new T.Vector3(outward.z, 0, -outward.x)
    if (!right.lengthSq()) right.set(1, 0, 0)
    right.normalize()
    const rise = new T.Vector3().crossVectors(outward, right)
    const phase = jitter(Math.PI)
    const tone = 0.94 + jitter(0.23),
      warm = (bush ? 0.93 : 1.01) + jitter(0.11)
    const atlas = bush ? 3 : row ? 0 : 1
    const count = bush ? Math.floor(1.18 + density * 2.49 + rand()) : 4 + (rand() < 0.57 ? 1 : 0)
    for (let j = 0; j < count; j++) {
      const g = j === 0 || (j === 4 && i % 2) ? fringe : detail
      const angle = phase + (j * Math.PI * 2) / count + jitter(0.29)
      const axis = rise.clone().multiplyScalar(Math.cos(angle)).addScaledVector(right, Math.sin(angle))
      axis
        .addScaledVector(outward, j === 2 ? 0.75 : 0.32 + jitter(0.26))
        .addScaledVector(up, 0.28)
        .normalize()
      const side = new T.Vector3().crossVectors(axis, outward).normalize().applyAxisAngle(axis, jitter(0.84))
      const plane = new T.Vector3().crossVectors(side, axis)
      const rank = rand()
      const length = (bush ? 0.395 : row ? 0.351 : 0.261) * (j === 0 ? 1.16 : 1) * (1 + jitter(0.18)) * density ** -0.23
      const radius = length * (0.473 + jitter(0.061))
      const first = g.next()
      const point = socket.clone().addScaledVector(axis, length * 0.56)
      sprays.push({ point, area: length * 2 * radius, first, sky: g.sky })
      const fold = 0.41 + jitter(0.21),
        twist = jitter(0.43)
      for (const s of [-1, 0, 1]) {
        for (const t of [0, 1]) {
          const roll = s * fold + (t - 0.5) * twist
          const offset = s * shootOutline[atlas][t ? 0 : 2]
          const p = socket
            .clone()
            .addScaledVector(axis, t * length)
            .addScaledVector(side, radius * offset * Math.cos(roll))
            .addScaledVector(plane, -radius * offset * Math.sin(roll))
          if (!bush) p.y = Math.max(0.022, p.y)
          const n = outward
            .clone()
            .lerp(plane, 0.48)
            .addScaledVector(side, 0.78 * Math.sin(roll))
            .addScaledVector(up, 0.41)
            .addScaledVector(axis, 0.43 * (t - 0.5))
            .normalize()
          const light = tone * (0.57 + 0.51 * height(p)) * (0.54 + 0.62 * t)
          g.vertex(p, n, socket, side, atlas + 1, rank, height(socket), 0.5 + offset * 0.5, t, light, warm)
        }
      }
      g.quad(first, first + 2)
      g.quad(first + 2, first + 4)
    }
  }
  // Bake diffuse sky visibility once per prototype. Accumulate the
  // projected solid angle of higher sprays, using the atlas coverage and
  // mean inclination from shootExposure. Soften the near field over the
  // sprig's own radius. A distant LOD cannot change this local lighting.
  for (const { point, sky, first } of sprays) {
    let path = 0
    for (const other of sprays) {
      const dy = other.point.y - point.y
      if (dy <= 0) continue
      const d2 = point.distanceToSquared(other.point) + 0.16 * other.area
      path += (other.area * dy) / (d2 * Math.sqrt(d2))
    }
    const access = Math.exp((-path * 0.124) / (Math.PI * Math.sqrt(density)))
    sky.fill(Math.round(255 * access), first, first + 6)
  }
  return { detail: detail.build(), fringe: row ? fringe.build() : undefined }
}
