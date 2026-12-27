import * as T from 'three'
import { coatCentre, firstLayer, pileRange, referenceLength } from './plushCoat'

// Two independent height fields in bind space. The dense, short pile (G)
// fills the gaps between longer, more widely spaced guard hairs (R).
const rootLevel = 0.22
const heightRange = 0.68
const rootFrequency = 16.8
const volumeSize = 64

// Share Lambert's filtered sun shadow instead of sampling the depth map
// a second time on every shell. The campus rim light has no shadow map.
const pileLights = T.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color\s*\*=\s*([^;]*\bdirectionalShadowMap\b[^;]*);/,
  `#if UNROLLED_LOOP_INDEX == 0
    sunVisibility = $1;
    directLight.color *= sunVisibility;
  #else
    $&
  #endif`,
)

function follicles() {
  const n = volumeSize
  const data = new Uint8Array(2 * n ** 3)
  let seed = 83683
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function scatter(kind: 'underfur' | 'guard', cells: number, minPeak: number, slope: number) {
    const guard = kind === 'guard'
    const channel = guard ? 0 : 1
    const pitch = n / cells
    // Wrap each dot across the volume boundaries. A higher shell cuts
    // a smaller circle out of the same paraboloid until the tip ends.
    function dot(cx: number, cy: number, cz: number) {
      const peak = minPeak + 0.4 * random()
      const radius = pitch * Math.sqrt((peak + rootLevel / heightRange) / slope)
      for (let z = Math.ceil(cz - radius); z <= cz + radius; z++) {
        const dz = (z - cz) / pitch
        for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
          const dy = (y - cy) / pitch
          const row = (((z + n) % n) * n + ((y + n) % n)) * n
          for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
            const dx = (x - cx) / pitch
            const height = peak - slope * (dx * dx + dy * dy + dz * dz)
            const h = rootLevel + heightRange * height
            if (h <= 0) continue
            // Filtering squared heights gives an RMS height on decode.
            // This preserves isolated guard hairs as the volume shrinks.
            const value = (guard ? h * h : h) * 255
            const i = (row + ((x + n) % n)) * 2 + channel
            if (value > data[i]!) data[i] = Math.min(255, value)
          }
        }
      }
    }
    for (let z = 0; z < cells; z++) {
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          dot((x + random()) * pitch, (y + random()) * pitch, (z + random()) * pitch)
        }
      }
    }
  }
  scatter('underfur', 16, 0.71, 2.48)
  scatter('guard', 7, 0.83, 4.12)
  const texture = new T.Data3DTexture(data, n, n, n)
  texture.format = T.RGFormat
  texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function fleece() {
  const texture = follicles()
  const cloth = pileMaterial(texture, false)
  cloth.addEventListener('dispose', () => texture.dispose())
  return Object.assign(cloth, { undercoat: pileMaterial(texture, true) })
}

