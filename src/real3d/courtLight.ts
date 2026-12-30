import type * as T from 'three'
import { clockFront } from '../machang3d/clockFront'
import { X } from '../machang3d/projection'

// Project diffuse light from the open ground onto +X, -X, +Z and -Z.
// This is the lower hemisphere of the sky probes. Use denser sampling
// around the entrances and quadratic height spacing near the pavement.
const nx = 65,
  nz = 45,
  ny = 13,
  directions = 20,
  elevations = 8
const rise = 0.31,
  first = 0.52,
  spacing = 1.5
function origin(binhai: boolean) {
  return binhai ? [0, 18] : [X(45), clockFront.upper - 10]
}

// Each sector has the same horizontal direction. March once, from the
// steepest (closest) floor intersection to the farthest. A wall that blocks
// one elevation also blocks every shallower ray beyond it.
function hemisphere(y: number, stride: number) {
  return Array.from({ length: directions }, (_, j) => {
    const a = ((j + 0.5) * Math.PI * 2) / directions,
      x = Math.cos(a),
      z = Math.sin(a)
    const offset = (d: number) => Math.round(x * d) + stride * Math.round(z * d)
    let last = 0
    const samples = []
    for (let i = 0; i < elevations; i++) {
      const tilt = ((i + 0.5) * Math.PI) / (2 * elevations)
      const distance = y * Math.tan(tilt)
      if (distance > 85) break
      const through = []
      for (let d = last + 1.25; d < distance - 0.52; d += 1.25 + 0.076 * d)
        through.push({ offset: offset(d), height: y * (1 - d / distance) })
      // Two cosines: the solid-angle element and the vertical receiver.
      samples.push({
        through,
        offset: offset(distance),
        weight: (Math.sin(tilt) ** 2 * Math.PI) / (directions * elevations),
      })
      last = distance
    }
    return { x, z, samples }
  })
}

export function bakeCourtLight(
  binhai: boolean,
  height: Float32Array,
  horizon: T.DataTexture,
  left: number,
  back: number,
  pixels: Uint8Array,
  stride: number,
) {
  const { width, data } = horizon.image
  const [cx, cz] = origin(binhai)
  // Store the thirteen tiles in one otherwise unused slice of the sky
  // volume. Several full-detail surfaces already use all 16 texture units.
  const across = Math.floor(stride / nx)
  if (!across || pixels.length < 4 * stride * nz * Math.ceil(ny / across))
    throw Error('Insufficient sky slice')
  const ground = new Float32Array(height.length)
  for (let j = Math.floor(cz) - 123; j <= cz + 123; j++)
    for (let i = Math.floor(cx) - 137; i <= cx + 137; i++) {
      const k = Math.floor(i - left) + width * Math.floor(j - back)
      // Light granite, paths and lawn return different amounts of sunlight.
      const paving = binhai
        ? Math.abs(i) < 35 && j > 9 && j < 93
        : Math.abs(i - cx) < 29 && (j > cz - 4 || j < cz - 22 || Math.abs(i - cx) > 19)
      const light = data[k] < 1 ? 1 : data[k] < 5 ? 0.69 : 0.36
      ground[k] = light * (paving ? 1 : 0.46)
    }
  for (let layer = 0; layer < ny; layer++) {
    const y = first + rise * layer * layer
    const rays = hemisphere(y, width)
    for (let iz = 0; iz < nz; iz++)
      for (let ix = 0; ix < nx; ix++) {
        const x = cx + (ix - (nx - 1) / 2) * spacing,
          z = cz + (iz - (nz - 1) / 2) * spacing
        const k = Math.floor(x - left) + width * Math.floor(z - back)
        if (height[k] > y) continue
        let east = 0,
          west = 0,
          south = 0,
          north = 0
        for (let r = 0; r < rays.length; r++) {
          const ray = rays[r]
          let sum = 0,
            transmission = 1
          rayMarch: for (let s = 0; s < ray.samples.length; s++) {
            const sample = ray.samples[s]
            for (let j = 0; j < sample.through.length; j++) {
              const step = sample.through[j]
              const obstruction = height[k + step.offset]
              if (obstruction > step.height) break rayMarch
              if (-obstruction > step.height) transmission = 0.52
            }
            const hit = k + sample.offset
            if (height[hit] > 0) break
            if (height[hit] < 0) transmission = 0.52
            sum += sample.weight * ground[hit] * transmission
          }
          if (ray.x > 0) east += ray.x * sum
          else west -= ray.x * sum
          if (ray.z > 0) south += ray.z * sum
          else north -= ray.z * sum
        }
        // A flat, fully lit half-space integrates to 0.5 for a vertical normal.
        const p = 4 * (ix + nx * (layer % across) + stride * (iz + nz * Math.floor(layer / across)))
        pixels[p] = Math.min(255, Math.round(510 * east))
        pixels[p + 1] = Math.min(255, Math.round(510 * west))
        pixels[p + 2] = Math.min(255, Math.round(510 * south))
        pixels[p + 3] = Math.min(255, Math.round(510 * north))
      }
  }
}

export function groundIrradiance(binhai: boolean, stride: number, rows: number, nSky: number) {
  const [cx, cz] = origin(binhai)
  const across = Math.floor(stride / nx)
  return `
  {
    vec2 groundTile=(surfaceWorld.xz+groundNormal.xz*1.37-vec2(${cx},${cz}))/vec2(${nx * spacing},${nz * spacing})+.5;
    float borderDist=max(abs(groundTile.x-.5),abs(groundTile.y-.5));
    if(borderDist<.499 && abs(groundNormal.y)<.97 && surfaceWorld.y<${first + rise * (ny - 1) ** 2}){
      float levelG=sqrt(max(0.,surfaceWorld.y-${first})/${rise});
      vec2 floorsG=clamp(floor(levelG)+vec2(0.,1.),0.,${ny - 1}.);
      vec4 tileUV=(vec4(mod(floorsG,${across}.),floor(floorsG/${across}.)).xzyw+groundTile.xyxy)
        *vec2(${nx / stride},${nz / rows}).xyxy;
      float atlasSlice=${nSky + 0.5}/float(textureSize(skyVolume,0).z);
      vec4 loG=textureLod(skyVolume,vec3(tileUV.xy,atlasSlice),0.);
      vec4 hiG=textureLod(skyVolume,vec3(tileUV.zw,atlasSlice),0.);
      vec4 weightsG=max(vec4(groundNormal.x,-groundNormal.x,groundNormal.z,-groundNormal.z),0.);
      float groundG=dot(mix(loG,hiG,fract(levelG)),weightsG*weightsG);
      groundG*=(1.-smoothstep(.42,.49,borderDist))*(1.-smoothstep(${ny - 3}.,${ny - 1}.,levelG));
      groundG*=1.-.81*canopy;
      reflectedLight.indirectDiffuse+=material.diffuseColor*${binhai ? 'vec3(.49,.458,.392)' : 'vec3(.234,.214,.181)'}*groundG*(1.-.54*groundNormal.y);
    }
  }
  `
}
