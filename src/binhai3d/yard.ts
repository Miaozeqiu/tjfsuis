import { yard } from '../campus/services'
import { type Model, pi } from './model'
import { foldedRoof, shutter } from './workshop'

export function serviceYard(m: Model) {
  for (const { kind, x, z, w, d, h, wall, roof, rows } of yard) {
    const blackRoof = kind === 'east' || kind === 'low'
    const trim = blackRoof ? '#976f59' : kind === 'red' ? '#d85855' : '#e8e6d7'
    const band = kind === 'white' ? '#657a90' : kind === 'red' ? '#863139' : '#967c69'
    m.footprint(x, z, w, d, h + 0.61, roof)
    const paint = { white: '#ffe3bb', red: '#c8684c', east: '#e4b078', low: '#ffdfa8', rear: '#e6b985' }
    m.box(x, h / 2, z, w, h, d, m.soft ? paint[kind] : wall)
    m.box(x, 0.37, z, w + 0.12, 0.74, d + 0.12, band)
    m.box(x, h, z, w + 0.28, 0.19, d + 0.28, trim)
    if (m.soft) {
      foldedRoof(m, x, z, w, d, h, 0, blackRoof ? '#376874' : kind === 'rear' ? '#567c86' : '#bc4e35')
      for (let j = 1; j < rows; j++) m.box(x, (h * j) / rows, z, w + 0.42, 0.29, d + 0.42, '#ffe8c3')
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          m.round(x + s * (w / 2 - 0.22), h * 0.5, z + t * (d / 2 - 0.22), 1.02, h, 0.97, '#ffe6b9')
    } else {
      m.box(x, h + 0.18, z, w + 0.02, 0.2, d + 0.02, roof)
      // Modest folded metal sheets, one raised seam at the ridge.
      const along = w > d
      const run = along ? w : d,
        span = along ? d : w
      const yaw = along ? 0 : pi / 2
      m.box(x, h + 0.35, z, run + 0.13, 0.18, 0.24, trim, yaw)
      for (let i = -run / 2 + 1; i < run / 2; i += 1.42)
        m.box(
          x + (along ? i : 0),
          h + 0.285,
          z + (along ? 0 : i),
          0.039,
          0.046,
          span - 0.22,
          blackRoof ? '#897570' : '#db5260',
          yaw,
        )
    }
    for (const s of [-1, 1]) {
      if (!m.soft) {
        m.box(x + s * (w / 2 - 0.12), h + 0.34, z, 0.3, 0.6, d, trim)
        m.box(x, h + 0.34, z + s * (d / 2 - 0.12), w, 0.6, 0.3, trim)
      }
      for (const side of [false, true]) {
        const angle = side ? (s * pi) / 2 : s > 0 ? 0 : pi
        const len = side ? d : w
        const count =
          m.soft && kind === 'east' && !side
            ? 3
            : side
              ? Math.round(len / 4.43)
              : kind === 'white'
                ? 4
                : kind === 'east'
                  ? 1
                  : kind === 'red'
                    ? 6
                    : Math.round(len / 5)
        const ww =
          m.soft && kind === 'east'
            ? 2.17
            : m.soft && kind === 'red'
              ? 2.56
              : kind === 'white'
                ? side
                  ? 1.85
                  : 2.82
                : kind === 'east'
                  ? 1.32
                  : kind === 'red'
                    ? 1.75
                    : 2.52
        const wh = kind === 'red' ? (m.soft ? 1.77 : 1.21) : kind === 'low' ? 2.02 : 1.52
        // Front row of the white shed has ribbon glazing below the four high lights.
        for (let j = 0; j < rows; j++) {
          const base = ((j + 0.32) * h) / rows
          for (let i = 0; i < count; i++) {
            if (kind === 'low' && !side && i === count - 3) continue
            const t = ((i + 0.5 - count / 2) * len) / count
            const a = side ? x + s * (w / 2 + 0.045) : x + t,
              b = side ? z + t : z + s * (d / 2 + 0.045)
            m.opening(a, b, base, ww, wh, angle, 0, ww > 2.4 ? (m.soft ? 3 : 4) : 2, 0.77 + j * 0.11)
            m.box(a, base - 0.065, b, ww + 0.26, 0.103, 0.26, trim, angle)
          }
        }
        if (kind === 'low' && !side) {
          const a = x + ((count / 2 - 2.5) * len) / count,
            b = z + s * (d / 2 + 0.08)
          if (m.soft) {
            shutter(m, a, b, angle, 3.26)
            continue
          }
          m.box(a, 1.55, b, 3.35, 3.1, 0.22, '#656c6e')
          for (let j = 0; j < 15; j++) m.box(a, 0.21 + j * 0.19, b + 0.135 * s, 3.21, 0.059, 0.084, '#9da199')
          m.box(a, 3.22, b, 4.4, 0.21, 1.76, '#855950')
        }
        if (m.soft) {
          if (len > 25)
            for (let i = 2; i < count - 1; i += 3) {
              const t = (i / count - 0.5) * len
              const a = side ? x + (s * w) / 2 : x + t,
                b = side ? z + t : z + (s * d) / 2
              m.box(a, h * 0.5, b, 0.76, h, 0.54, '#ffe5c1', angle)
            }
        } else if (kind === 'white' || kind === 'red') {
          const n = Math.round(len / 0.59)
          for (let i = 0; i <= n; i++) {
            const t = (i / n - 0.5) * (len - 0.36)
            m.box(
              side ? x + (s * w) / 2 : x + t,
              h / 2,
              side ? z + t : z + (s * d) / 2,
              0.033,
              h - 0.1,
              0.04,
              kind === 'white' ? '#c7c9c8' : '#9a2731',
              angle,
            )
          }
        }
      }
      for (const end of [-1, 1]) {
        m.pole(x + s * (w / 2 - 0.47), h / 2, z + end * (d / 2 + 0.11), 0.102, h, '#968579')
      }
    }
    if (kind === 'east' && !m.soft)
      for (let i = 0; i < 9; i++) {
        const u = z - 24 + i * 6
        m.box(x + 4.4, h + 0.84, u, 0.63, 1.29, 0.71, wall)
        m.box(x + 4.4, h + 1.53, u, 0.81, 0.14, 0.82, '#9d7056')
      }
  }
}
