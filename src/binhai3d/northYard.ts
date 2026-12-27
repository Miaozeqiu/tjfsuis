import { yards, yardBoundary, yardAngle, yardPoint } from '../campus/northYard'
import { type Model, pi } from './model'
import { foldedRoof, shutter } from './workshop'

export function paveNorth(c: CanvasRenderingContext2D, nav: CanvasRenderingContext2D) {
  for (const target of [c, nav]) {
    target.save()
    target.beginPath()
    for (const [x, z] of yardBoundary) target.lineTo(x, z)
    target.closePath()
    target.fillStyle = target === nav ? '#888' : '#c7bca7'
    target.fill()
    target.clip()
    target.translate(...yardPoint(0, 0))
    target.rotate(-yardAngle)
    if (target === c) {
      for (let k = 0; k <= 100; k += 4) {
        target.fillStyle = '#a6a191'
        target.fillRect(k, -2, 0.11, 102)
        target.fillRect(-3, k, 102, 0.11)
      }
    }
    target.fillStyle = target === nav ? '#fff' : '#acaaa0'
    for (const [x, z, w, d] of [
      [-0.5, 0, 6, 99],
      [0, 1, 72, 5],
      [70, 1, 5, 99],
      [5, 91, 46, 5],
      [44, 6, 6, 32],
      [4, 38, 65, 5],
    ]) {
      target.fillRect(x, z, w, d)
    }
    target.restore()
  }
}
export function northYard(m: Model) {
  for (const b of yards) {
    const { x, z, w, d, h, rows, wall, roof } = b
    const yaw = yardAngle
    const trim = rows === 1 ? '#6b8588' : '#d4c2a8'
    m.footprint(x, z, w, d, h + 0.84, roof, yaw)
    m.box(x, h / 2, z, w, h, d, wall, yaw)
    m.box(x, 0.36, z, w + 0.18, 0.72, d + 0.18, '#918781', yaw)
    m.box(x, h, z, w + 0.47, 0.23, d + 0.47, trim, yaw)
    const along = w > d
    if (m.soft)
      foldedRoof(m, x, z, w, d, h, yaw, b.index === 4 ? '#bc5138' : rows === 1 ? '#447785' : '#54737a')
    else m.roof(x, z, w + 0.75, d + 0.72, h + 0.16, 0.83, 0, roof, yaw, true)
    const point = (u: number, v: number) => yardPoint(b.u + u, b.v + v)
    for (let k = 1; k < rows; k++) m.box(x, (k * h) / rows, z, w + 0.33, 0.18, d + 0.33, trim, yaw)
    for (const s of [-1, 1]) {
      const span = along ? d : w
      const p = (t: number, y: number): [number, number, number] => {
        const [a, v] = along ? point(w * 0.5 * s, t) : point(t, d * 0.5 * s)
        return [a, y, v]
      }
      if (!m.soft) m.quad('solid', [p(-span / 2, h), p(span / 2, h), p(0, h + 1), p(0, h + 1)], trim)
      for (const side of [true, false]) {
        const length = side ? d : w
        const bays = Math.max(3, Math.round(length / 4.25))
        const angle = yaw + (side ? (s * pi) / 2 : s > 0 ? 0 : pi)
        const place = (t: number, o = 0.042) => (side ? point(s * (w / 2 + o), t) : point(t, s * (d / 2 + o)))
        for (let j = 0; j < bays; j++) {
          const offset = ((j + 0.5 - bays / 2) * length) / bays
          const [a, v] = place(offset)
          if (rows === 1 && !side && s > 0 && j === 2) {
            if (m.soft) {
              shutter(m, a, v, angle, 3.78)
              continue
            }
            m.box(a, 1.88, v, 3.47, 3.76, 0.24, '#646969', angle)
            for (let k = 0; k < 12; k++) {
              const [u, q] = place(offset, 0.24)
              m.box(u, 0.18 + k * 0.295, q, 3.36, 0.067, 0.042, '#b6b9ac', angle)
            }
            m.box(a, 3.93, v, 4.07, 0.18, 1.16, '#506064', angle)
            continue
          }
          for (let k = 0; k < rows; k++) {
            const y = rows === 1 ? 2.45 : (k * h) / rows + 1.02
            const ww = rows === 1 ? 2.81 : 1.86
            m.opening(a, v, y, ww, rows === 1 ? 1.21 : 1.64, angle, 0, rows === 1 ? 4 : 3)
            m.box(a, y - 0.081, v, ww + 0.2, 0.139, 0.23, '#f4e5cf', angle)
          }
        }
        if (rows === 1)
          for (let j = 0; j <= bays; j++) {
            const [a, v] = place((j / bays - 0.5) * (length - 0.37))
            m.box(a, h / 2, v, 0.2, h, 0.19, trim, angle)
          }
      }
      for (const t of [-1, 1]) {
        const [a, v] = point(s * (w / 2 - 0.29), t * (d / 2 + 0.17))
        m.pole(a, h / 2, v, 0.085, h, '#807968')
      }
    }
  }
}
