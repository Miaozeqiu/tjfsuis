import { Vector3 } from 'three'
import { type Model, type XYZ, pi } from './model'
import { facade, plaque, vault } from './facade'
import { doors } from './doors'

const red = '#b76150',
  cream = '#eedbc4',
  gold = '#d19855',
  fir = '#365967',
  mint = '#56847d'

// A20/B07. The barrel roof runs west to east. Pair each arch rib with
// its own buttress. The blue-green stripe runs all the way round the hall.
export function courtHall(m: Model) {
  const x = 75,
    z = -126
  m.round(x, 5.03, z, 66, 10.06, 46, red)
  vault(m, x, 10.07, z, -pi / 2, 46.73, 5.59, 67.03, 8, '#b65f4b', '#c78261', '#3c727e', 0.94)
  m.round(x, 15.66, z, 67.96, 0.71, 1.25, red)
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? 0 : pi
    const { pos, round, trim } = facade(m, x, z + 23 * side, yaw)
    m.wall(...pos(0, 0.035), 0, 65.82, 10, yaw, 'brick', red)
    round(0, 0.57, 0, 66.65, 1.23, 1.03, '#da9068')
    round(0, 3.52, 0, 66.51, 0.51, 0.91, fir)
    round(0, 9.72, 0.04, 67.3, 1.34, 2.11, cream)
    round(0, 10.36, 0.21, 68.08, 0.45, 2.31, red)
    for (let i = -4; i <= 4; i++) {
      const u = i * 8.21
      round(u, 4.95, 0.17, 1.36, 9.79, 1.54, cream)
      round(u, 0.89, 0.2, 1.69, 1.84, 1.84, fir)
      round(u, 8.84, 0.15, 1.86, 1.12, 1.91, '#f3c286')
      if (i === 4) continue
      const center = u + 4.105
      m.opening(...pos(center, 0.07), 4.26, 4.68, 4.13, yaw, 0, 3)
      trim(center, 7.07, 0.32, 4.75, 0.15, 0.28, fir)
    }
    // Keep the back wall finished as well as the side seen on the drive in.
    const endYaw = (side * pi) / 2
    const end = facade(m, x + side * 33, z, endYaw)
    end.round(0, 9.79, 0, 47.26, 1.08, 1.94, cream)
    for (let i = -5; i <= 5; i++) {
      const u = 3.77 * i
      const h = 4.53 * (1 - (u / 23) ** 2)
      end.trim(u, 10.2 + h / 2, 0.76, 0.23, h, 0.33, cream)
    }
    if (side === 1) {
      m.wall(...end.pos(0, 0.05), 0, 45.8, 9.24, endYaw, 'brick', red)
      end.round(0, 0.54, 0, 46, 1.23, 1.11, '#e79f75')
      end.round(0, 3.52, 0, 46, 0.51, 0.91, fir)
      for (let i = -3; i <= 3; i++) {
        m.opening(...end.pos(i * 6.3, 0.12), 4.38, 3.58, 3.96, endYaw, 0, 3)
      }
    }
  }
  // Low banks of skylights follow the actual roof pitch on both sides.
  for (const sign of [-1, 1]) {
    const tilt = sign * 0.214
    for (let i = -4; i < 4; i++) {
      const u = x + 8.38 * (i + 0.5)
      m.round(u, 14.62, z + sign * 10.56, 5.91, 0.54, 3.43, '#a54936', 0, 0, tilt)
      m.round(u, 14.81, z + sign * 10.63, 5.36, 0.36, 2.89, '#5a8890', 0, 0, tilt)
      m.box(u, 15, z + sign * 10.65, 0.19, 0.11, 2.75, cream, 0, 0, tilt)
    }
  }
}

