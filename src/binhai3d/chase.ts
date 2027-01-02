import * as T from 'three'
import { lobbyCameraHeight } from './lobby'
import type { XZ } from './model'
import type { Stride } from './stride'
import type { Driving } from './drive'

const { hypot, min, max, sin, cos, exp } = Math

export const followDistance = 8.72
export const followPitch = 0.43
const nearDistance = 4.8
const normalView = { pitch: followPitch, distance: followDistance, maxDistance: 17 }
const bellyView = { pitch: 0.09, distance: 10.4, maxDistance: 29 }
const wideDistance = 15.5
const groundAxes = ['x', 'z'] as const

// A 24-bit depth buffer with a 0.18 m near plane can put the glass and
// brickwork into the same depth interval across the lake. Use the room on
// the camera boom, bounded by the subject and the lowest ray in the frame.
export function campusNear(camera: T.PerspectiveCamera, distance: number, floor: number) {
  camera.updateMatrix()
  const m = camera.matrix.elements
  const slope = Math.tan(T.MathUtils.degToRad(camera.fov) * 0.5)
  const down = m[9] + slope * (Math.abs(m[5]) + camera.aspect * Math.abs(m[1]))
  const clearance = camera.position.y - floor - 0.24
  return max(0.18, min(2, (distance - 1) * 0.32, clearance / max(0.01, down)))
}

