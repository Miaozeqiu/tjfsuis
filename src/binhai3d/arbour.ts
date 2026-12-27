import type { Model } from './model'
import type { Planting } from './scenery'
import { amber, biscuit, enamel, ivory } from './enamel'

// W01. Both margins of the patterned stone square have pale trellises.
// Keep the short seats in the shade and the side facing the fountain open.
export function arbour(m: Model, planting: Planting, side: number) {
  const lime = '#eddfc3',
    shade = '#cabda8',
    x = 31.25 * side
  const green = m.daylight
    ? ['#32491d', '#577631', '#699037', '#84a538']
    : ['#6d4521', '#aa682d', '#cb8f37', '#ecc044']
  const vines = m.finishMaps?.vines
  const clusters: Array<[number, number, number, number, number, number]> = []
  function leaf(u: number, y: number, v: number, r: number, n: number) {
    if (vines) clusters.push([u, y, v, r, n, m.rand() * Math.PI])
    else if (m.grove) {
      const yaw = m.rand() * Math.PI
      const mass = Math.sin(v * 0.92 + u * 0.46) + 0.55 * Math.cos(2.1 * u - 1.21 * v)
      // Let the trellis and sky show through between the heavier boughs.
      if (y > 3.2 && mass < -0.53) return
      if (y > 3.84 && mass < 0.6) return
      m.grove.bush(u, y + 0.12 * mass, v, r * 1.06, 0.75 * r, 1.12 * r, yaw)
    } else m.oval(u, y, v, r, r * 0.64, r * 0.87, green[n], true)
  }
  for (const s of [-1, 1]) {
    const u = x + s * 1.41
    if (m.soft) {
      m.round(u, 3.16, 61, 0.51, 0.57, 39.43, enamel)
      m.round(u, 3.43, 61, 0.56, 0.22, 39.59, biscuit)
    } else {
      m.box(u, 3.19, 61, 0.19, 0.26, 38.9, shade)
      m.box(u, 3.35, 61, 0.26, 0.1, 39, lime)
    }
    for (let j = 0; j <= 9; j++) {
      const z = 42 + j * 4.22
      if (m.soft) {
        m.round(u, 1.64, z, 0.38, 3.19, 0.41, ivory)
        m.round(u, 0.43, z, 0.574, 0.73, 0.58, enamel)
        m.round(u, 0.77, z, 0.58, 0.16, 0.59, amber)
        m.round(u, 2.89, z, 0.635, 0.43, 0.72, biscuit)
        for (const d of [-1, 1]) m.round(u, 2.72, z + d * 0.41, 0.28, 0.29, 1.17, ivory, 0, 0, -d * 0.68)
      } else {
        m.box(u, 1.63, z, 0.17, 3.16, 0.17, lime)
        m.box(u, 0.34, z, 0.32, 0.49, 0.32, shade)
        m.box(u, 0.61, z, 0.37, 0.11, 0.37, lime)
        m.box(u, 3.04, z, 0.35, 0.21, 0.35, shade)
      }
      m.obstacles.push({ x: u, z, w: 0.36, d: 0.36, h: 3.35 })
      if (!vines) planting.contact(u, z, 0.95, 0.95)
      if (s === side) {
        m.box(u - side * 0.12, 1.62, z, 0.089, 3.21, 0.097, '#6c4933', 0, 0, Math.sin(j) * 0.18)
        for (let k = 0; k < 8; k++)
          leaf(u, 2.1 + k * 0.21, z + Math.cos(k + j) * 0.21, 0.26 + m.rand() * 0.15, k % 3)
      }
    }
  }
  for (let j = 0; j < 76; j++) {
    const z = 41.72 + j * 0.514
    if (!m.soft) m.box(x, 3.46, z, 3.71, 0.16, 0.13, lime)
    else if (j % 2 === 0) m.round(x, 3.49, z, 3.83, 0.27, 0.34, ivory)
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 0.73 + Math.sin(j) * 0.09
      const y = 3.67 + 0.135 * Math.sin(i + j * 0.61)
      const r = 0.39 + m.rand() * 0.34
      leaf(u, y, z, r, Math.floor(m.rand() * 2))
      if (Math.abs(i) === 2 && j % 11 >= 3) {
        const span = 1 + Math.floor(m.rand() * 5)
        for (let k = 0; k < span; k++)
          leaf(u + 0.21 * Math.sign(i), y - k * 0.17, z - 0.06 * k, 0.37 - 0.037 * k, 1 + ((k + j) % 2))
      }
      leaf(u + 0.12, y + 0.28, z + 0.1, 0.29 + m.rand() * 0.34, 2 + ((j + i) & 1))
    }
    if (!vines && j % 4 === 0) planting.contact(x, z, 5.5, 5.89)
  }
  vines?.(m.scene, clusters)
}
