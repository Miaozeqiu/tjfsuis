import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]
export type Profile = [number, number][]
const up = new T.Vector3(0, 1, 0)
const halfPi = Math.PI * 0.5

// Art coordinates for the view rig. Positive depth runs towards the
// muzzle, i.e. down the camera's negative Z axis. Batch each rigid part
// by finish so small bevels, fasteners and seams don't add draw calls.
export class Parts {
  private shapes: T.BufferGeometry[] = []

  add(geo: T.BufferGeometry, tint: number, x = 0, y = 0, depth = 0, rotation?: Point) {
    if (rotation) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
    geo.translate(x, y, -depth)
    const g = geo.index ? geo.toNonIndexed() : geo
    const rgb = new T.Color(tint)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.shapes.push(g)
  }

  box(
    color: number,
    x: number,
    y: number,
    depth: number,
    w: number,
    h: number,
    l: number,
    bevel = 0.08,
    rotation?: Point,
  ) {
    this.add(
      bevel ? new RoundedBoxGeometry(w, h, l, 1, bevel) : new T.BoxGeometry(w, h, l),
      color,
      x,
      y,
      depth,
      rotation,
    )
  }

  oval(color: number, x: number, y: number, depth: number, w: number, h: number, l: number, rotation?: Point) {
    this.add(new T.SphereGeometry(1, 12, 9).scale(w, h, l), color, x, y, depth, rotation)
  }

  barrel(color: number, x: number, y: number, depth: number, r: number, length: number, front = r, segments = 24) {
    this.add(new T.CylinderGeometry(front, r, length, segments), color, x, y, depth, [-halfPi, 0, 0])
  }

  pin(color: number, x: number, y: number, depth: number, r: number, length: number, sides = 16) {
    this.add(new T.CylinderGeometry(r, r, length, sides), color, x, y, depth, [0, 0, halfPi])
  }

  strut(color: number, a: Point, b: Point, radius: number, end = radius, sides = 12) {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], a[2] - b[2])
    const g = new T.CylinderGeometry(end, radius, v.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize()))
    this.add(g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  }

  // Extrude a side silhouette, optionally with a real open cutout.
  side(color: number, x: number, width: number, profile: Profile, bevel = 0.1, cutout?: Profile) {
    const path = (points: Profile) => points.map(([u, y]) => new T.Vector2(u, y))
    const shape = new T.Shape(path(profile))
    if (cutout) shape.holes.push(new T.Path(path(cutout)))
    const geo = extrude(shape, width, bevel)
    geo.rotateY(halfPi)
    this.add(geo, color, x)
  }

  ring(color: number, y: number, depth: number, inner: number, outer: number, length: number, bevel = 0.04) {
    const shape = new T.Shape()
    shape.absarc(0, 0, outer, 0, Math.PI * 2, false)
    const hole = new T.Path()
    hole.absarc(0, 0, inner, 0, Math.PI * 2, true)
    shape.holes.push(hole)
    this.add(extrude(shape, length, bevel), color, 0, y, depth)
  }

  mesh(finish: T.Material) {
    const geometry = mergeGeometries(this.shapes)
    this.shapes.length = 0
    return new T.Mesh(geometry, finish)
  }
}

export function extrude(shape: T.Shape, depth: number, radius: number) {
  return new T.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 16,
    bevelEnabled: !!radius,
    bevelSize: radius,
    bevelThickness: radius,
    bevelSegments: 2,
  }).translate(0, 0, -0.5 * depth)
}
