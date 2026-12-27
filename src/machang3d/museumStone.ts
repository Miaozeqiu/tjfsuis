import * as T from 'three'
import { type Model, type XYZ, pattern, pi } from '../binhai3d/model'

// M12 (oblique) and M13 (front). A flatter inscribed face breaks into a
// ledge at the top. The shoulder on the right is chipped back near the foot.
// Local u runs to the right in the north elevation, depth towards the viewer.
const edge: XYZ[] = [
  [-0.83, 0.02, 0.28],
  [-0.55, -0.05, 0.43],
  [0.47, -0.03, 0.38],
  [0.72, 0.08, 0.32],
  [0.78, 0.29, 0.34],
  [0.72, 0.51, 0.42],
  [0.94, 0.61, 0.18],
  [0.96, 0.76, 0.14],
  [0.86, 0.91, 0.22],
  [0.69, 0.97, 0.32],
  [0.58, 1.14, 0.21],
  [0.23, 1.26, 0.18],
  [0.04, 1.37, 0.12],
  [-0.33, 1.32, 0.23],
  [-0.47, 1.21, 0.26],
  [-0.69, 1.1, 0.25],
  [-0.86, 0.89, 0.32],
  [-0.89, 0.68, 0.28],
  [-0.99, 0.4, 0.18],
  [-0.97, 0.17, 0.21],
]

function granite() {
  let seed = 604
  const noise = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  return pattern(1024, 512, (c) => {
    const pixels = c.createImageData(1024, 512)
    const p = pixels.data
    for (let y = 0, i = 0; y < 512; y++) {
      for (let x = 0; x < 1024; x++) {
        const v = y + 17 * Math.sin(x / 46) + 0.34 * x
        const strata = Math.sin(v / 17) * Math.cos(x / 35) + 0.32 * Math.sin(v / 3.1)
        const tint = (noise() + noise() - 1) * 71 + strata * 9 + (noise() > 0.972 ? -73 : 0)
        p[i++] = 213 + tint
        p[i++] = 197 + tint
        p[i++] = 176 + tint
        p[i++] = 255
      }
    }
    c.putImageData(pixels, 0, 0)
    c.fillStyle = '#514539'
    c.font = '600 25px "Kaiti SC", "Songti SC", serif'
    c.shadowColor = '#fff5e0'
    c.shadowOffsetY = 1.6
    c.fillText('北 疆 博 物 院', 223, 221, 162)
    c.strokeStyle = '#847a6d'
    c.lineWidth = 3
    c.strokeRect(116, 183, 39, 91)
    c.font = '26px "Songti SC", serif'
    for (const [i, char] of [...'北疆'].entries()) c.fillText(char, 123, 220 + i * 34)
  })
}
function marker(m: Model, x: number, z: number) {
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    triangles: number[] = []
  const vertex = (u: number, v: number, depth: number, shade: number, face = false) => {
    positions.push(-u, v, -depth)
    uv.push((face ? 0.25 : 0.75) + u * 0.237, (v + 0.08) / 1.52)
    colors.push(shade, shade, shade)
  }
  const n = edge.length
  vertex(0, 0.64, 0.553, 0.98, true)
  for (let j = 0; j < n; j++) {
    const [u, v] = edge[j]!
    vertex(u * 0.67, 0.64 + (v - 0.64) * 0.69, 0.534 + 0.032 * Math.sin(j * 3.5), 0.93, true)
    triangles.push(0, j + 1, ((j + 1) % n) + 1)
  }
  function ring(make: (u: number, v: number, d: number, j: number) => void, join = true) {
    const start = positions.length / 3
    edge.forEach(([u, v, d], j) => {
      make(u, v, d, j)
      const a = start + j,
        b = start + ((j + 1) % n)
      if (join) triangles.push(a - n, a, b, b, b - n, a - n)
    })
  }
  const lip = (u: number, v: number, d: number, j: number, face: boolean) => {
    const split = v > 0.95 && u > -0.33
    vertex(
      u * 0.82,
      0.64 + (v - 0.64) * 0.77,
      split ? 0.445 : d + 0.166,
      split ? 0.5 : 0.78 + 0.119 * Math.cos(j),
      face,
    )
  }
  ring((u, v, d, j) => lip(u, v, d, j, true))
  // Separate UV island for the uninscribed sides and back.
  ring((u, v, d, j) => lip(u, v, d, j, false), false)
  ring((u, v, d) => vertex(u * 0.9, 0.64 + (v - 0.64) * 0.818, v > 0.966 ? 0.52 : d + 0.135, 0.91))
  ring((u, v, d) => vertex(u, v, d, 0.93))
  ring((u, v, d, j) => vertex(u * 0.95 + 0.033 * Math.sin(j), v * 0.967, -0.24 - d * 0.41, 0.84))
  ring((u, v, d) => vertex(u * 0.78, 0.62 + (v - 0.64) * 0.82, -0.47 - d * 0.53, 0.9))
  const last = positions.length / 3
  vertex(0, 0.64, -0.68, 0.79)
  for (let j = 0; j < n; j++) triangles.push(last, last - n + ((j + 1) % n), last - n + j)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  const map = granite()
  const stone = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.002,
      roughness: 0.88,
      vertexColors: true,
    }),
  )
  stone.name = 'museum-inscription'
  stone.position.set(x, 0.145, z)
  stone.castShadow = stone.receiveShadow = true
  m.scene.add(stone)
  const foot = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: '#241c16', transparent: true, opacity: 0.39, depthWrite: false }),
  )
  foot.rotation.x = -pi / 2
  foot.position.set(x + 0.024, 0.182, z + 0.048)
  foot.scale.set(0.887, 0.597, 1)
  m.scene.add(foot)
  m.obstacles.push({ x, z, w: 1.91, d: 1.23, h: 1.53 })
}

