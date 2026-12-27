import type { WorldWeather } from './worldAtmosphere'
import { isTimeToTurnOffLighting, trulyDarkTimeForSeason } from './worldDayNightTiles'

/**
 * Vanilla map Light property → LightSource seeds.
 * Format: `x y textureIndex` triples (radius hardcoded to 1 in GameLocation.resetLocalState).
 * Beach.tmx: `44 33 4 90 35 4 44 32 6 90 36 6`
 *
 * Draw math (Game1._draw lightmap):
 *   scale on lightmap = radius / (lightingQuality / 2)
 *   lightmap upscale   = lightingQuality / 2
 *   → screen size ≈ textureSize * radius * (tileSize / 64)
 * Default Options.lightingQuality = 32. Map lights use Color.Black.
 */

/** LightSource.LightContext — fadeOut applies only to WindowLight. */
export type LightContext = 'MapLight' | 'WindowLight'

export type MapLight = {
  x: number
  y: number
  texture: number
  radius: number
  /** GameLocation.resetLocalState: Light → MapLight; WindowLight / lightGlows → WindowLight. */
  context?: LightContext
}

/** Map light with optional alpha (LightSource.color.A / 255). */
export type ActiveMapLight = MapLight & { alpha?: number }

/** LightSource.Draw fadeOut when WindowLight + rain / isTimeToTurnOffLighting. */
export const WINDOW_LIGHT_FADE_OUT = 4

/** Game1.realMilliSecondsPerGameMinute (default 700). */
export const REAL_MS_PER_GAME_MINUTE = 700

/** XNA default target; used to derive fade duration from fadeOut only. */
export const VANILLA_TARGET_FPS = 60

/** Minutes of game clock for WindowLight to reach A=0 (256/fadeOut frames @ target FPS). */
export const WINDOW_LIGHT_FADE_GAME_MINUTES =
  (256 / WINDOW_LIGHT_FADE_OUT / VANILLA_TARGET_FPS) * (1000 / REAL_MS_PER_GAME_MINUTE)

/** Options.lightingQuality default. */
export const DEFAULT_LIGHTING_QUALITY = 32

/** Vanilla world tile pixels. */
export const VANILLA_TILE_SIZE = 64

export type LightTextureKey = 'sconceLight' | 'indoorWindowLight' | 'lantern' | 'windowLight'

/** Native light texture sizes (LooseSprites/Lighting). */
export const LIGHT_TEXTURE_NATIVE: Record<LightTextureKey, { w: number; h: number }> = {
  lantern: { w: 128, h: 128 },
  windowLight: { w: 192, h: 192 },
  sconceLight: { w: 512, h: 512 },
  indoorWindowLight: { w: 493, h: 638 },
}

function parseLightPropertyTriples(
  raw: string | undefined | null,
  context: LightContext,
): MapLight[] {
  if (!raw?.trim()) return []
  const parts = raw.trim().split(/\s+/)
  const out: MapLight[] = []
  for (let i = 0; i + 2 < parts.length; i += 3) {
    const x = Number(parts[i])
    const y = Number(parts[i + 1])
    const texture = Number(parts[i + 2])
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(texture)) continue
    out.push({ x: x | 0, y: y | 0, texture: texture | 0, radius: 1, context })
  }
  return out
}

/** TMX / map property `Light` → LightContext.MapLight (Beach pier lamps, etc.). */
export function parseMapLightProperty(raw: string | undefined | null): MapLight[] {
  return parseLightPropertyTriples(raw, 'MapLight')
}

/** TMX / map property `WindowLight` → LightContext.WindowLight (fades in rain / late night). */
export function parseWindowLightProperty(raw: string | undefined | null): MapLight[] {
  return parseLightPropertyTriples(raw, 'WindowLight')
}

export function serializeMapLightProperty(lights: MapLight[]): string {
  return lights.map((l) => `${l.x} ${l.y} ${l.texture}`).join(' ')
}

/** Beach.tmx Light property (authoritative seed when JSON lacks lights). */
export const BEACH_MAP_LIGHTS: MapLight[] = parseMapLightProperty(
  '44 33 4 90 35 4 44 32 6 90 36 6',
)

export function lightContextOf(light: MapLight): LightContext {
  return light.context ?? 'MapLight'
}

export function isWindowLightContext(light: MapLight): boolean {
  return lightContextOf(light) === 'WindowLight'
}

/** Common WindowLight texture indices (not sufficient alone for fade — use context). */
export function isWindowLightTexture(textureIndex: number): boolean {
  return textureIndex === 2 || textureIndex === 6
}

