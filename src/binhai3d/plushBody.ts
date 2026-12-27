import * as T from 'three'
import { plushShell, smoothMin } from './plushShell'
import { Part } from './plushPart'
import type { Friend } from './plush'

const { abs, sin, cos, exp, hypot, max, sqrt } = Math
const { smoothstep, clamp } = T.MathUtils
const bell = (n: number) => exp(-n * n)
const patch = (x: number, y: number, w: number, h: number) => bell(x / w) * bell(y / h)
const shade = (color: T.Color, occlusion: number) => color.multiplyScalar(1 - clamp(occlusion, 0, 0.91))
// Keep the chest a little darker than the paws, with less baked-in yellow.
const cream = new T.Color('#e2d6c5')
const bibCream = new T.Color('#d4c6b2')
const honey = new T.Color('#f3a933')
const ivory = new T.Color('#e5d1b6')
const blush = new T.Color('#e79c94')
const toast = new T.Color('#cc4a0b')
const amber = '#df690d'
const tuft = (x: number, y: number) => 0.015 * sin(39 * x + 9 * y) + 0.009 * cos(51 * y - 17 * x)

// Bake a soft cream mask once in the stitched rest pose. Both the skin
// and the pile interpolate it, even when the muzzle or paws move.
export function markCream(geometry: T.BufferGeometry) {
  const surface = geometry.getAttribute('plushSurface')
  const color = geometry.getAttribute('color')
  const position = geometry.getAttribute('position')
  const tagged = new T.BufferAttribute(new Float32Array(surface.count * 2), 2)
  for (let i = 0; i < surface.count; i++) {
    const kind = surface.getX(i)
    tagged.setX(i, kind)
    if (kind !== 1) continue
    const r = color.getX(i),
      g = color.getY(i),
      b = color.getZ(i)
    const peak = max(r, g, b)
    const saturation = (peak - Math.min(r, g, b)) / max(peak, 0.001)
    const pale = (1 - smoothstep(saturation, 0.49, 0.76)) * smoothstep(peak, 0.025, 0.19)
    // Keep the pale pink inside the ears out of the white fur response.
    tagged.setY(i, pale * (1 - smoothstep(position.getY(i), 1.61, 1.84)))
  }
  geometry.setAttribute('plushSurface', tagged)
}

// Give the leg room in the bind pose to round over the toes. The live
// ankle still goes to the contact point solved by fitLeg.
const chestY = 0.676
const legAllowance = 0.054
export const collarRest = { y: .433, z: .058, angle: .085 } as const
const bandSlope = Math.tan(collarRest.angle)

// Anchor the pale throat to the plane of the band, including the small
// wedge revealed as the skull rolls away from the shoulders.
function throat(x: number, y: number, z: number) {
  const above = y - chestY - collarRest.y + bandSlope * (z - collarRest.z)
  return smoothstep(above, -0.008, 0.029) * (1 - smoothstep(abs(x), 0.11, 0.204))
}

function paintSole(c: T.Color, x: number, y: number, z: number) {
  // The light patch rolls up the inner heel. From the front the toe
  // and the outer edge stay ginger, even when the foot turns out.
  const u = abs(x) - 0.247
  const rear = smoothstep(-z, 0.006, 0.17)
  const edge = 0.158 * ((u + 0.015) / 0.158) ** 2
  const top = -0.063 + 0.208 * rear - edge * (0.15 + 0.85 * rear)
  // Keep the underside ginger all the way between the two ivory heels.
  c.lerp(honey, 0.065 * (1 - smoothstep(y, 0, 0.18)) * (1 - smoothstep(abs(x), 0.106, 0.22)))
  const heel =
    smoothstep(top - y + 0.26 * tuft(x * 2, z * 3), -0.079, 0.065) * smoothstep(abs(x), 0.109, 0.204)
  const sole = smoothstep(-y, 0.024, 0.049) * (1 - smoothstep(z, 0.141, 0.185))
  c.lerp(ivory, max(heel, sole) * smoothstep(abs(x), 0.033, 0.11))
  shade(c, heel * (0.24 + 0.128 * rear))
  // Paint the pads flush with the sole to preserve ground contact.
  if (y >= -0.023) return
  const ball = hypot(u / 0.077, (z - 0.04) / 0.073)
  const toe = hypot((abs(u) - 0.048) / 0.035, (z - 0.133) / 0.036)
  const pad = 1 - smoothstep(Math.min(ball, toe), 0.694, 1.147)
  c.lerp(blush, pad * smoothstep(-y, 0.023, 0.051))
}

