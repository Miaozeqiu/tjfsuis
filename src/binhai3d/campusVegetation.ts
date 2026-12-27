import * as T from 'three'
import type { Model } from './model'
import type { View } from './routes'
import { width, depth, left, top } from './ground'
import { roadMargin } from './roads'
import { footprintPath } from './footprint'
import { lake } from '../campus/binhaiPlan'
import { inPicnic, meadowPaint } from './meadow'
import { clockSun, sunOffset } from './daylight'
import { createWind, type Wind } from '../vegetation/wind'
import { grassField } from '../vegetation/field'
import { turfGLSL } from '../vegetation/land'
import { windTrees } from './windTrees'
import { windShrubs } from './windShrubs'

const lakeside: View = {
  name: '映清湖南岸',
  stand: [-179, 21],
  at: [-177.8, 7],
  distance: 13,
  elevation: 1.2,
  angle: 0,
  tilt: 6,
}

const garden: View = {
  name: '南门花园',
  stand: [-18, 126],
  at: [-8, 124],
  distance: 11,
  elevation: 1.2,
  angle: 0,
  tilt: 9,
}

const gardenWalk: View = {
  ...garden,
  stand: [-11.55, 119.35],
  at: [-11.38, 105],
  distance: 9,
  tilt: 7.4,
}

// Navigation distinguishes lawn from pavement, while the painted plan
// distinguishes planted areas from similarly walkable courtyards. Make a
// single edge-distance mask for both the root sampler and the ground shader.
function planting(world: Model, nav: HTMLCanvasElement, land: T.Texture, city: boolean) {
  const scale = 2,
    w = width * scale,
    h = depth * scale
  const plan = document.createElement('canvas')
  plan.width = w
  plan.height = h
  const ctx = plan.getContext('2d')!
  ctx.drawImage(land.image as HTMLCanvasElement, 0, 0, w, h)
  ctx.scale(scale, scale)
  ctx.translate(-left, -top)
  ctx.fillStyle = '#000'
  if (!city) ctx.fill(new Path2D(lake))
  // Leave half a metre around walls, including rotated building corners.
  ctx.lineWidth = 1
  ctx.lineJoin = 'round'
  for (const building of world.blocks) {
    const footprint = footprintPath(building)
    ctx.fill(footprint)
    ctx.stroke(footprint)
  }
  if (!city) ctx.fillRect(3, -387, 151, 291) // sports pitches
  const rgb = ctx.getImageData(0, 0, w, h).data
  const route = nav.getContext('2d')!.getImageData(0, 0, width, depth).data
  const mask = new Uint8Array(w * h)
  for (let y = 1; y < depth - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const walk = route[(y * width + x) * 4]
      if (city ? !walk : walk !== 85 || roadMargin(x + left + 0.5, y + top + 0.5) < 3.28) continue
      for (let q = 0; q < 4; q++) {
        const i = (y * 2 + (q >> 1)) * w + 2 * x + (q & 1)
        const k = i * 4
        // City turf and coloured rubber pitches share the same walk mask.
        if (city && rgb[k] < 111) continue
        if (rgb[k + 1] > rgb[k] + 12 && rgb[k + 1] > rgb[k + 2] + 36) mask[i] = 255
      }
    }
  // Two distance sweeps produce a mown border instead of a square cut.
  for (let i = w; i < mask.length - w; i++)
    if (mask[i])
      mask[i] = Math.min(
        mask[i],
        mask[i - w] + 51,
        mask[i - 1] + 51,
        mask[i - w - 1] + 72,
        mask[i - w + 1] + 72,
      )
  for (let i = mask.length - w - 1; i >= w; i--)
    if (mask[i])
      mask[i] = Math.min(
        mask[i],
        mask[i + w] + 51,
        mask[i + 1] + 51,
        mask[i + w + 1] + 72,
        mask[i + w - 1] + 72,
      )
  const texture = new T.DataTexture(mask, w, h, T.RedFormat)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  function height(x: number, z: number) {
    const u = (x - left) * scale - 0.5,
      v = (z - top) * scale - 0.5
    if (u <= 0 || v <= 0 || u >= w - 1 || v >= h - 1) return 0
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      k = j * w + i
    const amount =
      (mask[k] * (1 - a) + mask[k + 1] * a) * (1 - b) + (mask[k + w] * (1 - a) + mask[k + w + 1] * a) * b
    if (amount < 39 || (!city && inPicnic(x, z, 0.12))) return 0
    const edge = T.MathUtils.smoothstep(
      amount + 14 * Math.sin(x * 3.6 + Math.sin(z * 2.6)) + 19 * Math.cos(z * 4.7 - x * 1.37),
      32,
      213,
    )
    const height =
      (0.036 + 0.334 * edge) *
      (0.924 + 0.101 * Math.sin(x * 0.96 - z * 0.41) + 0.069 * Math.cos(x * 2.07 + z * 0.94))
    if (height < 0.05) return 0
    // Clip the city lawns shorter than the grass around the lake.
    if (city) return height * 0.49
    if (Math.abs(x + 19.6) < 6.75 && Math.abs(z - 112.5) < 2) {
      const aisle = Math.abs(z - 112.5 - 0.53 * Math.sin((x + 21) * 1.11))
      return height * (0.17 + 0.83 * T.MathUtils.smoothstep(aisle, 0.17, 1.24))
    }
    return height
  }
  return { height, texture }
}