function pileMaterial(texture: T.Data3DTexture, shell: boolean) {
  const cloth = new T.MeshLambertMaterial({
    vertexColors: true,
    side: shell ? T.FrontSide : T.DoubleSide,
    alphaToCoverage: shell,
  })
  // The portrait pass reserves alpha=0 for fur. On the shells the GPU
  // needs the original alpha for sample coverage first. Replace RGB as
  // usual, then store zero alpha on just the samples that survived.
  if (shell) {
    cloth.blendSrc = T.OneFactor
    cloth.blendDst = T.ZeroFactor
    cloth.blendSrcAlpha = T.ZeroFactor
    cloth.blendDstAlpha = T.ZeroFactor
  }
  const furMask = { value: false }
  const frameHeight = { value: 1 }
  const multisample = { value: false }
  cloth.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget()
    furMask.value = target?.texture.userData.furMask === true
    if (shell) cloth.blending = furMask.value ? T.CustomBlending : T.NormalBlending
    frameHeight.value = target?.height ?? renderer.domElement.height
    // The campus resolves RGB from a multisampled render target. On
    // the canvas itself keep opaque alpha for browser compositing.
    multisample.value = (target?.samples ?? 0) > 1
  }
  cloth.customProgramCacheKey = () => (shell ? 'plush-shell' : 'plush-skin')
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.furMask = furMask
    shader.uniforms.follicles = { value: texture }
    shader.uniforms.frameHeight = frameHeight
    shader.uniforms.multisample = multisample
    // Sample at a covered point of a multisampled pixel, including on
    // small triangles along the border of a cream or ginger patch.
    const varyings =
      (shell ? '#define UNDERCOAT\n' : '') +
      `
      centroid varying vec3 nap;
      centroid varying vec3 pigment;
      centroid varying vec4 comb;
      centroid varying vec2 surface;
      varying float detail;
      varying float fibreLOD;
      #ifdef UNDERCOAT
        varying float layer;
        varying float opacityStep;
      #endif
    `
    shader.vertexShader =
      varyings +
      `
      uniform float frameHeight;
      // X selects the material. The optional cream weight in Y defaults
      // to zero on the other students' single-component attributes.
      attribute vec2 plushSurface;
      attribute vec4 plushComb;
      #ifdef UNDERCOAT
        attribute vec2 pileLevel;
      #endif
    ` +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        nap = position;
        surface = plushSurface;
        pigment = color;
        vec3 brush = plushComb.xyz;
        comb = vec4(brush - normal * dot(normal, brush), ${pileRange} * plushComb.w);
        float centreZ = modelViewMatrix[3].z + ${coatCentre} * modelViewMatrix[1].z;
        float depth = isPerspectiveMatrix(projectionMatrix) ? max(.01, -centreZ) : 1.;
        float px = ${referenceLength * 0.5} * frameHeight * projectionMatrix[1][1] * length(modelMatrix[1].xyz) / depth;
        detail = smoothstep(${firstLayer}, ${firstLayer} + .56, px);
        // One projected footprint for all shells. Derivatives of centroid
        // varyings are unreliable at partially covered triangle edges.
        fibreLOD = log2(${volumeSize * rootFrequency * referenceLength} / max(.01, px));
        #ifdef UNDERCOAT
          layer = pileLevel.x;
          opacityStep = smoothstep(pileLevel.y, pileLevel.y + clamp(.12 * pileLevel.y, .24, .43), px);
          // Lift long locks (cheeks) in groups. Space the outer shells
          // more closely so the tips stay attached to the denser core.
          float ruff = smoothstep(1.08, 1.43, comb.w);
          float lock = .5 + .5 * sin(dot(nap, vec3(1.1, 107., 12.)));
          float lift = .0126 + ruff * (.004 + .012 * lock * lock) * (1.56 - layer);
          transformed += comb.w * layer * (lift * normal + (.0118 + .0048 * layer) * comb.xyz);
        #endif
      `,
        )
        .replace(
          '#include <skinning_vertex>',
          `
        #include <skinning_vertex>
        #ifdef USE_SKINNING
          // Flatten the last few millimetres against the actor's floor
          // after deformation, without changing its pose or contacts.
          if (plushSurface.x >= 1. && plushSurface.x < 1.5) transformed.y = max(0., transformed.y);
        #endif
      `,
        )
    shader.fragmentShader =
      varyings +
      `
      uniform highp sampler3D follicles;
      uniform bool multisample;
      uniform bool furMask;

      vec3 matchLuminance(vec3 tint, vec3 light) {
        const vec3 weights = vec3(.2126, .7152, .0722);
        return tint * (dot(light, weights) / max(.00001, dot(tint, weights)));
      }
      ` +
      shader.fragmentShader
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= max(pigment, vec3(0.));')
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif
        float fibre = surface.x;
        float fur = step(.5, fibre) * (1. - step(1.5, fibre));
        float button = step(1.5, fibre);
        float tip = 0.;
        vec3 V = normalize(vViewPosition);
        float grazing = 1. - abs(dot(normal, V));
        // Preserve subpixel coverage but soften the brightness difference
        // between tips and roots to keep small movements from sparkling.
        float minified = smoothstep(1., 2.6, fibreLOD);
        float contrast = 1. - .36 * minified;
        float volume = detail * contrast * smoothstep(.08, .56, comb.w);
        // A wider filter along the comb groups nearby roots. Sample the
        // same fine fibres at every height to keep their motion coherent.
        vec3 trail = comb.xyz * comb.w * .018;
        vec3 patchPos = nap * 3.04;
        float rim = smoothstep(.66, 1., grazing);
        float patchLOD = fibreLOD - 2.47 + .85 * rim;
        float tuft = .5 * (textureLod(follicles, patchPos + trail, patchLOD).g +
                           textureLod(follicles, patchPos - trail, patchLOD).g) - .405;
        #ifdef UNDERCOAT
          // Level 2 retains a 16³ volume, just over two texels per guard
          // cell. Coarser levels average neighbouring peaks together.
          float rootLOD = min(2., fibreLOD - .51 + .38 * rim);
          vec2 root = textureLod(follicles, nap * ${rootFrequency} + .009 * tuft, rootLOD).rg;
        #else
          vec2 root = textureLod(follicles, nap * 6.68 + .014 * tuft, fibreLOD - 1.6 + rim).rg;
        #endif
        float textureLight = fur * contrast * (.095 * tuft + .082 * (root.g - .405));
        #ifdef UNDERCOAT
          float guard = sqrt(root.r) * (1. + .16 * minified);
          float cut = max(root.g, guard) - ${rootLevel} - layer * ${heightRange} + .08 * tuft;
          cut -= (1. - opacityStep) * (1.06 - layer * ${heightRange});
          // Fill the underside of long locks and taper short fringes
          // (ear tips, eye sockets and paws) before they form spikes.
          float ruff = smoothstep(1.08, 1.43, comb.w);
          float fill = .045 * rim + (.134 + .39 * minified) * ruff * smoothstep(.44, .9, grazing);
          cut += fill * opacityStep * (1. - smoothstep(.48, .79, layer));
          float trimmed = 1. - smoothstep(.47, .73, comb.w);
          cut -= .147 * trimmed * smoothstep(.44, .8, layer);
          float edge = mix(.074, .157, smoothstep(-1.5, 2., fibreLOD)) + .018 * rim;
          float coverage = smoothstep(-edge, edge, cut) * smoothstep(.07, .28, comb.w);
          coverage *= 1. - .3 * rim * smoothstep(.35, .9, layer);
          // A single-sample target cuts at .5. Keep the centres of the
          // highest dots above that threshold, even as their edges taper.
          float fade = .65 * smoothstep(.65, 1., layer);
          coverage *= 1. - (multisample ? fade : min(fade, .4));
          if (coverage < (multisample ? .11 : .5)) discard;
          diffuseColor.a = multisample ? coverage : 1.;
          textureLight += .04 * contrast * (guard - .41);
          tip = layer;
        #else
          float weave = sin(nap.y * 403. + 1.8 * sin(226. * (nap.x + nap.z)));
          textureLight += (1. - fur - button) * .049 * weave * (1. - smoothstep(.004, .012, fwidth(nap.y)));
        #endif
      `,
        )
        .replace('#include <lights_fragment_begin>', `float sunVisibility = 1.;\n${pileLights}`)
        .replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        vec3 key=normalize(mat3(viewMatrix)*vec3(.85,1.,.47));
        float facing=max(0.,dot(normal,key));
        float bounceWeight = 1. - facing;
        float cream = surface.y;
        #if NUM_DIR_LIGHTS > 0
          if (cream > 0.) {
            // Ease more of the autumn sun's blue deficit than the
            // daytime sun's. Match luminance to keep the light gradient.
            vec3 sun = directionalLights[0].color;
            float warmth = 1. - sun.b / max(.00001, sun.r);
            float neutral = clamp(1. - .337 / max(.00001, warmth), .12, .52);
            float incidence = clamp(dot(normal, directionalLights[0].direction), 0., 1.);
            float away = 1. - incidence;
            float shade = 1. - sunVisibility * (1. - away * away * away);
            vec3 ground = diffuseColor.rgb * vec3(1.098, .976, .841);
            vec3 direct = reflectedLight.directDiffuse;
            vec3 sky = reflectedLight.indirectDiffuse;
            reflectedLight.directDiffuse = mix(direct, matchLuminance(diffuseColor.rgb, direct), cream * neutral);
            reflectedLight.indirectDiffuse = mix(sky, matchLuminance(ground, sky), cream * .91 * shade);

            // A back-facing patch is already out of direct light. Don't
            // darken it a second time when a building covers the sun.
            float unlit = 1. - sunVisibility * incidence;
            bounceWeight = mix(bounceWeight, unlit * (1. - .15 * unlit), cream);
          }
        #endif
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 back=normalize(mat3(viewMatrix)*vec3(-.61,.49,-1.));
        float sheen=grazing*grazing*fur;
        float translucency=.68*max(dot(normal,back),0.)+.56*facing+.16;
        vec3 albedo=diffuseColor.rgb;
        // Soften direct light with the scene's own fill on fur alone.
        outgoingLight += fur * (.15 * reflectedLight.indirectDiffuse - .255 * reflectedLight.directDiffuse);
        // Ease the root-to-tip contrast around mid-pile on pale patches
        // without changing strand coverage.
        float cavity = fur * volume * (.098 - .218 * mix(tip, .42, .06 * cream));
        outgoingLight *= (1. + textureLight) * (1. - cavity * vec3(.91, 1., 1.04));
        vec3 halo = mix(vec3(1.,.914,.825),vec3(1.,.89,.718),facing);
        outgoingLight += halo * (.072 + sqrt(albedo) * .20) * translucency * (sheen + .105 * contrast * tip);
        float bounce = .155 * bounceWeight * (1.+max(0.,dot(normal,V)));
        outgoingLight += fur * albedo * bounce * vec3(1.08,.95,.86);
        outgoingLight += fur * .021 * (1.-grazing) * vec3(1.,.8,.62);
        outgoingLight *= 1. - .083 * fur * smoothstep(.72, 1.91, outgoingLight.r);
        #ifndef UNDERCOAT
        // A curved cornea has a dark rim, sky reflection and a pin light.
        // Keep the gentle, wide reflection of the nose separate.
        if(button>.5){
          vec3 r=reflect(-V,normal);
          float sky=smoothstep(.19,.93,dot(r,viewMatrix[1].xyz));
          float spec=max(dot(normal,normalize(key+V)),0.);
          if(fibre>5.5){
            // Dark limbal ring, amber iris and an arc of reflected sky.
            float arc = pow(spec,482.);
            float catchlight=pow(max(dot(normal,normalize(V+vec3(-.57,.74,.63))),0.),445.);
            outgoingLight*=1.-.75*grazing;
            outgoingLight+=vec3(.158,.176,.214)*(.21*sky+.052*grazing);
            outgoingLight+=vec3(1.,.965,.863)*(.026*pow(spec,33.)+.137*arc+1.37*catchlight);
          }else if(fibre>4.5){
            float softSpec=pow(max(dot(normal,normalize(V+key)),0.),14.);
            outgoingLight+=vec3(.158,.15,.129)*(.408*sky+.606*softSpec);
          }else if(fibre>3.5){
            // Broad studio reflection on the rolled edge, much softer on
            // the stamped brass face. Both follow the rotating pendant.
            float horizon=dot(r,viewMatrix[1].xyz);
            float slope=dot(r,viewMatrix[0].xyz);
            float glint=pow(max(dot(normal,normalize(key+V)),0.),29.);
            vec3 gold=vec3(1.,.652,.19);
            outgoingLight=outgoingLight*(.451+.362*sky+.147*horizon);
            outgoingLight+=albedo*(.136+.342*smoothstep(-.72,.57,slope-horizon));
            outgoingLight+=gold*(.342*pow(max(0.,1.-abs(horizon+.32*slope)),6.)+1.52*glint+.109*grazing);
          }else if(fibre>2.5){
            outgoingLight*=1.-.64*grazing*grazing;
            outgoingLight+=vec3(.17,.22,.29)*(.36*sky+.21*grazing*grazing);
            outgoingLight+=vec3(1.,.95,.82)*(.18*pow(spec,26.)+2.22*pow(spec,183.));
          }else{
            outgoingLight+=vec3(.23,.19,.17)*(.14*sky+.69*pow(spec,24.));
          }
        }
        #endif
        #include <opaque_fragment>
        #ifndef UNDERCOAT
          if (furMask) gl_FragColor.a = 1. - fur;
        #endif
      `,
        )
  }
  return cloth
}
