import * as T from 'three'
import type { TreeSite } from '../binhai3d/scenery'
import { libraryTrees } from '../binhai3d/details'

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

function foliage(maps: Maps, wind: T.IUniform<number>) {
  const mask = { map: maps.leaves, alphaMap: maps.alpha, alphaTest: 0.385, side: T.DoubleSide }
  const leaf = new T.MeshStandardMaterial({
    ...mask,
    alphaToCoverage: true,
    roughness: 0.79,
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
      if (mat === depth) return
      shader.fragmentShader =
        'varying float clusterRank;\n' +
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
            '#include <lights_fragment_begin>',
            `
    #include <lights_fragment_begin>
    #if NUM_DIR_LIGHTS > 0
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.167,.153,.118);
      float through=max(0.,-dot(normal,directLight.direction));
      float forward=pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.);
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.07,1.,.59)*(.048+through*(.24+.32*forward));
    #endif
   `,
          )
    }
  }
  return { leaf, depth }
}

export function libraryGrove(scene: T.Scene, maps: Maps, model: T.Group) {
  const wind = { value: 0 }
  const bark = new T.MeshStandardMaterial({
    map: maps.jacaranda,
    normalMap: maps.jacarandaNormal,
    normalScale: new T.Vector2(0.86, 0.86),
    roughness: 0.92,
    envMapIntensity: 0.35,
  })
  // The street clearance stretches the lower trunk. Recover bark scale
  // with two metre-space projections, fading into the original UVs at forks.
  bark.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: maps.bark }
    shader.uniforms.grainNormal = { value: maps.barkNormal }
    shader.vertexShader =
      'varying vec3 localStem; varying vec3 localAxis;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n localStem=position;localAxis=normal;',
      )
    shader.fragmentShader =
      'varying vec3 localStem; varying vec3 localAxis; uniform mat3 normalMatrix;uniform sampler2D grain;uniform sampler2D grainNormal;\n' +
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
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    vec2 relief=mix(texture2D(grainNormal,stemUV.xy).xy,texture2D(grainNormal,stemUV.zy).xy,w)*2.-1.;
    vec3 bump=vec3(relief.x*(1.-w),relief.y,relief.x*w);
    normal=normalize(normal+.76*lowStem*normalMatrix*bump);
  `,
        )
  }
  const branch = new T.MeshStandardMaterial({
    map: maps.bark,
    color: 0xbaa992,
    roughness: 0.91,
    envMapIntensity: 0.32,
  })
  const { leaf, depth } = foliage(maps, wind)
  const blade = frond()
  const geometry = (name: string) => (model.getObjectByName(name) as T.Mesh).geometry
  const { position, normal, _axis, _exposure } = geometry('sockets').attributes
  const sites: TreeSite[] = []
  // Only four landmark trees. Keep the exact same sockets, stems and shadow
  // geometry all the way to the skyline, including in reflected camera views.
  for (const [i, [x, z, scale, angle]] of libraryTrees.entries()) {
    const inward = new V(-Math.sign(x) * Math.max(0, Math.abs(x) - 40.85), 0, -78.55 - z)
    const cap = (inward.length() - 0.55) / scale
    inward.normalize().applyAxisAngle(new V(0, 1, 0), -angle)
    function prune(p: T.Vector3) {
      const d = p.dot(inward)
      if (d > cap * 0.46)
        p.addScaledVector(inward, cap * 0.46 + cap * 0.54 * Math.tanh((d / cap - 0.46) / 0.54) - d)
      return p
    }
    const p = new V(),
      axis = new V(),
      across = new V(),
      up = new V()
    function wood(name: string, mat: T.Material) {
      const g = geometry(name).clone(),
        v = g.getAttribute('position')
      for (let j = 0; j < v.count; j++) {
        prune(p.fromBufferAttribute(v, j))
        v.setXYZ(j, p.x, p.y, p.z)
      }
      const m = new T.Mesh(g, mat)
      m.castShadow = m.receiveShadow = true
      return m
    }
    const tree = wood('trunk', bark)
    const arms = wood('limbs', branch)
    const crown = new T.InstancedMesh(blade, leaf, position.count)
    const matrix = new T.Matrix4(),
      tint = new T.Color(),
      size = new V()
    for (let k = 0; k < position.count; k++) {
      prune(p.fromBufferAttribute(position, k))
      axis.fromBufferAttribute(_axis, k)
      const l = axis.length() * 0.85
      axis.normalize()
      up.fromBufferAttribute(normal, k).applyAxisAngle(axis, 0.58 * Math.sin(3.724 * k))
      across.crossVectors(axis, up).normalize()
      up.crossVectors(across, axis)
      matrix
        .makeBasis(across, axis, up)
        .scale(size.set(l * 0.89, l, l))
        .setPosition(p)
      crown.setMatrixAt(k, matrix)
      const warm = 0.5 + 0.5 * Math.sin(k * 62.74 + angle)
      tint
        .setRGB(1.01 + 0.41 * warm, 1.15 + 0.16 * warm, 1.17 - 0.27 * warm)
        .multiplyScalar(0.22 + 0.89 * _exposure.getX(k))
      crown.setColorAt(k, tint)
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
    scene.add(tree)
    sites.push({ x, z, h: tree.scale.y * 12.89, width: 10 * scale, angle, index: i, treePit: true })
  }
  return {
    sites,
    update(time: number) {
      wind.value = time
    },
  }
}