// The orbit belongs to the player. Looking left or turning a corner must
// not rotate the controls under the player's thumbs.
export class Chase {
  private lead = new T.Vector2()
  private belly?: T.Object3D
  private sample = new T.Vector3()
  private focus = new T.Vector3()
  private previous = new T.Vector3()
  private velocity = new T.Vector3()
  private entry = new T.Vector3()
  private entryRotation = new T.Quaternion()
  private entryFov = 35
  private elevation = 0
  private groundFocus?: number
  private settling = false
  private arm = 1
  private zoom = 0
  private blend = 1
  private elapsed = 0
  depth = 10
  begin(camera: T.PerspectiveCamera, still: boolean, belly?: T.Object3D) {
    this.belly = belly
    if (belly) this.followBelly(belly, 0, true)
    this.entry.copy(camera.position)
    this.entryRotation.copy(camera.quaternion)
    this.entryFov = camera.fov
    this.lead.set(0, 0)
    this.arm = 1
    this.elevation = 0
    this.groundFocus = undefined
    this.settling = false
    this.zoom = 0
    this.blend = still ? 1 : 0
    this.elapsed = 0
    return belly ? bellyView : normalView
  }
  clampDistance(value: number) {
    const view = this.belly ? bellyView : normalView
    return T.MathUtils.clamp(value, nearDistance, view.maxDistance)
  }
  // Integrate a critically damped spring following a linearly moving point.
  // Solving over the whole frame keeps the delay independent of frame rate.
  private followBelly(node: T.Object3D, dt: number, still: boolean) {
    const belly = node.getWorldPosition(this.sample)
    // A new spawn or a jump across the map has no intervening trajectory.
    if (still || this.previous.distanceToSquared(belly) > 9) {
      this.arm = 1
      this.previous.copy(belly)
      this.focus.copy(belly)
      this.velocity.setScalar(0)
      return !still
    }
    if (dt <= 0) return false
    const rate = 5.55
    const decay = exp(-rate * dt)
    for (const axis of groundAxes) {
      const speed = (belly[axis] - this.previous[axis]) / dt
      const lag = 2 * speed / rate
      const offset = this.focus[axis] - this.previous[axis] + lag
      const relative = this.velocity[axis] - speed
      const change = (relative + rate * offset) * dt
      this.focus[axis] = belly[axis] - lag + (offset + change) * decay
      this.velocity[axis] = speed + (relative - rate * change) * decay
    }
    this.previous.copy(belly)
    return hypot(this.focus.x - belly.x, this.focus.z - belly.z) > 0.001 || this.velocity.lengthSq() > 0.0001
  }
  advance(stride: Stride, dt: number, still: boolean, height = 0) {
    this.elapsed += dt
    // Track broad changes in the centre of mass, filtering the impulse
    // at touchdown. A release in mid-air carries the existing view.
    const change = height - this.elevation
    this.elevation = still ? 0 : this.elevation + change * (1 - exp(-dt * 14))
    const dirty = this.blend < 1 || this.settling || (!still && Math.abs(change) > .001)
    this.blend = still ? 1 : min(1, this.blend + dt / 0.49)
    if (this.belly) return this.followBelly(this.belly, dt, still) || dirty
    const speed = hypot(stride.x, stride.z)
    // Limit the change in sight line on a reversal, especially when
    // the player has zoomed in to watch the feet.
    const ease = 1 - exp(-dt * 5.8)
    this.lead.x += ((still ? 0 : stride.x * 0.131) - this.lead.x) * ease
    this.lead.y += ((still ? 0 : stride.z * 0.131) - this.lead.y) * ease
    const target = still ? 0 : T.MathUtils.smoothstep(speed, 2.7, 6.1)
    this.zoom += (target - this.zoom) * (1 - exp(-dt * 5.2))
    return dirty || this.lead.lengthSq() > 0.00001 || this.zoom > 0.002
  }
  // Only solid buildings push the camera. The grove clears the sightline
  // in the colour pass so a tree never swings us into a top-down view.
  set(
    camera: T.PerspectiveCamera,
    car: Driving,
    eye: XZ,
    height: number,
    yaw: number,
    pitch: number,
    distance: number,
    still: boolean,
  ) {
    const [x, z] = eye
    // Translate the whole boom with the belly. The player can change
    // heading without rotating the view or its input axes.
    const framing = this.belly ? T.MathUtils.smoothstep(distance, nearDistance, wideDistance) : 0
    const follow = 0.19 + 0.28 * T.MathUtils.smoothstep(camera.aspect, 1.8, 2.12)
    // The paw must clear a kerb immediately. Let the boom catch up over
    // several frames, independently of jump height and without spawn lag.
    if (this.belly) {
      const previous = this.groundFocus ?? height
      const step = Math.abs(previous - height)
      this.settling = !still && step > .001 && step < .5
      if (this.settling) height += (previous - height) * exp(-this.elapsed * 11)
      this.groundFocus = height
    }
    if (!still) height += this.elevation * (this.belly ? T.MathUtils.lerp(0.82, follow, framing) : follow)
    const sx = -sin(yaw), sz = cos(yaw)
    const room = T.MathUtils.smoothstep(camera.aspect, 0.4, 0.96)
    let lagX = 0, lagZ = 0
    if (this.belly && !still) {
      const xOffset = this.focus.x - x, zOffset = this.focus.z - z
      // Compress the outer part of the travel on phones and at close zoom.
      const cap = (0.2 + 1.6 * framing) * (0.18 + 0.82 * room)
      // Allow less fore/aft travel to keep the apparent size steady.
      const along = sx * xOffset + sz * zOffset
      const scale = (1 + (hypot(xOffset, zOffset, along) / cap) ** 4) ** -0.25
      lagX = xOffset * scale
      lagZ = zOffset * scale
    }
    if (this.belly) {
      // Leave space for the controls along the right edge in portrait.
      const inset = 0.15 * (1 - room) * (1 - T.MathUtils.smoothstep(distance, nearDistance, bellyView.distance))
      lagX += sz * inset
      lagZ -= sx * inset
    }
    // A shallow, upward-looking orbit descends farther as it zooms out.
    // Limit the vertical drop in metres so the camera stays above the road.
    if (this.belly) pitch = max(pitch, -0.6 / distance)
    const reach = distance * cos(pitch)
    const dx = sx * reach + lagX,
      dz = sz * reach + lagZ,
      dy = distance * sin(pitch)
    const limit = car.cameraSpace(dx, dy, dz, eye)
    // Ease the release after clearing the obstruction. The boom lifts
    // instead of driving the camera inside the back of a head.
    const dt = this.elapsed
    this.elapsed = 0
    if (still) this.arm = limit
    else this.arm = min(limit, this.arm + (limit - this.arm) * (1 - exp(-dt * 5.8)))
    const t = this.arm
    const lift = (1 - t) * max(4.15, distance * 0.59)
    camera.position.set(x + dx * t, height + dy * t + lift, z + dz * t)
    if (this.belly) {
      const { position } = camera
      position.y = min(position.y, lobbyCameraHeight(x, z, position.x, position.z))
      // Preserve the orbit even with the boom pushed straight overhead.
      camera.rotation.set(-Math.atan2(position.y - height, reach * t), -yaw, 0, 'YXZ')
    } else {
      // Leave room behind a long tail during a sideways sprint on a phone.
      const lead = still ? 0 : t * min(1, distance / followDistance) * room
      camera.lookAt(x + this.lead.x * lead, height, z + this.lead.y * lead)
    }
    const ease = T.MathUtils.smootherstep(this.blend, 0, 1)
    if (ease < 1) {
      camera.position.lerp(this.entry, 1 - ease)
      camera.quaternion.slerp(this.entryRotation, 1 - ease)
    }
    this.depth = hypot(camera.position.x - x, camera.position.y - height, camera.position.z - z)
    const portrait = 1 - T.MathUtils.smoothstep(camera.aspect, 0.48, 1.21)
    let vertical = T.MathUtils.lerp(35.5, 25, framing) + 2.55 * this.zoom + 4 * (1 - t) + 10.5 * portrait
    if (this.belly) {
      // Keep the full turn inside the frame at the closest portrait zoom.
      const fit = 2 * Math.atan2(1.67 + 0.68 * framing, this.depth * min(1, camera.aspect))
      vertical = max(vertical, T.MathUtils.radToDeg(fit))
    }
    return T.MathUtils.lerp(this.entryFov, vertical, ease)
  }
}