export function tennisGallery(
  m: Model,
  face: number,
  back: number,
  z: number,
  half: number,
  piers: number[],
) {
  const yaw = -pi / 2
  const { pos, pt, trim, round } = facade(m, face, z, yaw)
  const recess = back - face,
    wing = 21 - half
  const depth = 42 - face
  round(0, 4.34, -(depth + recess) / 2, 42, 8.68, depth - recess, red)
  trim(0, 2.53, -recess + 0.05, half * 2, 5.05, 0.23, '#f5c18e')
  for (const side of [-1, 1]) {
    const u = side * (half + wing / 2)
    round(u, 4.42, -recess / 2, wing, 8.84, recess, red)
    m.wall(...pos(u, 0.04), 0, wing - 0.12, 8.74, yaw, 'brick', red)
    round(u, 0.53, 0.22, wing + 0.41, 1.09, 0.82, '#d88e65')
    round(u, 8.49, 0.24, wing + 0.66, 0.97, 1.21, cream)
    for (const j of [-1, 1]) {
      round(u + j * (wing / 2 - 0.26), 4.42, 0.16, 1.31, 8.7, 1.21, cream)
      const center = u + j * 2.52
      m.opening(...pos(center, 0.11), 1.73, 3.41, 5.36, yaw, 1.69, 2)
      trim(center, 4.99, 0.34, 3.48, 0.16, 0.31, fir)
    }
    m.opening(...pos(5.68 * side, 0.18 - recess), 1.21, 4.02, 2.64, yaw, 0, 3, 0.59)
    for (const offset of piers) {
      m.pole(...pt(offset * side, 2.37, -0.57), 0.375, 4.57, cream)
      for (const y of [0.52, 4.28]) {
        m.pole(...pt(offset * side, y, -0.57), 0.51, 0.71, fir)
        m.pole(...pt(offset * side, y + (y < 2 ? 0.38 : -0.38), -0.57), 0.49, 0.16, gold)
      }
    }
    const end = facade(m, (42 + face) / 2, z + 21 * side, side > 0 ? 0 : pi)
    end.round(0, 8.47, 0, depth + 0.44, 1, 1.26, cream)
    m.opening(...end.pos(0, 0.02), 1.74, 6.46, 5.33, side > 0 ? 0 : pi, 2.32, 3)
  }
  round(0, 6.65, -recess / 2, 2 * half + 0.3, 4.45, recess, red)
  round(0, 8.99, -depth / 2, 43.48, 0.91, depth + 1.66, fir)
  round(0, 9.44, -depth / 2, 43.41, 0.35, depth + 1.52, mint)
  round(0, 5.86, -0.04, 2 * half + 1.24, 2.97, 2.16, fir)
  round(0, 4.65, -0.02, 2 * half + 1.67, 0.54, 2.48, gold)
  plaque(m, ...pt(0, 6.37, 1.06), yaw, '网球馆', 10.94, 3.15, fir)
  trim(0, 0.056, -recess / 2 + 0.13, half * 2, 0.11, recess + 0.87, '#e2bc93')
  doors(m, back - 0.24, z, yaw, 4.55, 0.11, 3.61, 0.57)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++)
      round(
        side * (5.94 - k * 0.38),
        9.97 + k * 0.86,
        -2.14,
        4.27 - k * 0.5,
        0.69,
        1.32,
        k === 2 ? gold : cream,
        side * 0.09,
      )
  }
  m.pole(...pt(0, 9.78, -2.82), 2.52, 0.59, fir)
  m.pole(...pt(0, 10.07, -2.82), 2.29, 0.28, gold)
  tennisBall(m, pt(0, 11.91, -2.82), 2.56)
}

// Swing a single closed seam between the front and rear hemispheres.
// Its width is measured across the tangent, even at the tight bends.
function tennisBall(m: Model, center: XYZ, r: number) {
  m.oval(...center, r, r, r, '#dbe371', false, 0)
  const steps = 96
  const path = (i: number) => {
    const a = (2 * pi * i) / steps
    // The squared length of this curve is 1.5² at every angle.
    return new Vector3(
      -Math.SQRT2 * Math.cos(2 * a),
      Math.sin(a) + 0.5 * Math.sin(3 * a),
      Math.cos(a) - 0.5 * Math.cos(3 * a),
    ).multiplyScalar(1 / 1.5)
  }
  const strip = (i: number) => {
    const n = path(i)
    const cross = path(i + 1)
      .sub(path(i - 1))
      .cross(n)
      .normalize()
    return (side: number): XYZ => {
      const p = n
        .clone()
        .multiplyScalar(r + 0.026)
        .addScaledVector(cross, side * 0.128)
      return [center[0] + p.x, center[1] + p.y, center[2] + p.z]
    }
  }
  let prev = strip(0)
  for (let i = 1; i <= steps; i++) {
    const next = strip(i)
    m.quad('solid', [prev(-1), prev(1), next(1), next(-1)], '#fffde1')
    prev = next
  }
}
