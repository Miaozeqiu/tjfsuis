import * as T from 'three'
import type { Model } from '../binhai3d/model'
import { circles, walkRadius } from '../campus/entranceGarden'
import { gardenWalks } from './gardenWalks'
import { displays } from './displays'

// A16. The walk encircles a single planting bed. Each lobe bends away
// from a spoke and returns to the ring. Shorten two lobes at the diagonals.
function lobes(m: Model, x: number, z: number) {
  const R = walkRadius
  // Rasterize a circular obstacle one metre at a time. Square corners
  // here would close the narrow paved ring to the integer route grid.
  for (let j = -3; j <= 3; j++) {
    const half = Math.sqrt(3.29 ** 2 - j * j)
    m.obstacles.push({ x, z: z + j, w: 2 * half, d: 0.88, h: 0.67 })
  }
  function run(a: T.Vector3, b: T.Vector3, width: number, height: number, solid: boolean) {
    const yaw = Math.atan2(b.x - a.x, b.z - a.z)
    const u = (a.x + b.x) / 2,
      v = (a.z + b.z) / 2
    const length = a.distanceTo(b)
    m.finishMaps!.hedge!(u, v, width, height, length, yaw, true)
    if (solid) m.obstacles.push({ x: u, z: v, w: width, d: length, h: height, yaw })
  }
  for (let i = 0; i < 32; i++) {
    const p = (j: number) =>
      new T.Vector3(
        x + (R - 1.33) * Math.cos((j * Math.PI) / 16),
        0,
        z + (R - 1.33) * Math.sin((j * Math.PI) / 16),
      )
    run(p(i), p(i + 1), 0.829, 0.641, false)
  }
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) {
      const short = dz > 0 && dx * x > 0
      const points = [
        [1.63, 5.98],
        [4.37, 4.47],
        [5.96, 1.65],
        [8.72, 1.67],
        short ? [9.45, 3.22] : [10.92, 3.83],
        short ? [7.14, 7.23] : [9.44, 8.13],
        short ? [4.43, 9.51] : [5.78, 10.76],
        [2.16, 9.86],
        [1.58, 8.07],
      ]
      const spline = new T.CatmullRomCurve3(
        points.map(([u, v]) => new T.Vector3(x + u * dx, 0, z + v * dz)),
        true,
      )
      const loop = spline.getSpacedPoints(38)
      for (let j = 0; j < loop.length - 1; j++) run(loop[j], loop[j + 1], 0.893, 0.745, true)
      // Compact shrubs fill the beds behind the clipped lip. Explicit
      // rotations keep the random stream of the rest of the campus intact.
      for (let j = 0; j < 15; j++) {
        const phi = 2.39996 * j,
          r = Math.sqrt(j / 15)
        const u = (short ? 5.24 : 5.92) + Math.cos(phi) * r * (short ? 2.48 : 3.52)
        const v = (short ? 5.51 : 6.01) + Math.sin(phi) * r * 3.26
        if (Math.hypot(u, v) < 6.88) continue
        m.oval(
          x + dx * u,
          0.461,
          z + dz * v,
          1.39,
          0.485 + 0.143 * Math.sin(j * 2.9),
          1.21,
          j % 3 ? '#375625' : '#527031',
          true,
          phi,
        )
      }
    }
}

function border(m: Model, x: number, z: number, length: number, thickness: number, height: number) {
  m.finishMaps!.hedge!(x, z, length, height, thickness)
  m.obstacles.push({ x, z, w: length, d: thickness, h: height })
}

export function forecourt(m: Model, maps: Record<string, T.Texture>) {
  for (const { x, z } of circles) {
    lobes(m, x, z)
    const s = Math.sign(x)
    // A16, A17: two parallel bands frame the east-west crossing. Leave
    // the openings to the diagonal corners, central exit and cross paths.
    border(m, 18.28 * s, 101.19, 15.93, 1.18, 0.81)
    border(m, 38.53 * s, 101.19, 21.4, 1.18, 0.81)
    border(m, 17.49 * s, 156.22, 14.63, 1.21, 0.79)
    border(m, 25.41 * s, 87.04, 30.53, 1.09, 0.863)
    // A17: planted ends to the narrow gardens either side of the fountain.
    for (const end of [37.12, 44.88]) {
      border(m, s * end, 41.05, 5.95, 1.02, 0.75)
      if (s > 0) border(m, s * end, 82.1, 5.95, 1.02, 0.75)
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const a = ((j + 0.56) * Math.PI) / 12
        const u = 41 + sign * (4.39 * Math.sin(a) + 1.26)
        const v = 76 - 4.48 * Math.cos(a) - 1.17
        m.oval(s * u, 0.383, v, 0.953, 0.554, 0.917, '#365b2e', true, a)
        m.obstacles.push({ x: s * u, z: v, w: 1.47, d: 1.47, h: 0.83 })
      }
    }
  }
  gardenWalks(m.scene, maps)
  displays(m, maps)
}
