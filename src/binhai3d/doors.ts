import type { Model } from './model'
import { facade } from './facade'
const cream = '#fff4dc',
  shadow = '#c6b69f'
export function doors(
  m: Model,
  x: number,
  z: number,
  yaw: number,
  width: number,
  base = 0,
  h = 3.3,
  skyExposure = 0.75,
) {
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const n = Math.max(2, 2 * Math.round(width / 3))
  m.wall(x + sin * 0.19, z + cos * 0.19, base, width, h, yaw, 'entrance', '#253848', n, 1, skyExposure)
  if (m.soft) return entranceFrame(m, x, z, yaw, width, base, h, n)
  const trim = (u: number, v: number, d: number, w: number, height: number, depth: number, color: string) =>
    m.box(x + cos * u + sin * d, base + v, z - sin * u + cos * d, w, height, depth, color, yaw)
  for (let j = 0; j <= n; j++) {
    const t = (j / n - 0.5) * width
    trim(t, h / 2, 0.248, 0.109, h, 0.142, cream)
    trim(t - 0.043, h / 2, 0.32, 0.023, h, 0.017, '#887e75')
    if (j === n) continue
    const mid = t + width / n / 2
    trim(mid, 0.129, 0.257, width / n - 0.095, 0.246, 0.074, '#9c988c')
    trim(mid, 1.153, 0.236, width / n - 0.099, 0.078, 0.03, '#e5dfc3')
    trim(mid, 1.224, 0.237, width / n - 0.099, 0.023, 0.031, '#fffcdf')
    const u = t + (j % 2 ? 0.166 : width / n - 0.166)
    for (const a of [-1, 1]) trim(u, 1.27 + a * 0.329, 0.306, 0.066, 0.073, 0.17, '#565353')
    trim(u, 1.27, 0.382, 0.054, 0.776, 0.052, '#ffdca3')
  }
  trim(0, h * 0.77, 0.3, width, 0.12, 0.19, cream)
  trim(0, 0.033, 0.376, width + 0.2, 0.066, 0.55, '#d4bd9c')
  m.box(x + sin * 0.34, base + h, z + cos * 0.34, width + 0.45, 0.18, 0.68, shadow, yaw)
}

// Keep the surveyed threshold and opening. The enamel stiles, kick plates
// and grips sit in front of the existing view through the transom.
function entranceFrame(
  m: Model,
  x: number,
  z: number,
  yaw: number,
  width: number,
  base: number,
  h: number,
  count: number,
) {
  const { trim, round } = facade(m, x, z, yaw)
  const ink = '#285666',
    brass = '#f2bc62',
    ivory = '#ffe4ba'
  const step = width / count,
    transom = base + h * 0.77
  const mid = base + h / 2
  trim(0, base + 0.055, 0.31, width + 0.31, 0.11, 0.62, '#deb088')
  trim(0, transom, 0.29, width, 0.19, 0.22, ink)
  trim(0, base + h, 0.27, width + 0.21, 0.2, 0.22, ink)
  round(0, base + h + 0.14, 0.23, width + 0.67, 0.31, 0.74, ivory)
  for (const sign of [-1, 1]) {
    const u = sign * (width / 2 + 0.073)
    round(u, mid, 0.22, 0.32, h, 0.45, ivory)
    round(u, base + 0.29, 0.26, 0.38, 0.56, 0.5, ink)
  }
  for (let j = 0; j < count; j++) {
    const u = (j + 0.5 - count / 2) * step
    if (j) trim(u - step / 2, mid, 0.29, j % 2 ? 0.12 : 0.18, h, 0.22, ink)
    trim(u, base + 0.27, 0.265, step, 0.39, 0.15, ink)
    trim(u, base + 0.47, 0.33, step - 0.12, 0.059, 0.07, brass)
    trim(u, transom + 0.105, 0.32, step - 0.12, 0.052, 0.059, brass)
    const grip = u + (j % 2 ? -1 : 1) * (step / 2 - Math.min(0.23, 0.22 * step))
    for (const end of [-1, 1]) trim(grip, base + 1.28 + end * 0.28, 0.361, 0.14, 0.13, 0.29, ink)
    round(grip, base + 1.28, 0.51, 0.103, 0.78, 0.109, brass)
  }
}
