import * as T from 'three'
import { assetUrl } from '../assetUrl'

// Layout shared with scripts/campus-light/bake.py. Append the baked data
// to the sky volume: the detailed brick and ground materials already use
// every fragment sampler available on a 16-unit WebGL 2 device.
const width = 224, height = 256, baseLayers = 19, tableLayers = 8
const diffuseLayers = 6 * 3, reflectionLayers = 12 * 2
const firstSurface = tableLayers + diffuseLayers + reflectionLayers
const row = width * 4, stride = row * height
const headerSize = 12

function allocate(header: DataView, machang: boolean) {
  const layers = header.getUint16(8, true)
  if (header.getUint32(0) !== 0x434c4d31 || header.getUint16(4, true) !== width ||
      header.getUint16(6, true) !== height || header.getUint16(10, true) !== +machang ||
      layers <= firstSurface || layers % 2 || layers + baseLayers > 256)
    throw Error('Invalid campus light atlas')
  return new Uint8Array(stride * (baseLayers + layers))
}

export async function readLightAtlas(machang: boolean, signal: AbortSignal) {
  const name = machang ? 'machangdao' : 'binhai'
  const file = await fetch(assetUrl('/game/real/' + name + '-light-v1.bin'), { signal })
  if (!file.ok || !file.body) throw Error('Campus lighting unavailable')
  // Decode into the final texture, one slab at a time. Don't keep another
  // uncompressed campus in memory, or wait for the last packet to unfilter it.
  const stream = file.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  const header = new Uint8Array(headerSize)
  let data: Uint8Array | undefined
  let received = 0, cursor = baseLayers * stride
  try {
    for (;;) {
      const { value, done } = await stream.read()
      if (done) break
      let start = 0
      if (!data) {
        start = Math.min(headerSize - received, value.length)
        header.set(value.subarray(0, start), received)
        received += start
        if (received < headerSize) continue
        data = allocate(new DataView(header.buffer), machang)
      }
      const end = cursor + value.length - start
      data.set(value.subarray(start), cursor)
      while (cursor < end) {
        const base = cursor - cursor % stride
        const stop = Math.min(end, base + stride)
        for (let i = Math.max(cursor, base + row); i < stop; i++) data[i] += data[i - row]!
        cursor = stop
      }
    }
  } catch (error) {
    void stream.cancel().catch(() => {})
    throw error
  }
  if (!data || cursor !== data.length) throw Error('Incomplete campus light atlas')
  return data
}

