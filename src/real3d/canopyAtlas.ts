import * as T from 'three'
import { lightAssetUrl } from '../assetUrl'
import type { TreeSite } from '../binhai3d/scenery'

// Coordinates in the two axes of the orthographic sunlight, in metres.
// Four-metre tiles have a gutter on all sides. The first 384² samples
// reserve GBA for sunBounds and R still contains the masonry horizon.
// Below that square GB hold moments and A stores library shadow depths.
export const canopyLayout = {
  magic: 0x3254454c, left: -352, bottom: -192, columns: 224, rows: 128,
  tile: 4, table: 384, header: 16, maxSize: 3072,
}
const { magic, left, bottom, columns, rows, tile, table, header, maxSize } = canopyLayout

export function canopyKey(skyKey: number, trees: TreeSite[]) {
  // In addition to the skyline, include each individual bearing and
  // species. Two rotations of a tree have the same height raster.
  let hash = skyKey
  for (const tree of trees) {
    for (const value of [tree.x, tree.z, tree.h, tree.width, tree.angle, tree.index, +!!tree.willow,
      +!!(tree.avenue || tree.treePit), tree.form?.leanX ?? 0, tree.form?.azimuth ?? tree.angle, tree.form?.coverage ?? 1])
      hash = Math.imul(hash ^ Math.round(value * 4096), 16777619)
  }
  return hash >>> 0
}

export async function readCanopy(signal: AbortSignal, small: boolean) {
  if (typeof DecompressionStream === 'undefined') return
  const file = await fetch(lightAssetUrl(small ? 'binhai-canopy-small-v1.bin' : 'binhai-canopy-v1.bin'), { signal })
  if (!file.ok || !file.body) return
  const reader = file.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  const prefix = new Uint8Array(header)
  let received = 0, data: Uint8Array | undefined, cursor = 0
  const info = new DataView(prefix.buffer)
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    let start = 0
    if (!data) {
      start = Math.min(value.byteLength, header - received)
      prefix.set(value.subarray(0, start), received)
      received += start
      if (received !== header) continue
      const w = info.getUint16(8, true), h = info.getUint16(10, true)
      if (info.getUint32(0, true) !== magic || info.getUint16(12, true) !== (small ? 2 : 4) ||
        w !== (small ? 720 : 1152) || h < (small ? 1152 : 1536) || h > maxSize || w > 1152 || (small && w * h > 1152 * 1152)) {
        await reader.cancel()
        return
      }
      data = new Uint8Array(4 * w * h)
    }
    if (cursor + value.length - start > data.length) {
      await reader.cancel()
      return
    }
    data.set(value.subarray(start), cursor)
    cursor += value.length - start
  }
  if (!data || cursor !== data.length) return
  return { data, key: info.getUint32(4, true), width: info.getUint16(8, true), height: info.getUint16(10, true),
    density: info.getUint16(12, true) }
}

// Keep one sampler and program even when a slow connection delivers the
// pages after the first frame. Only swap storage between renders. The sky
// baker still owns its original red horizon.
export function canopyTexture(horizon: T.DataTexture, key: number, sun: T.Vector3) {
  const { data, width, height } = horizon.image
  const map = new T.DataTexture(data, width, height, T.RedFormat)
  const right = new T.Vector3(sun.z, 0, -sun.x).normalize()
  const up = new T.Vector3().crossVectors(sun, right).normalize()
  const rate = { value: 0 }
  const focus = new T.Vector3()
  map.userData.canopy = { right, up, rate, focus }
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const offset = new T.Vector3()
  return {
    map,
    install(page: Awaited<ReturnType<typeof readCanopy>>) {
      if (!page || page.key !== key || rate.value) return false
      map.dispose()
      map.image = { data: page.data, width: page.width, height: page.height }
      map.format = T.RGBAFormat
      rate.value = page.density
      map.needsUpdate = true
      return true
    },
    track(light: T.DirectionalLight, eye: T.Vector3) {
      // The sun only recentres after 19 m. Fade around the actual walker
      // in the sun plane, so crossing that threshold doesn't move a seam.
      const span = light.shadow.camera.right * 2
      offset.subVectors(eye, light.target.position)
      focus.set(0.5 + offset.dot(right) / span, 0.5 + offset.dot(up) / span,
        span === 128 && rate.value ? 1 - T.MathUtils.smoothstep(eye.y, 3, 8) : 0)
    },
  }
}

// Filter visibility and its first height moment, not depth including the
// sky. Project the receiver itself so a shadow climbs a wall and a roof
// above the canopy stays sunlit. No extra sampler on 16-unit hardware.
export const canopyProjection = `
  uniform vec3 crownRight,crownUp,crownFocus;
  uniform float crownRate;
  float treeShade(vec3 world,vec2 invSize){
    vec2 q=(vec2(dot(world,crownRight),dot(world,crownUp))-vec2(${left}.,${bottom}.))/${tile}.;
    if(any(lessThan(q,vec2(0.)))||any(greaterThanEqual(q,vec2(${columns}.,${rows}.))))return 0.;
    vec2 page=floor(texelFetch(outerShade,ivec2(q)+ivec2(${table},0),0).gb*255.+.5);
    if(page.x==0.&&page.y==0.)return 0.;
    float span=crownRate*${tile}.;
    vec2 uv=(page*(span+2.)+1.+fract(q)*span)*invSize;
    vec2 moment=textureLod(outerShade,uv,0.).gb;
    float height=16.*moment.y/max(.001,moment.x);
    return moment.x*smoothstep(.04,1.14,height-world.y);
  }
`
