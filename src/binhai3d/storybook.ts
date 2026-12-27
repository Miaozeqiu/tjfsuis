import { awning, windowGarden } from './arcadeDecor'
import type { Model } from './model'
import { clayRoof, firedClay } from './kiln'
import { doors } from './doors'
import { wingEntry } from './details'
import { lobbyEntry } from './lobby'
import { facade } from './facade'

const cream = '#f1dec3',
  stone = '#cdab8c',
  coral = '#ad5447'
const pi = Math.PI

// Give the animated campus its own rhythm of bays while retaining the
// original walkable outline, recesses, door clearances and stair landings.
export function college(m: Model, library: boolean) {
  const s = library ? -1 : 1,
    z = library ? -57 : 0
  const h = library ? 21.4 : 28.6,
    wingH = library ? 15.6 : 16.45
  const width = library ? 48 : 88
  const key = m.tile('clay-bricks', () => firedClay(false))
  const brick = library ? '#fff4e3' : '#fff7ef'
  const paint = library ? '#44838a' : coral
  const roof = library ? 'library' : 'college'
  function wall(x: number, b: number, w: number, height: number, yaw: number, base = 0) {
    m.wall(x, b, base, w, height - base, yaw, key, brick, w / 8, (height - base) / 8)
  }
  function planter(x: number, y: number, b: number, sign: number, size: number) {
    m.round(x, y - 0.41, b + sign * 0.48, size + 0.28, 0.91, 0.97, '#ffe7c2')
    m.round(x, y - 0.05, b + sign * 0.53, size + 0.53, 0.26, 1.04, stone)
    windowGarden(m, x, y + 0.071, b + sign * 0.53, sign > 0 ? 0 : pi, size, 1.29)
  }
  function bays(
    x: number,
    b: number,
    yaw: number,
    w: number,
    n: number,
    levels: number,
    height: number,
    door = false,
    flowers = false,
  ) {
    const step = (w - 1.82) / n,
      floor = (height - 0.97) / levels
    for (let i = 0; i < n; i++) {
      const off = step * (i + 0.5 - n / 2)
      const a = x + off * Math.cos(yaw),
        v = b - off * Math.sin(yaw)
      for (let j = 0; j < levels; j++) {
        if (!j && door && Math.abs(off) < 2.1) continue
        const hero = flowers && Math.abs(off) < 1
        // The double-height window, planter and round attic light form
        // one bay. Keep the classroom and office bays square headed.
        if (hero && j === 2) continue
        const tall = hero && j === 1
        const bw = step * (tall ? 0.607 : 0.453)
        const bh = floor * (tall ? 1.58 : 0.605)
        const y = 0.53 + floor * (j + (tall ? 1 : 0.5)) - bh * 0.5
        m.opening(a, v, y, bw, bh, yaw, tall ? bw * 0.48 : 0, 2)
        if (tall) {
          m.round(a, y + (bh - bw * 0.48) * 0.51, v + s * 0.32, bw + 0.24, 0.35, 0.67, '#2b6073')
          planter(a, y - 0.06, v, s, bw + 0.36)
        }
      }
    }
  }
  function bands(x: number, b: number, w: number, d: number, H: number) {
    for (const [y, t, r, col] of [
      [0.49, 1.02, 0.65, stone],
      [1.02, 0.34, 1.22, cream],
      [5.38, 0.27, 0.96, stone],
      [5.65, 0.34, 1.44, cream],
      [H - 0.61, 0.49, 1.04, stone],
      [H - 0.14, 0.53, 2.11, cream],
    ] as const)
      m.round(x, y, b, w + r, t, d + r, col)
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        const px = x + dx * (w / 2 - 0.34),
          pz = b + dz * (d / 2 - 0.34)
        m.round(px, H / 2, pz, 2.1, H, 2.1, '#ddc1a2')
        m.round(px, 2.7, pz, 2.19, 5.36, 2.19, cream)
        for (const y of [0.57, 5.38, H - 1.16]) m.round(px, y, pz, 2.49, 0.97, 2.47, y < 1 ? stone : cream)
      }
  }

  if (library) m.footprint(0, z, width, 18, h)
  else m.blocks.push({ x: 0, z, w: width, d: 18, h })
  const front = z + 9 * s
  // Flank the doors with inset reading windows. Keep the lobby opening
  // clear and hang the lights well above the walked surface.
  const porchHeight = library ? 5.9 : 7.12
  const teal = '#265b6f',
    brass = '#eca344'
  // An inset bank of glass, cut into a lighter, projecting stone facade.
  // No slab crosses the open lobby below.
  const inset = (offset: number) => front + s * offset
  const bottom = library ? 8.43 : 9.44
  m.round(0, (bottom + h) / 2, inset(0.37), 24.86, h - bottom + 0.38, 1.24, '#ddbc99')
  m.round(0, bottom + 0.03, inset(0.69), 25.46, 1.08, 2.58, cream)
  m.round(0, h - 0.38, inset(0.64), 26.84, 1.4, 2.84, cream)
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const x = i * 7.83
    const y = (bottom + h) / 2
    m.round(x, y, inset(1.12), 1.64, h - bottom, 1.61, '#f1daba')
    m.round(x, h - 1.63, inset(1.18), 2.04, 1.49, 2.09, cream)
    m.round(x, bottom + 0.85, inset(1.14), 2.12, 1.12, 1.93, cream)
  }
  for (const side of [-1, 1]) {
    const yaw = library ? pi : 0
    const bayX = side * (library ? 7.88 : 7.42)
    m.opening(bayX, front + s * 0.071, 1.68, 4.03, porchHeight - 2.48, yaw, 1.43, 2, 0.65)
    for (const dx of [-2.54, 2.54]) {
      const u = bayX + dx
      m.pole(u, porchHeight * 0.5, front + s * 0.17, 0.26, porchHeight, cream)
      m.round(u, 1.48, front + s * 0.17, 0.77, 0.56, 0.78, stone)
      m.round(u, porchHeight - 0.78, front + s * 0.17, 0.85, 0.65, 0.78, stone)
    }
    for (const x of [3.55, 8.8]) {
      const u = side * x,
        w = front + s * (library ? 3.12 : 4.86)
      m.pole(u, porchHeight - 0.78, w, 0.072, 0.89, teal)
      m.pole(u, porchHeight - 1.19, w, 0.462, 0.22, teal)
      m.oval(u, porchHeight - 1.52, w, 0.48, 0.47, 0.48, '#fff4bf', false, 0)
      m.pole(u, porchHeight - 1.92, w, 0.18, 0.16, brass)
    }
    const sideX = side * 18.75
    m.round(sideX, h * 0.49, inset(0.18), 0.98, h * 0.98, 1.33, stone)
    for (const off of [-2.195, 2.195]) {
      const x = sideX + off
      const level = (h - 0.97) / (library ? 3 : 4)
      awning(m, x, level + 0.29, front + s * 0.37, yaw, 3.98, teal)
      planter(x, level * 1.16 + 0.35, front, s, 3.2)
    }
  }
  const opening = library ? 0 : lobbyEntry.width
  if (!library) {
    for (const side of [-1, 1]) wall(side * (width + opening) * 0.25, front, (width - opening) * 0.5, h, 0)
    wall(0, front, opening, h, 0, lobbyEntry.height)
  } else wall(0, front, width, h, pi)
  wall(0, z - 9 * s, width, h, library ? 0 : pi)
  bays(0, z - 9 * s, library ? 0 : pi, width, library ? 8 : 14, library ? 3 : 4, h)
  for (const side of [-1, 1]) {
    wall(side * width * 0.5, z, 18, h, (side * pi) / 2)
    bays(side * width * 0.5, z, (side * pi) / 2, 18, 3, library ? 3 : 4, h)
    bays(side * 18.75, front, library ? pi : 0, 10.6, 2, library ? 3 : 4, h)
    if (!library) {
      for (let i = 0; i < 3; i++) m.opening(side * (27.5 + i * 6.24), front, 18.3, 2.97, 6.51, 0, 0, 2)
    }
    const x = 34 * side,
      center = library ? -65 : 19,
      length = library ? 26 : 20,
      end = center + (s * length) / 2
    m.footprint(x, center, 20, length, wingH)
    wall(x, end, 20, wingH, library ? pi : 0)
    if (library) readingBay(m, x, end, wingH)
    else bays(x, end, 0, 20, 3, 3, wingH, true, true)
    for (const dir of [-1, 1]) {
      const depth = library && dir !== side ? 12 : length
      wall(x + 10 * dir, end - (s * depth) / 2, depth, wingH, (dir * pi) / 2)
      bays(
        x + 10 * dir,
        end - (s * depth) / 2,
        (dir * pi) / 2,
        depth,
        depth > 22 ? 4 : depth > 16 ? 3 : 2,
        3,
        wingH,
      )
    }
    if (library) {
      m.footprint(side * 30.5, -50, 13, 4, wingH)
      wall(side * 30.5, -48, 13, wingH, 0)
      wall(side * 37, -50, 4, wingH, (side * pi) / 2)
      wall(side * 40.5, -52, 7, wingH, 0)
      bays(side * 30.5, -48, 0, 13, 2, 3, wingH)
      bays(side * 40.5, -52, 0, 7, 1, 3, wingH)
      m.round(side * 30.5, wingH, -50, 14, 1, 5, cream)
    } else {
      doors(m, x, end, 0, 3.28, 0.86, 3.16)
      wingEntry(m, x)
      m.round(x, 4.61, end + 0.77, 7.37, 0.82, 2.29, cream)
      m.round(x, 5.06, end + 0.78, 7.59, 0.53, 2.51, paint)
    }
    bands(x, center, 20, length, wingH)
    const roofLength = library ? 26 : 22
    clayRoof(
      m,
      x,
      end - (s * roofLength) / 2,
      20.78,
      roofLength + 0.48,
      wingH + 0.12,
      5.48,
      0,
      library ? 0.36 : 0,
      roof,
    )
    if (library) continue
    const attic = wingH + 2.38
    m.pole(x, attic, end + s * 1.12, 1.54, 0.89, cream, 0, pi / 2)
    m.disk(x, attic, end + s * 1.59, 1.2, teal)
    m.arch(x, attic, end + s * 1.61, 1.29, 0.19, cream, true)
    for (const t of [0, pi / 2]) m.round(x, attic, end + s * 1.68, 2.49, 0.19, 0.21, stone, 0, t)
  }
  // Only upper cornices cross the tower. Keep the lobby and courtyard open.
  for (const sign of [-1, 1]) {
    const y = h - 0.96
    m.round(0, y, z - sign * 9, width + 0.36, 0.43, 0.65, stone)
    m.round(0, h - 0.18, z - sign * 9, width + 0.73, 1.05, 1.39, cream)
    for (const side of [-1, 1]) {
      const x = sign * (width / 2 - 0.35)
      m.round(x, h / 2, z + side * 8.64, 1.92, h, 1.92, stone)
      m.round(x, h - 1.42, z + side * 8.64, 2.45, 2.32, 2.45, cream)
    }
    m.round((sign * width) / 2, h - 0.18, z, 1.42, 1.06, 19.2, cream)
  }
  for (const i of [-1, 0, 1]) {
    const x = 7.83 * i,
      base = library ? 9.45 : 10.44
    const size = 5.52,
      H = h - base - 1.57
    const yaw = library ? pi : 0
    const spring = base + H - 2.72
    const { rod, round, pt } = facade(m, x, front, yaw)
    m.opening(x, inset(1.02), base, size, H, yaw, 2.72, 3)
    // Align the three panes with the two physical mullions. Above the
    // transom a fan of six coloured lights surrounds a brass boss.
    for (const sign of [-1, 1])
      round((sign * size) / 6, (base + spring) / 2, 1.21, 0.17, spring - base, 0.31, teal)
    round(0, spring, 1.3, 5.61, 0.28, 0.45, teal)
    for (let n = 1; n < 6; n++) {
      const a = (n * pi) / 6
      rod(0, spring, 1.25, 2.65 * Math.cos(a), spring + 2.65 * Math.sin(a), 0.16, teal)
    }
    m.arch(...pt(0, spring, 1.26), 2.56, 0.18, teal, false, yaw)
    m.arch(...pt(0, spring, 1.36), 1.08, 0.087, brass, false, yaw)
    m.disk(...pt(0, spring, 1.56), 0.51, brass, yaw)
    m.disk(...pt(0, spring, 1.62), 0.32, cream, yaw)
    round(0, base - 0.25, 1.17, 6.96, 0.62, 1.82, stone)
    for (let j = 1; j < 3; j++)
      m.round(x, base + (j * (H - 2.72)) / 3, inset(1.24), size + 0.21, 0.33, 0.51, teal)
    for (const side of [-1, 1]) {
      const a = x + side * 3.16
      m.round(a, (base + h - 2) * 0.5, inset(1.24), 0.74, h - base - 2, 1.02, cream)
      m.round(a, h - 4.23, inset(1.48), 1.06, 0.77, 1.11, cream)
    }
  }
  clayRoof(m, 0, z, width + 0.73, 18.59, h, 4.27, 0, 0.34, roof)
  return h
}

