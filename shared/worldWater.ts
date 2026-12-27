/**
 * Vanilla GameLocation water membrane (mouseCursors / water_overlay).
 * Mirrors updateWater + drawWaterTile — not land-edge L/R heuristics.
 *
 * Sheet layout (extracted from LooseSprites/Cursors y=2064 / +128):
 *   10 frames × 64px wide, two checkerboard rows (0 and 64) → 640×128.
 * World tile is often 16px here (1/4 of vanilla 64); positions scale by tileSize/64.
 */

export type MapSeason = 'spring' | 'summer' | 'fall' | 'winter'

export type WaterColorRGBA = { r: number; g: number; b: number; a: number }

/** GameLocation seasonal waterColor (Color * 0.5f) — RGB pre-scale + a, matching existing tint. */
export const SEASON_WATER_COLOR: Record<MapSeason, WaterColorRGBA> = {
  spring: { r: 120, g: 200, b: 255, a: 0.5 },
  summer: { r: 60, g: 240, b: 255, a: 0.5 },
  fall: { r: 255, g: 130, b: 200, a: 0.5 },
  winter: { r: 130, g: 80, b: 255, a: 0.5 },
}

/** Beach.resetSharedState — summer days 12–14 green tide: Color(0,255,0)*0.4f. */
export const BEACH_GREEN_TIDE_COLOR: WaterColorRGBA = { r: 0, g: 255, b: 0, a: 0.4 }

export function seasonWaterColor(season: MapSeason = 'spring'): WaterColorRGBA {
  return SEASON_WATER_COLOR[season] ?? SEASON_WATER_COLOR.spring
}

/**
 * GameLocation.resetSharedState waterColor + Beach summer green-tide override.
 * Call when drawing beach water membrane.
 */
export function locationWaterColor(
  season: MapSeason,
  opts?: { locationKey?: string; dayOfMonth?: number },
): WaterColorRGBA {
  const base = seasonWaterColor(season)
  const key = (opts?.locationKey ?? '').toLowerCase()
  const day = opts?.dayOfMonth ?? 1
  if (key.includes('beach') && season === 'summer' && day >= 12 && day <= 14) {
    return BEACH_GREEN_TIDE_COLOR
  }
  return base
}

export const WATER_ANIM_FRAME_MS = 200
/** Vanilla waterPosition is in 0..64 world pixels. */
export const WATER_POSITION_MAX = 64

export type WaterAnimState = {
  animationIndex: number
  animationTimer: number
  /** 0..64 vanilla units (GameLocation.waterPosition). */
  position: number
  tileFlip: boolean
  /** Last wall-clock ms used for Sin(TotalGameTime.Milliseconds/1000). */
  lastNowMs: number
}

export function createWaterAnimState(nowMs = 0): WaterAnimState {
  return {
    animationIndex: 0,
    animationTimer: WATER_ANIM_FRAME_MS,
    position: 0,
    tileFlip: false,
    lastNowMs: nowMs,
  }
}

/**
 * GameLocation.updateWater — advance frame every 200ms; bob waterPosition;
 * flip checkerboard when position wraps past 64.
 */
export function updateWaterAnim(
  state: WaterAnimState,
  nowMs: number,
  opts?: { isFarm?: boolean; elapsedMs?: number },
) {
  const elapsed =
    opts?.elapsedMs ??
    Math.max(0, Math.min(100, (nowMs || 0) - (state.lastNowMs || nowMs || 0)))
  state.lastNowMs = nowMs

  state.animationTimer -= elapsed
  while (state.animationTimer <= 0) {
    state.animationIndex = (state.animationIndex + 1) % 10
    state.animationTimer += WATER_ANIM_FRAME_MS
  }

  if (opts?.isFarm) {
    // Farm: +0.1 per update tick; approximate with elapsed at ~60fps → 0.1 * (elapsed/16.6)
    state.position += 0.1 * (elapsed / (1000 / 60))
  } else {
    // XNA TimeSpan.Milliseconds is 0..999 (not total ms).
    const msPart = ((nowMs % 1000) + 1000) % 1000
    state.position += (Math.sin(msPart / 1000) + 1) * 0.15 * (elapsed / (1000 / 60))
  }

  if (state.position >= WATER_POSITION_MAX) {
    state.position -= WATER_POSITION_MAX
    state.tileFlip = !state.tileFlip
  }
}

/** Checkerboard band select (drawWaterTile). */
export function waterSourceRowY(
  tx: number,
  ty: number,
  tileFlip: boolean,
  frameHeight = 64,
): number {
  const odd = (tx + ty) % 2 !== 0
  const useAlt = odd ? !tileFlip : tileFlip
  return useAlt ? frameHeight : 0
}

const tintedSheets = new Map<string, HTMLCanvasElement>()

function tintKey(color: WaterColorRGBA, w: number, h: number) {
  return `${color.r},${color.g},${color.b},${color.a}:${w}x${h}`
}

