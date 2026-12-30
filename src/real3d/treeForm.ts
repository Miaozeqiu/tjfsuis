import * as T from 'three'

// Deform the woody skeleton, not the camera-facing silhouette. Evaluate the
// very same curve on the start of each shoot, including the depth pass.
// The leader has two shallow changes of direction and a fluted foot. A
// branch group bends down under its own weight, especially at the outer rim.
export function formTree(wood: T.BufferGeometry, leaf: T.BufferGeometry, id: number) {
  const column = id === 5
  const phase = 1.379 * id
  const { sin, cos, hypot } = Math
  const shape = (p: T.Vector3) => {
    const { x, y, z } = p
    const t = T.MathUtils.smoothstep(y, 0.2, 0.94)
    const radius = hypot(x, z)
    const angle = Math.atan2(z, x) + phase
    const exposed = T.MathUtils.smoothstep(radius, 0.018, 0.32)
    const direction = 0.095 * sin(angle * 3 + t * 2) + 0.058 * cos(angle * 5 - t * 3)
    const axis = column ? 0.68 : 1
    const bend = axis * (0.019 * sin((8.2 + 0.6 * id) * y) + 0.039 * y)
    const crook = axis * (0.012 * sin((14.4 + id) * y) + 0.041 * y * y)
    const flare = 1 - T.MathUtils.smoothstep(y, 0, 0.214)
    const trunk = 1 - T.MathUtils.smoothstep(y, 0.25, 0.44)
    let spread = 1 - trunk * 0.065 + flare * (0.26 + 0.23 * sin(4 * angle + 5 * y))
    spread += exposed * direction
    if (column) spread *= 1.24 - 0.42 * t * t
    p.x = x * spread + bend * cos(phase) + crook * sin(phase)
    p.z = z * spread + bend * sin(phase) - crook * cos(phase)
    const sag = exposed * (0.042 * sin(4 * angle - 3 * t) - 0.079 * (1 - t) - radius * 0.089)
    p.y = column ? y - 0.04 * sin(Math.PI * y) + 0.38 * sag - 0.022 * t : y + sag
    return p
  }
  const v = new T.Vector3(),
    base = new T.Vector3(),
    delta = new T.Vector3()
  const p = wood.attributes.position
  for (let i = 0; i < p.count; i++) {
    shape(v.fromBufferAttribute(p, i))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  wood.computeVertexNormals()
  // Reconcile the duplicate vertices of a cylindrical seam. The bark UV
  // still wraps, but grazing sunlight must see a continuous normal.
  const n = wood.attributes.normal,
    uv = wood.attributes.uv
  for (let i = 0, j = 0; i < p.count; i++) {
    if (uv.getX(i) < 0.001) j = i
    if (uv.getX(i) < 0.999) continue
    v.fromBufferAttribute(n, i).add(base.fromBufferAttribute(n, j)).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
    n.setXYZ(j, v.x, v.y, v.z)
  }
  const q = leaf.attributes.position,
    col = leaf.attributes.color,
    normal = leaf.attributes.normal
  for (let i = 0; i < q.count; i += 4) {
    base.fromBufferAttribute(q, i + 1).lerp(v.fromBufferAttribute(q, i + 2), 0.5)
    const { x, y, z } = base
    const group = sin(18 * x + 4 * y + phase) * cos(15 * z - 11 * y)
    const tone = 0.93 + 0.22 * group + 0.075 * sin(i * 2.47)
    // Smaller sprays along the outer edge leave a lace of sky between
    // the leaders. Keep the trunk-side nodes full even in thinner trees.
    const outer = T.MathUtils.smoothstep(hypot(x, z, y - 0.64), 0.24, 0.5)
    const size = (column ? 1.1 : id % 2 === 1 ? 0.796 : 0.837) + 0.165 * group - 0.127 * outer
    delta.copy(base)
    shape(delta)
    for (let k = i; k < i + 4; k++) {
      v.fromBufferAttribute(q, k).sub(base).multiplyScalar(size)
      if (column) v.y *= 0.76
      v.y -= (0.31 + 0.28 * group) * hypot(v.x, v.z)
      v.add(delta)
      q.setXYZ(k, v.x, v.y, v.z)
      col.setXYZ(k, col.getX(k) * tone, col.getY(k) * tone, col.getZ(k) * (1.13 - group * 0.19))
      v.fromBufferAttribute(normal, k)
      v.y += 0.24 * group
      v.normalize()
      normal.setXYZ(k, v.x, v.y, v.z)
    }
  }
}

// The collar and the seven surface roots share the same angles in tree
// space. Instances still differ in lean, rotation, root length and girth.
export const rootCount = 7
export function rootAngle(i: number) {
  return (i * 2 * Math.PI) / rootCount + 0.145 * Math.cos(4.37 * i)
}

const collarRows = 5
const facets = 5

// Join the lowest trunk ring to the soil with a fluted, curved skirt.
// Reuse the original upper ring with a fan of triangles, so there are no
// cracks, coplanar shells or additional draw calls at grazing angles.
function collar(wood: T.BufferGeometry, start: number, end: number, stride: number) {
  const p = wood.getAttribute('position'),
    uv = wood.getAttribute('uv')
  const axis = wood.getAttribute('branchAxis'),
    n = wood.getAttribute('normal')
  const columns = (stride - 1) * facets
  const indices: number[] = []
  const ray = new T.Vector3(),
    edge = ray.clone(),
    v = ray.clone()
  const a = ray.clone(),
    b = ray.clone(),
    c = ray.clone()
  const flank = (i: number) => (i + stride - 1) % (stride - 1)
  const ring = new T.CatmullRomCurve3(
    Array.from({ length: stride - 1 }, (_, i) => new T.Vector3().fromBufferAttribute(p, i)),
    true,
    'catmullrom',
  )
  for (let j = 0; j < collarRows; j++) {
    const t = (j / collarRows) ** 1.45
    for (let k = 0; k <= columns; k++) {
      const i = Math.floor(k / facets),
        u = (k % facets) / facets
      const index = start + j * (columns + 1) + k
      // Round out the low polygon footprint with a periodic cubic spline.
      ring.getPoint(k / columns, ray)
      edge.fromBufferAttribute(p, end + i).lerp(v.fromBufferAttribute(p, end + flank(i + 1)), u)
      const angle = Math.atan2(ray.z, ray.x)
      let rib = 0
      for (let m = 0; m < rootCount; m++) {
        const dot = Math.cos(angle + rootAngle(m) + 0.063 * t)
        rib = Math.max(rib, Math.max(0, dot) ** (14 + 17 * t))
      }
      const flare = (0.003 + 0.019 * rib) * (1 - t) ** 2.66
      ray.lerp(edge, t)
      ray.x += Math.cos(angle) * flare
      ray.z += Math.sin(angle) * flare
      ray.y -= 0.0025 * (1 - t)
      p.setXYZ(index, ray.x, ray.y, ray.z)
      uv.setXY(index, k / columns, uv.getY(end) * t - flare * 3.7)
      v.fromBufferAttribute(axis, 0).lerp(a.fromBufferAttribute(axis, end), t)
      axis.setXYZW(index, v.x, v.y, v.z, 0)
      if (k === columns) continue
      const next = index + columns + 1
      if (j + 1 < collarRows) indices.push(index, next, index + 1, index + 1, next, next + 1)
      else {
        const pivot = end + i
        const middle = Math.floor(facets / 2)
        indices.push(index, k % facets <= middle ? pivot : pivot + 1, index + 1)
        if (k % facets === middle) indices.push(index + 1, pivot, pivot + 1)
      }
    }
  }
  // Area weighted normals, sharing both sides of the bark wrap. Leave
  // the upper ring's interpolated lighting and the rest of the tree intact.
  for (let k = 0; k < indices.length; k += 3) {
    const i = indices[k],
      j = indices[k + 1],
      l = indices[k + 2]
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, j).sub(a)
    c.fromBufferAttribute(p, l).sub(a)
    b.cross(c)
    for (const id of [i, j, l])
      if (id >= start) {
        v.fromBufferAttribute(n, id).add(b)
        n.setXYZ(id, v.x, v.y, v.z)
      }
  }
  for (let j = 0; j < collarRows; j++) {
    const id = start + j * (columns + 1)
    a.fromBufferAttribute(n, id).add(b.fromBufferAttribute(n, id + columns))
    n.setXYZ(id, a.x, a.y, a.z)
    n.setXYZ(id + columns, a.x, a.y, a.z)
  }
  return indices
}

