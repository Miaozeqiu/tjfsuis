import * as T from 'three'
import { lightAssetUrl } from '../assetUrl'
import { canopyShadow } from './branchlets'
import { canopyProjection } from './canopyAtlas'
import { groveIrradiance } from './groveLight'
import { softSun } from './lighting'
import { panelAtlas, reflectionAtlas, surfaceAtlas } from './lightAtlas'
import { contains } from '../binhai3d/footprint'
import type { Footprint } from '../binhai3d/model'
import type { TreeSite } from '../binhai3d/scenery'
import { mainPorch } from '../binhai3d/details'
import { hallFloor } from '../binhai3d/lobby'
import { clockFront } from '../machang3d/clockFront'
import { X } from '../machang3d/projection'
import { bakeCourtLight, groundIrradiance } from './courtLight'

// Outdoor sky probes. Integrate skyline elevation in each azimuth using
// a one-metre height field. Squared layer spacing concentrates probes at
// walking height. Store the six cosine lobes of an ambient cube in two
// RGBA slabs. The remaining channels track foliage and sun-facing masonry.
const nx = 224,
  nz = 256,
  ny = 9,
  dx = 2.5,
  dz = 4,
  margin = 64
const width = nx * dx + margin * 2,
  length = nz * dz + margin * 2
const ox = -280,
  oz = -768
const directions = 20
const skyLayers = 2 * ny

export function raster(blocks: Footprint[], sites: TreeSite[]) {
  const height = new Float32Array(width * length)
  function stamp(cx: number, cz: number, r: number, sample: (x: number, z: number) => number) {
    const minX = Math.max(0, Math.floor(cx - r - ox) + margin)
    const maxX = Math.min(width, Math.ceil(cx + r - ox) + margin)
    const minZ = Math.max(0, Math.floor(cz - r - oz) + margin)
    const maxZ = Math.min(length, Math.ceil(cz + r - oz) + margin)
    for (let j = minZ; j < maxZ; j++)
      for (let i = minX; i < maxX; i++) {
        const k = j * width + i
        const h = sample(i + ox - margin + 0.5, j + oz - margin + 0.5)
        if (Math.abs(h) > Math.abs(height[k])) height[k] = h
      }
  }
  for (const { x, z, width: w, h } of sites) {
    const r = Math.max(1, w * 0.37)
    stamp(x, z, r, (a, b) => {
      const d = ((a - x) ** 2 + (b - z) ** 2) / (r * r)
      return d < 1 ? -h * (1 - 0.36 * d) : 0
    })
  }
  for (const block of blocks) {
    if (block.h < 1.5) continue
    stamp(block.x, block.z, Math.hypot(block.w, block.d) / 2, (x, z) => (contains(block, x, z) ? block.h : 0))
  }
  return height
}

