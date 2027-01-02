import type { MobileBudget } from './mobile'
import type { RenderProfile } from './renderPolicy'
import * as T from 'three'
import { crownCards } from './crownCards'
import { barkRelief } from './bark'
import { branchMaterial, branchUv, shootOutline } from './branchlets'
import { leafTips, tipMaterial } from './leafTips'
import { formTree, smoothLeader } from './treeForm'
import { sunTrees } from './sunTrees'
import { markLeafDepth } from './treeShade'
import { shootExposure } from './shootExposure'
import { stepPath } from '../campus/lakeWalk'
import { breeze, droop, sprayMaterial, sprays } from './sprays'
import type { TreeSite } from '../binhai3d/scenery'

// Thin the same EZ-Tree shoots at each range. They retain their attachment
// points and crown normals, including when viewed from above.
function shoots(
  source: T.BufferGeometry,
  level: number,
  willow: boolean,
  exposure?: Uint8Array,
  atlasRow = 0,
) {
  const nested = !!exposure
  const stride = nested ? 4 ** level : [1, 7, 37][level],
    scale = nested ? 1 : [1, 1.97, 3.75][level]
  const anchors: number[] = [],
    positions: number[] = [],
    frames: number[] = [],
    access: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = []
  const { position: p, color, normal, uv: st } = source.attributes
  const tip = new T.Vector3(),
    base = new T.Vector3(),
    pos = new T.Vector3()
  const across = new T.Vector3(),
    along = new T.Vector3(),
    plane = new T.Vector3(),
    crown = new T.Vector3(),
    bent = new T.Vector3()
  for (let j = 0; j < p.count; j += 4 * stride) {
    // Binhai: partition into disjoint sets. Every fourth shoot lives in
    // the next set, so a survivor never moves, changes UVs or gets drawn twice.
    if (nested && level < 2 && j % (16 * stride) === 0) continue
    const cell = (j / 4) % 4
    base.fromBufferAttribute(p, j + 1).lerp(pos.fromBufferAttribute(p, j + 2), 0.5)
    const first = positions.length / 3
    if (nested) {
      // The compound shoot grows along the centre of the UV rectangle.
      // Keep that rib fixed. Roll the two sides back and twist the tip so a
      // grazing view still sees leaf area. The shadow pass shares this mesh.
      across.fromBufferAttribute(p, j + 2).sub(base)
      tip.fromBufferAttribute(p, j).lerp(pos.fromBufferAttribute(p, j + 3), 0.5)
      along.subVectors(tip, base)
      base.lerp(tip, 0.5)
      crown.fromBufferAttribute(normal, j)
      plane.crossVectors(across, along).normalize()
      const handed = plane.dot(crown) < 0 ? -1 : 1
      plane.multiplyScalar(handed)
      const radius = across.length()
      across.normalize()
      const rank = ((j / 4) * 0.61803398875) % 1
      const roll = 0.31 + 0.57 * rank,
        twist = 0.36 * Math.sin(j * 1.733)
      const anchorY = base.y - (willow ? droop(base.x, base.z) : 0)
      // Subdivide only the fine shoots which shrink away first. The middle
      // row arches out from the stem, leaving both attachment and tip in place.
      const rows = level === 0 ? 3 : 2
      const arch = radius * (0.14 + 0.21 * rank)
      for (let side = -1; side <= 1; side++) {
        for (let row = 0; row < rows; row++) {
          const end = 1 - row / (rows - 1)
          const curve = 4 * end * (1 - end)
          const angle = side * roll * (1 - 0.37 * curve) + (end - 0.5) * 2 * twist
          // Trim fully transparent corners in both position and UV space.
          // Keep the more heavily mip-filtered coarse levels padded.
          const offset = level === 0 ? side * shootOutline[atlasRow][row] : side
          const reach = radius * offset
          pos
            .copy(base)
            .addScaledVector(along, end - 0.5)
            .addScaledVector(across, reach * Math.cos(angle))
            .addScaledVector(plane, arch * curve - reach * Math.sin(angle))
          if (willow) pos.y -= droop(pos.x, pos.z)
          bent
            .copy(crown)
            .lerp(plane, 0.41)
            .addScaledVector(along, ((end - 0.5) * 0.69) / along.length())
            .addScaledVector(across, 0.73 * Math.sin(angle) * Math.abs(offset))
            .normalize()
          anchors.push(base.x, anchorY, base.z, rank)
          access.push(exposure[j / 4])
          const uSign = twist < 0 ? -1 : 1
          frames.push(across.x * uSign, across.y * uSign, across.z * uSign, handed * uSign * (atlasRow + 1))
          positions.push(pos.x, pos.y, pos.z)
          normals.push(bent.x, bent.y, bent.z)
          colors.push(color.getX(j), color.getY(j), color.getZ(j))
          uv.push(0.5 + offset * (twist < 0 ? -0.5 : 0.5), end)
        }
      }
      for (let col = 0; col < 2; col++) {
        for (let row = 0; row < rows - 1; row++) {
          const a = first + col * rows + row
          indices.push(a, a + 1, a + rows + 1, a, a + rows + 1, a + rows)
        }
      }
      continue
    }
    for (let k = j; k < j + 4; k++) {
      pos.fromBufferAttribute(p, k).sub(base).multiplyScalar(scale).add(base)
      if (level) pos.y = Math.max(pos.y, base.y - 0.117)
      if (willow) pos.y -= droop(pos.x, pos.z)
      // Retain the same rank for a twig shared by multiple detail levels.
      anchors.push(
        base.x,
        base.y - (willow ? droop(base.x, base.z) : 0),
        base.z,
        ((j / 4) * 0.61803398875) % 1,
      )
      positions.push(pos.x, pos.y, pos.z)
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k))
      colors.push(color.getX(k), color.getY(k), color.getZ(k))
      const u = st.getX(k),
        v = st.getY(k)
      if (!level) uv.push(u, v)
      else uv.push(((cell % 2) + u) * 0.5, 1 - (Math.floor(cell / 2) + 1 - v) * 0.5)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  if (nested) {
    // Keep sockets and shape in full precision. Half precision represents
    // every sheet ID and every 0, .5 and 1 UV on the shadow mesh exactly.
    const half = (values: number[], size: number) =>
      new T.Float16BufferAttribute(Uint16Array.from(values, T.DataUtils.toHalfFloat), size)
    g.setAttribute('normal', new T.BufferAttribute(Int16Array.from(normals, n => Math.round(n * 32767)), 3, true))
    g.setAttribute('color', half(colors, 3))
    g.setAttribute('uv', half(uv, 2))
    g.setAttribute('span', half(frames, 4))
    g.setAttribute('skyAccess', new T.Uint8BufferAttribute(access, 1, true))
    // Bound the widest possible cover at this level, not only the rest
    // position. This also covers the stem while the shoot is growing.
    const bounds = new T.Box3()
    const scale = [1.2, 1.87, 4.0][level]
    for (let i = 0; i < anchors.length / 4; i++) {
      base.fromArray(anchors, i * 4)
      pos
        .fromArray(positions, i * 3)
        .sub(base)
        .multiplyScalar(scale)
        .add(base)
      bounds.expandByPoint(base)
      bounds.expandByPoint(pos)
    }
    g.boundingBox = bounds.expandByScalar(0.026)
  } else {
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  g.setAttribute('twig', new T.Float32BufferAttribute(anchors, 4))
  g.setIndex(indices)
  return g
}

// Collapse whole leaf cards towards their own petioles. A camera pan
// must not reselect foliage according to the screen pixel underneath.
const transition = `
  float rank=fract(twig.w+dot(instanceMatrix[3].xz,vec2(.3179,.1537)));
  float progress=treeMask.w<0.?rank:1.-rank;
  float cover=smoothstep(0.,.093,abs(treeMask.w)-.907*progress);
  transformed=mix(twig.xyz,transformed,cover);
`
// Wind moves the centre of each frond equally in both passes, including
// when the four corners converge to a single point.
const scaleShoot = `
  transformed=twig.xyz+(position-twig.xyz)*treeMask.w;
  transformed.y=max(transformed.y,twig.y-.117);
`
const shootWind =
  breeze.replaceAll('position.', 'twig.') +
  `
  transformed.y+=.0023*sin(leafTime*3.1+phase+twig.x*26.)*uv.y*min(1.,treeMask.w);
`
// Filter the foliage shadow at its light-space footprint. Use the twig as
// the seed so the pattern never swims with the screen or a sun-map recenter.
const sunCoverage = `
  float footprint=length(fwidth(vMapUv)*vec2(textureSize(map,0)));
  float subpixel=smoothstep(6.,38.,footprint);
  float cutoff=mix(.51,.503,subpixel)+leafRank*(.126+.118*subpixel);
  if(diffuseColor.a<cutoff)discard;
`
function leafDepth(wind: T.IUniform<number>, nested: boolean, map: T.Texture | null) {
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5 })
  depth.customProgramCacheKey = () => 'foliage-depth-' + nested
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.vertexShader =
      'attribute vec4 twig,treeMask,span; uniform float leafTime; varying float leafRank;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ${nested ? scaleShoot + shootWind + branchUv + 'leafRank=pattern-.5;' : breeze}
      ${nested ? '' : transition}
    `,
      )
    if (nested)
      shader.fragmentShader =
        'varying float leafRank;\n' +
        markLeafDepth(shader.fragmentShader.replace('#include <alphatest_fragment>', sunCoverage))
  }
  return depth
}

function leafMaterial(map: T.Texture, level: number, wind: T.IUniform<number>) {
  const material = new T.MeshStandardMaterial({
    roughness: 0.79,
    map,
    alphaTest: level ? 0.31 : 0.36,
    vertexColors: true,
    side: T.DoubleSide,
    alphaToCoverage: true,
    envMapIntensity: 0.3,
  })
  material.customProgramCacheKey = () => 'leaves-' + level
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind

    shader.vertexShader =
      'attribute vec4 twig,treeMask; uniform float leafTime; varying float shootLight; varying vec4 leafMask;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ${breeze}
      vec3 normalW=normalize(mat3(instanceMatrix)*normal);
      leafMask=treeMask;
      transformed.y+=.0023*sin(leafTime*3.1+phase+position.x*26.)*uv.y;
      ${transition}
      shootLight=.35+.65*max(0.,normalW.y);
    `,
      )
    shader.fragmentShader =
      'varying float shootLight; varying vec4 leafMask;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        ${
          level
            ? `
        // Aerial mip levels can otherwise pick up sky blue in leaf gaps.
        vec3 rgb=diffuseColor.rgb;
        float g=clamp(rgb.g,.018,.32);
        diffuseColor.rgb=mix(vec3(.68,1.,.385)*g,rgb,.47)*vec3(1.03,.98,.79);
        // Keep the autumn pigments at distance. The falloff masks only
        // the aerial branch texture's green compensation.
        float warm=smoothstep(1.1,2.6,vColor.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,rgb,warm*.81);
        `
            : ''
        }
        diffuseColor.rgb*=.73+.41*shootLight;
        diffuseColor.rgb+=leafMask.rgb*shootLight*mix(.52,1.,diffuseColor.a);
     `,
        )
        .replace(
          '#include <alphatest_fragment>',
          `
          // Alpha differences in a 2x2 pixel quad depend on whether its
          // edge falls on an odd or even screen column. Use the projected
          // texel footprint instead. Keep the hook for vehicle occlusion.
          #if defined(ALPHA_TO_COVERAGE) && defined(USE_ALPHATEST) && defined(USE_MAP)
            vec2 footprint=fwidth(vMapUv)*vec2(textureSize(map,0));
            float feather=mix(.19,.41,smoothstep(.75,9.,length(footprint)));
            diffuseColor.a=smoothstep(alphaTest,alphaTest+feather,diffuseColor.a);
            if(diffuseColor.a==0.)discard;
            #undef USE_ALPHATEST
          #endif
          #include <alphatest_fragment>
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        // The vertex normal describes the surrounding foliage, not the
        // orientation of the transparent cutout.
        normal=normalize(normal*faceDirection+mat3(viewMatrix)*vec3(0.,.36,0.));
     `,
        )
        .replace(
          '#include <lights_fragment_begin>',
          `
        #include <lights_fragment_begin>
        // A single directional sun. Use the actual shadow-filtered
        // incident irradiance, including the shade behind buildings.
        #if NUM_DIR_LIGHTS > 0
          float back=max(0.,-dot(normal,directLight.direction));
          float forward=pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.);
          float scatter=(.046+.34*forward)*(.23+.84*back)*shootLight;
          reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(1.07,1.,.54)*scatter;
        #endif
     `,
        )
  }
  return material
}

// Projected scale relative to a 720p / 44 degree reference lens. Take the
// actual matrix so a zoom and an off-axis window reflection both work.
function detailScale(lens: number, height: number) {
  return T.MathUtils.clamp(
    (height * lens * Math.tan((22 * Math.PI) / 180)) / 720,
    0.55,
    1.65,
  )
}

// The baked EZ-Tree skeleton stores complete branch generations breadth first.
// Use their real index boundaries, including the continuation of the leader.
const primaryEnd = 2928,
  secondaryEnd = 7848
function branchAxes(wood: T.BufferGeometry) {
  const { position: p, uv } = wood.attributes,
    index = wood.index!
  const axes = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  const centre = new T.Vector3(),
    v = new T.Vector3()
  const primary = index.getX(primaryEnd),
    secondary = index.getX(secondaryEnd)
  // The source geometry mirrors the bark every segment. Follow each ring
  // continuously in trunk space, including the vertical lean of the leader.
  const lastRing = new T.Vector3()
  let distance = 0
  for (let i = 0; i < p.count; ) {
    // The UV seam duplicates the first vertex at u=1.
    let end = i
    centre.set(0, 0, 0)
    while (end < p.count && uv.getX(end) < 0.999) centre.add(v.fromBufferAttribute(p, end++))
    if (end === i || end === p.count) throw Error('Invalid tree ring')
    centre.divideScalar(end - i)
    const tier = i < primary ? 0 : i < secondary ? 1 : 2
    distance += centre.distanceTo(lastRing)
    lastRing.copy(centre)
    for (; i <= end; i++) {
      uv.setY(i, distance * 5.8)
      axes.setXYZW(i, centre.x, centre.y, centre.z, tier)
    }
  }
  return axes
}
// The leader and primary branches are tube strips. At their projected
// diameter below a few pixels, reuse the original rings and seam vertices,
// sampling fewer sides around the circumference. Keep all branch endpoints
// on the same axis as the leaves and use the same indices for depth.
function lightStem(wood: T.BufferGeometry, far: boolean) {
  const ix = wood.index!
  const end = far ? primaryEnd : secondaryEnd
  const indices: number[] = []
  for (let i = 0; i < end; ) {
    const first = ix.getX(i)
    const stride = ix.getX(i + 1) - first
    const segments = stride - 1
    const step = 6 * segments
    let rings = 1
    i += step
    while (i < end && ix.getX(i) === first + rings * stride) {
      rings++
      i += step
    }
    const main = segments === 10
    const sides = main ? (far ? 5 : 10) : Math.min(segments, far ? 3 : 4)
    const spacing = main && !far ? 1 : far && !main ? 3 : 2
    for (let j = 0; j < rings; j += spacing) {
      const a = first + j * stride
      const b = first + Math.min(rings, j + spacing) * stride
      for (let k = 0; k < sides; k++) {
        const u = Math.round((k * segments) / sides)
        const v = Math.round(((k + 1) * segments) / sides)
        indices.push(a + u, b + u, a + v, a + v, b + u, b + v)
      }
    }
  }
  // The reduced index only visits a prefix of this breadth-first mesh.
  // Don't clone and upload every last twig in both smaller generations.
  let count = 0
  for (const i of indices) count = Math.max(count, i + 1)
  const stem = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(wood.attributes)) {
    const data = attr.array.slice(0, count * attr.itemSize)
    stem.setAttribute(name, new T.BufferAttribute(data, attr.itemSize, attr.normalized))
  }
  stem.setIndex(indices)
  return stem
}

// Prefer exposed twigs on the outline. Within each neighbourhood keep one
// fine shoot in three, or one coarse shoot in two. Complementary ranges
// share both the vertex and the element buffers. The sun always reads the
// whole coarse index and the high-detail lens submits it as a single draw.
function shelteredShoots(shell: T.BufferGeometry, coarse: boolean) {
  const unit = coarse ? 12 : 24
  const group = unit * (coarse ? 2 : 3)
  const inner = new T.BufferGeometry()
  const { skyAccess, twig } = shell.attributes
  const ix = shell.index!.array
  const outside: number[] = [], inside: number[] = []
  const score = (i: number) => skyAccess.getX(i) + 0.26 * twig.getW(i)
  for (let j = 0; j < ix.length; j += group) {
    let keep = j
    for (let k = j + unit; k < Math.min(ix.length, j + group); k += unit)
      if (score(ix[k]) > score(ix[keep])) keep = k
    for (let k = j; k < Math.min(ix.length, j + group); k++)
      (k >= keep && k < keep + unit ? outside : inside).push(ix[k])
  }
  for (const [name, attribute] of Object.entries(shell.attributes)) inner.setAttribute(name, attribute)
  inner.boundingBox = shell.boundingBox
  ix.set(outside)
  ix.set(inside, outside.length)
  inner.setIndex(shell.index)
  inner.setDrawRange(outside.length, inside.length)
  shell.setDrawRange(0, outside.length)
  return inner
}

// Start/end of each projected detail transition at a reference lens.
// Keeping a crown and its twigs in separate rings preserves the outline
// while dropping wood that is already narrower than one display pixel.
const fullRing = [25, 62, 72, 136] as const
const detailRings = {
  quality:  { crown: fullRing, wood: fullRing },
  balanced: { crown: [21, 53, 60, 110], wood: [10, 26, 33, 60] },
  speed:    { crown: [18, 44, 54, 96], wood: [10, 22, 27, 49] },
} as const

const axisHeader = 'attribute vec4 branchAxis; attribute vec2 thinning;\n'
const taper = `
  float fade=branchAxis.w>1.5?thinning.x:(branchAxis.w>.5?thinning.y:0.);
  transformed=mix(position,branchAxis.xyz,fade);
  // Local bends disappear below the first fork. Use the ring centre so
  // thinning a branch never shears its cross-section or moves a root.
  float t=clamp(branchAxis.y*2.95,0.,1.);
  vec2 bias=fract(instanceMatrix[3].xz*vec2(.732,.569)+instanceMatrix[3].zx*.24)-.5;
  transformed.xz+=bias*t*t*(1.-t)*(1.-t)*.34;
