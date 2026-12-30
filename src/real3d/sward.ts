import * as T from 'three'

// All three levels sample the same patch at a world-space root. Contrast
// between R and G in leafy_grass estimates new growth among dry thatch.
// The scan's mean linear RGB is .32/.236/.106.
export const turfField = `
  float turfNoise(vec2 uv) {
    vec2 cell=floor(uv), f=fract(uv);
    vec4 v=fract(dot(cell,vec2(.1351,.1099))+vec4(0.,.1351,.1099,.245));
    v=fract(v*(v+19.39)*(v+27.91));
    f=f*f*(3.-2.*f);
    vec2 sides=mix(v.xz,v.yw,f.x);
    return mix(sides.x,sides.y,f.y);
  }
  vec2 cutCoord(vec2 p) {
    return mat2(.88295,.46947,-.46947,.88295)*p/2.16+vec2(.31,.66);
  }
  struct Turf {
    vec3 colour;
    float cover;
    float lengthScale;
    float lay;
    float breeze;
  };
  Turf turfPatch(vec2 p,vec3 scan,vec2 meadow) {
    vec2 sweep=vec2(.82*p.x+.57*p.y,.82*p.y-.57*p.x);
    float broad=(turfNoise(.31*sweep)-.5)*3.28+.48*sin(sweep.y*1.87+.5*sweep.x);
    float tuft=(turfNoise(p*vec2(1.62,2.38)+.49*broad)-.5)*2.14;
    // Exposed beds on the central axis and south lawn dry out faster.
    float bed=min(min(abs(p.x)-34.,48.-abs(p.x)),min(p.y-41.,82.-p.y));
    float field=min(min(abs(p.x)-10.,50.-abs(p.x)),min(p.y-101.,156.-p.y));
    float exposed=smoothstep(.1,4.9,max(bed,field)+.6*broad);
    float shoots=clamp(4.3*((scan.g-scan.r)/(scan.g+scan.r+.004)+.15),-.55,.55);
    float strength=clamp(.55+.21*broad+.24*tuft+.62*shoots,0.,1.);
    // R marks the planted area. G reserves 0..54/255 for canopy and
    // higher values for the exposed root collar.
    float canopy=smoothstep(.02,.21,meadow.g);
    float wear=max(1.-smoothstep(.43,.95,meadow.r),smoothstep(.21,.76,meadow.g));
    float straw=clamp(.12+.232*exposed+.56*(.61-strength)+.092*canopy+.35*wear,0.,1.);
    vec3 pigment=mix(vec3(.084,.16,.044),vec3(.236,.181,.065),straw);
    pigment*=.89+.27*strength+.134*broad+.056*tuft;
    Turf patchData;
    patchData.colour=mix(pigment,vec3(.156,.111,.056),.52*wear);
    patchData.cover=(1.-.19*canopy-.37*(1.-strength)*(1.-strength))*(1.-wear);
    patchData.lengthScale=(.75+.43*strength+.14*canopy-.13*exposed)*(1.-.59*wear);
    patchData.lay=1.63*broad+.94*tuft;
    patchData.breeze=(.87-.3*canopy-.29*wear)+.11*broad;
    return patchData;
  }
`

// Keep surface colour and the paired normal scans registered. Preserve
// desaturated stalks and soil without tinting the entire lawn brown.
export const cutTurf = `
      vec3 secondCut=texture2D(grassTex,cutUV).rgb;
      vec3 scan=mix(lawnTex,secondCut,cutMix);
      Turf turf=turfPatch(p,.5*(lawnTex+secondCut),meadow);
      vec3 grain=clamp(.42+.58*scan/vec3(.32,.236,.106),vec3(.54),vec3(1.62));
      vec3 grass=turf.colour*grain*(.87+.22*patchiness);
      float irregular=(scan.r-scan.g-.08)*.79+(loam.r-.13)*.8;
      float roots=smoothstep(.24,.76,meadow.g+irregular)*meadow.r;
      float edge=1.-smoothstep(.56,.95,meadow.r);
      soilWeight=max(roots,.26*edge*meadow.r);
      float baseAO=mix(.944,.72,turf.cover*(1.-smoothstep(2.,13.,length(vViewPosition))));
      vec3 patchTone=mix(grass,scan*.58,.36*(1.-turf.cover))*(baseAO-.1*meadow.g);
`

