import { auditoriumHeight } from './auditorium'
import { Model, type XYZ } from './model'
const ivory = '#ffefd2',
  ash = '#c8b5a2',
  terracotta = '#8e3b32'

// A18, P02. Cast the vertical shadows of the rusticated corners, keystones
// and the deep sill courses independently of the brick texture.
export function relief(
  m: Model,
  x: number,
  z: number,
  sign: number,
  h: number,
  wing: boolean,
  lib: boolean,
  span: number,
  bays: number,
) {
  const bay = span / bays
  const out = (d: number) => z + sign * d
  for (const side of [-1, 1]) {
    for (const u of wing ? [1.5, 2.42] : lib && bays === 12 ? [3, 5.9] : [3, 6, 8.9]) {
      const a = x + side * u * bay
      for (let j = 0; j < Math.floor((h - 8.6) / 0.57); j++) {
        m.box(
          a,
          5.35 + j * 0.57,
          out(0.14),
          u % 1 === 0 ? 0.89 : 0.58,
          0.51,
          0.35,
          j % 2 ? '#934335' : '#9c4b39',
        )
      }
    }
    for (let i = 0; i < (wing ? 2 : bays / 2 - 3); i++) {
      const a = x + side * (wing ? i + 1 : i + 3.5) * bay
      for (let k = 0; k < Math.round((h - 5) / 3.65); k++) {
        const s = 5.34 + k * 3.65
        m.box(a, s + 0.19, out(0.17), bay * 0.59, 0.15, 0.37, ivory)
        m.box(a, s + 2.86, out(0.14), bay * 0.58, 0.14, 0.33, ivory)
        if (s + 3.11 < h - 0.4) m.box(a, s + 3.03, out(0.18), 0.37, 0.29, 0.41, ivory)
      }
      // The wedge above each of the stone base's arched windows.
      if (!wing || h > 20) m.box(a, 4.34, out(0.14), 0.37, 0.55, 0.38, ivory)
    }
  }
  for (let i = 0; i < span / 0.81; i++) {
    m.box(x - span / 2 + 0.31 + i * 0.81, h - 3.79, out(0.22), 0.27, 0.32, 0.45, ivory)
  }
  if (wing) return
  // P02. The middle bay is wider and framed by a pair of pilasters.
  for (const col of [-1, 0, 1]) {
    const a = x + col * (lib ? 7.45 : 8.1)
    m.box(a, h - 3.78, out(0.4), 0.55, 0.61, 0.5, ivory)
    if (lib) {
      m.box(a, h - 8.72, out(0.16), 3.56, 0.89, 0.31, '#e1d9ca')
      for (const y of [h - 8.26, h - 9.12]) m.box(a, y, out(0.22), 3.69, 0.11, 0.39, ivory)
      for (let k = -1; k <= 1; k++) m.box(a + k * 1.07, h - 8.69, out(0.326), 0.96, 0.56, 0.036, '#ece6d6')
      if (col) continue
    }
    for (const side of [-1, 1]) {
      const u = a + side * 2.14
      m.box(u, h - 5.51, out(0.31), 1.12, 0.29, 0.65, ivory)
      m.box(u, h - 5.72, out(0.31), 0.86, 0.17, 0.54, ash)
      if (!col) {
        if (lib) {
          m.pole(u, h - 8.84, out(0.42), 0.24, 6.31, ivory)
          for (const y of [h - 6.11, h - 8.06, h - 9.39]) m.pole(u, y, out(0.42), 0.33, 0.17, ivory)
        } else m.box(u, (h + 0.7) / 2, out(0.25), 0.28, h - 10.92, 0.48, ivory)
        m.box(u, h - 5.27, out(0.34), 1.25, 0.19, 0.71, ivory)
      }
    }
  }
}

