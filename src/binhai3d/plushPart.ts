import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pileRange } from './plushCoat'
const { max, exp } = Math
const { smoothstep } = T.MathUtils
const bell = (x: number) => exp(-x * x)

// A groom is a brush direction in joint space and a local length multiplier.
// The visible shells and the contact probes interpolate the same field
// through a joint bend.
type Groom = (point: T.Vector3, brush: T.Vector3) => number
export const faceGroom: Groom = (p, brush) => {
  const front = smoothstep(p.z, 0.01, 0.29)
  const cheek = front * bell((p.y + 0.107) / 0.195)
  const brow = front * smoothstep(p.y, 0.036, 0.29)
  const out = Math.tanh(11 * p.x)
  brush.set(out * (0.96 * cheek + 0.44 * brow), -1 + 0.77 * cheek + 1.55 * brow, -0.38 - 0.5 * brow)
  return 1 - 0.21 * smoothstep(p.z, 0.37, 0.545)
}

const combData = (count: number) => new T.BufferAttribute(new Int8Array(count * 4), 4, true)

export class Part {
  private pieces: T.BufferGeometry[] = []
  private seed = 39593
  private groom?: Groom
  constructor(groom?: Groom) {
    this.groom = groom
  }
  private rand() {
    return ((this.seed = Math.imul(this.seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  add(g: T.BufferGeometry, tone: string, x: number, y: number, z: number, rz = 0, rx = 0, ry = 0) {
    if (!g.hasAttribute('color')) {
      const color = new T.Color(tone)
      const data = new Float32Array(g.attributes.position!.count * 3)
      for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
      g.setAttribute('color', new T.BufferAttribute(data, 3))
    }
    if (!g.hasAttribute('plushSurface'))
      g.setAttribute(
        'plushSurface',
        new T.BufferAttribute(new Float32Array(g.attributes.position!.count), 1),
      )
    g.setAttribute('plushComb', combData(g.attributes.position!.count))
    g.deleteAttribute('uv')
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z)
    // Keep shared vertices through skinning, including the stitched pieces.
    this.pieces.push(g)
  }
  // Derive normals and grooming from the final welded surface so they
  // stay continuous through a bent elbow, hip or ear root.
  coat(shell: T.BufferGeometry, colors: T.BufferAttribute, y = 0) {
    shell.setAttribute('color', colors)
    shell.setAttribute('plushSurface', new T.BufferAttribute(new Float32Array(colors.count).fill(1), 1))
    shell.computeVertexNormals()
    this.add(shell, '#ffffff', 0, y, 0)
  }
  // Sculpt in unit-sphere coordinates. Fibre roots sample the finished
  // triangles, so mask colours and nap follow even the curved ear tips.
  form(
    tone: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    fur = 0,
    shape?: (p: T.Vector3, c: T.Color) => void,
    rz = 0,
    ry = 0,
    trim?: (p: T.Vector3) => number,
  ) {
    const n =
      fur < -2
        ? 56
        : fur > 8000
          ? 100
          : fur > 3000
            ? 52
            : fur > 1000
              ? 36
              : shape
                ? 24
                : fur
                  ? 18
                  : max(w, h, d) < 0.04
                    ? 10
                    : 14
    const m = fur > 18000 ? 106 : fur > 3000 ? 70 : n / 2 + 2
    const g = new T.SphereGeometry(1, n, m)
    const pos = g.attributes.position!,
      colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
    const p = new T.Vector3(),
      base = new T.Color(tone),
      color = new T.Color()
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
      color.copy(base)
      shape?.(p, color)
      pos.setXYZ(i, p.x * w, p.y * h, p.z * d)
      colors.setXYZ(i, color.r, color.g, color.b)
    }
    g.setAttribute('color', colors)
    g.setAttribute(
      'plushSurface',
      new T.BufferAttribute(new Float32Array(pos.count).fill(fur > 0 ? 1 : fur < 0 ? 1 - fur : 0), 1),
    )
    // Share normals at the two poles and the sphere's longitude seam.
    g.computeVertexNormals()
    const normals = g.attributes.normal!
    const sum = new T.Vector3()
    for (let row = 0; row <= m; row++) {
      const start = row * (n + 1),
        step = row === 0 || row === m ? 1 : n
      sum.setScalar(0)
      for (let col = 0; col <= n; col += step) sum.add(p.fromBufferAttribute(normals, start + col))
      sum.normalize()
      for (let col = 0; col <= n; col += step) normals.setXYZ(start + col, sum.x, sum.y, sum.z)
    }
    this.add(g, tone, x, y, z, rz, 0, ry)
    if (fur > 0) this.fibres(g, fur, trim)
  }
  fibres(g: T.BufferGeometry, density: number, trim?: (p: T.Vector3) => number) {
    const p = new T.Vector3()
    const pos = g.attributes.position!,
      colors = g.attributes.color!
    const comb = g.getAttribute('plushComb')
    const brush = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
      brush.set(0, -1, 0)
      const pile = (this.groom?.(p, brush) ?? 1) * (trim?.(p) ?? 1)
      brush.x += 0.083 * Math.sin(33 * p.z + 43 * p.x + 11 * p.y)
      brush.z += 0.073 * Math.sin(29 * p.x - 39 * p.z + 13 * p.y)
      brush.normalize()
      // Signed bytes store the unit brush and a pile length in [0, 1.6].
      comb.setXYZW(i, brush.x, brush.y, brush.z, Math.min(1, pile / pileRange))
    }
    // The floor solver needs skinned tip positions even when the actor
    // is off camera. Keep one unindexed point per probe. Neither the
    // colour pass nor the shadow pass should draw these as triangles.
    const count = Math.round(0.42 * density)
    const nap = new T.BufferGeometry()
    const tips = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const directions = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const pigment = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const surface = new T.BufferAttribute(new Float32Array(count).fill(1.1), 1)
    const fibreComb = combData(count)
    const normal = g.attributes.normal!,
      indices = g.index!
    const v = new T.Vector3(),
      t = new T.Vector3(),
      tip = new T.Vector3(),
      tipNormal = new T.Vector3(),
      N = new T.Vector3(),
      C = new T.Vector3()
    // Stratify by actual surface area so the neck, toes and temples have
    // comparable coverage, even after the muzzle has been pushed forward.
    const faces = new Float32Array(indices.count / 3)
    let area = 0
    for (let k = 0; k < indices.count; k += 3) {
      p.fromBufferAttribute(pos, indices.getX(k))
      v.fromBufferAttribute(pos, indices.getX(k + 1)).sub(p)
      t.fromBufferAttribute(pos, indices.getX(k + 2)).sub(p)
      area += v.cross(t).length()
      faces[k / 3] = area
    }
    let k = 0
    for (let j = 0; j < count; j++) {
      const sample = (area * (j + this.rand())) / count
      while (k < indices.count - 3 && faces[k / 3]! < sample) k += 3
      const a = Math.sqrt(this.rand()),
        b = this.rand() * a
      p.setScalar(0)
      N.setScalar(0)
      C.setScalar(0)
      brush.setScalar(0)
      let pile = 0
      for (let l = 0; l < 3; l++) {
        const i = indices.getX(k + l),
          weight = l === 0 ? 1 - a : l === 1 ? a - b : b
        p.addScaledVector(v.fromBufferAttribute(pos, i), weight)
        N.addScaledVector(v.fromBufferAttribute(normal, i), weight)
        C.addScaledVector(v.fromBufferAttribute(colors, i), weight)
        brush.addScaledVector(v.fromBufferAttribute(comb, i), weight)
        pile += weight * comb.getW(i) * pileRange
      }
      N.normalize()
      t.set(this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5)
        .cross(N)
        .normalize()
      C.multiplyScalar(0.96 + 0.08 * this.rand())
      const length = pile * (0.01 + this.rand() * 0.007)
      const fall = pile * (0.012 + this.rand() * 0.008)
      brush.normalize()
      tipNormal.copy(brush).addScaledVector(N, -N.dot(brush))
      tip
        .copy(p)
        .addScaledVector(N, length)
        .addScaledVector(tipNormal, fall)
        .addScaledVector(t, pile * 0.0018)
      tipNormal.multiplyScalar(0.067).add(N).normalize()
      tips.setXYZ(j, tip.x, tip.y, tip.z)
      directions.setXYZ(j, tipNormal.x, tipNormal.y, tipNormal.z)
      pigment.setXYZ(j, C.x, C.y, C.z)
      fibreComb.setXYZW(j, brush.x, brush.y, brush.z, pile / pileRange)
    }
    nap.setAttribute('position', tips)
    nap.setAttribute('normal', directions)
    nap.setAttribute('color', pigment)
    nap.setAttribute('plushSurface', surface)
    nap.setAttribute('plushComb', fibreComb)
    nap.setIndex([])
    this.pieces.push(nap)
  }
  stitch(tone: string, r: number, ...line: [number, number, number][]) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(line.map(([x, y, z]) => new T.Vector3(x, y, z))),
        line.length === 3 ? 6 : 12,
        r,
        6,
        false,
      ),
      tone,
      0,
      0,
      0,
    )
  }
  assemble(mat: T.Material) {
    const mesh = new T.Mesh(mergeGeometries(this.pieces), mat)
    mesh.receiveShadow = true
    return mesh
  }
}
