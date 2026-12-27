/**
 * FarmerRenderer port (Stardew 1.6) — layered draw, no hats/accessories yet.
 *
 * Draw order (FarmerRenderer.draw):
 *   1. base body          farmer_base[frame]
 *   2. pants              pants[same + index offset] × pantsColor
 *   3. eyes overlay       only if currentEyes != 0 (blink); awake = 0
 *   4. shirt + dye        shirts 8×8 (+128 dye)
 *   5. hair               hairstyles 16×32 × hairColor
 *   6. arms               farmer_base[body.X + armOffset*16]  (walk: armOffset=6)
 *
 * Source rect: FarmerSprite.UpdateSourceRect — stride 96, NOT texture width.
 */

import {
  FEATURE_Y_OFFSET_PER_FRAME,
  farmerFrameSourceRect,
  FARMER_SPRITE_W,
  FARMER_SPRITE_H,
  type FarmerMoveDir,
} from './farmerMovement'

/** FarmerRenderer constants */
export const SHIRT_X_OFFSET = 16
export const SHIRT_Y_OFFSET = 56
export const ARM_OFFSET_WALK = 6
export const ARM_OFFSET_CARRY = 12

export const DEFAULT_SHIRT_INDEX = 0
export const DEFAULT_PANTS_INDEX = 14
export const DEFAULT_HAIR_STYLE = 0
/** Awake farmer: currentEyes = 0 → keep baked eyes on base. */
export const DEFAULT_EYES = 0

export const DEFAULT_SHIRT_COLOR = { r: 255, g: 255, b: 255 }
export const DEFAULT_PANTS_COLOR = { r: 46, g: 85, b: 183 }
export const DEFAULT_HAIR_COLOR = { r: 193, g: 90, b: 50 }

export type Rgb = { r: number; g: number; b: number }

export type FarmerSheets = {
  base: CanvasImageSource
  pants: CanvasImageSource
  shirts: CanvasImageSource
  hair: CanvasImageSource
}

/** Facing for unflipped draw: up=0 right=1 down=2. Left = right + flip. */
const FACING: Record<FarmerMoveDir, number> = {
  up: 0,
  right: 1,
  down: 2,
  left: 1,
}

function featY(frame: number): number {
  return FEATURE_Y_OFFSET_PER_FRAME[frame] ?? 0
}

/** XNA SpriteBatch Color tint ≈ multiply RGB, keep alpha from source. */
function drawTinted(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  tint: Rgb | null,
) {
  if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return
  const noTint = !tint || (tint.r >= 250 && tint.g >= 250 && tint.b >= 250)
  if (noTint) {
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
    return
  }
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.ceil(dw))
  off.height = Math.max(1, Math.ceil(dh))
  const o = off.getContext('2d')!
  o.imageSmoothingEnabled = false
  o.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh)
  o.globalCompositeOperation = 'multiply'
  o.fillStyle = `rgb(${tint.r},${tint.g},${tint.b})`
  o.fillRect(0, 0, dw, dh)
  o.globalCompositeOperation = 'destination-in'
  o.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh)
  ctx.drawImage(off, dx, dy)
}

function drawEyesOverlay(
  ctx: CanvasRenderingContext2D,
  base: CanvasImageSource,
  opts: {
    frame: number
    facing: number
    flip: boolean
    zoom: number
    male: boolean
    eyes: number
  },
) {
  const { frame, facing, flip, zoom, male, eyes } = opts
  // Vanilla: skip if currentEyes==0 or facing up
  if (eyes <= 0 || facing === 0) return

  const fy = featY(frame)
  // featureX is 0 for normal walk/run frames
  let xAdj = 5
  xAdj = flip ? xAdj : xAdj
  if (facing === 1) xAdj += 3
  else if (facing === 3) xAdj += 1
  xAdj *= 4

  const skinW = facing === 2 ? 6 : 2
  const eyeW = skinW
  const skinY = fy * 4 + (male && facing !== 2 ? 36 : 40)
  const eyeY = fy * 4 + (facing === 1 || facing === 3 ? 40 : 44)

  ctx.drawImage(base, 5, 16, skinW, 2, xAdj, skinY, skinW * zoom, 2 * zoom)
  const eyeSy = 2 + (eyes - 1) * 2
  const eyeSx = 264 + (facing === 3 ? 4 : 0)
  ctx.drawImage(base, eyeSx, eyeSy, eyeW, 2, xAdj, eyeY, eyeW * zoom, 2 * zoom)
}

