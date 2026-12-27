import * as T from 'three'

// A compact display transform for the campus photographs. Both the input
// and the output use square-root spacing so a dark metal edge gets as
// much precision as white stone. Values in the scene remain linear HDR.
const size = 33
const white = 4.5

function lookup(data: Uint16Array) {
  const texture = new T.Data3DTexture(data, size, size, size)
  texture.type = T.HalfFloatType
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

export function campusGrade() {
  const data = new Uint16Array(size ** 3 * 4)
  const curve = (x: number) => (x * (1.52 * x + 0.405)) / (x * (1.52 * x + 0.75) + 0.425)
  const ramp = Array.from({ length: size }, (_, i) =>
    Math.sqrt(curve(white * (i / (size - 1)) ** 2) / curve(white)),
  )
  const encode = (x: number) => T.DataUtils.toHalfFloat(T.MathUtils.clamp(x, 0, 1))
  let index = 0
  for (const b of ramp)
    for (const g of ramp)
      for (const r of ramp) {
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
        const range = y * (1 - y)
        const sun = T.MathUtils.smoothstep(y, 0.38, 0.77)
        // Keep shaded paving cool and sunlit limestone warm. Compress
        // saturated brick and yellow-green foliage before gamut clipping.
        const brick = T.MathUtils.smoothstep(r - Math.max(g, b), 0.12, 0.45)
        const leaf = T.MathUtils.smoothstep(Math.min(g - r, g - b), 0.025, 0.21)
        const saturation = 1.06 - 0.105 * brick - 0.14 * leaf
        const tone = y + range * (0.74 * (y - 0.38) + 0.02)
        data[index++] = encode(tone + saturation * (r - y) + range * (0.061 * sun - 0.027))
        data[index++] = encode(tone + saturation * (g - y))
        data[index++] = encode(tone + saturation * (b - y) + range * (0.047 - 0.089 * sun))
        data[index++] = T.DataUtils.toHalfFloat(1)
      }
  return lookup(data)
}

// The street camera has a longer, almost linear midrange. A soft shoulder
// keeps the engraved stone legible on the sun-facing columns. Bake the
// display curve and the campus colour correction into the same lookup.
export function streetGrade() {
  const data = new Uint16Array(size ** 3 * 4)
  const levels = Array.from({ length: size }, (_, i) => white * (i / (size - 1)) ** 2)
  const encode = (linear: number, tint: number) => {
    const x = linear + .0019
    const peak = Math.max(0, x - .61)
    const tone = Math.min(.61, x) + .397 * peak / (peak + .397)
    return T.DataUtils.toHalfFloat(Math.sqrt(Math.min(1, tone * tint)))
  }
  let index = 0
  for (const b of levels)
    for (const g of levels)
      for (const r of levels) {
        const luma = .2126 * r + .7152 * g + .0722 * b
        const lit = T.MathUtils.smoothstep(luma, .32, .83)
        // Lift the middle greys without lifting black paint and dark cloth.
        const gain = 1.18 * (.59 + .41 * T.MathUtils.smoothstep(luma, .004, .18))
        const saturation = .93 - .064 * T.MathUtils.smoothstep(r - Math.max(g, b), .15, .49)
        data[index++] = encode((luma + (r - luma) * saturation) * gain, 1.006 + .032 * lit)
        data[index++] = encode((luma + (g - luma) * saturation) * gain, 1)
        data[index++] = encode((luma + (b - luma) * saturation) * gain, 1.04 - .078 * lit)
        data[index++] = T.DataUtils.toHalfFloat(1)
      }
  return lookup(data)
}

export const displayTransform = `
  uniform highp sampler3D colourGrade;
  vec3 develop(vec3 radiance) {
    vec3 coord=sqrt(clamp(radiance/${white},0.,1.));
    vec3 response=textureLod(colourGrade,(coord*${size - 1}.+.5)/${size}.,0.).rgb;
    return response*response;
  }
`
