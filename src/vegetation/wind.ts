import * as T from 'three'

export function randomSource(seed: number) {
  let state = seed >>> 0
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A tileable lattice with independent values in the third (time) direction.
// Bake the octaves once. The GPU only needs filtered samples on each blade.
function lattice(n: number, seed: number) {
  const random = randomSource(seed)
  const grid = Float32Array.from({ length: n * n * n }, () => random() * 2 - 1)
  const wrap = (i: number) => ((i % n) + n) % n
  const smooth = (x: number) => x * x * (3 - 2 * x)
  return (x: number, y: number, z = 0) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z)
    const a = wrap(i),
      b = wrap(i + 1),
      c = wrap(j) * n,
      d = wrap(j + 1) * n
    const tx = smooth(x - i),
      ty = smooth(y - j)
    function layer(l: number) {
      const p = n * n * wrap(l)
      return (
        (grid[p + a + c] * (1 - tx) + grid[p + b + c] * tx) * (1 - ty) +
        (grid[p + a + d] * (1 - tx) + grid[p + b + d] * tx) * ty
      )
    }
    const f = smooth(z - k)
    return layer(k) * (1 - f) + layer(k + 1) * f
  }
}
const byte = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255)

function layOfGrass() {
  const n = 256,
    data = new Uint8Array(n * n * 4)
  const a = lattice(5, 742),
    b = lattice(9, 541),
    c = lattice(18, 72),
    d = lattice(36, 250)
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n
      const x0 = a(5 * u, 5 * v),
        y0 = a(5 * u, 5 * v, 2)
      const u1 = u + 0.078 * x0 + 0.023 * b(9 * u, 9 * v),
        v1 = v + 0.072 * y0 + 0.018 * b(9 * u, 9 * v, 3)
      const u2 = u1 + 0.016 * c(18 * u1, 18 * v1, 6),
        v2 = v1 + 0.015 * c(18 * u1, 18 * v1, 10)
      const comb = b(9 * u2, 9 * v2) * 0.56 + c(18 * u2, 18 * v2) * 0.31 + d(36 * u2, 36 * v2) * 0.13
      data[k++] = byte(0.5 + 0.56 * (0.45 * y0 + 0.99 * comb))
      data[k++] = byte(0.5 + 0.54 * (0.53 * x0 + 0.54 * b(u2 * 9, v2 * 9, 4) + 0.2 * c(18 * u2, 18 * v2, 2)))
      data[k++] = byte(0.5 + 0.57 * (0.6 * a(5 * u, 5 * v, 1) + 0.4 * c(18 * u1, 18 * v1, 8)))
      data[k++] = byte(0.5 + 0.55 * (0.7 * b(u1 * 9, v1 * 9, 7) + 0.3 * d(u2 * 36, v2 * 36, 26)))
    }
  const texture = new T.DataTexture(data, n, n)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

function turbulentAir() {
  const n = 48,
    data = new Uint8Array(n ** 3 * 4)
  const broad = lattice(4, 41),
    wave = lattice(8, 599),
    eddy = lattice(16, 85)
  for (let z = 0, k = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * 4) / n,
          v = (y * 4) / n,
          w = (z * 4) / n
        const a = broad(u, v, w),
          b = wave(2 * u, 2 * v, 2 * w),
          c = eddy(4 * u, 4 * v, 4 * w)
        data[k++] = byte(0.5 + 0.61 * (a * 0.72 + b * 0.38 + c * 0.18))
        data[k++] = byte(
          0.5 + 0.61 * (broad(u + 1.5, v + 2.14, w + 0.7) * 0.8 + wave(u * 2, v * 2, w * 2 + 3) * 0.4),
        )
        data[k++] = byte(Math.abs(a) * 0.57 + Math.abs(b) * 0.35 + Math.abs(c) * 0.2)
        data[k++] = byte(0.5 + 0.5 * c)
      }
  const texture = new T.Data3DTexture(data, n, n, n)
  texture.format = T.RGBAFormat
  texture.type = T.UnsignedByteType
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.wrapR = texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export function createWind() {
  const flow = layOfGrass(),
    air = turbulentAir()
  const uniforms = {
    uFlowMap: { value: flow },
    uAirMap: { value: air },
    uClock: { value: 0 },
    uWind: { value: 1 },
    uSun: { value: new T.Vector3(-0.69, 0.55, -0.48).normalize() },
    uFoot: { value: new T.Vector3(1e4, 1e4, 0) },
    uComb: { value: 1 },
    uShine: { value: 1 },
    uVariety: { value: 1 },
    uTransfer: { value: 1 },
    uTone: { value: 1 },
    uTransmission: { value: 1 },
    uFlutter: { value: 1 },
  }
  return {
    uniforms,
    dispose() {
      flow.dispose()
      air.dispose()
    },
  }
}
export type Wind = ReturnType<typeof createWind>

export const windGLSL = `
uniform highp sampler3D uAirMap;
uniform float uClock;
uniform float uWind;
uniform vec3 uSun;
// Advection bends neighbouring blades together. Advancing through the volume
// evolves each gust even if the camera tracks it along the ground.
vec3 gustAt(vec2 p){
  vec2 s=mat2(.933,.36,-.36,.933)*p;
  vec3 uv=vec3((s.x-uClock*2.08)*.078, s.y*.052, uClock*.033);
  vec4 a=texture(uAirMap,uv);
  vec4 b=texture(uAirMap,uv*vec3(1.91,1.73,1.31)+vec3(.27,-uClock*.013,.53)+.079*a.yxw);
  return vec3(smoothstep(.244,.809, .75*a.x+.27*b.x+.14*(a.z-.31)),
              (a.y-.5)*1.49+(b.y-.5)*.61, b.w-.5);
}
`