function paintFarmer(
  ctx: CanvasRenderingContext2D,
  sheets: FarmerSheets,
  opts: {
    frame: number
    facing: number
    flip: boolean
    zoom: number
    male: boolean
    shirtIndex: number
    pantsIndex: number
    hairStyle: number
    shirtColor: Rgb
    pantsColor: Rgb
    hairColor: Rgb
    eyes: number
    armOffset: number
  },
) {
  const {
    frame,
    facing,
    flip,
    zoom,
    male,
    shirtIndex,
    pantsIndex,
    hairStyle,
    shirtColor,
    pantsColor,
    hairColor,
    eyes,
    armOffset,
  } = opts

  const body = farmerFrameSourceRect(frame)
  const dw = FARMER_SPRITE_W * zoom
  const dh = FARMER_SPRITE_H * zoom
  const fy = featY(frame)

  // ── 1. Base body ──────────────────────────────────────────────
  ctx.drawImage(sheets.base, body.sx, body.sy, body.sw, body.sh, 0, 0, dw, dh)

  // ── 2. Pants (same cell + index offset) ───────────────────────
  let pantsSx = body.sx + (pantsIndex % 10) * 192
  const pantsSy = body.sy + Math.floor(pantsIndex / 10) * 688
  if (!male) pantsSx += 96
  drawTinted(
    ctx,
    sheets.pants,
    pantsSx,
    pantsSy,
    body.sw,
    body.sh,
    0,
    0,
    dw,
    dh,
    pantsColor,
  )

  // ── 3. Eyes overlay (blink only) ──────────────────────────────
  drawEyesOverlay(ctx, sheets.base, { frame, facing, flip, zoom, male, eyes })

  // ── 4. Shirt (undyed + dye) ───────────────────────────────────
  let shirtSx = (shirtIndex * 8) % 128
  let shirtSy = Math.floor((shirtIndex * 8) / 128) * 32
  if (facing === 0) shirtSy += 24
  else if (facing === 1) shirtSy += 8
  // facing 2 (down): +0; facing 3 would be +16 but left uses flip of right

  const shirtDx = SHIRT_X_OFFSET
  const shirtDy = SHIRT_Y_OFFSET + fy * 4
  const shirtDw = 8 * zoom
  const shirtDh = 8 * zoom
  ctx.drawImage(sheets.shirts, shirtSx, shirtSy, 8, 8, shirtDx, shirtDy, shirtDw, shirtDh)
  drawTinted(
    ctx,
    sheets.shirts,
    shirtSx + 128,
    shirtSy,
    8,
    8,
    shirtDx,
    shirtDy,
    shirtDw,
    shirtDh,
    shirtColor,
  )

  // ── 5. Hair ───────────────────────────────────────────────────
  const hairTexW = 128
  let hairSx = (hairStyle * 16) % hairTexW
  let hairSy = Math.floor((hairStyle * 16) / hairTexW) * 96
  if (facing === 0) hairSy += 64
  else if (facing === 1) hairSy += 32

  const hairAdj = male && hairStyle >= 16 ? -4 : !male && hairStyle < 16 ? 4 : 0
  // Facing up: vanilla adds +4
  const hairDy = fy * 4 + (facing === 0 ? 4 + hairAdj : hairAdj)
  drawTinted(
    ctx,
    sheets.hair,
    hairSx,
    hairSy,
    16,
    32,
    0,
    hairDy,
    16 * zoom,
    32 * zoom,
    hairColor,
  )

  // ── 6. Arms (after hair) ──────────────────────────────────────
  // Vanilla: sourceRect.Offset(288); then Offset(-288 + armOffset*16)
  // ⇒ final X = body.X + armOffset*16
  if (armOffset > 0) {
    const armSx = body.sx + armOffset * FARMER_SPRITE_W
    const armSy = body.sy
    ctx.drawImage(sheets.base, armSx, armSy, body.sw, body.sh, 0, 0, dw, dh)
  }
}

let _layer: HTMLCanvasElement | null = null

/**
 * Composite clothed farmer into `ctx` at dest (top-left of 16×32×zoom sprite).
 */
export function drawClothedFarmer(
  ctx: CanvasRenderingContext2D,
  sheets: FarmerSheets,
  opts: {
    destX: number
    destY: number
    frame: number
    dir: FarmerMoveDir
    flip: boolean
    zoom: number
    male?: boolean
    shirtIndex?: number
    pantsIndex?: number
    hairStyle?: number
    shirtColor?: Rgb
    pantsColor?: Rgb
    hairColor?: Rgb
    /** Farmer.currentEyes — 0 awake, 1/4 blink. */
    eyes?: number
    /** FarmerSprite.AnimationFrame.armOffset — 6 walk, 12 carry, -1 hide. */
    armOffset?: number
  },
) {
  const zoom = opts.zoom
  const dw = FARMER_SPRITE_W * zoom
  const dh = FARMER_SPRITE_H * zoom
  if (!_layer) _layer = document.createElement('canvas')
  if (_layer.width !== dw) _layer.width = dw
  if (_layer.height !== dh) _layer.height = dh
  const lc = _layer.getContext('2d')!
  lc.imageSmoothingEnabled = false
  lc.setTransform(1, 0, 0, 1, 0, 0)
  lc.globalCompositeOperation = 'source-over'
  lc.globalAlpha = 1
  lc.clearRect(0, 0, dw, dh)

  paintFarmer(lc, sheets, {
    frame: opts.frame,
    facing: FACING[opts.dir],
    flip: opts.flip,
    zoom,
    male: opts.male !== false,
    shirtIndex: opts.shirtIndex ?? DEFAULT_SHIRT_INDEX,
    pantsIndex: opts.pantsIndex ?? DEFAULT_PANTS_INDEX,
    hairStyle: opts.hairStyle ?? DEFAULT_HAIR_STYLE,
    shirtColor: opts.shirtColor ?? DEFAULT_SHIRT_COLOR,
    pantsColor: opts.pantsColor ?? DEFAULT_PANTS_COLOR,
    hairColor: opts.hairColor ?? DEFAULT_HAIR_COLOR,
    eyes: opts.eyes ?? DEFAULT_EYES,
    armOffset: opts.armOffset ?? ARM_OFFSET_WALK,
  })

  const dx = Math.floor(opts.destX)
  const dy = Math.floor(opts.destY)
  if (opts.flip) {
    ctx.save()
    ctx.translate(dx + dw, dy)
    ctx.scale(-1, 1)
    ctx.drawImage(_layer, 0, 0)
    ctx.restore()
  } else {
    ctx.drawImage(_layer, dx, dy)
  }
}