export function bakeSky(
  blocks: Footprint[],
  sites: TreeSite[],
  sun: T.Vector3,
  height = raster(blocks, sites),
  court?: { binhai: boolean; horizon: T.DataTexture },
) {
  const depth = skyLayers + (court ? 1 : 0)
  const pixels = new Uint8Array(nx * nz * depth * 4)
  const floor = court?.horizon.image.data
  const rays = Array.from({ length: directions }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / directions
    const x = Math.cos(a),
      z = Math.sin(a)
    return {
      x,
      z,
      facing: Math.max(0, -(x * sun.x + z * sun.z) / sun.length()),
      floor: Array.from({ length: ny }, (_, layer) => {
        const d = Math.max(1.5, 0.75 * layer * layer + 0.15)
        return Math.round(x * d) + width * Math.round(z * d)
      }),
      samples: [1.5, 2.7, 4.2, 6, 8.5, 12, 16, 21, 28, 37, 48, 61].map((d) => ({
        offset: Math.round(x * d) + width * Math.round(z * d),
        scale: 1 / d,
      })),
    }
  })
  const lateralWeight = 255 / rays.reduce((total, ray) => total + Math.abs(ray.x), 0)
  // Integrate the skyline against sin(theta)cos(theta) for the up lobe,
  // and cos²(theta) for the four side lobes. The down lobe sees the sun
  // mask around the probe's ground projection at a representative 45°.
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = margin + Math.floor((i + 0.5) * dx) + width * (margin + Math.floor((j + 0.5) * dz))
      for (let layer = 0; layer < ny; layer++) {
        const y = 0.75 * layer * layer + 0.15
        const id = (i + nx * (j + nz * layer)) * 4
        let up = 0, down = 0, leaves = 0, bounce = 0
        let avgX = 0, avgZ = 0, diffX = 0, diffZ = 0
        if (layer < ny - 1) {
          // Avoid allocating iterators for every sample on mobile engines.
          for (let r = 0; r < rays.length; r++) {
            const ray = rays[r]
            if (floor) {
              const below = k + ray.floor[layer]
              down += height[below] > 0 ? 1 : Math.min(1, floor[below] * 0.18)
            }
            let steep = 0,
              wall = false
            for (let s = 0; s < ray.samples.length; s++) {
              const sample = ray.samples[s]
              const h = height[k + sample.offset]
              const slope = (Math.abs(h) - y) * sample.scale
              if (slope > steep) {
                steep = slope
                wall = h > 0
              }
              if (steep > 6) break
            }
            if (!steep) continue
            const attenuation = wall ? 1 : 0.54
            const inv = 1 / (1 + steep * steep)
            const blocked = (1 - inv) * attenuation
            const side = (2 / Math.PI) * (Math.atan(steep) + steep * inv) * attenuation
            up += blocked
            avgX += Math.abs(ray.x) * side
            avgZ += Math.abs(ray.z) * side
            diffX += ray.x * side
            diffZ += ray.z * side
            if (wall) bounce += side * ray.facing
            else leaves += side
          }
        }
        pixels[id] = Math.round((255 * up) / directions)
        pixels[id + 1] = Math.round((255 * down) / directions)
        pixels[id + 2] = Math.round((255 * leaves) / directions)
        pixels[id + 3] = Math.round((255 * bounce) / directions)
        // Average +/- signed difference recovers the two opposite faces.
        // Encode a zero difference as 128 exactly, including the open sky.
        const lateral = id + 4 * nx * nz * ny
        pixels[lateral] = Math.round(avgX * lateralWeight)
        pixels[lateral + 1] = Math.min(255, Math.round(128 + diffX * lateralWeight))
        pixels[lateral + 2] = Math.min(255, Math.round(128 + diffZ * lateralWeight))
        pixels[lateral + 3] = Math.round(avgZ * lateralWeight)
      }
    }
  if (court)
    bakeCourtLight(
      court.binhai,
      height,
      court.horizon,
      ox - margin,
      oz - margin,
      pixels.subarray(nx * nz * skyLayers * 4),
      nx,
    )
  return skyTexture(pixels, depth)
}

function skyTexture(pixels: Uint8Array, depth: number) {
  const volume = new T.Data3DTexture(pixels, nx, nz, depth)
  volume.format = T.RGBAFormat
  volume.magFilter = volume.minFilter = T.LinearFilter
  volume.needsUpdate = true
  return volume
}