// Use the same pear-shaped coordinates for the skin and the cream bib.
function trunk(out: T.Vector3, x: number, y: number, z: number) {
  const h = (y - 0.622) / 0.572
  const v = h - 0.046 * h * (1 - h * h)
  const broad = 1 + 0.283 * v * v - 0.206 * v + 0.041 * bell((v + 0.322) / 0.358)
  const depth = (z - 0.001) / 0.395 - 0.045 * bell((v + 0.404) / 0.522) + 0.027 * v
  return out.set(x / (0.41 * broad), v, depth / broad)
}

function hindPaw(x: number, y: number, z: number) {
  const v = (y - 0.135) / 0.227
  const u = (x - 0.24 + 0.02 * v) / 0.162
  const heel = 0.073 * smoothstep(-z, -0.072, 0.129) * smoothstep(y, -0.054, 0.023)
  const depth = (z - 0.028 + 0.041 * v - 0.015 * bell((v + 0.38) / 0.39)) / (0.197 + heel)
  const breadth = 1 + 0.172 * v * v - 0.177 * v
  return 0.192 * (sqrt(v * v + (u * u + depth * depth) / (breadth * breadth)) - 1)
}

// Model the arms away from the flanks, so only the shoulder joins the
// torso. The shoulder's inverse bind rotation folds the relaxed arm down.
const shoulderX = 0.324,
  shoulderY = 1,
  shoulderZ = -0.019
const spread = 0.938
const reach = sin(spread),
  rise = cos(spread)

export function alongArm(x: number, y: number) {
  return (abs(x) - shoulderX) * reach - (y - shoulderY) * rise
}

// Limit the blend to the shoulder cap. Distance from the midline alone
// would let a waving hand pull up the broadest part of the waist.
export function armInfluence(x: number, y: number) {
  const across = abs(x) - 0.148 * max(0, shoulderY - y)
  const side = y + 1.58 * max(0, abs(x) - 0.369)
  return smoothstep(across, 0.273, 0.494) * smoothstep(side, 0.761, 0.932)
}

function forelimb(x: number, y: number, z: number, color?: T.Color, coat?: ReturnType<typeof markings>) {
  const v = (0.361 - alongArm(x, y)) / 0.516
  const axial = v / (1 + 0.134 * max(0, 1 - v * v))
  const t = clamp(axial, -1, 1)
  const palm = bell((t + 0.683) / 0.39)
  const section = 1 + 0.307 * t * t - 0.194 * t + 0.203 * palm + 0.107 * bell((t - 0.295) / 0.278)
  const outward = (abs(x) - shoulderX) * rise + (y - shoulderY) * reach
  const dx = 0.112 * (1 - t * t) + 0.138 * t - 0.216 * smoothstep(-t, 0.48, 0.99)
  const lateral = (outward / 0.137 - dx) / section
  const front = ((z - shoulderZ) / 0.161 + 0.171 * t - 0.201 * t * t - 0.056 * palm) / section
  // Two pads on a sloping ridge on the inside of the spread paw.
  // Use the same field for the skin relief and the colour of the pile.
  let ridge = 0, pad = 0
  if (lateral < -0.25 && t < -0.3) {
    const inside = smoothstep(-lateral, 0.25, 0.5)
    const u = front - 0.09
    const h = t + 0.62 - 0.15 * u
    ridge = inside * patch(u, h, 0.43, 0.1)
    const d = hypot((abs(u) - 0.24) / 0.15, h / 0.076)
    pad = inside * (1 - smoothstep(d, 0.46, 1.26))
  }
  if (color) {
    const cuff = smoothstep(-t + 0.089 * lateral + tuft(lateral, front), 0.319, 0.445)
    if (coat) coat.sleeve(color, t, lateral, cuff)
    else {
      color.set(amber)
      color.lerp(honey, 0.33 * smoothstep(lateral, -0.31, 0.85))
      color.lerp(cream, cuff)
    }
    shade(
      color,
      0.351 * smoothstep(-lateral, 0.152, 0.946) +
        0.215 * smoothstep(-t, 0.544, 0.984) +
        0.065 * smoothstep(t, -0.148, 0.518),
    )
    color.lerp(coat?.ridge ?? cream, 0.5 * ridge).lerp(coat?.pads ?? blush, 0.94 * pad)
  }
  return 0.155 * (sqrt(lateral * lateral + front * front + axial * axial) - 1) - 0.008 * ridge - 0.004 * pad
}