function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Four grass clumps with different silhouettes. Store transverse slope,
// light access and straw fraction premultiplied by coverage so that a
// filtered edge has the same normal and colour as the blade it belongs to.
function tufts() {
  const rand = random(2453)
  const width = 1024,
    height = 128
  const data = new Uint8Array(width * height * 4)
  for (let tile = 0; tile < 4; tile++) {
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.3 + 0.4 * rand()) / 16
      const root = 34 + 188 * u
      const waviness = Math.cos(16 * u + 4.36 * tile)
      const length = (72 + 53 * rand()) * (0.67 + 0.29 * waviness + 0.25 * rand())
      const lay = (rand() - 0.5) * 36 + 17 * Math.sin(u * 7 + tile)
      for (let j = -1; j <= 1; j++) {
        const x = root + 3 * j
        const h = Math.min(height - 4, length * (0.55 + 0.66 * rand()))
        const bend = T.MathUtils.clamp(lay + j * (16 + 36 * rand()), 9 - x, 247 - x)
        const w = 1.69 + 2.28 * rand()
        const trim = rand() < 0.31 ? 0.56 : 0
        const arc = (rand() - 0.5) * 36
        const sun = 0.71 + 0.29 * rand()
        const roll = rand() - 0.5
        const dry = rand() > 0.945 ? 0.8 : 0.12 * rand()
        for (let y = 0; y < h; y++) {
          const t = y / h
          const centre = x + bend * t * t + arc * t * (1 - t)
          const radius = w * (1 - (1 - trim) * t * t)
          for (let k = Math.floor(centre - radius); k < centre + radius; k++) {
            const d = k + 0.5 - centre
            const alpha = T.MathUtils.clamp(radius + 0.5 - Math.abs(d), 0, 1)
            const index = 4 * (y * width + 256 * tile + k)
            const fold = T.MathUtils.clamp(0.5 + 0.48 * roll + (0.22 * d) / Math.max(0.5, radius), 0, 1)
            const light = sun * (0.12 + 0.87 * t)
            const a = 255 * alpha
            data[index] = Math.round(data[index] * (1 - alpha) + a * fold)
            data[index + 1] = Math.round(data[index + 1] * (1 - alpha) + a * light)
            data[index + 2] = Math.round(data[index + 2] * (1 - alpha) + a * dry)
            data[index + 3] = Math.round(data[index + 3] * (1 - alpha) + a)
          }
        }
      }
    }
  }
  const map = new T.DataTexture(data, width, height, T.RGBAFormat)
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

// A tuft holds the same material attributes as the individual leaves.
export const tuftSample = `
      // A single-sample target writes full depth even for very low alpha.
      // Resolve thinner blades with a sharper mip and a footprint-aware cut.
      bool msaa=lawnSamples>1.;
      vec4 tuft=texture2D(map,vMapUv,msaa ? -.49 : -.85);
      float footprint=length(fwidth(vMapUv)*vec2(textureSize(map,0)));
      float threshold=msaa ? mix(.43,.24,smoothstep(4.,41.,footprint))
                           : mix(.42,.216,smoothstep(1.5,21.,footprint));
      diffuseColor.a=msaa ? smoothstep(threshold-.31,threshold+.31,tuft.a) : step(threshold,tuft.a);
      if (diffuseColor.a<.04) discard;
      vec3 fibre=tuft.rgb/max(tuft.a,.01);
      float wide=smoothstep(2.9,9.5,length(vViewPosition));
      float light=mix(.635+.64*fibre.g,.94,wide*.68);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.6,.96,.72),fibre.b)*light;
`

