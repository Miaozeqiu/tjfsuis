import * as T from 'three'
import { type Model, pattern, pi } from './model'
import { squareLevel, fountainLevel } from './roads'
import { picnic } from './meadow'
import { jetsPlan } from '../campus/binhaiPlan'

// Props use explicit yaw throughout. Never consume the shared campus planting seed.
export function glade(m: Model) {
  const angle = picnic.angle,
    co = Math.cos(angle),
    si = Math.sin(angle)
  const x = (u: number, v: number) => picnic.x + u * co + v * si
  const z = (u: number, v: number) => picnic.z - u * si + v * co
  const mat = m.tile('lawn-quilt', () =>
    pattern(1024, 768, (c) => {
      c.fillStyle = '#ffebc5'
      c.fillRect(0, 0, 1024, 768)
      c.fillStyle = '#da403b90'
      for (let i = 0; i < 8; i++) {
        c.fillRect(i * 128, 0, 64, 768)
        c.fillRect(0, i * 128, 1024, 64)
      }
      c.fillStyle = '#ffd28a88'
      for (let i = 0; i < 16; i++) {
        c.fillRect(i * 64 + 27, 0, 5, 768)
        c.fillRect(0, i * 64 + 27, 1024, 5)
      }
      c.lineWidth = 7
      c.strokeStyle = '#fff5d5'
      c.setLineDash([17, 8])
      c.strokeRect(16, 16, 992, 736)
      // Occlusion of the basket, books and fruit, held in the quilt's own UVs.
      for (const [u, v, w, d] of [
        [338, 311, 345, 278],
        [802, 449, 207, 179],
        [441, 567, 99, 63],
      ] as const) {
        c.save()
        c.translate(u, v)
        c.scale(w, d)
        const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        shade.addColorStop(0, '#461839dd')
        shade.addColorStop(0.59, '#67212899')
        shade.addColorStop(1, '#72323200')
        c.fillStyle = shade
        c.fillRect(-1, -1, 2, 2)
        c.restore()
      }
    }),
  )
  const { w, d } = picnic
  m.quad(
    mat,
    [
      [x(-w, d), 0.035, z(-w, d)],
      [x(w, d), 0.035, z(w, d)],
      [x(w, -d), 0.035, z(w, -d)],
      [x(-w, -d), 0.035, z(-w, -d)],
    ],
    '#ffffff',
  )
  for (const side of [-1, 1]) {
    for (let j = 0; j < 21; j++) {
      const u = (j - 10) * 0.109,
        v = side * 0.875
      m.round(
        x(u, v),
        0.022,
        z(u, v),
        0.047,
        0.034,
        0.118,
        j % 2 ? '#ffd898' : '#fff5ce',
        angle + 0.096 * Math.sin(j * 2.1),
      )
    }
  }
  const bx = x(-0.38, -0.16),
    bz = z(-0.38, -0.16)
  const honey = '#d78c46',
    brown = '#7f4530'
  m.round(bx, 0.305, bz, 1.01, 0.535, 0.687, honey, angle)
  for (let j = 0; j < 6; j++) {
    m.round(
      bx,
      0.117 + j * 0.078,
      bz,
      1.03 + j * 0.018,
      0.071,
      0.701 + j * 0.017,
      j % 2 ? '#d58d44' : '#efaa57',
      angle,
    )
  }
  for (const side of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      const u = -0.38 + j * 0.137,
        v = -0.16 + side * 0.37
      m.round(x(u, v), 0.327, z(u, v), 0.038, 0.458, 0.055, '#bc783f', angle, 0, side * 0.09)
    }
  }
  m.round(bx, 0.582, bz, 1.189, 0.106, 0.86, brown, angle)
  m.round(bx, 0.631, bz, 1.16, 0.068, 0.83, '#ffca79', angle)
  m.arch(bx, 0.66, bz, 0.477, 0.041, brown, false, angle)
  for (const s of [-1, 1]) {
    const u = -0.38 + 0.287 * s,
      v = 0.267
    m.round(x(u, v), 0.509, z(u, v), 0.102, 0.228, 0.049, '#793d29', angle)
    m.disk(x(u, v + 0.025), 0.479, z(u, v + 0.025), 0.037, '#f4af52', angle)
  }
  m.obstacles.push({ x: bx, z: bz, w: 1.28, d: 0.95, h: 1.18, yaw: angle })
  // Reference books and a leather bookmark.
  for (let i = 0; i < 2; i++) {
    const q = angle + (i ? 0.21 : -0.17),
      h = 0.051 + 0.121 * i
    const px = x(0.618, 0.154),
      pz = z(0.618, 0.154)
    for (const k of [0, 1]) m.round(px, h + 0.096 * k, pz, 0.545, 0.023, 0.682, i ? '#368382' : '#d76c37', q)
    m.round(px, h + 0.048, pz, 0.501, 0.092, 0.644, '#ffebb6', q)
    m.round(
      px - 0.244 * Math.cos(q),
      h + 0.048,
      pz + 0.244 * Math.sin(q),
      0.074,
      0.112,
      0.686,
      i ? '#266564' : '#ae4738',
      q,
    )
    if (i)
      m.round(px + 0.315 * Math.sin(q), h + 0.076, pz + 0.315 * Math.cos(q), 0.052, 0.026, 0.19, '#c54337', q)
  }
  for (const [u, v, colour] of [
    [-0.203, 0.48, '#cf3927'],
    [0.072, 0.395, '#f6b248'],
  ] as const) {
    m.oval(x(u, v), 0.162, z(u, v), 0.149, 0.141, 0.143, colour, false, angle)
    m.pole(x(u, v), 0.309, z(u, v), 0.012, 0.082, brown, 0.18)
    m.oval(x(u + 0.054, v), 0.337, z(u + 0.054, v), 0.072, 0.022, 0.037, '#759447', false, angle)
  }
  // Clusters of smoothed stepping stones in the shade, clear of the trail.
  for (const [px, pz, r] of [
    [-16.15, 109.19, 0.485],
    [-15.62, 109.03, 0.32],
    [-15.51, 109.52, 0.216],
    [-16.56, 109.72, 0.144],
    [-21.85, 113.89, 0.186],
    [-21.53, 113.77, 0.124],
    [-17.14, 112.91, 0.13],
    [-17.02, 113.14, 0.092],
    [-17.02, 112.66, 0.076],
  ] as const) {
    m.oval(px, 0.02, pz, r, r * 0.607, r * 0.81, r > 0.3 ? '#bdad9c' : '#d6c6ac', false, pz)
    if (r > 0.29) m.obstacles.push({ x: px, z: pz, w: r * 2, d: r * 1.71, h: r * 0.62 })
  }
}