`
const limbWind = breeze.replaceAll('position.', 'transformed.')
function limbDepth(wind: T.IUniform<number>) {
  const mat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.vertexShader =
      axisHeader +
      'uniform float leafTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + taper + limbWind)
  }
  return mat
}

// A long orbit can put the camera inside an otherwise distant tree. Let
// close shoots fold towards their individual sockets instead of cutting
// holes in the entire crown. The lower trunk retains its full diameter.
// Shadow casters and secondary cameras still see the unmodified tree.
function clearOrbit(material: T.Material, pivot: 'branchAxis.xyz' | 'twig.xyz' | 'socket') {
  const radius = { value: 0 }
  const reach =
    pivot === 'branchAxis.xyz' ? 'orbitRadius * mix(.015,1.,smoothstep(.24,.48,branchAxis.y))' : 'orbitRadius'
  const before = material.onBeforeRender
  material.onBeforeRender = function (renderer, scene, camera, geometry, object, group) {
    before.call(this, renderer, scene, camera, geometry, object, group)
    const arm = camera.userData.orbitDistance ?? 0
    radius.value =
      4.1 * T.MathUtils.smoothstep(arm, 4.8, 17) * T.MathUtils.smoothstep(camera.position.y, 2.25, 4.85)
  }
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':orbit:' + pivot
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.orbitRadius = radius
    shader.vertexShader =
      'uniform float orbitRadius;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        if (orbitRadius > .01) {
          vec3 at = (modelViewMatrix * (instanceMatrix * vec4(${pivot},1.))).xyz;
          float reach = ${reach};
          float keep = smoothstep(reach*.52,reach,length(vec3(at.xy*1.68,at.z)));
          transformed = mix(${pivot},transformed,keep);
        }
        #include <project_vertex>
        `,
      )
  }
}