// Wrap each root inside its half-metre cell. Leaves may cross the
// boundary, so adjacent cells meet without gaps or double density.
export function sward(fine: boolean) {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    roots: number[] = [],
    index: number[] = [],
    color: number[] = []
  const rand = random(fine ? 72491 : 3057)
  // Four blades per crown up close. Farther away each triangle represents a tuft.
  const count = fine ? 65 * 4 : 80
  let centreX = 0,
    centreZ = 0,
    heading = 0,
    length = 0
  for (let i = 0; i < count; i++) {
    // A small fan of leaves grows from each crown. Vary the space between
    // crowns independently of the angle and curvature within the fan.
    const leaf = fine ? i % 4 : 0
    if (!leaf) {
      const n = fine ? i / 4 : i
      centreX = (n * 0.75487766 + 0.29 * rand()) % 1
      centreZ = (n * 0.56984029 + 0.29 * rand()) % 1
      heading = rand() * Math.PI * 2
      length = fine ? 0.052 + 0.032 * rand() : 0.084 + 0.058 * rand()
    }
    const angle = heading + leaf * 2.4 + rand() * 0.8,
      s = Math.sin(angle),
      c = Math.cos(angle)
    const x = centreX + (rand() - 0.5) * 0.09 - 0.5
    const z = centreZ + (rand() - 0.5) * 0.09 - 0.5
    const tile = i % 4
    const width = fine ? 0.00166 + 0.00188 * rand() : 0.074 + rand() * 0.047
    const reachScale = 1.05 - 0.149 * leaf
    const height = fine ? length * (reachScale + 0.32 * rand()) : length
    const lean = height * (fine ? 0.18 + 0.207 * leaf + 0.79 * rand() : 0.12 + 0.58 * rand())
    const tint = 0.812 + rand() * 0.356
    const old = fine && rand() < 0.036
    const cut = fine && rand() < 0.37
    const fold = 0.04 + 0.38 * rand()
    const curl = fine && leaf < 2 ? (leaf ? 0.26 : 0.78) * rand() : 0
    // Spend the extra segments on the long leaves that can bend over.
    const levels = fine && leaf < 2 ? (leaf ? [0, 0.57, 1] : [0, 0.39, 0.74, 1]) : [0, 1]
    // A single triangle can spread out from the crown, or converge at
    // the tip. Interleaving both avoids conspicuous straight strips.
    const fan = !fine && i % 3 !== 0
    for (const t of levels) {
      const k = position.length / 3
      const point = fan ? t === 0 : !cut && t === 1
      for (const side of point ? [0] : [-1, 1]) {
        const d = side * width * (fine ? 1 - (cut ? 0.53 : 0.82) * t * t : 1)
        const reach = lean * t * (fold + t * (1 - fold))
        const y = height * t * (1 + curl * (1 - t * t))
        const bevel = cut && t === 1 ? 0.74 * d : 0
        position.push(c * d + s * reach, y + bevel, -s * d + c * reach)
        roots.push(x, z, t)
        // Keep the short-grass normal mostly upright. Roll the blade across
        // its width and tip it out as the tangent bends away from the root.
        const along = lean * (fold + 2 * (1 - fold) * t)
        const up = height * (1 + curl * (1 - 3 * t * t))
        const tip = fine ? (-0.61 * up) / (Math.abs(up) + along) : -0.13
        const ridge = fine ? 0.23 * side : 0
        normal.push(tip * s + ridge * c, 1, tip * c - ridge * s)
        // The untextured mesh has room in UV for the signed distance
        // across the fold and the amount of drying at a cut tip.
        if (fine) uv.push(side, old ? 0.94 : cut ? 0.65 : 0.19)
        else uv.push((tile + 0.5 + side * 0.5) * 0.25, t)
        const light = tint * (fine ? 0.46 + t * 1.06 : 1.025)
        color.push((old ? 1.86 : 1.02) * light, (old ? 1.08 : 1.09) * light, (old ? 0.9 : 1.01) * light)
      }
      if (t > 0) {
        if (fan) index.push(k - 1, k, k + 1)
        else {
          index.push(k - 2, k - 1, k)
          if (!point) index.push(k, k - 1, k + 1)
        }
      }
    }
  }
  // Occasional broadleaf rosettes interrupt the close-cut grass. Their
  // leaves share a root, so thinning can never detach half of a plant.
  if (fine) {
    for (let i = 0; i < 2; i++) {
      const x = rand() - 0.5,
        z = rand() - 0.5
      for (let j = 0; j < 6; j++) {
        const a = i * 3.78 + j * 2.4
        const c = Math.cos(a),
          s = Math.sin(a)
        const length = 0.064 + 0.043 * rand(),
          height = 0.043 + 0.038 * rand()
        const width = 0.007 + 0.007 * rand()
        const tint = 0.93 + 0.35 * rand()
        for (const t of [0, 0.43, 0.77, 0.96, 1]) {
          const k = position.length / 3
          for (const side of t === 1 ? [0] : [-1, 1]) {
            const d = side * width * (0.065 + Math.sin(t * t * 3.14))
            const reach = length * t ** 1.67
            position.push(c * d + s * reach, height * (1.92 * t - t * t) + d * 0.24, -s * d + c * reach)
            roots.push(x, z, t + 2)
            normal.push(s * (t - 0.74) + c * 0.21, 0.88, c * (t - 0.74) - s * 0.21)
            uv.push(side, 0.035)
            const light = tint * (0.48 + t * 0.81 + 0.11 * side)
            color.push(0.82 * light, 1.17 * light, 0.83 * light)
          }
          if (t > 0) {
            index.push(k - 2, k - 1, k)
            if (t < 1) index.push(k, k - 1, k + 1)
          }
        }
      }
    }
  }
  const geometry = new T.InstancedBufferGeometry()
  for (const [key, data] of Object.entries({ position, normal, uv, color, roots }))
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3))
  geometry.setIndex(index)
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    map: fine ? null : tufts(),
    alphaTest: fine ? 0 : 0.22,
    alphaToCoverage: !fine,
  })
  return { geometry, material }
}

// The CPU uses the same distances to omit whole cells beyond the fade.
export const nearReach = 7
export const undergrowth = [3.47, 2.42] as const

