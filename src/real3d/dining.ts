import * as T from 'three'
import type { Model, XYZ } from '../binhai3d/model'
import type { Restaurant } from '../campus/dining'
import type { WindowMirror } from './windowMirror'
import { facadeSections } from './facadeSections'
import { cladding } from './classrooms'
import { firstRefectory } from './firstRefectory'
import { refectory } from './refectory'

type Face = ReturnType<ReturnType<typeof facadeSections>['position']>
const red = '#ac5550',
  shade = '#873f3b',
  trim = '#ded7cb',
  alloy = '#bfc3bf',
  rubber = '#343639'
const east = -15,
  cx = -38,
  half = 9.15,
  pi = Math.PI

// Face coordinates run left to right as viewed from outdoors. Depth zero
// is the outer finish. All frame and reveal depths are measured from there.
function opening(
  f: Face,
  u: number,
  b: number,
  w: number,
  h: number,
  n: number,
  through = false,
  d = -0.212,
  tall = false,
) {
  const { frameBar: bar, detail, glassPane } = f
  glassPane(u, b, w, h, d, through ? 'clear' : false)
  const metal = tall ? '#565455' : alloy
  for (let i = 0; i <= n; i++) {
    const x = u + w * (i / n - 0.5)
    bar(x, b + h / 2, d + 0.014, i === 0 || i === n ? 0.071 : 0.053, h, 0.093, metal)
    for (const s of [-1, 1]) detail(x + s * 0.032, b + h / 2, d + 0.018, 0.012, h, 0.037, rubber)
    if (i === n || tall) continue
    const mid = x + w / (2 * n)
    for (const y of [b + 0.072, b + h - 0.646]) {
      detail(mid, y, d + 0.06, w / n - 0.05, 0.038, 0.036, '#979c9d')
      detail(mid, y + 0.024, d + 0.043, w / n - 0.05, 0.012, 0.021, rubber)
    }
    detail(mid + w / (2 * n) - 0.068, b + 0.82, d + 0.045, 0.025, 0.14, 0.027, '#56575a')
  }
  for (const y of tall ? [b, b + h * 0.5, b + h * 0.78, b + h] : [b, b + h - 0.59, b + h])
    bar(u, y, d + 0.019, w, 0.063, 0.103, metal)
  f.shell(u, b - 0.045, -0.066, w + 0.115, 0.087, 0.465, '#afa99e', 0.057)
  detail(u, b - 0.082, 0.142, w + 0.12, 0.035, 0.026, '#696561')
}
function sides(f: Face, h: number) {
  for (const [a, b] of [
    [0, 1.03],
    [3.22, 5.41],
    [7.75, h],
  ]) {
    f.shell(0, (a + b) / 2, -0.19, 46, b - a, 0.38, red)
  }
  f.shell(0, 0.36, 0.02, 46, 0.72, 0.082, '#78706a')
  for (let j = 0; j <= 9; j++) {
    const u = -22.5 + 5 * j
    const end = j === 0 || j === 9
    for (const b of [1.03, 5.41]) {
      const height = b === 1.03 ? 2.19 : 2.34
      f.shell(
        u + (end ? Math.sign(u) * 0.11 : 0),
        b + height / 2,
        -0.19,
        end ? 0.78 : 0.56,
        height,
        0.38,
        red,
      )
      f.shell(u, b + height / 2, 0.052, 0.296, height + 0.24, 0.115, shade)
      if (j < 9) opening(f, u + 2.5, b, 4.44, height, 5, true)
    }
  }
  for (const y of [3.32, 7.84]) f.shell(0, y, 0.039, 45.69, 0.145, 0.183, shade)
  f.shell(0, h - 0.31, 0.019, 46, 0.15, 0.34, trim)
  // Continuous aluminium gutter and downpipes attached to brick piers.
  f.frameBar(0, h - 0.16, 0.22, 46, 0.17, 0.226, '#77716f')
  for (const x of [-17.5, 17.5]) {
    f.frameBar(x, h / 2, 0.207, 0.117, h - 0.18, 0.125, '#89837b')
    for (let y = 0.43; y < h - 0.2; y += 1.85) f.detail(x, y, 0.185, 0.157, 0.054, 0.196, '#55565a')
    f.frameBar(x, 0.21, 0.28, 0.124, 0.14, 0.32, '#736d66')
  }
}

