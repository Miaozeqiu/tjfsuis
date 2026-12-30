import * as T from 'three'
import { lightAssetUrl } from '../assetUrl'

// The independent Binhai field covers roots through treetops. Never append
// it to the facade pages or hold a second copy inside the CS2 light atlas.
const width = 224,
  depth = 256,
  levels = 6
const row = width * 4,
  stride = row * depth

export async function readGroveLight(signal: AbortSignal) {
  if (typeof DecompressionStream === 'undefined') return
  const file = await fetch(lightAssetUrl('binhai-grove-v1.bin'), { signal })
  if (!file.ok || !file.body) throw Error('Grove lighting unavailable')
  const bytes = await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const header = new DataView(bytes)
  if (
    bytes.byteLength !== 12 + stride * levels * 2 ||
    header.getUint32(0) !== 0x47525631 ||
    header.getUint16(4, true) !== width ||
    header.getUint16(6, true) !== depth ||
    header.getUint16(8, true) !== levels ||
    header.getUint16(10, true) !== 2
  )
    throw Error('Invalid grove light field')
  const data = new Uint8Array(bytes, 12)
  for (let k = 0; k < data.length; k += stride)
    for (let i = k + row; i < k + stride; i++) data[i] += data[i - row]!
  const field = new T.Data3DTexture(data, width, depth, 2 * levels)
  field.name = 'binhai-grove'
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

// Both samples are on the same vertical grid. Clamp before addressing
// either hemisphere so hardware interpolation never crosses the seam.
export const groveIrradiance = `
  #include <lights_fragment_end>
  {
    vec3 plantWorld=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 N=normalize(normal*mat3(viewMatrix));
    vec2 uv=(plantWorld.xz+vec2(280.,768.))/vec2(560.,1024.);
    float z=(.5+clamp((plantWorld.y-.4)/3.,0.,5.))/12.;
    vec4 sky=textureLod(skyVolume,vec3(uv,z),0.);
    vec4 earth=textureLod(skyVolume,vec3(uv,z+.5),0.);
    vec2 slope=(vec2(sky.a,earth.a)*255.-128.)/126.;
    vec3 top=sky.rgb*sky.rgb*1.65;
    vec3 bottom=earth.rgb*earth.rgb*1.65;
    vec3 mean=.5*(top+bottom);
    vec3 oriented=mix(bottom,top,.5+.5*N.y)+mean*dot(slope,N.xz);
    // The reverse of a thin leaf sees the other hemisphere. Keep the
    // direct solar lobe separate so shadows are only applied once.
    #ifdef LEAF_SURFACE
      oriented=mix(oriented,mean,.36*leaf);
      oriented*=.43+.94*shoot.w;
    #endif
    float visibility=clamp(dot(mean,vec3(.44,1.5,.19)),.18,1.);
    vec3 ambient=material.diffuseColor*max(.055*mean,oriented);
    #ifdef LEAF_SURFACE
      // The cuticle also reflects the broad, cool sky in the shade.
      // Reuse the two hemisphere reads rather than adding a cube lookup
      // to each of the overlapping leaves. The far canopy integrates it.
      vec3 eye=normalize(vViewPosition);
      float viewCos=abs(dot(eye,blade));
      float reflectedY=(reflect(-eye,blade)*mat3(viewMatrix)).y;
      float edge=pow4(saturate(1.-viewCos));
      float wax=(.021+.16*edge*(1.-cuticle))*(.32+.68*shoot.w)*(1.-.12*gold);
      vec3 skyReflection=mix(bottom,top,smoothstep(-.65,.7,reflectedY));
      ambient+=skyReflection*leaf*wax*(1.-.77*distant);
    #endif
    reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,ambient,.88);
    reflectedLight.indirectSpecular*=visibility;
  }
`
