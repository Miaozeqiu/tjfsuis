import { cityOval } from '../campus/cityTrack'
import * as T from 'three'
import { type Model, pattern, pi } from '../binhai3d/model'
import { goalFrame } from '../binhai3d/field'
import { town, unit, X, Z } from './layout'

const x = X(cityOval.x),
  z = Z(cityOval.y),
  w = town.track.w * unit,
  d = town.track.h * unit
const pitchX = (cityOval.pitchX * unit) / 16,
  pitchZ = (cityOval.pitchY * unit) / 16,
  level = 0.155
const chalk = '#fff1df',
  orange = '#d56735'
export const oval = {
  rx: (cityOval.rx * unit) / 16,
  rz: (cityOval.rz * unit) / 16,
  straight: (cityOval.straight * unit) / 16,
  lane: (cityOval.lane * unit) / 16,
  count: cityOval.count,
}
type Ctx = CanvasRenderingContext2D
function paint(c: Ctx) {
  c.save()
  c.translate(x, z)
  const { rx, rz, straight, lane, count } = oval
  c.fillStyle = '#698f50'
  c.fillRect(-w / 2, -d / 2, w, d)
  const ring = (k: number) => {
    const a = rx - k,
      b = rz - k,
      p = new Path2D()
    p.ellipse(0, -straight, a, b, 0, pi, 2 * pi)
    p.lineTo(a, straight)
    p.ellipse(0, straight, a, b, 0, 0, pi)
    p.closePath()
    return p
  }
  c.fillStyle = '#af544b'
  c.fill(ring(-0.62))
  c.fillStyle = '#bc655b'
  c.fill(ring(0))
  c.lineWidth = 0.12
  c.strokeStyle = chalk
  for (let i = 0; i <= count; i++) c.stroke(ring(i * lane))
  c.fillStyle = '#59844d'
  c.fill(ring(count * lane + 0.28))
  c.fillStyle = chalk
  c.textAlign = 'center'
  c.font = 'bold .72px sans-serif'
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const u = side * (rx - i * lane - lane / 2),
        v = side * (15 - i)
      c.fillRect(u - lane / 2, v, lane, 0.14)
      c.fillText(String(count - i), u, v + 1)
      c.fillRect(u - lane / 2, side * straight, lane, 0.12)
    }
  }
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? '#58984a' : '#467f40'
    c.fillRect(-pitchX, -pitchZ + (i * pitchZ) / 8, pitchX * 2, pitchZ / 8 + 0.035)
  }
  c.lineWidth = 0.142
  c.strokeRect(-pitchX, -pitchZ, 2 * pitchX, 2 * pitchZ)
  c.fillStyle = chalk
  c.fillRect(-pitchX, -0.084, pitchX * 2, 0.168)
  c.beginPath()
  c.arc(0, 0, 5.89, 0, pi * 2)
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 0.21, 0, pi * 2)
  c.fill()
  for (const s of [-1, 1]) {
    const gy = pitchZ * s
    for (const [hw, depth] of [
      [11.78, 8.73],
      [5.48, 3.25],
    ])
      c.strokeRect(-hw, gy, hw * 2, -depth * s)
    c.beginPath()
    c.arc(0, gy - s * 6.5, 0.185, 0, pi * 2)
    c.fill()
    c.beginPath()
    c.arc(0, gy - s * 6.5, 4.57, (-s * pi) / 2 - 1.05, (-s * pi) / 2 + 1.05)
    c.stroke()
    for (const k of [-1, 1]) {
      const a = Math.atan2(-s, -k)
      c.beginPath()
      c.arc(k * pitchX, gy, 1.15, a - pi / 4, a + pi / 4)
      c.stroke()
    }
  }
  c.restore()
}

