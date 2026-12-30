import * as T from 'three'
import type { XYZ } from '../binhai3d/model'
import { Parts } from '../binhai3d/vehicleParts'

const silver = '#adb4bb',
  milled = '#d5d9d9',
  well = '#303337',
  rubber = '#242628'
export const track = 0.766,
  axle = 1.343
export const wheelRadius = (utility: boolean) => (utility ? 0.354 : 0.331)

// The outside face is +X. Share the exact hub and rolling radius between
// the wheel wells, parked instances, contact shadows and sprung vehicle.
export function roadWheel(utility: boolean) {
  const shell = new Parts(),
    trim = new Parts()
  const r = wheelRadius(utility),
    w = utility ? 0.119 : 0.112
  const rim = utility ? 0.238 : 0.218
  const count = utility ? 5 : 10
  const tau = Math.PI * 2
  // Rolled shoulder, bead, dished barrel, rotor and hub.
  shell.lathe(
    'x',
    0,
    0,
    0,
    [
      [-w, rim, well],
      [-w, r - 0.052, rubber],
      [-w + 0.013, r - 0.016, '#202224'],
      [-w + 0.032, r, '#18191b'],
      [w - 0.032, r, '#18191b'],
      [w - 0.013, r - 0.016, '#1f2021'],
      [w, r - 0.054, rubber],
      [w - 0.004, rim, '#1e2023'],
    ],
    0.79,
    32,
    false,
  )
  shell.lathe(
    'x',
    0,
    0,
    0,
    [
      [-w, rim, well],
      [w - 0.002, rim + 0.003, '#535762'],
      [w + 0.004, rim, milled],
      [w + 0.004, rim - 0.01, silver],
      [w - 0.022, rim - 0.016, '#464c4e'],
      [-0.017, rim - 0.022, well],
      [-0.017, 0.001, '#121416'],
    ],
    0.33,
    32,
    false,
  )
  shell.lathe(
    'x',
    0,
    0,
    0,
    [
      [0.002, 0.153, well],
      [0.031, 0.157, '#686a6b'],
    ],
    0.57,
    24,
  )
  shell.lathe(
    'x',
    0,
    0,
    0,
    [
      [0.031, 0.062, '#5b5c60'],
      [0.071, 0.073, well],
      [0.095, 0.059, silver],
      [0.095, 0.027, silver],
      [0.098, 0.024, '#344252'],
    ],
    0.28,
    20,
  )
  for (let i = 0; i < count; i++) {
    for (const s of utility ? [1, -1] : [1]) {
      // The machined faces of the spokes twist into the deep rim.
      const a = (i * tau) / count
      const spoke = (r: number, x: number, half: number, delta: number): XYZ[] => {
        const angle = a + delta
        const c = Math.cos(angle),
          t = Math.sin(angle)
        const vertex = (u: number, v: number): XYZ => [x + v, r * c - u * t, r * t + u * c]
        return [
          vertex(-half, -0.032),
          vertex(half, -0.032),
          vertex(half * 0.88, -0.004),
          vertex(half * 0.7, 0),
          vertex(-half * 0.73, 0),
          vertex(-half, -0.004),
        ]
      }
      shell.loft(
        [
          { points: spoke(0.049, 0.091, 0.017, s * 0.1), tint: '#717981' },
          { points: spoke(0.103, w + 0.001, 0.013, s * 0.14), tint: silver },
          { points: spoke(rim - 0.007, w + 0.003, utility ? 0.018 : 0.013, s * 0.291), tint: milled },
        ],
        0.27,
        false,
      )
    }
  }
  for (const d of [-1, 0, 1]) {
    trim.add(
      new T.TorusGeometry(r - 0.0015, 0.0035, 4, 32).rotateY(Math.PI / 2).translate(d * 0.046, 0, 0),
      '#101215',
      0.78,
    )
    trim.add(
      new T.TorusGeometry(rim + 0.028 + d * 0.005, 0.0019, 4, 36).rotateY(Math.PI / 2).translate(w, 0, 0),
      '#2c2e30',
      0.65,
    )
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + Math.PI / 5
    trim.lathe(
      'x',
      0,
      0.044 * Math.cos(a),
      0.044 * Math.sin(a),
      [
        [0.093, 0.0096, well],
        [0.097, 0.0096, well],
        [0.1, 0.006, '#838990'],
      ],
      0.26,
      6,
    )
  }
  trim.add(new T.TorusGeometry(0.021, 0.0026, 4, 16).rotateY(Math.PI / 2).translate(0.1, 0, 0), milled, 0.22)
  const far = new Parts()
  far.lathe(
    'x',
    0,
    0,
    0,
    [
      [-w + 0.027, r, rubber],
      [w - 0.018, r, rubber],
      [w, rim, rubber],
      [w + 0.001, rim - 0.006, silver],
      [w - 0.006, rim - 0.039, '#7b848c'],
      [w - 0.013, 0.068, '#6e7379'],
      [w, 0.041, silver],
    ],
    0.54,
    16,
  )
  return { wheel: shell.geometry(), fittings: trim.geometry(), distant: far.geometry() }
}
