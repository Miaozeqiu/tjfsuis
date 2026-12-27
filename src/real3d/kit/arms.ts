import * as T from 'three'
import type { FieldKit } from './rack'
import { hand, type Grasp } from './hand'
import { textile } from './textiles'
import { sleeve, sleeveMesh } from './sleeve'
import { chronometer } from './watch'

const { sin, cos, PI } = Math
const { smoothstep } = T.MathUtils
export const rotation = (a: number, b: number, c: number) => new T.Quaternion().setFromEuler(new T.Euler(a, b, c))
export const hold = (x: number, y: number, z: number, q: T.Quaternion, shape: Grasp) => ({
  p: new T.Vector3(x, y, z),
  q,
  shape,
})
export function cradle() {
  const x = new T.Vector3(0.69, 0.69, 0.217).normalize()
  const y = new T.Vector3(-0.51, 0.303, 0.799).cross(x).normalize()
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, new T.Vector3().crossVectors(x, y)),
  )
}
const stocks = {
  HK416: {
    right: hold(2.65, -13.39, 11.34, rotation(0.308, 0, 0.026), 'grip'),
    left: hold(-6.4, -1.4, -15.1, cradle(), 'rail'),
    check: hold(-2.67, -15.42, -0.737, rotation(0.227, -0.016, 0.021), 'cup'),
  },
  MP9: {
    right: hold(2.94, -10.21, 11.54, rotation(0.15, 0, -0.033), 'compact'),
    left: hold(-5.06, -9.535, -1.335, rotation(0.17, -0.267, 0.05), 'fore'),
    check: hold(-7.57, -5.063, 13.295, rotation(0.408, -0.145, -0.13), 'press'),
  },
}
const pump = rotation(0.196, -0.127, -0.324)
const open = rotation(-0.145, -0.19, -0.47)

export function outfit(scene: T.Object3D, data: FieldKit) {
  const gloves = textile(data, true, !!data.parts),
    jacket = textile(data, false, !!data.parts)
  const sleeves = sleeveMesh()
  const timepiece = chronometer()
  function side(left: boolean) {
    const cloth = sleeve(sleeves, jacket)
    const h = hand(data.hand, gloves, left, cloth.lower)
    h.wrist.name = left ? 'support-glove' : 'rear-glove'
    cloth.mesh.name = left ? 'support-sleeve' : 'rear-sleeve'
    if (left) cloth.strap.add(timepiece.watch)
    scene.add(h.wrist, cloth.mesh)
    return {
      h,
      fit() {
        cloth.place(h.wrist, left ? -1 : 1)
        h.bend()
      },
    }
  }
  return { main: side(false), support: side(true), timepiece }
}

export function attach(wrist: T.Group, rig: T.Group) {
  wrist.position.applyQuaternion(rig.quaternion).add(rig.position)
  wrist.quaternion.premultiply(rig.quaternion)
}

export function arms(scene: T.Scene, data: FieldKit, magazine: T.Mesh) {
  const { main, support, timepiece } = outfit(scene, data)
  const delta = new T.Vector3()
  const handPose = new T.Quaternion()
  let travel = 0,
    sprint = 0,
    lastKey: keyof typeof stocks | undefined
  return function pose(
    rig: T.Group,
    name: keyof typeof stocks,
    t: number,
    burst: number,
    phase: number,
    blend: number,
    narrow: number,
  ) {
    const rifle = name === 'HK416'
    const { right, left, check } = stocks[name]
    const { wrist: r } = main.h,
      { wrist: l } = support.h
    const changing = lastKey !== name
    lastKey = name
    if (changing) {
      travel = 0
      sprint = 0
      blend = 1
    }
    r.position.copy(right.p)
    r.quaternion.copy(right.q)
    main.h.curl(right.shape, 'loose', 0, blend)
    attach(r, rig)
    main.fit()

    // The support hand releases its grip first, clears the stock on the
    // outside, cups the magazine or checks the sight, then grips again.
    const start = rifle ? 0.127 : 0.092
    const away = smoothstep(t, start, start + 0.182) * (1 - smoothstep(t, 0.49, 0.677))
    const chase = 1 - Math.pow(1 - blend, 0.94)
    travel += chase * (away - travel)
    sprint += chase * (smoothstep(burst, 0.027, 0.722) - sprint)
    const arc = sin(PI * travel)
    const touch = smoothstep(t, 0.281, 0.36) * (1 - smoothstep(t, 0.453, 0.509))
    l.position.lerpVectors(left.p, check.p, travel)
    l.position.x -= arc * (rifle ? 6.38 : 6.75)
    l.position.y -= arc * (rifle ? 2.12 : 1.014)
    l.position.z += (1 - touch) * travel * (rifle ? -0.214 : 1.14)
    if (rifle) {
      // The glove takes the weight, checks the fit, then lets go. Drive
      // the mesh and the wrist from one offset before transforming to eye space.
      const pull = smoothstep(t, 0.316, 0.357) * (1 - smoothstep(t, 0.368, 0.399))
      const seat = smoothstep(t, 0.389, 0.402) * (1 - smoothstep(t, 0.402, 0.441))
      const shift = travel * (pull * 0.88 - seat * 0.147)
      magazine.position.set(0, -shift, -shift * 0.162)
      l.position.add(magazine.position)
      l.position.y -= (1 - touch) * travel * 1.37
    } else l.position.x -= travel * (1 - touch) * 1.18
    l.quaternion.slerpQuaternions(left.q, check.q, travel)
    l.quaternion.slerp(open, arc * 0.506)
    if (sprint > 0.001) {
      support.h.curl(
        sprint < 0.5 ? left.shape : 'loose',
        sprint < 0.5 ? 'loose' : 'swing',
        sprint < 0.5 ? sprint * 2 : sprint * 2 - 1,
        blend,
      )
    } else if (travel < 0.5) {
      support.h.curl(left.shape, 'loose', travel * 2, blend)
    } else {
      support.h.curl('loose', check.shape, travel * 2 - 1, blend)
    }
    attach(l, rig)
    // Release into an alternating arm swing in eye space while the right
    // hand raises the weapon. The two paths only meet at the support grip.
    if (sprint > 0.001) {
      delta.set(
        -14.1 + 4.71 * narrow - 1.49 * cos(phase),
        -18.92 + sin(phase) * 4.2,
        -30.3 - 6.47 * sin(phase - 0.32),
      )
      l.position.lerp(delta, sprint)
      l.position.x -= sin(PI * sprint) * 4.94
      handPose.copy(pump)
      handPose.slerp(open, 0.45 + 0.37 * cos(phase))
      l.quaternion.slerp(handPose, sprint)
    }
    support.fit()
    timepiece.tick()
    return Math.abs(travel - away) > 0.0001 || Math.abs(sprint - smoothstep(burst, 0.027, 0.722)) > 0.0001
  }
}
