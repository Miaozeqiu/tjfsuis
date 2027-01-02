import * as T from 'three'

type Cards = { eye: T.Vector4; coarse: number; middle: number; reach: number }
const groups = new WeakMap<T.BufferGeometry, Cards>()

// Only the outer belt and the small clusters on the pergolas use these
// strips. Keep every third strip, in azimuth order, and transfer projected
// leaf area in two steps. A bent strip includes its middle row in the fold.
export function crownCards(
  geometry: T.BufferGeometry,
  material: T.Material,
  eye: T.Vector4,
  reach: number,
  vine = false,
) {
  const p = geometry.attributes.position
  const fold = new T.BufferAttribute(new Float32Array(4 * p.count), 4)
  const index = geometry.index!.array, layers: number[][] = [[], [], []]
  const centre = new T.Vector3(), q = new T.Vector3()
  const bounds = new T.Box3()
  let head = 0
  for (let i = 0, j = 0; i < p.count; j++) {
    const n = vine && j % 4 === 0 ? 6 : 4
    const band = j % 3
    centre.set(0, 0, 0)
    for (let k = i; k < i + n; k++) centre.add(q.fromBufferAttribute(p, k))
    centre.multiplyScalar(1 / n)
    for (let k = i; k < i + n; k++) {
      fold.setXYZW(k, centre.x, centre.y, centre.z, band)
      q.fromBufferAttribute(p, k)
      if (band === 0) q.lerp(centre, -0.51)
      bounds.expandByPoint(q)
    }
    i += n
    const end = head + (n - 2) * 3
    for (; head < end; head++) layers[band].push(index[head])
  }
  const coarse = layers[0].length, middle = coarse + layers[1].length
  index.set(layers[0])
  index.set(layers[1], coarse)
  index.set(layers[2], middle)
  geometry.setAttribute('fold', fold)
  geometry.boundingBox = bounds
  geometry.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
  groups.set(geometry, { eye, coarse, middle, reach })
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':crown-cards'
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer)
    shader.uniforms.cardEye = { value: eye }
    shader.uniforms.cardRange = { value: reach }
    shader.vertexShader = 'attribute vec4 fold; uniform vec4 cardEye; uniform float cardRange;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 delta=instanceMatrix[3].xyz-cardEye.xyz;
        float range=cardRange*cardEye.w;
        float d2=dot(delta,delta)/(range*range);
        float first=smoothstep(.052,.25,d2);
        float second=smoothstep(.25,1.,d2);
        float area=fold.w<.5?1.+.63*(first+second):1.-(fold.w<1.5?second:first);
        transformed=mix(fold.xyz,position,sqrt(area));
      `)
  }
}

// Use the same rows in both draws. A single nearby crown may otherwise
// force thousands of distant trees to submit already collapsed strips.
// Draw extra strips only up to the last row that could still use them.
// Keep short batches together to avoid an extra draw for tiny savings.
export function cardRange(view: T.InstancedMesh) {
  const source = view.geometry
  const profile = groups.get(source)
  if (!profile) return
  const { eye, reach, coarse, middle } = profile
  const full = source.index!.count
  function range() {
    const g = new T.BufferGeometry()
    for (const [key, attribute] of Object.entries(source.attributes)) g.setAttribute(key, attribute)
    g.setIndex(source.index)
    g.boundingBox = source.boundingBox
    g.boundingSphere = source.boundingSphere
    return g
  }
  const base = view.geometry = range()
  const detail = new T.InstancedMesh(range(), view.material, 0)
  detail.instanceMatrix = view.instanceMatrix
  detail.instanceColor = view.instanceColor
  detail.frustumCulled = false
  detail.matrixAutoUpdate = false
  detail.name = view.name
  detail.renderOrder = view.renderOrder
  detail.receiveShadow = view.receiveShadow
  detail.userData.mirrorCount = view.userData.mirrorCount
  detail.visible = false
  view.add(detail)
  return () => {
    const cells = view.instanceMatrix.array
    const outer = eye.w * reach + .01, inner = .5 * outer + .01
    let partial = 0, complete = 0
    // The belt is sorted in front-to-back cells. Scan backwards until
    // both last-use indices are known, including rows for the lake.
    for (let i = view.count; i > 0; --i) {
      const p = i * 16 - 4
      const d2 = (cells[p] - eye.x) ** 2 + (cells[p + 1] - eye.y) ** 2 + (cells[p + 2] - eye.z) ** 2
      if (d2 < outer * outer && !partial) partial = i
      if (d2 < inner * inner) {
        complete = i
        break
      }
    }
    const end = complete ? full : partial ? middle : coarse
    const splitMiddle = complete && (full - middle) * (view.count - complete) > (end - coarse) * (view.count - partial)
    const split = splitMiddle ? middle : coarse, count = splitMiddle ? complete : partial
    detail.visible = (end - split) * (view.count - count) > 8192
    base.setDrawRange(0, detail.visible ? split : end)
    if (detail.visible) {
      detail.count = count
      detail.geometry.setDrawRange(split, end - split)
    }
  }
}
