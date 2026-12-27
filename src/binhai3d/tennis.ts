import { doors } from './doors'
import { type Model, pi } from './model'
import { tennisGallery } from './courtHall'

const red = '#993d37',
  edge = '#81312c',
  white = '#eeeae2',
  metal = '#696366'
// West gallery in A20/A21, P15, and photograph 35 of the 2020 gallery.
// Local horizontal coordinate is Z. The street is west (-X).
export function tennisEntry(m: Model) {
  const open = !!m.finishMaps?.gym
  const z = -126,
    yaw = -pi / 2
  const face = 31.55,
    back = 35.14,
    half = 8.8
  const wall = (x: number, u: number, v: number, w: number, h: number, d: number, c: string) => {
    m.box(x, v, z + u, d, h, w, c)
  }
  const glazing = (x: number, u: number, y: number, w: number, h: number, n: number) => {
    wall(x, u, y, w + 0.18, h + 0.2, 0.18, '#542d32')
    wall(x - 0.076, u, y, w + 0.11, h + 0.12, 0.08, '#d8cdc0')
    if (open) {
      const old = m.boxBatch
      m.boxBatch = 'gym-glass'
      wall(x - 0.132, u, y, w, h, 0.027, n === 1 ? '#19222c' : '#243040')
      m.boxBatch = old
      for (const s of [-1, 1]) {
        wall(x - 0.204, u + s * (w / 2 + 0.026), y, 0.058, h + 0.12, 0.177, '#c0b7ab')
        wall(x - 0.204, u, y + s * (h / 2 + 0.025), w + 0.08, 0.054, 0.19, '#b0a99c')
      }
      wall(x - 0.242, u, y - h / 2 - 0.081, w + 0.147, 0.057, 0.274, '#968978')
    } else
      m.wall(
        x - 0.13,
        z + u,
        y - h / 2,
        w,
        h,
        yaw,
        'glass',
        '#768596',
        n,
        1,
        x > 34 ? 0.21 : n === 1 ? 0.35 : 0.54,
      )
    if (n > 1) {
      for (let i = 1; i < n; i++) wall(x - 0.165, u + w * (i / n - 0.5), y, 0.055, h, 0.065, white)
      wall(x - 0.16, u, y + 0.56, w, 0.052, 0.08, white)
    }
  }
  // U-shaped collision footprint leaves the recessed porch open on foot.
  if (open) {
    // S35. Two side lights flank the open centre leaves. The depth of
    // this passage beyond the photographed threshold is estimated.
    const x = (42 + back) / 2,
      length = 42 - back
    m.blocks.push({ x, z, w: length, d: 42, h: 8.6 })
    wall(x, 0, 5.81, 42, 5.58, length, red)
    wall(x, 0, 3.02, 4.38, 0.127, length, white)
    wall(x, 0, 0.056, 4.48, 0.108, length + 0.23, '#887d73')
    wall(back - 0.086, 0, 3.65, half * 2, 1.66, 0.16, '#d3cabe')
    for (const s of [-1, 1]) {
      wall(x, s * 11.6, 1.51, 18.8, 3.02, length, red)
      wall(x, s * 2.169, 1.55, 0.16, 2.96, length, white)
      wall(x, s * 2.063, 0.2, 0.07, 0.22, length, '#635859')
      wall(back - 0.086, s * 5.5, 1.44, 6.6, 2.88, 0.16, '#c7bdad')
      m.obstacles.push({ x, z: z + s * 11.6, w: length, d: 18.88, h: 8.6 })
      glazing(back - 0.28, s * 1.732, 1.47, 0.86, 2.58, 1)
      wall(back - 0.494, s * 1.211, 1.47, 0.096, 2.72, 0.161, '#d4cfc5')
      // Door leaves folded inwards, with an open 2.3 m clearance.
      wall(back + 0.49, s * 1.35, 1.47, 0.081, 2.69, 1.22, '#39393a')
      for (const y of [0.22, 1.22, 2.78]) wall(back + 0.49, s * 1.35, y, 0.121, 0.086, 1.27, white)
      for (const v of [-0.6, 0.6]) wall(back + 0.49 + v, s * 1.35, 1.47, 0.124, 2.68, 0.074, white)
      wall(back + 0.84, s * 1.232, 1.31, 0.052, 0.72, 0.057, '#b99966')
      m.obstacles.push({ x: back + 0.23, z: z + s * 1.7, w: 2, d: 1, h: 3 })
    }
    for (const px of [36.7, 40.55]) wall(px, 0, 2.93, 1.29, 0.064, 0.39, white)
  } else {
    m.footprint((42 + back) / 2, z, 42 - back, 42, 8.6)
    if (!m.soft) {
      wall((42 + back) / 2, 0, 4.3, 42, 8.6, 42 - back, red)
      wall(back - 0.086, 0, 2.3, half * 2, 4.48, 0.16, '#d3cabe')
    }
  }
  // Share the surveyed footprint, including the gap under the portico.
  const piers = [3.67, 5.27, 6.87]
  for (const s of [-1, 1]) {
    m.footprint((back + face) / 2, z + (s * (21 + half)) / 2, back - face, 21 - half, 8.6)
    for (const u of piers) m.obstacles.push({ x: face + 0.57, z: z + s * u, w: 0.74, d: 0.74, h: 4.58 })
  }
  if (m.soft) return tennisGallery(m, face, back, z, half, piers)
  wall((back + face) / 2, 0, 6.59, half * 2, 4.11, back - face, red)
  wall(36.74, 0, 8.73, 42.14, 0.18, 10.65, edge)
  wall(36.78, 0, 8.84, 41.5, 0.11, 10.01, '#645759')
  for (const s of [-1, 1]) {
    const center = (s * (21 + half)) / 2
    const w = 21 - half
    wall((back + face) / 2, center, 4.3, w, 8.6, back - face, red)
    wall(face - 0.18, s * 17.06, 4.67, 7.88, 9.34, 0.51, red)
    wall(36.8, s * 17.06, 9.32, 7.9, 0.22, 10.97, edge)
    wall(36.85, s * 17.06, 9.43, 7.42, 0.065, 10.36, '#795b57')
    for (const u of [13.28, 20.74]) wall(face - 0.51, s * u, 4.62, 0.44, 9.24, 0.47, red)
    // Long, narrow transom windows above the entrance, with a central gap.
    for (let i = 0; i < 8; i++) glazing(face - 0.04, s * (1.47 + i * 1.14), 7.28, 0.43, 0.98, 1)
    glazing(back - 0.2, s * 5.28, 2.24, 2.15, 2.64, 3)
    glazing(back - 0.2, s * 7.83, 2.24, 1.5, 2.64, 2)
    glazing(face - 0.03, s * 11.18, 2.45, 1.55, 2.22, 2)
    for (const u of [15.18, 18.84]) glazing(face - 0.48, s * u, 2.52, 1.93, 2.45, 3)
    const drain = z + s * 12.64
    m.pole(face - 0.27, 4.3, drain, 0.079, 8.52, white)
    for (const y of [1, 4.12, 7.58]) m.box(face - 0.27, y, drain, 0.22, 0.069, 0.24, '#796762')
    for (const u of piers) {
      const x = face + 0.57
      m.pole(x, 2.34, z + s * u, 0.337, 4.51, white)
      m.pole(x, 0.17, z + s * u, 0.39, 0.32, edge)
      m.pole(x, 4.48, z + s * u, 0.376, 0.16, '#e5d4bf')
    }
  }
  // Shallow sweep across the soffit. The strip shadow follows the same curve.
  for (let i = -12; i < 12; i++) {
    const u = (i + 0.5) * 0.74
    const drop = 0.33 * (u / half) ** 2
    wall(face + 0.42, u, 4.54 - drop, 0.754, 0.14 + 2 * drop, 1.25, red)
    wall(face - 0.23, u, 4.57 - 2 * drop, 0.764, 0.08, 0.08, edge)
    wall(face - 0.22, u, 5.02 - drop, 0.765, 0.057, 0.059, '#9f433b')
  }
  wall(33, 0, 0.055, half * 2, 0.11, 4.5, '#b9a89b')
  wall(30.69, 0, 0.033, half * 2 + 0.3, 0.068, 0.42, '#d2c4ac')
  if (!open) doors(m, back - 0.24, z, yaw, 4.55, 0.11, 2.63, 0.23)
  glazing(back - 0.27, 0, 3.34, 4.39, 1.04, 6)
  wall(back - 0.3, 3.03, 2.26, 0.7, 0.59, 0.06, '#6c5847')
  // Freestanding gilt characters supported by light steel trestles.
  for (const [i, text] of [...'网球馆'].entries()) {
    const u = (i - 1) * 4.35
    for (const side of [-1, 1]) {
      wall(32.16, u + side * 0.71, 10, 0.044, 2.6, 0.056, metal)
      m.box(33, 9.87, z + u + side * 0.71, 0.044, 2.52, 0.044, metal, 0, 0.67)
    }
    for (const y of [9.57, 11.22]) wall(32.15, u, y, 1.46, 0.05, 0.07, metal)
    m.sign(32.06, 10.42, z + u, text, 2.24, 2.64, yaw, '', '#f6c465')
  }
}
