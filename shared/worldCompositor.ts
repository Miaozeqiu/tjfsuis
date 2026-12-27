/**
 * Vanilla-ordered world compositor (Game1.DrawWorld + xTile Layer.Draw).
 *
 * Pass order:
 *   Back → Back2+ → water → floor decorations →
 *   shadows → Buildings → Buildings2+ →
 *   FrontToBack(Y): objects + actors + Front tiles (shared depth space) →
 *   AlwaysFront → atmosphere
 */

import {
  drawWorldAtmosphere,
  type AtmosphereDrawInput,
  type WorldWeather,
} from './worldAtmosphere'
import {
  pickActiveDayNightLookup,
  tileWithDayNight,
  type DayNightTileEntry,
} from './worldDayNightTiles'

import type { MapLight } from './worldLights'

export type { WorldWeather, MapLight }
export {
  drawWorldAtmosphere,
  outdoorLightRGBA,
  outdoorLightFill,
  outdoorLightMultiplyRGB,
  formatTimeOfDay,
  type AtmosphereDrawInput,
} from './worldAtmosphere'
export {
  parseDayNightTilesProperty,
  serializeDayNightTilesProperty,
  shouldUseNightTiles,
  trulyDarkTimeForSeason,
  isTimeToTurnOffLighting,
  resolveDayNightTileLayers,
  DEFAULT_TRULY_DARK_TIME,
  BEACH_DAY_TILES,
  BEACH_NIGHT_TILES,
  type DayNightTileEntry,
  type DayNightLayerName,
} from './worldDayNightTiles'
export {
  parseMapLightProperty,
  parseWindowLightProperty,
  serializeMapLightProperty,
  BEACH_MAP_LIGHTS,
  filterActiveMapLights,
  resolveActiveMapLights,
  windowLightFadeAlpha,
  lightContextOf,
  isWindowLightContext,
  isWindowLightTexture,
  WINDOW_LIGHT_FADE_OUT,
  WINDOW_LIGHT_FADE_GAME_MINUTES,
  lightTextureKey,
  DEFAULT_LIGHTING_QUALITY,
  type LightContext,
  type LightTextureKey,
  type ActiveMapLight,
} from './worldLights'
export {
  sharedWaterAnim,
  drawVanillaWaterTile,
  seasonWaterColor,
  locationWaterColor,
  SEASON_WATER_COLOR,
  BEACH_GREEN_TIDE_COLOR,
  type WaterAnimState,
  type WaterColorRGBA,
  type MapSeason as WaterMapSeason,
} from './worldWater'

export {
  applyBeachBridgeFixed,
  restoreBeachBridge,
  snapshotBeachBridge,
  drawBeachBridgeRepairHint,
  BEACH_BRIDGE_TILES,
  type BridgeTileSnapshot,
} from './beachBridge'

export {
  Seagull,
  spawnBeachSeagulls,
  SEAGULL_WALKING,
  SEAGULL_FLYING_AWAY,
  SEAGULL_SWIMMING,
  SEAGULL_STOPPED,
  type SeagullEnv,
} from './seagull'

export {
  spawnSeasonalForage,
  parseActionKind,
  isDoorOpenAt,
  type ForageEntry,
  type ForagePlacement,
} from './mapForage'

export {
  farmerBehindTree,
  farmerBehindBuilding,
  stepOcclusionAlpha,
  TREE_FADE_OUT_STEP,
  TREE_FADE_IN_STEP,
  BUILDING_FADE_OUT_STEP,
  BUILDING_FADE_IN_STEP,
  OCCLUSION_FADE_MIN,
  type TreeFadeKind,
} from './occlusionFade'

export type WorldRect = { x0: number; y0: number; x1: number; y1: number }

export type WorldActor = {
  /**
   * Vanilla layerDepth numerator (world px), matching StandingPixel.Y or
   * building bottom: sorted as depth/10000 in FrontToBack.
   */
  standingY: number
  /** Optional X for stable tie-break (vanilla often adds tileX * 1e-5). */
  standingX?: number
  draw: (ctx: CanvasRenderingContext2D) => void
  /** Drawn before Buildings (vanilla shadow batch 1). */
  drawShadow?: (ctx: CanvasRenderingContext2D) => void
  /**
   * Game1.checkCharacterTilesForShadowDrawFlag /
   * GameLocation.shouldShadowBeDrawnAboveBuildingsLayer —
   * when true, shadow is drawn after Buildings (start of FrontToBack).
   */
  shadowAboveBuildings?: boolean
}

