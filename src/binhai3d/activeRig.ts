import * as T from 'three'
import { HeadJoint, glance } from './headJoint'
import { earSplay } from './plushEars'
import { pendant } from './pendant'
import { softContact } from './softContact'
import { Footwork, ankleZ } from './footwork'
import type { Trick } from './gait'
import type { XZ } from './model'
import type { Friend } from './plush'
import { bindStudent, fitLeg } from './plushSkin'
import { bellyOffset, RagBody, rollRadius, type Support } from './ragdoll'
import type { Stride } from './stride'
import { takeoff, touchdown } from './stridePoses'

const { sin, cos, PI, atan2, abs, exp, min, max } = Math
const { clamp, smoothstep, lerp } = T.MathUtils
const V = T.Vector3
const Q = T.Quaternion
const down = new V(0, -1, 0)
const right = new V(1, 0, 0)
const up = new V(0, 1, 0)
const forward = new V(0, 0, 1)
const direction = new V(),
  vertical = new V()
const inverse = new Q(),
  rotation = new Q(),
  local = new Q()
const euler = new T.Euler(),
  basis = new T.Matrix4()

// Rest axes point down the arm. Solve each rotation in its actual parent
// frame, preserving a continuous roll at the elbow and the wrist.
function aim(b: T.Bone, parent: T.Quaternion, from: T.Vector3, to: T.Vector3, roll = 0) {
  local.copy(parent).invert()
  direction.subVectors(to, from).normalize().applyQuaternion(local)
  b.quaternion.setFromUnitVectors(down, direction)
  // Roll about the solved segment, then aim its child in that new frame.
  if (abs(roll) > 1e-5) b.rotateY(roll)
  parent.multiply(b.quaternion)
}

class Flex {
  value = 0
  speed = 0
  pull(goal: number, h: number, rate: number, drag = 0.53) {
    this.speed += h * rate * (rate * (goal - this.value) - 2 * drag * this.speed)
    this.value += h * this.speed
    return this.value
  }
}

