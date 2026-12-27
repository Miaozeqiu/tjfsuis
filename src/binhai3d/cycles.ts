import { type Model, pi } from './model'

// P20, P39 show short rows along the walls. Counts and locations are illustrative.
const steel = '#454050'
const finishes = ['#76b6bf', '#be5649', '#476084', '#edce88', '#eee3d7']
export function cycle(m: Model, x: number, z: number, dir: number, index: number) {
  const color = finishes[index % finishes.length],
    scooter = index % 3 === 1
  const r = scooter ? 0.203 : 0.29
  const depth = (v: number) => z + dir * v
  function bar(y: number, u: number, h: number, v: number, size: number, c = steel) {
    m.box(
      x,
      (y + h) / 2,
      depth((u + v) / 2),
      size,
      Math.hypot(v - u, h - y),
      size,
      c,
      0,
      0,
      Math.atan2(dir * (v - u), h - y),
    )
  }
  for (const k of [-1, 1]) {
    const j = depth(k * 0.55)
    m.arch(x, r + 0.04, j, r, 0.036, '#372f34', true, pi / 2)
    m.arch(x, r + 0.04, j, r - 0.037, 0.013, '#b2afb0', true, pi / 2)
    if (scooter) m.disk(x, r + 0.04, j, 0.123, '#908985', pi / 2)
    else
      for (const angle of [0, pi / 3, -pi / 3])
        m.box(x, r + 0.04, j, 0.013, r * 1.78, 0.013, '#b2b6b8', 0, 0, angle)
    m.box(x, r + 0.04, j, 0.134, 0.066, 0.063, steel)
    m.arch(x, r + 0.04, j, r + 0.062, 0.023, color, false, pi / 2)
  }
  bar(r + 0.04, 0.55, 1.09, 0.34, 0.055)
  if (scooter) {
    m.box(x, 0.46, depth(-0.35), 0.39, 0.42, 0.58, color)
    m.box(x, 0.267, depth(0.026), 0.4, 0.076, 0.75, steel)
    bar(0.27, 0.37, 0.86, 0.414, 0.127, color)
    m.box(x, 0.71, depth(-0.34), 0.39, 0.105, 0.67, steel)
    m.box(x, 0.94, depth(0.413), 0.17, 0.09, 0.131, '#fff0c8')
  } else {
    bar(0.3, -0.55, 0.265, -0.04, 0.042)
    bar(0.33, -0.55, 0.7, -0.196, 0.04, color)
    bar(0.26, -0.04, 0.86, -0.25, 0.055)
    bar(0.27, -0.04, 0.64, 0.45, 0.07, color)
    bar(0.54, -0.145, 0.74, 0.42, 0.05, color)
    m.box(x, 0.904, depth(-0.25), 0.22, 0.089, 0.285, steel)
    m.box(x, 0.26, depth(-0.04), 0.4, 0.048, 0.102, steel)
  }
  m.box(x, 1.09, depth(0.339), 0.59, 0.044, 0.053, steel)
  if (index % 4 !== 2) {
    // Leave clearance above the taller bicycle mudguard. On the scooter
    // brace the underside of the tray back to the steering tube.
    const tray = scooter ? 0.72 : 0.765
    if (scooter) bar(0.543, 0.394, tray - 0.028, 0.688, 0.04)
    bar(tray - 0.026, 0.416, tray - 0.026, 0.73, 0.038)
    bar(tray + 0.12, 0.395, tray + 0.12, 0.531, 0.031)
    m.box(x, tray, depth(0.645), 0.36, 0.04, 0.28, steel)
    for (const k of [-1, 1]) {
      for (const end of [-1, 1])
        m.box(x + k * 0.168, tray + 0.1, depth(0.645 + end * 0.13), 0.022, 0.198, 0.022, steel)
      for (const dy of [0.042, 0.12, 0.193]) {
        const colour = dy > 0.15 ? '#625a60' : steel
        m.box(x, tray + dy, depth(0.645 + k * 0.141), 0.36, 0.024, 0.021, colour)
        m.box(x + k * 0.17, tray + dy, depth(0.645), 0.022, 0.024, 0.28, colour)
      }
    }
  }
}
export function parkCycles(m: Model) {
  for (const [a, z, dir, count] of [
    [-70, -565, 1, 9],
    [-48, -535, -1, 6],
    [-172, -200.47, 1, 5],
    [-138, -200.44, 1, 4],
  ]) {
    const span = (count - 1) * 1.09
    for (let i = 0; i < count; i++) cycle(m, a + i * 1.09, z + 0.12 * Math.sin(i * 4 + a), dir, i + count)
    m.obstacles.push({ x: a + span / 2, z, w: span + 0.7, d: 1.92, h: 1.14 })
  }
}