export type WorldPlacement = {
  x: number
  y: number
  id: string
}

export type WorldComposeInput = {
  ctx: CanvasRenderingContext2D
  tileSize: number
  mapW: number
  mapH: number
  /** Dirty rect in tile coords (inclusive). Default = full map. */
  rect?: WorldRect
  ground: number[][]
  buildings: number[][]
  front: number[][]
  alwaysFront: number[][]
  /** Optional Back2 / Buildings2 (vanilla SortLayers suffixes). */
  back2?: number[][]
  buildings2?: number[][]
  placements?: WorldPlacement[]
  actors?: WorldActor[]

  showBack?: boolean
  showBuildings?: boolean
  showFront?: boolean
  showAlwaysFront?: boolean
  showObjects?: boolean
  /** Water membrane pass (defaults to showBack). */
  showWater?: boolean
  /** Back2 shadow layer (defaults to showBack). */
  showBack2?: boolean
  /** Buildings2 shadow layer (defaults to showBuildings). */
  showBuildings2?: boolean
  /** When Back is hidden, fill with checker (editor). */
  drawBackHiddenCell?: (ctx: CanvasRenderingContext2D, tx: number, ty: number) => void

  /**
   * Ground / Back cell without water membrane and without flooring top.
   * Flooring underlay (grass) may be drawn here when the cell is a path/hoe.
   */
  drawBackCell: (ctx: CanvasRenderingContext2D, tx: number, ty: number) => void
  /** True if this ground id should receive the water membrane pass. */
  isWaterGround: (g: number) => boolean
  /** Water membrane only (mouseCursors / water_overlay). */
  drawWaterMembrane: (ctx: CanvasRenderingContext2D, tx: number, ty: number) => void
  /**
   * Flooring / hoeDirt / rug-like decorations after water (vanilla drawFloorDecorations).
   * No-op for cells that are not floor decorations.
   */
  drawFloorDecoration?: (ctx: CanvasRenderingContext2D, tx: number, ty: number) => void
  /** Buildings / Front / AlwaysFront / Back2 / Buildings2 tile (0 = skip). */
  drawOverlayTile: (
    ctx: CanvasRenderingContext2D,
    g: number,
    tx: number,
    ty: number,
    layer: 'buildings' | 'front' | 'alwaysFront' | 'back2' | 'buildings2',
  ) => void
  drawObject?: (ctx: CanvasRenderingContext2D, placement: WorldPlacement) => void
  /** Buildings tile is drawable (not collision-only empty art). */
  buildingsDrawable?: (g: number) => boolean

  /**
   * After Buildings (+ above-buildings shadows), before FrontToBack sort —
   * Beach.draw bridge hint, etc. (GameLocation.draw mid-batch).
   */
  drawLocationMidground?: (ctx: CanvasRenderingContext2D) => void

  /**
   * After AlwaysFront: outdoor light + weather.
   * Coordinates are in the current canvas space (usually world px with camera applied).
   */
  atmosphere?: Omit<AtmosphereDrawInput, 'ctx'>

  /**
   * Vanilla DayTiles / NightTiles (packed tile ids). Applied when reading layer cells
   * using atmosphere.timeOfDay / weather (night @ ~2000 or rain).
   */
  dayTiles?: DayNightTileEntry[]
  nightTiles?: DayNightTileEntry[]
  /** Season for getTrulyDarkTime (fall/winter earlier). */
  season?: string
  /** Override night tile threshold (default season-based ~2000). */
  nightTilesFrom?: number
}

type DepthItem = {
  depth: number
  tie: number
  draw: () => void
}

function clampRect(r: WorldRect, mapW: number, mapH: number): WorldRect {
  return {
    x0: Math.max(0, Math.min(mapW - 1, r.x0)),
    y0: Math.max(0, Math.min(mapH - 1, r.y0)),
    x1: Math.max(0, Math.min(mapW - 1, r.x1)),
    y1: Math.max(0, Math.min(mapH - 1, r.y1)),
  }
}

/** xTile Layer.Draw depth numerator when layerDepthParam ≥ 0. */
export function mapTileDepth(tileY: number, tileSize: number, layerDepthParam = 0): number {
  return (tileY + 1) * tileSize + layerDepthParam
}

