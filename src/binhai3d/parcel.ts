import { parcel } from '../campus/binhaiPlan'
import { Model, pi } from './model'
import { doors } from './doors'
import { plaque, vault } from './facade'
import { amber, enamel, ivory } from './enamel'

// 2025 gate notice associates the parcel station with the old north gate.
// Counter position, locker layout and exterior are a game interpretation.
export function parcelStation(m: Model) {
  const { x, z, w, d } = parcel
  const front = z + d / 2,
    blue = m.soft ? '#317687' : '#1e659e',
    navy = m.soft ? enamel : '#25445b',
    white = m.soft ? ivory : '#faf6e8'
  m.footprint(x, z, w, d, 5.63)
  const previous = m.boxBatch
  const street = m.finishMaps?.retail
  if (street) m.boxBatch = 'station-coat'
  else {
    m.box(x, 2.44, z, w, 4.88, d, '#d3cdbb')
    m.box(x, 0.32, z, w + 0.16, 0.64, d + 0.13, '#777875')
  }
  m.box(x, 4.88, z, w + 0.62, 0.28, d + 0.78, white)
  m.box(x, 5.04, z, w + 0.52, 0.12, d + 0.6, '#718896')
  if (m.soft) {
    vault(m, x, 5.12, z, pi / 2, d + 0.42, 1.86, w + 0.57, 5, '#43848a', enamel, '#a2d2c7', 0.76)
    m.round(x, 4.91, z, w + 1.19, 0.79, d + 1.06, ivory)
    for (let k = -3; k <= 3; k++) m.opening(x + k * 3.74, z - d / 2, 1.17, 2.72, 2.63, pi, 1.17, 2)
  } else for (let i = -20; i <= 20; i++) m.box(x + i * 0.69, 5.12, z, 0.053, 0.09, d + 0.54, '#a0b1ba')
  for (const s of [-1, 1]) {
    if (m.soft) {
      for (const k of [-1, 1]) {
        m.opening(x + (s * w) / 2, z + k * 2.5, 1.56, 3.71, 1.99, (s * pi) / 2, 0.93, 2)
        m.round(x + s * (w / 2 - 0.19), 2.41, z + k * (d / 2 - 0.19), 1.21, 4.87, 1.21, '#e69058')
      }
    } else if (!street)
      m.wall(x + s * (w / 2 + 0.01), z, 1.56, 8.77, 1.59, (s * pi) / 2, 'glass', '#e0ebf8', 3)
    m.box(x + (s * w) / 2, 4.24, z, 0.22, 1.08, d + 0.16, blue)
    m.box(x + (s * w) / 2, 1.45, z, 0.34, 0.14, 9, white)
  }
  // Canopy, pickup windows, two sliding doors, and illuminated fascia.
  m.box(x, 3.51, front + 1.48, w + 0.4, 0.23, 3.37, navy)
  m.box(x, 3.68, front + 1.48, w + 0.58, 0.12, 3.51, white)
  // Recessed strip lights and aluminium joints under the awning.
  m.box(x, 3.376, front + 1.56, w, 0.046, 3.06, '#beafa0')
  for (let i = -6; i <= 6; i++) {
    m.box(x + 2.16 * i, 3.348, front + 1.56, 0.046, 0.047, 3.04, '#716960')
    if (i === 6) continue
    const a = x + 2.16 * i + 1.08
    m.box(a, 3.33, front + 1.65, 1.37, 0.081, 0.23, '#746d63')
    m.box(a, 3.281, front + 1.65, 1.24, 0.022, 0.164, '#fff4d1')
  }
  for (const i of [-13.5, -6, 6, 13.5]) {
    if (m.soft) {
      m.pole(x + i, 1.71, front + 2.86, 0.263, 3.41, blue)
      m.pole(x + i, 0.32, front + 2.86, 0.359, 0.69, navy)
      m.pole(x + i, 3.16, front + 2.86, 0.34, 0.35, amber)
    } else m.box(x + i, 1.76, front + 2.86, 0.2, 3.52, 0.2, navy)
    m.obstacles.push({ x: x + i, z: front + 2.86, w: 0.25, d: 0.25, h: 3.5 })
  }
  m.box(x, 4.46, front + 2.95, w + 0.51, 1.6, 0.43, blue)
  m.box(x, 5.31, front + 2.95, w + 0.67, 0.14, 0.61, white)
  if (m.soft) {
    m.round(x, 5.06, front + 1.51, w + 1.01, 1.19, 3.66, blue)
    m.round(x, 5.53, front + 1.57, w + 1.12, 0.43, 3.79, amber)
    m.round(x, 3.54, front + 3.06, w + 0.74, 0.39, 0.61, ivory)
    plaque(m, x, 4.78, front + 3.46, 0, '菜鸟驿站', 9.48, 2.66, navy)
    // The same ribbon wraps over the lid and down the sides of the parcel.
    const y = 7.21,
      pz = front + 1.54
    m.round(x, y, pz, 4.14, 3.59, 3.92, '#db8444', -0.24)
    m.round(x, y + 0.88, pz, 4.32, 1.55, 4.13, '#e9a654', -0.24)
    m.round(x, y, pz, 0.81, 3.73, 4.22, '#ffebac', -0.24)
    m.round(x, y, pz, 4.41, 3.74, 0.76, '#ffebac', -0.24)
    m.round(x - 1.56, y - 0.19, pz + 1.76, 1.03, 0.56, 0.19, ivory, -0.24, 0.12)
  } else m.sign(x, 4.46, front + 3.19, '菜 鸟 驿 站', 7.1, 1.68, 0, '', white)
  m.sign(x + 10, 4.46, front + 3.19, '自助取件', 4.6, 1.2, 0, '', white)
  m.sign(x - 10, 4.46, front + 3.19, '寄件服务', 4.6, 1.2, 0, '', white)
  if (street) street.station(m)
  else {
    m.wall(x, front + 0.05, 0.6, 11.94, 2.46, 0, 'glass', '#d2e4ef', 4)
    doors(m, x, front + 0.14, 0, 4.6, 0, 3.2)
    if (m.soft) plaque(m, x, 2.91, front + 0.63, 0, '快递站', 4.89, 0.92, navy)
    else m.sign(x, 2.86, front + 0.54, '快 递 站', 4.62, 0.69, 0, blue, white)
    for (const s of [-1, 1]) {
      m.sign(
        x + s * 4.16,
        1.85,
        front + 0.18,
        s === 1 ? '自助取件 →' : '← 寄件服务',
        2.52,
        0.72,
        0,
        navy,
        white,
      )
    }
    if (!m.soft) m.box(x, 1.18, front + 0.41, 4.63, 0.16, 0.13, blue)
    m.box(x - 9.79, 1.56, front + 0.13, 6.94, 2.98, 0.15, '#453c34')
    for (const j of [0, 1, 2]) {
      m.box(x - 9.79, 0.8 + j * 0.76, front + 0.48, 6.96, 0.11, 0.87, '#cecab5')
      for (let i = 0; i < 8; i++) {
        const a = x - 12.75 + i * 0.84,
          h = 0.31 + ((i * 2 + j) % 4) * 0.084
        m.box(
          a,
          0.86 + j * 0.76 + h / 2,
          front + 0.56,
          0.72,
          h,
          0.54,
          ['#cf985e', '#b37a45', '#edc488'][(i + j) % 3],
        )
        m.box(a, 0.86 + j * 0.76 + h / 2, front + 0.84, 0.12, h, 0.018, '#edd6aa')
        m.box(a + 0.2, 0.9 + j * 0.76 + h / 2, front + 0.85, 0.16, 0.13, 0.018, white)
      }
    }
    m.box(x - 9.8, 0.52, front + 1.29, 6.28, 1.04, 0.77, '#c5ced0')
    m.box(x - 9.8, 1.08, front + 1.29, 6.42, 0.11, 0.89, blue)
    m.box(x + 9.85, 1.44, front + 0.51, 7.15, 2.88, 1.04, navy)
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 6; j++) {
        const a = x + 6.71 + i * 0.628,
          b = 0.37 + j * 0.428
        m.box(a, b, front + 1.06, 0.6, 0.398, 0.095, i === 5 || j === 5 ? blue : '#dde4e4')
        m.box(a + 0.19, b, front + 1.12, 0.108, 0.042, 0.035, navy)
      }
    m.box(x + 9.85, 1.53, front + 1.17, 0.54, 0.71, 0.09, '#112c39')
    m.box(x + 9.85, 1.58, front + 1.23, 0.45, 0.48, 0.04, '#96dbfa')
  }
  m.boxBatch = previous
  for (const s of [-1, 1]) m.obstacles.push({ x: x + s * 9.8, z: front + 0.72, w: 7.3, d: 1.64, h: 2.9 })
  if (!street) deliveryCart(m, x - 12, front + 4.8)
  m.obstacles.push({ x: x - 12, z: front + 4.8, w: 2.41, d: 1.34, h: 1.82 })
}

