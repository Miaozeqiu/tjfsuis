import type { PerspectiveCamera, Vector3 } from 'three'

// An explicit quality selection keeps the stationary sampling grid.
// The other two can split the campus and live foreground in motion.
export const profiles = { quality: '画质优先', balanced: '均衡', speed: '帧率优先' } as const
export type RenderProfile = keyof typeof profiles

// The near plane reveals much less new scenery moving into the picture
// than strafing past it. Only extend the longer range for an approach.
// The limits apply to *both* the step and the last real colour/depth pair.
export const shortView = { ms: 26, distanceSq: 0.017, approachMs: 26, approachSq: 0.017 }
const walkingView = { ...shortView, approachMs: 36, approachSq: 0.047 }
const speedView = { ms: 38, distanceSq: 0.042, approachMs: 38, approachSq: 0.047 }
const busyView = { ...speedView, approachMs: 52, approachSq: 0.105 }

export function landscapeBudget(fast: boolean, pressure: boolean) {
  return pressure ? busyView : fast ? speedView : walkingView
}

export function withinView(camera: PerspectiveCamera, eye: Vector3, ms: number, limit: typeof shortView) {
  if (!(ms > 0 && ms < limit.approachMs)) return false
  const sq = eye.distanceToSquared(camera.position)
  if (ms < limit.ms && sq < limit.distanceSq) return true
  if (sq >= limit.approachSq) return false
  const v = camera.matrixWorld.elements
  const forward = (eye.x - camera.position.x) * v[8] + (eye.z - camera.position.z) * v[10]
  return forward > 0 && forward * forward > 0.82 * sq
}

export function renderProfile(value: string | null): RenderProfile {
  return value === 'quality' || value === 'speed' ? value : 'balanced'
}

// Above Full HD avoid keeping two large multisample buffers under load.
export const fullCoverageLimit = 2_350_000

// All sizes are drawing-buffer pixels. The separate first-person camera
// and the HUD always share the native canvas, including while sprinting.
export function motionBudget(width: number, height: number, density: number, profile: RenderProfile, msaa = true) {
  const fast = profile === 'speed'
  const pixels = width * height
  if (profile === 'quality' || pixels < 640000) return
  // A dense display already has a motion scale. Do not multiply it by
  // another factor or dip below it under load.
  const floor = density < 1 ? density : Math.sqrt((fast ? 800000 : 1100000) / pixels)
  const standard = pixels <= fullCoverageLimit ? 1 : 0.9
  const base = Math.min(density, Math.max(floor, fast ? 0.75 : standard))
  const busy = Math.min(base, Math.max(floor, fast ? 0.7 : 0.85))
  // Share the native MSAA surface up to the 2100 x 1575 desktop canvas.
  // This also saves allocating two history textures and a scaled colour /
  // depth pair on Retina. Keep the old pixel floor for sustained overload.
  const native = msaa && !fast && pixels >= 1350000 && pixels <= 3310000
  const layered = native || fast || pixels * base * base >= 1350000 || (density < 1 && pixels >= 2200000)
  return { normal: native ? 1 : base, busy, layered, native }
}
