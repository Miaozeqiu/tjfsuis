import { type Model, pattern, pi } from '../binhai3d/model'
import { brick, column, cornice, limestone, moulding, shade } from './architecture'
import { building, town } from './layout'

const face = -pi / 2
function portico(m: Model, start: number, z: number) {
  const a = start - 2.31
  m.box(start - 0.84, 0.69, z, 2.92, 1.38, 10.23, shade)
  m.box(start - 0.94, 1.43, z, 3.15, 0.18, 10.49, limestone)
  m.box(start - 0.87, 5.91, z, 3.39, 0.51, 10.71, shade)
  m.box(start - 0.87, 6.18, z, 3.53, 0.19, 10.92, moulding)
  for (const s of [-1, 1]) {
    for (const k of [1.2, 1.98, 4.27, 4.93]) column(m, a + 0.33, z + s * k, 1.51, 4.22, 0.22)
    m.box(a, 6.68, z + s * 4.49, 0.53, 0.94, 0.53, limestone)
    m.box(a, 7.17, z + s * 4.49, 0.64, 0.18, 0.65, moulding)
    m.wall(start - 0.09, z + s * 3.24, 2.22, 1.62, 2.91, face, 'entrance', '#5f3929', 3)
  }
  m.box(a, 7.1, z, 0.31, 0.14, 10.23, moulding)
  for (let j = -15; j <= 15; j++) m.pole(a, 6.69, z + j * 0.33, 0.072, 0.86, limestone)
  for (let i = 0; i < 9; i++) {
    const y = 1.49 - i * 0.149
    m.box(a - 0.24 - i * 0.277, y / 2, z, 0.285, y, 4.03, limestone)
  }
  m.wall(start - 0.08, z, 1.51, 1.88, 3.12, face, 'entrance', '#553434', 2)
  m.sign(start - 0.16, 5.18, z, '行政楼', 2.69, 0.69, face, '#703b2c')
  m.obstacles.push({ x: a, z, w: 4.88, d: 9.59, h: 6.76 })
}
function languageWall(m: Model, x: number, z: number) {
  // M43–44. Use a few legible names at their original scale rather
  // than an unreadably small texture for the whole length of the wall.
  const key = m.tile('languages', () =>
    pattern(1536, 768, (c) => {
      c.fillStyle = m.soft ? '#984c38' : '#c8764e'
      c.fillRect(0, 0, 1536, 768)
      for (let i = 0; i < 768; i += 22) {
        c.fillStyle = m.soft ? '#ffd9ab2a' : '#8e493542'
        c.fillRect(0, i, 1536, 2)
        for (let j = i % 44 ? 0 : 42; j < 1536; j += 84) c.fillRect(j, i, 2, 22)
      }
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.shadowColor = m.soft ? '#3f1e19' : '#693524'
      c.shadowOffsetX = 3
      c.shadowOffsetY = 6
      c.shadowBlur = 3
      c.fillStyle = '#63382e'
      const lines = [
        'TIANJIN FOREIGN STUDIES UNIVERSITY',
        '天 津 外 国 语 大 学',
        'ТЯНЬЦЗИНЬСКИЙ УНИВЕРСИТЕТ ИНОСТРАННЫХ ЯЗЫКОВ',
        '톈진외국어대학교',
        'UNIVERSIDAD DE ESTUDIOS EXTRANJEROS DE TIANJIN',
        'Université des langues étrangères de Tianjin',
        '天津外国語大学',
      ]
      lines.forEach((t, i) => {
        if (m.soft) {
          c.fillStyle = i === 1 ? '#ffe0a4' : '#fff2d6'
          c.font = 'bold ' + [64, 104, 49, 81, 48, 60, 81][i] + 'px "Arial", "PingFang SC", sans-serif'
        } else c.font = 'bold ' + [69, 102, 47, 88, 44, 64, 92][i] + 'px sans-serif'
        c.fillText(t, 768, [74, 184, 284, 391, 481, 578, 688][i], 1414)
      })
    }),
  )
  if (m.soft) {
    // Cast a narrow shadow below the stone coping. Neither ledge
    // protrudes into the clear width of the arcade.
    m.box(x - 0.04, 1.89, z, 0.13, 2.49, 4.71, '#834734')
    for (const y of [0.607, 3.173]) {
      m.box(x - 0.082, y, z, 0.218, 0.105, 4.82, limestone)
      m.box(x - 0.074, y - 0.069, z, 0.184, 0.038, 4.74, shade)
    }
  }
  m.wall(x - 0.12, z, 0.66, 4.65, 2.46, face, key, '#fff')
}
function arcade(m: Model, x: number, z: number, d: number) {
  const u = x - 3.97
  m.box(x - 1.98, 0.116, z, 4.07, 0.19, d, '#ccc1af')
  m.box(x - 1.96, 4.14, z, 4.32, 0.23, d, moulding)
  brick(m, x - 1.96, z, 4.08, d, 4.19, 4.21, '#965243')
  m.box(x - 1.96, 8.41, z, 4.34, 0.29, d + 0.61, limestone)
  const gap = d / 7
  for (let k = -3; k <= 3; k++) {
    const a = z + k * gap
    m.box(u, 2.16, a - gap / 2, 0.49, 4.16, 0.47, '#8e4b40')
    m.obstacles.push({ x: u, z: a - gap / 2, w: 0.49, d: 0.47, h: 4.1 })
    m.box(u, 3.13, a - gap / 2, 0.65, 0.21, 0.65, limestone)
    m.opening(u - 0.08, a, 5.12, 1.68, 2.34, face)
    // Share the 32 divisions of the stone arch so the brickwork and
    // soffit meet along a continuous curve, including from inside the arcade.
    const r = gap * 0.5 - 0.23
    m.arch(u - 0.04, 2.85, a, r, 0.124, limestone, false, face)
    const outer = u - 0.008, inner = u + 0.188, top = 4.17
    for (let j = 0; j < 32; j++) {
      const t = j * pi / 32, next = (j + 1) * pi / 32
      const z0 = a - r * Math.cos(t), y0 = 2.85 + r * Math.sin(t)
      const z1 = a - r * Math.cos(next), y1 = 2.85 + r * Math.sin(next)
      m.quad('solid', [[outer, y0, z0], [outer, y1, z1], [outer, top, z1], [outer, top, z0]], '#985142')
      m.quad('solid', [[inner, y1, z1], [inner, y0, z0], [inner, top, z0], [inner, top, z1]], '#985142')
      m.quad('solid', [[outer, y0, z0], [inner, y0, z0], [inner, y1, z1], [outer, y1, z1]], limestone)
    }
    if (k === 0 || k === 1) continue
    m.box(u, 0.46, a, 0.37, 0.52, gap, '#9a5041')
    m.box(u, 1.32, a, 0.31, 0.11, gap, moulding)
    for (let t = -5; t <= 5; t++) m.pole(u, 0.93, a + t * 0.226, 0.017, 0.76, '#382b24')
    m.obstacles.push({ x: u, z: a, w: 0.35, d: gap, h: 1.4 })
  }
  m.box(u, 2.14, z + d / 2, 0.45, 4.21, 0.46, '#8e4b40')
  languageWall(m, x, z + 2.86)
  m.sign(x - 0.11, 2.81, z - 2.86, '和平楼', 1.43, 0.62, face, '#60362c')
}
export function halls(m: Model) {
  for (const p of town.props.filter((p) => p.name === '和平楼' || p.name === '行政楼')) {
    const { x, z, w, d } = building(p),
      admin = p.name === '行政楼'
    const front = x - w / 2 + (admin ? 0 : 4)
    const span = admin ? 10.48 : 7.42
    const centre = front + span / 2
    const h = admin ? 10.94 : 8.64
    const base = admin ? 1.47 : 0.79
    const wing = admin ? 7.86 : 5.11
    const color = admin ? '#a9604b' : '#974f39'
    function shell(a: number, b: number, width: number, depth: number) {
      m.footprint(a, b, width, depth, h)
      m.walls(a, b, width, depth, 0, base, 'stone', '#e8e5da', 4, 0.5)
      brick(m, a, b, width, depth, base, h - base, color)
      cornice(m, a, b, width, depth, h, false)
      m.roof(a, b, width + 0.91, depth + 0.89, h, admin ? 2.06 : 1.64, 0.48, '#d7af92')
    }
    shell(centre, z, span, d)
    for (const s of [-1, 0, 1]) {
      const len = w - (front - (x - w / 2)) - span
      const a = front + span + len / 2,
        b = z + (s * (d - wing)) / 2
      shell(a, b, len, wing)
      for (const side of [-1, 1]) {
        for (const t of [-2, -1, 0, 1, 2]) {
          const u = a + (t * len) / 5.1
          for (let j = 0; j < 2; j++)
            m.opening(
              u,
              b + (side * wing) / 2,
              base + 0.78 + j * (admin ? 4.28 : 3.64),
              1.62,
              admin ? 2.83 : 2.44,
              side === 1 ? 0 : pi,
            )
        }
      }
      for (const t of [-1, 1])
        for (let j = 0; j < 2; j++) {
          m.opening(
            a + len / 2,
            b + (t * wing) / 4,
            base + 0.81 + j * (admin ? 4.26 : 3.66),
            1.57,
            2.43,
            pi / 2,
          )
        }
    }
    for (const sign of [-1, 1]) {
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 2; j++) {
          m.opening(
            centre + (i * span) / 3.45,
            z + (sign * d) / 2,
            base + 0.76 + j * (admin ? 4.25 : 3.65),
            1.63,
            2.62,
            sign > 0 ? 0 : pi,
          )
        }
    }
    if (admin) {
      portico(m, front, z)
      for (let i = -5; i <= 5; i++) {
        const b = z + i * 3.11
        m.opening(front, b, 6.38, 1.63, 2.95, face, 0, 3, 0.51)
        // M36 and M62: deep vertical reveals, hanging air conditioners and
        // a light stone plinth. Dark downpipes sit between pairs of bays.
        for (const s of [-1, 1]) {
          m.box(front - 0.146, 7.84, b + s * 0.87, 0.17, 3.17, 0.093, '#664637')
          if (Math.abs(i) > 1) m.box(front - 0.147, 3.5, b + s * 0.924, 0.16, 2.81, 0.11, '#774734')
        }
        if (i !== 0 && i !== 1 && i < 5) {
          const u = b + 1.56
          m.box(front - 0.076, 5.91, u, 0.29, 9.28, 0.79, '#99503d')
          m.box(front - 0.196, 1.1, u, 0.42, 1.94, 0.94, limestone)
        }
        if ([2, -4].includes(i)) m.pole(front - 0.37, 5.28, b + 1.81, 0.104, 10.41, '#37413c')
        if ([2, 4, 5].includes(Math.abs(i))) {
          m.box(front - 0.26, 5.96, b, 0.44, 0.59, 1.08, '#8d8a7b')
          m.finishMaps?.detail(m.scene, 'ac', front - .556, 5.96, b, face)
          m.disk(front - 0.51, 5.96, b + 0.167, 0.24, '#524a43', face)
          for (let k = -4; k <= 4; k++) m.box(front - 0.58, 5.99, b + k * 0.13, 0.041, 0.72, 0.035, '#b4b7aa')
          for (let j = 0; j < 2; j++) m.box(front - 0.59, 5.69 + j * 0.61, b, 0.041, 0.036, 1.19, '#8d9295')
        }
        if (Math.abs(i) > 1) {
          m.opening(front, b, 2.19, 1.71, 2.72, face, 0, 3, 0.42)
          m.box(front - 0.082, 5.04, b, 0.27, 0.32, 2.08, moulding)
          m.opening(front, b, 0.49, 1.64, 0.66, face, 0, 2)
        }
      }
      for (let j = -8; j <= 8; j++) {
        for (const s of [-1, 0, 1])
          m.box(front - 0.24, 10.29, z + 1.89 * j + 0.33 * s, 0.79, 0.28, 0.117, moulding)
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j < 17; j++) {
          const a = front - 3 - 0.32 * Math.sin(j * 0.2),
            b = z + s * (2.91 + 0.27 * j)
          if (m.grove) {
            const yaw = m.rand() * 2 * pi, y = 0.65 + m.rand() * 0.19
            const offset = a + 0.094 * Math.sin(yaw)
            m.grove.foliage(offset, 0.137, b, 0.407, y - 0.16, yaw)
            m.grove.flower('bloom', offset, y, b, 0.188, yaw, 0.91, j % 3 ? '#de5466' : '#ffc5ba')
            continue
          }
          m.oval(a, 0.41, b, 0.41, 0.38, 0.33, j % 2 ? '#5f823c' : '#4a6a37', true)
          m.oval(a, 0.69, b, 0.186, 0.163, 0.19, j % 3 ? '#df6779' : '#f1c0c1', true)
        }
      }
      m.box(centre, 11.95, z, 5.86, 2.6, 8.21, limestone)
      cornice(m, centre, z, 5.83, 8.21, 13.31)
      // Cap the centre bay above the main ridge so the tiles no longer cut across its flat top.
      if (m.soft) m.roof(centre, z, 5.46, 7.84, 13.32, 1.05)
      for (const sign of [-1, 1])
        m.opening(centre - 2.94, z + sign * 1.72, m.soft ? 12.46 : 11.95, 2.68, m.soft ? 0.55 : 0.72, face, 0, 5)
    } else arcade(m, front, z, d)
  }
}
