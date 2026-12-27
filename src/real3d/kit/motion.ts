import * as T from 'three'
import type { FirstPerson, Weapon } from '../firstPerson'
import { sightLine } from './optics'

export type Key = [at: number, x: number, y: number, z: number, pitch: number, yaw: number, roll: number]
// Normalized inspection time. Authored relative to the eye, in centimetres.
// A short counter-movement takes the weight, then the hand moves to the
// detail being checked. Each hold drifts through the light before recovery.
const frames: Record<Weapon, Key[]> = {
  HK416: [
    [0, 10.88, -14.84, -42, 0.196, 0.213, -0.083],
    [0.046, 10.17, -16.02, -40.18, 0.107, 0.267, -0.203],
    [0.133, 8.51, -6.31, -39.6, 0.332, 1.106, -0.178],
    [0.206, 7.37, -0.39, -43.9, 0.287, 1.424, -0.242],
    [0.302, 6.22, 0.34, -42.47, 0.221, 1.393, -0.443],
    [0.353, 5.79, 0.92, -41.75, 0.194, 1.332, -0.51],
    [0.396, 5.24, 1.46, -41.17, 0.173, 1.323, -0.48],
    [0.47, 4.69, 0.72, -41.86, 0.202, 1.273, -0.406],
    [0.563, 5.45, -0.71, -43.94, 0.281, 1.324, -0.16],
    [0.677, 5.97, -2.38, -44.11, 0.331, 1.046, 0.654],
    [0.756, 5.66, -3.12, -43.02, 0.254, 0.905, 0.861],
    [0.823, 5.71, -4.356, -42.2, 0.237, 0.867, 0.749],
    [0.923, 9.01, -15.67, -41.08, 0.175, 0.242, -0.112],
    [0.961, 10.985, -14.691, -42.88, 0.203, 0.192, -0.07],
    [1, 10.88, -14.84, -42, 0.196, 0.213, -0.083],
  ],
  MP9: [
    [0, 9.59, -11.58, -34, 0.21, 0.262, -0.138],
    [0.051, 9.03, -12.68, -33.2, 0.144, 0.299, -0.242],
    [0.152, 1.059, -3.53, -35.5, 0.425, 1.096, 0.089],
    [0.236, -0.345, -0.13, -38.5, 0.242, 1.47, 0.176],
    [0.309, -0.736, 0.37, -37.34, 0.194, 1.377, 0.211],
    [0.38, -1.247, 0.264, -36.42, 0.173, 1.391, 0.149],
    [0.422, -1.101, -0.038, -36.98, 0.204, 1.427, 0.203],
    [0.514, -0.586, -1.344, -38, 0.236, 1.324, 0.263],
    [0.637, -1.851, 1.623, -39.632, 0.086, 1.149, -0.698],
    [0.721, -1.888, 1.602, -39.366, 0.051, 1.036, -0.79],
    [0.807, 0.872, -0.842, -36.483, 0.208, 1.031, -0.613],
    [0.898, 7.63, -10.91, -32.124, 0.264, 0.44, 0.031],
    [0.947, 9.909, -11.971, -34.277, 0.199, 0.219, -0.201],
    [1, 9.59, -11.58, -34, 0.21, 0.262, -0.138],
  ],
}
export function sample(path: Key[], at: number, result: Key) {
  let i = 0
  while (i < path.length - 2 && path[i + 1]![0] < at) i++
  const a = path[Math.max(0, i - 1)]!,
    b = path[i]!,
    c = path[i + 1]!,
    d = path[Math.min(path.length - 1, i + 2)]!
  const span = c[0] - b[0],
    t = (at - b[0]) / span,
    t2 = t * t
  // Cubic Hermite with nonuniform time intervals. Limit tangent speed at
  // the longer holds to keep a transition from pulling the pose off axis.
  for (let k = 1; k < 7; k++) {
    const u = (((c[k]! - a[k]!) * span) / (c[0] - a[0])) * 0.784
    const v = (((d[k]! - b[k]!) * span) / (d[0] - b[0])) * 0.784
    result[k] = b[k]! + (c[k]! - b[k]!) * t2 * (3 - 2 * t) + u * t * (1 - t) * (1 - t) - v * t2 * (1 - t)
  }
}

