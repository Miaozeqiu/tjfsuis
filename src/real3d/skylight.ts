import {
  DataUtils,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  type Vector3,
} from 'three'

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
// A single periodic, mipmapped channel for the fine cloud edges that
// fall below a texel in the 2K panorama at street level.
// Generate once on load rather than running a noise loop on every pixel.
export function cloudField() {
  const width = 512
  const field = new Float32Array(width * width)
  let seed = 36871
  let weight = 0
  for (let n = 8; n <= 256; n *= 2) {
    const grid = new Float32Array(n * n)
    for (let i = 0; i < grid.length; i++) grid[i] = (seed = (seed * 16807) % 2147483647) / 2147483647
    const scale = n / width,
      amplitude = (8 / n) ** 0.7
    weight += amplitude
    for (let y = 0; y < width; y++) {
      const row = Math.floor(y * scale)
      const a = row * n,
        b = ((row + 1) % n) * n
      const dy = y * scale - row,
        ty = dy * dy * (3 - 2 * dy)
      for (let x = 0; x < width; x++) {
        const col = Math.floor(x * scale),
          last = (col + 1) % n
        const dx = x * scale - col,
          tx = dx * dx * (3 - 2 * dx)
        const lo = grid[a + col] * (1 - tx) + grid[a + last] * tx
        const hi = grid[b + col] * (1 - tx) + grid[b + last] * tx
        field[y * width + x] += (lo + ty * (hi - lo)) * amplitude
      }
    }
  }
  const texture = new DataTexture(
    Uint8Array.from(field, (x) => (255 * x) / weight),
    width,
    width,
    RedFormat,
  )
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export const skyDome = `
  varying vec3 pos;
  uniform sampler2D panorama;
  #ifdef MORNING_SKY
  uniform sampler2D cloudNoise;
  #endif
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
    #ifdef MORNING_SKY
      // Intersect the view ray with a high cloud layer. Shrink the
      // features towards the horizon and retain the HDR sun opening.
      vec2 p=d.xz*vec2(.208,.188)/max(.085,d.y+.048);
      vec2 drift=vec2(texture2D(cloudNoise,.57*p).r,texture2D(cloudNoise,.43*p.yx).r)-.5;
      p+=drift*.11;
      float bank=texture2D(cloudNoise,p).r;
      float curl=texture2D(cloudNoise,3.73*vec2(p.y,-p.x)).r-.5;
      float fleck=texture2D(cloudNoise,p*10.1).r-.5;
      float density=bank+.53*curl+.34*fleck+.079*clamp(y-.8,-.24,1.);
      float cover=smoothstep(.459,.745,density)*smoothstep(.085,.21,d.y);
      float thickness=smoothstep(.39,.72,bank-.27*curl);
      vec3 scattered=mix(vec3(1.58,1.49,1.34),vec3(.675,.751,.858),thickness);
      scattered+=vec3(.45,.315,.18)*sunward+.21*fleck;
      sky=mix(sky,scattered,cover*(.612-.5*smoothstep(.78,1.,sunward)));
    #endif
    gl_FragColor=vec4(mix(horizonColour(sunward),sky,smoothstep(.02,.175,d.y)),1.);
    #include <colorspace_fragment>
  }
`