export const swardVertex = `
    vec2 root=centre.xz+.5*(fract(roots.xy+sod.w*vec2(13.7,29.53)+.5)-.5);
    float rise=roots.z;
    float seed=fract(dot(roots.xy,vec2(13.459,41.911))+sod.w*7.031);
    float rootDist=length(vec3(root.x,0.,root.y)-cameraPosition);
    #ifdef USE_MAP
      float coverage=fade;
      float scale=.68+.25*smoothstep(.75,4.2,rootDist)-.34*smoothstep(4.1,16.,rootDist);
    #else
      float layer=abs(sod.z)-1., scale=1.;
      float coverage=1.-smoothstep(3.6,${nearReach}.,rootDist);
      if (layer>0.) {
        float reach=layer<1.5 ? ${undergrowth[0]} : ${undergrowth[1]};
        coverage=1.-smoothstep(.52*reach,reach,rootDist);
        scale=.92-.102*layer;
        vColor.rgb*=.95;
      }
      if (rise>1.5) {
        rise-=2.;
        coverage*=step(layer,.5)*smoothstep(.51,.75,turfNoise(root*1.78)+.18*(sod.w-.5));
      }
    #endif
    // All vertices of a blade share the same root. Reject fully faded
    // leaves before sampling both cuts of the scan and the tree field.
    if (coverage<=.52*seed) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec2 margin=sod.z<0. ? texture2D(lawnEdge,(root-edgeField.xy)/edgeField.zw).rg : vec2(1.,0.);
    // Coarse levels average the scan over several shoots. Do not use
    // camera derivatives to place plants or roots will swim when walking.
    float lod=log2(float(textureSize(turfScan,0).x)/1024.);
    vec3 scan=.5*(textureLod(turfScan,root/4.2,lod+4.4).rgb+textureLod(turfScan,cutCoord(root),lod+3.7).rgb);
    Turf turf=turfPatch(root,scan,margin);
    turf.lengthScale*=scale;
    float grow=smoothstep(0.,.48,coverage-.52*seed);
    grow*=smoothstep(0.,.18,turf.cover-.82*fract(17.3*seed+31.9*sod.w));
    // The travelling gust shares the canopy phase in branchlets.ts.
    // Short, sheltered shoots carry less of the fast ripple at the tips.
    float phase=dot(root,vec2(.315,.239))+lawnTime*1.78;
    float flex=smoothstep(.018,.075,position.y*turf.lengthScale);
    float wave=sin(phase)+.29*flex*sin(3.68*phase+root.y*3.1+turf.lay*.36);
    wave*=turf.breeze*(.58+.57*flex);
    vec2 blade=turn*position.xz;
    vec2 lay=vec2(cos(turf.lay),sin(turf.lay));
    vec2 bend=.26*lay+vec2(.11,.055)*wave;
    blade+=position.y*rise*bend;
    vec3 n=objectNormal;
    n.xz-=bend*rise*.55;
    vNormal=normalize(normalMatrix*n);
    turfLight=rise*(.6+.4*rise);
    blade*=grow*(.72+.28*turf.lengthScale);
    transformed=vec3(root.x+blade.x,position.y*turf.lengthScale*grow-.006,root.y+blade.y);
    vColor.rgb*=turf.colour;
    #ifdef USE_MAP
      tuftAxis=normalMatrix*normalize(vec3(-objectNormal.z,0.,objectNormal.x));
      vColor.rgb*=.96+.085*rise;
    #else
      bladeProfile=vec2(uv.x,uv.y*(.43+.83*seed));
    #endif
`

// Only resolve the keel and fine veins while the ribbon spans several
// pixels. At grazing angles or farther away the blade keeps its mean colour.
export const bladeDetail = `
      float span=fwidth(bladeProfile.x);
      float detail=1.-smoothstep(.15,.74,span);
      float side=abs(bladeProfile.x);
      float vein=1.-smoothstep(.015,.092+.31*span,side);
      float ridge=smoothstep(.11,.8,side);
      float grooves=cos(side*23.)*(1.-smoothstep(.064,.25,span));
      float straw=bladeProfile.y*smoothstep(.71,.987,turfLight);
      diffuseColor.rgb*=1.+detail*(.22*vein-.056*ridge+.035*grooves+.038*bladeProfile.x);
      diffuseColor.rgb*=1.+vec3(.59,.019,-.23)*straw*(.51+.49*detail);
`

// Use the directional light after shadowing. Transmission peaks near the
// tip. A restrained highlight follows the fold along each leaf.
export const swardSun = `
       vec3 halfDir=geometryViewDir+directLight.direction;
       float nh=dot(normal,halfDir)*inversesqrt(max(dot(halfDir,halfDir),.0001));
       float gloss=pow(saturate(nh),32.);
       float through=back*back*(.25+.75*turfLight);
       reflectedLight.directDiffuse+=directLight.color*(diffuseColor.rgb*(.046+vec3(.181,.198,.132)*through)
          +vec3(.011,.012,.009)*turfLight*gloss);
`