const { sin, cos, exp } = Math
const { smoothstep, lerp } = T.MathUtils
export function choreography(rig: T.Group, camera: T.PerspectiveCamera) {
  const offset = new T.Vector3(),
    rotation = new T.Euler(0, 0, 0, 'YXZ'),
    q = new T.Quaternion()
  const track: Key = [0, 0, 0, 0, 0, 0, 0]
  return function animate(w: FirstPerson, aspect: number, reduced: boolean, now: number, last: number) {
    const rifle = w.weapon === 'HK416'
    const narrow = 1 - smoothstep(aspect, 0.44, 1.12)
    const fit = 1 - narrow * 0.462
    const { phase, run, burst, slide, inspect, aim, swap, stride, swayX, swayY, landing, lift, crouch } = w
    const breath = reduced ? 0 : sin(now * 0.00183) * (1 - stride)
    const gait = reduced ? 0 : stride
    const walk = gait * sin(phase)
    const step = gait * (cos(phase * 2 + 0.48) + 0.173 * sin(phase * 4 + 0.79))
    const full = stride * run
    const zoom = smoothstep(aim, 0, 1)
    const [_, rx, ry, rz, tilt, turn, twist] = frames[w.weapon][0]!
    let x = (rx - 4.77 * run + (rifle ? 11.73 : 9.63) * burst - 2.418 * slide) * fit
    let y = ry - 3.015 * run + (rifle ? 4.7 : 3.59) * burst - 0.243 * slide + 0.37 * crouch
    let z = rz + 2.185 * run - 4.8 * burst - 1.271 * slide
    let pitch = tilt - 0.085 * run + (rifle ? 1.01 : 1.067) * burst + 0.031 * slide
    let yaw = (turn + 0.474 * run - 0.959 * burst + 0.076 * slide) * fit
    let bank = twist - 0.358 * run + 0.82 * burst - 0.639 * slide + 0.023 * crouch
    x += walk * (0.739 + full * 1.15) - 1.194 * swayX - w.drift * 0.795
    y += step * (0.321 + full * 0.513) + breath * 0.143 + swayY - landing * 1.988 - lift * 1.57
    z += step * 0.47 + breath * 0.145 + walk * full * 1.79
    pitch += -0.034 * swayY + step * 0.012 + 0.025 * lift - 0.044 * landing
    yaw += 0.049 * swayX - walk * 0.023
    bank += -0.075 * swayX + 0.097 * w.drift + walk * (0.036 + 0.061 * full)
    const inspecting = smoothstep(inspect, 0, 0.067) * (1 - smoothstep(inspect, 0.94, 1))
    if (inspecting) {
      sample(frames[w.weapon], inspect, track)
      // On phones turn the long axis slightly up across the diagonal. Do
      // not zoom the whole world to fit the weapon inside the screen.
      const up = smoothstep(inspect, 0.073, 0.228) * (1 - smoothstep(inspect, 0.79, 0.94))
      x = lerp(x, track[1] * fit + up * narrow * 2.7, inspecting)
      y = lerp(y, track[2] - up * narrow * (rifle ? 4.673 : 1.307), inspecting)
      z = lerp(z, track[3] - up * narrow * 4.8, inspecting)
      pitch = lerp(pitch, track[4] + up * narrow * (rifle ? 0.367 : 0.153), inspecting)
      yaw = lerp(yaw, track[5] - (1 - fit) * (1 - up) * turn, inspecting)
      bank = lerp(bank, track[6], inspecting)
    }

    // A shallow arc carries the sight past the cheek. Once aligned, grip
    // offsets, inertia and breathing are exactly zero in the sight plane.
    const arc = sin(zoom * Math.PI)
    x = lerp(x, 0, zoom) - arc * 1.19
    y = lerp(y, -sightLine[w.weapon], zoom) - swap * 33 + arc * 0.715
    z = lerp(z, rifle ? -23.9 : -19.86, zoom) + swap * 4.21
    rotation.set(
      lerp(pitch, 0, zoom) - swap * 0.706,
      lerp(yaw, 0, zoom) + swap * 0.44,
      lerp(bank, 0, zoom) - swap * 0.544 - arc * 0.086,
    )
    q.setFromEuler(rotation)
    offset.set(x, y, z)
    const dt = last ? Math.max(0, (now - last) * 0.001) : 1
    const blend = 1 - exp(-dt * (aim > 0 ? 35 : swap > 0 ? 31 : 25))
    const locked = aim === 1 ? 1 : blend
    rig.quaternion.slerp(q, locked)
    rig.position.lerp(offset, locked)
    const moving = rig.position.distanceToSquared(offset) > 0.00025 || Math.abs(rig.quaternion.dot(q)) < 0.9999999
    camera.aspect = aspect
    camera.fov = 52 + narrow * 12 + inspecting * narrow * (rifle ? 16 : 7)
    camera.updateProjectionMatrix()
    return { moving, blend, narrow }
  }
}
