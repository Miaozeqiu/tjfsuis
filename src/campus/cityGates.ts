import { boundary, cityGates, outerStreets } from './cityBoundary'
import { paint, type Pen } from './paint'
const dark = '#402c39',
  iron = '#4a4854',
  stone = '#c8906b',
  gold = '#f9cc81',
  light = '#fff0c7'
export function edgeOfTown(p: Pen, spring: boolean) {
  const { ctx, box, line } = p
  ctx.save()
  const street = new Path2D()
  for (const [k, [a, b]] of outerStreets.entries()) {
    if (!k) street.moveTo(a * 16 + 8, b * 16 + 8)
    else street.lineTo(a * 16 + 8, b * 16 + 8)
  }
  ctx.lineJoin = 'round'
  for (const [width, color] of [
    [104, '#896750'],
    [100, '#e1b488'],
    [72, '#fff0c2'],
    [67, '#55454d'],
    [62, '#80747a'],
    [2, '#f0c582'],
  ] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(street)
  }
  ctx.setLineDash([14, 16])
  ctx.strokeStyle = '#ffecb5'
  ctx.translate(0, -16)
  ctx.stroke(street)
  ctx.translate(0, 32)
  ctx.stroke(street)
  ctx.restore()
  function pier(x: number, y: number) {
    box(x - 4, y - 18, 9, 18, dark)
    box(x - 3, y - 17, 7, 16, stone)
    box(x - 3, y - 17, 2, 16, '#f7ce99')
    box(x - 5, y - 20, 11, 5, dark)
    box(x - 4, y - 19, 9, 3, stone)
    box(x - 4, y - 19, 9, 1, light)
    box(x - 4, y - 4, 9, 1, '#835744')
  }
  for (let k = 1; k < boundary.length; k++) {
    const [a, b] = boundary[k - 1],
      [u, v] = boundary[k]
    const n = Math.ceil(Math.hypot(a - u, b - v) * 16)
    for (let i = 0; i < n; i++) {
      const x = Math.round((a + ((u - a) * i) / n) * 16 + 8),
        y = Math.round((b + ((v - b) * i) / n) * 16 + 16)
      if (cityGates.some((g) => Math.abs(g.x * 16 + 8 - x) < 48 && Math.abs(g.y * 16 + 16 - y) < 9)) continue
      box(x, y - 6, 2, 6, dark)
      box(x, y - 5, 2, 3, stone)
      box(x, y - 6, 2, 1, light)
      if (i % 4 === 0) box(x, y - 16, 1, 10, iron)
      box(x, y - 14, 2, 2, dark)
      if (i % 32 === 0) pier(x, y)
    }
  }
  for (const { x, y } of cityGates) {
    const north = y < 20,
      u = x * 16 + 8,
      v = north ? 0 : 99 * 16
    box(u - 32, v, 64, 82, '#d7b891')
    for (let j = 0; j < 9; j++) {
      const a = v + j * 9
      line(u - 32, a, u + 31, a, '#b78966')
      for (let i = 0; i < 4; i++) box(u - 32 + i * 16 + (j % 2) * 8, a, 1, 9, '#b78966')
    }
    for (let i = -4; i <= 4; i++) box(u + i * 7 - 2, north ? 1 : 102 * 16, 4, 22, light)
  }
  // Street-side stop, distinct from the ride to Binhai at the other gate.
  const x = 54 * 16 + 8
  const rim = spring ? '#ef7796' : '#418176'
  box(x - 38, 16, 76, 23, dark)
  box(x - 36, 18, 72, 19, '#5e7274')
  for (let i = -2; i <= 2; i++) {
    box(x + i * 16 - 1, 22, 3, 25, dark)
    if (i === 2) continue
    box(x + i * 16 + 2, 25, 12, 12, rim)
    for (let l = 0; l < 3; l++) box(x + i * 16 + 4, 29 + l * 2, 8, 1, light)
  }
  box(x - 39, 10, 78, 12, dark)
  box(x - 38, 11, 76, 10, rim)
  box(x - 26, 11, 52, 10, '#344959')
  p.title(x, 16, '外国语大学站', light, 8)
  if (spring)
    for (const s of [-1, 1])
      for (let k = 0; k < 2; k++) {
        const u = x + 34 * s,
          v = 18 + k * 11
        for (let a = 0; a < 5; a++)
          p.oval(
            u + 4 * Math.cos(a * 1.257),
            v + 4 * Math.sin(a * 1.257),
            3,
            3,
            a % 2 ? '#ff9bba' : '#e8628e',
          )
        p.oval(u, v, 2, 2, gold)
      }
}

export function cityGate(name: string, night: boolean) {
  const p = paint(208, 80)
  const { box, oval, line } = p
  const north = name !== '绍兴道门'
  const centre = 104,
    gap = north ? 34 : 44,
    base = north ? 78 : 71
  for (const s of [-1, 1]) {
    const x = centre + s * gap
    for (let k = 0; k <= 15; k++) {
      const rise = Math.floor(Math.sin((Math.PI * k) / 15) * (name === '钟楼前喷泉门' ? 9 : 4))
      const a = x + s * (10 + k * 3),
        b = base - 27 - rise
      box(a, b, 2, base - b, dark)
      box(a, b, 1, base - b, iron)
      box(a - 1, b - 2, 3, 3, dark)
      if (k % 3 === 0) box(a, b - 3, 1, 2, gold)
      box(a, b + 3, 3 * s, 2, dark)
    }
    for (const d of [5, 10, 19]) line(x, base - d, x + 54 * s, base - d, iron)
    box(x - 9, base - 40, 19, 41, dark)
    for (let j = 0; j < 8; j++) {
      const t = base - 39 + j * 5
      box(x - 8, t, 17, 4, north ? '#dbbd97' : '#bf9c80')
      box(x - 8, t, 2, 4, light)
      box(x + 5, t, 4, 4, '#936854')
    }
    for (const t of [base - 42, base - 36, base - 6]) {
      box(x - 11, t, 23, 6, dark)
      box(x - 10, t + 1, 21, 4, stone)
      box(x - 10, t + 1, 21, 2, light)
    }
    box(x - 2, base - 47, 5, 6, iron)
    box(x - 5, base - 55, 11, 10, dark)
    box(x - 4, base - 54, 9, 8, night ? gold : '#ded2ad')
    box(x - 3, base - 54, 3, 7, light)
    for (let j = 0; j < 5; j++) box(x - j - 1, base - 59 + j, 3 + 2 * j, 1, dark)
    oval(x, base - 60, 1, 2, iron)
    box(x - 6, base - 28, 13, 14, dark)
    box(x - 5, base - 27, 11, 12, '#8c5b3f')
    p.title(x, base - 21, north ? '北' : '南', light, 9)
  }
  if (name === '马场道门') {
    const x = 2,
      y = base - 24
    box(x, y, 57, 25, dark)
    box(x + 1, y + 1, 55, 19, '#273043')
    box(x + 2, y + 2, 53, 2, '#5f6a84')
    for (let i = 0; i < 7; i++) box(x + 1 + i * 8, y + 20, 7, 4, i % 2 ? stone : '#e3b686')
    p.ctx.save()
    p.ctx.textAlign = 'center'
    p.ctx.textBaseline = 'middle'
    p.ctx.fillStyle = '#ffe683'
    p.ctx.font = 'bold 8px "Kaiti SC", serif'
    p.ctx.fillText('天津外国语大学', x + 28, y + 12, 53)
    p.ctx.restore()
  }
  return p.canvas
}
