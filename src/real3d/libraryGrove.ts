import type { MobileBudget } from './mobile'
import * as T from 'three'
import type { TreeSite } from '../binhai3d/scenery'
import { libraryTrees } from '../binhai3d/details'
import { groveLod, socketRow } from './groveLod'
import { markLeafDepth } from './treeShade'

type Maps = Record<string, T.Texture>
const V = T.Vector3

// Bent compound leaf. Stay inside the lower UV island of the original
// Jacaranda atlas instead of sampling the neighbouring fronds at the edges.
function frond() {
  const g = new T.BufferGeometry()
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (const [j, [t, w, u, lo, hi]] of [
    [0, 0.035, 0.998, 0.77, 0.84],
    [0.32, 0.213, 0.756, 0.614, 0.963],
    [0.69, 0.28, 0.474, 0.589, 0.997],
    [1, 0.141, 0.227, 0.739, 0.933],
  ].entries()) {
    const i = 2 * j
    for (const s of [-1, 1]) {
      pos.push(s * w, t, 0.16 * t * (1 - t) - 0.087 * t * t + s * 0.045 * t)
      uv.push(u, 1 - (s === -1 ? lo : hi))
    }
    if (j) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function foliage(maps: Maps, wind: T.IUniform<number>, sun: T.IUniform<T.Vector2>) {
  const mask = { map: maps.leaves, alphaMap: maps.alpha, alphaTest: 0.385, side: T.DoubleSide }
  const leaf = new T.MeshStandardMaterial({
    ...mask,
    alphaToCoverage: true,
    normalMap: maps.leavesNormal ?? null,
    normalScale: new T.Vector2(0.83, 0.83),
    roughnessMap: maps.leavesArm ?? null,
    aoMap: maps.leavesArm ?? null,
    roughness: maps.leavesArm ? 1 : 0.79,
    envMapIntensity: 0.24,
  })
  const depth = new T.MeshDepthMaterial({ ...mask, depthPacking: T.RGBADepthPacking })
  const bend = `
    clusterRank=fract(float(gl_InstanceID)*.61803399);
    vec3 socket=(modelMatrix*instanceMatrix[3]).xyz;
    float wave=sin(leafTime*1.46+dot(socket,vec3(.67,.22,.57)));
    transformed.z+=position.y*(.093*wave+.039*sin(leafTime*3.24+socket.y*16.));
 `
  for (const mat of [leaf, depth]) {
    mat.customProgramCacheKey = () => (mat === depth ? 'jacaranda-depth' : 'jacaranda-light')
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.leafTime = wind
      shader.vertexShader =
        'varying float clusterRank;uniform float leafTime;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + bend)
      if (mat === depth) {
        shader.fragmentShader = markLeafDepth(shader.fragmentShader)
        return
      }
      shader.uniforms.canopySun = sun
      shader.fragmentShader =
        'uniform vec2 canopySun; varying float clusterRank;\n' +
        shader.fragmentShader
          .replace(
            '#include <alphamap_fragment>',
            `
    #include <alphamap_fragment>
    // The diffuse atlas has a black matte. Unassociate the filtered texel
    // at a distance and conserve coverage as pinnate leaflets go subpixel.
    float coverage=diffuseColor.a;
    diffuseColor.rgb/=max(.246,coverage);
    float footprint=length(fwidth(vAlphaMapUv)*vec2(textureSize(alphaMap,0)));
    diffuseColor.a=clamp(coverage*(1.+.26*smoothstep(4.,39.,footprint)),0.,1.);
    float distant=smoothstep(53.,435.,footprint);
    // At the coarsest mip every spray samples the same atlas mean.
    // Spread the alpha cutoff across whole sprays using a stable rank,
    // independent of screen position, camera and wind phase.
    diffuseColor.a=mix(diffuseColor.a,coverage*1.45+(clusterRank-.485-.115*smoothstep(360.,970.,footprint))*.52,distant);
   `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,.86,smoothstep(5.,48.,footprint));
          `,
          )
          .replace(
            '#include <lights_fragment_begin>',
            `
    #include <lights_fragment_begin>
    #if NUM_DIR_LIGHTS > 0
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.167,.153,.118);
      float through=max(0.,-dot(normal,directLight.direction));
      float forward=pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.);
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.07,1.,.59)*(.048+through*(.24+.32*forward));
      #ifdef LEAF_TRANSMISSION
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.01,1.,.63)
          *leafFlux*(.046+.053*through+.078*forward);
      #endif
    #endif
   `,
          )
    }
  }
  return { leaf, depth }
}

export function libraryGrove(
  scene: T.Scene,
  maps: Maps,
  model: T.Group,
  sun = { value: new T.Vector2(1, 910) },
  budget?: MobileBudget,
) {
  const wind = { value: 0 }
  const bark = new T.MeshStandardMaterial({
    map: maps.jacaranda,
    normalMap: maps.jacarandaNormal,
    normalScale: new T.Vector2(0.86, 0.86),
    roughnessMap: maps.jacarandaArm ?? null,
    aoMap: maps.jacarandaArm ?? null,
    aoMapIntensity: 0.69,
    roughness: maps.jacarandaArm ? 1 : 0.92,
    envMapIntensity: 0.35,
  })
  // The street clearance stretches the lower trunk. Recover bark scale
  // with two metre-space projections, fading into the original UVs at forks.
  bark.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: maps.bark }
    shader.uniforms.grainNormal = { value: maps.barkNormal }
    shader.uniforms.grainArm = { value: maps.barkArm ?? maps.jacarandaArm }
    shader.vertexShader =
      'varying vec3 localStem; varying vec3 localAxis;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n localStem=position;localAxis=normal;',
      )
    shader.fragmentShader =
      'varying vec3 localStem; varying vec3 localAxis; uniform mat3 normalMatrix;uniform sampler2D grain,grainNormal,grainArm;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    #include <map_fragment>
    vec3 stemUV=localStem*vec3(.78,.72,.78);
    float w=pow(abs(localAxis.x),4.);
    w=w/(w+pow(abs(localAxis.z),4.)+.001);
    vec3 stemLayer=mix(texture2D(grain,stemUV.xy).rgb,texture2D(grain,stemUV.zy).rgb,w);
    float lowStem=1.-smoothstep(2.7,4.87,localStem.y);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.,1.21,1.37),stemLayer*vec3(1.06,1.,.91),.81*lowStem);
    diffuseColor.rgb*=.49+.51*smoothstep(0.,.83,localStem.y);
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          #ifdef USE_ROUGHNESSMAP
            vec2 grainRG=mix(texture2D(grainArm,stemUV.xy).rg,texture2D(grainArm,stemUV.zy).rg,w);
            roughnessFactor=mix(roughnessFactor,grainRG.g,lowStem);
          #endif
        `,
        )
        .replace(
          '#include <aomap_fragment>',
          T.ShaderChunk.aomap_fragment.replace(
            'texture2D( aoMap, vAoMapUv ).r',
            'mix(texture2D(aoMap,vAoMapUv).r,grainRG.r,lowStem)',
          ),
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    vec2 xy=texture2D(grainNormal,stemUV.xy).xy*2.-1.;
    vec2 zy=texture2D(grainNormal,stemUV.zy).xy*2.-1.;
    vec3 bump=mix(vec3(xy,0.),vec3(0.,zy.yx),w);
    vec3 N=normalize(localAxis);
    bump-=N*dot(N,bump);
    vec3 stemNormal=normalize(normalMatrix*(N+.93*bump));
    normal=normalize(mix(normal,stemNormal,.86*lowStem));
  `,
        )
  }
  const branch = new T.MeshStandardMaterial({
    map: maps.limbs ?? maps.bark,
    // Match the branch scan to the cooler trunk, including their different
    // mean ambient occlusion. Keep the measured variation within each map.
    color: maps.limbs ? new T.Color(0.85, 1.03, 1.16) : 0xbaa992,
    normalMap: maps.limbsNormal ?? maps.barkNormal,
    normalScale: new T.Vector2(0.84, 0.84),
    roughnessMap: maps.limbsArm ?? null,
    aoMap: maps.limbsArm ?? null,
    roughness: maps.limbsArm ? 1 : 0.91,
    envMapIntensity: 0.32,
  })
  const { leaf, depth } = foliage(maps, wind, sun)
  for (const mat of [bark, branch, leaf]) mat.userData.grove = true
  const blade = frond()
  const geometry = (name: string) => (model.getObjectByName(name) as T.Mesh).geometry
  const { position, normal, _axis, _exposure } = geometry('sockets').attributes
  const sites: TreeSite[] = []
  const profiles: ReturnType<typeof groveLod>[] = []
  // Use a stable subset of the sockets on phones, including in mirrors and
  // the shadow pass. Broaden each frond to keep the canopy closed.
  const stride = budget?.lite ? 3 : budget ? 2 : 1
  for (const [i, [x, z, scale, angle]] of libraryTrees.entries()) {
    const inward = new V(-Math.sign(x) * Math.max(0, Math.abs(x) - 40.85), 0, -78.55 - z)
    const cap = (inward.length() - 0.55) / scale
    inward.normalize().applyAxisAngle(new V(0, 1, 0), -angle)
    // Along the wall normal, the clearance warp scales a tangent by
    // sech² and a surface normal by its reciprocal. Keep both in the
    // same frame as the branch after the crown is fitted to the wall.
    function prune(p: T.Vector3, n: T.Vector3, tangent?: T.Vector3) {
      const d = p.dot(inward)
      if (d <= cap * 0.46) return
      const w = Math.tanh((d / cap - 0.46) / 0.54)
      p.addScaledVector(inward, cap * 0.46 + cap * 0.54 * w - d)
      const scale = Math.max(0.001, 1 - w * w)
      n.addScaledVector(inward, n.dot(inward) * (1 / scale - 1)).normalize()
      if (tangent) tangent.addScaledVector(inward, tangent.dot(inward) * (scale - 1))
    }
    const p = new V(),
      axis = new V(),
      across = new V(),
      up = new V()
    function wood(name: string, mat: T.Material) {
      // Only the clearance warp and the folded triangle order are local.
      // All four trees use the original bark coordinates, including seams.
      const base = geometry(name)
      const g = new T.BufferGeometry()
      const v = base.attributes.position.clone()
      const n = new T.BufferAttribute(new Int16Array(3 * v.count), 3, true)
      g.setIndex(base.index!.clone())
      g.setAttribute('position', v)
      g.setAttribute('uv', base.attributes.uv)
      for (let j = 0; j < v.count; j++) {
        prune(p.fromBufferAttribute(v, j), up.fromBufferAttribute(base.attributes.normal, j))
        v.setXYZ(j, p.x, p.y, p.z)
        n.setXYZ(j, up.x, up.y, up.z)
      }
      g.setAttribute('normal', n)
      const m = new T.Mesh(g, mat)
      m.castShadow = m.receiveShadow = true
      return m
    }
    const tree = wood('trunk', bark)
    const arms = wood('limbs', branch)
    const crown = new T.InstancedMesh(blade, leaf, Math.ceil(position.count / stride))
    const matrix = new T.Matrix4(),
      tint = new T.Color(),
      size = new V()
    for (let k = 0; k < position.count; k += stride) {
      axis.fromBufferAttribute(_axis, k)
      const l = axis.length() * 0.85 * Math.sqrt(stride)
      prune(p.fromBufferAttribute(position, k), up.fromBufferAttribute(normal, k), axis)
      axis.normalize()
      up.applyAxisAngle(axis, 0.58 * Math.sin(3.724 * k))
      across.crossVectors(axis, up).normalize()
      up.crossVectors(across, axis)
      matrix
        .makeBasis(across, axis, up)
        .scale(size.set(l * 0.89, l, l))
        .setPosition(p)
      const row = socketRow(k / stride, crown.count)
      crown.setMatrixAt(row, matrix)
      const warm = 0.5 + 0.5 * Math.sin(k * 62.74 + angle)
      tint
        .setRGB(1.01 + 0.41 * warm, 1.15 + 0.16 * warm, 1.17 - 0.27 * warm)
        .multiplyScalar(0.22 + 0.89 * _exposure.getX(k))
      crown.setColorAt(row, tint)
    }
    crown.castShadow = crown.receiveShadow = true
    crown.customDepthMaterial = depth
    crown.name = 'library-leaves'
    tree.name = 'library-tree'
    arms.name = 'library-limbs'
    tree.position.set(x, 0.14, z)
    tree.rotation.y = angle
    tree.scale.set(scale, scale * (i % 2 ? 0.925 : 1), scale)
    tree.add(crown, arms)
    profiles.push(groveLod(tree, arms, crown))
    scene.add(tree)
    sites.push({ x, z, h: tree.scale.y * 12.89, width: 10 * scale, angle, index: i, treePit: true })
  }
  return {
    sites,
    full(time: number) {
      wind.value = time
      for (const profile of profiles) profile.full()
    },
    update(time: number, eye: T.Vector4) {
      for (const profile of profiles) profile.update(eye)
      wind.value = time
    },
  }
}
