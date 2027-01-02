import * as T from 'three'
import { crownCards } from './crownCards'
import { type Garden, shrubForm } from './shrubForm'

// Place the photographed ash sprig along a curved branch on the exposed
// half of a shrub. Only the inner leaf mass uses the aerial canopy image.
function shoots(vine = false) {
  const p: number[] = [],
    uv: number[] = [],
    normal: number[] = [],
    colors: number[] = [],
    index: number[] = []
  const axis = new T.Vector3(0, 1, 0)
  const count = vine ? 38 : 823
  let seed = 237
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < count; i++) {
    const y = vine ? (2 * (i + 0.5)) / count - 1 : -0.68 + (1.68 * (i + 0.5)) / count
    const a = 2.39996323 * i + 0.09 * rand()
    const r = Math.sqrt(1 - y * y)
    const dir = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
    const start = dir.clone().multiplyScalar(0.883 + 0.072 * rand())
    const up = dir
      .clone()
      .multiplyScalar(0.105 + 0.11 * rand())
      .addScaledVector(axis, 0.122 + 0.077 * rand())
    const right = new T.Vector3(dir.z, 0, -dir.x).normalize().applyAxisAngle(dir, Math.PI * rand())
    // Radial shoots break the silhouette, but would all be seen edge-on
    // in the middle of a bush. Lay the denser inner layer tangentially.
    const surface = i % 4 !== 0
    if (surface) {
      start.copy(dir).multiplyScalar(0.965 + 0.07 * rand())
      up.crossVectors(dir, right).multiplyScalar(0.273 + rand() * 0.117)
      if (up.y < 0) up.negate()
      start.addScaledVector(up, -0.46)
      up.addScaledVector(dir, 0.044)
    }
    if (vine) {
      up.multiplyScalar(2.57)
      start.multiplyScalar(0.72)
      start.y -= 0.16
    }
    const width = vine ? 0.76 + 0.33 * rand() : (surface ? 0.264 : 0.194) + 0.115 * rand(),
      turn = 0.11 * (rand() - 0.5)
    const light = (0.71 + 0.83 * rand()) * (0.85 + 0.23 * y)
    const n = dir
      .clone()
      .addScaledVector(axis, 0.6)
      .addScaledVector(right, 0.42 * rand())
      .normalize()
    for (const t of surface ? [0, 1] : [0, 0.54, 1]) {
      const k = p.length / 3
      for (const s of [-1, 1]) {
        const v = start
          .clone()
          .addScaledVector(up, t)
          .addScaledVector(right, width * s * 0.5 + turn * t * t)
        if (!surface) v.y -= 0.086 * t * t
        const tone = light * (0.37 + t * 0.98)
        p.push(v.x, v.y, v.z)
        normal.push(n.x, n.y, n.z)
        uv.push(s * 0.5 + 0.5, t)
        colors.push(tone * 1.19, tone, tone * 0.83)
      }
      if (t) index.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
  }
  const g = new T.BufferGeometry()
  for (const [key, v] of Object.entries({ position: p, normal, color: colors, uv }))
    g.setAttribute(key, new T.Float32BufferAttribute(v, key === 'uv' ? 2 : 3))
  g.setIndex(index)
  return g
}

