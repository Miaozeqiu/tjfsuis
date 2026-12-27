import * as T from 'three'
import { facadeSections } from './facadeSections'
import type { WindowMirror } from './windowMirror'

type Bay = ReturnType<ReturnType<typeof facadeSections>['position']>
const stone = '#d8cdbc',
  metal = '#cbc9bf',
  seal = '#303937',
  granite = '#857e72',
  iron = '#464d48'

// A14/A15 establish the mirrored footprint, pale returns, red hips and
// glazing under the eaves. Furnishings and glazing details are estimates.
function bay({ shell, frameBar: bar, glassPane, detail }: Bay, mid: number, width: number, door: boolean) {
  const opening = door ? 2.067 : 1.967
  const l = mid - opening / 2,
    r = mid + opening / 2
  const lower = door ? 0.184 : 0.775,
    head = door ? 2.947 : 3.031
  const wall = (x: number, y: number, w: number, h: number, c: string) => shell(x, y, -0.163, w, h, 0.326, c)
  const flank = (width - opening) / 2
  for (const s of [-1, 1]) {
    const x = mid + (s * (width + opening)) / 4
    wall(x, 1.992, flank, 3.444, stone)
    shell(x, 0.144, -0.119, flank, 0.288, 0.324, granite)
  }
  if (door) {
    shell(mid, 0.075, 0.259, opening + 0.38, 0.195, 1.35, '#928a7e')
    shell(mid, 0.17, 0.254, opening + 0.451, 0.064, 1.399, '#b6ada2')
    for (const d of [0.775, 0.819, 0.864]) detail(mid, 0.203, d, opening + 0.26, 0.006, 0.017, iron)
  } else {
    wall(mid, lower / 2, opening, lower, stone)
    shell(mid, 0.144, -0.119, opening, 0.288, 0.324, granite)
    shell(mid, lower - 0.051, -0.08, opening + 0.21, 0.133, 0.45, '#c2b8a5')
    detail(mid, lower - 0.125, 0.091, opening + 0.132, 0.019, 0.037, iron)
  }
  wall(mid, (3.714 + head) / 2, opening, 3.714 - head, stone)
  shell(mid, head + 0.07, 0.04, opening + 0.26, 0.143, 0.161, '#e4dacb')
  // Three planes: a shadowed reveal, gasket and front of the metal frame.
  for (const x of [l, r]) {
    shell(x, 1.93, 0.031, 0.098, 2.22, 0.102, '#ebe5da')
    bar(x, (lower + head) / 2, -0.187, 0.101, head - lower, 0.149, metal)
    detail(x + (x === l ? 0.056 : -0.056), (lower + head) / 2, -0.225, 0.047, head - lower, 0.087, seal)
  }
  for (const y of [lower, head, door ? 2.43 : 2.34]) {
    bar(mid, y, -0.196, opening, 0.086, 0.129, metal)
    detail(mid, y - 0.038, -0.217, opening, 0.033, 0.092, seal)
  }
  const n = door ? 2 : 3
  for (let i = 1; i < n; i++)
    bar(l + (i * opening) / n, (lower + head) / 2, -0.186, door ? 0.1 : 0.062, head - lower, 0.133, metal)
  for (let i = 0; i < n; i++) {
    const u = l + ((i + 0.5) * opening) / n
    glassPane(u, lower, opening / n, head - lower, -0.253, 'clear')
    if (door) {
      bar(u, 0.303, -0.166, opening / n - 0.043, 0.207, 0.107, '#7f8580')
      bar(u, 1.245, -0.168, opening / n - 0.05, 0.069, 0.11, metal)
      detail(u, 1.344, -0.239, opening / n - 0.115, 0.045, 0.012, '#6e988f')
      const x = mid + (i ? 1 : -1) * 0.145
      for (const y of [0.917, 1.539]) detail(x, y, -0.07, 0.04, 0.042, 0.165, seal)
      bar(x, 1.23, 0.018, 0.037, 0.728, 0.042, '#ad9868')
      detail(mid + (i ? 1 : -1) * 0.776, 2.319, -0.336, 0.247, 0.091, 0.082, '#737c7c')
    } else {
      detail(u, 1.52, -0.191, opening / n, 0.041, 0.095, metal)
      for (const y of [0.85, 2.25])
        detail(u - (opening / n) * 0.5 + 0.06, y, -0.148, 0.045, 0.13, 0.069, iron)
    }
  }
  if (door) {
    shell(mid, 3.246, 0.62, 2.893, 0.115, 1.477, '#909f9d')
    bar(mid, 3.231, 1.352, 2.967, 0.114, 0.085, metal)
    for (const s of [-1, 1]) {
      const x = mid + s * 1.195
      bar(x, 3.106, 0.305, 0.056, 0.075, 0.81, iron)
      bar(x, 2.995, 0.282, 0.058, 0.072, 0.594, iron, -0.496)
    }
  } else {
    // Partly open angled Venetian slats. Leave a clear strip over the desk.
    const count = 4 + Math.floor(10 * (0.5 + 0.5 * Math.sin(21.89 * mid)))
    for (let i = 0; i < count; i++)
      detail(mid, head - 0.068 - i * 0.065, -0.386, opening - 0.025, 0.021, 0.081, '#b4b1a2', 0.519)
    for (const s of [-1, 1])
      detail(mid + s * 0.721, head - count * 0.032, -0.389, 0.01, count * 0.066, 0.012, iron)
  }
}
export function gatehouses(maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const rooms = facadeSections(maps, mirror, 'gatehouse', () => {
    const mat = new T.MeshStandardMaterial({ roughness: 0.789, envMapIntensity: 0.48 })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.renderTex = { value: maps.render }
      shader.fragmentShader =
        'uniform sampler2D renderTex;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 coord=vec2(p.x+p.z,p.y);
    vec3 mineral=texture2D(renderTex,coord/2.54).rgb;
    float streak=texture2D(renderTex,coord*vec2(.77,.11)).g;
    diffuseColor.rgb*=(.747+.86*mineral)*(.83+.54*streak)*(.67+.33*smoothstep(.02,.43,p.y));
   `,
        )
    }
    return mat
  })
  // The outer bays meet the boundary on an angle. Stop the first panel
  // short of the glazing, with only the low stone footing returning to it.
  function fence(side: number) {
    const count = side > 0 ? 19 : 24
    for (let i = -1; i <= count; i++) {
      const x = 46 + i * 5.77
      const { shell, frameBar: bar, detail } = rooms.position(side * x, 190, 0)
      if (i >= 0) {
        shell(0, 1.017, 0, 0.482, 2.086, 0.482, '#b8a997')
        shell(0, 2.06, 0, 0.56, 0.116, 0.55, '#dad1bd')
        shell(0, 0.218, 0, 0.536, 0.489, 0.536, '#857968')
        for (let j = 1; j <= 4; j++) detail(0, 0.473 + j * 0.313, 0, 0.489, 0.014, 0.49, '#827566')
      }
      if (i === count) break
      shell(2.885 * side, 0.185, 0, 5.77, 0.432, 0.27, '#bcb09c')
      shell(2.885 * side, 0.424, 0, 5.77, 0.071, 0.317, '#c8bdaa')
      const left = i < 0 ? 1.86 : 0.23,
        span = 5.54 - left
      const steel = '#39413f'
      for (const h of [0.543, 1.54, 1.793]) bar((left + span / 2) * side, h, 0, span, 0.061, 0.073, steel)
      const n = Math.round(span / 0.193)
      for (let j = 0; j < n; j++) {
        const u = (left + (j * span) / n) * side
        bar(u, 1.178, 0, j % 7 === 0 ? 0.055 : 0.032, 1.47, 0.039, steel)
        detail(u, 1.867, 0, 0.052, 0.043, 0.052, '#606660')
      }
    }
  }
  function lodge(x: number, yaw: number, side: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    fence(side)
    const interior = rooms.position(x, 186, yaw)
    const { shell, frameBar: bar, detail } = interior
    const face = (u: number, d: number, a = 0) =>
      rooms.position(x + c * u + s * d, 186 - s * u + c * d, yaw + a)
    for (const sign of [-1, 1]) {
      const front = face(0, sign * 3.6, sign < 0 ? Math.PI : 0)
      const flank = face(sign * 6.65, 0, (sign * Math.PI) / 2)
      for (let j = 0; j < 4; j++) {
        const mid = (j - 1.5) * 3.325
        bay(front, mid, 3.325, sign === 1 && side * mid < -4)
      }
      for (const u of [-1.8, 1.8]) {
        // The end pier of the sign meets the inside return at this bay.
        if (sign === -side && sign * u < 0) {
          flank.shell(u, 1.992, -0.163, 3.6, 3.444, 0.326, stone)
          flank.shell(u, 0.144, -0.119, 3.6, 0.288, 0.324, granite)
        } else bay(flank, u, 3.6, false)
      }
      // Rainwater pipe and two collar straps on the back corners.
      bar(sign * 6.27, 1.977, -3.706, 0.11, 3.68, 0.112, '#a09686')
      for (const y of [0.51, 2.63, 3.48]) detail(sign * 6.27, y, -3.709, 0.148, 0.046, 0.161, metal)
      for (const u of [-6.557, 6.557]) shell(u, 1.996, sign * 3.506, 0.251, 3.528, 0.245, '#bfb7aa')
      bar(0, 3.833, sign * 3.953, 13.997, 0.115, 0.135, '#acaa9e')
    }
    shell(0, 0.071, 0, 12.95, 0.141, 6.93, '#827e75')
    shell(0, 3.57, 0, 12.97, 0.23, 6.97, '#b2aea5')
    shell(0, 1.76, -2.07, 12.69, 3.37, 0.126, '#a59e8d')
    shell(side * 3.28, 1.72, 0.429, 0.147, 3.29, 4.95, '#a49b89')
    for (const k of [-1, 1]) {
      shell(k * 2.65, 0.51, 2.202, 4.36, 0.748, 0.647, '#776351')
      bar(k * 2.65, 0.911, 2.202, 4.5, 0.078, 0.774, '#c9b69b')
      for (const off of [-1.23, 0.58]) {
        const u = k * (2.65 + off)
        bar(u, 1.127, 2.22, 0.082, 0.399, 0.081, iron)
        bar(u, 1.368, 2.22, 0.68, 0.41, 0.072, '#303436')
        detail(u, 1.278, 2.261, 0.093, 0.023, 0.011, metal)
        bar(u, 0.62, 1.449, 0.519, 1.028, 0.487, '#48565b')
      }
    }
    for (let j = -1; j <= 1; j++) {
      shell(j * 1.57, 1.36, -1.69, 1.511, 2.52, 0.546, '#6a6257')
      for (const a of [-0.364, 0.364]) {
        shell(j * 1.57 + a, 1.36, -1.38, 0.71, 2.424, 0.084, '#bfbaad')
        detail(j * 1.57 + a * 0.29, 1.27, -1.327, 0.024, 0.23, 0.033, iron)
      }
    }
    for (const u of [-5.25, -1.82, 1.82, 5.25]) bar(u, 3.424, 0.434, 1.27, 0.036, 0.294, '#fff7e6')
  }
  return { lodge, finish: rooms.finish, update: rooms.update }
}
