import * as T from 'three'
import type { Strafe, Item } from '../strafe'

// A spinning part can cross 180 degrees *during* a dissolve. Recomputing
// the shortest arc every frame would flip the blade in a single frame.
// Give each clip continuous quaternion signs, then align the two moving
// tracks at the midpoint where their weights are equal.
type Layer = Strafe['outgoing'][number]
export function sourceWeight(layer: Layer, ahead = 0) {
  const t = T.MathUtils.clamp((layer.age + ahead) / layer.duration, 0, 1)
  return layer.linear ? 1 - t : t < 0.5 ? 1 - 2 * t * t : 2 * (1 - t) ** 2
}
function spinningPart(node: T.Object3D, clips: T.AnimationClip[]) {
  const samples = new Map<T.AnimationClip, T.QuaternionLinearInterpolant>()
  const a = new T.Quaternion(),
    b = new T.Quaternion()
  for (const clip of clips) {
    const track = clip.tracks.find(t => t.name === node.name + '.quaternion')
    if (!track) continue
    const values = track.values.slice()
    for (let i = 4; i < values.length; i += 4) {
      a.fromArray(values, i - 4)
      b.fromArray(values, i)
      if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w).toArray(values, i)
    }
    samples.set(clip, new T.QuaternionLinearInterpolant(track.times, values, 4))
  }
  const signs = new WeakMap<Layer, number>()
  return (w: Strafe, stack: T.AnimationClip[]) => {
    const layers = w.outgoing
    if (stack.some((clip) => !samples.has(clip))) return
    function evaluate(count: number, ahead: number) {
      const first = layers[0]!
      a.fromArray(samples.get(stack[0]!)!.evaluate(first.seconds + (first.frozen ? 0 : ahead)))
      for (let i = 0; i < count; i++) {
        const edge = layers[i]!
        const seconds = layers[i + 1]?.seconds ?? w.seconds
        b.fromArray(samples.get(stack[i + 1]!)!.evaluate(seconds + ahead))
        if (!signs.has(edge)) signs.set(edge, a.dot(b) < 0 ? -1 : 1)
        const t = sourceWeight(edge, ahead)
        const s = signs.get(edge)! * t,
          u = 1 - t
        a.set(a.x * s + b.x * u, a.y * s + b.y * u, a.z * s + b.z * u, a.w * s + b.w * u).normalize()
      }
    }
    for (let i = 0; i < layers.length; i++) {
      const edge = layers[i]!
      if (!signs.has(edge)) evaluate(i + 1, edge.duration / 2 - edge.age)
    }
    evaluate(layers.length, 0)
    node.quaternion.copy(a)
  }
}

// The GLBs animate the wrist relative to the elbow. The two intermediate
// roll bones have skin weights but no keys. weapon_arms.vmdl drives them
// with X-axis TiltTwist constraints of weights 0.5 and 1. Strip out the
// bind rotation before projecting so a bent wrist never bends the forearm.
function wristRoll(root: T.Object3D, side: 'L' | 'R') {
  const hand = root.getObjectByName('hand_' + side)
  const arm = hand?.parent
  const middle = arm?.getObjectByName('arm_lower_' + side + '_TWIST')
  const cuff = arm?.getObjectByName('arm_lower_' + side + '_TWIST1')
  if (!hand || !middle || !cuff || middle.parent !== arm || cuff.parent !== arm)
    throw Error('Missing forearm constraints ' + side)
  const rest = hand.quaternion.clone()
  const bind = rest.clone().invert()
  const middleBind = middle.quaternion.clone()
  const cuffBind = cuff.quaternion.clone()
  const delta = new T.Quaternion()
  const xAxis = new T.Vector3(1, 0, 0)
  const bend = new T.Quaternion()
  const start = new T.Quaternion()
  const twist = new T.Quaternion()
  function roll(q: T.Quaternion) {
    delta.multiplyQuaternions(q, bind)
    return 2 * Math.atan2(delta.w < 0 ? -delta.x : delta.x, Math.abs(delta.w))
  }
  function tilt(q: T.Quaternion, out: T.Quaternion) {
    const angle = roll(q)
    out.copy(delta).multiply(twist.setFromAxisAngle(xAxis, -angle))
    return angle
  }
  return {
    hand,
    // Blending orientations along the shortest arc can roll a glove
    // backwards through 180 degrees. Interpolate the signed anatomical
    // roll and the remaining bend separately.
    blend(from: T.Quaternion, to: T.Quaternion, t: number) {
      const a = tilt(from, start)
      const b = tilt(to, bend)
      hand.quaternion
        .copy(bend.slerp(start, t))
        .multiply(twist.setFromAxisAngle(xAxis, T.MathUtils.lerp(b, a, t)))
        .multiply(rest)
    },
    apply() {
      const angle = roll(hand.quaternion)
      middle.quaternion.setFromAxisAngle(xAxis, angle / 2).multiply(middleBind)
      cuff.quaternion.setFromAxisAngle(xAxis, angle).multiply(cuffBind)
    },
  }
}

