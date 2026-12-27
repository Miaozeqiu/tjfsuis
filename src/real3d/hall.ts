import * as T from 'three'
import { builder, batches } from './openings'
import { facadeMaterials, glass } from './facadeMaterials'
import { Joinery, entranceFinish } from './entrance'
import type { WindowMirror } from './windowMirror'

type Point = [number, number, number]
type Tone = [number, number, number]
type Wall = ReturnType<typeof builder>
const brick: Tone = [1.51, 0.64, 0.65],
  stone: Tone = [0.52, 0.485, 0.42],
  cream: Tone = [0.846, 0.776, 0.65],
  trim: Tone = [0.674, 0.628, 0.536],
  reveal: Tone = [0.426, 0.391, 0.332],
  frame: Tone = [0.788, 0.78, 0.694],
  grommet: Tone = [0.029, 0.031, 0.03]
const mid = -28.5

// A08. The brick meets the circular reveal on all sides, with no
// rectangular back plate between the glass and the concentric rebated trim.
function oculus({ quad, panel, strip }: Wall, x: number) {
  const y = 7.11,
    r = 1.247,
    extent = 1.84
  const ring = (a: number, radius: number, d: number): Point => [
    x + radius * Math.cos(a),
    y + radius * Math.sin(a),
    d,
  ]
  const edge = (a: number) => ring(a, extent / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), 0)
  const profile: [number, number, Tone][] = [
    [1.709, 0, trim],
    [1.709, 0.068, cream],
    [1.674, 0.116, cream],
    [1.585, 0.116, trim],
    [1.566, 0.082, reveal],
    [1.515, 0.082, cream],
    [1.487, 0.181, cream],
    [1.354, 0.181, cream],
    [1.301, 0.147, trim],
    [r, 0.147, reveal],
    [r, -0.226, trim],
    [1.182, -0.226, frame],
    [1.182, -0.298, grommet],
    [1.158, -0.298, grommet],
    [1.158, -0.337, grommet],
  ]
  for (let i = 0; i < 80; i++) {
    const a = (i * Math.PI) / 40,
      b = ((i + 1) * Math.PI) / 40
    quad('brick', brick, ring(a, 1.709, 0), edge(a), edge(b), ring(b, 1.709, 0))
    for (let j = 1; j < profile.length; j++) {
      const [r1, w1] = profile[j - 1],
        [r2, w2, c] = profile[j]
      quad(j < 11 ? 'stone' : 'metal', c, ring(a, r1, w1), ring(b, r1, w1), ring(b, r2, w2), ring(a, r2, w2))
    }
  }
  const hw = 1.197
  quad(
    'glass',
    frame,
    [x - hw, y - hw, -0.331],
    [x + hw, y - hw, -0.331],
    [x + hw, y + hw, -0.331],
    [x - hw, y + hw, -0.331],
    [hw * 2, hw * 2, x < 0 ? 0.22 : 0.48, -3],
  )
  for (const [w, d, c] of [
    [0.057, -0.262, grommet],
    [0.042, -0.222, frame],
  ] as const) {
    strip('metal', c, x - w, x + w, y - 1.186, y + 1.186, -0.332, d)
    strip('metal', c, x - 1.186, x + 1.186, y - w, y + w, -0.331, d - 0.012)
  }
  const l = x - extent,
    h = x + extent
  panel('brick', brick, l, h, 4.82, y - extent, 0)
  panel('brick', brick, l, h, y + extent, 9.73, 0)
}

