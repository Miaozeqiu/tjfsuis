import * as T from 'three'
import type { Model } from '../binhai3d/model'
import { Joinery } from './entrance'

// The shallow silver hipped roof overlaps the western service wing and
// projects over an open timber porch. The ribs terminate at the hip beams.
export function courtShelter(m: Model, x: number, z: number, w: number, d: number, h: number) {
  const east = x + w / 2 + 9.82,
    west = x - w / 2 - 0.31
  const north = z - d / 2 + 2.29,
    south = z + d / 2 + 2.37
  const mid = (north + south) / 2,
    eave = h + 0.72,
    ridge = eave + 2.36
  const metal = new Joinery(),
    timber = new Joinery()
  const a = new T.Vector3(east, eave, north),
    b = new T.Vector3(east, eave, south)
  const c = new T.Vector3(west, eave, south),
    e = new T.Vector3(west, eave, north)
  const r = new T.Vector3(east - 5.9, ridge, mid),
    l = new T.Vector3(west + 5.9, ridge, mid)
  const silver = '#bdc1bf',
    cap = '#8d8d81',
    wood = '#8f4327',
    trim = '#6f241d'
  function beam(p: T.Vector3, q: T.Vector3, width: number, depth: number, tint: string) {
    const axis = q.clone().sub(p)
    const size = axis.length()
    if (size < 0.01) return
    const box = new T.BoxGeometry(width, depth, size)
    box.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis.normalize()))
    const centre = p.clone().lerp(q, 0.5)
    metal.add(box, centre.x, centre.y, centre.z, tint)
  }
  function slope(p: T.Vector3, q: T.Vector3, end: T.Vector3, start: T.Vector3) {
    const length = p.distanceTo(q),
      count = Math.ceil(length / 0.352)
    const g = new T.BufferGeometry().setFromPoints([p, q, end, start])
    g.setIndex(end === start ? [0, 2, 1] : [0, 2, 1, 0, 3, 2])
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
    g.computeVertexNormals()
    metal.add(g, 0, 0, 0, silver)
    const tangent = q.clone().sub(p).normalize()
    const slope = start.clone().sub(p)
    const inset = slope.dot(tangent)
    slope.addScaledVector(tangent, -inset)
    for (let j = 1; j < count; j++) {
      const t = j / count,
        u = Math.min(1, (Math.min(t, 1 - t) * length) / inset)
      const base = p.clone().lerp(q, t)
      beam(base, base.clone().addScaledVector(slope, u), 0.044, 0.045, '#9eaaa9')
    }
    beam(p, start, 0.115, 0.12, cap)
    beam(p, q, 0.083, 0.099, '#c3b9a8')
    timber.box(
      (p.x + q.x) / 2,
      eave - 0.139,
      (p.z + q.z) / 2,
      Math.abs(p.x - q.x) + 0.1,
      0.201,
      Math.abs(p.z - q.z) + 0.1,
      trim,
    )
  }
  slope(a, b, r, r)
  slope(b, c, l, r)
  slope(c, e, l, l)
  slope(e, a, r, l)
  beam(l, r, 0.12, 0.15, cap)
  timber.box((east + west) / 2, eave - 0.315, mid, east - west - 0.67, 0.224, south - north - 0.64, wood)
  for (const px of [east - 1.36, x + w / 2 + 0.592])
    for (const v of [north + 1.39, mid, south - 1.39]) {
      timber.box(px, 2.31, v, 0.256, 4.62, 0.256, trim)
      timber.box(px, 0.24, v, 0.426, 0.48, 0.426, '#aea193')
      timber.box(px, 4.49, v, 0.46, 0.221, 0.46, wood)
      m.obstacles.push({ x: px, z: v, w: 0.43, d: 0.43, h: 4.65 })
    }
  metal.finish(
    m.scene,
    'west-court-standing-seam',
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.41,
      roughness: 0.49,
      side: T.DoubleSide,
    }),
  )
  timber.finish(
    m.scene,
    'west-court-portico',
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }),
  )
}
