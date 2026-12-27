import * as T from 'three'

// A single strip wrapped around the horizon. All panes on a facade sample
// the same view, without rendering a second copy of the campus per frame.
export function campusReflection(daylight = true) {
  const canvas = document.createElement('canvas')
  const w = 2048
  const h = 512
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  let state = 713
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const sky = c.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#649bea')
  sky.addColorStop(0.465, '#8cc0f9')
  sky.addColorStop(0.585, '#e3e8f8')
  sky.addColorStop(0.65, daylight ? '#d7e1e5' : '#ffdecc')
  sky.addColorStop(0.66, '#a191a2')
  sky.addColorStop(0.74, '#a6a0ae')
  sky.addColorStop(1, '#75758c')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)

  function ellipse(x: number, y: number, rx: number, ry: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    c.fill()
  }
  for (let i = 0; i < 24; i++) {
    const x = 110 + rand() * (w - 220),
      y = 58 + rand() * 198
    for (let j = -3; j <= 3; j++) {
      ellipse(x + j * 22, y + Math.abs(j) * 3, 34, 7 + rand() * 19, '#fffcf46b')
    }
  }
  // Distant roofs behind the tree line.
  c.save()
  c.translate(0, 172)
  c.scale(0.5, 0.5)
  for (let x = 30; x < w * 2 - 180; x += 190 + rand() * 126) {
    const width = 85 + rand() * 87,
      y = 249 + rand() * 48
    c.fillStyle = '#ad94a0'
    c.fillRect(x, y, width, 338 - y)
    c.fillStyle = '#976c84'
    c.beginPath()
    c.moveTo(x - 4, y)
    c.lineTo(x + 12, y - 14)
    c.lineTo(x + width - 12, y - 14)
    c.lineTo(x + width + 4, y)
    c.fill()
    c.fillStyle = '#ffe4cf'
    c.fillRect(x - 4, y, width + 8, 3)
    for (let u = x + 7; u < x + width - 8; u += 13) {
      for (let v = y + 8; v < 327; v += 16) {
        c.fillStyle = rand() < 0.18 ? '#ffdfba' : '#756c8a'
        c.fillRect(u, v, 6, 10)
      }
    }
  }
  for (let x = 30; x < w * 2 - 30; x += 25 + rand() * 72) {
    const y = 258 + rand() * 53
    const warm = !daylight && rand() < 0.47
    c.fillStyle = '#685a76'
    c.fillRect(x - 2, y, 4, 344 - y)
    ellipse(x + 4, 344, 19, 2, '#7b648b99')
    ellipse(x, y + 6, 21, 20, '#716689')
    for (let j = 0; j < 13; j++) {
      const u = x + (rand() - 0.5) * 36
      const v = y + rand() * 33 - 24
      ellipse(u, v, 7 + rand() * 9, 9 + rand() * 10, daylight ? '#445849' : warm ? '#b6818c' : '#6979a0')
      ellipse(u - 3, v - 6, 9, 8, daylight ? '#82976d' : warm ? '#f3ada0' : '#97a4c3')
    }
  }
  c.restore()
  c.fillStyle = '#e5cfc6'
  c.fillRect(0, 350, w, 2)
  c.fillRect(0, 386, w, 1)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  return map
}

// Reflect a sight line expressed in the facade's horizontal/vertical axes.
// The panorama repeats in longitude only, keeping derivatives at the seam small.
export const reflectionGLSL = `
  vec3 reflectedView(sampler2D panorama, vec2 slope, float bearing) {
    float azimuth = atan(slope.x, 1.);
    float elevation = atan(slope.y, length(vec2(1.,slope.x)));
    vec2 uv = vec2(.527 + (bearing + azimuth) * .159155, .358 + elevation * .74);
    vec3 view = texture2D(panorama, uv, 1.65).rgb;
    vec3 sky = mix(vec3(.12,.155,.255),vec3(.3,.53,.86),smoothstep(-.1,.31,elevation));
    return mix(sky, view, .66);
  }
`
