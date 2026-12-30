import * as T from 'three'
import { groundContact } from './contact'
import { Parts } from '../binhai3d/vehicleParts'
import type { XYZ } from '../binhai3d/model'

const teal = '#158885',
  dark = '#145456',
  polished = '#b7c4be',
  edge = '#225d58'
const red = '#ed551a',
  white = '#fafaf1',
  black = '#262c2c'
const rimZ = 1.91,
  rimY = 3.038,
  radius = 0.237
const tau = Math.PI * 2

// The origin and local +Z match the collision footprint and direction
// already used by the campus. The feet stay behind the baseline.
function standard() {
  const g = new Parts()
  const beam = (x: number, ay: number, az: number, by: number, bz: number, w: number, h: number) => {
    g.box(
      x,
      (ay + by) / 2,
      (az + bz) / 2,
      w,
      h,
      Math.hypot(by - ay, bz - az),
      teal,
      0.014,
      0.35,
      -Math.atan2(by - ay, bz - az),
    )
  }
  // Castors, counterweight housing, padded front and two hinge cheeks.
  g.box(0, 0.109, -0.14, 0.95, 0.085, 1.444, dark, 0.013)
  g.box(0, 0.277, -0.193, 0.92, 0.299, 1.337, teal, 0.034)
  g.box(0, 0.414, -0.219, 0.944, 0.058, 1.33, '#319893', 0.018)
  g.box(0, 0.263, 0.513, 0.966, 0.353, 0.14, '#136a68', 0.025)
  g.box(0, 0.25, 0.585, 0.795, 0.026, 0.006, '#c7e4d0')
  for (const s of [-1, 1]) {
    for (const z of [-0.668, 0.376]) {
      g.lathe(
        'x',
        s * 0.394,
        0.077,
        z,
        [
          [-0.045, 0.034, polished],
          [-0.04, 0.077, black],
          [0.04, 0.077, black],
          [0.045, 0.034, polished],
        ],
        0.5,
        14,
      )
    }
    g.box(s * 0.462, 0.276, -0.495, 0.007, 0.157, 0.512, '#157775')
    for (let j = 0; j < 6; j++) g.box(s * 0.467, 0.276, -0.68 + j * 0.071, 0.009, 0.097, 0.016, edge)
    g.box(s * 0.168, 0.514, 0.228, 0.055, 0.201, 0.342, dark, 0.029)
    g.rod([s * 0.13, 0.543, 0.246], [s * 0.205, 0.543, 0.246], 0.039, polished, 0.33)
    beam(s * 0.085, 0.423, -0.683, 1.52, -0.021, 0.074, 0.073)
  }
  beam(0, 0.45, 0.257, 2.872, -0.325, 0.27, 0.257)
  // Protector jacket sits forward of the pivot and has bound end seams.
  const slope = -Math.atan(0.24)
  g.box(0, 1.241, 0.228, 0.351, 1.448, 0.148, '#197770', 0.041, 0.63, slope)
  for (const a of [-0.628, 0.628])
    g.box(0, 1.241 + a, 0.228 - 0.24 * a, 0.361, 0.04, 0.154, '#0e5451', 0.007, 0.59, slope)
  beam(0, 2.831, -0.422, 3.074, 1.512, 0.211, 0.186)
  beam(0, 2.202, -0.165, 2.955, 0.702, 0.102, 0.113)
  g.box(0, 3.068, 1.477, 0.375, 0.343, 0.068, dark, 0.016)
  // Tubular stays go to the top corners, not through the glass.
  for (const s of [-1, 1]) {
    g.rod([s * 0.073, 2.881, -0.053], [s * 0.776, 3.811, 1.488], 0.026, teal, 0.36, 10)
    g.rod([s * 0.088, 2.937, 0.45], [s * 0.752, 2.95, 1.484], 0.025, teal)
    g.box(s * 0.775, 3.381, 1.496, 0.04, 0.975, 0.036, edge)
    g.box(s * 0.902, 3.416, 1.531, 0.03, 1.071, 0.063, dark)
    g.box(0, 3.416 + s * 0.519, 1.532, 1.798, 0.035, 0.065, dark)
    for (const y of [2.967, 3.838]) {
      g.rod([s * 0.775, y, 1.463], [s * 0.775, y, 1.573], 0.014, polished, 0.35)
    }
  }
  // White markings screened onto the face. One solid wraparound pad
  // protects the bottom edge and the lower part of both returns.
  for (const [y, w, h, a] of [
    [3.416, 1.75, 1.003, 0.041],
    [3.248, 0.59, 0.45, 0.046],
  ]) {
    for (const s of [-1, 1]) {
      g.box((s * (w - a)) / 2, y, 1.554, a, h - 2 * a, 0.005, white)
      g.box(0, y + (s * (h - a)) / 2, 1.554, w, a, 0.005, white)
    }
  }
  g.box(0, 2.897, 1.531, 1.872, 0.086, 0.123, teal, 0.021)
  for (const s of [-1, 1]) g.box(s * 0.901, 3.021, 1.531, 0.072, 0.24, 0.114, teal, 0.018)
  g.box(0, 3.003, 1.574, 0.217, 0.187, 0.033, '#a73814', 0.011)
  g.box(0, 3.025, 1.637, 0.176, 0.045, 0.157, red, 0.012)
  for (const s of [-1, 1]) {
    g.rod([s * 0.083, 2.948, 1.58], [s * 0.147, 3.038, 1.726], 0.012, '#c33c14')
    for (const y of [2.944, 3.067]) g.rod([s * 0.076, y, 1.582], [s * 0.076, y, 1.601], 0.011, polished)
  }
  g.add(new T.TorusGeometry(radius, 0.012, 9, 56).rotateX(Math.PI / 2).translate(0, rimY, rimZ), red)
  return g.geometry()
}

