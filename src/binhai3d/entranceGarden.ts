import { circles } from '../campus/entranceGarden'
import { type Model, pi } from './model'
import { roadMargin } from './roads'

export function parterre(m: Model, tree: (x: number, z: number, size: number, choice?: number) => void) {
  const hedge = m.grove?.hedge ?? m.finishMaps?.hedge
  for (const { x, z, radius } of circles) {
    const s = Math.sign(x)
    tree(x, z, 0.89, 2)
    if (!m.finishMaps?.forecourt) m.obstacles.push({ x, z, w: 7.42, d: 7.42, h: 1 })
    if (m.grove) {
      // Keep the stones inside the existing central island, well clear
      // of the circular walk. Offset the lower pair towards the avenue.
      m.boulder(x + s * 1.82, z - 0.73, 1.32, 1.72, 1.13, 0.39 * s, '#ce9081')
      m.boulder(x + s * 1.33, z + 0.44, 1.03, 0.96, 0.89, -0.56 * s, '#e1ab8d')
      m.boulder(x + s * 0.47, z + 1.17, 0.66, 0.54, 0.57, 1.73, '#dd9c82')
      m.grove.bush(x + s * 2.39, 0.35, z + 0.78, 1.06, 0.67, 1.01, -0.3)
      m.grove.bush(x - s * 1.26, 0.43, z - 1.18, 1.3, 0.76, 1.06, 0.83)
    }
    // The pale circular walk lies between two separate rows of planting.
    for (let j = 0; j < 25; j++) {
      if (m.finishMaps?.forecourt) {
        m.rand()
        continue
      }
      const a = (j * pi * 2) / 25
      if (m.grove) {
        // Break the inner border into drifts, with a low shoulder at the
        // end of each group. Keep the seeded draws for every former site.
        const yaw = m.rand() * pi
        const k = (j + (s < 0 ? 3 : 0)) % 5
        if (k >= 3) continue
        const r = k === 0 ? 1.16 : k === 1 ? 0.95 : 0.73
        const reach = 4.22 + 0.27 * Math.sin(a * 3)
        m.grove.bush(x + reach * Math.cos(a), 0.37 * r, z + reach * Math.sin(a), r, 0.66 * r, r, yaw)
        continue
      }
      m.oval(
        x + 4.42 * Math.cos(a),
        0.51,
        z + 4.42 * Math.sin(a),
        1.14,
        0.55,
        1.01,
        j % 3 ? '#4c7c35' : '#60813b',
        true,
      )
    }
    for (let j = 0; j < 36; j++) {
      const a = (j * pi) / 18,
        u = Math.cos(a),
        v = Math.sin(a)
      if (Math.min(Math.abs(u), Math.abs(v)) < 0.24) continue
      const ax = x + (radius + 2.14) * u,
        az = z + (radius + 2.14) * v
      if (roadMargin(ax, az) < 2) continue
      if (m.finishMaps?.forecourt) {
        m.rand()
        continue
      }
      if (m.grove) {
        const r = 1.09 + 0.22 * Math.sin(5 * a)
        m.grove.bush(ax, 0.32 * r, az, r, 0.62 * r, 1.04 * r, m.rand() * pi)
      } else m.oval(ax, 0.47, az, 1.34, 0.56, 1.28, '#406c35', true)
      m.obstacles.push({ x: ax, z: az, w: 1.81, d: 1.81, h: 0.82 })
    }
    // Break the border hedge on the cross axis and follow the angled road.
    for (const [from, to] of [
      [101, 122],
      [128, 156],
    ]) {
      const mid = (from + to) / 2
      if (hedge) hedge(s * 9.6, mid, 1.55, 0.875, to - from)
      else m.box(s * 9.6, 0.44, mid, 1.55, 0.87, to - from, '#528136')
      m.obstacles.push({ x: s * 9.6, z: mid, w: 1.58, d: to - from, h: 0.83 })
      for (let j = from; j < to; j += 2.1) {
        if (hedge) m.rand()
        else m.oval(s * 9.6, 0.95, j + 0.98, 0.91, 0.29, 1.32, '#619038', true)
      }
    }
    for (let j = 0; j < 24; j++) {
      const a = 101 + 2.26 * j
      if (Math.abs(a - z) < 3) continue
      const b = Math.min(50, 60 - 0.61818 * (a - 110) - 11.9)
      const r = 1.29
      if (Math.abs(b - 27) < 3.6 || roadMargin(s * b, a) < 2.3) continue
      const angle = a < 108 ? 0 : -s * 0.554
      if (hedge) {
        hedge(s * b, a, 1.67, 0.88, 2.71, angle)
        m.rand() // Preserve the illustrated crown's random yaw in the shared planting sequence.
      } else {
        m.box(s * b, 0.45, a, 1.67, 0.86, 2.71, '#446f32', angle)
        m.oval(s * b, 0.88, a, 1.19, 0.31, 1.47, '#527e34', true)
      }
      m.obstacles.push({ x: s * b, z: a, w: r, d: 2.44, h: 0.85 })
    }
    // Framing trees stay behind the raised curb on both ends of the diagonal.
    for (const a of [105, 112, 119, 131, 138, 145, 152]) {
      tree(s * 13.4, a, 0.94)
      const offset = 60 - 0.61818 * (a - 110)
      const b = Math.min(offset - 14.6, 46)
      if (b > 30.7 && Math.hypot(b - 27, a - z) > 11) tree(s * b, a, 0.95)
      if (a > 118) tree(s * (offset + 11), a, 0.95)
    }
    for (const a of [103, 153]) for (const b of [18, 22]) tree(s * b, a, 0.75)
  }
}