const metal = '#393632'
function bollard(m: Model, x: number, z: number) {
  m.pole(x, 0.423, z, 0.03, 0.53, metal)
  m.pole(x, 0.23, z, 0.063, 0.15, metal)
  for (const y of [0.64, 0.685, 0.862]) m.pole(x, y, z, 0.119, 0.031, metal)
  m.pole(x, 0.767, z, 0.087, 0.17, '#c7ba9b')
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    m.pole(x + 0.097 * Math.sin(a), 0.767, z + 0.097 * Math.cos(a), 0.012, 0.19, metal)
    m.pole(x, 0.86 + 0.014 * i, z, 0.134 - i * 0.021, 0.017, metal)
  }
}

export function museumGarden(m: Model, x: number, z: number) {
  marker(m, x + 4.16, z - 1.31)
  for (const s of [-1, 1]) {
    const a = x + s * 4.587
    m.box(a, 0.146, z - 1.468, 3.126, 0.067, 2.364, '#645640')
    m.box(a, 0.205, z - 2.64, 3.192, 0.108, 0.127, '#afa394')
    m.box(a - s * 1.52, 0.205, z - 1.456, 0.127, 0.112, 2.461, '#b5a798')
    // Flat mats of ground cover, with open soil at the base of the stone.
    for (let j = 0; j < 105; j++) {
      const u = 1.388 * Math.sin(j * 0.741),
        v = Math.sin(j * 2.381)
      if (s > 0 && v > -0.541 && Math.abs(u + 0.42) < 0.98) continue
      m.oval(
        a + u,
        0.195,
        z - 1.47 + v,
        0.159,
        0.046 + 0.032 * (j % 3),
        0.125,
        ['#89803e', '#6b7137', '#6e7832', '#868142'][j % 4]!,
        true,
        j,
      )
    }
    const start = x + 3.39 * s
    for (const off of [0, 2.47]) {
      bollard(m, start + s * off, z - 2.47)
      m.obstacles.push({ x: start + s * off, z: z - 2.47, w: 0.16, d: 0.16, h: 0.94 })
    }
    for (let j = 0; j < 46; j++) {
      const t = (j + 0.5) / 46
      m.box(
        start + s * 2.47 * t,
        0.59 - 0.893 * t * (1 - t),
        z - 2.47,
        0.061,
        0.017,
        0.017,
        metal,
        0,
        Math.atan2(s * (2 * t - 1) * 0.893, 2.47),
      )
    }
    m.obstacles.push({ x: a, z: z - 2.47, w: 2.47, d: 0.06, h: 0.62 })
  }
  m.obstacles.push({ x: x + 2.14, z: z - 1.14, w: 0.81, d: 0.119, h: 1.78 })
}