// Alternating terracotta moulding, ceramic rims and brass ferrules on the
// existing square. Keep the central approach and the entire ramp walkable.
export function gardenPots(m: Model) {
  const { half, rows, z } = jetsPlan
  const step = (2 * half) / rows
  const collar = new T.LatheGeometry(
    [
      [0.134, 0],
      [0.122, 0.016],
      [0.099, 0.021],
      [0.057, 0.022],
      [0.046, 0.048],
      [0.027, 0.047],
      [0.023, 0],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  const nozzles = new T.InstancedMesh(
    collar,
    new T.MeshStandardMaterial({ color: '#c7a47c', roughness: 0.63, metalness: 0.26, side: T.DoubleSide }),
    rows * rows,
  )
  const tr = new T.Matrix4()
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < rows; i++)
      nozzles.setMatrixAt(
        j * rows + i,
        tr.makeTranslation(-half + step * (i + 0.5), fountainLevel, z - half + step * (j + 0.5)),
      )
  nozzles.receiveShadow = true
  nozzles.name = 'square-spouts'
  m.scene.add(nozzles)

  // A continuous lathed vessel. Keep bands and glaze on one surface so
  // no inner cylinder clips through the rim at low camera angles.
  const profile = [
    [0.44, 0, '#893928'],
    [0.49, 0.052, '#ab4634'],
    [0.506, 0.134, '#9a4537'],
    [0.52, 0.144, '#833427'],
    [0.531, 0.177, '#b5523b'],
    [0.528, 0.199, '#df7947'],
    [0.617, 0.6, '#d8613a'],
    [0.62, 0.616, '#aa482e'],
    [0.669, 0.631, '#f6ba77'],
    [0.681, 0.662, '#f6cc91'],
    [0.681, 0.725, '#ffde9f'],
    [0.678, 0.736, '#de8f4f'],
    [0.686, 0.751, '#9d432c'],
    [0.69, 0.793, '#ce6840'],
    [0.669, 0.815, '#e88652'],
    [0.548, 0.816, '#cb7740'],
    [0.538, 0.798, '#7a422a'],
    [0.538, 0.724, '#502e21'],
    [0, 0.724, '#43231c'],
  ] as const
  const pot = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    28,
  )
  const pigment = []
  for (let n = 0; n <= 28; n++) for (const [, , tone] of profile) pigment.push(...new T.Color(tone).toArray())
  pot.setAttribute('color', new T.Float32BufferAttribute(pigment, 3))
  const terra = new T.InstancedMesh(pot, new T.MeshLambertMaterial({ vertexColors: true }), 4)
  terra.castShadow = terra.receiveShadow = true
  terra.name = 'square-urns'
  m.scene.add(terra)
  let i = 0
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const px = (sx < 0 ? 6.76 : 7.44) * sx,
        pz = z + sz * 12.01
      terra.setMatrixAt(i++, tr.makeTranslation(px, squareLevel, pz))
      // The lower leaves overhang the rim, with taller flowers at the
      // centre. Turn the outside heads towards the square on every side.
      const phase = sx * 0.82 + sz * 1.04
      const soil = squareLevel + 0.736
      const warm = sx === sz ? '#ff8069' : '#ffb64d'
      const cream = '#fff4cf'
      for (let j = 0; j < 8; j++) {
        const a = phase + j * pi / 4
        const x = px + 0.35 * Math.sin(a)
        const z = pz + 0.35 * Math.cos(a)
        m.grove?.foliage(x, soil, z, 0.367, 0.33 + 0.07 * Math.cos(3 * a), a + 0.55)
      }
      for (let j = 0; j < 9; j++) {
        const outer = j > 2
        const a = phase + (outer ? (j - 2.78) * pi / 3 : 2 * j * pi / 3)
        const r = outer ? 0.472 : 0.189
        const x = px + r * Math.sin(a)
        const z = pz + r * Math.cos(a)
        const height = (outer ? 0.374 : 0.596) + 0.067 * Math.cos(4.07 * j + sx)
        const size = (outer ? 0.164 : 0.204) + 0.025 * Math.sin(j * 3.18 + sz)
        const tint = j === 2 || j === 3 || j === 6 ? cream : warm
        m.grove?.foliage(x, soil + 0.08, z, 0.237, height * 0.7, a)
        m.pole(x, soil + height * 0.5, z, 0.014, height, '#699039')
        m.grove?.flower('bloom', x, soil + height, z, size, a, outer ? 1.02 : 0.54, tint)
      }
      m.obstacles.push({ x: px, z: pz, w: 1.49, d: 1.49, h: 1.34 })
    }
}