export function attachAtlas(data: Uint8Array, sky: T.Data3DTexture) {
  if (sky.image.width !== width || sky.image.height !== height || sky.image.depth !== baseLayers)
    throw Error('Campus sky dimensions changed')
  data.set(sky.image.data as Uint8Array)
  const field = new T.Data3DTexture(data, width, height, data.length / stride)
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

// The marble is a batch of independent quads, including the wrapping of
// the round columns. Those strips are narrower than a world-chart texel.
// Give them unique UVs in the unused half of the final page-table slice.
// The collector exports these exact coordinates along with the vertices.
export function unwrapPanels(geometry: T.BufferGeometry) {
  const pos = geometry.getAttribute('position')
  const uv = new T.BufferAttribute(new Uint16Array(pos.count * 2), 2)
  const v = (i: number) => new T.Vector3().fromBufferAttribute(pos, i)
  const panels = []
  for (let i = 0; i < pos.count; i += 4) {
    const origin = v(i)
    const span = (k: number) => Math.ceil(v(i + k).distanceTo(origin) * 6)
    panels.push({ i, w: span(1), h: span(3) })
  }
  let x = 0, y = height / 2, bottom = y
  for (const { i, w, h } of panels.sort((a, b) => b.h - a.h)) {
    if (x + w >= width) {
      x = 0
      y = bottom
    }
    if (w >= width || y + h >= height) return false
    uv.setXY(i, x, y)
    uv.setXY(i + 1, x + w, y)
    uv.setXY(i + 2, x + w, y + h)
    uv.setXY(i + 3, x, y + h)
    x += w + 1
    bottom = Math.max(bottom, y + h + 1)
  }
  geometry.setAttribute('campusPanel', uv)
  return true
}

export const panelAtlas = `
  varying vec2 vCampusPanel;
  vec4 readPanelLight(vec2 coord, out float directMask) {
    directMask=1.;
    ivec3 dims=textureSize(skyVolume,0);
    if(dims.z<=${baseLayers})return vec4(0.);
    vec3 uv=vec3(coord+.5,${baseLayers + tableLayers - 0.5})/vec3(dims);
    vec4 value=textureLod(skyVolume,uv,0.);
    directMask=max(0.,value.a*2.-1.);
    return vec4(value.rgb*value.rgb*1.65,step(.49,value.a));
  }
`

// Static and instanced meshes share world-space UV charts. The page table
// selects a chart by room, axis and side, not by the repeated texture UV.
// Bilinear coverage normalises all channels at cutouts and page borders.
export const surfaceAtlas = `
  vec4 readSurfaceLight(vec3 p, vec3 basis, vec3 n, out float directMask) {
    directMask=1.;
    ivec3 dims=textureSize(skyVolume,0);
    if(dims.z<=${baseLayers})return vec4(0.);
    vec3 grid=(p-vec3(-278.61,-6.63,-767.61))*.125;
    if(any(lessThan(grid,vec3(0.)))||any(greaterThanEqual(grid,vec3(70.,8.,128.))))return vec4(0.);
    vec3 a=abs(basis);
    int axis=a.x>max(a.y,a.z)?0:(a.y>a.z?1:2);
    if(a[axis]<.86)return vec4(0.);
    int face=axis+(basis[axis]<0.?3:0);
    ivec3 cell=ivec3(grid);
    int key=cell.x+70*(cell.y+8*(cell.z+128*face));
    ivec3 slot=ivec3(key%224,(key/224)%256,${baseLayers}+key/(224*256));
    vec4 tile=floor(texelFetch(skyVolume,slot,0)*255.+.5);
    if(tile.w<1.)return vec4(0.);
    vec3 local=fract(grid);
    vec2 plane=axis==0?local.yz:(axis==1?local.zx:local.xy);
    vec2 uv=(tile.xy+1.+plane*(tile.w-2.))/vec2(dims.xy);
    float z=tile.z+${baseLayers}.+.5;
    vec4 aux=textureLod(skyVolume,vec3(uv,(z+1.)/float(dims.z)),0.);
    if(aux.a<.08)return vec4(0.);
    vec4 light=textureLod(skyVolume,vec3(uv,z/float(dims.z)),0.)/aux.a;
    vec3 dir=aux.rgb/aux.a;
    float mismatch=abs(light.a-local[axis])*8.;
    float coverage=smoothstep(.08,.85,aux.a)*smoothstep(.86,.98,a[axis])*(1.-smoothstep(.08,.39,mismatch));
    vec2 tangent=axis==0?n.yz:(axis==1?n.zx:n.xy);
    float normalResponse=clamp(1.+1.48*dot(tangent,dir.rg*2.-1.),.67,1.33);
    directMask=dir.b;
    return vec4(light.rgb*light.rgb*1.65*normalResponse,coverage);
  }
`

// Interpolate the three height levels separately from the six directional
// lobes. Hardware Z filtering must never cross from one axis into the next.
export const movingAtlas = `
  vec3 readMovingLight(vec2 area, float h, vec3 n) {
    float layer=clamp((h-.8),0.,1.)+clamp((h-1.8)/1.6,0.,1.);
    float d=float(textureSize(skyVolume,0).z);
    float lower=min(1.,floor(layer));
    float slice=${baseLayers + tableLayers}.+.5+lower*6.;
    vec3 col=vec3(0.);
    for(int axis=0;axis<3;axis++){
      float slot=slice+float(axis)+(n[axis]<0.?3.:0.);
      vec3 lo=textureLod(skyVolume,vec3(area,slot/d),0.).rgb;
      vec3 hi=textureLod(skyVolume,vec3(area,(slot+6.)/d),0.).rgb;
      col+=mix(lo*lo,hi*hi,layer-lower)*(n[axis]*n[axis]);
    }
    return col*1.65;
  }
`

// One octahedral tile per local environment. Project the reflected ray to
// each probe's box before interpolation, so walls shift as the player walks.
// Roughness selects between two prefiltered neighbours on the volume Z axis.
export function reflectionAtlas(binhai: boolean) {
  return `
  #define CAMPUS_REFLECTIONS
  vec4 environmentGrid(vec3 point, vec3 rayW, float rough, vec2 xy, bool dense) {
    float pitch=dense?8.:16.;
    vec2 base=floor(xy),part=fract(xy);
    vec4 total=vec4(0.);
    float level=smoothstep(.17,.74,rough);
    vec3 safe=mix(rayW,vec3(1.e-6),lessThan(abs(rayW),vec3(1.e-6)));
    for(int i=0;i<4;i++){
      vec2 corner=vec2(i%2,i/2);
      vec2 delta=(part-corner)*pitch;
      vec3 local=vec3(delta.x,point.y-1.85,delta.y);
      vec3 bound=vec3(pitch,rayW.y<0.?-1.85:12.,pitch);
      bound.xz*=sign(safe.xz);
      vec3 reach=(bound-local)/safe;
      float t=max(0.,min(min(reach.x,reach.y),reach.z));
      vec3 projected=local+rayW*max(.01,t);
      vec3 d=mix(projected/max(.0001,length(projected)),rayW,rough);
      vec2 uv=d.xz/max(1.e-5,dot(abs(d),vec3(1.)));
      if(d.y<0.)uv=(1.-abs(uv.yx))*mix(vec2(-1.),vec2(1.),greaterThanEqual(uv,vec2(0.)));
      vec2 index=clamp(base+corner,vec2(0.),dense?vec2(13.,31.):vec2(34.,63.));
      float slot=dense ? 2240.+index.x+14.*index.y : index.x+35.*index.y;
      vec2 tile=vec2(mod(slot,14.),mod(floor(slot/14.),16.));
      vec2 coord=(16.*tile+8.+7.*uv)/vec2(224.,256.);
      float s=${baseLayers + tableLayers + diffuseLayers}.5+2.*floor(slot/224.)+level;
      vec4 sampleEnv=textureLod(skyVolume,vec3(coord,s/float(textureSize(skyVolume,0).z)),0.);
      vec2 w=1.-abs(part-corner);
      total+=vec4(sampleEnv.rgb*sampleEnv.rgb,sampleEnv.a)*(w.x*w.y);
    }
    return total*2.;
  }
  vec4 localEnvironment(vec3 point, vec3 rayW, float rough) {
    vec2 fine=(point.xz-vec2(${binhai ? '-48.,-120.' : '-88.,-424.'}))*.125;
    vec2 edge=min(fine,vec2(13.,31.)-fine);
    float blend=smoothstep(0.,1.,min(edge.x,edge.y));
    if(blend>=1.)return environmentGrid(point,rayW,rough,fine,true);
    vec2 coarse=(point.xz+vec2(272.,752.))/16.;
    vec4 broad=environmentGrid(point,rayW,rough,coarse,false);
    if(blend<=0.)return broad;
    return mix(broad,environmentGrid(point,rayW,rough,fine,true),blend);
  }
  `
}
