import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

type Triple = [number, number, number]
type Curl = [number, number, number, number]
type Shape = {
  thumb: [Triple, Triple, Triple]
  fingers: [Curl, Curl, Curl, Curl]
}

// Distal angles are authored in palm space, then converted to local joint
// rotations at load time. The index can rest along the frame independently.
const patterns = {
  grip: {
    thumb: [
      [-3.1, 1.8, 0.42],
      [-1.73, 1.07, -3.17],
      [0.48, 1.25, -2.36],
    ],
    fingers: [
      [3, 5, 6, 23],
      [61, 132, 193, -2],
      [63, 139, 201, 0],
      [58, 127, 196, 2],
    ],
  },
  compact: {
    thumb: [
      [-2.93, 2.07, 0.71],
      [-2, 1.56, -2.89],
      [0.52, 0.91, -2.55],
    ],
    fingers: [
      [0, 3, 4, 23],
      [55, 119, 179, -2],
      [58, 122, 184, 0],
      [52, 119, 180, 2],
    ],
  },
  walnut: {
    thumb: [
      [-3.95, 0.21, -0.39],
      [-0.36, 1.08, -3.25],
      [0.26, 0.53, -2.5],
    ],
    fingers: [
      [0.6, -1.2, 4.1, 27.2],
      [68.4, 142.9, 186.1, -3.9],
      [71.8, 147.7, 180.2, -4.2],
      [64.3, 126.9, 180.2, -6.9],
    ],
  },
  forestock: {
    thumb: [
      [-1.95, 3.01, -1.35],
      [-1.29, 1.48, -2.87],
      [-0.38, 1.26, -2.13],
    ],
    fingers: [
      [32, 103, 155, 3],
      [31, 104, 148, 3],
      [36, 108, 157, 5],
      [37, 100, 152, 5],
    ],
  },
  eagle: {
    thumb: [
      [-3.47, 1.93, -0.25],
      [-1.14, -0.06, -3.23],
      [0.14, 0.08, -2.56],
    ],
    fingers: [
      [-2.5, -5.4, -0.1, 13.3],
      [46.2, 103.3, 171.9, 0.5],
      [48.0, 109.6, 170.9, -0.4],
      [38.3, 90.0, 153.7, -2.2],
    ],
  },
  brace: {
    thumb: [
      [-0.53, 2.63, -2.2],
      [-1.09, 1.84, -2.52],
      [-0.31, 1.17, -2.21],
    ],
    fingers: [
      [29, 91, 128, 1],
      [34, 99, 131, 2],
      [33, 102, 141, 0],
      [27, 97, 143, -1],
    ],
  },
  hilt: {
    thumb: [
      [-3.07, 1.7, -1.86],
      [-0.9, 0.33, -3.31],
      [0.59, -0.3, -2.49],
    ],
    fingers: [
      [54.1, 139.8, 189.3, -0.9],
      [63.0, 151.2, 192.0, -0.2],
      [58.3, 145.9, 190.8, 1.2],
      [46.9, 133.3, 183.1, -1.1],
    ],
  },
  fan: {
    // Hold the fixed scale against the palm with the thumb. Open the
    // fingers to the outside of the free handle's swept arc.
    thumb: [
      [-3.07, 1.7, -1.86],
      [-0.9, 0.33, -3.31],
      [0.59, -0.3, -2.49],
    ],
    fingers: [
      [-8, 11, 23, 1.5],
      [-6, 14, 29, 0],
      [-5, 19, 40, -6],
      [-9, 23, 48, -13],
    ],
  },
  guard: {
    thumb: [
      [-3.19, 1.37, -1.972],
      [-2.39, 0.92, -2.047],
      [-1.023, 0.15, -2.566],
    ],
    fingers: [
      [9, 34, 45, 10],
      [17, 51, 79, 0],
      [21, 68, 93, -3],
      [29, 86, 110, -10],
    ],
  },
  rail: {
    thumb: [
      [-1.73, 2.91, -1.68],
      [-0.93, 1.61, -3.19],
      [-0.3, 1.22, -2.26],
    ],
    fingers: [
      [26, 92, 138, 4],
      [24, 94, 127, 5],
      [28, 98, 135, 6],
      [32, 101, 132, 7],
    ],
  },
  fore: {
    thumb: [
      [-1.29, 2.64, -1.96],
      [0.45, 2.7, -2.74],
      [0.87, 0.4, -2.53],
    ],
    fingers: [
      [38, 111, 166, -4],
      [33, 111, 170, -5],
      [34, 107, 167, -4],
      [24, 89, 144, 1],
    ],
  },
  loose: {
    thumb: [
      [-2.75, 2.17, -1.52],
      [-1.71, 2.13, -2.5],
      [-0.81, 1.4, -2.12],
    ],
    fingers: [
      [14, 31, 46, 4],
      [17, 45, 63, 0],
      [23, 54, 79, -4],
      [32, 71, 87, -9],
    ],
  },
  press: {
    thumb: [
      [-1.12, 2.18, -2.48],
      [-1.06, 2.03, -2.64],
      [0.2, -0.27, -2.51],
    ],
    fingers: [
      [6, 22, 37, 10],
      [5, 21, 57, -6],
      [10, 45, 105, -5],
      [19, 67, 108, -7],
    ],
  },
  cup: {
    thumb: [
      [-2.78, 1.81, 0.93],
      [-1.7, 1.18, -2.1],
      [0.09, 0.06, -2.53],
    ],
    fingers: [
      [27, 87, 149, -5],
      [34, 99, 159, -5],
      [33, 101, 163, -4],
      [22, 83, 136, -2],
    ],
  },
  touch: {
    thumb: [
      [-3.47, 0.89, -1.23],
      [-2.41, 0.48, -2.74],
      [0.15, -0.65, -2.51],
    ],
    fingers: [
      [18, 25, 48, 5],
      [24, 41, 64, 1],
      [35, 78, 108, -3],
      [43, 88, 121, -5],
    ],
  },
  swing: {
    thumb: [
      [-2.89, 1.34, -1.82],
      [-2.62, 0.16, -2.66],
      [-0.54, -0.71, -2.26],
    ],
    fingers: [
      [46, 112, 155, 1],
      [52, 130, 174, 0],
      [58, 139, 180, -2],
      [62, 136, 182, -3],
    ],
  },
} satisfies Record<string, Shape>
export type Grasp = keyof typeof patterns
const { degToRad: rad, smoothstep } = T.MathUtils
const { sin, cos } = Math

