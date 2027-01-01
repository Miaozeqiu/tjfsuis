// Quality retains the native/adaptive path. The other two start with
// reduced coverage immediately, before a fast turn can miss 16 frames.
export const profiles = { quality: '画质优先', balanced: '均衡', speed: '帧率优先' } as const
export type RenderProfile = keyof typeof profiles

// Shared by the per-step check and the full age/distance check measured
// from the last actual environment render. Neither can extend the other.
export const speedReuse = { ms: 38, distanceSq: 0.042 } as const

export function renderProfile(value: string | null): RenderProfile {
  return value === 'quality' || value === 'speed' ? value : 'balanced'
}

// All sizes are drawing-buffer pixels. The separate first-person camera
// and the HUD always share the native canvas, including while sprinting.
export function motionBudget(width: number, height: number, density: number, profile: RenderProfile) {
  const fast = profile === 'speed'
  const pixels = width * height
  if (profile === 'quality' || pixels < 640000) return
  // A dense display already has a motion scale. Do not multiply it by
  // another factor or dip below it under load.
  const floor = density < 1 ? density : Math.sqrt((fast ? 800000 : 1100000) / pixels)
  // At Full HD, keeping the original pixel grid costs little more than
  // downscaling and reconstructing it. Preserve the window mullions and
  // lettering through motion until sustained frame times call for relief.
  const standard = pixels <= 2350000 ? 1 : 0.9
  const normal = Math.min(density, Math.max(floor, fast ? 0.75 : standard))
  const busy = Math.min(normal, Math.max(floor, fast ? 0.7 : 0.85))
  // Spend the samples on spatial detail on large targets. Small buffers
  // benefit more from retaining a second coverage sample along thin edges.
  // On high-DPI windows the existing density limit can hold the scene
  // near 1.11 MP even with a very large final composite. Drop the extra
  // coverage sample there instead of shrinking that scene a second time.
  const single = fast || pixels * normal * normal >= 1350000 || (density < 1 && pixels >= 2200000)
  return { normal, busy, single }
}
