import * as T from 'three'

// The modeller identifies which corners can meet without crossing a
// normal or UV seam. The actual geometry stays unchanged outside real 3D.
type Profile = { error: number; corner: (i: number) => number; uStep: number }
const profiles = new WeakMap<T.BufferGeometry, Profile>()
export function distantProfile(geometry: T.BufferGeometry, error: number, corner: Profile['corner'], uStep = 0) {
  profiles.set(geometry, { error, corner, uStep })
  return geometry
}

// At full fold the original triangles either have a coincident pair or
// become exactly the coarse triangle. This also preserves the winding of
// concave edges. Keep both lists in the same immutable index allocation.
function collapse(g: T.BufferGeometry, corner: Profile['corner']) {
  const full = g.index!.array
  const { position, color, normal, uv } = g.attributes
  const size = position.count
  const map = new Uint32Array(size)
  const far: number[] = []
  const edge = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const tilt = new T.BufferAttribute(new Int8Array(size * 3), 3, true)
  const tint = new T.BufferAttribute(new Int8Array(size * 4), 4, true)
  for (let i = 0; i < size; i++) {
    const j = corner(i)
    map[i] = j
    if (j === i) continue
    edge.setXYZ(i, position.getX(j) - position.getX(i),
      position.getY(j) - position.getY(i), position.getZ(j) - position.getZ(i))
    if (normal) tilt.setXYZ(i, (normal.getX(j) - normal.getX(i)) / 2,
      (normal.getY(j) - normal.getY(i)) / 2, (normal.getZ(j) - normal.getZ(i)) / 2)
    // The tiled roof folds along U by exactly one flute step. The leaf
    // and sprig profiles have no UVs. Retained vertices have zero deltas.
    if (color) tint.setXYZ(i, color.getX(j) - color.getX(i),
      color.getY(j) - color.getY(i), color.getZ(j) - color.getZ(i))
    if (uv) tint.setW(i, Math.sign(uv.getX(j) - uv.getX(i)))
  }
  for (let i = 0; i < full.length; i += 3) {
    const a = map[full[i]], b = map[full[i + 1]], c = map[full[i + 2]]
    if (a !== b && b !== c && a !== c) far.push(a, b, c)
  }
  const count = full.length + far.length
  const data = full instanceof Uint32Array ? new Uint32Array(count) : new Uint16Array(count)
  data.set(full)
  data.set(far, full.length)
  g.setIndex(new T.BufferAttribute(data, 1))
  g.setAttribute('foldPosition', edge)
  g.setAttribute('foldTilt', tilt)
  g.setAttribute('foldTint', tint)
  g.setDrawRange(0, full.length)
  return { near: full.length, far: far.length }
}

function foldMaterial(material: T.Material, fold: T.IUniform<number>, uStep: number) {
  const prior = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':fold-' + uStep
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer)
    shader.uniforms.detailFold = fold
    shader.vertexShader = 'uniform float detailFold;attribute vec3 foldPosition,foldTilt;attribute vec4 foldTint;\n' +
      shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=detailFold*foldPosition;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal+=2.*detailFold*foldTilt;')
        .replace('#include <color_vertex>', T.ShaderChunk.color_vertex.replace(
          'vColor *= color;', 'vColor *= color+detailFold*foldTint.xyz;'))
    if (uStep) shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      vec2 tileUv=uv+vec2(detailFold*foldTint.w*${uStep},0.);
      #define uv tileUv
      #include <uv_vertex>
      #undef uv
    `)
  }
}

export function projectedDetail(scene: T.Scene) {
  const meshes: {
    geometry: T.BufferGeometry; bounds: T.Box3; error: number; near: number; far: number
    fold: T.IUniform<number>
  }[] = []
  scene.traverse(o => {
    if (!(o instanceof T.InstancedMesh)) return
    const geometry = o.geometry
    const profile = profiles.get(geometry)
    if (!profile || !geometry.index) return
    profiles.delete(geometry)
    if (!o.boundingBox) o.computeBoundingBox()
    const bounds = o.boundingBox!.clone().applyMatrix4(o.matrixWorld)
    const fold = { value: 0 }
    foldMaterial(o.material as T.Material, fold, profile.uStep)
    meshes.push({ geometry, bounds, error: profile.error, fold, ...collapse(geometry, profile.corner) })
  })
  function update(camera: T.PerspectiveCamera, height: number) {
    const focal = height * camera.projectionMatrix.elements[5] * 0.5
    for (const { geometry, error, bounds, near, far, fold } of meshes) {
      const d = bounds.distanceToPoint(camera.position)
      fold.value = T.MathUtils.smoothstep(d, .74 * error * focal, 1.12 * error * focal)
      if (fold.value === 1) geometry.setDrawRange(near, far)
      else geometry.setDrawRange(0, near)
    }
  }
  // The regular depth material always sees the authored vertices.
  update.sun = (active: boolean) => {
    for (const { geometry, fold, near, far } of meshes) {
      if (!active && fold.value === 1) geometry.setDrawRange(near, far)
      else geometry.setDrawRange(0, near)
    }
  }
  return update
}