// G05–07, 2024 campus courier photos. Keep the van parked beside the
// collection counter, clear of the pedestrian route down the middle.
function deliveryCart(m: Model, x: number, z: number) {
  const white = '#f6f1dd',
    black = '#25242a',
    glass = '#152038',
    blue = '#165ea5',
    grey = '#434651',
    silver = '#d9d8cc'
  const box = (u: number, h: number, v: number, w: number, b: number, d: number, c: string) =>
    m.box(x + u, h, z + v, w, b, d, c)
  box(0, 0.62, 0, 2.16, 0.81, 1.044, white)
  box(0, 1.112, 0, 1.86, 0.596, 1.045, white)
  box(0, 1.084, 0, 2.16, 0.322, 1.045, white)
  box(0, 0.218, 0, 2.096, 0.13, 0.976, black)
  for (const s of [-1, 1]) {
    m.pole(x + 0.92 * s, 1.25, z, 0.16, 1.044, white, 0, pi / 2)
    // Turn signals and body panel seams.
    box(0, 0.685, s * 0.526, 2.144, 0.016, 0.02, grey)
    box(-0.77, 1.395, s * 0.483, 0.125, 0.046, 0.09, '#4ce3a9')
    for (let j = 0; j < 5; j++) box(-0.941, 0.79 + j * 0.038, s * 0.526, 0.125, 0.016, 0.017, grey)
    box(0.08, 0.943, s * 0.54, 1.65, 0.716, 0.044, black)
    box(0.08, 0.943, s * 0.569, 1.604, 0.665, 0.021, blue)
    box(0.08, 0.684, s * 0.582, 1.602, 0.105, 0.021, '#198e9f')
    for (let i = -1; i <= 1; i++) box(0.08 + i * 0.433, 0.95, 0.59 * s, 0.014, 0.66, 0.021, '#255389')
    // Original parcel pictogram on the door panel.
    for (const u of [-0.36, 0.46]) {
      box(u, 1.005, s * 0.599, 0.205, 0.198, 0.026, white)
      box(u, 1.056, s * 0.615, 0.051, 0.096, 0.019, '#e9a75e')
    }
    box(0.08, 1.006, s * 0.6, 0.3, 0.026, 0.01, white)
    box(0.08, 0.945, s * 0.6, 0.21, 0.022, 0.01, white)
    for (const t of [-1, 1]) {
      const u = x + 0.72 * t
      m.pole(u, 0.265, z + s * 0.5, 0.266, 0.189, black, 0, pi / 2)
      m.disk(u, 0.265, z + s * 0.581, 0.214, '#1c1d25')
      m.disk(u, 0.265, z + s * 0.589, 0.136, '#393942')
      m.disk(u, 0.265, z + s * 0.61, 0.067, '#747683')
      for (let i = 0; i < 5; i++)
        m.disk(
          u + Math.sin((i * 2 * pi) / 5) * 0.091,
          0.265 + Math.cos((i * 2 * pi) / 5) * 0.091,
          z + s * 0.618,
          0.013,
          silver,
        )
    }
    box(s * 1.071, 0.729, 0, 0.064, 1.059, 0.717, black)
    box(s * 1.088, 0.695, 0, 0.069, 0.924, 0.811, black)
    box(s * 1.109, 0.966, 0, 0.045, 0.423, 0.61, glass)
    box(s * 1.129, 0.29, 0, 0.112, 0.108, 1.039, grey)
    for (const t of [-1, 1]) {
      box(s * 1.119, 0.48, 0.31 * t, 0.038, 0.27, 0.104, s === -1 ? white : '#d8433d')
      box(s * 1.143, 0.48, 0.31 * t, 0.019, 0.198, 0.062, s === -1 ? '#acbbc9' : '#6e2335')
    }
  }
  box(1.147, 0.96, 0, 0.048, 0.34, 0.513, '#95bddf')
  box(1.172, 1.03, 0, 0.016, 0.027, 0.205, glass)
  box(1.172, 0.912, 0, 0.016, 0.083, 0.123, '#507daa')
  box(-1.146, 0.571, 0, 0.09, 0.084, 0.215, grey)
  box(-1.138, 1.062, 0, 0.036, 0.052, 0.336, '#101318')
  for (const s of [-1, 1]) box(-1.157, 1.062, s * 0.109, 0.02, 0.032, 0.052, '#7eacb6')
  box(-0.71, 1.414, 0, 0.636, 0.045, 0.758, black)
  box(-0.71, 1.465, 0, 0.456, 0.111, 0.578, grey)
  m.pole(x - 0.71, 1.578, z, 0.183, 0.16, black)
  m.pole(x - 0.71, 1.699, z, 0.116, 0.155, silver)
  m.pole(x - 0.71, 1.79, z, 0.12, 0.045, glass)
  box(0.66, 1.453, 0, 0.217, 0.084, 0.344, black)
}