/**
 * Vanilla Front `Layer.Draw(..., layerDepth: 64f)` when world tile = 64px.
 * The +64 is one tile of world height, not a magic absolute — use `tileSize`.
 *
 * Depth space shared with characters (`StandingPixel.Y`):
 * - Player south of a Front tile (larger Y) draws **in front** of it
 * - Player under / north of that Front draws **behind** (eaves occlusion)
 * AlwaysFront is a separate pass and always covers entities.
 */
export function frontLayerDepthParam(tileSize: number): number {
  return tileSize
}

/** @deprecated Use frontLayerDepthParam(tileSize); kept as 64 for vanilla-scale maps. */
export const FRONT_LAYER_DEPTH_PARAM = 64

/**
 * Farmer StandingPixel.Y numerator (BB center).
 * `feetY` = bottom-center of the 48×32 collision box (= our walker `player.y`).
 */
export function farmerStandingPixelY(feetY: number, bbHeight = 32): number {
  return feetY - bbHeight / 2
}

/**
 * Top-left of the farmer sprite in world px.
 *
 * Vanilla (`Farmer.draw` + `FarmerRenderer`):
 * - `Position` = sprite slot top-left
 * - BB = `(Position.X+8, Position.Y+SpriteHeight-32, 48, 32)` → with SpriteHeight 32,
 *   BB bottom = `Position.Y+32`
 * - Draw origin ≈ `(0, 32)` tex → sprite bottom lands on BB bottom
 *
 * Our walker stores **feet** = BB bottom-center as `(feetX, feetY)`.
 * Do **not** add an extra `+4*zoom` foot fudge — that shifts the sprite 16px low vs tiles.
 */
export function farmerSpriteTopLeft(
  feetX: number,
  feetY: number,
  spriteW: number,
  spriteH: number,
  zoom: number,
): { x: number; y: number } {
  return {
    x: Math.round(feetX - (spriteW * zoom) / 2),
    y: Math.round(feetY - spriteH * zoom),
  }
}

/**
 * Vanilla `Farmer.Position` from our feet (= BB bottom-center).
 * BB = (Position.X+8, Position.Y, 48, 32) → feet = (Position.X+32, Position.Y+32).
 *
 * Warp formula (`Game1`): `Position.Y = tileY*64 - (SpriteHeight-32) + 16`
 * → with SpriteHeight 32, StandingPixel is tile center; feet = tileY*64+48.
 */
export function farmerPositionFromFeet(feetX: number, feetY: number): { x: number; y: number } {
  return { x: feetX - 32, y: feetY - 32 }
}

/**
 * `Farmer.DrawShadow` draw position (where SpriteBatch places the texture origin).
 * Source: `Position + (32, 24)` with `origin = shadowTexture.Bounds.Center` (integer).
 *
 * Visible blob sits under the boots: upper half is covered by the opaque sprite.
 * Use XNA integer center `(floor(w/2), floor(h/2))` — not geometric `h/2` (7→3.5).
 *
 * Scale shrink (vanilla): only while **running** (or tool) and
 * `currentAnimationIndex > 1`, using `abs(featureYOffsetPerFrame[CurrentFrame])*0.5`.
 */
export function farmerShadowDrawParams(
  feetX: number,
  feetY: number,
  opts?: {
    moving?: boolean
    running?: boolean
    /** FarmerSprite.currentAnimationIndex (sequence index), not sprite column. */
    animationIndex?: number
    /**
     * Abs contribution to scale shrink. Vanilla uses
     * `featureYOffsetPerFrame[CurrentFrame]`; for our packed sheet pass ~1–3 on leap steps.
     */
    featureYOffset?: number
  },
): { destX: number; destY: number; scale: number } {
  const pos = farmerPositionFromFeet(feetX, feetY)
  let scale = 4
  // Farmer.DrawShadow: shrink only when running && currentAnimationIndex > 1
  if (
    opts?.running &&
    (opts.animationIndex ?? 0) > 1 &&
    opts.featureYOffset != null
  ) {
    scale = 4 - Math.abs(opts.featureYOffset) * 0.5
  }
  // Farmer.DrawShadow: Position + (32, 24)
  return {
    destX: Math.floor(pos.x + 32),
    destY: Math.floor(pos.y + 24),
    scale,
  }
}

/**
 * Draw `LooseSprites/shadow` like `Farmer.DrawShadow`.
 * Texture 12×7; SpriteBatch origin = Bounds.Center (6, 3); scale usually 4.
 *
 * `destX/destY` = screen location of the origin (not top-left).
 */
