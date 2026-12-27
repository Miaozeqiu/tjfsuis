import * as T from 'three'

// Match the side and top outlines of a prop to the grip used by the
// animation. Exporters can choose any of the three axes as the long axis.
// Use occupied sections rather than vertex counts so a bevel with many
// triangles doesn't outweigh the entire body.
const sections = 48
type Axis = 0 | 1 | 2
const axes: Axis[] = [0, 1, 2]
const median = (a: number[]) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)]!

export function profile(scene: T.Object3D, target?: 'blade' | 'gun') {
  scene.updateWorldMatrix(true, true)
  const p = new T.Vector3()
  const box = new T.Box3()
  const chunks: Float32Array[] = []
  scene.traverseVisible(o => {
    if (!(o instanceof T.Mesh) || !o.geometry.attributes.position) return
    const count = o.geometry.attributes.position.count
    const xyz = new Float32Array(3 * count)
    chunks.push(xyz)
    for (let i = 0; i < count; i++) {
      o.getVertexPosition(i, p)
      p.applyMatrix4(o.matrixWorld)
      box.expandByPoint(p)
      p.toArray(xyz, 3 * i)
    }
  })
  const size = box.getSize(p).toArray()
  const centre = box.getCenter(p).toArray()
  const order = [...axes].sort((a, b) => size[a] - size[b])
  const main: Axis = target ? (target === 'blade' ? 1 : 2) : order[2]!
  const up: Axis = target ? (target === 'blade' ? 2 : 1) : order[1]!
  const side: Axis = target ? 0 : order[0]!
  const length = size[main]
  if (!size.every(Number.isFinite) || length < 1e-7 || size[up] < 1e-8) throw Error('模型没有可用的立体轮廓')
  const rows = Array.from({ length: sections }, () => ({
    lo: Infinity,
    hi: -Infinity,
    left: Infinity,
    right: -Infinity,
  }))
  for (const xyz of chunks) {
    for (let i = 0; i < xyz.length; i += 3) {
      const d = (xyz[i + main]! - centre[main]) / length + 0.5
      const r = rows[Math.min(sections - 1, Math.max(0, Math.floor(d * sections)))]!
      const h = xyz[i + up]!,
        x = xyz[i + side]!
      r.lo = Math.min(r.lo, h)
      r.hi = Math.max(r.hi, h)
      r.left = Math.min(r.left, x)
      r.right = Math.max(r.right, x)
    }
  }
  // On a long, flat polygon the end vertices can be many bins apart.
  for (let i = 1; i < rows.length - 1; i++) {
    if (isFinite(rows[i]!.hi)) continue
    let j = i + 1
    while (j < rows.length - 1 && !isFinite(rows[j]!.hi)) j++
    const a = rows[i - 1]!,
      b = rows[j]!
    for (const k of ['lo', 'hi', 'left', 'right'] as const)
      rows[i]![k] = T.MathUtils.lerp(a[k], b[k], 1 / (j - i + 1))
  }
  return { main, up, side, centre, rows, length }
}

export function matchOutline(a: ReturnType<typeof profile>, target: T.Object3D, blade: boolean) {
  const b = profile(target, blade ? 'blade' : 'gun')
  const scale = b.length / a.length
  let best = Infinity
  const result = new T.Matrix4()
  for (const along of [1, -1])
    for (const upright of [1, -1]) {
      const h: number[] = [],
        widths: number[] = [],
        mid: number[] = []
      for (let i = 0; i < sections; i++) {
        const s = a.rows[along === 1 ? i : sections - i - 1]!,
          t = b.rows[i]!
        h.push(t.hi - scale * (upright === 1 ? s.hi : -s.lo), t.lo - scale * (upright === 1 ? s.lo : -s.hi))
        widths.push(Math.abs(t.right - t.left - scale * (s.right - s.left)))
        mid.push((s.left + s.right) / 2)
      }
      const shift = median(h)
      const error = h.reduce((cost, v) => cost + Math.abs(v - shift), 0) + widths.reduce((x, y) => x + y, 0)
      if (error >= best) continue
      best = error
      const basis = axes.map(() => new T.Vector3())
      basis[a.main]!.setComponent(b.main, along)
      basis[a.up]!.setComponent(b.up, upright)
      basis[a.side]!.setComponent(b.side, 1)
      const matrix = new T.Matrix4().makeBasis(basis[0]!, basis[1]!, basis[2]!)
      // Change orientation with a rotation. A reflection would invert normals.
      const transverse = matrix.determinant() < 0 ? -1 : 1
      basis[a.side]!.setComponent(b.side, transverse)
      result.makeBasis(basis[0]!, basis[1]!, basis[2]!).scale(new T.Vector3().setScalar(scale))
      const offset = new T.Vector3(-scale * transverse * median(mid), 0, 0)
      offset.setComponent(b.main, b.centre[b.main] - scale * along * a.centre[a.main])
      offset.setComponent(b.up, shift)
      result.setPosition(offset)
    }
  if (!isFinite(best)) throw Error('模型没有可用的轮廓')
  const centre = new T.Vector3().setComponent(b.main, b.centre[b.main])
  return { matrix: result, centre }
}

export const neutralFit = () => ({ size: 100, x: 0, y: 0, z: 0, flip: false, turn: 0 })
export type ModelFit = ReturnType<typeof neutralFit>

export function applyFit(node: T.Group, base: ReturnType<typeof matchOutline>, fit: ModelFit, blade: boolean) {
  // Scale about the palm. Flipping direction instead uses the middle of
  // the model so the corrected prop stays within reach.
  const palm = blade ? new T.Vector3(0, -6.2, 0) : new T.Vector3(0, -6, 3)
  const { centre } = base
  const rotation = new T.Matrix4().makeRotationAxis(
    blade ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1),
    (fit.turn * Math.PI) / 2,
  )
  if (fit.flip)
    rotation.multiply(blade ? new T.Matrix4().makeRotationZ(Math.PI) : new T.Matrix4().makeRotationY(Math.PI))
  const position = centre.clone().sub(centre.clone().applyMatrix4(rotation))
  rotation.setPosition(position)
  const scale = fit.size / 100
  const m = new T.Matrix4().makeScale(scale, scale, scale)
  m.setPosition(palm.multiplyScalar(1 - scale).add(new T.Vector3(fit.x, fit.y, fit.z)))
  node.matrix.multiplyMatrices(m, rotation).multiply(base.matrix)
  node.matrixAutoUpdate = false
  node.matrixWorldNeedsUpdate = true
}