// The skylined curve is shallow and continuous. Trace a profile across
// the crest, including the rear flashing seen from the upper galleries.
function parapet({ quad, strip }: Wall) {
  for (const [y, h, d] of [
    [9.59, 0.09, 0.19],
    [9.68, 0.13, 0.32],
    [9.81, 0.48, 0.27],
    [10.29, 0.084, 0.388],
  ])
    strip('stone', cream, -11.91, 11.91, y, y + h, -0.4, d)
  for (let i = -48; i < 48; i++) {
    const at = (k: number) => 10.37 + 0.921 * (1 + Math.cos((k * Math.PI) / 48))
    const l = i * 0.139,
      r = (i + 1) * 0.139,
      a = at(i),
      b = at(i + 1)
    for (const d of [-0.32, 0.218]) quad('stone', cream, [l, 10.34, d], [r, 10.34, d], [r, b, d], [l, a, d])
    for (const [lo, hi, d] of [
      [-0.088, 0, 0.254],
      [0, 0.091, 0.326],
    ]) {
      quad('stone', hi === 0 ? trim : cream, [l, a + lo, d], [r, b + lo, d], [r, b + hi, d], [l, a + hi, d])
      quad('stone', trim, [l, a + lo, 0.207], [r, b + lo, 0.207], [r, b + lo, d], [l, a + lo, d])
    }
    quad(
      'metal',
      [0.194, 0.117, 0.083],
      [l, a + 0.091, 0.326],
      [r, b + 0.091, 0.326],
      [r, b + 0.091, -0.39],
      [l, a + 0.091, -0.39],
    )
    quad('metal', reveal, [l, a, -0.39], [r, b, -0.39], [r, b + 0.091, -0.39], [l, a + 0.091, -0.39])
  }
}

function upper(wall: Wall) {
  const { quad, strip, panel } = wall
  parapet(wall)
  for (const s of [-1, 1]) {
    const x = s * 7.03
    oculus(wall, x)
    for (const [l, r] of [
      [3, 5.19],
      [8.87, 11.6],
    ])
      panel('brick', brick, s > 0 ? l : -r, s > 0 ? r : -l, 4.82, 9.73, 0)
    for (const u of [s * 3.51, s * 11.08]) {
      strip('brick', [0.86, 0.43, 0.37], u - 0.459, u + 0.459, 4.89, 9.45, 0, 0.116)
      for (let i = 0; i < 7; i++) {
        const y = 5.158 + i * 0.581
        strip('brick', brick, u - 0.45, u + 0.45, y, y + 0.529, 0.105, 0.243)
      }
      for (const [y, h, d, width] of [
        [4.86, 0.21, 0.319, 1.13],
        [5.07, 0.11, 0.28, 1.04],
        [9.21, 0.145, 0.277, 1.04],
        [9.355, 0.38, 0.362, 1.27],
      ])
        strip('stone', cream, u - width / 2, u + width / 2, y, y + h, 0, d)
    }
  }
  const bottom = 5.55,
    top = 8.74
  panel('brick', brick, -3, 3, 4.84, bottom, 0)
  panel('brick', brick, -3, 3, top, 9.71, 0)
  for (const s of [-1, 1]) {
    const x = s * 3
    strip('stone', trim, x - 0.081, x + 0.081, bottom, top, -0.434, 0.085)
  }
  strip('stone', cream, -3.225, 3.225, top, top + 0.186, -0.37, 0.174)
  strip('stone', cream, -3.25, 3.25, bottom - 0.142, bottom + 0.051, -0.4, 0.19)
  for (let i = 0; i <= 8; i++) {
    const x = (i - 4) * 0.734
    if (i !== 8)
      quad(
        'glass',
        frame,
        [x, bottom, -0.372],
        [x + 0.734, bottom, -0.372],
        [x + 0.734, top, -0.372],
        [x, top, -0.372],
        [0.734, top - bottom, 0.214 + i * 0.032, -4],
      )
    strip('metal', grommet, x - 0.057, x + 0.057, bottom, top, -0.387, -0.314)
    strip('metal', frame, x - 0.039, x + 0.039, bottom, top, -0.315, i % 2 ? -0.25 : -0.22)
  }
  for (const y of [5.63, 6.51, 7.646, 8.69]) {
    strip('metal', grommet, -2.96, 2.96, y - 0.059, y + 0.059, -0.379, -0.294)
    strip('metal', frame, -2.96, 2.96, y - 0.042, y + 0.042, -0.3, -0.214)
  }
}