// Static outer shadow field, in metres above the local ground. Each cell
// records the highest intercept of a sun ray from a roof or tree crown.
// March along the dominant axis so thin walls cannot fall between samples.
export function bakeHorizon(height: Float32Array, sun: T.Vector3) {
  const scale = Math.max(Math.abs(sun.x), Math.abs(sun.z))
  const pixels = new Uint8Array(width * length)
  if (scale > 0 && sun.y > 0) {
    const slope = sun.y / scale
    const reach = Math.min(Math.ceil(64 / slope), Math.max(length, width))
    const steps = Array.from({ length: reach }, (_, i) => {
      const d = i + 1
      return { x: Math.round((sun.x * d) / scale), z: Math.round((sun.z * d) / scale), drop: slope * d }
    })
    for (let j = 0; j < length; j++)
      for (let i = 0; i < width; i++) {
        const k = i + j * width
        const h = height[k]
        if (h === 0) continue
        const top = h < 0 ? -h * 0.92 : h
        for (let s = 0; s < steps.length; s++) {
          const { x, z, drop } = steps[s]
          if (drop >= top || x > i || z > j || i - x >= width || j - z >= length) break
          const at = k - x - z * width
          pixels[at] = Math.max(pixels[at], Math.min(255, Math.round((top - drop) * 4)))
        }
      }
  }
  return horizonTexture(pixels)
}

function horizonTexture(pixels: Uint8Array) {
  const map = new T.DataTexture(pixels, width, length, T.RedFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// The outer sun field, sky lobes and courtyard bounce depend on this
// raster, not on the player's eye. Keep the exact original texture layouts
// so the surface atlas can still append its pages without a conversion.
const horizonBytes = width * length
const volumeBytes = nx * nz * (skyLayers + 1) * 4
export const skyFileBytes = 8 + horizonBytes + volumeBytes
export const skyMagic = 0x31594b53 // SKY1

export async function readCampusSky(signal: AbortSignal) {
  if (typeof DecompressionStream === 'undefined') return
  const file = await fetch(lightAssetUrl('binhai-sky-v1.bin'), { signal })
  if (!file.ok || !file.body) return
  const reader = file.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  const bytes = new Uint8Array(skyFileBytes)
  let cursor = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return cursor === bytes.length ? bytes : undefined
    if (cursor + value.length > bytes.length) {
      await reader.cancel()
      return
    }
    bytes.set(value, cursor)
    cursor += value.length
  }
}

function skyKey(height: Float32Array, sun: T.Vector3) {
  // Compare the actual inputs, including trees selected by the scene.
  // A different map revision must not inherit old building shadows.
  const data = new Uint32Array(height.buffer, height.byteOffset, height.length)
  let key = 2166136261
  for (let i = 0; i < data.length; i++) key = Math.imul(key ^ data[i]!, 16777619)
  for (const v of new Uint32Array(new Float32Array(sun.toArray()).buffer)) key = Math.imul(key ^ v, 16777619)
  return key >>> 0
}

export function campusSky(blocks: Footprint[], sites: TreeSite[], sun: T.Vector3, binhai: boolean, page?: Uint8Array) {
  const height = raster(blocks, sites)
  const key = binhai ? skyKey(height, sun) : 0
  if (binhai && page?.byteLength === skyFileBytes) {
    const header = new DataView(page.buffer, page.byteOffset, 8)
    if (header.getUint32(0, true) === skyMagic && header.getUint32(4, true) === key) {
      const horizon = horizonTexture(page.subarray(8, 8 + horizonBytes))
      const volume = skyTexture(page.subarray(8 + horizonBytes), skyLayers + 1)
      return { horizon, volume, key, cached: true }
    }
  }
  const horizon = bakeHorizon(height, sun)
  const volume = bakeSky(blocks, sites, sun, height, { binhai, horizon })
  return { horizon, volume, key, cached: false }
}

// Both fields use the same sun direction. Crossfade visibility in light
// space before direct BRDF evaluation so indirect light is never shadowed twice.
const distantShadow = `
  uniform sampler2D outerShade;
  #ifdef CROWN_PAGES
    ${canopyProjection}
  #endif
  float campusWeight(vec4 location){
    vec2 edge=min(location.xy,1.-location.xy);
    float nearWeight=smoothstep(.008,.09,min(edge.x,edge.y))
      *smoothstep(0.,.06,min(location.z,1.-location.z));
    #ifdef CROWN_PAGES
      vec2 fromEye=abs(location.xy-crownFocus.xy);
      nearWeight*=1.-crownFocus.z*smoothstep(.245,.336,max(fromEye.x,fromEye.y));
    #endif
    return nearWeight;
  }
  float campusSun(float nearSun,vec4 location,vec3 viewPos,vec3 normalVS,vec2 baked){
    float nearWeight=campusWeight(location);
    if(nearWeight>=1.)return nearSun;
    vec3 world=cameraPosition-viewPos*mat3(viewMatrix);
    vec3 p=world+normalVS*mat3(viewMatrix)*1.12;
    vec2 uv=(p.xz-vec2(${ox - margin}.,${oz - margin}.))/vec2(${width}.,${length}.);
    vec2 bounds=min(uv,1.-uv);
    float inside=smoothstep(0.,.026,min(bounds.x,bounds.y));
    #ifdef CROWN_PAGES
      vec2 invSize=1./vec2(textureSize(outerShade,0));
      uv=clamp(uv*vec2(${width}.,${length}.),vec2(.5),vec2(${width - 0.5},${length - 0.5}))*invSize;
    #endif
    float top=textureLod(outerShade,uv,0.).r*63.75;
    float farSun=1.-.91*inside*smoothstep(.15,1.92,top-p.y);
    farSun=mix(farSun,baked.x,baked.y);
    #ifdef CROWN_PAGES
      // The building charts and the bare masonry horizon exclude trees.
      // The near map includes them. Attenuate only the far contribution.
      if(crownRate>0.)farSun*=1.-treeShade(world,invSize);
    #endif
    return mix(farSun,nearSun,nearWeight);
  }
`
const direct = T.ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap\[ i \][^;]+?\)/,
  'campusSun($&, vDirectionalShadowCoord[ i ], vViewPosition, normal, bakedSun)',
)