export function photoTrees(
  model: T.Group,
  maps: Record<string, T.Texture>,
  autumn = false,
  sun = { value: new T.Vector2(1, 910) },
  budget?: MobileBudget,
) {
  const wind = { value: 0 },
    willowTint = new T.Color(0.144, 0.262, 0.063)
  type Tree = {
    site: TreeSite
    matrix: T.Matrix4
    tone: T.Color
    bloom?: T.Color
    range: number
    distanceSq: number
    centre: T.Vector3
    radius: number
    margin: number
    size: number
    bounds: T.Box3[]
  }
  const rows = new WeakMap<T.InstancedMesh, {
    order: Tree[]
    previous: Tree[]
    values: Float32Array
    part: number
    tint: 'leaf' | 'bark' | 'bud'
    mask?: T.InstancedBufferAttribute
  }>()
  const projections: ReturnType<typeof sunTrees>[] = []
  const batches: {
    sites: Tree[]
    spread: number
    tips: T.InstancedMesh[]
    meshes: T.InstancedMesh[]
    blades?: T.InstancedMesh
    levels: T.InstancedMesh[][]
  }[] = []
  function plant(scene: T.Scene, sites: TreeSite[], survey?: import('./plantingPlan').Survey) {
    const trail = autumn ? stepPath() : null
    const clearance = trail ? document.createElement('canvas').getContext('2d') : null
    if (clearance) clearance.lineWidth = 8.15
    const bark = new T.MeshStandardMaterial({
      map: maps.bark,
      normalMap: maps.barkNormal,
      roughnessMap: maps.barkArm ?? null,
      aoMap: maps.barkArm ?? null,
      roughness: maps.barkArm ? 1 : 0.88,
      envMapIntensity: 0.38,
    })
    bark.normalScale.setScalar(autumn ? 0.94 : 0.63)
    const flowers = sprayMaterial(wind, autumn),
      willowLeaves = sprayMaterial(wind, autumn, true, maps.veins, sun)
    const barkDepth = autumn ? limbDepth(wind) : undefined
    bark.customProgramCacheKey = () => 'stem-' + autumn + '-' + !!maps.facades
    bark.onBeforeCompile = (shader) => {
      shader.vertexShader =
        (autumn ? axisHeader : '') +
        'varying vec3 stemLocal; uniform float leafTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        ${autumn ? taper + limbWind : breeze}
        stemLocal=transformed*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        ${
          autumn
            ? `
        float offset=fract(dot(instanceMatrix[3].xz,vec2(.735,.427)));
        vMapUv+=vec2(offset,.72*offset);
        #ifdef USE_NORMALMAP
          vNormalMapUv=vMapUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv=vMapUv;
          vAoMapUv=vMapUv;
        #endif
        `
            : ''
        }
        float base=1.-smoothstep(.03,.91,stemLocal.y);
        ${autumn ? '' : 'transformed.xz*=1.+base*(.3+.16*sin(5.*atan(position.z,position.x)));'}
      `,
        )
      shader.uniforms.leafTime = wind
      shader.fragmentShader =
        'varying vec3 stemLocal;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        // M22: the lower metre is limewashed. Retain fissures and dark
        // patches where rain and soil have eroded the coating.
        vec2 woodUv=${autumn && maps.barkHeight && maps.barkArm && maps.barkNormal ? 'barkUV' : 'vMapUv'};
        float y=stemLocal.y, grain=texture2D(map,woodUv*1.37).g;
        float edge=1.34+.027*sin(vMapUv.x*38.)+.078*grain;
        float lime=(1.-smoothstep(edge-.04,edge+.017,y))*smoothstep(.06,.33,y);
        float wet=smoothstep(.11,.69,y);
        diffuseColor.rgb*=mix(vec3(.44,.46,.4),vec3(1.23,1.23,1.26),wet);
        ${
          autumn
            ? `
        vec2 ridgeUv=vec2(woodUv.x*3.,y*.34+grain*.16);
        float fissure=texture2D(map,ridgeUv).g;
        float streaks=smoothstep(.054,.309,fissure+.31*grain);
        float weathered=smoothstep(.14,.81,grain*1.5+.31*streaks);
        diffuseColor.rgb*=mix(vec3(.75,.87,.94),vec3(1.31,1.23,1.13),weathered);
        float channel=smoothstep(.012,.109,fissure);
        float lichens=smoothstep(.16,.33,grain+.18*fissure)*(1.-smoothstep(.42,2.25,y));
        diffuseColor.rgb*=vec3(.78,.79,.79)+channel*vec3(.49,.47,.42);
        diffuseColor.rgb+=vec3(.035,.032,.029)*(.36+.64*streaks)*smoothstep(.04,.66,y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.116,.125,.057),.32*lichens);
        diffuseColor.rgb*=.61+.39*smoothstep(.006,.164,y+.039*grain);
        `
            : ''
        }
        ${maps.facades ? '' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.73,.67),lime*clamp(.28+grain*1.9,.27,.92));'}
      `,
        )
      if (autumn && maps.barkArm && maps.barkNormal) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            roughnessFactor=clamp(roughnessFactor+.061*lichens-.103*(1.-wet)-.049*channel,.57,.99);
          `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
            #include <normal_fragment_maps>
            // The darker, longitudinal grain must cast the same relief
            // regardless of the random per-tree texture offset.
            vec2 ridge=texture2D(normalMap,ridgeUv).xy*2.-1.;
            float nearWood=1.-smoothstep(8.,35.,length(vViewPosition));
            normal=normalize(normal+tbn*vec3(ridge*vec2(.61,.24)*nearWood,0.));
          `,
          )
      }
    }
    const mat = autumn
      ? [branchMaterial(maps, wind, sun, scaleShoot + shootWind)]
      : [maps.ash, maps.oak].flatMap((map) =>
          [map, maps.branches, maps.branches].map((tex, i) => leafMaterial(tex, i, wind)),
        )
    const folded = autumn ? tipMaterial(wind, sun, maps.veins) : null
    if (folded) {
      for (const m of [bark, folded, willowLeaves, flowers]) m.userData.grove = true
      barkRelief(bark, maps.barkHeight)
      clearOrbit(bark, 'branchAxis.xyz')
      clearOrbit(mat[0], 'twig.xyz')
      clearOrbit(folded, 'socket')
    }
    function shapeId(s: TreeSite) {
      if (s.willow) return 4
      if (autumn && s.x > -84 && s.x < -11 && Math.abs(s.z + 191.32) < 0.41) return 5
      return Math.abs(Math.floor(s.x * 73 + s.z * 57 + s.index * 9)) % 4
    }
    for (let id = 0; id < (autumn ? 6 : 5); id++) {
      const parts = sites.filter((s) => shapeId(s) === id)
      if (!parts.length) continue
      const species = id === 4 ? 2 : id === 5 ? 0 : id
      const geometry = (key: string) => (model.getObjectByName(key + species) as T.Mesh).geometry
      const wood = geometry('wood').clone()
      const leaf = geometry('leaf').clone()
      if (autumn && id !== 4) formTree(wood, leaf, id)
      const exposure = autumn ? shootExposure(leaf, id === 4) : undefined
      const p = wood.attributes.position
      if (id === 4) for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - droop(p.getX(i), p.getZ(i)))
      if (autumn) wood.setAttribute('branchAxis', branchAxes(wood))
      const meshes: T.InstancedMesh[] = []
      function register(mesh: T.InstancedMesh, part: number, tint: 'leaf' | 'bark' | 'bud') {
        mesh.userData.plant = true
        mesh.receiveShadow = true
        mesh.frustumCulled = false
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.count = 0
        mesh.setColorAt(0, new T.Color())
        mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
        const attrs = mesh.geometry.attributes
        const mask = (attrs.treeMask ?? attrs.thinning ?? attrs.growth) as T.InstancedBufferAttribute | undefined
        rows.set(mesh, {
          order: [],
          previous: [],
          values: new Float32Array(mask?.array.length ?? 0),
          part, tint, mask,
        })
        meshes.push(mesh)
        scene.add(mesh)
      }
      const adorned = parts.filter((s) => s.bloom || s.willow)
      const tips: T.InstancedMesh[] = []
      if (adorned.length) {
        const bands = sprays(leaf, id === 4, autumn && (!budget || id === 4), budget?.lite ? 0.45 : budget ? 0.72 : 1, autumn)
        for (const g of bands) {
          const part = new T.InstancedMesh(g, id === 4 ? willowLeaves : flowers, adorned.length)
          part.name = (id === 4 ? 'willow-strands' : 'blossom-shoots-' + id) + (tips.length ? '-inner' : '')
          if (autumn)
            g.setAttribute('growth', new T.InstancedBufferAttribute(new Float32Array(adorned.length), 1).setUsage(T.DynamicDrawUsage))
          register(part, 6 + tips.length, 'bud')
          tips.push(part)
        }
      }
      const spread = species % 2 === 0 ? 1.19 : 1.08
      const blades =
        folded && !budget?.lite && id !== 4
          ? new T.InstancedMesh(leafTips(leaf, spread, id, parts.length), folded, parts.length)
          : undefined
      if (blades) {
        blades.name = 'shoot-tips-' + id
        blades.renderOrder = 8
        blades.geometry.computeBoundingBox()
        blades.geometry.boundingBox!.expandByScalar(0.032)
        register(blades, 8, 'leaf')
      }
      const levels = [0, 1, 2].map((level) => {
        const sticks = autumn && level ? lightStem(wood, level === 2) : wood.clone()
        // EZ-Tree emits branches breadth first. Omit the finest twigs at distance.
        if (autumn) {
          if (!level) smoothLeader(sticks)
          sticks.setAttribute(
            'thinning',
            new T.InstancedBufferAttribute(new Float32Array(parts.length * 2), 2).setUsage(
              T.DynamicDrawUsage,
            ),
          )
          sticks.computeBoundingBox()
          // Trunk bend, taper and wind all stay inside this margin.
          sticks.boundingBox!.expandByScalar(0.032)
        } else sticks.setDrawRange(0, [Infinity, 2484, 534][level])
        const leaves = mat[autumn ? 0 : (species % 2) * 3 + level]
        const pair = [
          new T.InstancedMesh(sticks, bark, parts.length),
          new T.InstancedMesh(
            shoots(leaf, level, id === 4, exposure, id === 4 ? 2 : id === 5 ? 3 : species % 2),
            leaves,
            parts.length,
          ),
        ]
        if (barkDepth) pair[0].customDepthMaterial = barkDepth
        if (autumn && level !== 1) {
          const crown = pair[1].geometry
          pair.push(new T.InstancedMesh(shelteredShoots(crown, level === 2), leaves, parts.length))
        }
        const depth = leafDepth(wind, autumn, leaves.map)
        for (let i = pair.length - 1; i >= 0; i--) {
          const mesh = pair[i]
          if (i) {
            // Fill depth with the outer leaves before the sheltered ones.
            if (autumn) mesh.renderOrder = 7 + level * 0.2 + (i === 2 ? 0.1 : 0)
            mesh.customDepthMaterial = depth
            mesh.geometry.setAttribute(
              'treeMask',
              new T.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4).setUsage(T.DynamicDrawUsage),
            )
          }
          mesh.name = (i ? 'foliage' : 'bark') + '-' + id + (i === 2 ? '-inner' : '') + '-lod' + level
          mesh.castShadow = true
          register(mesh, level * 2 + Math.min(i, 1), i ? 'leaf' : 'bark')
        }
        return pair
      })
      const instances = parts.map((site) => {
        // M21. Mature street trees meet above the pavement. Preserve
        // trunk clearance and the surveyed spacing between tree pits.
        const { x, z, angle, index } = site
        const ax = Math.abs(x)
        // A15–17. The broad dark row facing the square sits opposite the
        // more upright golden trees at the curb of the entry gardens.
        const belt = maps.facades && z >= 85 && z <= 89 && ax >= 10 && ax <= 54
        const cross = maps.facades && z > 100 && z < 105 && ax >= 11 && ax < 51
        const side =
          maps.facades &&
          z >= 105 &&
          z <= 157 &&
          ax < 74 &&
          (ax < 15 || Math.abs(ax - (60 - 0.61818 * (z - 110))) < 16)
        const gate = maps.facades && z > 170 && z < 177 && ax < 58
        const sample = 0.5 + 0.5 * Math.sin(7.621 * x + 21.332 * z)
        const compact = maps.facades && ax === 27 && z === 125
        let h = compact
          ? 5.02
          : Math.max(site.h, belt ? 9.24 + 1.45 * sample : side || gate || cross ? 8.37 + 1.6 * sample : 0)

        let width = site.avenue
          ? Math.min(11.7, site.width * 1.32)
          : compact
            ? 4.36
            : belt
              ? 9.21 + 1.69 * sample
              : gate || cross
                ? 7.91 + 1.4 * sample
                : side
                  ? 6.8 + 1.46 * sample
                  : site.width
        // The pergola row is more mature at the south end in A17. Preserve
        // the trunks, the open central steps and the gaps at the crossings.
        const gardenRow = maps.facades && Math.abs(ax - 36.4) < 1 && z >= 42 && z <= 82
        if (gardenRow) {
          const mature = T.MathUtils.smoothstep(z, 40, 78)
          h = Math.max(h, 7.68 + 1.91 * sample + 1.39 * mature)
          width = Math.max(width, 7.44 + 1.33 * sample + 0.96 * mature)
        }
        // B06, A18. The riparian trees overlap above the footpaths.
        // Grow the crowns without moving stems onto the bridge or the island.
        const shore = maps.facades && !site.willow && !site.bloom && x < -64 && x > -138 && z > -87 && z < 33
        if (shore) {
          const edge = T.MathUtils.smoothstep(Math.min(-64 - x, 138 + x, z + 87, 33 - z), 0, 7)
          const high = x > -78 || z > -15
          const mature = Math.max(h, (high ? 9.25 : 8.31) + 2.91 * sample)
          h = T.MathUtils.lerp(h, mature, edge)
          width = T.MathUtils.lerp(width, Math.max(width, 8.82 + 3.06 * sample), edge)
          const trim = () => !!(trail && clearance?.isPointInStroke(trail, x, z))
          if (survey ? survey('trail', x, z, trim) : trim()) {
            width = Math.min(width, 5.32 + 2.28 * sample)
            h = Math.min(h, 6.84 + 2.37 * sample)
          }
        }
        // Keep branches off the metal roof and the two tapering ends
        // of the history wall. The tree and its lighting proxy share size.
        if (maps.facades && x > -108 && x < -81 && z > 19 && z < 54) {
          const besideWall = x > -93 && z > 21 && z < 48
          width = Math.min(width, (besideWall ? 3.45 : 4.7) + sample * 1.18)
          h = Math.min(h, (besideWall ? 4.1 : 5.97) + sample * 1.63)
        }
        if (id === 5) {
          h = 9.44 + sample * 2.27
          width = 4.27 + sample * 0.87
        }
        const boulevard = autumn && Math.abs(ax - 8.85) < 0.1 && z < -100
        if (boulevard) {
          h = Math.max(h, 7.33 + 1.56 * sample)
          width = Math.max(width, 6.02 + 0.97 * sample)
        }
        const bloom = site.bloom ? new T.Color(site.bloom) : undefined
        const matrix = new T.Matrix4()
          .makeRotationY(site.form?.azimuth ?? angle)
          .scale(new T.Vector3(width, h, width * (0.91 + 0.12 * Math.sin(x))))
          .setPosition(x, 0, z)
        // The courtyard tree in M05/M56 leans across the tall sash. The tree
        // meshes have unit height. Shear wood, sprays and shadows together,
        // leaving the root and the walking clearance at ground level intact.
        if (site.form) matrix.elements[4] += site.form.leanX
        else if (autumn) {
          // Trunks lean towards gaps in their row. Shift all attached
          // shoots and flowers by exactly the same amount as the leader.
          const lean = (site.treePit || site.avenue ? 0.021 : 0.058) * Math.min(width, h)
          matrix.elements[4] += lean * Math.sin(4.617 * z - 1.659 * x)
          matrix.elements[6] += lean * Math.sin(8.32 * x + 2.749 * z)
        }
        const gold = 0.15 * Math.sin(index * 1.81 + x)
        const tone = new T.Color(0.86 + gold, 0.86 + 0.08 * Math.cos(z), 0.72 - gold)
        // The deciduous belt alongside the academic court is turning
        // yellow in A15–18. Preserve variations within a single avenue.
        const court = z > 36 && z < 88 && Math.abs(x) > 33 && Math.abs(x) < 50
        const lake = x < -64 && x > -155 && z > -91 && z < 41
        if (maps.facades && (court || lake)) {
          const mix = 0.5 + 0.5 * Math.sin(x * 74.18 + z * 33.6)
          if (court || mix > 0.57) tone.multiply(new T.Color(1.65 + mix * 1.63, 1.02 + mix * 0.18, 0.46))
        }
        if (gardenRow && (x > 0 || z < 59))
          tone.setRGB(3.78 + 2.42 * sample, 1.49 + 0.34 * sample, 0.29)
        if (shore && tone.r < 1.38) tone.multiply(new T.Color(0.56, 0.82, 1.05))
        if (site.willow) tone.setRGB(1.12, 1.18, 0.53)
        if (belt) tone.setRGB(0.76 + 0.19 * sample, 0.91 + 0.18 * sample, 0.84)
        if (gate) tone.setRGB(0.49 + 0.17 * sample, 0.798 + 0.15 * sample, 0.92)
        if (compact || side || (cross && sample > 0.45))
          tone.setRGB(1.59 + sample * 2.38, 1.03 + 0.26 * sample, 0.29 + sample * 0.098)
        if (maps.facades && ax < 24 && z > 99 && z < 154)
          tone.setRGB(1.22 + 0.69 * sample, 1.38 + 0.29 * sample, 0.64)
        if (autumn && !bloom && !site.willow) {
          // Mature green, yellow-green and ochre crowns share a cooler
          // interior. Vary whole groups rather than randomizing every leaf.
          const season = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.21 + sample * 2.37)
          if (tone.r < 1.2) tone.multiply(new T.Color(0.94 + season * 0.77, 1.04 + 0.19 * sample, 1.21 - 0.37 * season))
          if (boulevard || (x < -11 && x > -85 && Math.abs(z + 154) < 1))
            tone.setRGB(1.23 + 2.04 * season, 1.14 + 0.21 * sample, 0.61 - 0.27 * season)
          if (id === 5) tone.setRGB(0.75 + 0.16 * sample, 1.03 + 0.15 * sample, 0.98)
        }
        if (bloom && autumn) tone.setRGB(0.97 + 0.32 * sample, 0.93 + 0.18 * sample, 0.66)
        if (bloom) tone.multiplyScalar(0.81)
        if (!autumn && bloom && bloom.g < 0.045) tone.setRGB(1.52, 0.215, 0.496)
        const lean = (site.form?.leanX ?? 0) * 0.5
        return {
          site: { ...site, width, h },
          matrix,
          tone,
          bloom,
          range: 1 + 0.1 * Math.sin(x * 17 + z),
          distanceSq: 0,
          centre: new T.Vector3(x + lean, h * 0.5, z),
          radius: Math.hypot(h * 0.52, width * 0.64 + Math.abs(lean)),
          margin: width * 0.86 + Math.abs(lean) * 2 + 1,
          size: T.MathUtils.clamp(Math.sqrt(h * width) / 8, 0.76, 1.34),
          bounds: [],
        }
      })
      if (autumn) projections.push(sunTrees(scene, levels, instances, spread))
      batches.push({ sites: instances, levels, tips, blades, spread, meshes })
    }
  }
  // The landscape belt on the opposite shore used to be a row of
  // solid icosahedra. Reuse the distant leaf atlas on branching crowns.
  // Only the low trunk and coarse shoots participate at this range.
  function outerBelt(scene: T.Scene, eye: T.Vector4) {
    const mesh = scene.getObjectByName('distant-trees')
    if (!(mesh instanceof T.InstancedMesh)) return
    const leaf = shoots((model.getObjectByName('leaf1') as T.Mesh).geometry, 2, false)
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh.geometry = leaf
    const mat = new T.MeshLambertMaterial({
      map: maps.branches,
      alphaTest: 0.29,
      alphaToCoverage: true,
      side: T.DoubleSide,
      vertexColors: true,
    })
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <alphatest_fragment>',
          `
          // Alpha differences in a 2x2 pixel quad depend on whether its
          // edge falls on an odd or even screen column. Use the projected
          // texel footprint instead. Keep the hook for vehicle occlusion.
          #if defined(ALPHA_TO_COVERAGE) && defined(USE_ALPHATEST) && defined(USE_MAP)
            vec2 footprint=fwidth(vMapUv)*vec2(textureSize(map,0));
            float feather=mix(.19,.41,smoothstep(.75,9.,length(footprint)));
            diffuseColor.a=smoothstep(alphaTest,alphaTest+feather,diffuseColor.a);
            if(diffuseColor.a==0.)discard;
            #undef USE_ALPHATEST
          #endif
          #include <alphatest_fragment>
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        normal=normalize(normal*faceDirection+mat3(viewMatrix)*vec3(0.,.51,0.));
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,1.,.53)*diffuseColor.g,.44);
      `,
        )
    }
    if (autumn) crownCards(leaf, mat, eye, 192)
    mesh.material = mat
    const wood = new T.CylinderGeometry(0.013, 0.025, 0.62, 5, 1, true).translate(0, 0.31, 0)
    const stems = new T.InstancedMesh(wood, new T.MeshLambertMaterial({ color: '#6c5b4e' }), mesh.count)
    const pos = new T.Vector3(),
      scale = new T.Vector3(),
      rot = new T.Quaternion(),
      matrix = new T.Matrix4(),
      color = new T.Color()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      matrix.decompose(pos, rot, scale)
      const r = scale.z
      pos.y -= 0.81 * r
      const west = pos.x < -193 && pos.x > -209 && pos.z > -169 && pos.z < 59
      scale.set(scale.x * (west ? 2.29 : 1.96), scale.y + 0.86 * r, scale.z * (west ? 2.36 : 2.01))
      matrix.compose(pos, rot, scale)
      mesh.setMatrixAt(i, matrix)
      stems.setMatrixAt(i, matrix)
      mesh.getColorAt(i, color)
      mesh.setColorAt(i, color.multiplyScalar(2.63).addScalar(0.36))
    }
    mesh.computeBoundingSphere()
    stems.name = 'distant-trunks'
    scene.add(stems)
  }
  const sphere = new T.Sphere(),
    frustum = new T.Frustum(),
    pv = new T.Matrix4()
  const brown = autumn ? new T.Color(0.78, 0.747, 0.66) : new T.Color(0.68, 0.65, 0.57)
  const lastOrder = new T.Vector3(Infinity, Infinity, Infinity)
  // The coarse tree sphere includes empty space below a crown and above
  // the trunk. Test each part separately. Pack the narrower view first,
  // so both cameras share one upload and the smaller pass draws a prefix.
  let directFirst = false
  function slot(
    mesh: T.InstancedMesh,
    item: Tree,
    cull: boolean,
    mirror?: T.Frustum | null,
  ) {
    // World transforms and the wind envelope are immutable. Only build
    // a part's bounds the first time it reaches this detail level.
    const { order, part, mask } = rows.get(mesh)!
    const box = cull ? (item.bounds[part] ??= mesh.geometry.boundingBox!.clone().applyMatrix4(item.matrix)) : null
    const first = directFirst ? frustum : mirror
    const second = directFirst ? mirror : frustum
    const inPrefix = autumn && first && (!box || first.intersectsBox(box))
    if (box && !inPrefix && !second?.intersectsBox(box)) return -1
    const end = mesh.count++
    const row = inPrefix ? mesh.userData.mirrorCount++ : end
    if (row !== end) {
      order[end] = order[row]
      mask?.copyAt(end, mask, row)
    }
    order[row] = item
    return row
  }
  // An individual tree never changes its transform or pigment. Moving
  // the camera changes its slot and the continuous growth masks only.
  // Compare after packing both cameras, before limiting the shorter draw.
  function commit(mesh: T.InstancedMesh) {
    const { order, previous, values, tint, mask } = rows.get(mesh)!
    let first = mesh.count, end = 0
    for (let i = 0; i < mesh.count; i++) {
      const tree = order[i]
      if (tree === previous[i]) continue
      previous[i] = tree
      mesh.setMatrixAt(i, tree.matrix)
      mesh.setColorAt(i, tint === 'bark' ? brown : tint === 'bud' ? tree.bloom ?? willowTint : tree.tone)
      first = Math.min(first, i)
      end = i + 1
    }
    if (end) {
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attribute.addUpdateRange(first * attribute.itemSize, (end - first) * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
    if (mask) {
      // Most distant rows stay fully grown. Compare the packed floats
      // (including both views), not the unrounded JS coverage factors.
      const data = mask.array
      const count = mesh.count * mask.itemSize
      let lo = 0, hi = count
      while (lo < count && values[lo] === data[lo]) lo++
      if (lo < count) {
        while (values[hi - 1] === data[hi - 1]) hi--
        values.set(data.subarray(lo, hi), lo)
        mask.addUpdateRange(lo, hi - lo)
        mask.needsUpdate = true
      }
    }
  }
  let near = false,
    close = false
  function cast(sun: T.DirectionalLight, time: number) {
    sun.updateWorldMatrix(true, false)
    sun.target.updateWorldMatrix(true, false)
    sun.shadow.updateMatrices(sun)
    wind.value = time
    for (const batch of projections) batch.project(sun.shadow.getFrustum())
  }
  function restore() {
    for (const batch of projections) batch.restore()
  }
  type TreeView = {
    skipTree?: ReturnType<typeof import('./visibility').walkVisibility>['skipTree']
    mirror?: T.Frustum | null
    sort?: boolean
    profile?: RenderProfile
    lens?: number
    aperture?: T.Frustum
  }
  function update(camera: T.PerspectiveCamera, time: number, height?: number, view: TreeView = {}) {
    const { skipTree, mirror, sort = true, profile = 'quality', lens = camera.projectionMatrix.elements[5], aperture } = view
    const focal = autumn && height ? detailScale(lens, height) * (budget?.lite ? 0.68 : budget ? 0.86 : 1) : 1
    // Projected diameters of the third-generation twigs become subpixel
    // well before their leaf clusters. Use independent rings, tied to
    // the unjittered display lens, never to a fluctuating frame time.
    const { crown, wood } = detailRings[profile]
    wind.value = time

    near = close = false
    camera.updateMatrixWorld()
    if (aperture) frustum.copy(aperture)
    else frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    // Once the horizon leaves the top of the image most foliage belongs
    // to the reflection. Avoid drawing the entire far bank a second time.
    directFirst =
      autumn &&
      !!mirror &&
      !!skipTree &&
      camera.matrixWorld.elements[9] * camera.projectionMatrix.elements[5] > camera.matrixWorld.elements[5]
    // A shaded foreground sample can reject leaves behind it. Keep the
    // same order when panning, reflecting or refreshing the shadow map.
    const order = sort && autumn && skipTree && lastOrder.distanceToSquared(camera.position) > 4
    if (order) lastOrder.copy(camera.position)
    const thinCoarse = autumn && profile !== 'quality'
    for (const { sites, levels, tips, blades, spread, meshes } of batches) {
      if (autumn) {
        const [, shell, inner] = levels[2]
        shell.geometry.setDrawRange(0, thinCoarse ? inner.geometry.drawRange.start : Infinity)
      }
      if (order) {
        for (const item of sites)
          item.distanceSq = (item.site.x - camera.position.x) ** 2 + (item.site.z - camera.position.z) ** 2
        sites.sort((a, b) => a.distanceSq - b.distanceSq)
      }
      for (const mesh of meshes) {
        mesh.count = 0
        mesh.userData.mirrorCount = autumn && mirror ? 0 : undefined
      }
      for (const item of sites) {
        const { site, range, bloom } = item
        sphere.set(item.centre, item.radius)
        const visible = frustum.intersectsSphere(sphere)
        const d = sphere.center.distanceTo(camera.position) / range
        // A downward view can see only the far bank's reflection. Keep
        // those trees even on shadow refreshes when skipTree is disabled.
        // An off-axis lens requests the full mirror with a null frustum.
        const inView = visible || (autumn && (mirror === null || mirror?.intersectsSphere(sphere)))
        if (!inView && (autumn || d > 28)) continue
        if (visible && d < 42) near = true
        if (skipTree?.(visible, site.x, site.z, item.margin, site.h * 1.25 + 1)) continue
        if (visible && d < 14) close = true
        const r = d / (item.size * focal)
        // Fade the finest sprays before they become subpixel. Keep the
        // transitions wide enough to transfer area between generations.
        const first = T.MathUtils.smoothstep(r, crown[0], crown[1])
        const second = T.MathUtils.smoothstep(r, crown[2], crown[3])
        const twigs = wood === crown ? first : T.MathUtils.smoothstep(r, wood[0], wood[1])
        const limbs = wood === crown ? second : T.MathUtils.smoothstep(r, wood[2], wood[3])
        const level = autumn ? (twigs < 1 ? 0 : limbs < 1 ? 1 : 2) : d < 53 ? 0 : d < 132 ? 1 : 2
        const trunk = levels[level][0]
        const cull = autumn && mirror !== null && !site.form
        const thinning = trunk.geometry.getAttribute('thinning') as T.InstancedBufferAttribute
        const i = slot(trunk, item, cull, mirror)
        if (i >= 0 && autumn) thinning.setXY(i, twigs, limbs)
        const grow = (part: T.InstancedMesh, area: number) => {
          if (area <= 0) return
          const k = slot(part, item, cull, mirror)
          if (k >= 0 && autumn) part.geometry.attributes.growth.setX(k, Math.sqrt(area))
        }
        let accent = 0
        if (tips.length && (site.willow || bloom) && inView) {
          if (autumn) {
            // Keep the strand and its last leaf. The intervening blades
            // and small blossoms fold individually into their attachment.
            const thin = site.willow ? T.MathUtils.smoothstep(r, 13, 31) : T.MathUtils.smoothstep(r, 10, 24)
            const far = site.willow ? T.MathUtils.smoothstep(r, 63, 98) : T.MathUtils.smoothstep(r, 33, 54)
            grow(tips[1], 1 - thin)
            grow(tips[0], (1 + 1.24 * thin) * (1 - far))
            if (bloom) accent = 0.064 + 0.043 * thin + 0.117 * far
          } else {
            if (d < (site.willow ? 111 : 65)) grow(tips[0], 1)
            if (bloom) accent = 0.064 + 0.16 * T.MathUtils.smoothstep(d, 22, 56)
          }
        }
        if (blades && inView && !site.form && r < 12)
          grow(blades, (1 - T.MathUtils.smoothstep(r, 5.4, 12)) ** 2)
        const add = (lod: number, coverage: number, layer = 1) => {
          const leaves = levels[lod][layer]
          const mask = leaves.geometry.getAttribute('treeMask') as T.InstancedBufferAttribute
          const row = slot(leaves, item, cull, mirror)
          if (row < 0) return
          mask.setXYZW(
            row,
            (bloom?.r ?? 0) * accent,
            (bloom?.g ?? 0) * accent,
            (bloom?.b ?? 0) * accent,
            site.form ? coverage * site.form.coverage : coverage,
          )
        }
        if (autumn) {
          // Transfer projected area. Three tips shrink as the fourth
          // takes on their projected area. Larger trees keep detail longer.
          // Clumping causes overlap, so a literal fourfold increase would
          // inflate the visual silhouette. Calibrated in forest/range.cjs.
          const base = spread
          const inner = T.MathUtils.smoothstep(r, 14, crown[1] * 0.58)
          if (inner < 1) add(0, base * Math.sqrt(1 - inner), 2)
          if (first < 1) add(0, base * Math.sqrt(1 - first))
          const middle = 1 + 0.48 * (first + 2 * inner)
          if (second < 1) add(1, base * Math.sqrt(middle * (1 - second)))
          const distant = thinCoarse ? T.MathUtils.smoothstep(r, 114, 186) : 0
          const coarse = base * Math.sqrt(middle * (1 + (spread > 1.1 ? 1.68 : 1.4) * second))
          if (thinCoarse && distant < 1) add(2, coarse * Math.sqrt(1 - distant), 2)
          add(2, coarse * Math.sqrt(1 + 0.68 * distant))
        } else if ((d > 47 && d < 59) || (d > 121 && d < 143)) {
          const low = d < 80 ? 0 : 1
          const mix = low === 0 ? T.MathUtils.smoothstep(d, 47, 59) : T.MathUtils.smoothstep(d, 121, 143)
          if (mix < 1) add(low, 1 - mix)
          if (mix > 0) add(low + 1, -mix)
        } else add(level, 1)
      }
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0
        if (!mesh.visible) continue
        commit(mesh)
        if (directFirst) {
          const total = mesh.count
          mesh.count = mesh.userData.mirrorCount
          mesh.userData.mirrorCount = total
        }
      }
    }
  }
  return {
    plant,
    cast,
    restore,
    wind,
    outerBelt,
    update,
    near: () => near,
    close: () => close,
    sites: () => batches.flatMap(b => b.sites.map(v => v.site)),
  }
}
