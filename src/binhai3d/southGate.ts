import { inscription } from './lettering'
import { Model, pattern, pi, type XYZ } from './model'
import { amber, biscuit, enamel, ivory } from './enamel'

const chalk = '#ede7dc',
  bronze = '#c49c64',
  glass = '#486e80',
  steel = '#596672'
// Tensioned fabric. Each quarter rises to the centre mast. The two
// adjacent peaks stand out against the trees in A14–15.
function canopy(m: Model, x: number, z: number) {
  if (m.finishMaps?.south) {
    m.rand()
    return
  }
  const span = 1.51,
    depth = 2.73
  if (m.soft) {
    // Subdivide along the four fabric folds. A square grid crosses two
    // diagonals and produces a stair-step highlight above the car.
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const point = (r: number, t: number): XYZ => [
        x + span * r * (dx + dz * t),
        3.98 + 1.37 * (1 - r) ** 1.48 + 0.08 * r ** 4 * t * t,
        z + depth * r * (dz - dx * t),
      ]
      for (let i = 0; i < 14; i++) {
        const inner = i / 14
        const outer = (i + 1) / 14
        for (const a of [-1, -0.5, 0, 0.5]) {
          const b = a + 0.5
          m.quad('solid', [point(inner, a), point(outer, a), point(outer, b), point(inner, b)], '#317584')
        }
      }
    }
    m.pole(x, 5.41, z, 0.12, 0.69, enamel)
    m.oval(x, 5.83, z, 0.24, 0.26, 0.24, amber)
    m.round(x, 3.57, z, 3.08, 0.63, 5.89, ivory)
    m.round(x, 3.91, z, 3.15, 0.292, 5.98, amber)
    return
  }
  const sample = (u: number, v: number): XYZ => [
    x + u * span,
    3.77 + 1.55 * (1 - Math.max(Math.abs(u), Math.abs(v))) ** 1.81 - 0.13 * (2 - u * u - v * v),
    z + v * depth,
  ]
  for (let i = -6; i < 6; i++)
    for (let j = -6; j < 6; j++) {
      const u = i / 6,
        v = j / 6,
        a = (i + 1) / 6,
        b = (j + 1) / 6
      const color =
        Math.abs(v + 0.081) > 0.82 || Math.abs(u + 0.081) > 0.82
          ? '#f9f7ea'
          : Math.abs(u + 0.081) > Math.abs(v + 0.081)
            ? '#4e83a0'
            : '#bde2e3'
      m.quad('solid', [sample(u, v), sample(u, b), sample(a, b), sample(a, v)], color)
    }
  m.pole(x, 5.24, z, 0.053, 0.51, steel)
  m.oval(x, 5.58, z, 0.098, 0.1, 0.098, bronze)
  for (const s of [-1, 1]) {
    m.box(x, 3.48, z + s * depth, span * 2, 0.138, 0.11, chalk)
    m.box(x + s * span, 3.48, z, 0.11, 0.142, depth * 2, chalk)
  }
}
function pillar(m: Model, x: number, z: number) {
  m.obstacles.push({ x, z, w: 0.79, d: 0.79, h: 3.55 })
  if (m.soft) {
    m.round(x, 1.81, z, 0.82, 3.61, 0.86, ivory)
    for (const h of [0.36, 3.16]) {
      m.round(x, h, z, 1.02, 0.64, 1.03, enamel)
      m.round(x, h + (h < 1 ? 0.32 : -0.32), z, 1.04, 0.179, 1.05, amber)
    }
    return
  }
  m.box(x, 1.77, z, 0.66, 3.54, 0.66, '#d6cfbf')
  for (let j = 0; j <= 7; j++) {
    m.box(x, 0.49 + j * 0.398, z, 0.714, 0.377, 0.714, j % 3 ? '#d3c9b6' : '#bbb3a5')
  }
  m.box(x, 0.185, z, 0.81, 0.37, 0.81, '#6d6662')
  m.box(x, 3.41, z, 0.86, 0.22, 0.86, chalk)
}
function coveredWalk(m: Model, s: number) {
  for (const a of [5.48, 10.54]) for (const z of [183.7, 188.3]) pillar(m, a * s, z)
  for (const a of [6.51, 9.53]) canopy(m, a * s, 186)
  for (const a of [6.24, 9.76]) {
    const x = s * a
    if (!m.finishMaps?.south) {
      m.box(x, 0.49, 186, 0.38, 1.02, 1.43, m.soft ? enamel : '#58707b')
      m.box(x, 1.02, 186, 0.42, 0.09, 1.48, m.soft ? amber : '#ccdad6')
      m.box(x, 1.19, 186.44, 0.217, 0.315, 0.13, '#303d41')
      m.box(x, 1.22, 186.51, 0.145, 0.18, 0.03, '#96cfbd')
    }
    m.obstacles.push({ x, z: 186, w: 0.38, d: 1.43, h: 1.35 })
  }
  if (!m.finishMaps?.south)
    for (let i = 0; i < 3; i++) m.box(s * (7.48 + 0.52 * i), 3.321, 188.55, 0.19, 0.086, 0.3, '#fff5d3')
}
function wall(m: Model, s: number) {
  // S23 shows the dark stone, pale rusticated plinth and separate metal
  // letters. Use the older name as a reference for the campus in the game.
  const x = 19.69 * s
  if (m.finishMaps?.south) {
    // Keep both globe rotations in the shared deterministic scenery stream.
    m.rand()
    m.rand()
  } else {
    if (m.soft) {
      m.round(x, 1.38, 186, 18.26, 2.53, 0.91, enamel)
      m.round(x, 0.26, 186, 18.49, 0.59, 1.51, biscuit)
      m.round(x, 2.52, 186, 18.33, 0.34, 1.27, amber)
    } else {
      m.box(x, 0.27, 186, 17.9, 0.56, 1.23, '#928479')
      for (let i = 0; i < 11; i++) m.box(x + (i - 5) * 1.6, 0.28, 186.55, 1.55, 0.49, 0.53, '#b1a694')
      m.box(x, 1.397, 186, 17.46, 1.738, 0.73, '#49383b')
      m.box(x, 2.272, 186, 17.56, 0.085, 0.94, '#6f5851')
    }
    const letters = s > 0 ? '滨海外事学院' : '天津外国语大学'
    const words = s > 0 ? 'Binhai School of Foreign Affairs' : 'Tianjin Foreign Studies University'
    const plate = m.tile('south-plaque-' + s, () =>
      pattern(1536, 156, (c) => {
        c.fillStyle = m.soft ? enamel : '#453438'
        c.fillRect(0, 0, 1536, 156)
        if (!m.soft) {
          let seed = 25
          function rand() {
            return (seed = (seed * 16807) % 2147483647) / 2147483647
          }
          for (let k = 0; k < 62000; k++) {
            c.fillStyle = k % 2 ? '#f9d9c20e' : '#260f1288'
            c.fillRect(rand() * 1536, rand() * 156, 1.12, 0.97)
          }
          for (let i = 1; i < 6; i++) {
            c.fillStyle = '#271a1e94'
            c.fillRect(i * 256, 0, 2, 156)
          }
        }
        c.textBaseline = 'middle'
        c.textAlign = 'center'
        c.font = m.soft ? '96px ' + inscription : 'bold 91px "Kaiti SC","Songti SC",serif'
        c.shadowColor = '#191317'
        c.shadowBlur = 4
        c.shadowOffsetY = 4
        c.shadowOffsetX = 3
        for (const [i, char] of [...letters].entries()) {
          const a = 54 + ((i + 0.5) * 1428) / letters.length
          c.fillStyle = '#ac784d'
          c.fillText(char, a, 60)
          c.shadowBlur = 0
          c.fillStyle = m.soft ? ivory : '#f2d097'
          c.fillText(char, a - 1, 57)
        }
        c.fillStyle = '#e5c598'
        c.font = 'bold 33px Georgia,serif'
        for (const [i, char] of [...words].entries())
          c.fillText(char, 98 + (1340 * (i + 0.5)) / words.length, 129)
      }),
    )
    m.wall(x, m.soft ? 186.462 : 186.378, 0.555, 17.44, 1.69, 0, plate, '#ffffff')
    for (const a of [11.44, 27.98]) {
      const u = s * a
      if (m.soft) {
        m.round(u, 1.39, 186, 1.47, 2.79, 1.61, ivory)
        m.round(u, 2.74, 186, 1.57, 0.42, 1.68, biscuit)
        m.pole(u, 3.05, 186, 0.4, 0.32, enamel)
        m.oval(u, 3.51, 186, 0.47, 0.51, 0.47, ivory)
        continue
      }
      for (let j = 0; j < 7; j++)
        m.box(u, j * 0.38 + 0.19, 186, 1.21, 0.353, 1.21, j % 2 ? '#b6ad9f' : '#c7baa4')
      m.box(u, 2.66, 186, 1.38, 0.16, 1.38, chalk)
      m.oval(u, 2.97, 186, 0.26, 0.26, 0.26, '#ffe6a6')
    }
  }
  m.obstacles.push({ x, z: 186, w: 17.88, d: 1.31, h: 2.45 })
  // A14. Translucent blue barrel roofs behind both inscription walls.
  if (!m.finishMaps?.south)
    for (let i = 0; i < 12; i++) {
      const at = (a: number, u: number): XYZ => [u, 2.55 + 1.02 * Math.cos(a), 183.12 + 2.21 * Math.sin(a)]
      const a = (i / 12 - 0.5) * pi,
        b = ((i + 1) / 12 - 0.5) * pi
      m.quad(
        'solid',
        [at(a, x - 8.52), at(b, x - 8.52), at(b, x + 8.52), at(a, x + 8.52)],
        i < 5 ? '#508689' : glass,
      )
    }
  for (let j = -2; j <= 2; j++) {
    const u = x + j * 4.2
    for (const z of [181.1, 185.12]) {
      if (!m.finishMaps?.south) m.box(u, 1.35, z, 0.13, 2.68, 0.13, steel)
      m.obstacles.push({ x: u, z, w: 0.15, d: 0.15, h: 2.68 })
    }
    if (!m.finishMaps?.south) m.box(u, 2.56, 183.12, 0.122, 0.14, 4.49, chalk)
  }
}
export function southGate(m: Model) {
  m.finishMaps?.south?.finish(m.scene)
  for (const s of [-1, 1]) {
    coveredWalk(m, s)
    wall(m, s)
  }
  // A low island separates inbound from outbound traffic. Leave the
  // raised crossings to the pedestrians at the sides.
  m.box(0, 0.052, 181.4, 1.31, 0.41, 13.25, '#b4ada5')
  for (const z of [174.78, 188.02]) m.pole(0, 0.051, z, 0.655, 0.409, '#b4ada5')
  for (const z of [176.2, 185.85]) {
    m.box(0, 0.84, z, 0.76, 1.25, 0.89, m.soft ? amber : '#dad3c9')
    m.box(0, 1.13, z, 0.79, 0.43, 0.94, m.soft ? enamel : '#36444a')
    m.box(0, 1.51, z, 0.91, 0.09, 1.01, chalk)
    for (const s of [-1, 1]) m.box(0, 1.11, z + s * 0.473, 0.42, 0.08, 0.02, '#b8e4b2')
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 12; k++) {
      m.box(0.658 * s, 0.199, 175.47 + k * 1.055, 0.04, 0.15, 0.991, k % 2 ? '#dca654' : '#393c3f')
    }
  m.obstacles.push({ x: 0, z: 181.4, w: 1.35, d: 14.51, h: 1.59 })
}
