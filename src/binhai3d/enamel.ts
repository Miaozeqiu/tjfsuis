import { pattern, type Model } from './model'
import { lanternHeight } from './streetlights'

// Shared finishes for pedestrian fixtures. Keep high contrast and bright
// yellow for directions, lights and the outer lip of projecting signs.
export const enamel = '#315365'
export const amber = '#d69c4e'
export const ivory = '#efe0c9'
export const biscuit = '#e9b581'

export function fingerpost(m: Model, x: number, z: number, label: string) {
  const left = label.includes('←')
  const ahead = label.includes('↑')
  const text = label.replace(/[←→↑]/, '').trim()
  const y = 2.43
  const width = Math.min(3.15, text.length * 0.66)
  const side = left ? -1 : 1
  const span = width + 1.66
  m.pole(x, 1.33, z, 0.142, 2.66, enamel)
  m.pole(x, 0.46, z, 0.236, 0.86, enamel)
  m.pole(x, 0.88, z, 0.216, 0.14, amber)
  m.round(x, y, z, span, 1.56, 0.55, amber)
  // On the reverse, east and west stay fixed in world space while forward
  // becomes back. Rotate the lettering independently of the raised arrow.
  const a = x + side * (span * 0.5 - 0.81)
  for (const face of [-1, 1]) {
    const front = z + face * 0.464
    m.round(x, y, z + face * 0.2, span - 0.23, 1.34, 0.46, enamel)
    m.sign(x - side * 0.54, y, z + face * 0.452, text, width + 0.14, 0.874, face < 0 ? Math.PI : 0, '', ivory)
    for (const k of [-1, 1]) {
      const u = ahead ? k * 0.151 : side * 0.17
      const v = ahead ? face * 0.17 : k * 0.151
      m.round(a + u, y + v, front, 0.581, 0.188, 0.152, amber, 0, -(ahead ? face : side) * k * 0.789)
    }
    m.round(
      a - (ahead ? 0 : side * 0.06),
      y - (ahead ? face * 0.06 : 0),
      front,
      0.786,
      0.188,
      0.151,
      amber,
      0,
      ahead ? Math.PI / 2 : 0,
    )
  }
}

export function noticeboard(m: Model, x: number, z: number) {
  for (const k of [-1, 1]) {
    const u = x + 2.81 * k
    m.pole(u, 1.31, z, 0.17, 2.64, enamel)
    m.pole(u, 0.23, z, 0.24, 0.46, enamel)
    m.pole(u, 0.54, z, 0.208, 0.148, amber)
  }
  m.round(x, 1.9, z, 6.52, 2.14, 0.48, enamel)
  m.round(x, 1.9, z + 0.225, 6.13, 1.73, 0.149, biscuit)
  m.round(x, 3.035, z, 6.87, 0.267, 0.899, amber)
  m.round(x, 3.19, z, 6.72, 0.131, 0.78, enamel)
  const papers = ['#f9e1ab', '#c4dddd', '#ffeecf', '#f89c70', '#fff2d7']
  papers.forEach((paper, i) => {
    const u = x + 1.12 * (i - 2)
    const y = 1.86 + 0.108 * Math.sin(i * 3.7)
    const a = Math.sin(i * 4.7 + 2) * 0.132
    const h = i % 2 ? 0.934 : 1.201
    m.round(u, y, z + 0.315, 0.983, h, 0.064, paper, 0, a)
    m.disk(u - a * h * 0.37, y + h * 0.37, z + 0.369, 0.076, i % 2 ? enamel : '#bf5137')
  })
}

// A small book motif faces both approaches. Keep the cloth over the
// hedge, clear of the crossing signs and the view towards the clock.
export function bookBanner(m: Model, x: number, z: number, side: number) {
  const ink = '#425265'
  const print = m.tile('book-banner', () =>
    pattern(256, 384, (c) => {
      const shade = c.createLinearGradient(0, 0, 0, 384)
      shade.addColorStop(0, '#883838')
      shade.addColorStop(0.08, '#cf5745')
      shade.addColorStop(0.74, '#b33a32')
      shade.addColorStop(1, '#983633')
      c.fillStyle = shade
      c.fillRect(0, 0, 256, 384)
      c.fillStyle = '#edaf63'
      for (const y of [18, 361]) c.fillRect(0, y, 256, 5)
      c.translate(128, 188)
      for (const half of [-1, 1]) {
        c.save()
        c.scale(half, 1)
        c.fillStyle = '#ffdf9c'
        c.beginPath()
        c.moveTo(5, -38)
        c.quadraticCurveTo(34, -59, 72, -57)
        c.lineTo(72, 30)
        c.quadraticCurveTo(34, 29, 5, 46)
        c.fill()
        c.strokeStyle = '#ffcb75'
        c.lineWidth = 8
        c.beginPath()
        c.moveTo(0, 60)
        c.quadraticCurveTo(39, 40, 87, 45)
        c.lineTo(87, -41)
        c.stroke()
        c.restore()
      }
    }),
  )
  const bottom = 2.72,
    top = lanternHeight + 0.133
  const inner = 0.156,
    outer = inner + (top - bottom) * 0.69
  const arm = outer + 0.08
  for (const y of [bottom, top]) {
    m.pole(x, y, z, y === top ? 0.116 : 0.105, 0.08, ink)
    m.pole(x + (side * arm) / 2, y, z, 0.029, arm, ink, Math.PI / 2)
    m.pole(x + side * arm, y, z, 0.04, 0.049, amber, Math.PI / 2)
  }
  const a = x + side * inner,
    b = x + side * outer
  const point = (u: number, t: number): [number, number, number] => [
    u,
    bottom + t * (top - bottom),
    z + side * 0.044 * Math.sin(t * Math.PI),
  ]
  for (let i = 0; i < 6; i++) {
    const lo = i / 6,
      hi = (i + 1) / 6
    m.quad(print, [point(a, lo), point(b, lo), point(b, hi), point(a, hi)], '#ffffff', 1, hi, 0, lo)
  }
}
