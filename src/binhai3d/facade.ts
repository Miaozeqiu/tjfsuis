import * as T from 'three'
import type { Model, XYZ, XZ } from './model'

// U runs to the right as seen from the street. Positive depth projects
// towards the viewer, even on the oblique faces of a courtyard.
export function facade(m: Model, x: number, z: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const pos = (u: number, d = 0): XZ => [x + c * u + s * d, z - s * u + c * d]
  function pt(u: number, y: number, d: number): XYZ {
    const [a, b] = pos(u, d)
    return [a, y, b]
  }
  function trim(
    u: number,
    y: number,
    d: number,
    w: number,
    h: number,
    depth: number,
    color: string,
    roll = 0,
    tilt = 0,
  ) {
    m.box(...pt(u, y, d), w, h, depth, color, yaw, roll, tilt)
  }
  function round(
    u: number,
    y: number,
    d: number,
    w: number,
    h: number,
    depth: number,
    color: string,
    roll = 0,
    tilt = 0,
  ) {
    m.round(...pt(u, y, d), w, h, depth, color, yaw, roll, tilt)
  }
  function rod(
    u: number,
    y: number,
    d: number,
    endU: number,
    endY: number,
    thickness: number,
    color: string,
  ) {
    const run = endU - u,
      rise = endY - y
    trim(
      (u + endU) / 2,
      (y + endY) / 2,
      d,
      Math.hypot(run, rise) + thickness * 0.45,
      thickness,
      thickness,
      color,
      Math.atan2(rise, run),
    )
  }
  return { pos, pt, trim, round, rod }
}

// A porcelain face on a raised rim. Text stays on its own plane so the
// existing Chinese place names remain sharp at eye level.
export function plaque(
  m: Model,
  x: number,
  y: number,
  z: number,
  yaw: number,
  text: string,
  w: number,
  h: number,
  color: string,
  edge = '#c99555',
) {
  const { pt, round } = facade(m, x, z, yaw)
  const lip = h * 0.098
  round(0, y, 0, w, h, lip * 2.46, edge)
  round(0, y, lip, w - lip * 1.42, h - lip * 1.39, lip * 1.86, color)
  for (const sign of [-1, 1])
    m.oval(
      ...pt(sign * (w * 0.5 - lip * 2.55), y, lip * 1.99),
      lip * 0.44,
      lip * 0.44,
      lip * 0.39,
      edge,
      true,
      yaw,
    )
  m.sign(...pt(0, y, lip * 2.05), text, w - lip * 7.5, h * 0.741, yaw, '', '#fff2ce')
}

// Revolve a sequence of (radius, height) points for porcelain and enamel
// fittings. Profiles can turn back over the rim to show a hollow lip.
export function pottery(
  m: Model,
  x: number,
  y: number,
  z: number,
  profile: [number, number][],
  color: string,
) {
  const geometry = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    48,
  )
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  m.scene.add(mesh)
}

// A shallow canopy over an existing lintel. The sloping panels meet at
// the ridge and carry the contrast trim all the way to the eaves.
export function porchGable(
  m: Model,
  x: number,
  y: number,
  front: number,
  width: number,
  depth: number,
  rise: number,
  tint: string,
  trim: string,
) {
  const half = width / 2,
    length = Math.hypot(half, rise)
  for (const z of [front, front - depth]) {
    const peak: XYZ = [x, y + rise, z]
    m.quad('solid', [[x - half, y, z], [x + half, y, z], peak, peak], tint)
  }
  for (const side of [-1, 1]) {
    const u = x + (side * half) / 2,
      v = y + rise / 2
    const angle = -side * Math.atan2(rise, half)
    m.box(u, v, front - depth / 2, length + 0.062, 0.13, depth, tint, 0, angle)
    m.box(u, v, front + 0.013, length + 0.07, 0.148, 0.13, trim, 0, angle)
  }
}

// A continuous barrel vault. Build the raised ribs as short extruded
// strips in the same solid batch as the roof, rather than hundreds of boxes.
export function vault(
  m: Model,
  x: number,
  y: number,
  z: number,
  yaw: number,
  width: number,
  rise: number,
  depth: number,
  bays: number,
  skin: string,
  edge: string,
  glass: string,
  flatten = 0,
  ribScale = 1,
) {
  const { pt } = facade(m, x, z, yaw)
  const count = 28
  const r = width / 2
  const sample = (i: number, d: number, lip = 0): XYZ => {
    const a = (i / count - 0.5) * Math.PI
    const u = Math.sin(a)
    return pt((r + lip) * u, y + (rise + lip) * ((1 - flatten) * Math.cos(a) + flatten * (1 - u * u)), d)
  }
  const span = depth / 2
  const rib = (at: number, w: number, t: number, tint: string) => {
    for (let i = 0; i < count; i++) {
      const a = at - w / 2,
        b = at + w / 2
      m.quad('solid', [sample(i, a, t), sample(i, b, t), sample(i + 1, b, t), sample(i + 1, a, t)], tint)
      for (const d of [a, b]) {
        m.quad(
          'solid',
          [sample(i, d, -0.09), sample(i + 1, d, -0.09), sample(i + 1, d, t), sample(i, d, t)],
          tint,
        )
      }
    }
  }
  for (let i = 0; i < count; i++) {
    m.quad('solid', [sample(i, -span), sample(i, span), sample(i + 1, span), sample(i + 1, -span)], skin)
    for (const d of [-span, span]) {
      const a = sample(i, d),
        b = sample(i + 1, d)
      m.quad('solid', [[a[0], y, a[2]], [b[0], y, b[2]], b, a], glass)
    }
  }
  for (let j = 0; j <= bays; j++) {
    const end = j === 0 || j === bays
    rib(depth * (j / bays - 0.5), (end ? 0.66 : 0.32) * ribScale, (end ? 0.43 : 0.22) * ribScale, edge)
  }
}