function linearMinutesFromTimeOfDay(timeOfDay: number): number {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  return Math.floor(t / 100) * 60 + (t % 100)
}

/**
 * WindowLight alpha while fading (LightSource.Draw: A -= fadeOut each frame).
 * Uses fadeFrames when provided; otherwise minutes past isTimeToTurnOffLighting
 * with duration derived from fadeOut + realMilliSecondsPerGameMinute only.
 */
export function windowLightFadeAlpha(
  timeOfDay: number,
  weather: WorldWeather = 'sun',
  season?: string,
  opts?: { fadeFrames?: number },
): number {
  if (weather !== 'rain' && !isTimeToTurnOffLighting(timeOfDay, season)) return 1
  if (opts?.fadeFrames != null && opts.fadeFrames >= 0) {
    return Math.max(0, 1 - (opts.fadeFrames * WINDOW_LIGHT_FADE_OUT) / 256)
  }
  const turnOff = trulyDarkTimeForSeason(season) - 100
  const past =
    linearMinutesFromTimeOfDay(timeOfDay) - linearMinutesFromTimeOfDay(turnOff)
  if (past <= 0) return 1
  return Math.max(0, 1 - past / WINDOW_LIGHT_FADE_GAME_MINUTES)
}

/**
 * Active map lights for lightmap punch — only LightContext.WindowLight fades
 * when raining or Game1.isTimeToTurnOffLighting; MapLight (incl. Beach.tmx Light) unchanged.
 */
export function resolveActiveMapLights(
  lights: MapLight[],
  timeOfDay: number,
  weather: WorldWeather = 'sun',
  season?: string,
  opts?: { fadeFrames?: number },
): ActiveMapLight[] {
  if (!lights.length) return lights
  const fade = windowLightFadeAlpha(timeOfDay, weather, season, opts)
  const suppressWindow = weather === 'rain' || isTimeToTurnOffLighting(timeOfDay, season)
  if (!suppressWindow) return lights.map((l) => ({ ...l, alpha: 1 }))
  return lights
    .map((l) => {
      if (!isWindowLightContext(l)) return { ...l, alpha: 1 }
      return { ...l, alpha: fade }
    })
    .filter((l) => l.alpha == null || l.alpha > 0.001)
}

/** @deprecated Prefer resolveActiveMapLights (supports gradual WindowLight fade). */
export function filterActiveMapLights(
  lights: MapLight[],
  timeOfDay: number,
  weather: WorldWeather = 'sun',
  season?: string,
): MapLight[] {
  return resolveActiveMapLights(lights, timeOfDay, weather, season)
}

export function lightTextureKey(textureIndex: number): LightTextureKey {
  switch (textureIndex) {
    case 1:
      return 'lantern'
    case 2:
      return 'windowLight'
    case 6:
      return 'indoorWindowLight'
    case 4:
    default:
      return 'sconceLight'
  }
}

/** lightingQuality / 2 — lightmap texel scale + composite zoom. */
export function lightingQualityHalf(lightingQuality: number = DEFAULT_LIGHTING_QUALITY): number {
  const q = Math.max(2, lightingQuality | 0)
  return q / 2
}

/** Reused for Color.Black × lightTexture (NonPremultiplied AlphaBlend). */
let blackLightSilhouette: HTMLCanvasElement | null = null

function getBlackLightSilhouette(w: number, h: number): HTMLCanvasElement {
  const iw = Math.max(1, Math.ceil(w))
  const ih = Math.max(1, Math.ceil(h))
  if (!blackLightSilhouette || blackLightSilhouette.width < iw || blackLightSilhouette.height < ih) {
    blackLightSilhouette = document.createElement('canvas')
    blackLightSilhouette.width = iw
    blackLightSilhouette.height = ih
  }
  return blackLightSilhouette
}

/**
 * SpriteBatch scale for a LightSource on the lightmap RT.
 * Vanilla: radius / (LQ/2). When tileSize ≠ 64, multiply by tileSize/64.
 */
export function lightSourceLightmapScale(
  radius: number,
  tileSize: number,
  lightingQuality: number = DEFAULT_LIGHTING_QUALITY,
): number {
  const lqHalf = lightingQualityHalf(lightingQuality)
  return (radius / lqHalf) * (tileSize / VANILLA_TILE_SIZE)
}

/**
 * Draw one LightSource onto a lightmap already filled with outdoorLight.
 * Matches NonPremultiplied + Color.Black * lightTexture.
 */