// Sheet-metal ridge and narrow standing seams follow the real pitch.
function ribbedRoof(scene: T.Scene) {
  const roof = new Joinery(),
    pitch = Math.atan2(2.49, 17.3)
  for (const s of [-1, 1]) {
    const slope = (x: number) => 10.94 + ((17.3 - x) * 2.49) / 17.3
    const sheet = (a: number, b: number, z: number, width: number, h: number, y: number, color: string) => {
      roof.add(
        new T.BoxGeometry((b - a) / Math.cos(pitch), h, width).rotateZ(-s * pitch),
        (s * (a + b)) / 2,
        slope((a + b) / 2) + y,
        z,
        color,
      )
    }
    sheet(0, 17.3, mid, 39, 0.12, 0, '#bd656a')
    for (let i = -61; i <= 61; i++) sheet(0, 17.302, mid + i * 0.317, 0.029, 0.064, 0.073, '#ce7779')
    for (const t of [-1, 1]) sheet(0, 17.36, mid + t * 19.5, 0.146, 0.226, 0, '#b5555a')
    roof.box(s * 17.34, 10.865, mid, 0.16, 0.211, 39.1, '#c5bca9')
  }
  roof.box(0, 13.52, mid, 0.31, 0.14, 39.09, '#cf7a7c')
  roof.finish(
    scene,
    'auditorium-roof',
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.22,
      envMapIntensity: 0.52,
    }),
  )
}

