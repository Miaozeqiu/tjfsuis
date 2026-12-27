import * as T from 'three'
import { type Model, pi } from './model'
import { streetHeight } from './roads'
import { Parts, rectangle } from './vehicleParts'

const trim = '#25303d',
  tyre = '#24252f',
  silver = '#c4cfce',
  paint = '#ffffff'

// Static cars share two indexed meshes per campus, one tinted by the
// parking plan and one for all glass, tyres, lights and metal trim.
function saloonParts() {
  const body = new Parts(),
    fittings = new Parts()
  // Cross sections run from boot to bonnet. The lower edge follows the
  // arches and the upper edge rolls into each shoulder.
  body.loft(
    [
      [-2.217, 0.688, 0.793, 0.32],
      [-2.183, 0.813, 0.84, 0.25],
      [-2.07, 0.886, 0.899, 0.21],
      [-1.85, 0.923, 0.928, 0.197],
      [-1.752, 0.932, 0.935, 0.246],
      [-1.711, 0.932, 0.939, 0.487],
      [-1.588, 0.932, 0.94, 0.639],
      [-1.385, 0.932, 0.946, 0.711],
      [-1.183, 0.932, 0.948, 0.638],
      [-1.059, 0.929, 0.945, 0.485],
      [-1.02, 0.928, 0.94, 0.2],
      [0, 0.923, 0.926, 0.185],
      [1.02, 0.928, 0.91, 0.198],
      [1.059, 0.929, 0.908, 0.485],
      [1.183, 0.932, 0.899, 0.638],
      [1.385, 0.932, 0.887, 0.711],
      [1.588, 0.928, 0.878, 0.639],
      [1.711, 0.923, 0.87, 0.487],
      [1.752, 0.918, 0.861, 0.245],
      [1.87, 0.91, 0.841, 0.202],
      [2.07, 0.87, 0.793, 0.207],
      [2.176, 0.783, 0.734, 0.247],
      [2.216, 0.647, 0.695, 0.288],
    ].map(([z, w, y, base]) => ({
      tint: paint,
      points: [
        [w * 0.966, base, z],
        [w, base + 0.36 * (y - base), z],
        [w * 0.989, y - 0.11, z],
        [w * 0.947, y - 0.037, z],
        [w * 0.776, y - 0.009, z],
        [0, y, z],
        [-w * 0.776, y - 0.009, z],
        [-w * 0.947, y - 0.037, z],
        [-w * 0.989, y - 0.11, z],
        [-w, base + 0.36 * (y - base), z],
        [-w * 0.966, base, z],
      ],
    })),
    0,
  )
  fittings.box(0, 0.338, 0, 1.515, 0.37, 4.046, tyre)
  type Row = [number, number, number, number, string]
  function cuts(rows: Row[], offset = 0) {
    return rows.map(([y, w, rear, front, tint]) => ({
      tint,
      points: rectangle(w + offset * 2, front - rear + offset * 2, 0.193 + offset, 3, (x, v) => [
        x,
        y,
        (rear + front) * 0.5 - v,
      ]),
    }))
  }
  const glass: Row[] = [
    [0.853, 1.763, -1.698, 1.271, '#11182c'],
    [0.938, 1.743, -1.619, 1.176, '#1a3244'],
    [1.241, 1.58, -1.209, 0.748, '#385875'],
    [1.387, 1.448, -1.009, 0.511, '#6b909e'],
  ]
  fittings.loft(cuts(glass), 0)
  // Continue the glazing surface around the corners with painted pillars,
  // including the taper at the top and the wider foot of each pillar.
  const edge = cuts(glass, 0.009)
  for (let q = 0; q < 4; q++) {
    body.loft(
      edge.map(({ points }) => ({ points: points.slice(q * 4, q * 4 + 4), tint: paint })),
      0,
      false,
    )
  }
  body.loft(
    cuts([
      [1.354, 1.511, -1.064, 0.588, paint],
      [1.414, 1.474, -1.003, 0.509, paint],
      [1.479, 1.287, -0.816, 0.3, paint],
      [1.51, 1.073, -0.721, 0.136, paint],
    ]),
    0,
  )

  // Shallow lenses and mirror caps, with radiused ends in the face only.
  function lamp(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    col: string,
    angle = 0,
  ) {
    fittings.loft(
      [-0.5, 0.5].map((t) => ({
        tint: col,
        points: rectangle(w, h, r, 2, (u, v) => [
          x + u * Math.cos(angle) + t * d * Math.sin(angle),
          y + v,
          z - u * Math.sin(angle) + t * d * Math.cos(angle),
        ]),
      })),
      0,
    )
  }
  for (const s of [-1, 1]) {
    fittings.box(s * 0.805, 1.138, -0.225, 0.052, 0.485, 0.105, trim, 0, 0, 0, 0, s * 0.3)
    fittings.rod([s * 0.874, 0.931, -1.49], [s * 0.874, 0.917, 1.048], 0.015, silver, 0, 5)
    fittings.rod([s * 0.881, 0.975, 0.814], [s * 0.987, 1.031, 0.85], 0.027, trim, 0, 5)
    lamp(s * 0.977, 1.043, 0.854, 0.231, 0.125, 0.121, 0.053, trim)
    fittings.box(s * 0.986, 1.063, 0.917, 0.162, 0.023, 0.012, silver)
    fittings.box(s * 0.914, 0.231, 0, 0.049, 0.077, 2.059, trim)
    lamp(s * 0.635, 0.596, 2.145, 0.413, 0.163, 0.138, 0.065, trim, s * 0.311)
    lamp(s * 0.646, 0.609, 2.216, 0.35, 0.088, 0.034, 0.04, '#fff4d3', s * 0.311)
    lamp(s * 0.614, 0.69, -2.174, 0.488, 0.16, 0.113, 0.059, '#a82930', -s * 0.196)
    fittings.box(s * 0.616, 0.697, -2.231, 0.338, 0.037, 0.019, '#ff8a67', 0, 0, 0, -s * 0.196)
    fittings.rod([s * 0.927, 0.245, -0.227], [s * 0.931, 0.898, -0.227], 0.006, trim, 0, 4)
    for (const axle of [-1, 1]) {
      const z = axle * 1.385
      const profile: [number, number, string][] = [
        [0.736, 0.315, tyre],
        [0.904, 0.35, tyre],
        [0.959, 0.317, tyre],
        [0.965, 0.235, tyre],
        [0.977, 0.224, silver],
        [0.979, 0.199, silver],
        [0.973, 0.181, trim],
      ]
      if (s < 0) profile.reverse().forEach((row) => (row[0] *= -1))
      fittings.lathe('x', 0, 0.343, z, profile, 0, 16)
      for (let i = 0; i < 3; i++)
        fittings.box(s * 0.983, 0.343, z, 0.021, 0.407, 0.042, silver, 0, 0, 0.12 + (pi * i) / 3)
      fittings.rod([0.99 * s, 0.343, z], [1.006 * s, 0.343, z], 0.065, '#66768a', 0, 8)
      fittings.box(s * 0.928, 0.794, axle * 0.53 - 0.411, 0.028, 0.035, 0.184, silver)
    }
  }
  lamp(0, 0.472, 2.197, 0.85, 0.3, 0.078, 0.094, trim)
  fittings.box(0, 0.718, -2.221, 0.55, 0.024, 0.028, silver)
  fittings.box(0, 0.505, -2.217, 0.564, 0.253, 0.074, trim)
  body.box(0, 0.866, -2.144, 1.33, 0.04, 0.105, paint, 0.018)
  fittings.box(0, 0.576, 2.238, 0.731, 0.028, 0.022, silver)
  for (const s of [-1, 1]) {
    lamp(0, 0.489 - s * 0.038, s * 2.25, 0.492, 0.157, 0.049, 0.026, '#365987')
    fittings.box(0, 0.276, s * 2.147, 1.42, 0.081, 0.15, trim)
  }
  return [body.geometry(), fittings.geometry()]
}

