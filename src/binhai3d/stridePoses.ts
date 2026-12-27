// Share contact times across the actor, input handling, camera and dust.
export const takeoff = 0.12
export const touchdown = { jump: 0.68, roll: 0.774 } as const
export const jumpApex = (takeoff + touchdown.jump) / 2

export function flightFraction(time: number, end: number) {
  return Math.max(0, Math.min(1, (time - takeoff) / (end - takeoff)))
}

// The two contacts are the only clock. Curves wrap through the first key
// with a continuous tangent, and flatten at authored extremes so an elbow
// or wrist won't overshoot a hold when the frame rate changes.
function loop(...keys: number[]) {
  const n = keys.length
  const slopes = keys.map((key, i) => {
    const a = key - keys[(i + n - 1) % n]!
    const b = keys[(i + 1) % n]! - key
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return (cycle: number) => {
    const x = (cycle - Math.floor(cycle)) * n
    const i = Math.floor(x) % n
    const j = (i + 1) % n
    const t = x - Math.floor(x)
    const blend = t * t * (3 - 2 * t)
    return keys[i]! + (keys[j]! - keys[i]!) * blend + t * (1 - t) * ((1 - t) * slopes[i]! - t * slopes[j]!)
  }
}

// One step starts at first contact. In a walk the body rises over the
// support leg. In a sprint it stays low over that leg and rises in flight.
// The shoulders dip after the hips take the load.
export const walking = {
  rise: loop(0.28, 0, 0.11, 0.48, 0.93, 1, 0.87, 0.64),
  nod: loop(-0.042, 0.007, 0.066, 0.058, 0.029, 0.005, -0.03, -0.054),
}
export const running = {
  rise: loop(0.32, 0.04, 0, 0.18, 0.52, 0.84, 1, 0.79),
  nod: loop(-0.011, 0.032, 0.073, 0.067, 0.012, -0.033, -0.053, -0.041),
}

// A full stride, starting when the foot on this side touches down.
// At the passing pose the elbow leads. The relaxed paw keeps swinging
// underneath it, curls in front and hangs there as the shoulder reverses.
export const shift = loop(0.16, 0.74, 1, 0.82, -0.16, -0.74, -1, -0.82)
export const twist = loop(0.96, 0.6, 0.04, -0.76, -0.96, -0.6, -0.04, 0.76)
export const reach = loop(0.94, 0.71, 0.02, -0.79, -1, -0.81, -0.12, 0.71)
export const bend = loop(0.19, 0.12, 0.36, 0.69, 1, 0.93, 0.76, 0.52)
export const sweep = loop(0.7, 1, 0.63, 0.09, 0, 0.04, 0.19, 0.4)
