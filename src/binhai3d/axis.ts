import { college } from './storybook'
import { landmark, welcome } from './landmarks'
import { lobbyEntry, mainLobby } from './lobby'
import { doors } from './doors'
import { auditorium } from './auditorium'
import { mainDeck, wingTrim, wingPitch } from './rooftop'
import { libraryPitches } from './tiles'
import { crest } from './crest'
import { relief, roofDeck, wingEntry, mainPorch, mainStairWalls, libraryPlan, towerFront } from './details'
import { Model, pi, type XYZ } from './model'
import { masonry } from './masonry'
const cream = '#fff4dc',
  shadow = '#c6b69f',
  red = '#903b34',
  tile = '#942e32',
  dark = '#383845'
type Face = Parameters<typeof masonry>[3]
export const height = (n: number) => 5 + (n - 1) * 3.65
function elevationWall(
  m: Model,
  n: number,
  a: number,
  b: number,
  length: number,
  yaw: number,
  face: Face,
  bays = face === 'wing' ? 5 : face === 'tower' ? 18 : Math.round(length / 3.35),
) {
  const h = b <= -48 && n === 5 && m.finishMaps?.elevations ? libraryPlan(true).eaves : height(n)
  if (m.finishMaps?.elevations?.axis(m, a, b, yaw, face, length, h)) return
  const key = m.tile([face, length, n, bays].join('-'), () => masonry(length, n, bays, face, m.soft))
  if (face === 'tower' && b === 9 && yaw === 0) {
    // Keep UVs continuous across the doorway. The threshold is a real
    // opening in the ground floor, including when looking back outside.
    const l = length / 2,
      k = lobbyEntry.width / 2,
      r = lobbyEntry.height
    const strip = (u: number, v: number, y: number) => {
      m.quad(
        key,
        [
          [u, y, b],
          [v, y, b],
          [v, h, b],
          [u, h, b],
        ],
        '#ffffff',
        0.5 + v / length,
        1,
        0.5 + u / length,
        y / h,
      )
    }
    strip(-l, -k, 0)
    strip(k, l, 0)
    strip(-k, k, r)
    m.windows.wall(m, a, b, 0, length, h, yaw, key, bays, 1, 1)
  } else m.wall(a, b, 0, length, h, yaw, key, '#ffffff')
  if (face === 'tower' || face === 'library' || face === 'wing')
    relief(m, a, b, yaw === 0 ? 1 : -1, h, face === 'wing', face === 'library', length, bays)
}
function courses(m: Model, x: number, z: number, w: number, d: number, h: number) {
  for (const [y, off, t, c] of [
    [0.25, 0.33, 0.48, '#948779'],
    [5, 0.46, 0.24, cream],
    [h - 3.45, 0.63, 0.27, cream],
    [h - 0.39, 0.65, 0.43, shadow],
    [h, 0.93, 0.27, cream],
  ] as const) {
    if (
      m.finishMaps?.elevations &&
      (((z === -65 || z === 19) && (y === h - 3.45 || y >= h - 0.4)) || (z === -57 && y === 5))
    ) {
      // Stop the continuous cornice at the gable light and the transom.
      const gap = z === -57 ? 8.4 : y === h - 3.45 ? 4.28 : 4.62
      for (const sign of [-1, 1])
        m.box(x + (sign * (w + off + gap)) / 4, y, z, (w + off - gap) / 2, t, d + off, c)
      m.box(x, y, z + (z === 19 ? -0.65 : 0.65), gap, t, d + off - 1.3, c)
    } else if (m.finishMaps?.elevations && x === 0 && z === 0 && y === 5) {
      // Keep the stone course clear of the two-storey entrance glazing.
      for (const side of [-1, 1])
        m.box((side * (w + off + 7.64)) / 4, y, z, (w + off - 7.64) / 2, t, d + off, c)
      m.box(0, y, z - 1, 7.64, t, d + off - 2, c)
    } else m.box(x, y, z, w + off, t, d + off, c)
  }
}