/** XNA SpriteBatch Color multiply → cached tinted sheet. */
export function tintedWaterOverlaySheet(
  src: HTMLImageElement | HTMLCanvasElement,
  colorOrSeason: MapSeason | WaterColorRGBA,
): HTMLCanvasElement | HTMLImageElement | HTMLCanvasElement {
  const w = 'naturalWidth' in src ? src.naturalWidth : src.width
  const h = 'naturalHeight' in src ? src.naturalHeight : src.height
  if (!w || !h) return src
  const color: WaterColorRGBA =
    typeof colorOrSeason === 'string' ? seasonWaterColor(colorOrSeason) : colorOrSeason
  const key = tintKey(color, w, h)
  const cached = tintedSheets.get(key)
  if (cached && cached.width === w && cached.height === h) return cached

  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const tctx = c.getContext('2d')
  if (!tctx) return src
  tctx.drawImage(src, 0, 0)
  const { r, g, b, a } = color
  const img = tctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (d[i] * r) / 255
    d[i + 1] = (d[i + 1] * g) / 255
    d[i + 2] = (d[i + 2] * b) / 255
    d[i + 3] = d[i + 3] * a
  }
  tctx.putImageData(img, 0, 0)
  tintedSheets.set(key, c)
  return c
}

export type DrawWaterTileInput = {
  ctx: CanvasRenderingContext2D
  /** Untinted mouseCursors water strip (640×128 @ 64px frames) or legacy 160×32. */
  sheet: HTMLImageElement | HTMLCanvasElement
  tx: number
  ty: number
  dx: number
  dy: number
  tileSize: number
  state: WaterAnimState
  /** Neighbor water flags (vanilla waterTiles). */
  northIsWater: boolean
  southIsWater: boolean
  season?: MapSeason
  /** Override seasonal tint (Beach green tide, etc.). */
  waterColor?: WaterColorRGBA
}

/**
 * GameLocation.drawWaterTile — vertical bob + south spill only (no L/R land crop).
 */
export function drawVanillaWaterTile(input: DrawWaterTileInput) {
  const {
    ctx,
    sheet,
    tx,
    ty,
    dx,
    dy,
    tileSize: T,
    state,
    northIsWater,
    southIsWater,
    season = 'spring',
    waterColor,
  } = input

  const sw = 'naturalWidth' in sheet ? sheet.naturalWidth : sheet.width
  const sh = 'naturalHeight' in sheet ? sheet.naturalHeight : sheet.height
  if (!sw || !sh) return

  // Detect frame size: modern extract is 64px; legacy strip was 16px.
  const frameW = sw >= 640 ? 64 : 16
  const frameH = sh >= 128 ? 64 : sh / 2
  const tinted = tintedWaterOverlaySheet(sheet, waterColor ?? season)
  const scale = T / frameW
  const waterPos = state.position * scale
  const topY = !northIsWater
  const bottomSpill = !southIsWater
  const srcRow = waterSourceRowY(tx, ty, state.tileFlip, frameH)
  const frameX = state.animationIndex * frameW

  // Main tile
  const srcY = srcRow + (topY ? state.position * (frameH / WATER_POSITION_MAX) : 0)
  const srcH = frameH + (topY ? -state.position * (frameH / WATER_POSITION_MAX) : 0)
  const destY = dy - (topY ? 0 : waterPos)
  const destH = T + (topY ? -waterPos : 0)
  if (srcH > 0.5 && destH > 0.5) {
    ctx.drawImage(tinted, frameX, srcY, frameW, srcH, dx, destY, T, destH)
  }

  // South spill into land / map edge (vanilla `num`)
  if (bottomSpill && waterPos > 1) {
    const spillRow = waterSourceRowY(tx, ty + 1, state.tileFlip, frameH)
    const spillSrcH = Math.max(1, waterPos * (frameH / WATER_POSITION_MAX) - 1)
    const spillDestH = Math.max(1, waterPos - 1)
    ctx.drawImage(
      tinted,
      frameX,
      spillRow,
      frameW,
      spillSrcH,
      dx,
      dy + T - waterPos,
      T,
      spillDestH,
    )
  }
}

/** Module-level water clock shared by player + editor frames. */
let sharedWater: WaterAnimState | null = null
let sharedWaterUpdatedAt = -1

/**
 * Advance shared water clock at most once per wall-clock sample.
 * Call once per frame before drawing water tiles (not per tile).
 */
export function sharedWaterAnim(nowMs: number, isFarm = false): WaterAnimState {
  if (!sharedWater) sharedWater = createWaterAnimState(nowMs)
  if (sharedWaterUpdatedAt !== nowMs) {
    updateWaterAnim(sharedWater, nowMs, { isFarm })
    sharedWaterUpdatedAt = nowMs
  }
  return sharedWater
}

/** Peek without advancing (same frame after sharedWaterAnim). */
export function peekSharedWaterAnim(): WaterAnimState | null {
  return sharedWater
}