export function saloon(
  m: Model,
  x: number,
  z: number,
  color: string,
  flip: boolean,
  across = false,
  level = streetHeight,
) {
  const yaw = (across ? pi / 2 : 0) + (flip ? pi : 0)
  m.obstacles.push({ x, z, w: across ? 4.56 : 1.88, d: across ? 1.88 : 4.56, h: 1.52 })
  if (m.finishMaps?.car) return m.finishMaps.car(x, z, color, yaw)
  displayCar(m, x, z, color, yaw, level)
}

// Street scenery can use the same shape without creating a walk obstacle.
// Sample the axle positions so the wheels sit on the local paved surface.
export function displayCar(m: Model, x: number, z: number, color: string, yaw: number, level = streetHeight) {
  const keys = ['saloon-body', 'saloon-trim']
  if (!m.geometries.has(keys[0])) {
    saloonParts().forEach((geo, i) => {
      geo.deleteAttribute('gloss')
      m.geometries.set(keys[i], { geo, cast: true, transforms: [], colors: [] })
    })
  }
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const at = (u: number, v: number) => level(x + u * c + v * s, z - u * s + v * c)
  const lf = at(-0.881, 1.385),
    rf = at(0.881, 1.385),
    lr = at(-0.881, -1.385),
    rr = at(0.881, -1.385)
  const pitch = Math.atan((lr + rr - lf - rf) / (4 * 1.385))
  const bank = Math.atan((rf + rr - lf - lr) / (4 * 0.881))
  const pose = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, bank, 'YXZ'))
  pose.setPosition(x, (lf + rf + lr + rr) / 4, z)
  for (const [i, key] of keys.entries()) {
    const batch = m.geometries.get(key)!
    batch.transforms.push(pose)
    batch.colors.push(new T.Color(i === 0 ? color : paint))
  }
}