const sampleSurface = `
  vec4 surfaceLight=vec4(0.);
  vec2 bakedSun=vec2(1.,0.);
  #ifdef CAMPUS_SURFACE_ATLAS
  #ifdef CAMPUS_PANELS
    surfaceLight=readPanelLight(vCampusPanel,bakedSun.x);
  #else
    vec3 receiverPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 receiverBasis=normalize(nonPerturbedNormal*mat3(viewMatrix));
    surfaceLight=readSurfaceLight(receiverPoint,receiverBasis,normalize(normal*mat3(viewMatrix)),bakedSun.x);
  #endif
    bakedSun.y=surfaceLight.a;
  #endif
`

const porch = mainPorch(true)
// Static receivers and the independent first-person lens query identical
// radiance in campus metres. Weight signed axis lobes by squared direction
// cosines, including for a glossy ray pointing away from the diffuse normal.
export const probeShader = `
  uniform highp sampler3D skyVolume;
  float skyOcclusion(vec3 dir, vec4 vertical, vec4 lateral) {
    vec2 sides=lateral.ra+sign(dir.xz)*(lateral.gb-128./255.);
    float y=dir.y>=0.?vertical.r:.6*vertical.g;
    return clamp(dot(dir*dir,vec3(.8*sides.x,y,.8*sides.y)),0.,1.);
  }
`

