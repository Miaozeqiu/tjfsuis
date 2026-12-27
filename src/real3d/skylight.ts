import { DataUtils, type DataTexture, type Vector3 } from 'three'

// The bright gap in kloppenheim_06 is at column 1255 of 2048. Register
// it before the first upload so the dome, water, glazing and PMREM all
// reflect the same daylight. Only move the highlight, never the horizon.
export function alignSky(map: DataTexture, direction: Vector3) {
  const { width, height, data } = map.image
  const bearing = 0.5 + Math.atan2(direction.z, direction.x) / (2 * Math.PI)
  const shift = (width + Math.round((1255 / 2048 - bearing) * width)) % width
  const stride = 4 * width
  const buffer = data.slice(0, 4 * shift)
  for (let y = 0; shift && y < height; y++) {
    const start = y * stride
    buffer.set(data.subarray(start, start + buffer.length))
    data.copyWithin(start, start + buffer.length, start + stride)
    data.set(buffer, start + stride - buffer.length)
  }
  // The source HDR has a low, very bright opening in the clouds. Retain
  // cloud contrast but compress its energy before placing the new sun.
  const { fromHalfFloat: read, toHalfFloat: pack } = DataUtils
  const knee = pack(1.5)
  for (let i = 0; i < (height * stride) / 2; i += 4) {
    if (data[i] <= knee) continue
    const r = read(data[i])
    const scale = (1.5 + (r - 1.5) / (1 + (r - 1.5) * 0.84)) / r
    for (let c = 0; c < 3; c++) data[i + c] = pack(read(data[i + c]) * scale)
  }
  const elevation = Math.asin(direction.y / direction.length())
  const x = Math.round(bearing * width - 0.5)
  const y = Math.round((0.5 - elevation / Math.PI) * height - 0.5)
  const radius = Math.ceil(height * 0.083)
  const stretch = Math.max(0.1, Math.cos(elevation))
  const span = Math.min(width / 2, Math.ceil(radius / stretch))
  for (let row = Math.max(0, y - radius); row <= Math.min(height - 1, y + radius); row++) {
    for (let col = -span; col <= span; col++) {
      const r2 = ((row - y) ** 2 + (col * stretch) ** 2) / (radius * radius)
      if (r2 >= 1) continue
      const a = 14 * Math.exp(-r2 * 850) + 0.9 * (1 - r2) ** 3
      const p = 4 * (row * width + ((x + col + width) % width))
      data[p] = pack(read(data[p]) + a)
      data[p + 1] = pack(read(data[p + 1]) + a * 0.93)
      data[p + 2] = pack(read(data[p + 2]) + a * 0.81)
    }
  }
  map.needsUpdate = true
}

export const horizonColour = `
  vec3 horizonColour(float facing) {
    float lowSun=smoothstep(.62,1.,facing);
    return mix(vec3(.69,.79,.895),vec3(1.32,.844,.465),lowSun*lowSun);
  }
`

// The panorama contains a field and buildings very close to the horizon.
// Replace them with the same distant air in the main and reflected views.
export const skyDome = `
  varying vec3 pos;
  uniform sampler2D panorama;
  uniform vec3 solar;
  ${horizonColour}
  void main(){
    vec3 d=normalize(pos);
    vec2 uv=vec2(.5+atan(d.z,d.x)*.159155,.5+asin(clamp(d.y,-1.,1.))*.31831);
    vec3 incident=texture2D(panorama,uv).rgb;
    float sunward=max(dot(d,solar),0.);
    float y=dot(incident,vec3(.2126,.7152,.0722));
    // Keep the luminance structure in banks of clouds. Per-channel compression
    // would flatten the cloud edges and desaturate the blue between them.
    vec3 sky=incident*vec3(.49,.69,.94)/(.91+.52*y);
    float rim=smoothstep(.52,1.,sunward)*smoothstep(.55,1.45,y);
    sky+=vec3(.26,.17,.07)*rim;
    gl_FragColor=vec4(mix(horizonColour(sunward),sky,smoothstep(.02,.175,d.y)),1.);
    #include <colorspace_fragment>
  }
`
