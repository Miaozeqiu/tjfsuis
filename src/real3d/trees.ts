import * as T from 'three'
import { stepPath } from '../campus/lakeWalk'
import { breeze, droop, sprayMaterial, sprays } from './sprays'
import type { TreeSite } from '../binhai3d/scenery'

// Thin the same EZ-Tree shoots at each range. They retain their attachment
// points and crown normals, including when viewed from above.
function shoots(source: T.BufferGeometry, level: number, willow: boolean, nested = false) {
  const stride = nested ? 4 ** level : [1, 7, 37][level],
    scale = nested ? 1 : [1, 1.97, 3.75][level]
  const anchors: number[] = [],
    positions: number[] = [],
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
      // The photographed spray grows along the centre of the UV rectangle.
      // Keep that rib fixed. Roll the two sides back and twist the tip so a
      // grazing view still sees leaf area. The shadow pass shares this mesh.
      across.fromBufferAttribute(p, j + 2).sub(base)
      tip.fromBufferAttribute(p, j).lerp(pos.fromBufferAttribute(p, j + 3), 0.5)
      along.subVectors(tip, base)
      base.lerp(tip, 0.5)
      crown.fromBufferAttribute(normal, j)
      plane.crossVectors(across, along).normalize()
      if (plane.dot(crown) < 0) plane.negate()
      const radius = across.length()
      across.normalize()
      const rank = ((j / 4) * 0.61803398875) % 1
      const roll = 0.32 + 0.47 * rank,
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
          const reach = radius * side
          pos
            .copy(base)
            .addScaledVector(along, end - 0.5)
            .addScaledVector(across, reach * Math.cos(angle))
            .addScaledVector(plane, arch * curve - reach * Math.sin(angle))
          if (willow) pos.y -= droop(pos.x, pos.z)
          bent
            .copy(crown)
            .lerp(plane, 0.23)
            .addScaledVector(along, ((end - 0.5) * 0.69) / along.length())
            .addScaledVector(across, 0.73 * Math.sin(angle))
            .normalize()
          anchors.push(base.x, anchorY, base.z, rank)
          positions.push(pos.x, pos.y, pos.z)
          normals.push(bent.x, bent.y, bent.z)
          colors.push(color.getX(j), color.getY(j), color.getZ(j))
          uv.push(0.5 + side * (twist < 0 ? -0.5 : 0.5), end)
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
  for (const [name, arr] of Object.entries({ position: positions, normal: normals, uv, color: colors }))
    g.setAttribute(name, new T.Float32BufferAttribute(arr, name === 'uv' ? 2 : 3))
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
function leafDepth(wind: T.IUniform<number>, nested: boolean, map: T.Texture | null) {
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5 })
  depth.customProgramCacheKey = () => 'foliage-depth-' + nested
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.vertexShader =
      'attribute vec4 twig,treeMask; uniform float leafTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ${nested ? scaleShoot + shootWind : breeze}
      ${nested ? '' : transition}
    `,
      )
  }
  return depth
}

function leafMaterial(map: T.Texture, level: number, wind: T.IUniform<number>, autumn: boolean) {
  const material = autumn
    ? new T.MeshPhysicalMaterial({ roughness: 0.88, specularIntensity: 0.09 })
    : new T.MeshStandardMaterial({ roughness: 0.79 })
  material.setValues({
    map,
    alphaTest: autumn ? 0.3 : level ? 0.31 : 0.36,
    vertexColors: true,
    side: T.DoubleSide,
    alphaToCoverage: true,
    envMapIntensity: 0.3,
  })
  material.customProgramCacheKey = () => 'leaves-' + level + '-' + autumn
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind

    shader.vertexShader =
      'attribute vec4 twig,treeMask; uniform float leafTime; varying float shootLight; varying vec4 leafMask;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ${autumn ? scaleShoot + shootWind : breeze}
      vec3 normalW=normalize(mat3(instanceMatrix)*normal);
      leafMask=treeMask;
      ${autumn ? '' : 'transformed.y+=.0023*sin(leafTime*3.1+phase+position.x*26.)*uv.y;' + transition}
      shootLight=.35+.65*max(0.,normalW.y);
      ${
        autumn
          ? `
      // Work in the unscaled crown rather than screen space. A branch close
      // to the centre is screened by more leaves than an exposed treetop.
      vec3 localCrown=(twig.xyz-vec3(0.,.636,0.))*vec3(2.07,2.55,2.07);
      float shell=smoothstep(.16,.97,dot(localCrown,localCrown));
      float upper=smoothstep(.31,.93,twig.y);
      shootLight*=.68+.20*shell+.19*upper;
      // The same branch retains its autumn colour across all three LODs.
      float flush=upper*.57+.43*shell;
      float deciduous=smoothstep(.95,2.1,instanceColor.r/max(.05,instanceColor.g));
      vColor.rgb*=mix(vec3(.82,.93,.95),vec3(1.24,1.09,.82),flush)*(.89+.14*shell);
      vColor.rgb*=mix(vec3(1.),mix(vec3(.66,.86,.98),vec3(1.47,1.21,.64),flush),deciduous);
      `
          : ''
      }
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
          level && !autumn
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
        ${
          autumn
            ? `
        // Soften the baked illumination in the photographs before applying
        // the live sun. Retain the dark veins and the pigment of autumn leaves.
        vec3 leaf=diffuseColor.rgb;
        float value=dot(leaf,vec3(.24,.66,.10));
        float gold=smoothstep(1.02,1.8,vColor.r/max(.05,vColor.g));
        leaf=mix(vec3(value),leaf,mix(.74,.89,gold));
        leaf*=mix(vec3(1.08,.89,.76),vec3(1.,.96,.86),gold);
        diffuseColor.rgb=leaf*(.89+.31*shootLight)/(1.+1.36*value);
        `
            : 'diffuseColor.rgb*=.73+.41*shootLight;'
        }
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
            ${
              autumn
                ? `
            // Fade slivers when a nearby spray turns nearly edge-on.
            // Use the geometric plane here, not the smoothed crown normal.
            vec3 face=cross(dFdx(vViewPosition),dFdy(vViewPosition));
            float facing=abs(dot(normalize(face),normalize(vViewPosition)));
            diffuseColor.a*=mix(smoothstep(.025,.23,facing),1.,smoothstep(5.,16.,length(vViewPosition)));
            float blur=smoothstep(18.,242.,length(footprint));
            float cut=alphaTest-blur*.181;
            diffuseColor.a=smoothstep(cut,cut+feather-.147*blur,diffuseColor.a);
            // Metal dithers fractional coverage on alternating pixels. Bias
            // towards 4x sample levels, retaining a continuous residual so
            // single-sample render targets keep the original half-alpha edge.
            float coverage=.25*floor(4.*diffuseColor.a+.5);
            diffuseColor.a=mix(coverage,diffuseColor.a,.16);
            `
                : 'diffuseColor.a=smoothstep(alphaTest,alphaTest+feather,diffuseColor.a);'
            }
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
          ${
            autumn
              ? `
          // A16 and A18. The outer, sunlit shoots have turned first.
          // The lower green canopy receives mostly blue skylight.
          float amber=smoothstep(.82,1.39,vColor.r/max(.05,vColor.g));
          reflectedLight.directDiffuse*=mix(vec3(.78,.84,.78),vec3(1.,.92,.72),amber);
          irradiance*=mix(vec3(.92,.95,1.08),vec3(.98,1.,.87),amber);
          // The south row faces a broad pale square. Diffuse return reaches
          // below the crown even when the low sun is occluded by other trees.
          vec3 treePoint=cameraPosition-vViewPosition*mat3(viewMatrix);
          float courtLight=(1.-smoothstep(3.,10.,abs(treePoint.z-87.)))*
            (1.-smoothstep(49.,61.,abs(treePoint.x)))*smoothstep(0.,3.,treePoint.y);
          irradiance+=vec3(1.06,.97,.81)*courtLight*(1.32-.62*shootLight);
          `
              : ''
          }
          float back=max(0.,-dot(normal,directLight.direction));
          float forward=pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.);
          ${
            autumn
              ? `
          // Thin leaves transmit filtered sunlight from behind. Do not add a
          // second sun lobe to the lit side or light occluded branch tips.
          float scatter=(.099+.192*forward)*back*(.37+.72*shootLight);
          scatter*=1.+.43*amber;
          `
              : 'float scatter=(.046+.34*forward)*(.23+.84*back)*shootLight;'
          }
          reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(1.07,1.,.54)*scatter;
        #endif
     `,
        )
  }
  return material
}