function groundCover(mat: T.MeshLambertMaterial, texture: T.Texture, wind: Wind, autumn: boolean, city: boolean) {
  const layer = city ? '#include <color_fragment>' : meadowPaint
  const base = mat.onBeforeCompile,
    key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + ':meadow-' + autumn + ':' + city
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer)
    Object.assign(shader.uniforms, wind.uniforms, { uLawnArea: { value: texture } })
    shader.fragmentShader =
      turfGLSL +
      'uniform sampler2D uLawnArea;\n' +
      shader.fragmentShader.replace(
        layer,
        `
      ${layer}
      ${city ? 'vec2 fieldPos=pavement.xy;' : ''}
      vec2 lawnUV=(fieldPos-vec2(${left}.,${top}.))/vec2(${width}.,${depth}.);
      float planted=smoothstep(.045,.49,texture2D(uLawnArea,lawnUV).r);
      float horizon=1.-smoothstep(29.,79.,length(vViewPosition));
      if(planted*horizon>0.){
        vec3 under=turf(fieldPos,length(vViewPosition),25.);
        under=under*vec3(.86,.81,.91)+vec3(.046,.027,.029);
        ${autumn ? 'under=mix(under,vec3(.39,.282,.061),.44);' : ''}
        ${city
          ? 'diffuseColor.rgb=mix(diffuseColor.rgb,under*vec3(.77,.72,.78),planted*horizon*.56);'
          : 'albedo=mix(albedo,under*lightness,fieldMask*planted*horizon*(.96-.68*glade));'}
      }
    `,
      )
  }
}

export function campusVegetation(world: Model, nav: HTMLCanvasElement, renderer: T.WebGLRenderer, streetHeight?: (x: number, z: number) => number) {
  const city = !!streetHeight
  const wind = createWind()
  const u = wind.uniforms
  u.uSun.value.copy(city ? clockSun : sunOffset).normalize()
  const trees = windTrees(world, renderer, wind)
  windShrubs(world, wind, trees.atlas)
  const { breeze, subject } = world.grove!
  const terrain = world.scene.getObjectByName(city ? 'machang-ground' : 'campus-terrain') as T.Mesh<
    T.BufferGeometry,
    T.MeshLambertMaterial
  >
  const soil = planting(world, nav, terrain.material.map!, city)
  const compact = Math.min(innerWidth, innerHeight) < 600 || window.matchMedia('(pointer: coarse)').matches
  // Only the direct view sees the fine blades. The reflection still
  // sees the moving turf below them and all the trees.
  const bladeLayer = 8
  const meadow = grassField(world.scene, wind, {
    layer: bladeLayer,
    height: soil.height,
    ground: streetHeight ?? (() => 0),
    campus: true,
    autumn: !world.daylight,
    compact,
  })
  groundCover(terrain.material, soil.texture, wind, !world.daylight, city)
  return {
    arrival(view?: string | null) {
      if (city) return
      if (view === 'meadow') return lakeside
      if (view === 'garden') return garden
      if (view === 'hedge') return gardenWalk
    },
    update(camera: T.PerspectiveCamera, driving: boolean) {
      u.uClock.value = breeze.x
      if (driving) u.uFoot.value.set(subject.x, subject.z, 1.78)
      else u.uFoot.value.set(breeze.y, breeze.z, 0.84)
      camera.layers.enable(bladeLayer)
      trees.update(camera.position)
      meadow.update(camera)
    },
    dispose() {
      trees.dispose()
      meadow.dispose()
      wind.dispose()
      soil.texture.dispose()
    },
  }
}
