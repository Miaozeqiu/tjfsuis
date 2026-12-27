import * as T from 'three'
import { Parts, type Point } from '../kitGeometry'

const steel = 0x595c5a,
  iron = 0x292b2d,
  black = 0x101417,
  dark = 0x393b3a
const brass = 0x92774a,
  edge = 0x898982,
  tan = 0x736142
const { sin, cos, PI } = Math

function cable(part: Parts, colour: number, points: Point[], r: number) {
  const route = new T.CatmullRomCurve3(points.map(([x, y, d]) => new T.Vector3(x, y, -d)))
  part.add(new T.TubeGeometry(route, 26, r, 7, false), colour)
}

// The lamp and rail switch share the same batches as the rest of the
// receiver. The cable follows the side of the handguard, clear of the grip.
export function scout(m: Parts, p: Parts) {
  const x = -4.066,
    y = 0.877
  m.box(iron, -3.03, 0.51, 32.93, 0.694, 2.21, 5.77, 0.095)
  m.box(tan, -3.266, 0.12, 33.164, 0.431, 1.52, 5.49, 0.047)
  m.box(black, -2.968, -0.404, 33.07, 0.525, 0.349, 5.52, 0.052)
  for (const d of [31.05, 35.64]) {
    m.pin(steel, -3.52, -0.176, d, 0.379, 0.269, 12)
    m.pin(black, -3.667, -0.176, d, 0.211, 0.044, 6)
  }
  m.barrel(iron, x, y, 33.415, 1.021, 10.746, 1.122, 32)
  m.barrel(tan, x, y, 33.51, 1.067, 6.602, 1.16, 32)
  for (const d of [28.05, 29.395, 36.767, 38.04]) m.barrel(dark, x, y, d, 1.174, 0.257, 1.174, 32)
  m.barrel(iron, x, y, 38.63, 1.19, 1.04, 1.436, 32)
  m.barrel(tan, x, y, 40.296, 1.409, 2.637, 1.435, 32)
  for (let i = 0; i < 27; i++) {
    const a = (i * 2 * PI) / 27
    m.box(0x594c36, x + 1.432 * sin(a), y + 1.432 * cos(a), 40.185, 0.189, 0.094, 1.426, 0.026, [0, 0, -a])
  }
  for (const d of [39.161, 41.192, 41.73]) m.barrel(iron, x, y, d, 1.456, 0.135, 1.456, 32)
  m.barrel(dark, x, y, 41.61, 1.424, 0.662, 1.415, 32)
  m.barrel(steel, x, y, 41.965, 1.153, 0.061, 1.153, 32)
  m.barrel(0x535f67, x, y, 42.018, 1.092, 0.068, 1.092, 32)
  p.barrel(black, x, y, 28.283, 1.196, 2.307, 1.213, 24)
  m.barrel(0x5c523d, x, y, 28.547, 1.212, 1.242, 1.219, 16)
  p.barrel(dark, x, y, 27.096, 0.984, 0.38, 0.978, 24)
  p.barrel(black, x, y, 26.711, 0.416, 0.822, 0.524, 16)
  p.barrel(iron, x, y, 26.262, 0.349, 0.22, 0.349)
  cable(
    p,
    0x252624,
    [
      [x, y, 26.41],
      [x - 0.191, y + 0.252, 25.52],
      [-4.039, 1.88, 24.478],
      [-3.45, 3.66, 24.716],
      [-2.106, 4.385, 25.021],
      [-1.394, 4.524, 24.98],
      [-0.183, 4.485, 24.72],
      [0.076, 4.162, 24.24],
      [0.076, 4.162, 23.08],
    ],
    0.168,
  )
  m.box(iron, 0, 3.587, 19.264, 2.394, 0.599, 8.255, 0.153)
  m.box(0x544a38, 0, 3.865, 19.272, 2.28, 0.207, 7.994, 0.091)
  p.box(black, 0, 3.999, 19.21, 1.736, 0.269, 6.805, 0.132)
  for (const d of [17.718, 20.657]) {
    p.box(0x33322d, 0, 4.162, d, 1.455, 0.235, 2.783, 0.116)
    for (let j = -3; j <= 3; j++) p.box(0x544f40, 0, 4.282, d + 0.315 * j, 1.201, 0.081, 0.092, 0.013)
  }
  m.barrel(iron, 0.068, 4.105, 23.348, 0.288, 0.784)
  for (const d of [15.81, 22.79]) {
    m.pin(black, -1.194, 3.64, d, 0.236, 0.108, 16)
    m.pin(steel, -1.262, 3.64, d, 0.157, 0.05, 6)
  }
  // Witness marks on the takedown pins and a raised catch.
  m.box(dark, -1.232, -1.669, 5.074, 0.312, 0.44, 2.817, 0.099)
  m.pin(iron, -1.474, -1.664, 5.99, 0.337, 0.22)
  m.pin(edge, -1.594, -1.664, 5.99, 0.183, 0.036, 6)
  m.box(0x9c8960, -1.617, -1.438, 5.99, 0.022, 0.252, 0.037, 0)
  for (let j = 0; j < 9; j++) m.box(steel, -1.402, -1.659, 3.988 + j * 0.148, 0.111, 0.324, 0.078, 0.021)
}