export const irradiance = (binhai: boolean, ground: boolean, rig = false) => `
  #include <lights_fragment_end>
  {
  ${rig ? `
  vec3 surfaceWorld=campusEye-eyeRotation*vViewPosition*.01;
  vec3 groundNormal=normalize(eyeRotation*normal);
  vec3 probePoint=surfaceWorld;
  ` : `
  vec3 campusEye=cameraPosition;
  vec3 surfaceWorld=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 groundNormal=normalize(normal*mat3(viewMatrix));
  // Bias static receivers towards free space to avoid sampling inside walls.
  vec3 probePoint=surfaceWorld+groundNormal*vec3(1.7,.42,2.4);
  `}
  vec2 area=(probePoint.xz-vec2(${ox}.,${oz}.))/vec2(${nx * dx}.,${nz * dz}.);
  float slice=min(${ny - 0.5},sqrt(max(0.,probePoint.y-.15)/.75)+.5);
  float layers=float(textureSize(skyVolume,0).z);
  vec4 probe=textureLod(skyVolume,vec3(area,slice/layers),0.);
  vec4 lateral=textureLod(skyVolume,vec3(area,(slice+${ny}.)/layers),0.);
  vec2 border=min(area,1.-area);
  float insideCampus=smoothstep(0.,.035,min(border.x,border.y));
  float cover=skyOcclusion(groundNormal,probe,lateral)*insideCampus;
  ${
    binhai
      ? `
  // The two porticoes are open below the roof, unlike a height-field solid.
  vec2 porchEdge=vec2(${porch.width / 2},${porch.depth / 2})-abs(surfaceWorld.xz-vec2(0.,${9 + porch.depth / 2}));
  vec2 libraryEdge=vec2(12.,2.9)-abs(surfaceWorld.xz-vec2(0.,-68.9));
  float canopy=max(smoothstep(-1.4,1.8,min(porchEdge.x,porchEdge.y))*(1.-smoothstep(${porch.height - 0.42},${porch.height},surfaceWorld.y)),
    smoothstep(-1.,1.4,min(libraryEdge.x,libraryEdge.y))*(1.-smoothstep(5.5,5.9,surfaceWorld.y)));
  `
      : `
  // The clock court portico opens to the north and on both sides. Bias
  // the diffuse sky loss toward the back of the arcade below the slab.
  vec2 arcade=vec2(${clockFront.halfSpan}-abs(surfaceWorld.x - ${X(45)}),
    surfaceWorld.z - ${clockFront.upper - clockFront.frontEdge});
  float canopy=smoothstep(-1.17,2.02,min(arcade.x,arcade.y))
    *(1.-smoothstep(${clockFront.shaft - 0.56},${clockFront.shaft},surfaceWorld.y))
    *(1.-smoothstep(${clockFront.frontEdge - clockFront.stepOut},${clockFront.frontEdge - clockFront.stepOut + 0.7},arcade.y));
  `
  }
  float openness=(1.-.76*cover)*(1.-.6*canopy);
  vec3 bounceColour=(vec3(.39,.22,.14)*probe.a+vec3(.047,.086,.044)*probe.b)*insideCampus;
  reflectedLight.indirectDiffuse*=mix(vec3(.86,.944,1.),vec3(1.),openness)*openness;
  reflectedLight.indirectDiffuse+=material.diffuseColor*bounceColour*(1.-.7*canopy);
  #ifdef STANDARD
    vec3 ray=reflect(normalize(surfaceWorld-campusEye),groundNormal);
    float specCover=skyOcclusion(ray,probe,lateral)*insideCampus;
    float specOpen=(1.-.93*specCover)*(1.-.78*canopy);
    float visibleEnv=mix(specOpen,openness,material.roughness*material.roughness);
    reflectedLight.indirectSpecular*=vec3(.1+.9*visibleEnv)+bounceColour;
  #endif
  #ifndef USE_ALPHATEST
  ${ground ? groundIrradiance(binhai, nx, nz, skyLayers) : ''}
  #endif
  float unbaked=1.;
  float ambientLevel=.56*openness;
  ${rig ? `
  if(layers>19. && surfaceWorld.y<5.){
    vec3 flux=readMovingLight(area,surfaceWorld.y,groundNormal);
    float amount=insideCampus*(1.-smoothstep(3.4,5.,surfaceWorld.y));
    unbaked=1.-amount;
    ambientLevel=mix(ambientLevel,dot(flux,vec3(.2126,.7152,.0722)),amount);
    reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*flux,amount);
  }` : `
  #ifdef CAMPUS_SURFACE_ATLAS
    unbaked=1.-surfaceLight.a;
    ambientLevel=mix(ambientLevel,dot(surfaceLight.rgb,vec3(.2126,.7152,.0722)),surfaceLight.a);
    reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,
      material.diffuseColor*surfaceLight.rgb,surfaceLight.a);
  #endif`}
  #ifdef CAMPUS_REFLECTIONS
    if(layers>19. && surfaceWorld.y<9. && material.roughness<.76){
      vec4 environment=localEnvironment(surfaceWorld,ray,material.roughness);
      // A darker adjacent room should not borrow an outdoor highlight.
      float attenuation=min(1.,ambientLevel/max(.05,environment.a));
      vec3 response=EnvironmentBRDF(normal,geometryViewDir,material.specularColor,
        material.specularF90,material.roughness);
      float weight=.82*insideCampus*(1.-smoothstep(5.,9.,surfaceWorld.y))
        *(1.-smoothstep(.56,.76,material.roughness));
      reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
        environment.rgb*response*attenuation,weight);
    }
  #endif
  ${
    binhai
      ? `
  // Pale granite returns sunlight to the soffit. The lobby has a separate
  // diffuse ceiling source that falls off across the entrance threshold.
  float entry=1.-smoothstep(9.5,11.,abs(surfaceWorld.x));
  float interior=entry*smoothstep(-8.,-7.,surfaceWorld.z)*(1.-smoothstep(8.3,9.02,surfaceWorld.z))
    *(1.-smoothstep(4.7,5.,surfaceWorld.y));
  float courtReturn=unbaked*canopy*smoothstep(6.,10.,surfaceWorld.z)*(.14+.11*max(0.,-groundNormal.y));
  float libraryVestibule=(1.-smoothstep(4.1,4.5,abs(surfaceWorld.x)))*smoothstep(-66.1,-65.4,surfaceWorld.z)
    *(1.-smoothstep(-60.95,-60.7,surfaceWorld.z))*(1.-smoothstep(4.4,4.6,surfaceWorld.y));
  float northReturn=unbaked*canopy*(1.-smoothstep(-68.,-65.,surfaceWorld.z))*(.082+.062*max(0.,-groundNormal.y));
  // Keep the soft return from the painted walls. The direct light from
  // the ceiling fittings is already included in the maps and probe lobes.
  float fillWeight=mix(.28,1.,unbaked);
  reflectedLight.indirectDiffuse+=material.diffuseColor*(vec3(.96,.91,.85)*northReturn+vec3(.35,.39,.4)*libraryVestibule*fillWeight);
  reflectedLight.indirectDiffuse+=material.diffuseColor*(vec3(1.,.91,.77)*courtReturn+vec3(.37,.36,.33)*interior*fillWeight);
  `
      : `
  float stepLight=unbaked*canopy*(.039+.067*max(0.,-groundNormal.y));
  reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(.86,.78,.68)*stepLight;
  `
  }
  }