// Thin painted chain link; use a single repeat texture for whole runs
// rather than thousands of crossing bars.
function surround(m: Model) {
  const grid = pattern(256, 256, (c) => {
    c.strokeStyle = '#fff'
    c.lineWidth = 2.8
    for (let j = -256; j < 512; j += 32) {
      c.beginPath()
      c.moveTo(j, 0)
      c.lineTo(j + 256, 256)
      c.stroke()
      c.beginPath()
      c.moveTo(j, 0)
      c.lineTo(j - 256, 256)
      c.stroke()
    }
  })
  const mat = new T.MeshLambertMaterial({
    map: grid,
    side: T.DoubleSide,
    color: '#bc7147',
    alphaTest: 0.12,
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
  })
  return (u: number, v: number, length: number, alongZ: boolean, h = 4.36) => {
    const count = Math.ceil(length / 3.16)
    const g = new T.PlaneGeometry(length, h)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * length) / 2.2, (uv.getY(i) * h) / 2.2)
    const fence = new T.Mesh(g, mat)
    fence.position.set(u, h * 0.5 + level, v)
    if (alongZ) fence.rotation.y = pi / 2
    m.scene.add(fence)
    for (const y of [0.27, h * 0.5, h + 0.15])
      m.box(u, y, v, alongZ ? 0.066 : length, 0.062, alongZ ? length : 0.066, orange)
    for (let i = 0; i <= count; i++) {
      const offset = length * (i / count - 0.5)
      const a = u + (alongZ ? 0 : offset),
        b = v + (alongZ ? offset : 0)
      m.pole(a, h / 2 + 0.14, b, 0.055, h + 0.22, orange)
      m.pole(a, 0.31, b, 0.124, 0.33, '#89705b')
    }
    m.obstacles.push({ x: u, z: v, w: alongZ ? 0.1 : length, d: alongZ ? length : 0.1, h })
  }
}
function podium(m: Model) {
  const a = x - w / 2 + 2.59
  m.footprint(a, z, 4.49, 15.86, 5.46)
  m.box(a, 0.39, z, 4.49, 0.68, 15.87, '#ce5423')
  m.box(a, 0.78, z, 4.56, 0.16, 15.93, '#987d6c')
  for (let i = -2; i <= 2; i++) {
    m.box(a - 0.53, 2.84, z + i * 3.38, 0.46, 4.32, 0.45, '#be4318')
    m.box(a - 0.53, 0.99, z + i * 3.38, 0.61, 0.37, 0.57, '#e15d21')
  }
  const cover = new T.Shape()
  cover.moveTo(-2.7, -8.52)
  cover.lineTo(1.21, -8.52)
  cover.quadraticCurveTo(2.69, -8.52, 2.69, -7.15)
  cover.lineTo(2.69, 7.15)
  cover.quadraticCurveTo(2.69, 8.52, 1.21, 8.52)
  cover.lineTo(-2.7, 8.52)
  cover.closePath()
  const cap = new T.Mesh(
    new T.ExtrudeGeometry(cover, { depth: 0.64, bevelSize: 0.044, bevelThickness: 0.043, bevelSegments: 1 }),
    new T.MeshLambertMaterial({ color: '#e8682e' }),
  )
  cap.rotation.x = -pi / 2
  cap.position.set(a, 4.95, z)
  cap.castShadow = true
  cap.receiveShadow = true
  m.scene.add(cap)
  m.sign(a + 2.76, 5.26, z, '天津外国语大学体育场', 12.4, 0.62, pi / 2, '#562f32', '#ffc571')
}
function courts(m: Model, c: Ctx, fence: ReturnType<typeof surround>) {
  for (const rect of town.courts) {
    const left = X(rect.x - 0.5),
      top = Z(rect.y - 0.5)
    const span = rect.w * unit,
      depth = rect.h * unit,
      mid = top + depth / 2
    const volleyball = rect.y === 58,
      tennis = rect.y === 37
    const count = volleyball ? 3 : 2
    c.fillStyle = volleyball ? '#53857b' : '#487d59'
    c.fillRect(left, top, span, depth)
    c.strokeStyle = '#f3f2e7'
    c.lineWidth = 0.144
    for (let i = 0; i < count; i++) {
      const a = left + (span * i) / count + 1,
        b = top + 1.08,
        l = span / count - 2,
        r = depth - 2.16
      c.fillStyle = volleyball ? '#477b9c' : '#3a698c'
      c.fillRect(a, b, l, r)
      c.strokeRect(a, b, l, r)
      c.fillStyle = '#efe8e1'
      if (tennis) {
        c.strokeRect(a + 1, b, l - 2, r)
        c.strokeRect(a + 1, b + 1.92, l - 2, r - 3.84)
        c.fillRect(a + l / 2, b + 1.92, 0.12, r - 3.84)
      } else for (const s of [-1, 1]) c.fillRect(a, mid + (s * r) / 6, l, 0.144)
      const h = volleyball ? 2.52 : 1.14
      for (const u of [a - 0.14, a + l + 0.14]) m.pole(u, h * 0.5, mid, 0.066, h + 0.49, '#3c5557')
      for (let j = 0; j <= 7; j++) m.box(a + l / 2, h - j * 0.108, mid, l, 0.019, 0.02, '#212f37')
      for (let t = 0; t < l; t += 0.16) m.box(a + t, h - 0.38, mid, 0.014, 0.77, 0.02, '#2f3940')
      m.box(a + l / 2, h + 0.03, mid, l + 0.32, 0.065, 0.071, '#f3f3de')
    }
    for (const s of [-1, 1]) {
      fence(left + span / 2, mid + (s * depth) / 2, span, false, 3.26)
      fence(left + (span * (s + 1)) / 2, mid, depth, true, 3.26)
    }
  }
}
export function athletics(m: Model, c: Ctx) {
  paint(c)
  const key = m.tile('machang-track', () =>
    pattern(1024, 1536, (k) => {
      k.scale(1024 / w, 1536 / d)
      k.translate(w / 2 - x, d / 2 - z)
      paint(k)
      for (let i = 0; i < 87500; i++) {
        k.fillStyle = i % 2 ? '#fff8dc1a' : '#1a261921'
        k.fillRect(
          x + (m.rand() - 0.5) * w,
          z + (m.rand() - 0.5) * d,
          0.03 + m.rand() * 0.16,
          0.04 + m.rand() * 0.146,
        )
      }
    }),
  )
  m.quad(
    key,
    [
      [x - w / 2, level, z + d / 2],
      [x + w / 2, level, z + d / 2],
      [x + w / 2, level, z - d / 2],
      [x - w / 2, level, z - d / 2],
    ],
    '#ffffff',
  )
  const fence = surround(m)
  for (const s of [-1, 1]) {
    goalFrame(m, x, z + s * pitchZ, 0, s, 6.74, 2.35, 1.68, level)
    fence(x, z + (s * d) / 2, w, false)
    const len = d / 2 - 6.1
    fence(x + w / 2, z + s * (len / 2 + 6.1), len, true)
    m.box(x + w / 2, 1.88, z + s * 6.1, 0.82, 3.78, 0.95, orange)
    m.box(x + w / 2, 3.93, z + s * 6.1, 1.04, 0.28, 1.11, '#f28839')
  }
  fence(x - w / 2, z, d, true)
  podium(m)
  courts(m, c, fence)
}

// The outer bends are narrower than a pixel-map cell. Follow their real
// edge here; the podium, net, fencing and gate use physical obstacles.
export function trackNavigation(nav: HTMLCanvasElement) {
  const c = nav.getContext('2d')!
  const { rx, rz, straight } = oval
  c.fillStyle = '#fff'
  c.beginPath()
  c.ellipse(x, z - straight, rx + 1.22, rz + 1.22, 0, pi, pi * 2)
  c.ellipse(x, z + straight, rx + 1.22, rz + 1.22, 0, 0, pi)
  c.closePath()
  c.fill()
}