export function drawVanillaShadow(
  ctx: CanvasRenderingContext2D,
  shadowImg: CanvasImageSource | null | undefined,
  destX: number,
  destY: number,
  scale = 4,
) {
  if (!shadowImg) return
  const img = shadowImg as HTMLImageElement
  const sw = img.naturalWidth || img.width
  const sh = img.naturalHeight || img.height
  if (!sw || !sh) return
  // XNA Rectangle.Center uses integer division
  const originX = Math.floor(sw / 2)
  const originY = Math.floor(sh / 2)
  const dw = sw * scale
  const dh = sh * scale
  // top-left = dest - origin * scale
  ctx.drawImage(
    shadowImg,
    0,
    0,
    sw,
    sh,
    Math.floor(destX - originX * scale),
    Math.floor(destY - originY * scale),
    dw,
    dh,
  )
}

/** @deprecated Prefer drawVanillaShadow + farmerShadowDrawParams (Farmer.DrawShadow). */
export function drawActorShadow(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  opts?: {
    radiusX?: number
    radiusY?: number
    alpha?: number
    shadowImg?: CanvasImageSource | null
    scale?: number
  },
) {
  if (opts?.shadowImg) {
    const { destX, destY, scale } = farmerShadowDrawParams(footX, footY)
    drawVanillaShadow(ctx, opts.shadowImg, destX, destY, opts.scale ?? scale)
    return
  }
  // Legacy ellipse: approximate 12×7 @ scale 4 centered on Farmer shadow dest
  const { destX, destY } = farmerShadowDrawParams(footX, footY)
  const rx = opts?.radiusX ?? 24
  const ry = opts?.radiusY ?? 12
  const alpha = opts?.alpha ?? 0.35
  ctx.save()
  ctx.fillStyle = `rgba(0,0,0,${alpha})`
  ctx.beginPath()
  ctx.ellipse(destX, destY, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
export function objectTileDepth(tileY: number, tileSize: number): number {
  return Math.max(0, (tileY + 1) * tileSize - 24)
}

/** TerrainFeature / Tree sort Y ≈ bounding box bottom. */
export function terrainTileDepth(tileY: number, tileSize: number): number {
  return (tileY + 1) * tileSize
}

/**
 * Building.draw sort Y:
 * `((tileY + tilesHigh) * 64 - SortTileOffset * 64)`.
 * Farmhouse uses SortTileOffset=2 so the porch/steps sort behind the farmer.
 */
export function buildingDepth(
  tileY: number,
  tilesHigh: number,
  tileSize: number,
  sortTileOffset = 0,
): number {
  return (tileY + tilesHigh - sortTileOffset) * tileSize
}

/**
 * Compose one world frame in vanilla layer order.
 * Does not clear the canvas or apply camera — caller owns that.
 */
export function composeWorld(input: WorldComposeInput) {
  const {
    ctx,
    tileSize: T,
    mapW,
    mapH,
    ground,
    buildings,
    front,
    alwaysFront,
    back2 = [],
    buildings2 = [],
    placements = [],
    actors = [],
    showBack = true,
    showBuildings = true,
    showFront = true,
    showAlwaysFront = true,
    showObjects = true,
    showWater = showBack,
    showBack2 = showBack,
    showBuildings2 = showBuildings,
    drawBackCell,
    isWaterGround,
    drawWaterMembrane,
    drawFloorDecoration,
    drawOverlayTile,
    drawObject,
    buildingsDrawable = (g) => g !== 0,
    drawLocationMidground,
    drawBackHiddenCell,
    atmosphere,
    dayTiles,
    nightTiles,
    season,
    nightTilesFrom,
  } = input

  const rect = clampRect(
    input.rect ?? { x0: 0, y0: 0, x1: mapW - 1, y1: mapH - 1 },
    mapW,
    mapH,
  )

  const dayNight = pickActiveDayNightLookup(dayTiles, nightTiles, atmosphere?.timeOfDay ?? 1200, {
    weather: atmosphere?.weather,
    season,
    nightFrom: nightTilesFrom,
  })
  const backAt = (tx: number, ty: number) =>
    tileWithDayNight(dayNight, 'Back', tx, ty, ground[ty]?.[tx] ?? 0)
  const buildingsAt = (tx: number, ty: number) =>
    tileWithDayNight(dayNight, 'Buildings', tx, ty, buildings[ty]?.[tx] ?? 0)
  const frontAt = (tx: number, ty: number) =>
    tileWithDayNight(dayNight, 'Front', tx, ty, front[ty]?.[tx] ?? 0)
  const alwaysFrontAt = (tx: number, ty: number) =>
    tileWithDayNight(dayNight, 'AlwaysFront', tx, ty, alwaysFront[ty]?.[tx] ?? 0)

  // --- 1. Back (Deferred / Texture) ---
  for (let ty = rect.y0; ty <= rect.y1; ty++) {
    for (let tx = rect.x0; tx <= rect.x1; tx++) {
      if (showBack) drawBackCell(ctx, tx, ty)
      else drawBackHiddenCell?.(ctx, tx, ty)
    }
  }

  // --- 1b. Back2+ (e.g. beach Shadows) — still before water ---
  if (showBack2 && back2.length) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = back2[ty]?.[tx] ?? 0
        if (g) drawOverlayTile(ctx, g, tx, ty, 'back2')
      }
    }
  }

  // --- 2. Water membrane (Deferred, after Back) ---
  if (showWater) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = backAt(tx, ty)
        if (isWaterGround(g)) drawWaterMembrane(ctx, tx, ty)
      }
    }
  }

  // --- 3. Floor decorations ---
  if (showBack && drawFloorDecoration) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        drawFloorDecoration(ctx, tx, ty)
      }
    }
  }

  // --- 4. Character shadows batch 1 (before Buildings) ---
  for (const a of actors) {
    if (!a.shadowAboveBuildings) a.drawShadow?.(ctx)
  }

  // --- 5. Buildings (Deferred — under FrontToBack entities) ---
  if (showBuildings) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = buildingsAt(tx, ty)
        if (buildingsDrawable(g)) drawOverlayTile(ctx, g, tx, ty, 'buildings')
      }
    }
  }

  // --- 5b. Buildings2+ (e.g. beach Shadows on pier) ---
  if (showBuildings2 && buildings2.length) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = buildings2[ty]?.[tx] ?? 0
        if (g) drawOverlayTile(ctx, g, tx, ty, 'buildings2')
      }
    }
  }

  // --- 5c. Shadows above Buildings (dock / Passable / water) ---
  for (const a of actors) {
    if (a.shadowAboveBuildings) a.drawShadow?.(ctx)
  }

  // Beach.draw / GameLocation.draw overlays that sit with Midground
  drawLocationMidground?.(ctx)

  // --- 6. FrontToBack: objects + actors + Front tiles (shared depth space) ---
  const items: DepthItem[] = []

  if (showObjects && drawObject) {
    const pad = 4
    for (const p of placements) {
      if (
        p.x < rect.x0 - pad ||
        p.x > rect.x1 + pad ||
        p.y < rect.y0 - pad ||
        p.y > rect.y1 + pad
      ) {
        continue
      }
      // Objects use (tileY+1)*64-24; trees/terrainFeatures use box bottom ≈ (tileY+1)*64.
      // Paths mix both; (tileY+1)*T matches Tree / large features and is close for objects.
      const depth = terrainTileDepth(p.y, T)
      items.push({
        depth,
        tie: p.x,
        draw: () => drawObject(ctx, p),
      })
    }
  }

  for (const a of actors) {
    items.push({
      depth: a.standingY,
      tie: a.standingX ?? 0,
      draw: () => a.draw(ctx),
    })
  }

  if (showFront) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = frontAt(tx, ty)
        if (!g) continue
        const tileX = tx
        const tileY = ty
        // Layer.Draw(..., layerDepth: 64f) → ((tileY+1)*T + T) / 10000
        const depth = mapTileDepth(tileY, T, frontLayerDepthParam(T))
        items.push({
          depth,
          tie: tileX,
          draw: () => drawOverlayTile(ctx, g, tileX, tileY, 'front'),
        })
      }
    }
  }

  items.sort((a, b) => a.depth - b.depth || a.tie - b.tie)
  for (const it of items) it.draw()

  // --- 7. AlwaysFront (Texture / Deferred after sorted batch; depth param -1) ---
  if (showAlwaysFront) {
    for (let ty = rect.y0; ty <= rect.y1; ty++) {
      for (let tx = rect.x0; tx <= rect.x1; tx++) {
        const g = alwaysFrontAt(tx, ty)
        if (g) drawOverlayTile(ctx, g, tx, ty, 'alwaysFront')
      }
    }
  }

  // --- 8. Atmosphere (outdoor light + weather) ---
  if (atmosphere) {
    drawWorldAtmosphere({ ctx, ...atmosphere })
  }
}