// Both reading rooms project over the ground-floor windows. Three facets
// wrap each oriel, so its side lights still read from the cross street.
function readingBay(m: Model, x: number, z: number, h: number) {
  const { round, trim, pos } = facade(m, x, z, pi)
  const ink = '#26576a',
    green = '#438c85'
  for (const i of [-1, 0, 1]) {
    m.opening(...pos(5.72 * i, 0.04), 1.36, 3.94, 3.47, pi, 1.62, 2)
    awning(m, x + i * 5.72, 4.96, z - 0.1, pi, 4.55, green)
  }
  for (const side of [-1, 1]) {
    const u = side * 7.48
    for (let i = 0; i < 2; i++) m.opening(...pos(u, 0.04), 6.59 + i * 4.26, 2.42, 3.24, pi, 0, 2)
    round(u, 10.34, 0.32, 3.67, 0.46, 0.98, cream)
  }
  const top = h + 1.2
  round(0, 10.94, 0.69, 10.9, 10.6, 1.58, stone)
  round(0, 10.94, 1.65, 7.9, 10.61, 2.98, '#ffdbab')
  round(0, 5.97, 1.12, 11.72, 0.96, 4.68, cream)
  round(0, 6.42, 1.69, 10.27, 0.56, 4.08, green)
  round(0, top - 0.36, 1.54, 11.67, 1.11, 4.23, cream)
  round(0, top + 0.13, 1.64, 12.15, 0.67, 4.68, ink)
  m.opening(...pos(0, 3.16), 7.01, 6.56, 8.71, pi, 3.21, 3)
  round(0, 9.76, 3.37, 6.71, 0.39, 0.54, ink)
  round(0, 12.51, 3.37, 6.71, 0.32, 0.54, ink)
  for (const sign of [-1, 1]) {
    const yaw = pi + sign * 0.85
    m.round(x - sign * 4.58, 11, z - 2.21, 2.63, 10.49, 0.58, stone, yaw)
    m.opening(x - sign * 4.83, z - 2.43, 7.07, 1.58, 8.23, yaw, 0.79, 2)
    for (const level of [9.76, 12.51]) m.round(x - sign * 4.92, level, z - 2.51, 1.74, 0.22, 0.39, ink, yaw)
    round(sign * 3.69, 11.24, 3.15, 0.86, 9.47, 0.98, cream)
    trim(sign * 1.093, 9.81, 3.31, 0.172, 5.51, 0.37, ink)
    round(sign * 3.67, 7.07, 3.11, 1.01, 0.72, 1.22, stone)
    round(sign * 3.67, 15.48, 3.11, 1.01, 0.79, 1.22, stone)
  }
  m.arch(x, top + 0.04, z - 3.94, 1.45, 0.26, ink, false, pi)
  m.disk(x, top + 0.04, z - 4.04, 1.38, green, pi)
  m.disk(x, top + 0.04, z - 4.13, 0.77, '#f5b94e', pi)
  m.arch(x, top + 0.04, z - 4.14, 1.38, 0.12, ink, true, pi)
}
