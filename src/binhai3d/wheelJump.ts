export const wheelModes = { off: '关闭', up: '上滚', down: '下滚', both: '双向' } as const
export type WheelJump = keyof typeof wheelModes

export function wheelPreference(saved: string | null): WheelJump {
  // Older versions stored only the explicit down-wheel switch.
  if (saved === '1') return 'down'
  if (saved === '0') return 'off'
  return saved === 'up' || saved === 'down' || saved === 'off' ? saved : 'both'
}

export function jumpsOnWheel(mode: WheelJump = 'both', direction: 'up' | 'down') {
  return mode === 'both' || mode === direction
}
