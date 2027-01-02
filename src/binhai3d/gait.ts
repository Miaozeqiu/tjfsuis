import { earSplay } from './plushEars'
import * as T from 'three'
import { Footwork, ankleZ } from './footwork'
import { ArmInertia } from './armInertia'
import { softContact } from './softContact'
import { glance } from './headJoint'
import type { Friend } from './plush'
import { bindStudent, fitLeg } from './plushSkin'
import * as poses from './stridePoses'

const { sin, cos, PI, exp, abs, max, min } = Math
const { smoothstep, lerp, clamp } = T.MathUtils
type Motion = {
  turnRate?: number; braking?: number; facing?: number; anticipation?: number
}
export type Trick = keyof typeof poses.touchdown

// Damped spring integrated in small steps even on a slow frame. Keep
// inertia on a per-student basis, including when the camera changes.
class Spring {
  value = 0
  velocity = 0
  move(target: number, dt: number, rate: number, damping = 0.64) {
    while (dt > 0) {
      const h = min(dt, 1 / 90)
      this.velocity += h * rate * ((target - this.value) * rate - 2 * damping * this.velocity)
      this.value += h * this.velocity
      dt -= h
    }
    return this.value
  }
}

export function rig(root: T.Group, kind: Friend) {
  const joints = bindStudent(root, kind)
  const {
    torso,
    socket,
    neck: neckJoint,
    eyes,
    crown,
    brows,
    muzzle,
    hip,
    tail,
    tailMid,
    tailEnd,
    scarf,
    ribbon,
    sides: limbs,
  } = joints
  const mass = { nemo: 1.045, capy: 1.16, panda: 1.05, bunny: 0.84, otter: 0.95 }[kind]
  const steps = new Footwork(kind)
  const focus = new T.Vector3()
  const sides = limbs.map((part, i) => ({
    ...part,
    shoulderX: part.arm.position.x,
    pad: new T.Vector3(),
    inertia: new ArmInertia(part.s, mass),
    loose: new Spring(),
    tip: new Spring(),
    swingArm: new Spring(),
    elbow: new Spring(),
    paw: steps.feet[i]!,
  }))
  const ankle = new T.Quaternion(),
    target = new T.Euler()
  const pads = sides.map(({ pad }) => pad)
  let settle: ReturnType<typeof softContact> | undefined
  function refitLeg(i: number) {
    const limb = sides[i]!
    ankle.multiplyQuaternions(limb.leg.quaternion, limb.foot.quaternion)
    fitLeg(limb, ankle, joints)
  }
  const bunny = kind === 'bunny',
    capy = kind === 'capy',
    panda = kind === 'panda'
  const sway = new Spring(),
    shoulders = new Spring(),
    neck = new Spring(),
    heft = new Spring(),
    nod = new Spring(),
    lean = new Spring(),
    wave = new Spring(),
    lag = new Spring(),
    trail = new Spring(),
    curl = new Spring(),
    look = new Spring(),
    tuft = new Spring(),
    recoil = new Spring()
  let phase = 0,
    pace = 0,
    run = 0,
    elapsed = 0,
    speedMemory = 0,
    launchSide = 1,
    launchSpeed = 0,
    action: Trick | undefined
  function trigger(next: Trick) {
    if (action) return false
    action = next
    launchSpeed = 0
    elapsed = 0
    return true
  }
  function reset() {
    action = undefined
    phase = pace = run = elapsed = 0
    speedMemory = launchSpeed = 0
    launchSide = 1
    steps.reset()
    for (const side of sides) side.inertia.reset()
    for (const spring of [
      sway,
      shoulders,
      neck,
      heft,
      nod,
      lean,
      wave,
      lag,
      trail,
      curl,
      look,
      tuft,
      recoil,
      ...sides.flatMap((x) => [x.loose, x.tip, x.swingArm, x.elbow]),
    ])
      spring.value = spring.velocity = 0
  }
  function advance(travel: number, dt: number, turn: number, motion?: Motion) {
    if (dt <= 0) return
    const speed = travel / dt
    const wasActive = !!action || steps.active || pace > 0.003
    const angle = motion?.facing === undefined ? (motion?.turnRate ?? 0) * dt : motion.facing - root.rotation.y
    const change = Math.atan2(sin(angle), cos(angle))
    const effort = max(speed, abs(change / dt) * 0.135)
    const walking = smoothstep(effort, 0.01, 0.186) * (0.31 + 0.69 * smoothstep(effort, 0, 2.45))
    const sprint = smoothstep(speed, 2.5, 5.55)
    // The mass lags the feet. Deliberately underdamped so an abrupt
    // halt produces a short backwards rock and a smaller settling nod.
    const acceleration = clamp((speed - speedMemory) * 0.45 - (motion?.braking ?? 0) * 0.62, -1, 1)
    recoil.move(acceleration, dt, 15, 0.47)
    speedMemory += (speed - speedMemory) * (1 - exp(-dt * 7.4))
    pace += (walking - pace) * (1 - exp(-dt * 20))
    run += (sprint - run) * (1 - exp(-dt * 13))
    if (action === 'jump' && elapsed + dt >= poses.jumpApex && elapsed < poses.touchdown.jump) {
      steps.prepareLanding(launchSide, speed, turn, run)
      const remaining = elapsed + dt - poses.touchdown.jump
      if (remaining > 1e-7) steps.advance(remaining * speed, remaining, turn, (change * remaining) / dt, run)
    } else steps.advance(travel, dt, turn, change, run)
    for (const side of sides) side.inertia.move(min(speed, 8), turn, change, dt)
    phase = steps.phase
    // Look towards the intended path before committing the chest. Feet
    // can still be moving across it during a sharp change of direction.
    look.move(clamp((motion?.anticipation ?? 0) * 0.54 + (change / dt) * 0.052, -0.88, 0.88), dt, 24, 0.79)
    lean.move(clamp((0.094 * change) / dt - 0.29 * sin(turn), -1, 1) * pace, dt, 14, 0.62)
    if (action) {
      // Keep the last lead paw through the flight. The ground cycle can
      // continue underneath without switching knees in mid-air.
      if (action === 'jump' && elapsed < poses.takeoff && elapsed + dt >= poses.takeoff) {
        const [right, left] = steps.feet
        launchSide = left.z + 0.35 * left.y >= right.z + 0.35 * right.y ? 1 : -1
        launchSpeed = smoothstep(speed, 0.24, 5.1)
      }
      elapsed += dt
      if (elapsed > (action === 'jump' ? 0.92 : 1.02)) action = undefined
    }
    return wasActive || !!action || pace > 0.003 || abs(lean.value) > 0.003 || abs(recoil.value) > 0.004
  }
  function pose(time: number, dt: number, attention: number, greeting: boolean, still: boolean) {
    const t = elapsed,
      roll = action === 'roll',
      jump = action === 'jump'
    const airborne = roll || jump
    const end = action ? poses.touchdown[action] : 0
    const flight = airborne ? poses.flightFraction(t, end) : 0
    const arc = 4 * flight * (1 - flight)
    const hop = jump ? arc : 0
    const leap = hop * launchSpeed
    const gather = jump ? 1 - smoothstep(abs(t - poses.takeoff), 0, 0.082) : 0
    const wind = airborne && t < poses.takeoff ? sin((PI * t) / poses.takeoff) : 0
    const impact = airborne && t > end ? sin((PI * (t - end)) / 0.24) * exp(-(t - end) * 6) : 0
    const tuck = roll ? sin(PI * flight) : 0
    const airborneY = arc * (roll ? 0.49 : bunny ? 1.175 : 0.996)
    const gait = pace * (1 - arc),
      sprint = run * gait
    const cycle = phase / (2 * PI)
    const beatPhase = cycle * 2
    const height = lerp(poses.walking.rise(beatPhase), poses.running.rise(beatPhase), run)
    const bow = lerp(poses.walking.nod(beatPhase), poses.running.nod(beatPhase), run)
    const gaitSin = -poses.shift(cycle + 0.09 * run) * gait
    const twist = poses.twist(cycle) * gait
    const drift = still ? 0 : 1 - arc
    const carry = clamp((sides[0]!.inertia.z + sides[1]!.inertia.z) * drift, -0.39, 0.43)
    const lateralDrift = clamp((sides[0]!.inertia.x + sides[1]!.inertia.x) * drift, -0.33, 0.33)
    const bounce = bunny ? 1.24 : capy ? 0.9 : panda ? 1 : 1.08
    const breath = sin(time * (capy ? 2.33 : 3.16))
    const bob = (2 * height - 1) * gait
    const drive = clamp(recoil.value, -1, 1) * (1 - arc)
    const brake = max(0, -drive)
    const pushing = max(0, drive)
    // The planted side compresses under the body and rebounds on takeoff.
    const weight = heft.move((gait - bob) * 0.5, dt, 45 / mass, 0.69)
    const squish =
      0.185 * wind + 0.31 * impact + 0.186 * tuck + 0.054 * weight + 0.071 * abs(drive) - 0.084 * hop
    const lift = bounce * (0.011 + height * (0.076 + 0.094 * run)) * gait
    const greetingWeight = wave.move(greeting ? 1 : 0, dt, 13, 0.83)
    glance(focus, time, still ? 0 : (1 - greetingWeight) * (1 - gait) * (1 - arc))
    const bank = lean.value
    const wander = 0.035 * sin(time * 3.1 + 0.24) + 0.028 * sin(time * 5.2)
    const tilt = sway.move(
      -mass * (0.142 - 0.037 * run) * poses.shift(cycle + 0.09) * gait -
        0.246 * bank +
        0.094 * launchSide * leap +
        wander +
        0.093 * greetingWeight,
      dt,
      18,
      0.58,
    )
    const yaw = shoulders.move(
      (0.232 + 0.066 * run) * poses.twist(cycle + 0.095) * gait +
        0.054 * sin(time * 1.41) -
        0.265 * bank +
        0.24 * focus.y +
        0.21 * launchSide * leap,
      dt,
      20,
      0.61,
    )
    const pitch = clamp(
      nod.move(
        0.083 * gait +
          0.306 * sprint +
          0.24 * wind +
          0.46 * impact -
          0.095 * arc +
          (0.29 + 0.19 * flight) * leap +
          0.268 * drive +
          0.065 * bank * bank,
        dt,
        17,
        0.57,
      ) +
        bow * gait,
      -0.36,
      0.789,
    )
    const give = neck.move(-0.72 * pitch + 0.056 * bob - 0.09 * drive, dt, 16 / mass, 0.56)
    const delay = lag.move(
      0.096 * breath - 0.15 * bob - 0.37 * arc + 0.61 * impact + 0.17 * wind - 0.33 * sprint,
      dt,
      12,
      0.44,
    )
    // Roll around the body's centre of mass. The contact shadow stays
    // on the ground; the head tucks and the legs fold toward the belly.
    const spin = roll ? 2 * PI * smoothstep(flight, 0, 1) : 0
    const rise = airborneY + lift
    torso.position.set(
      -(0.108 - 0.032 * run) * mass * gaitSin + 0.121 * bank + 0.019 * breath + 0.134 * lateralDrift,
      0.676 + rise - 0.283 * squish + 0.009 * breath + 0.21 * tuck,
      0.019 * gait + 0.023 * sprint + 0.047 * drive - 0.033 * weight + 0.086 * carry,
    )
    torso.scale.set(1 + 0.42 * squish, 1 - squish + 0.012 * breath, 1 + 0.48 * squish)
    torso.rotation.set(pitch + spin, yaw, tilt, 'YXZ')
    // The pelvis counter-rotates against the shoulder line. Keep the
    // neck and face clear of the scarf even during deep compression.
    hip.rotation.set(-pitch * 0.72, -yaw - 0.207 * twist, -tilt * 0.87)
    hip.position.x = -0.046 * bank + 0.027 * gaitSin
    const swivel = neckJoint
    swivel.rotation.set(
      -0.042 + give + delay * 0.27 + 0.48 * tuck - 0.15 * greetingWeight + 0.28 * carry,
      0.088 * sin(time * 1.67) + attention - yaw * 0.69 + look.value - 0.137 * bank,
      0.064 * sin(time * 2.31) - tilt * 0.49 - 0.118 * greetingWeight + 0.048 * sin(phase - 0.84) * gait,
    )
    swivel.rotation.x += focus.x
    swivel.rotation.y += focus.y
    swivel.rotation.z += focus.z
    socket.scale.set(1 / torso.scale.x, 1 / torso.scale.y, 1 / torso.scale.z)
    if (crown) {
      // The stem bends past neutral on braking and trails a nod. Short,
      // stiffer fur on the otter responds less than the capy's leaves.
      const flex = tuft.move(
        -0.43 * sprint + 0.94 * carry - 0.18 * bob + 0.91 * impact - 0.34 * arc,
        dt,
        21,
        0.45,
      )
      const length = capy ? 1 : 0.48
      crown.rotation.set(length * flex, 0, length * (-0.96 * lateralDrift + 0.62 * tilt + 0.2 * yaw))
    }
    const blink = still ? 0 : Math.pow(max(0, cos(time * 1.77 + 1.56)), 140)
    eyes.scale.y = (1 - 0.95 * max(blink, tuck, impact)) * (1 - 0.12 * greetingWeight + 0.09 * arc)
    // Brief paired sniffs between greetings, and a small anticipation
    // in the brows before take-off. Whiskers move with their roots.
    const sniff = still
      ? 0
      : max(0, cos(time * (bunny ? 2.27 : 1.54))) * sin(time * (bunny ? 21 : 16)) * (1 - gait)
    muzzle.position.y = -0.12 + (bunny ? 0.016 : 0.009) * sniff + 0.017 * greetingWeight
    muzzle.scale.set(
      1 + 0.089 * greetingWeight + 0.039 * impact,
      1 - 0.087 * greetingWeight + 0.08 * sniff,
      1 + 0.053 * sniff,
    )
    for (let j = 0; j < 2; j++) {
      const brow = brows[j]!
      const side = j * 2 - 1
      brow.position.y =
        0.152 + 0.023 * greetingWeight + 0.023 * arc - 0.029 * wind - 0.016 * blink + side * 0.014 * attention
      brow.rotation.z = side * (0.151 * greetingWeight + 0.287 * sprint - 0.112 * wind)
    }
    // Fold the brush across the back on the way out of a somersault;
    // otherwise its free end gets pinned underneath the landing paw.
    const fold = roll ? smoothstep(flight, 0.34, 0.63) * (1 - smoothstep(flight, 0.82, 0.994)) : 0
    tail.scale.setScalar(1)
    tail.rotation.set(
      0.265 + 0.122 * sin(time * 2.62) + 0.17 * delay + 0.081 * sprint + 0.55 * brake,
      lerp(
        (panda ? 0.4 : 0.26) * sin(time * 2.46) + 0.45 * gait * sin(phase - 0.84) - 0.46 * bank + 1.36 * tuck,
        1.36,
        fold,
      ),
      0,
    )
    const swingTail = trail.move(
      0.28 * sin(time * 2.49 - 0.31) + 0.29 * gait * sin(phase - 0.79) - 0.58 * bank - 0.56 * lateralDrift,
      dt,
      11,
    )
    const followTail = curl.move(0.21 * delay + 0.41 * swingTail + 0.29 * arc, dt, 10, 0.55)
    tailMid.rotation.set(0.087 + 0.24 * delay - 0.13 * sprint, lerp(swingTail, 0.75, fold), 0.07 * breath)
    tailEnd.rotation.set(0.096 + followTail * 0.46, followTail, 0.11 * delay)
    ribbon?.rotation.set(
      0.23 + delay * 0.59 + 0.43 * sprint + 0.12 * sin(time * 7),
      0.17 * bank,
      0.14 * gaitSin,
    )
    scarf?.rotation.set(
      0.36 + 0.17 * breath + 0.64 * gait + 0.41 * sprint + delay,
      0.082 * sin(time * 4),
      0.16 + tilt * 1.48 + 0.13 * gaitSin,
    )
    const beat = time * (capy ? 7.5 : bunny ? 12.4 : panda ? 10.6 : 9.1)
    for (const limb of sides) {
      const { s, arm, hand, wrist, toes, ear, earTip, loose, tip, swingArm,
        elbow, inertia, pad, paw } = limb
      const leadLeg = s === launchSide
      const leadArm = !leadLeg
      const waveUp = s === -1 ? greetingWeight : 0
      const follow = loose.move(
        delay + 0.27 * s * gaitSin + 0.23 * bank + 0.153 * bob + 0.48 * carry + 0.11 * sin(3.27 * time + s),
        dt,
        bunny ? 9 : 15,
        0.47,
      )
      ear.rotation.y = 0
      ear.rotation.z =
        earSplay(kind, s) +
        s * follow * (bunny ? 0.7 : 0.37) -
        (bunny ? 0.61 : 0.24) * lateralDrift
      ear.rotation.x = (bunny ? -.06 : 0) + follow - 0.42 * sprint - 0.91 * tuck
      const flop = tip.move(follow + 0.27 * waveUp - 0.18 * recoil.value, dt, bunny ? 10 : 18, 0.46)
      const twitch = sin(time * 25 + s) * Math.pow(max(0, sin(time * 1.61 + s)), 24)
      earTip.rotation.set((bunny ? 0.67 : 0.41) * flop + 0.079 * twitch, 0, s * (0.112 * twitch + 0.258 * flop))
      // Swing across the planted foot. The arms lag independently when
      // accelerating, and open on the outside of a corner for balance.
      const sideCycle = cycle + (s > 0 ? 0 : 0.5)
      const pump = poses.reach(sideCycle + 0.062)
      const outside = max(0, -s * bank)
      const throwZ = drift * clamp(inertia.z, -0.28, 0.28)
      const throwX = drift * clamp(inertia.x, -0.3, 0.3)
      const reachInAir = leap * (leadArm ? -0.524 : 1.62) * (1.19 - 0.39 * flight)
      const pendulum =
        swingArm.move(
          (pump * (0.598 + 0.257 * run) - 0.047) * gait * (1 - 0.19 * s * bank) +
            0.082 * pushing -
            0.36 * brake +
            0.124 * s * bank,
          dt,
          27 / mass,
          0.64,
        ) -
        1.32 * throwZ +
        reachInAir
      const forwardReach = max(0, -pendulum)
      const release = poses.sweep(sideCycle) * gait
      const foldArm = poses.bend(sideCycle + 0.04)
      const flopHand = elbow.move(
        -0.1 * (gait + waveUp) -
          (0.354 + 0.41 * run) * foldArm * gait -
          0.019 * swingArm.velocity -
          0.49 * tuck -
          0.18 * brake -
          (leadArm ? 0.14 : 0.11) * leap,
        dt,
        22 / mass,
        0.64,
      )
      arm.position.x = limb.shoulderX
      arm.position.y = 0.324 + 0.11 * max(0, -s * tilt) + 0.014 * weight + 0.013 * forwardReach
      arm.position.z = -0.019 - 0.054 * pendulum
      arm.rotation.x = clamp(
        -0.018 + pendulum - 0.89 * pitch * gait - 0.86 * tuck - 0.66 * arc + 0.38 * waveUp,
        -1.53,
        1.14,
      )
      // Rest the forearm against the same curved flank used by the live
      // controller. Release this offset when the paw reaches or waves.
      const relaxed = (1 - gait) * (1 - waveUp) * (1 - arc)
      arm.rotation.z =
        s *
        (0.164 + (capy ? .282 : kind === 'otter' ? .196 : .229) * relaxed +
          0.012 * breath +
          0.105 * gait +
          0.108 * sprint +
          0.184 * release +
          max(-0.137, 1.24 * s * throwX) +
          0.226 * brake +
          0.41 * outside +
          0.048 * max(0, s * bank) +
          waveUp * (1.97 + 0.145 * sin(beat)) +
          1.15 * arc -
          0.94 * tuck -
          (leadArm ? 0.93 : 0.75) * leap)
      hand.rotation.x = -0.068 + flopHand - 0.63 * throwZ
      hand.rotation.y = -s * (0.12 * (1 - waveUp) * (1 - 0.74 * gait) * (1 - arc) + 0.29 * forwardReach)
      hand.rotation.z =
        0.56 * throwX +
        s *
          (-0.074 * (1 - waveUp) * (1 - gait) * (1 - arc) - 0.156 * relaxed +
            0.084 * follow +
            0.425 * waveUp * sin(beat - 0.65) +
            0.28 * arc -
            0.29 * leap -
            0.211 * forwardReach +
            0.091 * release)
      wrist.rotation.set(
        -0.12 * follow + 0.106 * gaitSin * s - 0.026 * elbow.velocity,
        0.12 * bank - s * 0.072 * (1 - waveUp) * (1 - gait),
        0.21 * waveUp * sin(beat - 0.82) - 0.096 * s * forwardReach,
      )
      // Compress the leading knee, let the rear toe drag, then reach
      // for the ground with the heel as the running gait takes over.
      const late = smoothstep(flight, 0.48, 0.92)
      const footZ = paw.z * (1 - arc) + leap * (leadLeg ? 0.11 + 0.064 * late : -0.69 + 0.21 * late)
      const foldLeg = (leadLeg ? 0.137 - 0.1 * late : 0.045 + 0.098 * late) * leap
      const strideBlend = (1 - arc) * (1 - gather)
      const footY = 0.135 + paw.y * strideBlend + foldLeg
      const hipY = 0.357 + lift - 0.14 * squish + 0.036 * s * gaitSin
      // Let the thigh socket travel with the leading side of the pelvis.
      // Overextending a short leg here stretches the fur over the knee.
      const rotateHip = s * 0.041 * twist + 0.22 * footZ
      const forward = footZ + 0.215 * arc + 0.104 * tuck - rotateHip
      const down = max(0.055, hipY - footY + 0.038 * arc)
      const hipOffset = hipY + airborneY + 0.22 * tuck - torso.position.y
      // Counter-rotate the sole, easing onto the toe and striking with
      // the heel. The complete roll is applied once about the actor.
      const toe =
        paw.pitch * strideBlend + s * 0.32 * (arc - leap) + (leadLeg ? -0.21 - 0.16 * late : 0.94) * leap
      toes.rotation.x = -0.36 * max(0, toe) * smoothstep(paw.y, 0, 0.097) + 0.11 * tuck
      ankle.setFromEuler(target.set(spin + toe, s * 0.188 + paw.yaw * (1 - arc), 0))
      // Carry the same hip anchors into and out of player control.
      const relativeY = hipOffset - down
      pad.set(
        lerp(paw.x, s * 0.256, arc),
        torso.position.y + cos(spin) * relativeY - sin(spin) * forward,
        ankleZ + rotateHip + sin(spin) * relativeY + cos(spin) * forward,
      )
      fitLeg(limb, ankle, joints)
    }
    joints.fitHead()
    if (roll) {
      // A long ear or tail can touch first on a somersault. Only the
      // inverted trick needs a full skin pass on a roaming student.
      settle ??= softContact(joints, pads)
      settle.floor(refitLeg, true)
    }
  }
  return {
    joints,
    swivel: neckJoint,
    pads,
    pose,
    advance,
    trigger,
    reset,
    query: () => ({ action, elapsed, phase, pace, run, contact: steps.contact, push: steps.push }),
  }
}
