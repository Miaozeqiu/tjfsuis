import { facade } from './facade'
import type { Model } from './model'
import { amber, enamel, ivory } from './enamel'

// Folded sheet roofs on the two small service courts. Use widely spaced
// ribs at the joints, with paired skylights on the larger spans.
export function foldedRoof(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  base: number,
  yaw: number,
  tile: string,
) {
  const long = w >= d
  const { pt, trim, round } = facade(m, x, z, yaw + (long ? 0 : Math.PI / 2))
  const run = Math.max(w, d) + 1.54,
    half = Math.min(w, d) / 2 + 0.72
  const rise = Math.min(2.58, half * 0.229)
  const pitch = Math.atan2(rise, half),
    slope = Math.hypot(rise, half)
  const count = Math.round(run / 5.51),
    step = (run - 0.84) / count
  for (const s of [-1, 1]) {
    const y = base + rise / 2 + 0.26
    const end = s * (run / 2 - 0.59)
    const top = pt(end, base + rise + 0.26, 0)
    m.quad('solid', [pt(end, base - 0.07, -half), pt(end, base - 0.07, half), top, top], ivory)
    trim(0, y, (s * half) / 2, run, 0.23, slope, tile, 0, pitch * s)
    round(0, base + 0.122, s * half, run + 0.22, 0.48, 0.44, ivory)
    for (let j = 0; j <= count; j++) {
      const u = (j - count / 2) * step
      trim(u, y + 0.121, (s * half) / 2, 0.192, 0.18, slope, tile, 0, pitch * s)
      if (j === count || half < 7 || j < 1 || j >= count - 1 || j % 4 >= 2) continue
      trim(u + step / 2, y + 0.165, s * half * 0.49, step * 0.71, 0.184, slope * 0.31, ivory, 0, pitch * s)
      trim(
        u + step / 2,
        y + 0.25,
        s * half * 0.49,
        step * 0.648,
        0.138,
        slope * 0.258,
        '#6d9baa',
        0,
        pitch * s,
      )
    }
    for (const q of [-1, 1])
      trim(q * (run / 2 - 0.105), y, (s * half) / 2, 0.31, 0.51, slope + 0.42, ivory, 0, pitch * s)
  }
  round(0, base + rise + 0.38, 0, run + 0.45, 0.62, 0.786, tile)
}

export function shutter(m: Model, x: number, z: number, yaw: number, h: number) {
  const { trim, round, pt } = facade(m, x, z, yaw)
  trim(0, h / 2, 0.062, 3.44, h, 0.21, enamel)
  for (let i = 0; i < 6; i++) trim(0, (h * (i + 0.52)) / 6, 0.177, 3.22, h / 6 - 0.04, 0.13, '#588694')
  for (const s of [-1, 1]) {
    round(s * 1.77, h / 2, 0.178, 0.344, h, 0.372, ivory)
    trim(s * 1.46, h * 0.51, 0.375, 0.118, 0.54, 0.128, amber)
    trim(s * 1.72, h - 0.22, 0.531, 0.182, 0.162, 1.13, enamel, 0, -0.52)
    round(s * 0.709, h * 0.763, 0.259, 1.28, 0.46, 0.16, ivory)
    round(s * 0.709, h * 0.763, 0.332, 1.141, 0.323, 0.14, enamel)
  }
  round(0, h + 0.16, 0.59, 4.76, 0.38, 1.77, enamel)
  round(0, h + 0.316, 0.59, 4.88, 0.24, 1.92, amber)
  m.oval(...pt(0, h + 0.135, 1.42), 0.253, 0.226, 0.21, ivory, true, yaw)
}
