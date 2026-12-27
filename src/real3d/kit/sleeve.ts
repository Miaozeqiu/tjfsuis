import * as T from 'three'

const { cos, sin, exp, PI } = Math
const { smoothstep } = T.MathUtils
export const reach = 30
const inset = 1.51
const warp = (a: number) => Math.exp(-a * a)
// A cut along the sleeve follows the wrist past the reinforcement, fitted
// cuff, folds gathered in the overshirt, and around the bent elbow.
type Section = [z: number, radius: number, colour: number, occlusion: number, surface?: number]
export function sleeveMesh() {
  const coords: number[] = [],
    colors: number[] = [],
    faces: number[] = [],
    fabric: number[] = []
  const bones: number[] = [],
    weights: number[] = []
  const col = new T.Color()
  const soot = 0x232624,
    cord = 0x48463c,
    tape = 0x343633,
    under = 0x282b25,
    moss = 0x55574a,
    ridge = 0x706e5a
  const section: Section[] = [
    [0.12, 1.69, soot, 0.46, 0.62],
    [0.71, 2.51, soot, 0.74, 0.74],
    [1.39, 2.789, soot, 0.67, 0.74],
    [1.77, 2.85, under, 0.53],
    [2.37, 3.08, under, 0.85],
    [2.54, 3.23, tape, 0.98],
    [2.704, 3.262, tape, 1],
    [2.776, 3.24, soot, 0.78],
    [2.821, 3.231, cord, 0.81],
    [2.882, 3.246, cord, 0.89],
    [2.951, 3.219, under, 0.77],
    [3.09, 3.235, tape, 0.85],
    [3.78, 3.274, tape, 0.79],
    [4.163, 3.295, soot, 0.62],
    [4.215, 3.43, soot, 0.71, 0.82],
    [4.341, 3.54, 0x333533, 0.88, 0.82],
    [4.528, 3.58, 0x333533, 0.94, 0.76],
    [4.617, 3.532, soot, 0.86, 0.82],
    [4.719, 3.52, 0x212322, 0.84, 0.82],
    [6.88, 3.55, 0x282926, 0.84, 0.82],
    [6.954, 3.599, 0x323433, 0.93, 0.76],
    [7.14, 3.584, 0x333533, 0.98, 0.76],
    [7.26, 3.455, soot, 0.69, 0.82],
    [7.33, 3.34, soot, 0.55],
    [7.47, 3.334, tape, 0.64],
    [7.676, 3.397, cord, 0.81],
    [7.868, 3.581, moss, 0.95],
    [7.94, 3.618, cord, 0.84],
    [8.026, 3.64, ridge, 0.91],
    [8.14, 3.623, cord, 0.76],
    [8.327, 3.656, moss, 0.86],
    [9.847, 3.84, moss, 0.96],
    [9.994, 3.864, cord, 0.78],
    [10.08, 3.889, ridge, 0.92],
    [10.183, 3.895, cord, 0.8],
    [10.254, 3.931, moss, 0.91],
    [10.36, 3.911, under, 0.53],
    [10.411, 3.825, under, 0.34],
  ]
  for (let j = 0; j <= 151; j++) {
    const z = 10.5 + 0.23 * j
    const r =
      3.832 + 1.066 * smoothstep(z, 10.5, 12.1) + 0.823 * smoothstep(z, 12, 24) + 0.9 * smoothstep(z, 29.1, 41.4)
    section.push([z, r, moss, 0.95])
  }
  section.push([53, 6.92, moss, 1], [61, 7.4, moss, 1])
  // Folds taper around opposite sides of the arm. The smaller dark valley
  // beside a fold remains visible from the eye even in diffuse skylight.
  const folds = [
    [11.9, -0.43, 0.9, 0.55, 0.38],
    [14.18, 1.03, 1.78, 0.85, 0.49],
    [16.97, 2.4, 2.74, 0.91, 0.623],
    [19.65, 1.237, -2.935, 1.023, 0.79],
    [22.139, 0.752, -1.956, 1.37, 0.65],
    [25.53, 2.7, 1.63, 1.075, 0.64],
    [28.27, 1.46, 3.11, 1.17, 0.6],
    [30.05, 0.69, 1.45, 0.937, 0.6],
    [35.55, 0.37, -2.4, 1.53, 0.71],
    [41.2, 3.31, 2.98, 1.76, 0.98],
  ] as const
  const ringSize = 64
  for (let j = 0; j < section.length; j++) {
    const [z, rad, tint, ao, hide] = section[j]!
    for (let i = 0; i < ringSize; i++) {
      const angle = (i * 2 * PI) / ringSize,
        u = cos(angle),
        v = sin(angle)
      let r = rad,
        shade = ao,
        d = 0
      if (z >= 10.5) {
        const amount = smoothstep(z, 10.45, 11.67)
        r +=
          amount *
          (0.145 * sin(5 * angle + z * 0.146) +
            0.158 * sin(3 * angle - z * 0.262) +
            0.092 * sin(7 * angle + z * 0.345))
        r += amount * 0.157 * sin(11 * angle + sin(z * 0.92)) * warp((z - 11.84) / 2.52)
        for (const [center, axis, slope, width, height] of folds) {
          const theta = angle - axis
          const falloff = amount * exp(1.48 * (cos(theta) - 1))
          const dist = (z - center - slope * sin(theta) - 0.227 * sin(theta * 3.0)) / width
          const high = warp(dist),
            low = warp((dist - 0.985) * 1.6)
          r += (high - low * 0.641) * falloff * height
          d += (high + low) * falloff * 0.168
          shade *= 1 - (0.416 * low + 0.27 * warp((dist + 1.317) * 1.76)) * falloff
        }
        shade *= 0.49 + 0.51 * smoothstep(z, 10.47, 11.15)
        const seam = warp((i - 24 + 0.64 * sin(z * 0.24)) / 0.812)
        shade *= 1 - seam * 0.227
        r += 0.121 * seam
      } else if (z > 4.67 && z < 6.9) {
        if (i % 2 === 0) {
          r += 0.049
          shade *= 1.12
        }
      }
      const offset = 1 - smoothstep(z, 2.3, 4.07)
      coords.push(
        r * u * (1 - 0.18 * offset),
        r * v * (1 + 0.13 * offset - 0.073 * smoothstep(z, 12, 24)) + 0.15 * offset,
        z + d + inset,
      )
      col.set(tint).multiplyScalar(0.878 + 0.04 * sin(4.71 * i + z * 0.151))
      colors.push(col.r, col.g, col.b)
      fabric.push(hide ?? 0, shade)
      const blend = smoothstep(z + inset, reach - 4.16, reach + 4.16)
      weights.push(1 - blend, blend, 0, 0)
      bones.push(0, 1, 0, 0)
      if (j) {
        const a = (j - 1) * ringSize + i,
          b = (j - 1) * ringSize + ((i + 1) % ringSize)
        faces.push(a, b, a + ringSize, b, b + ringSize, a + ringSize)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(faces)
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('_tailor', new T.Float32BufferAttribute(fabric, 2))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(bones, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geo.computeVertexNormals()
  return geo
}

export function sleeve(geo: T.BufferGeometry, fabric: T.Material) {
  const mesh = new T.SkinnedMesh(geo, fabric)
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  const lower = new T.Bone(),
    upper = new T.Bone()
  upper.position.z = reach
  mesh.add(lower, upper)
  mesh.bind(new T.Skeleton([lower, upper]))
  const strap = new T.Group()
  strap.position.z = inset
  lower.add(strap)

  const v = new T.Vector3(),
    palm = new T.Vector3(),
    swing = new T.Quaternion(),
    z = new T.Vector3()
  const shoulder = new T.Vector3(),
    axis = new T.Vector3(),
    pole = new T.Vector3()
  function place(wrist: T.Group, side: number) {
    // The bend lies on the circle shared by the two bones. Bias the elbow
    // out and down. Only stretch beyond full reach, e.g. a close inspection.
    shoulder.set(side * 18.8, -17.5, 2.8)
    lower.position.copy(wrist.position)
    palm.set(0, 0, 1).applyQuaternion(wrist.quaternion)
    axis.subVectors(shoulder, lower.position)
    const half = axis.length() * 0.5
    const length = Math.max(half + 0.46, reach)
    axis.normalize()
    pole.set(side * 0.37, -1, -0.12)
    // Let the elbow follow the hand when the palm rolls in for a check.
    pole.addScaledVector(palm, 0.64)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    upper.position
      .copy(lower.position)
      .addScaledVector(axis, half)
      .addScaledVector(pole, Math.sqrt(length * length - half * half))
    z.subVectors(upper.position, lower.position).normalize()
    // Carry the palm's twist to the elliptical cuff. Only the strap uses
    // the camera-facing basis, so the dial cannot steer the wrist.
    lower.quaternion.copy(wrist.quaternion).premultiply(swing.setFromUnitVectors(palm, z))
    v.set(-side * 0.35, 0.94, 0.36).add(palm.set(side * 0.29, 0.13, 0).applyQuaternion(wrist.quaternion))
    v.applyQuaternion(swing.copy(lower.quaternion).invert())
    strap.rotation.z = Math.atan2(-v.x, v.y)
    v.subVectors(shoulder, upper.position).normalize()
    upper.quaternion.copy(lower.quaternion).premultiply(swing.setFromUnitVectors(z, v))
    lower.scale.z = upper.scale.z = length / reach
  }
  return { mesh, lower, strap, place }
}