export function roofDeck(m: Model, h: number, half: number) {
  // A06, A18. Two equipment rooms, shallow pitched eaves, vents and
  // satellite dishes on plinths, behind the perimeter rail.
  for (const s of [-1, 1]) {
    const x = s * 22
    m.box(x, h + 1.65, -1.1, 10.8, 3.1, 6.5, '#cdc9b8')
    m.box(x, h + 3.23, -1.1, 11.26, 0.25, 7.04, ivory)
    m.box(x, h + 3.38, -1.1, 10.96, 0.1, 6.74, '#5d5752')
    for (let j = -1; j <= 1; j++) {
      m.box(x + 2.5 * j, h + 1.96, 2.18, 1.85, 1.35, 0.13, '#343d40')
      for (let i = 0; i < 6; i++) m.box(x + 2.5 * j, h + 1.45 + i * 0.19, 2.27, 1.77, 0.063, 0.11, '#8e9895')
    }
    for (let j = 0; j < 3; j++) {
      const a = s * (half < 44 ? 27.4 + j * 2.79 : 29 + j * 3.3)
      m.box(a, h + 0.64, -4, 2.61, 0.77, 2, '#c1bcb4')
      m.pole(a, h + 1.04, -4, 0.81, 0.13, '#575c5d')
      for (let k = -3; k <= 3; k++) m.box(a + k * 0.19, h + 1.12, -4, 0.042, 0.035, 1.13, '#b5b6ab')
    }
    for (const k of s < 0 ? [0, 1, 2] : [1, 2]) {
      const a = s * (half < 44 ? 21 + k * 5.2 : 23 + k * 7.1),
        z = k === 1 ? -0.49 : 4.4
      m.box(a, h + 0.48, z, 2.4, 0.43, 1.9, ash)
      m.pole(a, h + 1.34, z, 0.115, 1.95, ivory)
      const dx = Math.sin(-s * 0.25),
        dz = Math.cos(-s * 0.25)
      m.disk(a, h + 2.63, z, 1.39, '#f3efdf', -s * 0.25)
      m.pole(a, h + 2.14, z + 0.68, 0.042, 1.77, ash, 0, 1.04)
      m.oval(a + dx * 0.28, h + 2.63, z + dz * 1.41, 0.14, 0.14, 0.22, '#918d82')
    }
    for (const front of [-1, 1]) {
      const p: XYZ[] = [
        [s * 14, h + 0.23, front * 9.33],
        [s * (half + 0.45), h + 0.23, front * 9.33],
        [s * (half - 0.6), h + 1.49, front * 7.76],
        [s * 14, h + 1.49, front * 7.76],
      ]
      m.quad('roof', [p[0], p[1], p[2], p[3]], '#d89b89', 5, 1)
      m.box((s * (half + 14)) / 2, h + 1.46, front * 7.78, half - 13.12, 0.12, 0.24, ivory)
    }
    m.box(s * (half - 0.37), h + 0.73, 0, 0.85, 1.41, 16.3, terracotta)
  }
}

export function wingEntry(m: Model, x: number) {
  // The short stair is set back behind a white balustrade. The two side
  // flights turn outward instead of leading onto the parking bays (A18).
  m.pavingBlock(x, 0.43, 30.63, 7.4, 0.86, 3.27, '#b8aa9c')
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const a = x + side * (3.76 + j * 0.42),
        h = 0.86 - j * 0.143
      m.pavingBlock(a, h / 2, 30.67, 0.43, h, 3.2, ash)
      m.pavingBlock(a, h + 0.012, 30.67, 0.46, 0.047, 3.23, ivory)
      m.box(a, h + 0.48, 32.31, 0.13, 0.91, 0.16, ivory)
    }
    m.box(x + side * 4.94, 1.4, 32.3, 2.81, 0.15, 0.25, ivory, 0, -side * 0.331)
    m.box(x + 3.61 * side, 1.24, 32.3, 0.39, 1.2, 0.39, ivory)
    m.box(x + 6.2 * side, 0.58, 32.3, 0.44, 1.16, 0.44, ivory)
    m.box(x + 2.7 * side, 2.51, 30.34, 0.38, 3.41, 0.38, ivory)
  }
  for (let j = -10; j <= 10; j++) m.box(x + 0.343 * j, 1.27, 32.3, 0.12, 0.94, 0.15, ivory)
  m.box(x, 1.79, 32.3, 7.43, 0.16, 0.3, ivory)
  m.obstacles.push({ x, z: 32.3, w: 12.4, d: 0.38, h: 1.85 })
}

