import * as T from 'three'
import type { Model, XYZ, Footprint } from '../binhai3d/model'

// Coordinates in the pool frame. Both the collision grid and the shrub
// crowns follow the line from the basin corner to the avenue in M05/M60.
export function westernHedge(x: number, z: number) {
  const dx = 5.33, dz = 3.27
  return { x: x - 10.24 - dx / 2, z: z - 1.83 - dz / 2,
    yaw: -Math.atan2(dz, dx), w: Math.hypot(dx, dz) + 1.01, d: 1.35, h: 1.31 } satisfies Footprint
}
// Keep the entire bed on the lawn. The strip between the flower border
// and the foot of the west staircase is the route around the pool.
export const westTree = { x: -16.67, z: 0.51 }
// M56. The high spreading shrub sits between three much lower boxwoods.
export const eastShrubs = [
  [14.06, 5.49, 0.62, 0.43],
  [17.02, 5.77, 0.64, 0.51],
  [19.34, 4.88, 1.62, 1.17],
  [22.83, 5.64, 0.75, 0.49],
] as const

// M56/M60: low square cuts on the road side, individual crowns on bare
// stems at either end. Reuse the same shoot, branch and leaf batches as
// the rest of the campus. The west row runs diagonally to the curb.
export function clockGarden(m: Model, x: number, z: number, outline: T.Shape) {
  if (!m.finishMaps?.hedge) return
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  // A short penumbra beneath each bed keeps the earth dark when viewed
  // against the sun. Vertex alpha fades out before the edges of the lawn.
  function bed(u: number, v: number, w: number, d: number, shade = 0.59) {
    const start = positions.length / 3
    for (const t of [0, 1]) {
      for (const [a, b] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        positions.push(u + a * (w / 2 + t * 0.37), 0.151, v + b * (d / 2 + t * 0.37))
        colors.push(0.022, 0.012, 0.005, shade * (1 - t))
      }
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    for (let i = 0; i < 4; i++) {
      const a = start + i,
        b = start + ((i + 1) % 4)
      indices.push(a, a + 4, b, b, a + 4, b + 4)
    }
  }
  function shrub(u: number, v: number, r: number, rise: number) {
    const y = rise + 0.252 + 0.024 * Math.sin(u * v)
    m.oval(u, y, v, r, rise, r * 0.95, '#416529', true)
    // The little rows in front of the pool have very short woody stems.
    // Stop each one inside its own crown, even at the lowest cut.
    const trunk = Math.min(0.55, y - 0.094)
    for (let i = -2; i <= 2; i++)
      m.pole(
        u + i * trunk * 0.125,
        0.095 + trunk * 0.5,
        v + 0.051 * Math.sin(i * 3.89),
        (i ? 0.045 : 0.086) * trunk,
        trunk,
        '#53442e',
        -i * 0.29,
        0.17 * i,
      )
    bed(u, v, r * 0.94, r * 1.03)
  }
  for (const s of [-1, 1]) {
    for (const off of [2.3, 6.86]) {
      const u = x + s * off
      // The short boxwoods in M06 stop well below the side bowls.
      // Separate crowns leave irregular breaks along the clipped top.
      for (let j = -3; j <= 3; j++) {
        const v = z - 5.212 + 0.106 * Math.sin(j * 4.71 + u)
        shrub(u + 0.448 * j, v, 0.442 + 0.042 * Math.sin(j + s), 0.269 + 0.024 * Math.cos(j * 4.62))
      }
      bed(u, z - 5.25, 3.47, 0.73)
    }
    if (s > 0) {
      for (let j = 0; j < 7; j++)
        shrub(x + 10.3 + 0.057 * Math.sin(j * 4.8), z - 4.03 + j * 0.988,
          0.683 + 0.047 * Math.cos(j * 4.2 + s), 0.475 + 0.038 * Math.sin(j * 2.17 + s))
    } else {
      const row = westernHedge(x, z)
      for (let j = -4; j <= 4; j++) {
        const t = (row.w - 1.01) * j / 8
        shrub(row.x + t * Math.cos(row.yaw), row.z - t * Math.sin(row.yaw),
          0.757 + 0.041 * Math.cos(j * 4.6), 0.535 + 0.033 * Math.sin(j * 3.93))
      }
    }
    // The short angled edging stones divide the lawn beside the pool.
    const curb = (a: number, b: number, c: number, d: number) => {
      const length = Math.hypot(c - a, d - b)
      const count = Math.ceil(length / 1.12)
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count
        m.box(
          x + s * (a + t * (c - a)),
          0.153,
          z + b + t * (d - b),
          length / count - 0.008,
          0.062,
          0.127,
          i % 2 ? '#bfb5a2' : '#b5ab9b',
          -s * Math.atan2(d - b, c - a),
        )
      }
    }
    curb(5.71, -2.33, 9.22, -4.79)
    curb(9.22, -4.79, 11.33, -4.65)
    curb(11.33, -4.65, 13.71, -7.562)
    if (s < 0) {
      // The raised bed separates the path to the west staircase from the grass.
      const row = westTree.z
      curb(13.6, row + 1.5, 16.53, row - 1.72)
      curb(16.53, row - 1.72, 18.5, row - 1.74)
      curb(13.6, row + 1.5, 18.41, row + 1.5)
      for (let j = 0; j < 5; j++) shrub(x - 15.213 - j * 0.655, z + row + 0.577, 0.533, 0.344)
      for (let j = 0; j < 48; j++) {
        const t = j / 47
        const u = x - 13.98 - 2.679 * t, v = z + row + 1.478 - t * 2.97 + 0.11 * Math.sin(j * 3.36)
        m.oval(u, 0.268, v, 0.147, 0.127, 0.116, '#41572c', true)
        for (let k = 0; k < 3; k++) {
          const r = j + k * 2.09
          m.oval(u + 0.061 * Math.cos(r), 0.381 + 0.028 * Math.sin(r), v + 0.069 * Math.sin(r),
            0.059, 0.043, 0.057, j % 4 ? '#c12d28' : '#ea6143', false)
        }
      }
    }
    // Small bedding plants follow the convex rim. Use several clusters
    // per root and separate petals rather than a continuous red ribbon.
    for (let j = 0; j < 31; j++) {
      const t = j / 30,
        u = x + s * (0.135 + t * 3.66),
        v = z - 3.546 + 0.926 * t * t
      m.oval(u, 0.265, v, 0.147, 0.126, 0.217, '#496437', true)
      for (let k = 0; k < 5; k++) {
        const a = (j * 5 + k) * 2.4,
          y = 0.372 + 0.039 * Math.sin(a * 4.4)
        const p = u + 0.093 * Math.cos(a),
          q = v + 0.142 * Math.sin(a)
        const c = k === 2 ? '#ed5647' : j % 3 ? '#b72521' : '#d82725'
        for (let i = 0; i < 4; i++) {
          const angle = a + (i * Math.PI) / 2
          const edge = (b: number, f: number): XYZ => [
            p + 0.043 * f * Math.cos(angle + b),
            y + 0.027 * f,
            q + 0.043 * f * Math.sin(angle + b),
          ]
          m.quad('solid', [edge(-0.76, 0.15), edge(-0.49, 1), edge(0.49, 1), edge(0.76, 0.15)], c)
        }
      }
    }
  }
  // M56: a broken row of boxwood just below the blind east gable.
  for (const [dx, dz, radius, rise] of eastShrubs) {
    shrub(x + dx, z + dz, radius, rise)
    if (rise > 1)
      for (let j = 0; j < 7; j++) {
        const a = j * 2.4
        const reach = j === 0 ? 0.17 : 0.99
        const u = x + dx + reach * Math.cos(a), v = z + dz + reach * Math.sin(a)
        const y = j === 0 ? 2.37 : 1.48 + 0.34 * Math.sin(a * 3.8)
        m.oval(u, y, v, 0.96, 0.72, 0.816, '#799138', true, a)
      }
  }

  const shade = new T.BufferGeometry()
  shade.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shade.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  shade.setIndex(indices)
  const contacts = new T.Mesh(
    shade,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
  )
  contacts.name = 'clock-garden-beds'
  m.scene.add(contacts)

  // Coping follows each curved and straight course separately so a
  // cap never bridges the two shoulders and the width stays consistent.
  let tile = 0
  for (const segment of outline.curves) {
    const n = Math.round(segment.getLength() / 0.89)
    for (let j = 0; j < n; j++) {
      const a = segment.getPointAt((j + 0.005) / n)
      const b = segment.getPointAt((j + 0.995) / n)
      const tone = ['#cabca8', '#c6b9a7', '#d4c7b4', '#c9bbaa'][tile++ % 4]
      const at = (p: T.Vector2, scale: number, y: number): XYZ => [x + p.x * scale, y, z - p.y * scale]
      const section = [
        [0.955, 0.48],
        [0.955, 0.532],
        [0.959, 0.549],
        [1.012, 0.549],
        [1.016, 0.534],
        [1.016, 0.438],
      ]
      for (let i = 1; i < section.length; i++) {
        const [r0, y0] = section[i - 1],
          [r1, y1] = section[i]
        m.quad('solid', [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], tone)
      }
    }
  }
}
