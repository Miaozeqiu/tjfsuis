import * as T from 'three'

// Nested half-open cells in tree-local metres. At the end of a morph,
// vertices that share a cell coincide exactly. A triangle stays degenerate
// in every coarser cell, even across an authored UV or normal seam.
const levels = 6
const units = 128
function woodRanges(g: T.BufferGeometry) {
  const p = g.attributes.position
  const cell = new Int32Array(p.count * 3)
  for (let i = 0; i < p.count; ++i) {
    cell[3 * i] = Math.floor(p.getX(i) * units)
    cell[3 * i + 1] = Math.floor(p.getY(i) * units)
    cell[3 * i + 2] = Math.floor(p.getZ(i) * units)
  }
  // The highest differing bit gives the first shared cell. Opposite
  // sides of zero never meet. Convert to unsigned before the minimum.
  const different = (a: number, b: number) =>
    ((cell[a] ^ cell[b]) | (cell[a + 1] ^ cell[b + 1]) | (cell[a + 2] ^ cell[b + 2])) >>> 0
  const index = g.index!.array
  const tier = new Uint8Array(index.length / 3), ends = new Uint32Array(levels + 1)
  for (let k = 0; k < index.length; k += 3) {
    const i = 3 * index[k], j = 3 * index[k + 1], l = 3 * index[k + 2]
    const first = Math.min(different(i, j), different(j, l), different(i, l))
    const last = Math.min(levels, 32 - Math.clz32(first))
    tier[k / 3] = last
    ends[last] += 3
  }
  let start = 0
  for (let i = levels; i >= 0; --i) {
    const n = ends[i]
    ends[i] = start
    start += n
  }
  const original = index.slice()
  for (let i = 0; i < tier.length; i++) {
    const k = tier[i], at = ends[k]
    index[at] = original[3 * i]
    index[at + 1] = original[3 * i + 1]
    index[at + 2] = original[3 * i + 2]
    ends[k] += 3
  }
  return ends
}

// The three shaders share programs and textures across the four trees,
// but keep their uniforms separate so glass and water see the eye's pose.
function morph(mesh: T.Mesh, value: T.Vector3, leaves: boolean) {
  const source = mesh.material as T.MeshStandardMaterial
  const mat = source.clone()
  const key = source.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + (leaves ? ':fronds' : ':cells')
  mat.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    shader.uniforms.groveFold = { value }
    const fold = leaves ? `
      float growth=float(gl_InstanceID)<groveFold.x?groveFold.y:groveFold.z;
      transformed=mix(vec3(0.,.47,0.),transformed,growth);
    ` : `
      if(groveFold.x>0.||groveFold.z>0.){
        vec3 a=position;
        if(groveFold.x>0.)a=(floor(position*groveFold.x)+.5)/groveFold.x;
        vec3 b=(floor(position*groveFold.y)+.5)/groveFold.y;
        transformed=mix(a,b,groveFold.z);
      }
    `
    // Fold the bent frond, so the flutter also reaches zero area.
    shader.vertexShader = 'uniform vec3 groveFold;\n' +
      shader.vertexShader.replace('#include <project_vertex>', fold + '\n#include <project_vertex>')
  }
  mesh.material = mat
}

// Arrange full-density sockets in nested subsets. The final eight-way
// stride visits every branch instead of keeping the first part of the scan.
export function socketRow(index: number, size: number) {
  if (index % 2) return Math.ceil(size / 2) + (index >> 1)
  if (index % 4) return Math.ceil(size / 4) + (index >> 2)
  if (index % 8) return Math.ceil(size / 8) + (index >> 3)
  return index >> 3
}

export function groveLod(tree: T.Mesh, limbs: T.Mesh, leaves: T.InstancedMesh) {
  const cells = new T.Vector3(0, units, 0), fronds = new T.Vector3(0, 1, 1)
  const trunk = woodRanges(tree.geometry), branches = woodRanges(limbs.geometry)
  morph(tree, cells, false)
  morph(limbs, cells, false)
  morph(leaves, fronds, true)
  const total = leaves.count, centre = tree.position.clone()
  centre.y += 6.5 * tree.scale.y
  // Keep the original frustum gates even if the first visit starts far away.
  leaves.computeBoundingSphere()
  leaves.boundingSphere!.radius += 0.42
  function select(level: number, count: number) {
    tree.geometry.setDrawRange(0, trunk[level])
    limbs.geometry.setDrawRange(0, branches[level])
    leaves.count = count
  }
  return {
    full() {
      cells.set(0, units, 0)
      fronds.set(0, 1, 1)
      select(0, total)
    },
    update(eye: T.Vector4) {
      const metres = Math.hypot(eye.x - centre.x, eye.y - centre.y, eye.z - centre.z) / tree.scale.x
      const distance = Math.max(0, metres - 8) / eye.w
      // Each cell occupies less than half a pixel at the end of its fold.
      const t = Math.min(levels, Math.log2(Math.max(1, distance / 8)))
      const level = Math.floor(t)
      const rate = units / 2 ** level
      cells.set(level ? rate * 2 : 0, rate, T.MathUtils.smoothstep(t - level, 0, 1))
      const f = Math.min(3, Math.log2(Math.max(1, distance / 25)))
      const step = Math.floor(f), ratio = T.MathUtils.smoothstep(f - step, 0, 1)
      const divisor = 2 ** step
      const base = 1.78 ** step
      fronds.set(Math.ceil(total / (2 * divisor)), Math.sqrt(base * (1 + .78 * ratio)), Math.sqrt(base * (1 - ratio)))
      select(level, Math.ceil(total / divisor))
    },
  }
}