// Pigment stays in bind space. A moving pad or a lifted paw cannot drag
// its colour up the belly. The russet panda's dark stockings extend well
// above the ankle, the otter has shorter chocolate cuffs, and the rabbit
// keeps its two saddle patches on the back.
function markings(kind: Exclude<Friend, 'nemo'>) {
  const bunny = kind === 'bunny', panda = kind === 'panda', capy = kind === 'capy'
  const main = new T.Color({ bunny: '#eddcc6', capy: '#c48649', panda: '#c75322', otter: '#865139' }[kind])
  const guard = new T.Color({ bunny: '#fbf0dc', capy: '#da9e5e', panda: '#df702d', otter: '#a36842' }[kind])
  const bib = new T.Color({ bunny: '#f5ead9', capy: '#e4b674', panda: '#eed6b4', otter: '#e6c393' }[kind])
  const saddle = new T.Color({ bunny: '#bc9276', capy: '#8c4e29', panda: '#8c2c14', otter: '#5f3429' }[kind])
  const paw = new T.Color({ bunny: '#f9ede1', capy: '#6c3826', panda: '#412431', otter: '#54302b' }[kind])
  const pads = new T.Color(bunny ? '#e59b93' : panda ? '#a36764' : '#b67e6b')
  function dye(c: T.Color, x: number, y: number, z: number, u: number, v: number, f: number, chest: number, foot: number) {
    const fuzz = tuft(u, v)
    const back = smoothstep(-f, .04, .64)
    c.copy(main).lerp(guard, .41 * smoothstep(v, -.3, .83))
    if (bunny) {
      const dapple = patch(u + .46, v - .14, .35, .395) + .87 * patch(u - .32, v + .36, .33, .32)
      c.lerp(saddle, smoothstep(dapple + fuzz, .227, .534) * back)
      c.lerp(bib, .84 * chest).lerp(paw, .93 * foot)
    } else if (panda) {
      const hem = y + .085 * u * u + .08 * back + .42 * fuzz
      c.lerp(saddle, .53 * smoothstep(-v, -.3, .76))
      c.lerp(paw, 1 - smoothstep(hem, .29, .52))
      c.lerp(bib, chest * smoothstep(hem - .172 * u * u, .39, .586))
    } else {
      c.lerp(saddle, .46 * back + .16 * smoothstep(-v, -.23, .71))
      c.lerp(bib, chest * (capy ? .63 : .96))
      const sock = .145 + .042 * smoothstep(-z, -.12, .1) - .048 * (u * u) + .43 * fuzz
      c.lerp(paw, (capy ? .6 : .93) * (1 - smoothstep(y, sock - .063, sock + .064)) * foot)
    }
    if (y > -.012) return
    const d = abs(x) - .247
    const ball = hypot(d / .073, (z - .041) / .068)
    const toes = hypot((abs(d) - .049) / .035, (z - .136) / .034)
    c.lerp(pads, smoothstep(-y, .012, .05) * (1 - smoothstep(Math.min(ball, toes), .65, 1.21)))
  }
  function sleeve(c: T.Color, t: number, lateral: number, cuff: number) {
    c.copy(main).lerp(guard, .34 * smoothstep(lateral, -.35, .85))
    if (panda) c.lerp(paw, smoothstep(-t, -.873, -.56))
    else if (bunny) c.lerp(paw, .9 * cuff)
    else c.lerp(paw, (capy ? .55 : .89) * smoothstep(-t - .04 * lateral, .43, .824))
  }
  return {
    dye, sleeve, pads, ridge: bunny ? bib : paw,
    width: capy ? .095 : bunny ? -.037 : panda ? .025 : -.052,
    depth: capy ? .111 : bunny ? -.025 : panda ? .028 : -.036,
  }
}