export function shrubLeaves(scene: T.Scene, map: T.Texture, garden?: Garden) {
  const shrubs: {
    matrix: T.Matrix4
    point: T.Vector3
    core: T.InstancedMesh
    slot: number
    recess: number
    ball: boolean
  }[] = []
  const colour = new T.Color()
  scene.traverse((o) => {
    const mesh = o as T.InstancedMesh
    if (!mesh.isInstancedMesh || !mesh.userData.surface?.startsWith('leaves:')) return
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, colour)
      // Leave flower heads and the large distant canopy in their own batches.
      if (colour.g < 1.14 * colour.r || colour.g < 1.11 * colour.b) continue
      const matrix = new T.Matrix4()
      mesh.getMatrixAt(i, matrix)
      const size = new T.Vector3().setFromMatrixScale(matrix)
      const point = new T.Vector3().setFromMatrixPosition(matrix)
      if (point.y > 1.8 || size.y < 0.24 || size.x < 0.39 || size.x > 1.65) continue
      // The library pots already have a shaped crown over this same
      // ellipsoid. A second, spreading shrub would obscure the trunk.
      const ball = !!garden?.crowns.some(
        (m) => Math.abs(m.elements[12] - point.x) < 0.01 && Math.abs(m.elements[14] - point.z) < 0.01,
      )
      if (garden && !ball && point.y <= size.y + 0.15)
        garden.beds.push(matrix.clone().scale(new T.Vector3(1.54, 1, 1.54)))
      shrubs.push({ matrix, point, core: mesh, slot: i, recess: 0, ball })
      if (!garden) mesh.setMatrixAt(i, matrix.clone().scale(new T.Vector3(0.936, 0.934, 0.936)))
    }
  })
  if (!shrubs.length) return
  const material =
    garden?.leaves ??
    new T.MeshLambertMaterial({
      map,
      vertexColors: true,
      alphaTest: 0.37,
      side: T.DoubleSide,
      alphaToCoverage: true,
    })
  // Both sides use the curved crown normal to approximate diffuse leaf transmission.
  if (!garden)
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal*=faceDirection;',
      )
    }
  const g = garden ? shrubForm('bush', garden.density).detail : shoots()
  const mesh = new T.InstancedMesh(g, material, shrubs.length)
  if (garden) {
    garden.nearby.push(mesh)
    mesh.renderOrder = 6
    mesh.castShadow = true
    mesh.customDepthMaterial = garden.depth
  }
  mesh.name = 'shrub-sprigs'
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  scene.add(mesh)
  const last = new T.Vector3(Infinity, Infinity, Infinity),
    pose = new T.Matrix4(),
    scale = new T.Vector3()
  return (eye: T.Vector3) => {
    if (last.distanceToSquared(eye) < 0.25) return
    last.copy(eye)
    mesh.count = 0
    for (const shrub of shrubs) {
      const { point, matrix, core, slot, ball } = shrub
      const d = point.distanceTo(eye)
      if (garden) {
        const f = 1 - T.MathUtils.smoothstep(d, 8, 26)
        if (Math.abs(shrub.recess - f) > 0.005) {
          shrub.recess = f
          const width = 1 - (ball ? 0.19 : 0.29) * f
          core.setMatrixAt(slot, pose.copy(matrix).scale(scale.set(width, 1 - (ball ? 0.27 : 0.4) * f, width)))
          core.instanceMatrix.needsUpdate = true
        }
      }
      if (ball || d >= 32) continue
      const f = 1 - 0.34 * T.MathUtils.smoothstep(d, 21, 32)
      pose.copy(matrix).scale(scale.setScalar(f))
      mesh.setMatrixAt(mesh.count++, pose)
    }
    if (mesh.count) {
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

// Each hanging cluster uses the same alpha cutout for lighting and depth.
// A stem's surface normal stays continuous across the back of each leaf.
export function vineLeaves(
  scene: T.Scene,
  map: T.Texture,
  clusters: Array<[number, number, number, number, number, number]>,
  eye: T.Vector4,
) {
  const mat = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.32,
    alphaToCoverage: true,
    roughness: 0.88,
    envMapIntensity: 0.54,
  })
  mat.shadowSide = T.DoubleSide
  mat.customProgramCacheKey = () => 'arbour-leaves'
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      normal=normalize(normal*faceDirection+mat3(viewMatrix)*vec3(0.,.49,0.));
    `,
      )
      .replace(
        '#include <lights_fragment_end>',
        `
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float through=max(0.,-dot(normal,directLight.direction));
        reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*(.025+.12*through);
      #endif
    `,
      )
  }
  const leaves = new T.InstancedMesh(shoots(true), mat, clusters.length)
  crownCards(leaves.geometry, mat, eye, 77, true)
  leaves.name = 'arbour-leaves'
  leaves.receiveShadow = leaves.castShadow = true
  const m = new T.Matrix4()
  clusters.forEach(([x, y, z, r, t, a], i) => {
    m.makeRotationY(a)
      .scale(new T.Vector3(r, r * 0.79, r * 0.95))
      .setPosition(x, y, z)
    leaves.setMatrixAt(i, m)
    leaves.setColorAt(i, new T.Color(0.72 + t * 0.23, 0.87 + t * 0.064, 0.76 - t * 0.11))
  })
  scene.add(leaves)
}