// P10. The lintel over each strip has a second, blind recess. The central
// entrance projects towards the playing field under a white fanlight.
function entrance(m: Model, f: Face, h: number, z: number) {
  const { shell, frameBar: bar } = f
  for (const s of [-1, 1]) {
    shell(s * 7.905, h / 2, -0.19, 2.49, h, 0.38, red)
    shell(s * 7.97, 0.425, 0.032, 2.31, 0.85, 0.084, '#766d66')
    for (let i = 0; i < 4; i++) {
      const u = s * (3.46 + 0.978 * i),
        height = h - 2.89
      opening(f, u, 1.08, 0.526, height, 1, true, -0.257, true)
      shell(u, 0.54, -0.19, 0.526, 1.08, 0.38, red)
      shell(u, h - 1.576, -0.19, 0.526, 0.468, 0.38, red)
      shell(u, h - 0.467, -0.19, 0.526, 0.934, 0.38, red)
      shell(u, h - 1.138, -0.262, 0.526, 0.41, 0.235, '#66302d')
      if (i < 3) shell(u + s * 0.489, h / 2, -0.19, 0.452, h, 0.38, red)
    }
    shell(s * 2.99, h / 2, 0.403, 0.413, h, 1.19, red)
    shell(s * 2.006, (h + 3.08) / 2, 0.417, 1.554, h - 3.08, 1.163, red)
  }
  shell(0, 3.595, 0.42, 5.57, 1.03, 1.16, red)
  const spring = h - 2.58
  shell(0, h - 0.669, 0.42, 2.46, 1.338, 1.16, red)
  // Extrados and the curved soffit share the actual semicircular cut-out.
  const point = (u: number, y: number, d: number): XYZ => [east + d, y, z - u]
  for (let i = 0; i < 32; i++) {
    const edge = (j: number, d: number, flat = false) =>
      point(
        1.23 * Math.cos((j * pi) / 32),
        flat ? spring + 1.242 : spring + 1.23 * Math.sin((j * pi) / 32),
        d,
      )
    m.quad('classroom-tile', [edge(i, 1), edge(i + 1, 1), edge(i + 1, 1, true), edge(i, 1, true)], red)
    m.quad('classroom-tile', [edge(i, 0.72), edge(i + 1, 0.72), edge(i + 1, 1), edge(i, 1)], shade)
  }
  f.glassPane(0, 4.11, 2.46, spring + 1.23 - 4.11, 0.749, 'clear')
  m.arch(east + 0.811, spring, z, 1.23, 0.044, trim, false, pi / 2)
  bar(0, (spring + 5.34) / 2, 0.809, 0.071, spring + 1.23 - 4.11, 0.07, trim)
  for (const s of [-1, 1]) {
    bar(s * 1.204, (4.11 + spring) / 2, 0.803, 0.058, spring - 4.11, 0.068, trim)
    for (let j = 0; j < 6; j++) {
      const span = [1.18, 1.18, 1.18, 1.16, 0.95, 0.63][j]
      m.box(
        east + 0.813,
        4.302 + j * 0.427 + span * 0.246,
        z - (s * span) / 2,
        0.058,
        0.039,
        span * 1.115,
        trim,
        0,
        0,
        s * 0.457,
      )
    }
  }
  f.glassPane(0, 0.05, 5.56, 3.03, 0.545, 'clear')
  for (let i = -2; i <= 2; i++) bar(1.389 * i, 1.56, 0.604, 0.089, 3.07, 0.132, alloy)
  for (let i = -2; i < 2; i++) {
    const mid = (i + 0.5) * 1.39
    for (const s of [-1, 1]) bar(mid + s * 0.625, 1.17, 0.621, 0.052, 2.28, 0.081, '#959691')
    bar(mid, 0.145, 0.637, 1.21, 0.232, 0.084, '#898b89')
    bar(mid, 1.11, 0.63, 1.22, 0.067, 0.039, trim)
    const handle = mid + (i % 2 === 0 ? 0.518 : -0.518)
    for (const dy of [-0.301, 0.301]) bar(handle, 1.256 + dy, 0.721, 0.047, 0.048, 0.182, rubber)
    bar(handle, 1.256, 0.797, 0.04, 0.728, 0.051, '#ddd6b8')
  }
  for (const y of [2.32, 3.036]) bar(0, y, 0.624, 5.59, 0.102, 0.155, alloy)
  shell(0, 0.054, 0.864, 5.62, 0.108, 0.88, '#877f78')
}

