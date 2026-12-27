import * as T from 'three'
import type { Friend } from './plush'

type Kind = Exclude<Friend, 'nemo'>
const { abs, hypot, atan2 } = Math
const { smoothstep } = T.MathUtils
const pink = new T.Color('#ed9589')
const sable = new T.Color('#6d3627')
const chocolate = new T.Color('#4d2926')
const lining = new T.Color('#833c36')
const ivory = new T.Color('#efdbbc')

// Each cross-section runs from an embedded root to the free tip. Use
// the same centreline for distance, colour, the brush and bone weights.
const roundEars = {
  capy:  { x: .288, y: .306, z: -.033, width: .113, length: .137, depth: .076, tilt: .52, tone: '#ac693e' },
  otter: { x: .368, y: .204, z: -.043, width: .104, length: .127, depth: .079, tilt: .82, tone: '#844730' },
  panda: { x: .308, y: .281, z: -.019, width: .164, length: .205, depth: .109, tilt: .393, tone: '#f0debf' },
}
const foldX = .525, foldY = .101, foldRadius = .372
const foldedAngle = (x: number, y: number) => atan2(y - foldY, foldX + x)

export function earBase(kind: Kind, s: number) {
  if (kind === 'bunny') return new T.Vector3(s * .207, .31, -.006)
  const e = roundEars[kind]
  return new T.Vector3(s * e.x, e.y, e.z)
}

export function earTipOffset(kind: Kind, s: number) {
  if (kind === 'bunny') return s > 0 ? new T.Vector3(.096, .32, -.06) : new T.Vector3(-.287, .161, -.057)
  const e = roundEars[kind]
  return new T.Vector3(s * .41 * e.tilt * e.length, .42 * e.length, 0)
}

export function earWeight(kind: Kind, p: T.Vector3) {
  const { x, y, z } = p
  if (y < .04 || abs(z) > .31) return 0
  const a = abs(x)
  const depth = 1 - smoothstep(abs(z + .025), .132, .27)
  if (kind === 'bunny') {
    const arc = x < 0 ? (foldedAngle(x, y) - .516) * foldRadius : (y - .3) * .956 + (x - .2) * .293
    const t = smoothstep(arc, -.017, .252) + smoothstep(arc, .252, .619)
    return t * smoothstep(a, .033, .158) * depth
  }
  const e = roundEars[kind]
  const level = ((a - e.x) * e.tilt + (y - e.y) * Math.sqrt(1 - e.tilt * e.tilt)) / e.length
  const spread = (a - e.x) * Math.sqrt(1 - e.tilt * e.tilt) - (y - e.y) * e.tilt
  const t = smoothstep(level, -.53, .32) + smoothstep(level, .32, 1.03)
  return t * (1 - smoothstep(abs(spread) / e.width, .96, 1.54)) * depth
}

export function earField(kind: Kind, x: number, y: number, z: number, c?: T.Color) {
  if (y < .038 || abs(z) > .265 || abs(x) < .033) return 1
  let u: number, v: number, w: number, size: number
  if (kind === 'bunny') {
    // The left ear is swept around a circular arc, so the inner and outer
    // surfaces have different lengths even in the neutral pose.
    const down = x < 0
    const arc = down ? (foldedAngle(x, y) - .516) * foldRadius : (y - .3) * .956 + (x - .2) * .293
    const across = down ? hypot(x + foldX, y - foldY) - foldRadius : (x - .2) * .956 - (y - .3) * .293
    v = (arc - .268) / .393
    u = across / (.154 * (1 + .055 * v))
    w = (z + .024 + .087 * (v + .68) ** 2 * .44 + .016 * u) / .092
    size = .109
    if (c) c.set(down ? '#bd8d72' : '#f1dfc9')
  } else {
    const e = roundEars[kind], dx = abs(x) - e.x, dy = y - e.y
    if (abs(dx) > .25 || abs(dy) > .249) return 1
    const rise = Math.sqrt(1 - e.tilt * e.tilt)
    v = (e.tilt * dx + rise * dy) / e.length
    u = (rise * dx - e.tilt * dy) / (e.width * (kind === 'panda' ? 1 - .39 * v : 1 - .095 * v))
    w = (z - e.z + .03 * u - .019 * v * v) / e.depth
    size = e.depth
    if (c) c.set(e.tone)
  }
  const bowl = hypot(1.26 * u, (v - .035) * 1.24)
  const front = smoothstep(w, -.21, .37)
  // A broad lip keeps the inner wall rounded. A sharper recess folds
  // back across a grid cell and pinches two faces onto the same edge.
  const recess = front * (1 - smoothstep(bowl, .4, 1.15))
  w += (kind === 'bunny' ? .51 : .61) * recess
  if (c) {
    const inside = (1 - smoothstep(bowl + .02 * Math.sin(v * 26 + 19 * u), .823, 1.062)) * smoothstep(w, .05, .48)
    const inner = kind === 'bunny' ? pink : kind === 'panda' ? lining : kind === 'otter' ? chocolate : sable
    if (kind === 'panda') c.lerp(ivory, .52 * smoothstep(v, .16, .8))
    c.lerp(inner, inside)
    c.multiplyScalar(1 - .19 * recess - .25 * smoothstep(-v, .08, .93) - .085 * smoothstep(-w, .045, .87))
  }
  return size * (Math.sqrt(u * u + v * v + w * w) - 1)
}

// The lop and the round outer ears already have their tilt in the scalp.
export function earSplay(kind: Friend, s: number) {
  return -(kind === 'nemo' ? .131 : kind === 'bunny' ? .036 : .056) * s
}