`

export function applySky(
  material: T.Material,
  volume: T.Data3DTexture,
  binhai = true,
  outer?: T.DataTexture,
  footprint?: T.IUniform<T.Vector2>,
  field?: T.IUniform<T.Data3DTexture>,
  panels = false,
  vegetation?: { field?: T.Data3DTexture; wind: T.IUniform<T.Vector4> },
  bounds?: { sampler: T.IUniform<T.Texture>; ready: T.IUniform<boolean> },
) {
  if (!(material instanceof T.MeshStandardMaterial || material instanceof T.MeshLambertMaterial)) return
  const ground = volume.image.depth > skyLayers
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  const solid =
    !!footprint && material instanceof T.MeshStandardMaterial && !material.transparent && !material.alphaTest
  const grove = material.userData.grove ? vegetation?.field : undefined
  const grass = !!footprint && !!vegetation && !!material.userData.sward
  const cachedSun = outer && (solid || grass) ? bounds : undefined
  const crowns = outer?.userData.canopy
  const baked = !grove && !!field && !!outer && !material.transparent && !material.alphaTest
  const reflective =
    baked &&
    material instanceof T.MeshStandardMaterial &&
    (material.roughness < 0.8 || material.metalness > 0.08)
  material.customProgramCacheKey = () =>
    key +
    ':sky-volume-' +
    [binhai, !!outer, solid, ground, baked, reflective, panels, !!grove, !!vegetation, grass, !!cachedSun, !!crowns].join(':')
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    if (solid || grass) {
      shader.uniforms.sunFootprint = footprint!
      if (vegetation) shader.uniforms.shadowWind = vegetation.wind
      if (cachedSun) shader.uniforms.sunBoundsReady = cachedSun.ready
      const flags = (cachedSun ? '#define CACHED_SUN\n' : '') +
        (vegetation ? '#define TREE_SHADE\n' : '') + (grass ? '#define GRASS_SHADE\n' : '')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <shadowmap_pars_fragment>',
        '#include <shadowmap_pars_fragment>\n' + flags + softSun,
      )
      if (solid)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\n gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(18.)); gl_FragColor.a=clamp(roughnessFactor,.16,1.);',
        )
    }
    if (outer) {
      shader.uniforms.outerShade = cachedSun?.sampler ?? { value: outer }
      if (crowns) {
        shader.uniforms.crownRight = { value: crowns.right }
        shader.uniforms.crownUp = { value: crowns.up }
        shader.uniforms.crownRate = crowns.rate
        shader.uniforms.crownFocus = { value: crowns.focus }
      }
      const leaves = !!shader.uniforms.canopySun
      if (leaves)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <shadowmap_pars_fragment>',
          '#include <shadowmap_pars_fragment>\n' + canopyShadow,
        )
      const filter = solid || grass ? 'campusDisc' : leaves ? 'leafShadow' : 'getShadow'

      shader.fragmentShader =
        (crowns ? '#define CROWN_PAGES\n' : '') +
        distantShadow +
        shader.fragmentShader.replace(
          '#include <lights_fragment_begin>',
          sampleSurface +
            direct.replace('getShadow( directionalShadowMap', filter + '( directionalShadowMap'),
        )
    }
    shader.uniforms.skyVolume = grove ? { value: grove } : (field ?? { value: volume })
    if (panels) {
      shader.vertexShader =
        'attribute vec2 campusPanel; varying vec2 vCampusPanel;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvCampusPanel=campusPanel;',
        )
    }
    const charts = panels ? '#define CAMPUS_PANELS\n' + panelAtlas : surfaceAtlas
    shader.fragmentShader =
      probeShader +
      (reflective ? reflectionAtlas(binhai) : '') +
      (baked ? '#define CAMPUS_SURFACE_ATLAS\n' + charts : '') +
      shader.fragmentShader.replace('#include <lights_fragment_end>', grove ? groveIrradiance : irradiance(binhai, ground))
  }
}

// Draw the inlaid seal without the fallback material's painted lighting.
// Wait for an actual draw so outdoor views never allocate a second canvas.
export function lobbyLighting(
  scene: T.Scene,
  field: T.IUniform<T.Data3DTexture>,
  horizon: T.DataTexture,
  footprint: T.IUniform<T.Vector2>,
) {
  const floor = scene.getObjectByName('main-lobby-floor')
  if (!(floor instanceof T.Mesh) || !(floor.material instanceof T.MeshBasicMaterial)) return
  const flat = floor.material, receive = floor.receiveShadow
  const lit = new T.MeshStandardMaterial({
    color: flat.color,
    roughness: .38,
    envMapIntensity: .45,
  })
  lit.onBeforeRender = () => { lit.map ??= hallFloor(false, true) }
  applySky(lit, field.value, true, horizon, footprint, field)
  const enable = (active: boolean) => {
    floor.material = active ? lit : flat
    floor.receiveShadow = active || receive
  }
  return {
    enable,
    dispose() {
      enable(false)
      lit.map?.dispose()
      lit.dispose()
    },
  }
}
