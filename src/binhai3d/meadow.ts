import * as T from 'three'

// Paint a seamless 13 m swatch once. The road shader supplies metric coordinates
// so blades retain their size on long triangles and across the two sides of a path.
export function meadowTexture() {
  const tile = document.createElement('canvas')
  const n = (tile.width = tile.height = 1024)
  const c = tile.getContext('2d')!
  let state = 4761
  const random = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  c.fillStyle = '#99b768'
  c.fillRect(0, 0, n, n)
  function wrap(x: number, y: number, r: number, paint: (u: number, v: number) => void) {
    for (let u = x > n - r ? x - n : x; u < n + r; u += n)
      for (let v = y > n - r ? y - n : y; v < n + r; v += n) paint(u, v)
  }
  const swatches = ['#628c52', '#cddb84', '#84ad64', '#efd694', '#649258', '#b9ce7c']
  for (let i = 0; i < 540; i++) {
    const size = i < 60 ? 140 : 36
    const r = (0.44 + random()) * size
    const col = swatches[i % swatches.length]
    wrap(random() * n, random() * n, r, (x, y) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, col + (i < 60 ? 'a1' : '49'))
      g.addColorStop(1, col + '00')
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
    })
  }
  const paint = ['#fff5af47', '#435d2d30', '#c4dc5c51', '#fdeb724f', '#68903943']
  for (let i = 0; i < 10400; i++) {
    const a = random() * 6.28
    const dx = Math.sin(a),
      dy = Math.cos(a)
    const w = 1.2 + random() * 2.4,
      h = 3 + random() * 7
    c.fillStyle = paint[i % paint.length]
    wrap(n * random(), n * random(), 17, (x, y) => {
      c.beginPath()
      for (let j = -1; j <= 1; j++) {
        const u = x + dy * j * w,
          v = y - dx * j * w
        c.moveTo(u, v)
        c.quadraticCurveTo(
          u + dx * h * 0.37 - dy * w,
          v + dy * h * 0.37 + dx * w,
          u + dx * h + dy * j * w,
          v + dy * h - dx * j * w,
        )
        c.lineTo(u + dy * w, v - dx * w)
      }
      c.fill()
    })
  }
  const tex = new T.CanvasTexture(tile)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Let the large, warm field colour carry the lawn. The same swatch is
// used at full contrast on the running track and for the paving grain.
export const meadowPaint = `
  vec2 fieldPos=roadCoord.xy;
  vec3 brush=texture2D(lawnPaint,fieldPos/13.).rgb;
  vec3 drift=texture2D(lawnPaint,mat2(.8,.6,-.6,.8)*fieldPos/37.).rgb;
  float fieldMask=smoothstep(.02,.115,albedo.g-albedo.r)*smoothstep(.06,.19,albedo.g-albedo.b);
  // A softly worn strip through the southern grass, fading to individual
  // brush strokes near the edges. Keep the cadastral path & curb intact.
  vec2 local=fieldPos-vec2(-19.6,112.5);
  float dist=abs(local.y-.53*sin((local.x+1.4)*1.11));
  float glade=(1.-smoothstep(.09,.94,dist+.61*(brush.g-.49)))*(1.-smoothstep(2.,7.,abs(local.x+.38)));
  // Preserve large-scale colour and shade as the blades become subpixel.
  float nearGrass=1.-smoothstep(13.,68.,length(vViewPosition));
  vec3 grassTint=mix(vec3(.338,.494,.164),brush*vec3(1.22,1.13,1.),.055+.17*nearGrass);
  grassTint*=.928+.15*drift.g;
  grassTint=mix(grassTint,vec3(.61,.414,.224)*(.85+.29*brush.g),glade*.48);
  float lightness=clamp(albedo.g/.49,.19,1.1);
  albedo=mix(albedo,grassTint*lightness,fieldMask*.96);
`

// The track map is twice as tall as it is wide. Read the same seamless
// lawn at two scales for short, brushed turf between the painted lines.
// Use mipmapped samples and fade the nap before the overview.
export const pitchPaint = `
  vec2 pitch=vMapUv*vec2(1.,2.);
  vec3 blades=texture2D(lawnPaint,pitch*17.).rgb;
  vec3 tufts=texture2D(lawnPaint,mat2(.8,.6,-.6,.8)*pitch*6.).rgb;
  float lawn=smoothstep(.045,.145,albedo.g-max(albedo.r,albedo.b));
  float closeUp=1.-smoothstep(8.,43.,length(vViewPosition));
  float nap=(blades.r-.32)*.52+(tufts.g-.48)*.62;
  albedo*=1.+nap*lawn*closeUp;
`

export const picnic = { x: -22.735, z: 108.94, angle: 0.28, w: 1.14, d: 0.838 }
const co = Math.cos(picnic.angle),
  si = Math.sin(picnic.angle)
export function inPicnic(x: number, z: number, margin: number) {
  const dx = x - picnic.x,
    dz = z - picnic.z
  return Math.abs(dx * co - dz * si) < picnic.w + margin && Math.abs(dx * si + dz * co) < picnic.d + margin
}
