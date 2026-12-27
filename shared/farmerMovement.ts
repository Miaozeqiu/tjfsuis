/**
 * Farmer movement + walk/run anim from Stardew 1.6 Farmer / FarmerSprite.
 *
 * Sheet: Characters/Farmer/farmer_base (16×32 cells).
 * FarmerSprite.UpdateSourceRect uses a fixed 96px row stride (6 frames),
 * NOT the texture width: (frame*16 % 96, frame*16/96*32, 16, 32).
 */

export const FARMER_WALKING_SPEED = 2
export const FARMER_RUNNING_SPEED = 5
/** Farmer.movementMultiplier */
export const FARMER_MOVEMENT_MULTIPLIER = 0.066

export const FARMER_SPRITE_W = 16
export const FARMER_SPRITE_H = 32
/** farmer_base texture width (1.6 Content = 288) — art size only, not source-rect stride */
export const FARMER_SHEET_W = 288
/** FarmerSprite.UpdateSourceRect row width (6 × SpriteWidth) */
export const FARMER_SOURCE_ROW_W = 96

export type FarmerMoveDir = 'down' | 'right' | 'up' | 'left'

export type FarmerAnimFrame = {
  /** Absolute frame index on farmer_base (AnimatedSprite.CurrentFrame). */
  frame: number
  /** FarmerSprite.AnimationFrame.milliseconds */
  ms: number
  /** Texture-space Y bob → world = yOff * zoom (FarmerRenderer.positionOffset.Y). */
  yOff?: number
  /** Horizontal flip (walk/run left). */
  flip?: boolean
  /**
   * FarmerSprite.AnimationFrame.armOffset.
   * Walk/run default = 6 (secondaryArm false). Carry = 12. Hide = -1.
   */
  armOffset?: number
}

/** Default armOffset when not bathing / hiding arms. */
export const FARMER_ARM_OFFSET_WALK = 6

/** FarmerRenderer.featureYOffsetPerFrame — used by Farmer.DrawShadow scale. */
export const FEATURE_Y_OFFSET_PER_FRAME: number[] = [
  1, 2, 2, 0, 5, 6, 1, 2, 2, 1, 0, 2, 0, 1, 1, 0, 2, 2, 3, 3, 2, 2, 1, 1, 0, 0, 2, 2, 4, 4,
  0, 0, 1, 2, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, -2, -1, 1, 1, 0, -1, -2, -1, -1, 5, 4, 0, 0, 3,
  2, -1, 0, 4, 2, 0, 0, 2, 1, 0, -1, 1, -2, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, -1, -1, -1,
  -1, 1, 1, 0, 0, 0, 0, 4, 1, 0, 1, 2, 1, 0, 1, 0, 1, 2, -3, -4, -1, 0, 0, 2, 1, -4, -1, 0, 0,
  -3, 0, 0, -1, 0, 0, 2, 1, 1,
]

/** FarmerSprite walkDown (0) */
const WALK_DOWN: FarmerAnimFrame[] = [
  { frame: 1, ms: 200 },
  { frame: 0, ms: 200 },
  { frame: 2, ms: 200 },
  { frame: 0, ms: 200 },
]
/** FarmerSprite walkRight (8) */
const WALK_RIGHT: FarmerAnimFrame[] = [
  { frame: 7, ms: 200 },
  { frame: 6, ms: 200 },
  { frame: 8, ms: 200 },
  { frame: 6, ms: 200 },
]
/** FarmerSprite walkUp (16) */
const WALK_UP: FarmerAnimFrame[] = [
  { frame: 13, ms: 200 },
  { frame: 12, ms: 200 },
  { frame: 14, ms: 200 },
  { frame: 12, ms: 200 },
]
/** FarmerSprite walkLeft (24) — right frames + flip */
const WALK_LEFT: FarmerAnimFrame[] = [
  { frame: 7, ms: 200, flip: true },
  { frame: 6, ms: 200, flip: true },
  { frame: 8, ms: 200, flip: true },
  { frame: 6, ms: 200, flip: true },
]

/** FarmerSprite runDown (32) */
const RUN_DOWN: FarmerAnimFrame[] = [
  { frame: 0, ms: 90 },
  { frame: 1, ms: 60, yOff: -2 },
  { frame: 18, ms: 120, yOff: -4 },
  { frame: 1, ms: 60, yOff: -2 },
  { frame: 0, ms: 90 },
  { frame: 2, ms: 60, yOff: -2 },
  { frame: 19, ms: 120, yOff: -4 },
  { frame: 2, ms: 60, yOff: -2 },
]
/** FarmerSprite runRight (40) */
const RUN_RIGHT: FarmerAnimFrame[] = [
  { frame: 6, ms: 80 },
  { frame: 6, ms: 10, yOff: -1 },
  { frame: 20, ms: 140, yOff: -2 },
  { frame: 11, ms: 100 },
  { frame: 6, ms: 80 },
  { frame: 6, ms: 10, yOff: -1 },
  { frame: 21, ms: 140, yOff: -2 },
  { frame: 17, ms: 100 },
]
/** FarmerSprite runUp (48) */
const RUN_UP: FarmerAnimFrame[] = [
  { frame: 12, ms: 90 },
  { frame: 13, ms: 60, yOff: -2 },
  { frame: 22, ms: 120, yOff: -3 },
  { frame: 13, ms: 60, yOff: -2 },
  { frame: 12, ms: 90 },
  { frame: 14, ms: 60, yOff: -2 },
  { frame: 23, ms: 120, yOff: -3 },
  { frame: 14, ms: 60, yOff: -2 },
]
/** FarmerSprite runLeft (56) — right run + flip */
const RUN_LEFT: FarmerAnimFrame[] = [
  { frame: 6, ms: 80, flip: true },
  { frame: 6, ms: 10, yOff: -1, flip: true },
  { frame: 20, ms: 140, yOff: -2, flip: true },
  { frame: 11, ms: 100, flip: true },
  { frame: 6, ms: 80, flip: true },
  { frame: 6, ms: 10, yOff: -1, flip: true },
  { frame: 21, ms: 140, yOff: -2, flip: true },
  { frame: 17, ms: 100, flip: true },
]