// The EZ-Tree leader has only three straight segments below the first fork.
// Interpolate between its existing rings for the walking LOD, preserving
// every joint, the duplicate UV seam and the matching axis for wind/depth.
// The upper branches and the two coarser LODs keep their original indices.
export function smoothLeader(wood: T.BufferGeometry) {
  const source = wood.index!
  const stride = source.getX(1) - source.getX(0)
  const step = 6 * (stride - 1)
  let rings = 1
  while (source.getX(rings * step) === rings * stride) rings++
  const extra = 2,
    first = wood.attributes.position.count
  const start = first + rings * extra * stride
  const count = start + collarRows * ((stride - 1) * facets + 1)
  const axis = wood.getAttribute('branchAxis')
  for (const name of ['position', 'normal', 'uv', 'branchAxis']) {
    const input = wood.getAttribute(name)
    const size = input.itemSize
    const attr = new T.BufferAttribute(new Float32Array(count * size), size)
    attr.array.set(input.array)
    for (let j = 0; j < rings; j++) {
      const a = j * stride,
        b = a + stride
      const p = Math.max(0, a - stride),
        q = Math.min(rings * stride, b + stride)
      // Shorter sections at the fork must not inherit a full-length tangent.
      const gap = axis.getY(b) - axis.getY(a)
      const left = gap / Math.max(0.001, axis.getY(b) - axis.getY(p))
      const right = gap / Math.max(0.001, axis.getY(q) - axis.getY(a))
      for (let k = 0; k < extra; k++) {
        const t = (k + 1) / (extra + 1)
        const base = first + (j * extra + k) * stride
        for (let i = 0; i < stride * size; i++) {
          const x = input.array[a * size + i],
            y = input.array[b * size + i]
          const m0 = left * (y - input.array[p * size + i]),
            m1 = right * (input.array[q * size + i] - x)
          attr.array[base * size + i] =
            x + (y - x) * t * t * (3 - 2 * t) + t * (1 - t) * (m0 * (1 - t) - m1 * t)
        }
      }
    }
    wood.setAttribute(name, attr)
  }
  const faces = collar(wood, start, first, stride)
  let prev = first
  for (let j = 0; j < rings; j++)
    for (let k = j ? 0 : 1; k <= extra; k++) {
      const next = k === extra ? (j + 1) * stride : first + (j * extra + k) * stride
      for (let i = 0; i < stride - 1; i++) {
        const a = prev + i,
          b = next + i
        faces.push(a, b, a + 1, a + 1, b, b + 1)
      }
      prev = next
    }
  wood.setIndex(faces.concat(Array.from(source.array.subarray(rings * step))))
  wood.normalizeNormals()
}