function pose(bones: T.Bone[], shape: Shape) {
  const rest = bones.map(bone => bone.getWorldPosition(new T.Vector3()))
  return bones
    .map((bone, i) => {
      if (!i) return new T.Quaternion()
      const desired = new T.Vector3()
      if (i <= 3) desired.fromArray(shape.thumb[i - 1]!).normalize()
      else {
        const finger = shape.fingers[Math.floor((i - 4) / 3)]!
        const bend = rad(finger[(i - 1) % 3]!),
          splay = rad(finger[3])
        desired.set(-sin(bend) * cos(splay), sin(splay), -cos(bend) * cos(splay))
      }
      const direction = i % 3 ? rest[i + 1]!.clone() : new T.Vector3().fromArray(bone.userData.tip)
      return new T.Quaternion().setFromUnitVectors(direction.sub(rest[i]!).normalize(), desired)
    })
    .map((q, i, absolute) => (i % 3 === 1 || !i ? q : absolute[i - 1]!.clone().invert().multiply(q)))
}

export function hand(template: T.Group, fabric: T.Material, left: boolean, forearm: T.Bone) {
  const model = clone(template)
  const glove = model.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh
  glove.material = fabric
  glove.frustumCulled = false
  glove.castShadow = glove.receiveShadow = true
  const joints = glove.skeleton.bones
  const bones = joints.slice(0, 16)
  const carpal = joints[16]!
  const cuff = joints[17]!
  const curls = Object.fromEntries(Object.entries(patterns).map(([k, v]) => [k, pose(bones, v)])) as Record<
    Grasp,
    T.Quaternion[]
  >
  const wrist = new T.Group()
  const scale = left ? 0.9 : 0.89
  wrist.scale.setScalar(scale)
  model.scale.x = left ? -1 : 1
  wrist.add(model)
  // The cuff is part of the glove skin but lives on the same bone that
  // drives the jacket. Preserve the mirrored hand's bind scale on it.
  forearm.add(cuff)
  cuff.scale.set(left ? -scale : scale, scale, scale)
  const goal = new T.Quaternion()
  return {
    wrist,
    bend() {
      goal.copy(wrist.quaternion).invert().multiply(forearm.quaternion)
      if (left) goal.set(goal.x, -goal.y, -goal.z, goal.w)
      carpal.quaternion.identity().slerp(goal, 0.5)
    },
    curl(from: Grasp, to: Grasp, amount: number, blend = 1) {
      for (let j = 1; j < bones.length; j++) {
        // The little finger lets go last. Keep a slight lead at the thumb
        // so the glove never changes shape like a closing mechanical claw.
        const delay = 0.039 * Math.floor((j - 1) / 3)
        const w = smoothstep(amount, delay, 0.84 + delay)
        goal.slerpQuaternions(curls[from][j]!, curls[to][j]!, w)
        bones[j]!.quaternion.slerp(goal, blend)
      }
    },
  }
}
