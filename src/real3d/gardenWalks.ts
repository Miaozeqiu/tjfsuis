import * as T from 'three'
import { circles, walkRadius } from '../campus/entranceGarden'
import { dryStone } from './groundFinish'

// Four rings with stone setts laid radially rather than a rectangular
// paving texture stretched over the turn. Dark vertical arrises and
// short bevels catch the sun at grazing angles.
type Plan = [number, number]
export function gardenWalks(scene: T.Scene, maps: Record<string, T.Texture>) {
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    index: number[] = []
  const white = new T.Color('#ece5d4'),
    slate = new T.Color('#777977')
  let count = 0
  function stone(outline: Plan[], h: number, dark = false) {
    const tone = (dark ? slate : white).clone().multiplyScalar(1.35 + 0.163 * Math.sin(++count * 17.43))
    const u = outline.reduce((x, p) => x + p[0], 0) / 4,
      v = outline.reduce((z, p) => z + p[1], 0) / 4
    const point = ([x, z]: Plan, y: number, b: number, bevel: number) => {
      const t = pos.length / 3
      pos.push(x + (u - x) * bevel, y, z + (v - z) * bevel)
      uv.push(x / 3.17 + 0.18 * Math.sin(count * 9), z / 3.17 + 0.26 * Math.cos(count * 4))
      colors.push(tone.r * b, tone.g * b, tone.b * b)
      return t
    }
    const face = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d)
    const top = outline.map((p) => point(p, h, 1, 0.027))
    face(top[0], top[1], top[2], top[3])
    for (let i = 0; i < 4; i++) {
      const a = outline[i],
        b = outline[(i + 1) % 4]
      const p = point(a, h - 0.007, 0.74, 0),
        q = point(b, h - 0.007, 0.74, 0)
      face(point(a, h, 1, 0.027), p, q, point(b, h, 1, 0.027))
      face(p, point(a, -0.019, 0.33, 0), point(b, -0.019, 0.33, 0), q)
    }
  }
  function ring(x: number, z: number, r: number, span: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.012) * 2 * Math.PI) / n,
        b = ((i + 0.988) * 2 * Math.PI) / n
      const mark = (angle: number, d: number): Plan => [x + Math.cos(angle) * d, z + Math.sin(angle) * d]
      const w = span / 2
      for (const [lo, hi] of [
        [-w, -w + 0.154],
        [-w + 0.161, -0.003],
        [0.003, w - 0.161],
        [w - 0.154, w],
      ]) {
        stone(
          [mark(a, r + lo), mark(b, r + lo), mark(b, r + hi), mark(a, r + hi)],
          0.066,
          lo === -w || hi === w,
        )
      }
    }
  }
  function walk(x: number, z: number, horizontal: boolean, len: number, w: number) {
    const n = Math.ceil(len / 0.564)
    const mark = (a: number, d: number): Plan => (horizontal ? [x + a, z + d] : [x - d, z + a])
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.007) * len) / n,
        b = ((j + 0.993) * len) / n
      for (const [lo, hi] of [
        [-w, -w + 0.123],
        [-w + 0.131, -0.004],
        [0.004, w - 0.131],
        [w - 0.123, w],
      ]) {
        stone([mark(a, lo), mark(a, hi), mark(b, hi), mark(b, lo)], 0.044, lo === -w || hi === w)
      }
    }
  }
  for (const { x, z } of circles) {
    const s = Math.sign(x)
    ring(x, z, walkRadius, 1.44, 56)
    walk(x, 100.6, false, 19.29, 0.858)
    walk(x, 130.1, false, 18.32, 0.858)
    walk(s > 0 ? 8 : -44, z, true, s > 0 ? 13.91 : 11.91, 0.858)
    walk(s > 0 ? 32.09 : -21.91, z, true, s > 0 ? 11.91 : 13.91, 0.858)
    ring(41 * s, 76, 3.23, 1.19, 44)
    walk(41 * s, 40.5, false, 31.93, 0.929)
    walk(s > 0 ? 34.74 : -47.26, 76, true, 2.68, 0.721)
    walk(s > 0 ? 44.58 : -37.42, 76, true, 2.68, 0.721)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const mesh = new T.Mesh(
    g,
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      map: maps.slab,
      normalMap: maps.pavingNormal,
      normalScale: new T.Vector2(0.115, 0.115),
      ...dryStone,
      envMapIntensity: 0.38,
    }),
  )
  mesh.name = 'garden-stone-walks'
  mesh.receiveShadow = true
  scene.add(mesh)
}