// Both diagonals must pass through the same knot. Equal arc-length
// sampling would miss the knots where a long hanging loop meets a
// shorter diamond. Parameterise by span, including the slack midpoint.
class Cord extends T.CatmullRomCurve3 {
  override getPointAt(u: number, v = new T.Vector3()) {
    return this.getPoint(u, v)
  }
  override getTangentAt(u: number, v = new T.Vector3()) {
    return this.getTangent(u, v)
  }
}

function net(distant = false) {
  const g = new Parts()
  const hanging = [0.022, 0.12, 0.189, 0.249, 0.298, 0.34, 0.387, 0.428]
  const girth = [radius, 0.21, 0.182, 0.152, 0.134, 0.128, 0.126, 0.134]
  const spans = girth.length - 1
  function at(i: number, row: number) {
    const t = row / spans,
      loose = t * t
    const a = (i * tau) / 12 + 0.138 * t + loose * 0.051 * Math.sin((i * tau) / 3)
    const r = girth[row] + 0.011 * t * Math.sin(3 * a + 2 * t) + 0.008 * loose * Math.cos(5 * a)
    const y = rimY - hanging[row] - loose * (0.014 * Math.sin(4 * a) + 0.016 * Math.sin(a))
    return new T.Vector3(r * Math.cos(a) + loose * 0.019, y, rimZ + r * Math.sin(a) + loose * 0.009)
  }
  for (let i = 0; i < 12; i++) {
    const anchor = at(i, 0)
    if (!distant) {
      const hook = new T.TorusGeometry(0.012, 0.0036, 5, 10)
      g.add(hook.rotateY((-i * tau) / 12).translate(anchor.x, anchor.y + 0.006, anchor.z), '#d8491a')
    }
    for (const direction of [-1, 1]) {
      const nodes = [anchor]
      for (let j = 1; j <= spans; j++) {
        const u = i + 0.5 * j * direction
        const next = at(u, j)
        const mid = nodes[nodes.length - 1].clone().lerp(next, 0.5)
        const a = ((u - 0.25 * direction) * tau) / 12
        // Gravity on the long upper loops and the relaxed lower edge.
        const slack =
          0.0028 + (0.013 - 0.007 * Math.cos(i * 3.45 + j)) * (j === 1 ? 0.52 : (j / spans) ** 2 * 0.59)
        const bow = direction * 0.0024 + slack * Math.sin(2.76 * i + 6.31 * direction + j)
        mid.x += Math.cos(a) * bow
        mid.z += Math.sin(a) * bow
        mid.y -= slack
        nodes.push(mid, next)
        if (!distant && direction > 0) {
          // A short binding wraps both strands. Darken the recess where
          // the cords turn under the knot.
          const tie = new T.TorusGeometry(0.005, 0.0032, 4, 7)
          tie.rotateX(1.29 + 0.32 * Math.sin(i + j)).rotateY((-u * tau) / 12)
          g.add(tie.translate(next.x, next.y, next.z), '#cbc5ac')
        }
      }
      const path = new Cord(nodes, false, 'catmullrom', 0.46)
      const cord = new T.TubeGeometry(
        path,
        spans * (distant ? 1 : 4),
        distant ? 0.00485 : 0.0036,
        distant ? 3 : 6,
      )
      if (!distant) {
        const { uv } = cord.attributes
        const colour = new T.BufferAttribute(new Float32Array(uv.count * 3), 3)
        for (let k = 0; k < uv.count; k++) {
          const u = uv.getX(k) * spans
          const around = uv.getY(k) * tau
          const seam = 0.5 + 0.5 * Math.cos(u * tau)
          const twist = Math.cos(around * 3 + u * 9.1 * direction)
          const value = 0.88 - 0.212 * seam ** 4 + 0.084 * twist - (0.054 * u) / spans
          colour.setXYZ(k, value, value * 0.979, value * 0.877)
        }
        cord.setAttribute('color', colour)
      }
      g.add(cord, '#dfdcd0')
    }
  }
  return g.geometry()
}

