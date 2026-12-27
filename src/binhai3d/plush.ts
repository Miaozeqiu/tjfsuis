import * as T from 'three'
import { faceGroom, Part } from './plushPart'
import { corgi } from './nemo'
import { assembleStudent } from './plushBody'
import { earBase, earField, earWeight } from './plushEars'
import { plushShell, smoothMin } from './plushShell'

export type Friend = 'nemo' | 'bunny' | 'capy' | 'panda' | 'otter'
const { PI: pi, sin, exp, abs, max, hypot, sqrt } = Math
const { smoothstep } = T.MathUtils
const bell = (x: number) => exp(-x * x)
const patch = (x: number, y: number, width: number, height: number) => bell(x / width) * bell(y / height)
const shadow = (c: T.Color, amount: number) => {
  c.r *= 1 - amount * 0.79
  c.g *= 1 - amount
  c.b *= 1 - amount * 0.92
}

// Positive counts generate pile, zero is cloth. Negative values select
// leather and glass in the same skinned draw via plushSurface.
const leather = -4
const cornea = -5
export const names = { nemo: '尼莫', bunny: '垂耳兔', capy: '水豚', panda: '小熊猫', otter: '水獭' }
const palettes = {
  bunny: ['#efdbc4', '#f2e5d4'],
  capy: ['#be7d42', '#e5b779'],
  panda: ['#ce551d', '#eeddc2'],
  otter: ['#895136', '#f2d2a4'],
} as const

