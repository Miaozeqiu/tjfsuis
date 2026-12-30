import * as T from 'three'
import { lakeSeats, lakeSteps } from '../campus/lakeWalk'
import { dryStone } from './groundFinish'

// Bevelled granite slabs with independent grain, wider joints across the
// two rows and a shadow line under the overhanging edge of each seat.
export function lakeWalk(scene: T.Scene, maps: Record<string, T.Texture>) {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tint = new T.Color()
  let count = 0
  function slab(
    x: number,
    z: number,
    angle: number,
    w: number,
    d: number,
    y: number,
    h: number,
    seat = false,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const bevel = seat ? 0.012 : 0.009
    const offsetX = Math.sin(++count * 83.14),
      offsetY = Math.cos(count * 3.733)
    tint.set(seat ? '#fffdf1' : '#e3e2da').multiplyScalar((seat ? 1.84 : 1.32) + 0.16 * offsetX)
    const point = (i: number, t: number, b: number, shade: number) => {
      const u = (i === 1 || i === 2 ? 1 : -1) * (w / 2 - b),
        v = (i > 1 ? 1 : -1) * (d / 2 - b)
      const k = positions.length / 3
      positions.push(x + u * c - v * s, t, z + u * s + v * c)
      uv.push(offsetX + (u + 0.31 * t) / 2.2, offsetY + (v + 0.78 * t) / 2.2)
      colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
      return k
    }
    const face = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
    const top = [0, 1, 2, 3].map((i) => point(i, y + h, bevel, 1))
    face(top[0], top[3], top[2], top[1])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(
        point(i, y + h, bevel, 1),
        point(j, y + h, bevel, 1),
        point(j, y + h - bevel, 0, 0.82),
        point(i, y + h - bevel, 0, 0.82),
      )
      face(
        point(i, y + h - bevel, 0, 0.85),
        point(j, y + h - bevel, 0, 0.85),
        point(j, y, 0, 0.52),
        point(i, y, 0, 0.52),
      )
    }
    if (seat) face(point(0, y, 0, 0.55), point(1, y, 0, 0.55), point(2, y, 0, 0.55), point(3, y, 0, 0.55))
  }
  for (const line of lakeSteps) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', line)
    const length = path.getTotalLength(),
      n = Math.round(length / 0.553)
    for (let i = 0; i < n; i++) {
      const t = (length * (i + 0.5)) / n
      const a = path.getPointAtLength(t - 0.16),
        b = path.getPointAtLength(t + 0.16)
      const pt = path.getPointAtLength(t)
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      for (const side of [-1, 1]) {
        const shift = side * (0.331 + 0.009 * Math.sin(15 * i))
        slab(
          pt.x - Math.sin(angle) * shift,
          pt.y + Math.cos(angle) * shift,
          angle + 0.024 * Math.cos(i * 9 + side),
          0.323 + 0.016 * Math.sin(5 * i),
          0.575,
          -0.026,
          0.066 + 0.003 * Math.sin(i * 16),
        )
      }
    }
  }
  for (const { x, z, w, d, h, yaw } of lakeSeats) {
    slab(x, z, -yaw, w, d, h - 0.095, 0.095, true)
    for (const sign of [-1, 1]) {
      const u = x + sign * 0.56 * Math.cos(yaw),
        v = z - sign * 0.56 * Math.sin(yaw)
      slab(u, v, -yaw, 0.263, 0.405, -0.035, 0.081, true)
      slab(u, v, -yaw, 0.153, 0.325, 0.045, 0.31, true)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, vec, size] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ] as const)
    geo.setAttribute(name, new T.Float32BufferAttribute(vec, size))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(
    geo,
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      map: maps.render,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.18, 0.18),
      ...dryStone,
      envMapIntensity: 0.4,
    }),
  )
  mesh.name = 'lake-stone-walk'
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
