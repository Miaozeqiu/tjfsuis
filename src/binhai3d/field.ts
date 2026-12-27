import { Model, pattern, pi } from './model'
import { track } from '../campus/binhaiPlan'
import { ivory } from './enamel'

// B08, A20. Keep the rectangular playing surface inside the inner kerb.
// Same geometry for aerial navigation, full-size markings and the goal frames.
const { x, z, r, straight, lanes, laneWidth } = track
const inner = r - lanes * laneWidth
const halfWidth = 30.5,
  halfLength = 46.5
function paintTrack(c: CanvasRenderingContext2D, soft = false) {
  c.save()
  c.translate(x, z)
  const loop = (radius: number) => {
    const path = new Path2D()
    path.moveTo(-radius, -straight)
    path.arc(0, -straight, radius, pi, 2 * pi)
    path.lineTo(radius, straight)
    path.arc(0, straight, radius, 0, pi)
    path.closePath()
    return path
  }
  function ring(radius: number, w: number, col: string) {
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke(loop(radius))
  }
  c.fillStyle = soft ? '#cb6750' : '#b95949'
  c.fill(loop(r))
  ring(r + 0.31, 0.56, '#dbb6a0')
  for (let i = 0; i <= lanes; i++) ring(r - laneWidth * i, soft ? 0.143 : 0.105, '#ffe8d6')
  // Start and finish marks on the long straight opposite the stands.
  c.fillStyle = '#ffeadc'
  for (const t of [-straight, straight]) c.fillRect(inner, t, r - inner, 0.19)
  c.font = 'bold .78px sans-serif'
  c.textAlign = 'center'
  for (let i = 0; i < lanes; i++) {
    c.fillText(String(i + 1), inner + (i + 0.5) * laneWidth, straight + 1.15)
  }
  c.fillStyle = soft ? '#c96550' : '#b55344'
  c.fill(loop(inner - 0.15))
  ring(inner - 0.22, 0.39, '#64b6a5')
  c.save()
  c.clip(loop(inner - 0.41))
  c.fillStyle = '#50955a'
  c.fillRect(-33, -48.5, 66, 97)
  for (let i = 0; i < 12; i++) {
    c.fillStyle = soft ? (i % 2 ? '#659c55' : '#70a454') : i % 2 ? '#437e4a' : '#518b4d'
    c.fillRect(-33, -48.5 + (97 * i) / 12, 66, 97 / 12 + 0.01)
  }
  if (!soft) {
    for (let i = 0; i < 24; i++) {
      c.fillStyle = ['#18523428', '#b1ac4c1f', '#0c501617'][i % 3]
      c.fillRect(-33 + i * 2.75, -48.5, 2.75, 97)
    }
  }
  c.lineWidth = 0.44
  c.strokeStyle = '#61baae'
  c.strokeRect(-32.8, -48.35, 65.6, 96.7)
  c.restore()
  c.strokeStyle = '#f2efd6'
  c.fillStyle = '#f2efd6'
  c.lineWidth = soft ? 0.238 : 0.17
  c.strokeRect(-halfWidth, -halfLength, 2 * halfWidth, 2 * halfLength)
  const line = soft ? 0.24 : 0.18
  c.fillRect(-halfWidth, -line / 2, 2 * halfWidth, line)
  function arc(a: number, b: number, r: number, start = 0, end = 2 * pi) {
    c.beginPath()
    c.arc(a, b, r, start, end)
    c.stroke()
  }
  arc(0, 0, 8.15)
  for (const s of [-1, 1]) {
    const end = halfLength * s
    c.strokeRect(-18, end, 36, -14.8 * s)
    c.strokeRect(-8.24, end, 16.48, -5 * s)
    arc(0, end - 9.9 * s, 8.15, (-s * pi) / 2 - 0.92, (-s * pi) / 2 + 0.92)
    arc(0, end - 9.9 * s, 0.13)
    for (const t of [-1, 1]) {
      const a = Math.atan2(-s, -t)
      arc(t * halfWidth, end, 1, a - pi / 4, a + pi / 4)
    }
  }
  arc(0, 0, 0.14)
  c.restore()
}
export function field(m: Model, c: CanvasRenderingContext2D) {
  const w = 88,
    d = 164
  c.fillStyle = '#d4b69e'
  c.fillRect(x - w / 2, z - d / 2, w, d)
  paintTrack(c, m.soft)
  if (m.finishMaps?.stadium) return m.finishMaps.stadium.ground(m, halfWidth, halfLength)
  // Fine lines stay readable at eye level. Only this patch uses the higher texel density.
  const key = m.tile('runningTrack', () =>
    pattern(1024, 2048, (ctx) => {
      ctx.scale(1024 / w, 2048 / d)
      ctx.translate(w / 2 - x, d / 2 - z)
      ctx.fillStyle = '#d4b69e'
      ctx.fillRect(x - w / 2, z - d / 2, w, d)
      paintTrack(ctx, m.soft)
    }),
  )
  m.quad(
    key,
    [
      [x - w / 2, 0.026, z + d / 2],
      [x + w / 2, 0.026, z + d / 2],
      [x + w / 2, 0.026, z - d / 2],
      [x - w / 2, 0.026, z - d / 2],
    ],
    '#ffffff',
  )
}
export function goalFrame(
  m: Model,
  a: number,
  b: number,
  dx: number,
  dz: number,
  w: number,
  h: number,
  depth: number,
  base = 0,
) {
  if (m.finishMaps?.stadium) return m.finishMaps.stadium.goal(m, a, b, dx, dz, w, h, depth)
  const yaw = Math.atan2(dx, dz)
  function bar(u: number, y: number, v: number, l: number, height: number, d: number) {
    m.box(a + u * dz + v * dx, base + y, b - u * dx + v * dz, l, height, d, '#fff9e7', yaw)
  }
  if (m.soft) {
    // Keep the mouth of each goal clear and put the colour on the outside.
    const team = dx + dz > 0 ? '#eb6947' : '#238e97'
    const post = (u: number, y: number, w: number, height: number, d: number, color: string) =>
      m.round(a + u * dz, base + y, b - u * dx, w, height, d, color, yaw)
    post(0, h + 0.076, w + 0.44, 0.224, 0.224, ivory)
    for (const sign of [-1, 1]) {
      const u = sign * (w / 2 + 0.051)
      post(u, h / 2, 0.218, h, 0.218, ivory)
      post(u, 0.202, 0.283, 0.404, 0.293, team)
      post(u, h + 0.026, 0.343, 0.34, 0.283, team)
    }
  } else bar(0, h, 0, w + 0.12, 0.12, 0.12)
  bar(0, 0.09, depth, w, 0.09, 0.09)
  bar(0, h, depth, w, 0.06, 0.06)
  for (const sign of [-1, 1]) {
    if (!m.soft) bar((sign * w) / 2, h / 2, 0, 0.12, h, 0.12)
    bar((sign * w) / 2, h / 2, depth, 0.07, h, 0.07)
    for (const y of [0.08, h]) bar((sign * w) / 2, y, depth / 2, 0.08, 0.08, depth)
  }
  const columns = m.soft ? Math.round(w / 0.48) : 20
  const rows = m.soft ? 6 : 8
  const thread = m.soft ? 0.031 : 0.018
  for (let i = 1; i < columns; i++) bar((i / columns - 0.5) * w, h / 2, depth, thread, h, thread)
  for (let i = 1; i < rows; i++) bar(0, (h * i) / rows, depth, w, thread, thread)
  m.obstacles.push({ x: a + depth * dx, z: b + depth * dz, w: dx ? 0.12 : w, d: dx ? w : 0.12, h })
}
export function goals(m: Model) {
  // Two full-size goals and two pairs of transverse practice goals (B08).

  for (const s of [-1, 1]) {
    goalFrame(m, x, z + s * halfLength, 0, s, 7.32, 2.44, 1.94)
    for (const t of [-1, 1]) goalFrame(m, x + halfWidth * s, z + t * 23.25, s, 0, 4.78, 2.04, 1.46)
  }
}