// The hip and shoulder pivots live inside the stuffing. All dimensions
// are local metres at unit scale, with the sole on y=0 and nose toward +z.
export function student(kind: Friend, mat: T.Material) {
  if (kind === 'nemo') return corgi(mat)
  const [coat, light] = palettes[kind]
  const bunny = kind === 'bunny',
    panda = kind === 'panda',
    capy = kind === 'capy',
    otter = kind === 'otter'
  const sock = '#503033'
  const cream = new T.Color(light),
    brown = new T.Color(sock)
  const headY = capy ? .779 : bunny ? .786 : panda ? .772 : .764
  const wide = capy ? .443 : bunny ? .408 : panda ? .437 : .432
  const high = capy ? .4 : bunny ? .41 : panda ? .395 : .383
  const deep = capy ? .425 : otter ? .391 : bunny ? .367 : .39
  const tuft = capy || otter ? new Part() : undefined
  const snout = new T.Vector3()
  function faceParts(species: Exclude<Friend, 'nemo'>) {
    const tangent = new T.Vector3()
    const head = new Part((p, brush) => {
      const length = faceGroom(p, brush)
      const ear = smoothstep(earWeight(species, p), 0, .68)
      if (!ear) return length
      if (bunny && p.x < 0) tangent.set(-p.y + .101, p.x + .525, -.038)
      else tangent.set(Math.sign(p.x) * (bunny ? .304 : .48), 1, -.066)
      brush.lerp(tangent.normalize(), ear)
      return T.MathUtils.lerp(length, bunny ? .665 : .87, ear)
    })
    const eyes = new Part()
    const ash = new T.Color('#ae7357')
    const honey = new T.Color('#ed8937')
    const saddle = new T.Color('#8d4e2d')
    const shadowFur = new T.Color(capy ? '#693820' : '#542422')
    const eye = capy ? .478 : otter ? .386 : panda ? .374 : .364
    const eyeY = capy ? .169 : bunny ? .146 : otter ? .123 : .157
    const mouth = capy ? -.41 : bunny ? -.452 : otter ? -.492 : -.48
    const lipWidth = capy ? 0.207 : bunny ? 0.194 : 0.247
    // A common surface evaluator places the bridge, eye sockets and cheeks
    // as well as the attachment points. All coordinates here are in skull space.
    function carve(p: T.Vector3, color?: T.Color) {
      const { x, y, z } = p
      const a = abs(x)
      const face = smoothstep(z, 0, 0.62)
      const snub = capy ? 0.42 : bunny ? 0.282 : 0.312
      const nose = exp(-((x / snub) ** 4 + ((y + 0.265) / (capy ? 0.404 : 0.287)) ** 4))
      const bridge = patch(x, y + 0.005, capy ? 0.414 : 0.29, 0.364)
      const pad = patch(a - 0.235, y + 0.345, otter ? 0.323 : 0.286, bunny ? 0.303 : 0.288)
      const jaw = bell((y + 0.363) / 0.471)
      const jowl = patch(a - 0.603, y + 0.361, 0.41, 0.327)
      const orbit = patch(a - eye, y - eyeY, 0.162, 0.204)
      const cleft = patch(x, y - mouth - 0.063, 0.046, 0.114)
      const lip = y - mouth + 0.074 * sin(2.04 * Math.min(a / lipWidth, 1))
      const line = bell(lip / 0.041) * (1 - smoothstep(a, lipWidth * 0.29, lipWidth * 1.17))
      const chin = patch(x, lip + 0.124, 0.296, 0.137)
      const brow = patch(a - eye, y - 0.34, 0.25, 0.165)
      const taper = bunny ? 0.068 : capy ? 0.023 : 0.038
      const cheek = bunny ? .141 : panda ? .122 : capy ? .049 : .118
      p.x *= (1 + 0.193 * y * y) * (1 - taper * smoothstep(y, -0.2, 0.68) + cheek * jaw)
      p.y += 0.025 * y * (1 - y * y) - 0.028 * face * pad
      // A long bridge on the capybara; broad twin whisker pads on the
      // swimmers and the rabbit. Keep the eye socket out of the pad.
      const muzzle = capy
        ? 0.252 * nose + 0.15 * bridge + 0.083 * pad
        : bunny
          ? 0.098 * nose + 0.064 * bridge + 0.233 * pad
          : otter
            ? 0.103 * nose + 0.051 * bridge + 0.283 * pad
            : 0.151 * nose + 0.094 * bridge + 0.244 * pad
      p.z =
        z * (1 - 0.044 * y + 0.121 * y * y) +
        face *
          (muzzle + 0.088 * jowl - 0.027 * orbit + 0.043 * brow - 0.031 * cleft - 0.038 * line + 0.079 * chin)
      if (panda) {
        const ruff =
          smoothstep(a, 0.801, 0.98) * (0.041 * bell((y + 0.207) / 0.138) + 0.054 * bell((y + 0.401) / 0.139))
        p.x *= 1 + ruff
        p.y += ruff * 0.427
      }
      if (!color) return
      const edge = 0.013 * sin(31 * x + 13 * y) + 0.009 * sin(17 * y - 8 * x)
      if (panda) {
        color.lerp(honey, .65 * smoothstep(y, -.08, .894))
        color.lerp(cream, smoothstep(z, -0.188, 0.48) * smoothstep(-y + 0.238 * a + edge, 0.19, 0.32))
        const cheekBar = patch(a - .444 + .416 * y, y + .03, .235, .391)
        color.lerp(shadowFur, face * smoothstep(cheekBar, 0.229, 0.45))
        const browStripe = patch(a - .409, y - .44 + .109 * (a - .42), .214, .121)
        color.lerp(cream, face * smoothstep(browStripe, 0.249, 0.729))
        color.lerp(cream, face * smoothstep(.247 - y - 1.25 * a + edge, .037, .245))
      } else if (capy) {
        color.lerp(cream, .28 * (face * smoothstep(-y, .325, .78) + smoothstep(y, .32, .96)))
        color.lerp(shadowFur, face * 0.93 * smoothstep(0.79 * nose + 0.36 * bridge, 0.106, 0.756))
        color.lerp(saddle, 0.32 * patch(a - 0.7, y - 0.35, 0.3, 0.54))
      } else if (bunny) {
        color.lerp(cream, .93 * smoothstep(z, -.31, .68))
        const patchEdge = patch(x + 0.559, y - 0.179, 0.436, 0.66)
        color.lerp(ash, 0.92 * smoothstep(patchEdge + edge, 0.261, 0.447) * smoothstep(z, -0.454, 0.48))
        color.lerp(cream, smoothstep(jowl + .72 * pad, .258, .64) * face)
        color.lerp(honey, .121 * patch(a - .668, y + .208, .205, .14) * face)
      } else {
        const bib = -y + .147 * z - .285 + .191 * bell(x / .357) + edge
        color.lerp(cream, smoothstep(bib, -0.104, 0.079) * smoothstep(z, -0.3, 0.312))
      }
      shadow(
        color,
        0.382 * face * orbit + (0.293 * cleft + 0.653 * line) * face + 0.27 * smoothstep(-y, 0.35, 0.923),
      )
    }

    // Unite the two ear volumes with the scalp before sculpting the face.
    // A single set of normals and fibres crosses each temple. The lop
    // needs a wider lattice and independent left and right samples.
    const grid = bunny
      ? { step: .017, centre: 53, floor: 26, height: 86, halfDepth: 26 }
      : { step: .0165, centre: 35, floor: 27, height: 61, halfDepth: 27 }
    const shell = plushShell((x, y, z) => {
      const skull = Math.sqrt(x * x + y * y + z * z) - .4
      return smoothMin(skull, earField(species, x, y, z), bunny ? .053 : panda ? .061 : .039)
    }, grid, !bunny)
    const pos = shell.getAttribute('position')
    const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
    const rest = new T.Vector3(), surface = new T.Vector3(), unit = new T.Vector3()
    const pigment = new T.Color(), ear = new T.Color()
    for (let i = 0; i < pos.count; ++i) {
      rest.fromBufferAttribute(pos, i)
      const radius = rest.length()
      const lift = radius - .4
      const pinna = earField(species, rest.x, rest.y, rest.z, ear)
      unit.copy(rest).divideScalar(radius)
      pigment.set(coat)
      carve(surface.copy(unit), pigment)
      surface.set(surface.x * wide, surface.y * high, surface.z * deep)
      // Stop the facial warp before reaching the thin rim or the bend.
      const share = smoothstep(lift - pinna, -.065, .076)
      rest.addScaledVector(surface.addScaledVector(unit, -.4), 1 - smoothstep(lift, 0, .098))
      pigment.lerp(ear, share)
      pos.setXYZ(i, rest.x, rest.y, rest.z)
      colors.setXYZ(i, pigment.r, pigment.g, pigment.b)
    }
    head.coat(shell, colors)
    head.fibres(shell, 27800, (p) => {
      const ruff = .82 + (panda ? .632 : .31) * bell((p.y + .103) / .094) * smoothstep(abs(p.x), .21, .421)
      const edge = smoothstep(earWeight(species, p), .037, 1)
      if (p.z < .125) return T.MathUtils.lerp(ruff, .717, edge)
      const socket = hypot((abs(p.x) - eye * wide) / .067, (p.y - eyeY * high) / .083)
      const lips = hypot(p.x / (lipWidth * wide), (p.y - mouth * high) / .068)
      const nap = (.126 + .681 * smoothstep(Math.min(socket, lips), .71, 1.31)) *
        (1 - .52 * smoothstep(p.z, .43, .54))
      return T.MathUtils.lerp(ruff, nap, smoothstep(p.z, .13, .317))
    })
    const point = (x: number, y: number, offset = 0): [number, number, number] => {
      const p = new T.Vector3(x, y, sqrt(max(0, 1 - x * x - y * y)))
      carve(p)
      return [p.x * wide, p.y * high, p.z * deep + offset]
    }
    snout.set(...point(0, bunny ? -.219 : -.181, capy ? .004 : .016))
    if (!capy) {
      const pink = bunny
      const size = pink ? .058 : otter ? .104 : .083
      head.form(
        pink ? '#d97170' : '#261d23',
        snout.x, snout.y, snout.z,
        size,
        size * (pink ? 0.482 : otter ? 0.771 : 0.842),
        size * 0.737,
        leather,
        (p, c) => {
          p.x *= 1 + (pink ? 0.57 : otter ? 0.069 : 0.226) * p.y
          p.y += 0.19 * (1 - p.y * p.y) * p.x * p.x
          const pore = patch(abs(p.x) - .516, p.y + .269, .19, .151)
          p.z += .141 * p.y - .178 * pore - .13 * Math.min(p.y, 0) ** 2
          shadow(c, .43 * (1 - p.y) * .5 + .26 * pore)
        },
      )
    }
    for (const s of [-1, 1]) {
      if (capy)
        head.form(
          '#311c1b',
          ...point(s * 0.147, -0.17, 0.002),
          0.024,
          0.033,
          0.01,
          0,
          (p) => {
            p.x *= 0.79 + 0.21 * p.y
          },
          -s * 0.58,
          s * 0.18,
        )
      // Keep the eyes embedded, upright, and slightly convex. Their
      // reflections come from the view-dependent cornea shader.
      const [ex, ey, ez] = point(s * eye, eyeY, .004)
      const rx = capy ? .041 : otter ? .046 : bunny ? .046 : .044
      eyes.form(
        '#100f15',
        ex,
        ey - eyeY * high,
        ez,
        rx,
        rx * (capy ? 1.23 : 1.39),
        .032,
        cornea,
        (p, c) => {
          const iris = bell((hypot(p.x, p.y) - .782) / .139) * smoothstep(-p.y, .17, .63)
          c.lerp(honey, .809 * iris)
          p.z -= .071 * p.y
          p.x *= 1 - 0.052 * p.y
        },
        -s * 0.031,
        s * (capy ? 0.554 : 0.373),
      )
      if (otter || panda || capy) {
        for (let j = -1; j <= 1; j++) {
          const x = (capy ? 0.341 : 0.322) + 0.024 * abs(j)
          head.form(
            capy ? '#61331f' : '#aa7655',
            ...point(s * x, -0.292 + 0.073 * j, 0.003),
            0.008,
            0.007,
            0.007,
          )
          if (otter)
            head.stitch(
              '#ecd7ad',
              0.0028,
              point(s * x, -0.292 + 0.073 * j, 0.004),
              [s * 0.278, -0.104 + 0.035 * j, 0.431],
              [s * (0.479 - 0.043 * abs(j)), -0.126 + 0.075 * j, 0.357],
            )
        }
      }
    }
    // Accessories follow the head and read clearly in silhouette from behind.
    if (capy && tuft) {
      tuft.stitch(
        '#4e8038',
        0.016,
        [-0.02, high - 0.015, -0.011],
        [0.01, high + 0.065, -0.02],
        [0.038, high + 0.087, -0.035],
      )
      for (const s of [-1, 1]) {
        const length = s < 0 ? 0.116 : 0.102
        tuft.form(
          s < 0 ? '#8ec635' : '#c0d84c',
          s * length * 0.87,
          high + 0.095,
          -0.03,
          length,
          0.073,
          0.066,
          0,
          (p, c) => {
            const q = p.x * s
            p.y = 0.65 * p.y - 0.82 * q * q + 0.22 * abs(p.z)
            p.z *= 1.29 - 0.36 * q
            c.lerp(brown, 0.35 * smoothstep(-p.y, 0.12, 0.61))
          },
          s * 0.215,
        )
      }
    } else if (bunny) {
      const [x, y, z] = point(0.484, 0.696, 0.026)
      head.form(
        '#ff7734',
        x,
        y,
        z,
        0.052,
        0.113,
        0.047,
        0,
        (p, c) => {
          p.x *= 1 + 0.572 * p.y
          c.lerp(cream, 0.32 * smoothstep(0.4 + p.y, 0.62, 0.97))
        },
        0.72,
        0.31,
      )
      for (const s of [-1, 1])
        head.form(
          s < 0 ? '#83ac2f' : '#b2d93d',
          x - 0.086 + s * 0.024,
          y + 0.097 + s * 0.012,
          z,
          0.028,
          0.067,
          0.027,
          0,
          undefined,
          0.843 - s * 0.537,
        )
      head.stitch(
        '#d23a23',
        0.005,
        [x - 0.054, y + 0.015, z + 0.04],
        [x - 0.043, y + 0.022, z + 0.048],
        [x - 0.024, y + 0.036, z + 0.043],
      )
    } else if (otter && tuft) {
      // Two swept-back locks break the smooth otter forehead.
      for (const s of [-1, 1])
        tuft.form(
          coat,
          s * 0.044,
          high - 0.019,
          0.028,
          0.065,
          s === 1 ? 0.112 : 0.08,
          0.081,
          200,
          (p, c) => {
            p.x *= 1 - 0.35 * p.y
            p.z -= 0.75 * p.y * p.y
            shadow(c, 0.21 * (1 - p.y) * 0.5)
          },
          -0.654,
        )
    }

    const face = head.assemble(mat)
    face.position.set(0, headY, .058)
    const look = eyes.assemble(mat)
    look.position.y = eyeY * high
    face.add(look)
    for (const s of [-1, 1]) {
      const root = new T.Group()
      root.position.copy(earBase(species, s))
      face.add(root)
    }
    return face
  }
  function brushTail() {
    const tail = new Part((p, brush) => {
      brush.set(0, -0.24 - 0.64 * p.z, -1)
      return panda ? 1.12 : 0.83
    })
    if (panda || otter) {
      tail.form(coat, 0, 0, -0.45, panda ? 0.213 : 0.146, panda ? 0.219 : 0.131, 0.546, 3560, (p, c) => {
        if (panda) {
          const ring = 4 * pi * (p.z + .052 + .014 * p.x - .018 * p.y)
          c.lerp(cream, .224 * smoothstep(-sin(ring), .07, .916))
          c.lerp(brown, .89 * smoothstep(sin(ring), -.373, .393))
          c.lerp(brown, smoothstep(-p.z, 0.804, 0.956))
          p.x *= 1 + 0.632 * p.z * p.z
          p.y *= 1 + 0.632 * p.z * p.z
        } else {
          c.lerp(brown, .697 * smoothstep(-p.z, -.43, .943))
          p.x *= 1 + .44 * p.z
          p.y *= 1 + .52 * p.z
        }
        shadow(c, 0.27 * smoothstep(p.z, 0.34, 0.95))
        p.y += p.z * p.z * (panda ? 1.21 : 0.69) - 0.361 * (p.z + 1)
        p.x += p.z * p.z * (panda ? 0.76 : 1.22)
      })
    } else {
      tail.form(
        bunny ? light : coat,
        0,
        0,
        0,
        bunny ? .192 : .108,
        bunny ? .182 : .087,
        bunny ? .195 : .098,
        731,
      )
    }
    const brush = tail.assemble(mat)
    brush.position.set(0, -.156, capy ? -.378 : bunny ? -.362 : panda ? -.337 : -.308)
    return brush
  }

  const face = faceParts(kind)
  if (tuft) {
    // Pivot at the stem. Keep the new part inside the single skinned mesh.
    const crown = tuft.assemble(mat)
    crown.geometry.translate(0, -high, 0)
    crown.position.y = high
    face.add(crown)
  }
  return assembleStudent(kind, mat, face, snout, brushTail())
}