// One topology for both sleeves and the full lower body. All instances of
// a species share the painted mesh. Other species can reuse the unpainted
// lattice and sculpt their proportions without sampling that field again.
let sharedBody: T.BufferGeometry | undefined
function bodySurface(corgi: boolean) {
  if (!corgi && sharedBody) return sharedBody.clone()
  const sample = new T.Vector3()
  const shell = plushShell((x, y, z) => {
    // Beyond the ribs only a lowered forearm or palm can meet the grid.
    if (x > 0.54) return y < 0.31 || abs(z) > 0.312 ? 1 : forelimb(x, y, z)
    const rear = smoothstep(-z, -0.025, 0.33) * (1 - smoothstep(y, 0.123, 0.479))
    // Round the back over both heels. In the bind pose the shared
    // underside sits a little lower to allow for the ankle lift.
    const lift = (0.076 + 0.024 * bell(x / 0.344)) * rear
    const seat = 0.034 * bell(x / 0.31) * (1 - smoothstep(y, 0.05, 0.26))
    let belly = 0.435 * (trunk(sample, x, y - lift + seat, z).length() - 1)
    // On the collarless animals the nape is part of the shoulders.
    if (!corgi && y > .82 && x < .36) {
      const neck = Math.hypot(x, (y - 1.047) * 1.034, z - .035) - .271
      belly = smoothMin(belly, neck, .077)
    }
    if (y > 0.52) {
      if (x < 0.127 || abs(z) > 0.312) return belly
      const width = 0.038 + 0.057 * smoothstep(y, 0.726, 1.035)
      return smoothMin(belly, forelimb(x, y, z), width)
    }
    const joined = smoothMin(belly, hindPaw(x, y, z), 0.148)
    // Start the arch at the midline, without a flat strip between paws.
    const arch = 0.01 + 0.16 * smoothstep(-z, 0.01, 0.35)
    const sole = T.MathUtils.lerp(arch, -legAllowance, smoothstep(x, 0, 0.2))
    return -smoothMin(-joined, y - sole, 0.05)
  }, corgi ? undefined : { step: .022, centre: 49, halfDepth: 24, floor: 5.5, height: 69 })
  if (corgi) return shell
  sharedBody = shell
  return shell.clone()
}