// Active balance for the controllable actor. Footwork plans contacts in
// world space. The trunk only receives the support, the load and intent.
// No animation clip or time-indexed shoulder/hand pose is sampled here.
export function activeRig(
  root: T.Group, kind: Friend, pads: T.Vector3[],
  support?: (x: number, z: number, scale: number, radius: number) => number,
) {
  const joints = bindStudent(root, kind)
  const { socket, neck } = joints
  const { torso, head, headY, eyes, hip, muzzle, brows, tail, tailMid, tailEnd, crown, sides } = joints
  const settle = softContact(joints, pads)
  const badge = joints.tag && pendant(joints.tag)
  const shoulders = sides.map((l) => l.arm.position.clone())
  const corgi = kind === 'nemo', capy = kind === 'capy',
    bunny = kind === 'bunny',
    panda = kind === 'panda'
  const mass = { nemo: 1.045, capy: 1.12, bunny: 0.89, panda: 1, otter: 0.956 }[kind]
  const snout: T.Vector3Like = head.userData.snout
  const joint = new HeadJoint(socket.position, head.position, snout)
  const attention = new V()
  const momentum = new V()
  const breadth = { nemo: .496, capy: .524, panda: .501, bunny: .482, otter: .477 }[kind]
  // The pitch and yaw motors use separate vertical and forward offsets.
  // The hinge alone needs the full skull-to-nose length.
  const body = new RagBody(abs(sides[0]!.arm.position.x), headY, snout.z, mass, breadth, joint)
  const { combat } = body
  const planner = new Footwork(kind, true)
  const predicted = new V()
  const belly = new V()
  const jumpArms = { weight: 0, raise: 0, flight: 0 }
  const drive: Support = {
    hip: new V(0, 0.466, 0),
    belly,
    jumpArms,
    up: up.clone(),
    right: right.clone(),
    forward: forward.clone(),
    look: forward.clone(),
    headUp: up.clone(),
    liftSpeed: 0,
    spin: 0,
    balance: 1,
    run: 0,
    compression: 0,
  }
  const limbs = sides.map((limb, i) => ({
    ...limb,
    segment: body.arms[i]!,
    sole: planner.feet[i]!,
    previousToe: new V(),
    pad: pads[i]!,
    earFlex: new Flex(),
    tipFlex: new Flex(),
    wristRoll: new Flex(),
  }))
  const pitch = new Flex(),
    bank = new Flex(),
    twist = new Flex(),
    followLook = new Flex(),
    pelvis = new Flex(),
    shift = new Flex(),
    heave = new Flex()
  const impact = new Flex(),
    palmTurn = new Flex(),
    brakeFold = new Flex(),
    earSway = new Flex(),
    sweep = new Flex(),
    flick = new Flex(),
    tip = new Flex(),
    stem = new Flex()
  const a = planner.feet[0],
    b = planner.feet[1]
  const toe = new V()
  const armQ = new Q()
  let action: Trick | undefined
  let elapsed = 0,
    fall = 0,
    run = 0,
    pace = 0,
    average = 0,
    lead = 1,
    energy = 0
  let height = 0,
    lift = 0,
    launch = 0,
    spin = 0,
    lastRise = 0
  let pitchAngle = 0,
    time = 0
  let air = false
  let brace = 0
  let standRequested = false
  let previousSplit = 0
  let splitSpeed = 0
  let neutralRise = 0
  let stepLoad = 0
  let quietTime = 2
  let groundedTime = 0
  let recovering = false
  let limp = false
  // Handing over control halfway through a greeting should let the paw
  // finish lowering. Retain only the last visible upper-body pose. Legs
  // must immediately obey the supporting foot and the ground.
  const entry = [neck, tail, tailMid, tailEnd, ...(crown ? [crown] : []), ...sides.flatMap(({arm, hand, wrist, ear, earTip}) =>
    [arm, hand, wrist, ear, earTip])].map(joint => ({
      joint, rotation: joint.quaternion.clone(), offset: joint.position.clone()
    }))
  let handover = 0
  function curl() {
    return action === 'roll' && air && launch > 0 ? max(0, 1 - (lift / launch) ** 2) : 0
  }
  function trigger(next: Trick | 'drop') {
    if (next === 'drop') {
      if (fall) {
        if (fall > 0.21) standRequested = true
        return false
      }
      combat.cancel()
      body.release(a.z > b.z ? 1 : -1)
      standRequested = false
      groundedTime = 0
      recovering = false
      fall = 1e-6
      action = undefined
      air = false
      planner.reset()
      return true
    }
    if (fall || action || combat.move) return false
    action = next
    elapsed = 0
    return true
  }
  function integrate(distance: number, dt: number, turn: number, angle: number, move: Stride, still: boolean) {
    const speed = distance / dt,
      rot = angle / dt
    const dx = sin(turn) * distance,
      dz = cos(turn) * distance
    const wasAir = air
    const jump = action === 'jump'
    const roll = action === 'roll'
    // The trunk travels only the swept distance. A blocked foot keeps
    // working against the ground, including on a diagonal along a wall.
    const pressing = !fall && !roll && !air && (move.pushX || move.pushZ)
    let stepSpeed = speed, stepTurn = turn, pressure = 0
    if (pressing) {
      const c = cos(move.facing), s = sin(move.facing)
      const side = c * move.pushX - s * move.pushZ
      const front = s * move.pushX + c * move.pushZ
      const x = dx / dt + .82 * side, z = dz / dt + .82 * front
      stepSpeed = Math.hypot(x, z)
      stepTurn = atan2(x, z)
      pressure = smoothstep(front, 0, 4)
    }
    let load = 0
    if (fall) {
      // A mid-air release or a rolling body must first make contact.
      // A second press requests an early recovery on the next stable base.
      const braceAt = 0.945
      if (limp) {
        // A lifted passenger can touch the ground without trying to stand.
        fall = .18
        groundedTime = 0
      } else if (!recovering) {
        const grounded = body.hips.p.y <= body.hips.radius + 0.04 ||
          body.arms.some(({ shoulder, pad }) =>
            shoulder.p.y <= shoulder.radius + 0.025 || pad.p.y <= pad.radius + 0.025)
        const stable = grounded && body.hips.v.lengthSq() < 2.25 && body.skull.v.lengthSq() < 4
        groundedTime = stable ? groundedTime + dt : 0
        recovering = (standRequested || fall + dt >= braceAt) && groundedTime > 0.07
      }
      if (recovering && standRequested) fall = max(fall, 1.18)
      fall = recovering ? fall + dt : min(braceAt, fall + dt)
      const purchase = smoothstep(fall, braceAt, 1.22)
      drive.balance = smoothstep(fall, 1.086, 1.67)
      brace = purchase * (1 - smoothstep(fall,1.412,1.649))
      if (fall >= 1.67) fall = 0
      height = lift = launch = spin = elapsed = 0
    }
    drive.brace = brace
    if (action) {
      const end = touchdown[action]
      const duration = end - takeoff
      const g = (8 * (jump ? (bunny ? 1.175 : 0.996) : 0.371)) / (duration * duration)
      if (elapsed < takeoff && elapsed + dt >= takeoff) {
        lead = b.z + 0.3 * b.y >= a.z + 0.3 * a.y ? 1 : -1
        energy = smoothstep(speed, 0.32, 4.9)
        launch = lift = 0.5 * g * duration
        if (jump) {
          // Carry the push-off down each arm once. Keep the relative
          // swing from the last step and let the mitt trail the elbow.
          for (const { elbow, wrist, pad } of body.arms) {
            elbow.v.y += 1.2 * launch
            wrist.v.y += 1.07 * launch
            pad.v.y += .94 * launch
          }
        }
        air = true
      }
      elapsed += dt
      if (air) {
        const h = min(dt, elapsed - takeoff)
        height += lift * h - 0.5 * g * h * h
        lift -= g * h
        if (lift <= 0 && height <= 1e-7) {
          height = 0
          load = -lift
          lift = 0
          air = false
          planner.prepareLanding(lead, speed, turn, run)
        }
      }
      if (elapsed > (jump ? 0.968 : 1.075)) action = undefined
    }
    combat.advance(dt, elapsed)
    const effort = fall ? 0 : max(stepSpeed, abs(rot) * 0.139)
    const gait = smoothstep(effort, 0.02, 0.32) * (0.32 + 0.68 * smoothstep(effort, 0.12, 2.6))
    pace += (gait - pace) * (1 - exp(-dt * 18))
    // Keep a brisk walk below the sprint blend that kicks up dust.
    run += (smoothstep(effort, 3.5, 5.67) - run) * (1 - exp(-dt * 12))
    // Feed the solved velocity back into the weight shift and arm springs.
    // Turn it into this tick's axes first, just as Mass.begin does.
    const elastic = !still
    momentum.copy(body.bellyVelocity).applyAxisAngle(up, -angle)
    const actual = elastic ? Math.hypot(momentum.x, momentum.z) : speed
    const braking = elastic ? smoothstep(average - actual, 0.22, 1.35) : move.braking
    const accel = clamp((actual - average) * 0.398 - 0.53 * braking, -1, 1)
    average += (actual - average) * (1 - exp(-dt * 7.9))
    if (air && lift < 0) planner.prepareLanding(lead, speed, turn, run)
    if (!air && !fall && !wasAir) {
      body.predictLoad(predicted, sin(turn + angle) * speed, cos(turn + angle) * speed)
      predicted.applyAxisAngle(up, -angle)
      planner.advance(pressing ? stepSpeed * dt : distance, dt, stepTurn, angle, run, predicted)
    }
    // Reaction at each support change. The vertical displacement is the
    // response of the suspension, including residual velocity at landing.
    if (!air && !fall) {
      const impulse = pace * (capy ? .68 : bunny ? .838 : .73)
      if (planner.push) heave.speed += (0.657 + 1.37 * run) * impulse
      if (planner.contact) heave.speed -= (0.43 + 1.08 * run) * impulse
    }
    if (load) {
      heave.speed -= load * 0.36
      impact.speed += load * 0.721
    }
    const airborne = air ? height : 0
    const flight = air ? clamp(1 - (lift / launch) ** 2, 0, 1) : 0
    const active = pace * (1 - flight)
    // Keep the full contact rhythm, but let the short legs cover
    // only part of the distance. Keep that short reach through the last
    // settling step, even after the belly stops moving.
    const followHip = smoothstep(effort, .2, 2.5)
    const strideScale = .36 + .12 * run * followHip
    const liftScale = (bunny ? .933 : .84) - .06 * run
    // Measure the solved feet in full-stride units so compact steps still
    // transfer weight and drive the opposite arm through its whole arc.
    const footA = body.arms[0]!.foot.p, footB = body.arms[1]!.foot.p
    const split = !air && !fall && !wasAir
      ? clamp((footB.z - footA.z) / strideScale, -.7, .7)
      : b.z - a.z
    const support = Math.tanh((footA.y - footB.y) * 8 / liftScale + split * 1.08) * active *
        (1 - smoothstep(min(a.y, b.y), 0.012, 0.103))
    const reach = clamp(split * 1.59, -1, 1) * active
    let bow = 0
    // Use the ankle separation and its velocity to anticipate the
    // opposite plant. A collision, pivot or stop changes this immediately.
    const rate = clamp((split - previousSplit) / dt, -9, 9)
    // A landing or a change of the supporting foot can move the target
    // in a single tick. Don't pass that discontinuity to both elbows.
    splitSpeed += (rate - splitSpeed) * (1 - exp(-dt * 52))
    if (air || fall || wasAir) splitSpeed = 0
    previousSplit = split
    // Gather on the crouch. The chest opens on the way down, then
    // the elbows drop. Keep flexion available through the impact.
    if (jump) {
      const gather = smoothstep(elapsed, 0, .64 * takeoff)
      const landing = elapsed - touchdown.jump
      const verticalSpeed = air ? lift / launch : elapsed < takeoff ? 1 : -1
      jumpArms.flight = flight
      jumpArms.raise = 1 - smoothstep(landing, -.06, .14)
      jumpArms.weight = gather * (1 - smoothstep(landing, 0, .21))
      bow = smoothstep(elapsed, .2 * takeoff, takeoff) * smoothstep(verticalSpeed, -.75, -.1)
    } else {
      // A mid-air release cuts the motors immediately. Ease the
      // joint limits back out without flinging the hands apart.
      jumpArms.weight = max(0, jumpArms.weight - 6 * dt)
    }
    // Tuck the palms in on push-off and landing. Let them turn back
    // near the apex and follow the same release as the folded elbows.
    const wristTurn = lerp(-.46, 1.5, smoothstep(jumpArms.flight, .69, .98))
    palmTurn.pull(jumpArms.weight * wristTurn, dt, 50, .78)
    drive.armDrive = air || fall ? 0 : pace * (1 - jumpArms.weight)
    // A short tap only starts a small swing. Let the hand travel past
    // the hip as speed builds, even though the feet take short steps.
    const stroke = lerp(.73, 1, smoothstep(effort, 2.4, 4.2))
    drive.swing = .95 * stroke * Math.tanh(1.44 * ((1 - .1 * run) * split + .16 * splitSpeed))
    // Feet steer the pelvis directly. The shoulder girdle anticipates
    // the opposing plant, then the hands can follow it freely.
    pelvis.pull(-.194 * reach, dt, 48, .75)
    const pivot = clamp(0.084 * rot - 0.25 * sin(turn), -1, 1) * active
    drive.corner = pivot
    const squat = action && elapsed < takeoff ? sin((PI * elapsed) / takeoff) : 0
    const tuck = roll ? flight : 0
    const breathe = still ? 0 : 0.009 * sin(time * 2.7)
    // At walking speed the centre of mass passes over the planted leg.
    // At speed there is a flight interval and the impulses take over.
    const stepRise = .029 + .034 * run + .036 * (1 - run) *
      (1 - smoothstep(abs(split), .04, .604))
    const rise = heave.pull(stepRise * active -
      0.076 * squat, dt, 22 / mass, 0.52)
    const rising = brace * drive.balance
    let follow = 0, sway = 0, nodOffset = 0, recoil = 0, loadPitch = 0
    const supported = elastic && !fall && !action
    quietTime = action || fall || pace > .1 ? 0 : quietTime + dt
    const lean = joint.shiftWeight(dt, angle, momentum.x, momentum.z, planner.contact * pace, supported, quietTime)
    const response = drive.balance * (1 - .71 * flight)
    sway = response * .46 * Math.tanh(lean.z / .46)

    // The feet brake first. Let the chest take up the change in speed
    // and rebound before the head. Limit the swing after a hard stop.
    const severity = max(run, joint.pitchLoad)
    const rock = lerp(.345 - .14 * severity, .415 - .17 * severity, joint.give)
    recoil = response * rock * (1 - .25 * active) *
      Math.tanh(3.9 * joint.chestPitch)

    // The shoulder line leads with chestPitch. The neck follows the
    // slower weight shift, with less gain for a hard stop or reversal.
    const supportPitch = lean.x - lerp(.75, .54, joint.give) * active * min(0, lean.x)
    const gain = lerp(.72 - .45 * severity, 1.5 - .8 * severity, joint.give)
    nodOffset = response * gain * .424 * Math.tanh(supportPitch / .424)

    // On each plant, compress and pitch forward as the pelvis descends.
    // Filter the launch impulse and fade it out under acceleration.
    neutralRise += (rise - neutralRise) * (1 - exp(-dt * 5))
    const weight = supported ? active * (1 - smoothstep(abs(accel), .03, 0.24)) : 0
    const compression = neutralRise - rise - 0.105 * heave.speed
    const plantPressure = 0.04 * Math.tanh(compression / 0.04)
    stepLoad += (weight * plantPressure - stepLoad) * (1 - exp(-dt * 52))
    // The longer plant gives the spring more time to respond.
    loadPitch = 3.8 * (1 - 0.27 * run) * stepLoad

    // Bring both hands forward for balance on push-off and braking.
    // Let them swing freely again before the next idle glance.
    const rest = still ? 0 : smoothstep(quietTime, 1.15, 1.93)
    // The chest can rock back a second time at constant speed.
    // Only gather the hands when the feet are still accelerating.
    const launchLoad = smoothstep(speed - average, .08, .43)
    const pushOff = .85 * active * launchLoad * smoothstep(-recoil, .025, .175)
    drive.gather = supported ? (1 - run) * max(braking, pushOff) : 0
    // Foot braking ends before the weight of a swinging paw has
    // settled. Carry that load through the hand-off to passive motion.
    // A pivot also slows the belly, but the arms need to stay open.
    const straight = 1 - smoothstep(abs(rot), .65, 4.5)
    drive.walkCurl = lerp(.54, 1, straight)
    const stopLoad = supported ? braking * straight : 0
    drive.brakeFold = clamp(brakeFold.pull(stopLoad, dt, 15.2, .69), 0, 1)
    drive.followThrough = supported ? (1 - pace) * (1 - rest) : 0
    glance(attention, time, rest)
    follow = followLook.pull(attention.y, dt, 7, .77) * rest
    const { low, load: carried, windup, strain } = body.reach
    drive.compression = clamp(
      .15 * low + .095 * windup + 0.208 * squat -
        0.53 * min(0, rise) +
        impact.pull(0, dt, 19, 0.546) +
        0.029 * abs(accel) +
        0.145 * max(0, recoil) +
        (0.9 - 0.18 * run) * stepLoad +
        0.086 * tuck -
        breathe,
      -0.04,
      0.284,
    )
    // Use a smaller forward lean when inertia is already bending the spine.
    const stridePitch = (0.085 + (elastic ? 0.15 : 0.198) * run + .12 * pressure) * active
    const posture = pitch.pull(
      0.035 + stridePitch + .31 * low - .155 * carried - .18 * windup + strain.z +
        (elastic ? 0.064 : 0.236) * accel + 0.166 * squat +
        lerp(.156 * energy * flight, .46, bow) + .72 * rising + 0.3 * recoil,
      dt,
      15.4,
      0.672,
    )
    const theta = posture + 0.7 * recoil + loadPitch
    const tilt = bank.pull(
      -(.124 - .034 * run) * support - .266 * pivot - .084 * follow + .265 * sway - strain.x,
      dt, 18, .626,
    )
    const shoulderTurn = .211 * Math.tanh(2 * (.36 * split + .096 * splitSpeed)) * active
    const yaw = twist.pull(shoulderTurn - .122 * pivot + .256 * follow + strain.y, dt, 38, .613)
    const drift = shift.pull((.056 - .015 * run) * support + .088 * pivot + .051 * follow, dt, 18, .73)
    if (roll && air) {
      // Constant target angular momentum about the centre of mass.
      // The skeleton trails the angular drive, with no forced head pose.
      drive.spin = (2 * PI) / (touchdown.roll - takeoff)
      spin = min(2 * PI, spin + drive.spin * min(dt, elapsed - takeoff))
    } else drive.spin = spin = 0
    // Through a cut the belly can already be going the other way while
    // the shoulders and the heavier head are still travelling outwards.
    const corner = joint.turnWeight
    const upright = 1 - .86 * corner
    rotation.setFromEuler(euler.set(
      theta * upright + spin + combat.pitch, yaw + combat.twist, tilt * upright + combat.roll, 'XZY',
    ))
    joint.swing(rotation, .58)
    drive.up.copy(up).applyQuaternion(rotation)
    drive.right.copy(right).applyQuaternion(rotation)
    drive.forward.copy(forward).applyQuaternion(rotation)
    // Turn the head in response to the actual lag of the shoulder line.
    // Keep a separate horizon. An aim vector alone loses the roll.
    const lag = angle + atan2(body.right.z, body.right.x)
    const steer = 0.49 * Math.tanh(1.12 * lag + 0.035 * rot)
    // Keep the muzzle off a perfectly level track. The neck yields to
    // a load change and the nose follows the rising pelvis a beat later.
    const bounce = (neutralRise - rise) * (13 - 4 * run) + .11 * heave.speed
    const nod = lerp(.58, .84, joint.give) * clamp(bounce + .039 * reach, -.31, .31) * active *
      (1 - .56 * abs(accel)) * (action ? .42 : 1) *
      (1 - 0.5 * smoothstep(abs(recoil), .048, .24))
    const chinCorrection = still ? -.076 * accel : .09 * max(0, accel) + .5 * max(0, -recoil) * active
    const chin = spin + .31 * posture + .14 * recoil + .065 * loadPitch -
      .115 + .02 * pace + chinCorrection + .127 * rising
    const rollTarget = lerp(.21, .68, joint.give) * tilt + (1 + .7 * joint.give) * sway
    // Ease off the anticipatory gaze and let the chin trail the turn.
    const look = lerp(steer + .115 * active * split, -.18 * Math.tanh(.32 * rot), corner)
    rotation.setFromEuler(euler.set(
      lerp(spin - .1, chin + nod + nodOffset + (1.28 - body.reach.grip) * bow, upright) + attention.x + combat.nod,
      look + attention.y,
      (rollTarget - .27 * pivot) * upright + attention.z,
      'YXZ',
    ))
    joint.swing(rotation, 1.16)
    drive.headUp.copy(up).applyQuaternion(rotation)
    drive.headTurn = clamp(rot, -10, 10) * lerp(.66, .22, joint.give) * (1 - corner)
    drive.look.copy(forward).applyQuaternion(rotation)
    // Keep the driven point on its orbit during a roll. The hips and head
    // can then swing on opposite sides of it without changing travel.
    const liftArm = bellyOffset * (1 - drive.compression)
    const radius = rollRadius - liftArm
    const altitude = airborne + 0.466 + rise + breathe + rollRadius * (1 - cos(spin)) -
      .091 * rising - .103 * low - .06 * windup
    belly.set(drift, altitude + liftArm * cos(spin), -.016 * active - radius * sin(spin))
    belly.y -= combat.dip
    belly.z += combat.lean
    drive.liftSpeed = clamp(lift + (rise - lastRise) / dt + radius * drive.spin * sin(spin), -9, 9)
    lastRise = rise
    drive.run = run
    body.step(dt, dx, dz, angle, drive)
    badge?.advance(body,angle,dt)
    const headV = body.skull.v
    const rattle = clamp((headV.y - body.hips.v.y) * 0.17, -0.73, 0.73)
    const whip = clamp((headV.z - speed * cos(turn)) * 0.129, -0.73, 0.73)
    const inertia = clamp((headV.x - speed * sin(turn)) * 0.182, -0.6, 0.6)
    // In skull space a nod drags both ears back, while a turn loads one
    // ear before the other. Subtract translation before measuring either.
    let nodLag = 0, turnLag = 0
    direction.subVectors(body.nose.v, headV).applyQuaternion(inverse.copy(joint.rotation).invert())
    nodLag = clamp(direction.y * .047, -.13, .13)
    turnLag = clamp(direction.x * .035, -.17, .17)
    earSway.pull(.34 * inertia, dt, 19, .53)
    // A fall removes support in one tick. The brush has to gather
    // momentum before it sweeps aside, with the last segment trailing.
    if (joints.longTail) {
      sweep.pull(1.24 * (1 - drive.balance) + 1.3 * curl(), dt, panda ? 18 : 23, .72)
    }
    const wag = flick.pull(
      0.39 * inertia - 0.67 * pivot + 0.28 * reach + (still ? 0 : 0.145 * sin(time * 2.79)),
      dt,
      12,
      0.54,
    )
    tip.pull(wag - 0.49 * whip + .51 * sweep.value, dt, panda ? 9 : 12, .55)
    stem.pull(0.54 * whip - 0.38 * rattle - 0.26 * run, dt, 20, 0.438)
    for (const l of limbs) {
      const deflect = l.earFlex.pull(
        (bunny ? .878 : panda ? .598 : corgi ? .544 : .465) * (whip - .48 * rattle - .16 * run - l.s * .36 * inertia) +
          nodLag + l.s * turnLag,
        dt,
        bunny ? 12 : panda ? 18 : 21,
        0.481,
      )
      l.tipFlex.pull(0.7 * deflect, dt, bunny ? 10.7 : 15, 0.447)
      const { s, sole, segment } = l
      // Let each mitt twist behind its forearm. A turn loads the
      // two sides differently, even when both feet are still planted.
      const slip = segment.wrist.v.z - segment.elbow.v.z
      const rollTarget = (drive.armDrive ?? 0) * Math.tanh(.44 * slip + .82 * s * pivot)
      l.wristRoll.pull(still ? 0 : .32 * rollTarget, dt, 23, .56)
      // Preserve a point mass at each ankle while the motor is active,
      // so releasing the legs in mid-air inherits the current velocity.
      const f = segment.foot
      if (drive.balance > 0) {
        const ahead = s === lead
        const stride = 1 - flight
        const footX = lerp(sole.home, sole.x, .68)
        const footZ = sole.z * strideScale + .4 * followHip * body.hips.p.z
        toe.set(
          lerp(footX, s * .256, flight),
          0.135 + sole.y * liftScale * stride + height + (ahead ? 0.128 : 0.056) * flight,
          ankleZ + footZ * stride + (0.13 + (ahead ? 0.13 : -0.59) * energy) * flight * .72,
        )
        if (roll && air) {
          toe.y -= 0.924 + height
          toe.z += 0.17 * tuck
          toe.applyAxisAngle(right, spin)
          toe.y += 0.924 + height
        }
        if (action) {
          // The ballistics can rise faster than the pelvis, and the hips
          // keep descending after landing. Fold only as far as the belly
          // permits in the turning frame, leaving the planted sole alone.
          direction.subVectors(toe, body.hips.p).applyAxisAngle(right, -spin)
          const clearance = .258 - .082 * smoothstep(abs(direction.z), .07, .32)
          const excess = direction.y + clearance
          if (excess > -.035) {
            const lower = excess >= .035 ? excess : (excess + .035) ** 2 / .14
            const weight = smoothstep(elapsed, 0, .085) *
              (1 - smoothstep(elapsed - touchdown[action], .13, .271))
            toe.addScaledVector(vertical.copy(up).applyAxisAngle(right, spin), -lower * weight)
            toe.y = max(.135, toe.y)
          }
        }
        if (fall) {
          // The hips may still face backwards during recovery. Keep each
          // target on its side of the pelvis until the last weight shift.
          const offset = direction.subVectors(toe, body.hips.p).dot(body.right) * s
          const correction = max(0, abs(sole.home) - offset) * (1 - smoothstep(drive.balance, .94, 1))
          toe.addScaledVector(body.right, s * correction)
          toe.y = max(.135, toe.y)
        }
        combat.foot(toe, body.hips.p, s)
        // The walking motor updates after the wall solve, just like a
        // kick. Constrain the full paw before the ankle spring follows it.
        for (const w of body.walls) {
          if (toe.y > w.top + .18) continue
          const depth = .235 - (w.gap + w.x * toe.x + w.z * toe.z)
          if (depth > 0) {
            toe.x += depth * w.x
            toe.z += depth * w.z
          }
        }
        const previous = l.previousToe
        if (drive.balance === 1 && !fall && toe.y > .135) {
          // A lifted paw follows the moving contact target on a spring.
          // Express both targets in the same frame. Allow less lag on
          // short steps and none at touchdown, even when the paw glides.
          previous.applyAxisAngle(up, -angle)
          previous.x -= dx
          previous.z -= dz
          const step = 53 * dt
          direction.subVectors(toe, previous).addScaledVector(f.v, -dt)
          f.p.addScaledVector(direction, 2 * .72 * step).lerp(toe, step * step)
          const slack = min(.048, .45 * (toe.y - .135)) * lerp(.65, 1, flight)
          direction.subVectors(f.p, toe).clampLength(0, slack)
          f.p.addVectors(toe, direction)
        } else f.p.lerp(toe, drive.balance)
        previous.copy(toe)
        // Preserve the actual paw velocity, including glide during stance.
        if (drive.balance === 1) f.finish(dt)
      }
    }
  }
  function refitLeg(index: number) {
    const limb = limbs[index]!
    rotation.multiplyQuaternions(limb.leg.quaternion, limb.foot.quaternion)
    fitLeg(limb, rotation, joints)
  }
  function pose(still: boolean) {
    tail.scale.setScalar(1)
    const { up: u, right: r, forward: f, hips, skull } = body
    const { balance, compression } = drive
    // Use a continuous pitch while rolling, including through the
    // upside-down singularity of the usual yaw/pitch/roll convention.
    const angle = atan2(u.z, u.y)
    pitchAngle += atan2(sin(angle - pitchAngle), cos(angle - pitchAngle))
    if (!air && !fall) pitchAngle = angle
    torso.position.copy(hips.p).addScaledVector(u, bellyOffset * (1 - compression))
    torso.scale.set(1 + 0.378 * compression, 1 - compression, 1 + 0.411 * compression)
    badge?.pose(torso.scale)
    torso.rotation.order = 'XZY'
    torso.quaternion.setFromRotationMatrix(basis.makeBasis(r, u, f))
    if (!body.passenger) torso.rotation.x = pitchAngle
    inverse.copy(torso.quaternion).invert()
    hip.position.set(0, -bellyOffset, 0)
    const counter = pelvis.value - clamp(torso.rotation.y, -.51, .51)
    hip.rotation.set(-0.57 * pitch.value * balance, counter * balance, -0.79 * bank.value * balance)
    socket.scale.set(1 / torso.scale.x, 1 / torso.scale.y, 1 / torso.scale.z)
    neck.quaternion.copy(inverse).multiply(joint.rotation)
    const shock = clamp((0.9 - 2 * min(0.45, skull.p.y - 0.427)) * (1 - balance), 0, 1)
    const blink = still ? 0 : Math.pow(max(0, cos(time * 1.77 + 1.56)), 140)
    eyes.scale.y = 1 - 0.94 * max(blink, shock)
    muzzle.position.y = -0.12 + (still ? 0 : 0.006 * sin(time * 14) * (1 - pace))
    muzzle.scale.setScalar(1)
    for (const [i, brow] of brows.entries()) {
      brow.position.y = 0.152 + 0.016 * blink + 0.019 * (1 - balance)
      brow.rotation.z = (2 * i - 1) * (0.201 * run - 0.13 * shock)
    }
    crown?.rotation.set(stem.value, 0, -0.77 * bank.value + 0.533 * twist.value)
    const curling = curl()
    tail.rotation.set(0.296 + 0.084 * pace + 0.088 * stem.value, sweep.value + flick.value, 0)
    tailMid.rotation.set(0.096 + 0.26 * stem.value, tip.value, 0)
    tailEnd.rotation.set(0.113, tip.value * 0.43, 0)
    for (const l of limbs) {
      const { s, arm, hand, wrist, toes, pad, sole, segment, ear, earTip } = l
      const { shoulder, elbow } = segment
      arm.position.subVectors(shoulder.p, torso.position).applyQuaternion(inverse).divide(torso.scale)
      armQ.copy(torso.quaternion)
      aim(arm, armQ, shoulder.p, elbow.p)
      // Share the mirrored twist across the forearm and wrist so the
      // cuff stays round without moving the simulated palm or elbow.
      const turn = palmTurn.value + l.wristRoll.value * (1 - jumpArms.weight)
      const halfTurn = -.5 * s * lerp(turn, 1.12, body.reach.weight)
      aim(hand, armQ, elbow.p, segment.wrist.p, halfTurn)
      aim(wrist, armQ, segment.wrist.p, segment.pad.p, halfTurn)
      // Cup each paw until its own trailing mass bends the wrist back.
      if (palmTurn.value > 1e-5) {
        const cup = smoothstep(segment.pad.p.z - segment.wrist.p.z, -.065, .026)
        wrist.rotateZ(.5 * halfTurn * cup)
      }
      const wobble = l.earFlex.value
      ear.rotation.set(
        wobble - 0.26 * curling,
        0,
        earSplay(kind, s) +
          s * wobble * (bunny ? .443 : .286) + earSway.value,
      )
      earTip.rotation.set(l.tipFlex.value, 0, 0.25 * s * l.tipFlex.value)
      if (fall && bunny) {
        const ground = clamp((0.89 - skull.p.y) / 0.4, 0, 1)
        ear.rotation.x -= 0.63 * ground
        earTip.rotation.x -= 0.63 * ground
      }
      pad.copy(segment.foot.p)
      // The ankle may trail its target. Limit toe roll by the clearance
      // of the actual paw, including the fur at the end of the toes.
      const clearance = max(0, pad.y - .135)
      const rollWeight = sole.y > 0 ? min(1, clearance / sole.y) : 1
      const toeAngle =
        sole.pitch * (air || fall ? 0 : rollWeight) +
        (air ? (s === lead ? -0.196 : 0.769) * energy * (1 - (lift / launch) ** 2) : 0)
      const kick = combat.toeLift(s)
      // The lower shell blends the sole into the haunch. Preserve the
      // rounded pad as the ankle swings across the pelvis blend.
      l.foot.scale.set(1 + kick * .14, 1 + kick * .28, 1 + kick * .066)
      rotation.setFromEuler(euler.set(spin + lerp(toeAngle, -.98, kick), s * 0.188 + sole.yaw, 0))
      if (fall) {
        rotation.slerp(torso.quaternion, 1 - balance)
        const slope = toe.copy(forward).applyQuaternion(rotation).y
        pad.y = max(pad.y, 0.135 + 0.123 * max(0, -slope) + 0.027 * max(0, slope))
      }
      fitLeg(l, rotation, joints)
      toes.rotation.x = lerp(-0.35 * max(0, toeAngle) * smoothstep(clearance, 0, 0.092), .43, kick)
    }
  }
  function advance(
    distance: number,
    dt: number,
    turn: number,
    move: Stride,
    clock: number,
    still: boolean,
    render = true,
  ) {
    if (dt <= 0) return false
    handover = min(1, handover + dt / (fall || action ? .12 : .23))
    const angle = atan2(sin(move.facing - root.rotation.y), cos(move.facing - root.rotation.y))
    const steps = Math.ceil(dt * 240)
    for (let i = 1; i <= steps; i++) {
      time = still ? clock : clock - dt * (1 - i / steps)
      integrate(distance / steps, dt / steps, turn + angle * (1 - i / steps), angle / steps, move, still)
    }
    // Solve every physics tick. Skin only visible frames and the instant
    // the departing heel emits dust at its world-space contact point.
    if (render || (planner.push && run > 0.35 && !air && !fall)) skin(still, 0, move.facing)
    return (
      !!fall || !!action || !!combat.move || planner.active || pace > 0.002 || body.masses.some((p) => p.v.lengthSq() > 0.00036)
    )
  }
  function skin(still: boolean, clearance = 0, heading = root.rotation.y) {
    pose(still)
    if (handover < 1) {
      const weight = 1 - smoothstep(handover, 0, 1)
      for (const {joint, rotation, offset} of entry) {
        joint.quaternion.slerp(rotation, weight)
        joint.position.lerp(offset, weight)
      }
    }
    joints.fitHead()
    // The outside mitt can brush the ground in a cut even when both
    // the hips and shoulder line are above the usual fall thresholds.
    const lowPaw = min(body.arms[0]!.pad.p.y, body.arms[1]!.pad.p.y) < .28
    if (clearance < .32 && (fall || body.up.y < .77 || lowPaw || action || body.hips.p.y < .48)) {
      settle.floor(refitLeg, lowPaw || !!fall)
    }
    if (support && !air && !fall && !body.passenger) {
      // Keep the planted pad on its own step while the trunk crosses the
      // riser. Refit from the hip so the sewn thigh stays attached.
      const size = root.scale.x, c = size * cos(heading), s = size * sin(heading)
      for (let i = 0; i < limbs.length; i++) {
        const { pad } = limbs[i]!
        const x = root.position.x + c * pad.x + s * (pad.z + .025)
        const z = root.position.z - s * pad.x + c * (pad.z + .025)
        const level = (support(x, z, size, .155) - root.position.y) / size
        if (abs(level) < .003) continue
        pad.y += clamp(level, -.145, .18) * (1 - smoothstep(pad.y, .16, .45))
        refitLeg(i)
      }
    }
    settle.contact(body.walls, body.steps, refitLeg)
    // Only visual coordinates are relative to the elevated root. All
    // simulated masses keep ground-relative Y and their actual velocities.
    if (clearance) {
      torso.position.y -= clearance
      for (const l of limbs) {
        l.leg.position.y -= clearance
        l.pad.y -= clearance
      }
    }
  }
  function passive(held: boolean) {
    // A candidate might have been waving when it first entered reach.
    // Transfer the pose from the moment of contact, not the earlier scan.
    if (!body.passenger) {
      for (const { joint, rotation, offset } of entry) {
        rotation.copy(joint.quaternion)
        offset.copy(joint.position)
      }
    }
    limp = held
    body.passenger = true
    if (held) {
      fall = .18
      drive.balance = 0
      recovering = standRequested = false
      brace = 0
    } else standRequested = true
  }
  function carry(pos: XZ, yaw: number, dt: number, free: (x: number, z: number) => boolean) {
    if (drive.balance > 0) return
    const c = cos(yaw),
      s = sin(yaw)
    direction
      .copy(body.hips.p)
      .multiplyScalar(0.56)
      .addScaledVector(body.shoulders, 0.25)
      .addScaledVector(body.skull.p, 0.19)
    direction.y = 0
    direction.multiplyScalar((1 - exp(-dt * 25)) * root.scale.x).clampLength(0, dt * 12)
    const dx = c * direction.x + s * direction.z,
      dz = c * direction.z - s * direction.x
    if (free(pos[0] + dx, pos[1])) pos[0] += dx
    else if (abs(dx) > 0.0001) body.block(Math.sign(dx) * c, Math.sign(dx) * s)
    if (free(pos[0], pos[1] + dz)) pos[1] += dz
    else if (abs(dz) > 0.0001) body.block(-Math.sign(dz) * s, Math.sign(dz) * c)
  }
  function restore() {
    tail.scale.setScalar(1)
    for (const l of limbs) l.foot.scale.setScalar(1)
    sides.forEach((l, i) => l.arm.position.copy(shoulders[i]!))
    badge?.restore()
    head.scale.setScalar(1)
    torso.rotation.order = 'YXZ'
  }
  return {
    body,
    belly: torso,
    passive,
    skin,
    trigger,
    advance,
    restore,
    carry,
    query: () => ({
      action,
      attack: combat.move,
      hit: combat.landed,
      elapsed,
      phase: planner.phase,
      pace,
      run,
      contact: planner.contact,
      push: !air && !fall ? planner.push : 0,
      down: !!fall,
      // Use both ends of the body when support is lost. This stays
      // continuous through a mid-jump release and a head-first impact.
      elevation: fall ? (body.hips.p.y + body.skull.p.y) * .5 - .95 : action === 'jump' ? height : 0,
      air,
      height,
    }),
  }
}
