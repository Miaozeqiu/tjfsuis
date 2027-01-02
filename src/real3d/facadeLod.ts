import * as T from 'three'

// Upper bounds in metres, ordered from structural ledges to seals.
// A full-detail prefix always includes front faces, glass, piers and arches.
const depths = [Infinity, 0.34, 0.26, 0.2, 0.16, 0.13, 0.09, 0.06, 0.035]

type Tier = { end: number; depth: number }
type Profile = { cells: Tier[]; eye: T.Vector4; table?: Float32Array }
const profiles = new WeakMap<T.BufferGeometry, Profile>()
export function profileOf(geometry: T.BufferGeometry) {
  return profiles.get(geometry)
}

// A district has hundreds of thousands of corners but only a few dozen
// recurring extrusion distances. Keep the exact two float32 deltas in a
// small vertex-uniform palette, and upload a byte per vertex. Unusual
// facades which exceed the palette keep their original uncompressed data.
const slots = 192
function offsetPalette(vertices: number) {
  const palette = new Float32Array(slots * 2)
  const codes = new Uint8Array(vertices)
  const pairs = new Map<number, Map<number, number>>()
  // All the front corners implicitly use entry zero.
  let count = 1, expanded: Float32Array | undefined
  return {
    add(i: number, x: number, z: number) {
      if (!expanded) {
        let column = pairs.get(x)
        if (!column) pairs.set(x, column = new Map())
        let code = column.get(z)
        if (code === undefined && count < slots) {
          column.set(z, code = count++)
          palette[code * 2] = x
          palette[code * 2 + 1] = z
        }
        if (code !== undefined) {
          codes[i] = code
          return
        }
        expanded = new Float32Array(2 * vertices)
        for (let k = 0; k < vertices; k++) {
          expanded[2 * k] = palette[2 * codes[k]]
          expanded[2 * k + 1] = palette[2 * codes[k] + 1]
        }
      }
      expanded[2 * i] = x
      expanded[2 * i + 1] = z
    },
    bind(g: T.BufferGeometry) {
      g.setAttribute('returnOffset', new T.BufferAttribute(expanded ?? codes, expanded ? 2 : 1))
      return expanded ? undefined : palette
    },
  }
}

// Each recorded edge is a pair of consecutive rear corners on a quad.
// Fold each one along the extrusion to its own front corner. Subtract
// actual float32 positions for exact coincidence on the last frame.
export function facadeProfile(mesh: T.Mesh, returns: number[], eye: T.Vector4) {
  if (!returns.length) return
  const g = mesh.geometry
  const p = g.attributes.position
  const offsets = offsetPalette(p.count)
  const types = new Uint8Array(p.count / 4)
  for (const edge of returns) {
    const start = edge & ~3
    let depth = 0
    for (let k = 0; k < 2; k++) {
      const i = start + ((edge + k) & 3), j = start + ((edge - k - 1) & 3)
      const x = p.getX(j) - p.getX(i), z = p.getZ(j) - p.getZ(i)
      offsets.add(i, x, z)
      depth = Math.max(depth, x * x + z * z)
    }
    let tier = 0
    while (tier + 1 < depths.length && depth <= depths[tier + 1] ** 2) tier++
    types[start / 4] = tier
  }

  // Within each relief tier pack neighbouring pieces together. One cell
  // must never span both ends of a building just because their trim has
  // the same depth. Keep authored order for coplanar surfaces in a cell.
  const cells: Tier[] = [], tiers: Tier[] = []
  type Cell = { id: number; cursor: number; count: number }
  const bins = depths.map(() => new Map<number, Cell>())
  // Keep adjacent bays in a row next to each other, then pairs of floors
  // and finally the next wall. The campus is much narrower than 512 bays.
  const cellOf = (i: number) =>
    Math.floor(p.getZ(i) / 6) * 32768 + Math.floor(p.getY(i) / 8) * 512 + Math.floor(p.getX(i) / 5)
  for (let i = 0; i < types.length; ++i) {
    const bin = bins[types[i]], id = cellOf(i * 4)
    let cell = bin.get(id)
    if (!cell) bin.set(id, cell = { id, cursor: 0, count: 0 })
    cell.count += 6
  }
  let end = 0
  for (let i = 0; i < bins.length; i++) {
    if (!bins[i].size) continue
    for (const cell of [...bins[i].values()].sort((a, b) => a.id - b.id)) {
      cell.cursor = end
      end += cell.count
      cells.push({ end, depth: depths[i] })
    }
    tiers.push({ end, depth: depths[i] })
  }
  if (tiers.length < 2) return
  // Repack once before the first upload. Only prefix lengths and which
  // ranges are drawn can change. UVs, light charts and normals stay put.
  const index = g.index!.array
  for (let i = 0; i < types.length; ++i) {
    const a = i * 4
    const cell = bins[types[i]].get(cellOf(a))!
    index[cell.cursor++] = a
    index[cell.cursor++] = a + 1
    index[cell.cursor++] = a + 2
    index[cell.cursor++] = a
    index[cell.cursor++] = a + 2
    index[cell.cursor++] = a + 3
  }
  const table = offsets.bind(g)
  profiles.set(g, { cells, eye, table })

  const material = mesh.material as T.Material
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + (table ? ':wall-palette' : ':wall-returns')
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.uniforms.facadeEye = { value: eye }
    if (table) shader.uniforms.facadeReturns = { value: table }
    const header = table ? `attribute float returnOffset; uniform vec4 facadeReturns[${slots / 2}];`
      : 'attribute vec2 returnOffset;'
    shader.vertexShader = header + ' uniform vec4 facadeEye;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        ${table ? `
          int slot=int(returnOffset);
          vec4 pair=facadeReturns[slot/2];
          vec2 shift=(slot%2)==0?pair.xy:pair.zw;
        ` : 'vec2 shift=returnOffset;'}
        float relief2=dot(shift,shift)*facadeEye.w*facadeEye.w;
        if(relief2>0.){
          vec3 ray=position-facadeEye.xyz;
          transformed.xz+=shift*smoothstep(.18*relief2,relief2,dot(ray,ray));
        }
      `)
  }
  // The CPU drops only sides which have already folded. It never chooses
  // an in-between pose. The same lens drives the eye, water and window views.
  return {
    geometry: g,
    count: end,
    select(point: T.Vector3) {
      if (!g.boundingBox) g.computeBoundingBox()
      const distance = g.boundingBox!.distanceToPoint(point)
      let count = 0
      for (const tier of tiers) {
        if (distance < tier.depth * eye.w + 0.01) count = tier.end
        else break
      }
      this.count = count
      g.setDrawRange(0, count)
    },
  }
}