function chest(kind: Friend, material: T.Material) {
  const corgi = kind === 'nemo'
  const coat = corgi ? undefined : markings(kind)
  const body = new Part((p, brush) => {
    // The sleeves spread out in bind space. After skinning this tangent
    // still points from shoulder to wrist, even when the paw is raised.
    const y = p.y + chestY
    const arm = armInfluence(p.x, y)
    brush.set(Math.sign(p.x) * reach * arm, -1 + (1 - rise) * arm, 0.24 * smoothstep(-y, -0.29, 0))
    const hand = arm * smoothstep(alongArm(p.x, y), 0.55, 0.838)
    return (0.75 + 0.17 * arm - 0.32 * hand) * smoothstep(y, -legAllowance, 0.072)
  })
  const sample = new T.Vector3()
  const shell = bodySurface(corgi)
  const positions = shell.getAttribute('position')
  const colors = new T.BufferAttribute(new Float32Array(positions.count * 3), 3)
  const c = new T.Color(),
    cuff = new T.Color()
  for (let i = 0; i < positions.count; ++i) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i)
    const { x: side, y: v, z: front } = trunk(sample, x, y, z)
    const bib = 0.487 + 0.041 * v + 0.162 * bell((v - 0.629) / 0.223)
    const white = smoothstep(front + tuft(side, v), bib - 0.087, bib + 0.126)
    const paw = smoothstep(abs(x), 0.063, 0.258) * (1 - smoothstep(y, 0.017, 0.309))
    const width = 0.07 + 0.224 * smoothstep(y, 0.008, 0.345)
    const bottom = (1 - smoothstep(abs(x) - width, -0.093, 0.093)) * smoothstep(z, 0.106, 0.199)
    const belly = T.MathUtils.lerp(bottom, white, smoothstep(y, 0.159, 0.339))
    const arm = armInfluence(x, y)
    if (coat) {
      // Shape the trunk inside the shoulder blend, leaving the arm pivots
      // and the foot contact planes at their common bind coordinates.
      const trunkWeight = (1 - arm) * smoothstep(y, .077, .405)
      const height = bell((y - .56) / .39)
      positions.setXYZ(i,
        x * (1 + trunkWeight * height * coat.width), y,
        z * (1 + trunkWeight * height * coat.depth))
      coat.dye(c, x, y, z, side, v, front, belly, paw)
    } else {
      c.set(amber)
      c.lerp(honey, 0.188 * smoothstep(v, -0.2, 0.7))
      c.lerp(toast, 0.94 * smoothstep(-v, -0.37, 0.724) * (1 - 0.37 * paw))
      c.lerp(bibCream, max(throat(x, y, z), belly))
    }
    shade(
      c,
      (0.157 * smoothstep(abs(side), 0.611, 0.931) + 0.268 * smoothstep(-v, 0.493, 0.986)) *
        (1 - 0.5 * paw) +
        0.316 * smoothstep(v, 0.328, 0.914) +
        0.228 * patch(side, v - 0.65, 0.211, 0.192) * max(0, front),
    )
    shade(c, 0.19 * patch(abs(x) - 0.356, y - 0.887, 0.06, 0.112))
    if (y < 0.31 && corgi) paintSole(c, x, y, z)
    if (arm) {
      forelimb(x, y, z, cuff, coat)
      c.lerp(cuff, arm)
    }
    colors.setXYZ(i, c.r, c.g, c.b)
  }
  body.coat(shell, colors, -chestY)
  body.fibres(shell, corgi ? 29920 : 21900)
  if (corgi) {
    const neck = new T.Vector3(0, 0.397, 0.042)
    const size = new T.Vector3(0.257, 0.244, 0.262)
    body.form(amber, 0, neck.y, neck.z, size.x, size.y, size.z, 896, (p, c) => {
      p.x *= 1 + 0.116 * p.y
      p.z *= 1 + 0.093 * p.y
      const pale = throat(size.x * p.x, chestY + neck.y + size.y * p.y, neck.z + size.z * p.z)
      c.lerp(bibCream, max(pale, smoothstep(p.z, 0.38, 0.733)))
      shade(c, 0.25 + 0.225 * smoothstep(p.y, -0.174, 0.3))
    })
  }
  const mesh = body.assemble(material)
  mesh.position.y = chestY
  return mesh
}

function arm(s: number) {
  const shoulder = new T.Group(),
    elbow = new T.Group()
  shoulder.position.set(s * shoulderX, shoulderY - chestY, shoulderZ)
  shoulder.rotation.z = s * spread
  elbow.position.y = -0.313
  shoulder.add(elbow)
  return shoulder
}

function leg(s: number) {
  const thigh = new T.Group(),
    ankle = new T.Group()
  thigh.position.set(s * 0.219, 0.435, 0)
  ankle.position.y = -0.3 - legAllowance
  thigh.add(ankle)
  return thigh
}

// The visual and simulated heads share a pivot and an actual nose centre.
// All five students use the same bone order, including the empty tail dock.
export function assembleStudent(
  kind: Friend,
  material: T.Material,
  skull: T.Mesh,
  nose: T.Vector3Like,
  tail: T.Object3D,
  band?: T.Object3D,
) {
  const root = new T.Group()
  const torso = chest(kind, material)
  root.name = 'student-' + kind
  root.add(torso)
  const socket = new T.Group(), neck = new T.Group()
  if (band) socket.position.copy(band.position)
  else socket.position.set(0, .409, .034)
  skull.userData.snout = { x: nose.x, y: nose.y, z: nose.z }
  skull.position.sub(socket.position)
  torso.add(socket)
  socket.add(neck)
  neck.add(skull)
  for (const s of [-1, 1]) {
    torso.add(arm(s))
    root.add(leg(s))
  }
  torso.add(tail, band ?? new T.Group())
  return root
}