// Tall metal hood with a rubber control cluster, recessed adjusters,
// knurled cap and a narrow brass index on the compact's open reflex sight.
export function reflex(m: Parts, p: Parts) {
  p.box(black, 0, 4.543, -6.037, 2.126, 1.139, 0.276, 0.128)
  p.box(0x242628, 0, 4.559, -6.177, 1.987, 1.021, 0.115, 0.056)
  for (const s of [-1, 1]) {
    m.barrel(black, s * 1.327, 4.529, -5.776, 0.293, 0.239, 0.286, 20)
    m.barrel(steel, s * 1.327, 4.529, -5.911, 0.215, 0.054, 0.204, 16)
    m.barrel(black, s * 1.327, 4.529, -5.961, 0.11, 0.067, 0.11, 6)
    p.box(iron, s * 0.477, 4.555, -6.268, 0.832, 0.824, 0.152, 0.071)
    p.box(0x8b8d7d, s * 0.477, 4.555, -6.357, 0.337, 0.045, 0.028, 0.008)
    if (s > 0) p.box(0x8b8d7d, s * 0.477, 4.555, -6.357, 0.046, 0.34, 0.028, 0.008)
    m.box(black, s * 1.589, 4.215, -4.39, 0.274, 0.39, 1.679, 0.083)
    for (let j = 0; j < 6; j++) m.box(steel, s * 1.739, 4.214, -3.771 - j * 0.251, 0.06, 0.304, 0.084, 0.019)
    m.pin(iron, s * 1.719, 5.689, -0.036, 0.462, 0.338, 24)
    m.pin(0x71726e, s * 1.902, 5.689, -0.036, 0.387, 0.046, 24)
    m.pin(iron, s * 1.937, 5.689, -0.036, 0.275, 0.036, 18)
    m.box(black, s * 1.969, 5.689, -0.036, 0.042, 0.109, 0.48, 0.017, [0.548, 0, 0])
    m.pin(black, s * 1.719, 4.488, -4.457, 0.294, 0.145, 16)
    m.pin(brass, s * 1.805, 4.488, -4.457, 0.155, 0.041, 6)
  }
  m.box(dark, 0, 8.026, -0.385, 1.062, 0.176, 1.379, 0.078)
  m.add(new T.CylinderGeometry(0.468, 0.518, 0.113, 24), black, 0, 8.143, -0.385)
  m.add(new T.CylinderGeometry(0.386, 0.398, 0.067, 24), steel, 0, 8.232, -0.385)
  m.box(iron, 0, 8.272, -0.385, 0.611, 0.04, 0.097, 0.019, [0, -0.733, 0])
  m.box(brass, 0, 8.093, -1.061, 0.099, 0.077, 0.062, 0.022)
  m.box(black, 0, 2.826, -11.996, 2.146, 0.36, 0.61, 0.074)
  for (const s of [-1, 1]) {
    m.box(iron, s * 0.837, 3.029, -11.936, 0.489, 0.629, 0.741, 0.126)
    m.barrel(0xd9d7b4, s * 0.816, 3.091, -12.347, 0.089, 0.065, 0.087, 16)
  }
}
