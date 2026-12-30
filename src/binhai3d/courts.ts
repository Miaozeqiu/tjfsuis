import { saloon } from './saloon'
import { bayX, bayZ, hardcourt, parked, sports } from '../campus/sports'
import { Model, pi } from './model'

function hoop(m: Model, x: number, z: number, dx: number, dz: number) {
  const yaw = Math.atan2(dx, dz)
  function beam(u: number, y: number, v: number, w: number, h: number, d: number, c: string) {
    m.box(x + u * dz + v * dx, y, z - u * dx + v * dz, w, h, d, c, yaw)
  }
  const green = '#207567'
  m.obstacles.push({ x, z, w: dx ? 1.57 : 1, d: dx ? 1 : 1.57, h: 3.4 })
  if (m.finishMaps?.basketball) return m.finishMaps.basketball.hoop(x, z, yaw)
  beam(0, 0.23, -0.14, 1, 0.46, 1.49, green)
  beam(0, 1.73, -0.23, 0.28, 2.99, 0.32, green)
  beam(0, 3.29, 0.65, 0.19, 0.18, 1.96, green)
  beam(0, 3.42, 1.55, 1.86, 1.09, 0.11, '#e6eeeb')
  beam(0, 3.31, 1.613, 0.66, 0.52, 0.04, '#d55732')
  beam(0, 3.31, 1.638, 0.55, 0.43, 0.02, '#f8f6ee')
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6,
      u = 0.235 * Math.cos(a),
      v = 0.235 * Math.sin(a)
    m.box(
      x + u * dz + (0.36 + 1.55 + v) * dx,
      3.05,
      z - u * dx + (1.91 + v) * dz,
      0.04,
      0.045,
      0.132,
      '#c64a29',
      yaw - a,
    )
    if (i % 2 === 0) beam(u, 2.88, 1.91 + v, 0.019, 0.32, 0.019, '#eee9db')
  }
}

export function basketball(m: Model, c: CanvasRenderingContext2D) {
  const north = sports.basketball,
    lot = hardcourt
  c.save()
  function court(x: number, z: number, old: boolean) {
    c.save()
    c.translate(x, z)
    if (old) c.rotate(-pi / 2)
    // The former basketball layout still shows through the car park.
    // Keep it quieter than the more recent parking stripes.
    c.strokeStyle = old ? (m.soft ? '#95938b' : '#c1c0b2') : '#f6f1d8'
    c.lineWidth = m.soft ? (old ? 0.082 : 0.112) : old ? 0.14 : 0.18
    if (!old) {
      c.fillStyle = '#80a8a0'
      c.fillRect(-7.9, -14.1, 15.8, 28.2)
    }
    c.strokeRect(-7.5, -14, 15, 28)
    c.beginPath()
    c.moveTo(-7.5, 0)
    c.lineTo(7.5, 0)
    c.stroke()
    c.beginPath()
    c.arc(0, 0, 1.9, 0, 2 * pi)
    if (!old) {
      c.fillStyle = '#b65d52'
      c.fill()
    }
    c.stroke()
    for (const s of [-1, 1]) {
      c.strokeRect(-2.4, s * 14, 4.8, -s * 5.8)
      c.beginPath()
      c.arc(0, s * 8.2, 1.8, 0, pi * 2)
      c.stroke()
      c.beginPath()
      c.arc(0, s * 12.3, 6.65, s > 0 ? pi : 0, s > 0 ? 2 * pi : pi)
      c.stroke()
      if (old) hoop(m, x + s * 14.4, z, -s, 0)
      else hoop(m, x, z + s * 14.4, 0, -s)
    }
    c.restore()
  }
  c.fillStyle = '#b8604e'
  c.fillRect(north.x, north.z, north.cols * north.w, north.h)
  for (let i = 0; i < north.cols; i++) court(north.x + north.w * (i + 0.5), north.z + north.h / 2, false)
  c.fillStyle = '#788c62'
  c.fillRect(lot.x, north.z + north.h, lot.w, lot.z - north.z - north.h)
  for (const x of [-79, -48, -16]) {
    c.fillStyle = '#c9b49b'
    c.fillRect(x, north.z + north.h, 4, 6)
  }
  c.fillStyle = '#74787b'
  c.fillRect(lot.x, lot.z, lot.w, lot.h)
  for (let i = 0; i < lot.cols; i++)
    for (let j = 0; j < lot.rows; j++)
      court(lot.x + (lot.w * (i + 0.5)) / lot.cols, lot.z + (lot.h * (j + 0.5)) / lot.rows, true)
  c.strokeStyle = '#e6e2ca'
  c.lineWidth = m.soft ? 0.105 : 0.125
  for (let j = 0; j < lot.stripes.length; j++) {
    const a = lot.z + lot.stripes[j],
      d = j % 2 ? -5 : 5
    c.beginPath()
    c.moveTo(bayX(0), a)
    c.lineTo(bayX(lot.slots), a)
    for (let i = 0; i <= lot.slots; i++) {
      c.moveTo(bayX(i), a)
      c.lineTo(bayX(i), a + d)
    }
    c.stroke()
    for (let i = 0; i < lot.slots; i++) {
      const x = bayX(i + 0.5)
      if (m.finishMaps?.basketball) m.finishMaps.basketball.stop(x, a + d * 0.128)
      else for (const side of [-1, 1]) m.box(x + side * 0.55, 0.06, a + d * 0.128, 0.68, 0.12, 0.15, '#403d37')
    }
  }
  for (const [j, i, paint] of parked) saloon(m, bayX(i + 0.5), bayZ(j), paint, !!(j % 2))
  c.restore()
}