// Work in a right-handed portal coordinate system. Positive depth faces
// the court. The same millwork therefore fits the opposing entrance.
function portal(side: number, wall: Wall, doors: Wall, masonry: Joinery, metal: Joinery, lamps: Joinery) {
  const { strip, panel, bay } = wall
  const box =
    (batch: Joinery) =>
    (u: number, y: number, d: number, w: number, h: number, length: number, color: string) =>
      batch.box(side * (31 + d), y, mid - side * u, length, h, w, color)
  const ashlar = box(masonry),
    rail = box(metal),
    light = box(lamps)
  const lathe = (u: number, y: number, d: number, profile: number[][], c: string, group = masonry) => {
    group.add(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        36,
      ),
      side * (31 + d),
      y,
      mid - side * u,
      c,
    )
  }
  const pale = '#e6decb',
    grey = '#a8a49a',
    dark = '#47453e',
    black = '#202a2a',
    aluminium = '#c4c6c0'
  upper(wall)
  for (const s of [-1, 1]) {
    bay(s < 0 ? -11.6 : 5.46, s < 0 ? -5.46 : 11.6, 0.085, 4.85, 1.93, 2.83, 0.93, true, false, false)
    panel('stone', stone, s < 0 ? -5.46 : 3.245, s < 0 ? -3.245 : 5.46, 0.085, 4.85, 0)
    strip('stone', reveal, s < 0 ? -11.62 : 3.245, s < 0 ? -3.245 : 11.62, 0, 0.338, -0.17, 0.081)
    strip('stone', trim, s < 0 ? -11.62 : 3.245, s < 0 ? -3.245 : 11.62, 0.338, 0.412, -0.05, 0.111)
    // The lintel turns the corner above the arched lights.
    ashlar(s * 3.405, 2.59, -0.255, 0.326, 3.69, 0.627, pale)
    ashlar(s * 3.39, 2.472, -2.13, 0.218, 3.42, 3.66, '#bfad96')
  }
  panel('stone', stone, -3.245, 3.245, 4.114, 4.85, 0)
  strip('stone', trim, -11.72, 11.72, 4.73, 4.81, -0.21, 0.138)
  strip('stone', cream, -11.83, 11.83, 4.81, 4.936, -0.21, 0.244)
  strip('stone', trim, -3.6, 3.6, 4.087, 4.359, -0.58, 0.18)

  // Recess the doors behind the masonry and build a second set of doors
  // behind them. P30 does not establish the room layout beyond the lobby.
  const z = -0.435,
    w = 1.08,
    floor = 0.812,
    head = 3.229,
    top = 4.128
  for (let i = -3; i < 3; i++) {
    const a = i * w,
      b = a + w,
      u = (a + b) * 0.5
    for (const [h, t] of [
      [floor, head],
      [head, top],
    ]) {
      doors.quad('glass', frame, [a, h, z], [b, h, z], [b, t, z], [a, t, z], [w, t - h, 0.45 + 0.092 * i, -2])
    }
    for (const sign of [-1, 1]) {
      const x = u + sign * (w / 2 - 0.027)
      rail(x, 2.04, z, 0.046, 2.45, 0.112, aluminium)
      rail(x - sign * 0.03, 2.04, z + 0.011, 0.018, 2.38, 0.064, black)
    }
    rail(u, 0.92, z, w - 0.018, 0.201, 0.108, '#879091')
    rail(u, 1.99, z, w - 0.017, 0.066, 0.104, aluminium)
    rail(u, 2.112, z + 0.009, w - 0.104, 0.055, 0.012, '#8baaad')
    const pull = u + (i % 2 === 0 ? -1 : 1) * 0.371
    for (const h of [1.611, 2.276]) {
      rail(pull, h, z + 0.068, 0.079, 0.078, 0.036, dark)
      rail(pull, h, z + 0.127, 0.035, 0.038, 0.12, '#b1a186')
    }
    lathe(
      pull,
      1.944,
      z + 0.188,
      [
        [0, -0.398],
        [0.02, -0.396],
        [0.025, -0.39],
        [0.025, 0.39],
        [0.019, 0.396],
        [0, 0.398],
      ],
      '#cead76',
      metal,
    )
    rail(u, 3.135, z - 0.09, 0.319, 0.089, 0.094, grey)
    // Inner door and solid timber lining.
    ashlar(u, 2.29, -3.87, w - 0.021, 2.97, 0.14, '#6b4938')
    rail(a + 0.036, 2.29, -3.685, 0.06, 2.94, 0.21, grey)
    rail(u, 2.455, -3.765, 0.784, 1.684, 0.054, '#253b40')
    rail(u, 3.39, -3.73, w - 0.04, 0.039, 0.086, pale)
    rail(pull, 1.9, -3.688, 0.044, 0.64, 0.099, '#b59767')
  }
  for (let i = -3; i <= 3; i++) rail(i * w, 3.67, z, 0.075, 0.93, 0.149, aluminium)
  for (const y of [floor, head, top]) rail(0, y, z, 6.51, 0.111, 0.154, aluminium)
  ashlar(0, 0.739, -1.966, 6.73, 0.13, 4.17, grey)
  ashlar(0, 4.228, -1.986, 6.73, 0.17, 4.03, pale)
  ashlar(0, 4.019, -3.824, 6.73, 0.46, 0.26, '#907966')
  for (const x of [-2.28, 0, 2.28]) {
    light(x, 4.126, -2.545, 1.27, 0.026, 0.257, '#ffdca2')
    rail(x, 4.148, -2.545, 1.37, 0.032, 0.337, dark)
  }
  for (let i = 0; i < 5; i++) {
    const start = i * -0.425 + 7
    const b = i * 0.16
    ashlar(0, b + 0.072, start - 0.211, 8.276, 0.154, 0.435, '#938d83')
    for (let j = -3; j <= 3; j++)
      ashlar(j * 1.181, b + 0.148, start - 0.21, 1.175, 0.039, 0.473, j % 2 ? '#b2ada3' : '#bdb6ac')
    for (const d of [0.054, 0.082, 0.11]) rail(0, b + 0.169, start - d, 8.26, 0.005, 0.012, '#57584f')
  }
  for (let x = -3; x <= 3; x++)
    for (let k = 0; k < 6; k++)
      ashlar(x * 1.182, 0.737, -0.175 + 0.919 * k, 1.177, 0.133, 0.913, (x + k) % 2 ? '#b6b0a6' : '#b1aca3')
  // Four independent turned stone shafts, paired on raised plinths.
  for (const s of [-1, 1]) {
    const x = s * 5.21
    ashlar(x, 0.38, 2.866, 2.152, 0.76, 5.741, '#958e83')
    for (let j = 0; j < 5; j++) {
      ashlar(x, 0.806, 0.587 + j * 1.156, 2.26, 0.117, 1.146, '#d1cbbc')
      ashlar(s * 6.302, 0.421, 0.587 + j * 1.156, 0.053, 0.61, 1.142, '#afa99d')
    }
    for (const k of [-1, 1]) {
      const c = x + k * 0.69
      ashlar(c, 0.981, 5.1, 0.887, 0.255, 0.887, '#b9afa1')
      lathe(
        c,
        0,
        5.1,
        [
          [0.418, 1.103],
          [0.418, 1.157],
          [0.383, 1.173],
          [0.36, 1.18],
          [0.358, 1.223],
          [0.395, 1.246],
          [0.392, 1.298],
          [0.343, 1.326],
          [0.317, 1.385],
          [0.311, 2.36],
          [0.28, 4.101],
          [0.307, 4.142],
          [0.326, 4.15],
          [0.326, 4.196],
          [0.29, 4.206],
          [0.291, 4.251],
          [0.348, 4.313],
          [0.401, 4.347],
          [0.408, 4.381],
          [0.402, 4.42],
          [0.416, 4.452],
        ],
        pale,
      )
      ashlar(c, 4.55, 5.1, 0.927, 0.211, 0.927, pale)
    }
  }
  // A08 shows a dark inset roof behind the apron, with a pale coping.
  ashlar(0, 4.922, 3.046, 13.31, 0.561, 6.334, '#d1c3ae')
  ashlar(0, 5.232, 3.01, 13.579, 0.145, 6.582, pale)
  ashlar(0, 5.333, 3.032, 13.178, 0.068, 6.243, '#5f4b40')
  for (const s of [-1, 1]) {
    ashlar(s * 6.61, 5.421, 3.064, 0.213, 0.384, 6.351, '#b6a992')
    rail(s * 6.61, 5.65, 3.064, 0.284, 0.077, 6.384, '#d4cdbf')
  }
  ashlar(0, 5.425, 6.193, 13.455, 0.399, 0.226, '#bcaf97')
  rail(0, 5.645, 6.192, 13.522, 0.084, 0.291, '#d4cdbf')
  for (let j = -5; j <= 5; j++) ashlar(j * 1.2, 4.936, 6.226, 1.192, 0.403, 0.052, '#e3d5bc')
  for (let j = -3; j <= 3; j++) rail(j * 1.72, 4.637, 3, 0.013, 0.017, 6.06, grey)
  for (const d of [1.236, 3.58, 5.61]) {
    rail(0, 4.638, d, 13.14, 0.012, 0.013, grey)
    for (const u of [-3.4, 0, 3.4]) {
      lathe(
        u,
        4.634,
        d,
        [
          [0.087, -0.019],
          [0.114, -0.019],
          [0.114, 0.009],
        ],
        '#706e67',
        metal,
      )
      lathe(
        u,
        4.614,
        d,
        [
          [0, 0],
          [0.089, 0],
          [0.089, 0.005],
        ],
        '#fff1d6',
        lamps,
      )
    }
  }
}