export function drawLightSourceOnLightmap(
  ctx: CanvasRenderingContext2D,
  light: MapLight,
  opts: {
    cx: number
    cy: number
    tileSize: number
    lightingQuality?: number
    /** LightSource.color.A / 255 (default 1). */
    alpha?: number
    textures: Partial<Record<LightTextureKey, HTMLImageElement | HTMLCanvasElement | null>>
  },
) {
  const lq = opts.lightingQuality ?? DEFAULT_LIGHTING_QUALITY
  const scale = lightSourceLightmapScale(light.radius, opts.tileSize, lq)
  const key = lightTextureKey(light.texture)
  const tex = opts.textures[key]
  const native = LIGHT_TEXTURE_NATIVE[key]
  const lightAlpha = opts.alpha == null ? 1 : Math.max(0, Math.min(1, opts.alpha))
  if (lightAlpha <= 0.001) return
  const tw =
    tex && ('naturalWidth' in tex ? tex.naturalWidth : tex.width) > 0
      ? 'naturalWidth' in tex
        ? tex.naturalWidth
        : tex.width
      : native.w
  const th =
    tex && ('naturalHeight' in tex ? tex.naturalHeight : tex.height) > 0
      ? 'naturalHeight' in tex
        ? tex.naturalHeight
        : tex.height
      : native.h
  const dw = tw * scale
  const dh = th * scale
  const { cx, cy } = opts

  const x = cx - dw / 2
  const y = cy - dh / 2

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = lightAlpha
  if (tex && tw > 0 && th > 0) {
    // LightSource.Draw: Color.Black * texture, default AlphaBlend on lightmap fill.
    // → destRGB *= (1 − textureAlpha); destAlpha stays 255.
    const sil = getBlackLightSilhouette(dw, dh)
    const sctx = sil.getContext('2d')
    if (sctx) {
      sctx.setTransform(1, 0, 0, 1, 0, 0)
      sctx.globalCompositeOperation = 'source-over'
      sctx.clearRect(0, 0, dw, dh)
      sctx.drawImage(tex, 0, 0, tw, th, 0, 0, dw, dh)
      sctx.globalCompositeOperation = 'source-in'
      sctx.fillStyle = '#000'
      sctx.fillRect(0, 0, dw, dh)
      ctx.drawImage(sil, 0, 0, dw, dh, x, y, dw, dh)
    }
  } else {
    const rx = dw / 2
    const ry = dh / 2
    const g = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.05, cx, cy, Math.max(rx, ry))
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(0.45, 'rgba(0,0,0,0.55)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Draw map lights into an already-filled outdoorLight buffer.
 * Prefer drawOutdoorLightOverlay; kept for admin / legacy callers.
 */
export function punchMapLights(
  ctx: CanvasRenderingContext2D,
  lights: MapLight[],
  tileSize: number,
  textures: Partial<Record<LightTextureKey, HTMLImageElement | HTMLCanvasElement | null>>,
  opts?: {
    viewX?: number
    viewY?: number
    viewW?: number
    viewH?: number
    lightingQuality?: number
    lightmapSpace?: boolean
    worldOriginX?: number
    worldOriginY?: number
  },
) {
  if (!lights.length) return
  const lq = opts?.lightingQuality ?? DEFAULT_LIGHTING_QUALITY
  const lqHalf = lightingQualityHalf(lq)
  const T = tileSize
  const pad = 8 * T
  const vx = opts?.viewX ?? -1e9
  const vy = opts?.viewY ?? -1e9
  const vw = opts?.viewW ?? 2e9
  const vh = opts?.viewH ?? 2e9
  const originX = opts?.worldOriginX ?? 0
  const originY = opts?.worldOriginY ?? 0

  for (const light of lights) {
    let cx: number
    let cy: number
    if (opts?.lightmapSpace) {
      cx = (light.x * T + T / 2 - originX) / lqHalf
      cy = (light.y * T + T / 2 - originY) / lqHalf
    } else {
      cx = light.x * T + T / 2
      cy = light.y * T + T / 2
      if (cx < vx - pad || cy < vy - pad || cx > vx + vw + pad || cy > vy + vh + pad) continue
    }
    drawLightSourceOnLightmap(ctx, light, {
      cx,
      cy,
      tileSize: T,
      // LQ=2 → scale=radius on a full-resolution buffer
      lightingQuality: opts?.lightmapSpace ? lq : 2,
      textures,
    })
  }
}