const WALK_BY_DIR: Record<FarmerMoveDir, FarmerAnimFrame[]> = {
  down: WALK_DOWN,
  right: WALK_RIGHT,
  up: WALK_UP,
  left: WALK_LEFT,
}

const RUN_BY_DIR: Record<FarmerMoveDir, FarmerAnimFrame[]> = {
  down: RUN_DOWN,
  right: RUN_RIGHT,
  up: RUN_UP,
  left: RUN_LEFT,
}

/** Idle standing frame per facing (FarmerSprite.StopAnimation). */
const IDLE_FRAME: Record<FarmerMoveDir, { frame: number; flip: boolean }> = {
  down: { frame: 0, flip: false },
  right: { frame: 6, flip: false },
  up: { frame: 12, flip: false },
  left: { frame: 6, flip: true },
}

/** FarmerSprite.UpdateSourceRect — always strides by 96px, not texture width. */
export function farmerFrameSourceRect(
  frame: number,
  _sheetW = FARMER_SHEET_W,
  spriteW = FARMER_SPRITE_W,
  spriteH = FARMER_SPRITE_H,
): { sx: number; sy: number; sw: number; sh: number } {
  const rowW = FARMER_SOURCE_ROW_W
  return {
    sx: (frame * spriteW) % rowW,
    sy: Math.floor((frame * spriteW) / rowW) * spriteH,
    sw: spriteW,
    sh: spriteH,
  }
}

/** World px to move this frame (Farmer.getMovementSpeed, continuous). */
export function farmerMovePixels(running: boolean, dtSec: number): number {
  const speed = running ? FARMER_RUNNING_SPEED : FARMER_WALKING_SPEED
  return speed * FARMER_MOVEMENT_MULTIPLIER * (dtSec * 1000)
}

/** Farmer.intervalModifier while moving. */
export function farmerAnimIntervalModifier(running: boolean, dtSec: number): number {
  const speed = running ? FARMER_RUNNING_SPEED : FARMER_WALKING_SPEED
  const move = speed * FARMER_MOVEMENT_MULTIPLIER * (dtSec * 1000)
  const k = running ? 0.0255 : 0.025
  return 1 - k * (Math.max(1, move) * 1.25)
}

export type FarmerAnimState = {
  /** FarmerSprite.currentAnimationIndex */
  index: number
  timerMs: number
  /** Absolute sheet frame */
  frame: number
  flip: boolean
  /** World-px Y bob = yOff * zoom */
  drawYOff: number
  /** FarmerSprite.AnimationFrame.armOffset */
  armOffset: number
}

export function createFarmerAnimState(): FarmerAnimState {
  return {
    index: 0,
    timerMs: 0,
    frame: 0,
    flip: false,
    drawYOff: 0,
    armOffset: FARMER_ARM_OFFSET_WALK,
  }
}

export function resetFarmerAnim(state: FarmerAnimState, dir: FarmerMoveDir) {
  const idle = IDLE_FRAME[dir]
  state.index = 0
  state.timerMs = 0
  state.frame = idle.frame
  state.flip = idle.flip
  state.drawYOff = 0
  state.armOffset = FARMER_ARM_OFFSET_WALK
}

export function tickFarmerAnim(
  state: FarmerAnimState,
  opts: {
    moving: boolean
    running: boolean
    dir: FarmerMoveDir
    dtSec: number
    zoom: number
  },
): void {
  const { moving, running, dir, dtSec, zoom } = opts
  if (!moving) {
    resetFarmerAnim(state, dir)
    return
  }
  const seq = running ? RUN_BY_DIR[dir] : WALK_BY_DIR[dir]
  if (state.index >= seq.length) state.index = 0
  const mod = farmerAnimIntervalModifier(running, dtSec)
  state.timerMs += dtSec * 1000
  let guard = 0
  while (guard++ < 8) {
    const frame = seq[state.index]!
    const need = frame.ms * mod
    if (state.timerMs <= need) break
    state.timerMs -= need
    state.index = (state.index + 1) % seq.length
  }
  const cur = seq[state.index]!
  state.frame = cur.frame
  state.flip = !!cur.flip
  state.drawYOff = (cur.yOff ?? 0) * zoom
  state.armOffset = cur.armOffset ?? FARMER_ARM_OFFSET_WALK
}

/** featureYOffset for Farmer.DrawShadow scale shrink. */
export function farmerFeatureYOffset(frame: number): number {
  return FEATURE_Y_OFFSET_PER_FRAME[frame] ?? 0
}