// Both the weapon and shoulders are children of root_motion. Interpolating
// only their local positions makes a hand cut across the handle during a
// quick change of direction. Interpolate the grip in weapon space instead,
// moving the shoulder with the wrist to preserve the two segment lengths.
function grip(root: T.Object3D, weapon: T.Object3D, side: 'L' | 'R') {
  const hand = root.getObjectByName('hand_' + side)!
  const arm = hand.parent!
  const shoulder = arm.parent!
  if (shoulder.parent !== weapon.parent) throw Error('Invalid grip parent')
  const wrist = new T.Matrix4()
  const armFrame = new T.Matrix4()
  const local = new T.Matrix4()
  const scale = new T.Vector3()
  const point = new T.Vector3()
  const prior = new T.Vector3()
  const angle = new T.Quaternion()
  const rotation = new T.Quaternion()
  const oldAngle = new T.Quaternion()
  function update() {
    hand.updateMatrix()
    arm.updateMatrix()
    shoulder.updateMatrix()
    weapon.updateMatrix()
    armFrame.multiplyMatrices(shoulder.matrix, arm.matrix)
    wrist.multiplyMatrices(armFrame, hand.matrix)
  }
  function record(position: T.Vector3, q: T.Quaternion) {
    update()
    local.copy(weapon.matrix).invert().multiply(wrist).decompose(position, q, scale)
  }
  return {
    start: () => record(prior, oldAngle),
    target: () => record(point, angle),
    apply(t: number) {
      update()
      point.lerp(prior, t).applyMatrix4(weapon.matrix)
      shoulder.position.add(point.sub(scale.setFromMatrixPosition(wrist)))
      rotation.setFromRotationMatrix(armFrame).invert()
      hand.quaternion.copy(angle.slerp(oldAngle, t)).premultiply(weapon.quaternion).premultiply(rotation)
    },
  }
}

// The second hit puts the handle offset on wpn, the other strikes put
// it on weapon_offset. Interpolating those two chains independently
// lets the handle slip between samples, even within a single take.
// Express the same source samples in palm space once at load time.
// All hinge, finger and blade channels remain untouched.
function bindKnife(root: T.Group, clips: T.AnimationClip[]) {
  const hand = root.getObjectByName('hand_R')!
  const handle = root.getObjectByName('slot2_weapon_offset')!
  const relative = new T.Matrix4()
  const position = new T.Vector3(),
    scale = new T.Vector3()
  const rotation = new T.Quaternion()
  const sampler = new T.AnimationMixer(root)
  for (const clip of clips) {
    if (!clip.name.endsWith('_butterfly')) continue
    const translation = clip.tracks.find(track => track.name === handle.name + '.position')
    const orientation = clip.tracks.find(track => track.name === handle.name + '.quaternion')
    if (!translation || !orientation) throw Error('Missing grip channels in ' + clip.name)
    // Constant tracks may be sparse. The longest track supplies the
    // complete original time grid, including the rounded end sample.
    const { times } = clip.tracks.reduce((a, b) => (a.times.length >= b.times.length ? a : b))
    const points = new Float32Array(3 * times.length)
    const angles = new Float32Array(4 * times.length)
    const action = sampler.clipAction(clip).setLoop(T.LoopOnce, 1).play()
    action.paused = action.clampWhenFinished = true
    for (let i = 0; i < times.length; i++) {
      action.time = times[i]!
      sampler.update(0)
      hand.updateWorldMatrix(true, false)
      handle.updateWorldMatrix(true, false)
      relative
        .copy(hand.matrixWorld)
        .invert()
        .multiply(handle.matrixWorld)
        .decompose(position, rotation, scale)
      position.toArray(points, i * 3)
      rotation.normalize().toArray(angles, i * 4)
    }
    action.stop()
    sampler.uncacheClip(clip)
    translation.times = orientation.times = times
    translation.values = points
    orientation.values = angles
  }
  hand.attach(handle)
}