// Projected scale relative to a 720p / 44 degree reference lens. Take the
// actual matrix so a zoom and an off-axis window reflection both work.
function detailScale(view: T.PerspectiveCamera, height: number) {
  return T.MathUtils.clamp(
    (height * view.projectionMatrix.elements[5] * Math.tan((22 * Math.PI) / 180)) / 720,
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
  for (let i = 0; i < p.count; ) {
    // The UV seam duplicates the first vertex at u=1.
    let end = i
    centre.set(0, 0, 0)
    while (end < p.count && uv.getX(end) < 0.999) centre.add(v.fromBufferAttribute(p, end++))
    if (end === i || end === p.count) throw Error('Invalid tree ring')
    centre.divideScalar(end - i)
    const tier = i < primary ? 0 : i < secondary ? 1 : 2
    for (; i <= end; i++) axes.setXYZW(i, centre.x, centre.y, centre.z, tier)
  }
  return axes
}
const axisHeader = 'attribute vec4 branchAxis; attribute vec2 thinning;\n'
const taper = `
  float fade=branchAxis.w>1.5?thinning.x:(branchAxis.w>.5?thinning.y:0.);
  transformed=mix(position,branchAxis.xyz,fade);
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

export function photoTrees(model: T.Group, maps: Record<string, T.Texture>, autumn = false) {
  const wind = { value: 0 },
    willowTint = new T.Color(0.144, 0.262, 0.063)
  const batches: {
    sites: { site: TreeSite; matrix: T.Matrix4; tone: T.Color; bloom?: T.Color; range: number }[]
    spread: number
    tips?: T.InstancedMesh
    levels: T.InstancedMesh[][]
  }[] = []
  function plant(scene: T.Scene, sites: TreeSite[]) {
    const trail = autumn ? stepPath() : null
    const clearance = trail ? document.createElement('canvas').getContext('2d') : null
    if (clearance) clearance.lineWidth = 8.15
    const bark = new T.MeshStandardMaterial({
      map: maps.bark,
      normalMap: maps.barkNormal,
      roughness: 0.88,
      envMapIntensity: 0.38,
    })
    bark.normalScale.set(0.63, 0.63)
    const flowers = sprayMaterial(wind),
      willowLeaves = sprayMaterial(wind, true)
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
        float base=1.-smoothstep(.03,.91,stemLocal.y);
        transformed.xz*=1.+base*(.3+.16*sin(5.*atan(position.z,position.x)));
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
        float y=stemLocal.y, grain=texture2D(map,vMapUv*1.37).g;
        float edge=1.34+.027*sin(vMapUv.x*38.)+.078*grain;
        float lime=(1.-smoothstep(edge-.04,edge+.017,y))*smoothstep(.06,.33,y);
        float wet=smoothstep(.11,.69,y);
        diffuseColor.rgb*=mix(vec3(.44,.46,.4),vec3(1.23,1.23,1.26),wet);
        ${maps.facades ? '' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.73,.67),lime*clamp(.28+grain*1.9,.27,.92));'}
      `,
        )
    }
    const mat = [maps.ash, maps.oak].map((map) =>
      (autumn ? [map, map, map] : [map, maps.branches, maps.branches]).map((tex, i) =>
        leafMaterial(tex, i, wind, autumn),
      ),
    )
    for (let id = 0; id < 5; id++) {
      const parts = sites.filter(
        (s) => (s.willow ? 4 : Math.abs(Math.floor(s.x * 73 + s.z * 57 + s.index * 9)) % 4) === id,
      )
      if (!parts.length) continue
      const species = id === 4 ? 2 : id
      const geometry = (key: string) => (model.getObjectByName(key + species) as T.Mesh).geometry
      const wood = geometry('wood').clone()
      const p = wood.attributes.position
      if (id === 4) for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - droop(p.getX(i), p.getZ(i)))
      if (autumn) wood.setAttribute('branchAxis', branchAxes(wood))
      const adorned = parts.filter((s) => s.bloom || s.willow)
      const tips = adorned.length
        ? new T.InstancedMesh(
            sprays(geometry('leaf'), id === 4),
            id === 4 ? willowLeaves : flowers,
            adorned.length,
          )
        : undefined
      if (tips) {
        tips.name = id === 4 ? 'willow-strands' : 'blossom-shoots-' + id
        tips.receiveShadow = true
        tips.frustumCulled = false
        tips.instanceMatrix.setUsage(T.DynamicDrawUsage)
        tips.count = 0
        tips.setColorAt(0, new T.Color())
        tips.userData.plant = true
        scene.add(tips)
      }
      const levels = [0, 1, 2].map((level) => {
        const sticks = wood.clone()
        // EZ-Tree emits branches breadth first. Omit the finest twigs at distance.
        if (autumn) {
          sticks.setAttribute(
            'thinning',
            new T.InstancedBufferAttribute(new Float32Array(parts.length * 2), 2).setUsage(
              T.DynamicDrawUsage,
            ),
          )
          sticks.setDrawRange(0, [Infinity, secondaryEnd, primaryEnd][level])
        } else sticks.setDrawRange(0, [Infinity, 2484, 534][level])
        const pair = [
          new T.InstancedMesh(sticks, bark, parts.length),
          new T.InstancedMesh(
            shoots(geometry('leaf'), level, id === 4, autumn),
            mat[species % 2][level],
            parts.length,
          ),
        ]
        if (barkDepth) pair[0].customDepthMaterial = barkDepth
        pair[1].customDepthMaterial = leafDepth(wind, autumn, mat[species % 2][level].map)
        pair[1].geometry.setAttribute(
          'treeMask',
          new T.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4).setUsage(T.DynamicDrawUsage),
        )
        pair.forEach((mesh, i) => {
          mesh.name = (i ? 'foliage' : 'bark') + '-' + id + '-lod' + level
          mesh.userData.plant = true
          mesh.castShadow = mesh.receiveShadow = true
          mesh.frustumCulled = false
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          mesh.count = 0
          mesh.setColorAt(0, new T.Color())
          scene.add(mesh)
        })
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
          if (trail && clearance?.isPointInStroke(trail, x, z)) {
            width = Math.min(width, 5.32 + 2.28 * sample)
            h = Math.min(h, 6.84 + 2.37 * sample)
          }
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
        if (bloom) tone.multiplyScalar(0.81)
        if (!autumn && bloom && bloom.g < 0.045) tone.setRGB(1.52, 0.215, 0.496)
        return { site: { ...site, width, h }, matrix, tone, bloom, range: 1 + 0.1 * Math.sin(x * 17 + z) }
      })
      batches.push({ sites: instances, levels, tips, spread: species % 2 === 0 ? 1.19 : 1.08 })
    }
  }
  // The landscape belt on the opposite shore used to be a row of
  // solid icosahedra. Reuse the distant leaf atlas on branching crowns.
  // Only the low trunk and coarse shoots participate at this range.
  function outerBelt(scene: T.Scene) {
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
  const brown = new T.Color(0.68, 0.65, 0.57)
  let near = false
  function update(camera: T.PerspectiveCamera, time: number, height?: number,
    skipTree?: ReturnType<typeof import('./visibility').walkVisibility>['skipTree']) {
    const focal = autumn && height ? detailScale(camera, height) : 1
    wind.value = time

    near = false
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { sites, levels, tips, spread } of batches) {
      if (tips) tips.count = 0
      for (const pair of levels) for (const m of pair) m.count = 0
      for (const { site, matrix, tone, range, bloom } of sites) {
        const lean = (site.form?.leanX ?? 0) * 0.5
        sphere.center.set(site.x + lean, site.h * 0.5, site.z)
        sphere.radius = Math.hypot(site.h * 0.52, site.width * 0.64 + Math.abs(lean))
        const visible = frustum.intersectsSphere(sphere)
        const d = sphere.center.distanceTo(camera.position) / range
        // Retain off-screen trees casting shadows into the foreground.
        if (!visible && d > 28) continue
        if (visible && d < 42) near = true
        if (skipTree) {
          const margin = site.width * .86 + Math.abs(lean) * 2 + 1
          if (skipTree(visible, site.x, site.z, margin, site.h * 1.25 + 1)) continue
        }
        const size = T.MathUtils.clamp(Math.sqrt(site.h * site.width) / 8, 0.76, 1.34)
        const r = d / (size * focal)
        const first = T.MathUtils.smoothstep(r, 34, 76)
        const second = T.MathUtils.smoothstep(r, 90, 181)
        const level = autumn ? (first < 1 ? 0 : second < 1 ? 1 : 2) : d < 53 ? 0 : d < 132 ? 1 : 2
        const trunk = levels[level][0]
        const i = trunk.count++
        if (autumn) trunk.geometry.getAttribute('thinning').setXY(i, first, second)
        trunk.setMatrixAt(i, matrix)
        trunk.setColorAt(i, brown)
        if (tips && (site.willow || bloom) && visible && d < (site.willow ? 111 : 65)) {
          tips.setMatrixAt(tips.count, matrix)
          tips.setColorAt(tips.count++, bloom ?? willowTint)
        }
        const accent = bloom ? 0.064 + 0.16 * T.MathUtils.smoothstep(d, 22, 56) : 0
        const add = (lod: number, coverage: number) => {
          const leaves = levels[lod][1],
            row = leaves.count++
          leaves.setMatrixAt(row, matrix)
          leaves.setColorAt(row, tone)
          const mask = leaves.geometry.getAttribute('treeMask')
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
          if (first < 1) add(0, base * Math.sqrt(1 - first))
          const middle = 1 + 1.44 * first
          if (second < 1) add(1, base * Math.sqrt(middle * (1 - second)))
          add(2, base * Math.sqrt(middle * (1 + (spread > 1.1 ? 1.68 : 1.4) * second)))
        } else if ((d > 47 && d < 59) || (d > 121 && d < 143)) {
          const low = d < 80 ? 0 : 1
          const mix = low === 0 ? T.MathUtils.smoothstep(d, 47, 59) : T.MathUtils.smoothstep(d, 121, 143)
          if (mix < 1) add(low, 1 - mix)
          if (mix > 0) add(low + 1, -mix)
        } else add(level, 1)
      }
      if (tips) {
        tips.visible = tips.count > 0
        tips.instanceMatrix.needsUpdate = true
        tips.instanceColor!.needsUpdate = true
      }
      for (const pair of levels)
        for (const mesh of pair) {
          mesh.visible = mesh.count > 0
          if (!mesh.visible) continue
          const mask = mesh.geometry.getAttribute('treeMask') ?? mesh.geometry.getAttribute('thinning')
          if (mask) mask.needsUpdate = true
          mesh.instanceMatrix.needsUpdate = true
          mesh.instanceColor!.needsUpdate = true
        }
    }
  }
  return {
    plant,
    outerBelt,
    update,
    near: () => near,
    sites: () => batches.flatMap((b) => b.sites.map((v) => v.site)),
  }
}