// B05 shows the north entrance. A08 and A10 expose a step in each of
// the rear corners behind the gables. Keep only the visible elevations
// so the glazed openings do not carry through the returns.
function libraryWalls(m: Model) {
  const n = 5,
    { inner, wing, center, outer, eaves: h } = libraryPlan(!!m.finishMaps?.elevations)
  const tail = 37 - inner,
    rear = (37 + inner) / 2
  m.footprint(0, -57, inner * 2, 18, h)
  courses(m, 0, -57, inner * 2, 18, h)
  elevationWall(m, n, 0, -66, inner * 2, pi, 'library', 12)
  elevationWall(m, n, 0, -48, 74, 0, 'library', 18)
  for (const s of [-1, 1]) {
    m.footprint(center * s, -65, wing, 26, h)
    m.footprint(rear * s, -50, tail, 4, h)
    courses(m, center * s, -65, wing, 26, h)
    courses(m, rear * s, -50, tail, 4, h)
    elevationWall(m, n, center * s, -78, wing, pi, 'wing')
    elevationWall(m, n, outer * s, -65, 26, (s * pi) / 2, 'side', 7)
    elevationWall(m, n, inner * s, -72, 12, (-s * pi) / 2, 'side')
    elevationWall(m, n, ((outer + 37) / 2) * s, -52, outer - 37, 0, 'side')
    elevationWall(m, n, 37 * s, -50, 4, (s * pi) / 2, 'side')
    m.box(center * s, h + 0.16, -65, wing - 0.2, 0.09, 25.8, '#716258')
    for (let i = 0; i < 4; i++) {
      const a = (m.finishMaps?.elevations ? inner + ((i + 0.5) * tail) / 4 : 25.3 + 3.27 * i) * s
      m.box(a, h + 0.34, -50, 1.16, 0.21, 0.86, '#a18d7d')
      m.box(a, h + 0.51, -50, 0.81, 0.19, 0.54, '#d6cabc')
    }
  }
  return h
}
export function elevation(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  n: number,
  front: Face,
  back: Face,
  side: Face = 'side',
) {
  const h = height(n)
  if (front === 'tower') m.blocks.push({ x, z, w, d, h })
  else m.footprint(x, z, w, d, h)
  elevationWall(m, n, x, z + d / 2, w, 0, front)
  elevationWall(m, n, x, z - d / 2, w, pi, back)
  for (const s of [-1, 1]) elevationWall(m, n, x + (s * w) / 2, z, d, (pi * s) / 2, side)
  courses(m, x, z, w, d, h)
  return h
}
function rail(m: Model, x: number, z: number, w: number, d: number, y: number, stone = false) {
  const span = Math.max(w, d),
    count = Math.ceil(span / (stone ? 0.36 : 2.55))
  for (let i = 0; i <= count; i++) {
    const u = i / count - 0.5
    m.box(x + u * w, y + 0.48, z + u * d, 0.15, 0.99, 0.15, cream)
    if (!stone) m.box(x + u * w, y + 0.9, z + u * d, 0.25, 0.18, 0.25, cream)
  }
  for (const level of [0.18, 0.85]) m.box(x, y + level, z, w + 0.15, 0.12, d + 0.15, stone ? cream : shadow)
}
function crown(m: Model, z: number, h: number, w: number, d: number, library: boolean) {
  if (m.soft) return landmark(m, z, h, w, d, library)
  // A18, B05. Rounded mansard with a square rooftop well and a dormer on each end.
  const rise = library ? (m.finishMaps?.elevations ? 5.27 : 4.6) : 5.6
  const half = w / 2,
    depth = d / 2
  m.box(0, h + 0.45, z, w + 0.6, 0.83, d + 0.6, cream)
  for (const s of [-1, 1]) {
    const point = (a: number, u: number, side: boolean): XYZ => {
      const shrink = 2.6 * (1 - Math.cos(a)),
        y = h + 0.76 + rise * Math.sin(a)
      return side
        ? [s * (half - shrink), y, z + u * (depth - shrink)]
        : [u * (half - shrink), y, z + s * (depth - shrink)]
    }
    for (let j = 0; j < 14; j++) {
      const a = (pi * j) / 28,
        b = (pi * (j + 1)) / 28
      for (const side of [true, false]) {
        const pts: [XYZ, XYZ, XYZ, XYZ] = [
          point(a, -1, side),
          point(a, 1, side),
          point(b, 1, side),
          point(b, -1, side),
        ]
        if (m.finishMaps?.elevations) m.quad('rolled-roof', pts, '#ffffff', 1, (j + 1) / 14, 0, j / 14)
        else m.quad('solid', pts, tile)
        // Folded vertical joints on both returns and the long face.
        const standing = !!m.finishMaps?.elevations
        const n = standing ? (side ? 28 : 40) : side ? 12 : 20
        for (let k = 1; k < n; k++) {
          if (!side && Math.abs(k - n / 2) < (standing ? 7 : 4)) continue
          const u = (k * 2) / n - 1
          if (standing) {
            // Fold each joint up along the elliptical surface normal so
            // the rib also stands proud over the nearly horizontal return.
            const fold = (t: number, off: number, height: number) => {
              const q = point(t, u + off, side)
              const nx = rise * Math.cos(t),
                ny = 2.6 * Math.sin(t),
                len = Math.hypot(nx, ny)
              q[side ? 0 : 2] += (s * height * nx) / len
              q[1] += (height * ny) / len
              return q
            }
            // A18/A30. The folded edges on the tower barely interrupt
            // the rolled red coating, unlike the raised library ribs.
            const f = (library ? 0.027 : 0.0145) / (side ? depth : half)
            const lip = library ? 0.064 : 0.026
            for (const dir of [-1, 1])
              m.quad(
                'solid',
                [
                  fold(a, dir * f * 1.6, -0.003),
                  fold(a, dir * f * 0.48, lip),
                  fold(b, dir * f * 0.48, lip),
                  fold(b, dir * f * 1.6, -0.003),
                ],
                '#873537',
              )
            m.quad(
              'solid',
              [
                fold(a, -f * 0.48, lip),
                fold(a, f * 0.48, lip),
                fold(b, f * 0.48, lip),
                fold(b, -f * 0.48, lip),
              ],
              library ? '#b8554b' : '#843837',
            )
            continue
          }
          const seam = (t: number, offset: number): XYZ => {
            const v = point(t, u + offset, side)
            v[side ? 0 : 2] += s * 0.025
            v[1] += 0.023
            return v
          }
          m.quad('solid', [seam(a, -0.004), seam(a, 0.004), seam(b, 0.004), seam(b, -0.004)], '#713036')
        }
      }
    }
    const upstand = library && !!m.finishMaps?.elevations
    if (upstand) {
      m.box(0, h + 0.69, z + s * 8.89, 23.93, 1.42, 0.59, '#ebe6d9')
      m.box(0, h + 1.464, z + s * 8.89, 24.11, 0.155, 0.72, '#d9d6c9')
      for (const side of [-1, 1]) {
        m.box(side * 11.57, h + 0.875, z + s * 8.89, 0.583, 1.65, 0.87, cream)
        m.box(side * 11.57, h + 1.71, z + s * 8.89, 0.79, 0.146, 1.06, cream)
      }
    }
    crest(m, z + s * depth, h + (upstand ? 0.59 : 0), s, library)
    const y = h + rise + 0.75
    rail(m, 0, z + s * (depth - 3.4), w - 6.8, 0, y, true)
    rail(m, s * (half - 3.4), z, 0, d - 6.8, y, true)
    for (const [dx, dz] of [
      [half - 3.4, 0],
      [0, depth - 3.4],
    ]) {
      const count = Math.round((2 * (dx + dz)) / 3.3)
      for (let k = 0; k < count; k++) {
        const t = (2 * k) / count - 1
        const a = s * (dx ? t * dx : half - 3.4),
          b = z + s * (dz ? -t * dz : depth - 3.4)
        m.box(a, y + 0.62, b, 0.35, 1.21, 0.35, cream)
        m.box(a, y + 1.17, b, 0.5, 0.13, 0.5, cream)
        m.oval(a, y + 1.41, b, 0.19, 0.2, 0.19, cream, false, 0)
      }
    }
  }
  // A06. Leave the well open to the sky, with vertical interior walls.
  const rim = h + rise + 0.75
  m.box(0, rim - 2.56, z, w - 5.56, 0.22, d - 5.56, '#5c5655')
  for (const side of [-1, 1]) {
    m.box(0, rim - 1.23, z + side * (depth - 3.02), w - 5.19, 2.49, 0.86, '#c5bfb0')
    m.box(side * (half - 3.02), rim - 1.23, z, 0.86, 2.49, d - 5.19, '#c5bfb0')
    for (let k = -2; k <= 2; k++)
      m.box(((w - 7) * k) / 4.11, rim - 1.23, z + side * (depth - 3.47), 0.31, 2.54, 0.37, cream)
    m.box(side * (half - 3.48), rim - 1.44, z, 0.12, 2.1, 1.44, '#594e4b')
  }
}
export function pediment(m: Model, x: number, z: number, w: number, h: number, rise: number, yaw = 0) {
  const pt = (u: number, y: number): XYZ => [x + u * Math.cos(yaw), y, z - u * Math.sin(yaw)]
  const s = w / 2
  m.quad('solid', [pt(-s, h), pt(s, h), pt(0, h + rise), pt(0, h + rise)], red)
  const len = Math.hypot(s, rise)
  for (const i of [-1, 1]) {
    const [a, b, c] = pt((i * s) / 2, h + rise * 0.5)
    m.box(a, b, c, len + 0.55, 0.51, 0.57, cream, yaw, -i * Math.atan(rise / s))
    m.box(a, b - 0.38, c, len - 0.2, 0.14, 0.43, shadow, yaw, -i * Math.atan(rise / s))
  }
  m.arch(x, h + 0.89, z, 0.98, 0.195, cream, true, yaw)
  if (m.finishMaps?.elevations && z > 29 && z < 30 && Math.abs(x) === 34) {
    // W01. The far infill sits behind the near reflective glazing.
    m.disk(x, h + 0.89, z + 0.049, 0.89, '#26343a')
    m.arch(x, h + 0.89, z + 0.124, 0.826, 0.055, '#d6d0bd', true)
    m.box(x, h + 0.89, z + 0.075, 0.067, 1.57, 0.028, cream)
  } else m.disk(x, h + 0.89, z, 0.89, dark, yaw)
  for (const t of [-1, 1]) {
    const breakAtArch = !!m.finishMaps?.elevations && Math.abs(x) === 34 && z > 29
    m.box(
      x + t * s * (breakAtArch ? 0.611 : 0.55),
      h + 0.07,
      z,
      s * (breakAtArch ? 0.78 : 0.85),
      0.22,
      0.52,
      cream,
      yaw,
    )
  }
}
function portico(m: Model, x: number, z: number, s: number, w: number, d: number, h: number, name: string) {
  const end = z + s * d
  const surveyed = !!m.finishMaps?.elevations
  if (!surveyed)
    for (let j = 0; j < 7; j++)
      m.box(x, j * 0.16 + 0.09, z + (s * (d + 1 - j * 0.45)) / 2, w - 1.2, 0.18, d + 1 - j * 0.45, '#b8ab9b')
  if (s > 0) {
    // P37. The tall, narrow entrance has glass transoms above the doors.
    if (surveyed) mainStairWalls(m)
    mainLobby(m)
    if (!surveyed) {
      m.wall(x, z + 0.5, 3.88, 7.63, h - 3.92, 0, 'glass', '#859cb0', 6, 2, 0.41)
      for (let i = -3; i <= 3; i++)
        m.box(x + i * 1.27, (3.9 + h) / 2, z + 0.57, 0.06, h - 3.9, 0.095, '#ced0c8')
      for (const y of [3.91, 5.36, h - 0.46]) m.box(x, y, z + 0.55, 7.78, 0.097, 0.2, '#e4e3d9')
    }
  } else if (!surveyed) doors(m, x, z, pi, 8.26, 1.11, 3.32, 0.35)
  for (const side of [-1, 1]) {
    const a = x + side * (w / 2 - 1.54)
    if (!surveyed || s < 0) {
      m.box(a, 0.37, end - s * 0.91, 3.58, 0.74, 2.48, shadow)
      m.box(a, 0.78, end - s * 0.91, 3.76, 0.16, 2.59, cream)
    }
    m.box(a, h - 0.45, end - s * 0.91, 3.59, 0.26, 2.11, cream)
    if (side === 1 && !surveyed)
      for (let j = 1; j <= 6; j++)
        m.box(x, 0.16 * j, z + s * (d + 1.04 - (j - 1) * 0.45), w - 1.13, 0.047, 0.082, '#e1d9c7')
  }
  for (const side of [-1, 1])
    for (const i of [0.9, 2.33]) {
      const a = x + side * (w / 2 - i),
        b = end - s * 0.91
      if (!surveyed) {
        m.pole(a, h / 2, b, 0.48, h, '#f6efdf')
        for (const [y, r, t] of [
          [1.21, 0.64, 0.17],
          [1.4, 0.58, 0.11],
          [h - 0.92, 0.53, 0.1],
          [h - 0.76, 0.6, 0.17],
          [h - 0.63, 0.71, 0.12],
        ])
          m.pole(a, y, b, r, t, '#eee2ce')
        m.box(a, 0.62, b, 1.18, 1.28, 1.18, shadow)
        m.box(a, h - 0.36, b, 1.12, 0.66, 1.12, cream)
      }
      m.obstacles.push({ x: a, z: b, w: 1.1, d: 1.1, h })
    }
  m.box(x, h, z + (s * d) / 2, w, 0.79, d, '#e7d2ad')
  m.box(x, h + 0.5, z + (s * d) / 2, w + 0.42, 0.24, d + 0.4, cream)
  m.box(x, h + 0.67, z + (s * d) / 2, w - 0.24, 0.11, d - 0.25, '#83423a')
  if (m.soft) return welcome(m, end, h, w, s, name === '图书馆')
  if (name === '图书馆') {
    if (!surveyed) rail(m, x, end, w, 0, h + 0.5, true)
    if (!surveyed) for (const i of [-1, 1]) rail(m, x + (i * w) / 2, z + (s * d) / 2, 0, d, h + 0.5, true)
    // B05. Individual metal letters stand on the parapet, with a pair
    // of small stays back to the roof. The shallow roof is grey concrete.
    m.box(x, h + 0.74, z + (s * d) / 2, w - 0.28, 0.065, d - 0.31, '#a59489')
    for (const [index, glyph] of [...name].entries()) {
      const u = x + (1 - index) * 3.51
      m.sign(u, h + 2.28, end + 0.08, glyph, 1.95, 2.18, pi, '', '#ffc24c')
      for (const k of [-1, 1]) {
        const a = u + k * 0.31
        m.pole(a, h + 1.59, end + 0.17, 0.036, 1.68, '#765d41')
        m.pole(a, h + 1.56, end + 1.02, 0.042, 2.35, '#514c45', 0, -0.802)
        m.box(a, h + 0.82, end + 1.88, 0.23, 0.09, 0.43, '#62574d')
      }
    }
    if (!surveyed)
      for (const k of [-1, 1]) {
        m.box(x + k * 4.39, 2.73, z - 0.36, 0.51, 3.25, 0.83, '#a5c1c6')
        m.box(x + k * 4.39, 3.74, z - 0.8, 0.45, 0.77, 0.08, '#368284')
      }
  } else {
    if (surveyed) {
      // A18: low parapets turn back to the building, with narrow coping.
      for (const sign of [-1, 1]) {
        const u = x + sign * (w / 2 - 0.17)
        m.box(u, h + 0.821, z + d / 2, 0.36, 0.27, d, cream)
        m.box(u, h + 1.91, z + d / 2, 0.42, 0.13, d, cream)
        m.box(u, h + 1.774, z + d / 2, 0.28, 0.148, d, shadow)
        for (let j = 0; j < 24; j++) {
          const v = z + ((j + 0.5) * d) / 24
          m.pole(u, h + 1.31, v, 0.072, 0.79, cream)
          m.pole(u, h + 1.074, v, 0.107, 0.18, cream)
          m.box(u, h + 1.629, v, 0.194, 0.14, 0.194, cream)
        }
      }
      m.box(x, h + 1.1, z + 0.2, w, 1.08, 0.4, cream)
      m.box(x, h + 1.69, z + 0.2, w, 0.11, 0.48, cream)
      for (let k = -8; k <= 8; k++)
        m.box(x + k * 1.31, h + 0.737, z + d / 2, 0.03, 0.048, d - 0.65, '#a04e43')
    }
    m.box(x, h + 0.78, end, w, 2.23, 0.68, '#e7decc')
    m.box(x, h + 1.93, end, w + 0.18, 0.19, 0.88, cream)
    m.box(x, h - 0.22, end, w + 0.51, 0.17, 0.95, cream)
    m.box(x, h + 0.11, end, w + 0.36, 0.09, 0.78, shadow)
    for (const side of [-1, 1]) {
      m.box(x + side * w * 0.357, h + 1.24, end + 0.27, 0.38, 1.42, 0.4, cream)
      m.box(x + side * (w / 2 - 0.5), h + 1.2, end + 0.29, 0.56, 1.69, 0.45, cream)
    }
    if (!surveyed) {
      m.box(x, h + 1.29, end + 0.38, w * 0.687, 1.33, 0.19, '#7c4537')
      m.sign(x, h + 1.29, end + 0.49, name, w * 0.68, 1.21, 0, '#a32f28', '#ffdf87')
      for (let i = -2; i <= 2; i++) {
        m.box(i * 4.8, h - 0.47, z + d / 2, 0.33, 0.13, d - 1.7, '#d4c9ba')
        m.pole(i * 4.8, h - 0.56, z + d * 0.6, 0.25, 0.06, '#ffedc4')
      }
    }
  }
}
export function buildAxis(m: Model) {
  // South is +Z. Main block and return wings open south, library opens north.
  for (const isLibrary of [false, true]) {
    const s = isLibrary ? -1 : 1,
      z = isLibrary ? -57 : 0
    if (m.soft) {
      const height = college(m, isLibrary)
      crown(m, z, height + 1.4, isLibrary ? 23 : 27, 17, isLibrary)
      const porch = mainPorch(false)
      portico(
        m,
        0,
        z + 9 * s,
        s,
        isLibrary ? 24 : porch.width,
        isLibrary ? 5.8 : porch.depth,
        isLibrary ? 5.9 : porch.height,
        isLibrary ? '图书馆' : '天津外国语大学',
      )
      continue
    }
    const n = isLibrary ? 5 : 10,
      wingN = isLibrary ? 5 : 6
    // A14–18: the upper cornice spans about .73 of the projected wing
    // envelope. Keep the lower returns connected to the existing lobby.
    const half = m.finishMaps ? 35 : 44
    const h = isLibrary ? libraryWalls(m) : elevation(m, 0, z, half * 2, 18, n, 'tower', 'tower')
    const plan = libraryPlan(!!m.finishMaps?.elevations)
    const hw = isLibrary ? h : height(wingN)
    const wingCenter = isLibrary ? plan.center : 34
    const span = isLibrary ? plan.wing : 20
    const rise = isLibrary && m.finishMaps?.elevations ? 3.9 : 3.46
    const surveyed = !!m.finishMaps?.elevations
    if (!isLibrary) {
      if (surveyed) mainDeck(m, h)
      else roofDeck(m, h, half)
    }
    for (const i of [-1, 1]) {
      const x = i * wingCenter
      const length = isLibrary ? 12 : 20
      const center = z + s * (9 + length / 2),
        end = z + s * (9 + length)
      if (!isLibrary) {
        elevation(m, x, center, 20, length, wingN, 'wing', 'side')
        if (half < 44) {
          const w = 44 - half,
            a = i * (half + w / 2)
          if (surveyed) {
            m.footprint(a, 4.5, w, 9, hw)
            courses(m, a, 4.5, w, 9, hw)
            elevationWall(m, wingN, a, 0, w, pi, 'side', 3)
            elevationWall(m, wingN, 44 * i, 4.5, 9, (i * pi) / 2, 'side', 3)
            wingTrim(m, i, hw)
          } else {
            m.blocks.push({ x: a, z, w, d: 18, h: hw })
            courses(m, a, z, w, 18, hw)
            elevationWall(m, wingN, a, -9, w, pi, 'side', 3)
            elevationWall(m, wingN, 44 * i, 0, 18, (i * pi) / 2, 'side', 5)
            m.box(a, hw + 0.13, z, w, 0.16, 18, '#675f57')
          }
        }
      }
      // The wing ridges meet the upper block. Their gable ends face the square or courts.
      const roofLength = isLibrary ? 26 : 29
      const mid = z + s * (9 + length - roofLength / 2)
      if (surveyed && isLibrary) {
        if (i === 1) libraryPitches(m, wingCenter, mid, (span + 0.9) / 2, roofLength, hw + 0.16, rise - 0.22)
      } else if (surveyed) wingPitch(m, x, hw)
      else m.roof(x, mid, span + 0.9, roofLength, hw + 0.16, rise - 0.22, 0)
      pediment(m, x, end + s * 0.02, span + 0.7, hw, rise, s < 0 ? pi : 0)
      if (isLibrary) {
        pediment(m, x, z + 5.02, span + 0.7, hw, rise)
        m.finishMaps?.detail(m.scene, 'round', x, hw + 0.89, end - 0.24, pi)
      } else {
        doors(m, x, end, 0, 3.28, 0.86, 3.16)
        m.box(x, 4.2, end + 0.8, 7, 0.38, 2.1, shadow)
        rail(m, x, end + 1.82, 7, 0, 4.36, true)
        wingEntry(m, x)
      }
      for (const a of [-1, 1]) {
        const edge = z + a * 9
        if (!isLibrary)
          rail(
            m,
            (surveyed ? 23.25 : (half + 14) / 2) * i,
            z + a * 7.71,
            surveyed ? 20.53 : half - 15,
            0,
            h + 1.53,
          )
        if (surveyed && (!isLibrary || a === s)) continue
        m.box(14 * i, h - 2, edge, 0.58, 3.9, 0.45, cream)
        m.box(14 * i, (h + 1) / 2, edge, 0.32, h - 5, 0.37, '#bd6c50')
      }
      if (!isLibrary) rail(m, i * (surveyed ? 33.53 : half - 0.38), z, 0, 15.6, h + 1.45)
      else {
        // B05 and A02. The small tile pitches terminate against the wing
        // roofs. They frame flat wells on either side of the central crown.
        const edge = i * 19.65
        {
          const outer = z - 9.38,
            ridge = z - 7.63
          m.quad(
            'roof',
            [
              [i * 11.8, h + 0.21, outer],
              [i * 27.5, h + 0.21, outer],
              [i * 29.4, h + 1.86, ridge],
              [i * 11.8, h + 1.86, ridge],
            ],
            '#f1b39e',
            3,
            1,
          )
          m.box(edge, h + 1.04, ridge, 15.66, 1.76, 0.17, '#eee7d6')
          rail(m, edge, ridge, 15.67, 0, h + 1.81, true)
          for (let k = 0; k < 5; k++) {
            const a = i * (12 + k * 3.86)
            m.box(a, h + 2.38, ridge, 0.35, 1.18, 0.42, cream)
            m.oval(a, h + 3.05, ridge, 0.21, 0.21, 0.21, cream, false, 0)
          }
        }
        for (let k = 0; k < 6; k++)
          m.box(i * 18, h + 0.29, z + 2.3 * (k - 2.5), 11.92, 0.035, 0.084, '#857970')
      }
    }
    // Relief on the continuous tall bays. The lower ends disappear behind the porch.
    for (const face of [-1, 1]) {
      if (surveyed && (!isLibrary || face === s)) continue
      for (const center of [-1, 0, 1]) {
        const a = center * (isLibrary ? 7.45 : 8.1),
          b = z + face * 9.18
        m.arch(a, h - 5.6, b, 1.83, 0.17, cream)
        for (const i of [-1, 1]) {
          m.box(a + i * 1.825, (h - 0.6) / 2, b, 0.28, h - 10.6, 0.34, cream)
          if (!isLibrary || !center) m.box(a + i * 1.825, h - 5.36, b, 0.72, 0.36, 0.59, cream)
        }
        if (!isLibrary) for (let j = 0; j < n - 2; j++) m.box(a, 5.27 + j * 3.65, b, 3.55, 0.15, 0.4, cream)
      }
    }
    for (const i of [-1, 1]) {
      const a = wingCenter * i,
        b = z + s * (isLibrary ? 21.15 : 29.15)
      if (m.finishMaps?.elevations) {
        if (!isLibrary) continue
        m.box(a, hw + 0.85, b, 0.14, 1.58, 0.19, cream)
        m.box(a, hw + 0.85, b, 1.62, 0.14, 0.19, cream)
        continue
      }
      for (const k of [-1, 1]) m.box(a + 1.87 * k, hw * 0.5 + 1.55, b, 0.27, hw - 6.4, 0.32, cream)
      m.arch(a, hw - 1.79, b, 1.86, 0.16, cream)
      m.box(a, hw + 0.85, b, 0.14, 1.58, 0.19, cream)
      m.box(a, hw + 0.85, b, 1.62, 0.14, 0.19, cream)
    }
    m.box(0, h + 0.19, z, isLibrary ? 73.8 : 2 * half - 0.2, 0.15, 17.7, '#635653')
    if (!isLibrary && !surveyed) {
      for (const face of [-1, 1]) {
        m.box(0, h + 0.08, z + face * 9.16, 29.6, 0.46, 0.91, cream)
        m.box(0, h + 0.49, z + face * 9.16, 28.9, 0.35, 0.62, shadow)
        m.box(0, h + 0.77, z + face * 9.16, 29.4, 0.24, 0.93, cream)
        for (let i = -12; i <= 12; i++) m.box(i * 1.14, h - 0.32, z + face * 9.28, 0.49, 0.4, 0.75, cream)
        for (const dx of [-12.8, -4.08, 4.08, 12.8])
          for (let j = 0; j < 34; j++)
            m.box(dx, 8.96 + j * 0.722, z + face * 9.09, 0.89, 0.62, 0.3, j % 2 ? '#8b3a30' : '#904134')
      }
    }
    if (surveyed && !isLibrary) {
      const step = towerFront - 9
      // Leave the north end over the hall in place. Only the south
      // face, dormer and coping advance over the central projection.
      crown(m, step / 2, h + 0.78, 25, 17 + step, false)
    } else crown(m, z, h, isLibrary ? 24 : m.finishMaps ? 25 : 28, 17, isLibrary)
    const porch = mainPorch(!!m.finishMaps)
    portico(
      m,
      0,
      z + 9 * s,
      s,
      isLibrary ? 24 : porch.width,
      isLibrary ? 5.8 : porch.depth,
      isLibrary ? 5.9 : porch.height,
      isLibrary ? '图书馆' : '天津外国语大学   ·   滨海校区',
    )
  }
  auditorium(m)
}