export function diningFacades(maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const sections = facadeSections(maps, mirror, 'dining', () => cladding(maps))
  const rooms: ReturnType<typeof refectory>[] = []
  function hall(m: Model, hall: Restaurant, h: number) {
    const { z, side: s } = hall
    rooms.push(refectory(z, h))
    for (const side of [-1, 1]) sides(sections.position(cx, z + side * half, side === 1 ? 0 : pi), h)
    if (hall.levels === 2) {
      firstRefectory(m, maps, sections, east, z, h)
    } else entrance(m, sections.position(east, z, pi / 2), h, z)
    const rear = sections.position(-61, z, -pi / 2)
    rear.shell(0, h / 2, -0.145, 18.3, h, 0.29, '#d6cbbc')
    if (hall.levels === 2) return
    // Keep the landing and tower inside the route's collision envelopes.
    const bridge = sections.position(-14.02, z + s * 9.13, pi / 2)
    bridge.shell(0, (h - 3.4) * 0.5, -1.85, 2.15, h - 3.4, 3.7, red)
    bridge.shell(0, h - 1.325, -1.85, 2.15, 0.55, 3.7, red)
    bridge.shell(0, h - 2.5, -2, 2.15, 1.9, 3.39, shade)
    opening(bridge, 0, h - 3.4, 2.15, 1.8, 4, false, -0.19)
    for (let i = -2; i <= 2; i++) bridge.shell(i * 0.388, h - 4.84, 0.03, 0.139, 0.138, 0.08, trim)
  }
  function tower(x: number, z: number, yaw: number, top: number, hasWindow: boolean) {
    const f = sections.position(x, z, yaw)
    f.shell(0, top / 2, -0.372, 5.07, top, 0.17, red)
    for (const s of [-1, 1]) f.shell(s * 1.435, top / 2, -0.154, 2.2, top, 0.308, red)
    if (hasWindow) {
      f.shell(0, 0.52, -0.154, 0.67, 1.04, 0.308, red)
      f.shell(0, top - 1.705, -0.154, 0.67, 3.41, 0.308, red)
      opening(f, 0, 1.04, 0.67, top - 4.45, 1, false, -0.223, true)
    } else f.shell(0, top / 2, -0.154, 0.67, top, 0.308, red)
  }
  function service(z: number, h: number) {
    const f = sections.position(-69.98, z, -pi / 2)
    for (const [a, b] of [
      [0, 1.65],
      [3.33, h - 3.19],
      [h - 1.51, h + 0.8],
    ])
      f.shell(0, (a + b) / 2, 0, 19.31, b - a, 0.58, red)
    for (const y of [1.65, h - 3.19]) {
      for (let j = -2; j <= 2; j++) opening(f, j * 2.52, y, 1.67, 1.68, 2, false, 0.056)
      for (let k = -1.5; k <= 1.5; k++) f.shell(k * 2.52, y + 0.84, 0, 0.85, 1.68, 0.58, red)
      for (const s of [-1, 1]) f.shell(s * 7.765, y + 0.84, 0, 3.78, 1.68, 0.58, red)
    }
  }
  return {
    hall,
    tower,
    spire(m: Model, x: number, t: number, top: number) {
      const eave = top + 1.89
      m.box(x, eave - 0.052, t, 3.47, 0.112, 3.47, shade)
      for (const sign of [-1, 1]) {
        const tip: XYZ = [x, eave + 2.04, t],
          r = 1.735 * sign
        m.quad('hall-roof', [[x - r, eave, t + r], [x + r, eave, t + r], tip, tip], red)
        m.quad('hall-roof', [[x + r, eave, t + r], [x + r, eave, t - r], tip, tip], red)
      }
    },
    service,
    finish(scene: T.Scene) {
      sections.finish(scene)
      for (const r of rooms) scene.add(r)
    },
    update(camera: T.Camera, height?: number) {
      sections.update(camera, height)
      for (const r of rooms)
        r.visible =
          Math.hypot(camera.position.x - cx, camera.position.y - 4, camera.position.z - r.position.z) < 82
    },
  }
}
