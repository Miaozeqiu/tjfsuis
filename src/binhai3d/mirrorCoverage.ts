import * as T from 'three'

// Keep the sampling density of the normal planar probe. The extra columns
// follow a sustained pan, leaving room for waves on the trailing side.
export const probe = { width: 960, height: 540, turnWidth: 1216, rippleX: .029, rippleY: .049 }
const shiftX = (probe.turnWidth - probe.width) / 2 - 32
const shiftY = 72
const scale = probe.width / probe.turnWidth
const marginX = 2 * (probe.rippleX * probe.width + 1.5) / probe.turnWidth
const marginY = 2 * (probe.rippleY + 1.25 / probe.height)

// In a previous perspective image the reflected ray occupies a line
// segment, from the point on the water to its vanishing point. When both
// homogeneous endpoints are inside the sampled rectangle (with positive
// W), every possible hit between them is inside too.
export function mirrorCoverage() {
  const matrix = new T.Matrix4(), lens = new T.Matrix4()
  const eye = new T.Vector3(), heading = new T.Quaternion(), stride = new T.Vector3()
  const rightAxis = new T.Vector3()
  const origin = new T.Vector4(), point = new T.Vector4()
  let left = 0, right = 0, bottom = 0, top = 0
  let age = Infinity, pan = 0, enabled = false, valid = false
  function inside({ x, y, w }: T.Vector4) {
    return w > .05 && x > w * left && x < w * right && y > w * bottom && y < w * top
  }
  return {
    // Check the physical lens before the landscape adds its pan and jitter.
    advance(view: T.Camera, step: T.Vector3, continuous: boolean) {
      const m = view.matrixWorld.elements
      // A native view has no horizontal padding offset. Measure its
      // signed turn from the previous physical camera to catch reversals.
      const yaw = -(rightAxis.x * m[8] + rightAxis.y * m[9] + rightAxis.z * m[10])
      rightAxis.set(m[0], m[1], m[2])
      enabled = continuous && step.lengthSq() > .000001
      age = enabled && yaw * pan >= 0 && lens.equals(view.projectionMatrix) && stride.dot(step) > 0 ? age + 1 : Infinity
      lens.copy(view.projectionMatrix)
      stride.copy(step)
    },
    canExtend(view: T.Camera) {
      const p = view.projectionMatrix.elements, m = view.matrixWorld.elements
      if (!enabled || Math.abs(p[8]) <= .01 || m[5] < .5) return false
      // Upper bound on the projected water horizon across the entire
      // padded viewport, including roll. Never shift away a visible ray.
      const horizon = (m[9] + Math.abs(m[1]) * (1 + Math.abs(p[8])) / p[0]) * p[5] / m[5] - p[9]
      return horizon + 2 * shiftY / probe.height + marginY < 1
    },
    extend(view: T.Camera) {
      const p = view.projectionMatrix.elements
      pan = Math.sign(p[8])
      p[0] *= scale
      p[8] = p[8] * scale + pan * 2 * shiftX / probe.turnWidth
      p[9] -= 2 * shiftY / probe.height
    },
    reset() { age = Infinity },
    record(vp: T.Matrix4, crop: T.Vector4, view: T.Camera) {
      matrix.copy(vp)
      heading.copy(view.quaternion)
      eye.copy(view.position)
      // The VP above is unflipped. The texture's X axis is reversed.
      left = 1 - 2 * crop.z + marginX
      right = 1 - 2 * crop.x - marginX
      bottom = 2 * crop.y - 1 + marginY
      top = 2 * crop.w - 1 - marginY
      age = 0
    },
    begin(view: T.Camera, centred = false) {
      const p = view.position, m = view.matrixWorld.elements
      const sideways = (p.x - eye.x) * m[0] + (p.z - eye.z) * m[2]
      // Newly exposed surfaces cannot be recovered from a single depth
      // layer. Bound parallax even when all rays would fit in the image.
      valid = age <= 4 && (centred || view.projectionMatrix.elements[8] * pan > 0) &&
        Math.abs(p.y - eye.y) < .08 && Math.abs(sideways) < .19 &&
        eye.distanceToSquared(p) < .41 * .41 && heading.angleTo(view.quaternion) < .13
      if (valid) origin.set(p.x, p.y, p.z, 1).applyMatrix4(matrix)
      return valid
    },
    include(p: T.Vector3) {
      if (!valid) return
      point.set(p.x, p.y, p.z, 1).applyMatrix4(matrix)
      valid = inside(point) && inside(point.sub(origin))
    },
    get covered() { return valid },
  }
}