// Trapezoid rubber parking blocks, reflected amber tape on both slopes.
function stops() {
  const g = new Parts()
  for (const x of [-0.653, 0.653]) {
    const ring = (u: number): XYZ[] => [
      [x + u, 0, -0.098],
      [x + u, 0.046, -0.098],
      [x + u, 0.113, -0.055],
      [x + u, 0.113, 0.055],
      [x + u, 0.046, 0.098],
      [x + u, 0, 0.098],
    ]
    g.loft(
      [-0.304, 0.304].map((u) => ({ points: ring(u), tint: '#262933' })),
      0.72,
    )
    for (const d of [-1, 1]) {
      g.add(new T.CylinderGeometry(0.016, 0.02, 0.01, 6).translate(x + d * 0.198, 0.115, 0), '#8b8983')
      for (const s of [-1, 1])
        g.box(x + d * 0.176, 0.078, s * 0.08, 0.134, 0.074, 0.006, '#eba82b', 0, 0.43, -s * 0.571)
    }
  }
  return g.geometry()
}

export function courtEquipment() {
  const sites: T.Matrix4[] = [],
    bays: T.Matrix4[] = []
  const near: { mesh: T.InstancedMesh; locations: T.Matrix4[]; range: number; start: number }[] = []
  const point = new T.Vector3()
  function finish(scene: T.Scene) {
    if (!sites.length) return
    groundContact(scene, 'basket-contact', sites, 2, 2.83, [
      [0, -0.14, 0.38, 0.64, 0.19, 0.44],
      [0, -0.14, 0.29, 0.45, 0.32, 0.28],
    ])
    groundContact(scene, 'bay-contact', bays, 2.4, 0.72, [
      [-0.653, 0, 0.277, 0.082, 0.064, 0.68],
      [0.653, 0, 0.277, 0.082, 0.064, 0.68],
    ])
    const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.22 })
    const glass = new T.MeshStandardMaterial({
      color: '#82c1c1',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      roughness: 0.154,
      metalness: 0.36,
      side: T.DoubleSide,
      envMapIntensity: 1.18,
    })
    glass.forceSinglePass = true
    function batch(
      name: string,
      geo: T.BufferGeometry,
      mat: T.Material,
      range = 0,
      locations = sites,
      start = 0,
    ) {
      const mesh = new T.InstancedMesh(geo, mat, locations.length)
      mesh.name = name
      mesh.castShadow = name === 'basket-supports' || name === 'bay-stops'
      mesh.receiveShadow = !mat.transparent
      for (const [i, pose] of locations.entries()) mesh.setMatrixAt(i, pose)
      mesh.computeBoundingSphere()
      if (range) {
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        near.push({ mesh, locations, range, start })
        if (start) mesh.count = 0
      }
      scene.add(mesh)
    }
    batch('basket-supports', standard(), coat)
    batch('basket-glass', new T.PlaneGeometry(1.799, 1.035).translate(0, 3.416, 1.545), glass)
    const yarn = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })
    batch('basket-cord', net(), yarn, 24)
    batch('basket-cord-distant', net(true), yarn, 78, sites, 24)
    if (bays.length)
      batch(
        'bay-stops',
        stops(),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79 }),
        84,
        bays,
      )
  }
  const previous = new T.Vector3(Infinity, Infinity, Infinity)
  return {
    hoop(x: number, z: number, yaw: number) {
      sites.push(new T.Matrix4().makeRotationY(yaw).setPosition(x, 0, z))
    },
    stop(x: number, z: number) {
      bays.push(new T.Matrix4().makeTranslation(x, 0, z))
    },
    finish,
    update(camera: T.Camera) {
      if (previous.distanceToSquared(camera.position) < 0.64) return
      previous.copy(camera.position)
      for (const { mesh, locations, range, start } of near) {
        mesh.count = 0
        for (const pose of locations) {
          const distance = point.setFromMatrixPosition(pose).distanceToSquared(previous)
          if (distance >= start * start && distance < range * range) mesh.setMatrixAt(mesh.count++, pose)
        }
        if (!mesh.count) continue
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
        mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}