// A30 shows the central three lights stepping out from the flanks
// above the porch roof. Estimated from the visible west return.
export const towerFront = 10.36

// Local height of the porch landings and the two lateral staircases.
export const mainPorch = (real: boolean) =>
  real ? { width: 23.6, depth: 10.3, height: 8.94 } : { width: 27.4, depth: 7.6, height: 7.12 }

// The surveyed entrance is centred on x = 0. The mesh, walking surface
// and exported multiplayer grid all use this footprint.
const porch = mainPorch(true)
export const mainLanding = {
  edge: porch.width / 2 - 0.6,
  front: 10 + porch.depth,
  tread: 0.45,
  extension: 0.55,
  plinthX: 10.052,
  plinthZ: 9 + porch.depth - 0.91,
  back: 9 + porch.depth - 2.04,
  cheekX: 11.89,
  copingWidth: 0.368,
  copingTop: 1.26,
  drop: 0.956,
}

export function mainStairWalls(m: Model) {
  const p = mainLanding
  for (const side of [-1, 1]) {
    m.obstacles.push(
      { x: side * p.edge, z: (9 + p.back) / 2, w: 0.158, d: p.back - 9, h: 1.14 },
      // Leave the 1 cm nosing out of the solid footprint. With the
      // walker's margin it would occupy the entire lower tread at z = 20.
      { x: side * p.plinthX, z: p.plinthZ, w: 3.34, d: 2.24, h: 1.047 },
    )
    // Approximate the sloped coping at the midpoint of each metre.
    const run = p.front - p.back
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3
      m.obstacles.push({
        x: side * p.cheekX,
        z: p.back + run * t,
        w: p.copingWidth,
        d: run / 3,
        h: p.copingTop - p.drop * t,
      })
    }
  }
}

// Metres, scale and azimuth of the library's pavement trees.
export const libraryTrees = [
  [-33.4, -83.45, 1.04, 0],
  [-43.55, -80.65, 1.12, 1.34],
  [32.6, -83.47, 1.12, 4.3],
  [43.17, -80.48, 0.94, -1.36],
] as const

export function libraryPlan(surveyed: boolean) {
  // Symmetric fit to B05, retaining the A08 rear setback and the north threshold.
  const inner = surveyed ? 17.5 : 24,
    wing = surveyed ? 23 : 20
  return { inner, wing, center: inner + wing / 2, outer: inner + wing, eaves: surveyed ? 20.55 : 19.6 }
}

export function stairHeight(x: number, z: number, real = false) {
  const side = Math.abs(Math.abs(x) - 34)
  if (z >= 29 && z <= 32.6 && side <= 6.4) return Math.min(0.86, (6.4 - side) * 0.32)
  if (z >= -7.72 && z < 9 && Math.abs(x) <= 9.78) return 1.14
  if (z >= 9 && z <= mainLanding.front) {
    if (real) {
      const run = mainLanding.front - z
      const extra = run <= 2 * mainLanding.tread ? mainLanding.extension : 0
      if (Math.abs(x) < mainLanding.edge + extra) return Math.min(1.14, run * 0.39)
    } else {
      const { width, depth } = mainPorch(false)
      if (z <= 10 + depth && Math.abs(x) < width / 2 - 0.6) return Math.min(1.11, (10 + depth - z) * 0.39)
    }
  }
  if (z <= -66 && z >= -72.8 && Math.abs(x) < (real ? 11.4 : 11.6))
    return Math.min(1.11, (z + 72.8) * (real ? 1.11 / (7 * 0.45) : 0.39))
  return auditoriumHeight(x, z)
}
