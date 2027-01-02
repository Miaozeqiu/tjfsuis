import { Box3, Matrix4, Vector3 } from 'three'

// One fixed index pattern per topology. Whole shoots stay together, even
// for the split outer / inner index ranges that share a vertex buffer.
function pattern(rows, triangles, tag) {
  const out = []
  for (let start = tag; out.length < 3 * triangles; start += 3 * rows) {
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < rows - 1; row++) {
        const a = start + col * rows + row
        out.push(a, a+1, a+rows+1, a, a+rows+1, a+rows)
      }
    }
  }
  return out
}

// Median split along the longest axis. Align every split to a whole
// cluster so only the final group per prototype may need padding.
function partition(shoots, size, emit) {
  if (shoots.length <= size) return emit(shoots)
  const span = new Box3().setFromPoints(shoots.map(s => s.center)).getSize(new Vector3())
  const axis = span.x >= span.y && span.x >= span.z ? 'x' : span.y >= span.z ? 'y' : 'z'
  shoots.sort((a,b) => a.center[axis] - b.center[axis])
  const middle = size * Math.ceil((shoots.length / size - 1) / 2)
  partition(shoots.slice(0, middle), size, emit)
  partition(shoots.slice(middle), size, emit)
}

export function pack({ sheets, frames }, triangles) {
  if (!Number.isInteger(triangles) || triangles % 8 || triangles < 8 || triangles * 1.5 > 1024) throw Error('Invalid triangle budget')
  const templates = [pattern(3, triangles, 0), pattern(2, triangles, 1024)]
  const vertices = [], groups = [], indices = []
  const vertexCount = sheets.reduce((total, { index, rows }) => {
    const shoots = index.length / (12 * (rows - 1))
    return total + shoots * 3 * rows
  }, 0)
  const original = new Float32Array(vertexCount * 12)
  const lookup = new Map()
  const p = new Vector3(), twig = new Vector3(), bend = new Vector3()
  for (const sheet of sheets) {
    const { position, rows, index, span, uv } = sheet
    const layer = rows === 3 ? 0 : 1
    const each = (rows - 1) * 12
    const shoots = []
    if (index.length % each) throw Error('Partial shoot in draw range')
    for (let i = 0; i < index.length; i += each) {
      const start = index[i]
      for (let j = 0; j < each; j++)
        if (index[i + j] !== start + templates[layer][j] - layer * 1024) throw Error('New shoot topology')
      shoots.push({ start, center: new Vector3().fromBufferAttribute(sheet.twig, start), offset: i })
    }
    const first = groups.length
    const firstIndex = indices.length
    const firstFloat = vertices.length
    let maxScale = 0
    for (const { draws } of frames)
      for (const d of draws) if (d.sheet === sheet) maxScale = Math.max(maxScale, ...d.scales)
    partition(shoots, triangles * 3 / each, (batch) => {
      const box = new Box3()
      const base = vertices.length / 12
      let wind = 0
      for (const { start, offset } of batch) {
        const from = vertices.length
        for (let j = 0; j < each; j++) indices.push(from / 12 + index[offset + j] - start)
        for (let v = start; v < start + 3 * rows; v++) {
          twig.fromBufferAttribute(sheet.twig, v)
          p.fromBufferAttribute(position, v)
          vertices.push(p.x, p.y, p.z, span.getW(v), twig.x, twig.y, twig.z, sheet.twig.getW(v),
            uv.getX(v), uv.getY(v), 0, 0)
          // Both ends of the continuous growth interval, plus the maximum
          // excursion of the shared wind function in the leaf shader.
          wind = Math.max(wind, 1.38 * twig.y ** 2)
          p.lerpVectors(twig, p, maxScale)
          p.y = Math.max(p.y, twig.y - 0.117)
          box.expandByPoint(twig).expandByPoint(p)
        }
        // The direct control keeps source-order vertices and triangles.
        // Ordered and both GPU-driven paths share the spatial layout.
        const to = firstFloat + (offset / each) * rows * 3 * 12
        for (let j = from; j < vertices.length; j++) original[to + j - from] = vertices[j]
      }
      box.expandByVector(bend.set(0.007 * wind, 0.0023, 0.003 * wind))
      groups.push({ center: box.getCenter(new Vector3()), half: box.getSize(new Vector3()).multiplyScalar(.5),
        base, count: vertices.length / 12 - base, layer })
    })
    lookup.set(sheet, { first, count: groups.length - first, firstIndex })
  }
  const bounds = new Float32Array(groups.length * 12)
  const groupIds = new Uint32Array(bounds.buffer)
  groups.forEach(({ center, half, base, count, layer }, i) => {
    center.toArray(bounds, i * 12)
    half.toArray(bounds, i * 12 + 4)
    groupIds.set([base, count, layer], i * 12 + 8)
  })
  const poses = frames.map(({ site, vp, draws }, frame) => {
    const n = draws.reduce((s,d) => s + d.scales.length, 0)
    const instances = new Float32Array(n * 24)
    const ids = new Uint32Array(instances.buffer)
    const calls = []
    let current = 0, jobs = 0, input = 0
    const model = new Matrix4(), mvp = new Matrix4()
    for (const { sheet, matrices, scales } of draws) {
      const { first, count, firstIndex } = lookup.get(sheet)
      calls.push([sheet.index.length, scales.length, firstIndex, 0, current])
      input += sheet.index.length / 3 * scales.length
      jobs += count * scales.length
      for (let i = 0; i < scales.length; i++, current++) {
        const j = current * 24
        model.fromArray(matrices, i * 16)
        mvp.fromArray(vp).multiply(model).toArray(instances, j)
        if (!(scales[i] >= 0)) throw Error('Unsupported growth value')
        instances.set([scales[i], model.elements[12], model.elements[14], frame / 3], j + 16)
        ids.set([first, count], j + 20)
      }
    }
    return { site, calls, instances, n, jobs, input }
  })
  return { poses, vertices: Float32Array.from(vertices), bounds, original,
    indices: Uint32Array.from(indices), templates: Uint32Array.from(templates.flat()) }
}