// All loadout attachments drive the same skeleton. Capture its bind pose
// before the first draw: stopping the mixer does not reset unkeyed twist
// bones, so reading them again on equip would accumulate the previous roll.
export function bindArms(root: T.Group) {
  return {
    root,
    weapon: root.getObjectByName('wpn')!,
    left: wristRoll(root, 'L'),
    right: wristRoll(root, 'R'),
  }
}

export function armPose(
  { root, weapon, left, right }: ReturnType<typeof bindArms>,
  clips: T.AnimationClip[],
  prefix?: string,
) {
  if (!prefix) bindKnife(root, clips)
  const parts = prefix
    ? ['weapon_offset', 'blade', 'rear', 'lock'].map((name) => prefix + name)
    : ['slot1_weapon_offset', 'slot2_weapon_offset', 'slot2_blade', 'slot2_rear', 'slot2_lock']
  const spins = parts.flatMap((name) => {
    const node = root.getObjectByName(name)
    return node ? [spinningPart(node, clips)] : []
  })
  const gun = [grip(root, weapon, 'R'), grip(root, weapon, 'L')]
  const singleHanded: typeof gun = []
  let grips = gun
  const names = new Set(clips.flatMap(clip => clip.tracks.map(track => track.name.split('.')[0]!)))
  const tracks = Array.from(names, name => {
    const node = root.getObjectByName(name)!
    return {
      node,
      start: node.position.clone(),
      rotation: node.quaternion.clone(),
      sample: node.position.clone(),
      turn: node.quaternion.clone(),
    }
  })
  let blending = false,
    changed = false
  let owner: Strafe | undefined,
    item: Item | undefined,
    serial = -1
  function restore() {
    // Three caches unchanged tracks. Restore the last raw sample before
    // sampling again so constant keys never accumulate a blended offset.
    if (!changed) return
    for (const t of tracks) {
      t.node.position.copy(t.sample)
      t.node.quaternion.copy(t.turn)
    }
    changed = false
  }
  function capture(melee: boolean) {
    grips = melee ? singleHanded : gun
    for (const g of grips) g.start()
    for (const t of tracks) {
      t.start.copy(t.node.position)
      t.rotation.copy(t.node.quaternion)
    }
    restore()
  }
  function mix(melee: boolean, t: number) {
    for (const g of grips) g.target()
    for (const b of tracks) {
      b.sample.copy(b.node.position)
      b.turn.copy(b.node.quaternion)
      b.node.position.lerp(b.start, t)
      if (melee && b.node === right.hand) right.blend(b.rotation, b.turn, t)
      else b.node.quaternion.slerp(b.rotation, t)
    }
    for (const g of grips) g.apply(t)
    changed = true
  }
  return {
    capture,
    mix,
    alignSpins(w: Strafe, stack: T.AnimationClip[]) {
      for (const apply of spins) apply(w, stack)
    },
    reset() {
      restore()
      owner = undefined
    },
    before(w: Strafe) {
      if (owner !== w || serial !== w.serial || item !== w.item) {
        blending = !w.outgoing.length && owner === w && item === w.item && w.fadeAge < w.fade
        if (blending) capture(w.melee)
        owner = w
        item = w.item
        serial = w.serial
      }
      restore()
    },
    after(w: Strafe) {
      if (blending && w.fadeAge < w.fade) mix(w.melee, 1 - T.MathUtils.smoothstep(w.fadeAge, 0, w.fade))
      left.apply()
      right.apply()
    },
  }
}