// A08 and A09 show a setback of roughly one bay on each side, then
// two upper windows between the projecting portal and the taller wing.
function returns(parts: ReturnType<typeof batches>, side: number, equipment: Joinery) {
  const wing = builder(parts, side * 27, mid, (side * Math.PI) / 2)
  for (const end of [-1, 1]) {
    const corner = builder(parts, side * 29, mid + 11.6 * end, end === 1 ? 0 : Math.PI)
    corner.panel('brick', brick, -2, 2, 4.86, 10, 0)
    corner.panel('stone', stone, -2, 2, 0, 4.86, 0)
    const low = end < 0 ? -19.5 : 11.6
    for (let j = 0; j < 2; j++) {
      const l = low + j * 3.95
      wing.bay(l, l + 3.95, 0, 4.86, 1.62, 2.71, 0.81, true, false, false)
      wing.bay(l, l + 3.95, 4.86, 9.86, 1.79, 3.064, 0, false, false, false)
    }
    for (const [h, d] of [
      [0.32, 0.129],
      [4.793, 0.21],
      [9.577, 0.251],
    ]) {
      wing.strip('stone', cream, low, low + 7.9, h, h + 0.2, -0.06, d)
      corner.strip('stone', cream, -2.04, 2.04, h, h + 0.2, -0.06, d)
    }
    const gable = builder(parts, 0, mid + 19.46 * end, end === 1 ? 0 : Math.PI)
    // Half of each end under the two sloping sheets.
    gable.quad(
      'metal',
      [0.31, 0.107, 0.084],
      [0, 10.84, 0],
      [17.28 * side, 10.84, 0],
      [17.28 * side, 10.955, 0],
      [0, 13.421, 0],
    )

    const x = side * 18.6,
      z = mid + 6.82 * end
    equipment.box(x, 10.52, z, 1.61, 0.671, 2.51, '#b3aea4')
    for (const k of [-1, 1]) {
      const v = z + 0.58 * k
      equipment.add(new T.CylinderGeometry(0.481, 0.481, 0.071, 32), x, 10.875, v, '#353a3d')
      for (const r of [0.108, 0.191, 0.275, 0.361, 0.47]) {
        equipment.add(new T.TorusGeometry(r, 0.012, 5, 32).rotateX(Math.PI / 2), x, 10.927, v, '#8a8c87')
      }
      for (let j = 0; j < 4; j++)
        equipment.add(
          new T.BoxGeometry(0.94, 0.018, 0.018).rotateY((j * Math.PI) / 4),
          x,
          10.943,
          v,
          '#a8a7a2',
        )
      for (let j = 0; j < 8; j++)
        equipment.box(x + side * 0.812, 10.278 + j * 0.064, v, 0.03, 0.033, 1.094, '#514e4c')
      equipment.add(
        new T.CylinderGeometry(0.032, 0.032, 7.56, 8).rotateZ(Math.PI / 2),
        side * 23.09,
        10.423,
        z + 0.064 * k,
        '#b6ad9d',
      )
    }
    for (let i = 0; i < 4; i++) equipment.box(side * (20 + 2.22 * i), 10.287, z, 0.145, 0.22, 0.28, '#979289')
  }
}

export function hallFronts(scene: T.Scene, maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const portals = batches(),
    doors = batches()
  const masonry = new Joinery(),
    metal = new Joinery(),
    lamps = new Joinery()
  for (const s of [-1, 1]) {
    const face = (p: ReturnType<typeof batches>) => builder(p, s * 31, mid, (s * Math.PI) / 2)
    returns(portals, s, metal)
    portal(s, face(portals), face(doors), masonry, metal, lamps)
  }
  const materials = facadeMaterials(maps, mirror)
  for (const key of ['stone', 'brick', 'glass', 'metal'] as const) {
    const mesh = portals[key].mesh(materials[key], 'auditorium-' + key)
    if (key === 'glass') {
      mesh.castShadow = false
      mirror.add(mesh.geometry)
    }
    scene.add(mesh)
  }
  const entry = doors.glass.mesh(glass(maps, mirror, false, true), 'auditorium-doors')
  entry.castShadow = false
  mirror.add(entry.geometry)
  scene.add(entry)
  entranceFinish(scene, maps, 'auditorium-entry', masonry, metal, lamps)
  ribbedRoof(scene)
}
