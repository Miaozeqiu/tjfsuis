/**
 * Outdoor atmosphere after AlwaysFront.
 * Closer to vanilla: UpdateGameClock outdoorLight, drawWeather (rainTexture / snow),
 * lightmap ReverseSubtract + LightSource (LQ), rain OrangeRed + Blue veil.
 *
 * See Game1._draw lightmap + lightingBlend.
 */

import type { ActiveMapLight, MapLight, LightTextureKey } from './worldLights'
import {
  DEFAULT_LIGHTING_QUALITY,
  VANILLA_TILE_SIZE,
  drawLightSourceOnLightmap,
  lightingQualityHalf,
} from './worldLights'
import { trulyDarkTimeForSeason } from './worldDayNightTiles'

export type WorldWeather = 'sun' | 'rain' | 'snow' | 'wind'

export type { MapLight, ActiveMapLight, LightTextureKey }

/** Rain ambient on outdoor maps (GameLocation.resetLocalState). */
const RAIN_AMBIENT = { r: 255, g: 200, b: 80 }
/** Evening color before transparency (Game1.eveningColor). */
const EVENING_COLOR = { r: 255, g: 255, b: 0 }

function startingToGetDarkTime(season?: string): number {
  switch (season) {
    case 'fall':
      return 1700
    case 'winter':
      return 1600
    default:
      return 1800
  }
}

function adjustedClock(timeOfDay: number): number {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  return t - (t % 100) + ((t % 100) / 10) * 16.66
}

/**
 * Vanilla outdoorLight as lightmap fill RGB (0–255), before ReverseSubtract onto world.
 * Returns null when effectively White (no lighting pass).
 */
export function outdoorLightFill(
  timeOfDay: number,
  weather: WorldWeather = 'sun',
  season?: string,
): { r: number; g: number; b: number } | null {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  const startDark = startingToGetDarkTime(season)
  const trulyDark = trulyDarkTimeForSeason(season)
  const raining = weather === 'rain'
  const adj = adjustedClock(t)

  let r = 255
  let g = 255
  let b = 255

  if (t >= trulyDark || t < 600) {
    const transparency = Math.min(0.93, 0.75 + (adj - trulyDark) * 0.000625)
    if (raining) {
      r = RAIN_AMBIENT.r * transparency
      g = RAIN_AMBIENT.g * transparency
      b = RAIN_AMBIENT.b * transparency
    } else {
      r = EVENING_COLOR.r * transparency
      g = EVENING_COLOR.g * transparency
      b = EVENING_COLOR.b * transparency
    }
  } else if (t >= startDark) {
    const transparency = Math.min(0.93, 0.3 + (adj - startDark) * 0.00225)
    if (raining) {
      r = RAIN_AMBIENT.r * transparency
      g = RAIN_AMBIENT.g * transparency
      b = RAIN_AMBIENT.b * transparency
    } else {
      r = EVENING_COLOR.r * transparency
      g = EVENING_COLOR.g * transparency
      b = EVENING_COLOR.b * transparency
    }
  } else if (raining) {
    r = RAIN_AMBIENT.r * 0.3
    g = RAIN_AMBIENT.g * 0.3
    b = RAIN_AMBIENT.b * 0.3
  } else {
    return null
  }

  if (r >= 250 && g >= 250 && b >= 250) return null
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
}

/**
 * Convert lightmap fill L into multiply factors approximating ReverseSubtract:
 * world_out = world * (1 - L/255). Yellow evening → cool night cast.
 */
export function outdoorLightMultiplyRGB(fill: {
  r: number
  g: number
  b: number
}): { r: number; g: number; b: number } {
  return {
    r: Math.max(0, Math.min(255, Math.round(255 * (1 - fill.r / 255)))),
    g: Math.max(0, Math.min(255, Math.round(255 * (1 - fill.g / 255)))),
    b: Math.max(0, Math.min(255, Math.round(255 * (1 - fill.b / 255)))),
  }
}

/** @deprecated Prefer outdoorLightFill + multiply; kept for callers expecting rgba overlay. */
export function outdoorLightRGBA(
  timeOfDay: number,
  weather: WorldWeather = 'sun',
  season?: string,
): { r: number; g: number; b: number; a: number } | null {
  const fill = outdoorLightFill(timeOfDay, weather, season)
  if (!fill) return null
  const m = outdoorLightMultiplyRGB(fill)
  const darkness = 1 - (m.r + m.g + m.b) / (3 * 255)
  return { r: m.r, g: m.g, b: m.b, a: Math.max(0.05, Math.min(0.85, darkness + 0.15)) }
}

export type AtmosphereDrawInput = {
  ctx: CanvasRenderingContext2D
  /**
   * Top-left of the lit viewport in **canvas pixel space** (ignores current transform).
   * After a camera `translate(-cam)`, pass `0,0` — not world coordinates.
   */
  viewX: number
  viewY: number
  viewW: number
  viewH: number
  /**
   * World-pixel top-left of the same viewport (for converting map Light tile coords).
   * Defaults to viewX/viewY when the canvas is not camera-translated (admin full map).
   */
  worldOriginX?: number
  worldOriginY?: number
  timeOfDay: number
  weather: WorldWeather
  timeMs: number
  season?: string
  tileSize?: number
  /** The enclosed part of a cutaway, in viewport pixels. */
  shelter?: {x:number;y:number;w:number;h:number}
  /** Optional palette-aware compositor operating on the same visible pixels and lightmap. */
  shadePixels?: (world: Uint8ClampedArray, light: Uint8ClampedArray, rain: boolean) => void
  /**
   * Options.lightingQuality (default 32).
   * Lightmap RT is viewport / (LQ/2); lights scale by radius/(LQ/2); composite zoom LQ/2.
   */
  lightingQuality?: number
  lights?: ActiveMapLight[]
  lightTextures?: Partial<Record<LightTextureKey, HTMLImageElement | HTMLCanvasElement | null>>
  /** TileSheets/rain — 16×16 frames. */
  rainTexture?: HTMLImageElement | HTMLCanvasElement | null
  /** Optional dedicated snow strip; vanilla uses mouseCursors (368+f*16, 192). */
  snowTexture?: HTMLImageElement | HTMLCanvasElement | null
  /** mouseCursors — preferred snow source. */
  cursorsTexture?: HTMLImageElement | HTMLCanvasElement | null
}

/** RainDrop — Game1.rainDrops[70]. Positions are viewport-local pixels. */
type RainDrop = { x: number; y: number; frame: number; acc: number }

const RAIN_COUNT = 70
const RAIN_FRAME_MS = 70
/** getSourceRectForStandardTileSheet(rain, frame, 16, 16) */
const RAIN_SRC = 16
/** SpriteBatch scale 4 → 64px on screen when tileSize=64. */
const RAIN_DRAW_SCALE = 4

let rainDrops: RainDrop[] | null = null
let rainViewW = 0
let rainViewH = 0
let lastRainUpdate = 0

/** Game1.snowPos — viewport-linked snow grid offset. */
let snowPosX = 0
let snowPosY = 0
let prevWorldOriginX: number | null = null
let prevWorldOriginY: number | null = null

function texSize(tex: HTMLImageElement | HTMLCanvasElement): { w: number; h: number } {
  const w = 'naturalWidth' in tex ? tex.naturalWidth : tex.width
  const h = 'naturalHeight' in tex ? tex.naturalHeight : tex.height
  return { w: Number(w) || 0, h: Number(h) || 0 }
}

function ensureRainDrops(viewW: number, viewH: number) {
  if (!rainDrops || rainViewW !== viewW || rainViewH !== viewH) {
    rainViewW = viewW
    rainViewH = viewH
    rainDrops = Array.from({ length: RAIN_COUNT }, () => ({
      x: Math.random() * viewW,
      y: Math.random() * viewH,
      frame: Math.floor(Math.random() * 4),
      acc: Math.random() * RAIN_FRAME_MS,
    }))
  }
  return rainDrops
}

/**
 * Game1.updateWeather rain branch.
 * Frame 0 = falling streak; ~10% chance per 70ms tick to enter splash (frames 1–3).
 */
function tickRainDrops(viewW: number, viewH: number, timeMs: number) {
  const drops = ensureRainDrops(viewW, viewH)
  const elapsed = lastRainUpdate ? Math.min(100, timeMs - lastRainUpdate) : 16
  lastRainUpdate = timeMs
  const n = drops.length
  for (let i = 0; i < n; i++) {
    const d = drops[i]!
    if (d.frame === 0) {
      d.acc += elapsed
      if (d.acc < RAIN_FRAME_MS) continue
      d.x += -16 + (i * 8) / n
      d.y += 32 - (i * 8) / n
      d.acc = 0
      // vanilla: random.NextDouble() < 0.1
      if (Math.random() < 0.1) d.frame++
      if (d.y > viewH + 64) d.y = -64
      continue
    }
    d.acc += elapsed
    if (d.acc > RAIN_FRAME_MS) {
      d.frame = (d.frame + 1) % 4
      d.acc = 0
      if (d.frame === 0) {
        d.x = Math.random() * viewW
        d.y = Math.random() * viewH
      }
    }
  }
}

/**
 * Shift rain with camera (Game1.updateRaindropPosition / pan).
 * worldOrigin delta: positive when camera moves right/down in world space.
 */
function panRainDrops(dx: number, dy: number, viewW: number, viewH: number) {
  if (!rainDrops || (!dx && !dy)) return
  for (const d of rainDrops) {
    d.x -= dx
    d.y -= dy
    if (d.y > viewH + 64) d.y = -64
    else if (d.x < -64) d.x = viewW
    else if (d.y < -64) d.y = viewH
    else if (d.x > viewW + 64) d.x = -64
  }
}

/**
 * Game1.updateFloatingObjectPositionForMovement(snowPos, current, previous, speed: -1).
 * Makes snow appear world-anchored while the camera moves.
 */
function updateSnowPosForCamera(worldOriginX: number, worldOriginY: number) {
  if (prevWorldOriginX == null || prevWorldOriginY == null) {
    prevWorldOriginX = worldOriginX
    prevWorldOriginY = worldOriginY
    return
  }
  const curX = worldOriginX
  const curY = worldOriginY
  const prevX = prevWorldOriginX
  const prevY = prevWorldOriginY
  const speed = -1
  if (curY < prevY) snowPosY -= Math.abs(curY - prevY) * speed
  else if (curY > prevY) snowPosY += Math.abs(curY - prevY) * speed
  if (curX > prevX) snowPosX += Math.abs(curX - prevX) * speed
  else if (curX < prevX) snowPosX -= Math.abs(curX - prevX) * speed
  prevWorldOriginX = curX
  prevWorldOriginY = curY
}

function syncWeatherCamera(input: AtmosphereDrawInput) {
  const ox = input.worldOriginX ?? input.viewX
  const oy = input.worldOriginY ?? input.viewY
  if (prevWorldOriginX != null && prevWorldOriginY != null) {
    const dx = ox - prevWorldOriginX
    const dy = oy - prevWorldOriginY
    if (input.weather === 'rain') panRainDrops(dx, dy, input.viewW, input.viewH)
  }
  if (input.weather === 'snow') updateSnowPosForCamera(ox, oy)
  else {
    // Still track origin so next snow start doesn't jump
    prevWorldOriginX = ox
    prevWorldOriginY = oy
  }
}

/** Low-res lightmap RT (Game1.allocateLightmap). */
let lightmapCanvas: HTMLCanvasElement | null = null
/** Upscaled lightmap for ReverseSubtract onto the viewport. */
let lightmapFullCanvas: HTMLCanvasElement | null = null

function getLightmapCanvas(w: number, h: number): HTMLCanvasElement {
  if (!lightmapCanvas || lightmapCanvas.width !== w || lightmapCanvas.height !== h) {
    lightmapCanvas = document.createElement('canvas')
    lightmapCanvas.width = Math.max(1, Math.floor(w))
    lightmapCanvas.height = Math.max(1, Math.floor(h))
  }
  return lightmapCanvas
}

function getLightmapFullCanvas(w: number, h: number): HTMLCanvasElement {
  if (!lightmapFullCanvas || lightmapFullCanvas.width !== w || lightmapFullCanvas.height !== h) {
    lightmapFullCanvas = document.createElement('canvas')
    lightmapFullCanvas.width = Math.max(1, Math.floor(w))
    lightmapFullCanvas.height = Math.max(1, Math.floor(h))
  }
  return lightmapFullCanvas
}

/**
 * Game1 lightingBlend: ReverseSubtract, SourceColor, Dest One
 * → result = dest − source·source (0–1), i.e. dest − src²/255 in 8-bit.
 */
function applyLightingReverseSubtract(
  ctx: CanvasRenderingContext2D,
  viewX: number,
  viewY: number,
  lm: HTMLCanvasElement,
  shadePixels: AtmosphereDrawInput['shadePixels'],
  shelter: AtmosphereDrawInput['shelter'],
  extra?: { r: number; g: number; b: number } | null,
) {
  const w = lm.width
  const h = lm.height
  if (w < 1 || h < 1) return
  const lctx = lm.getContext('2d', { willReadFrequently: true })
  if (!lctx) return
  const world = ctx.getImageData(viewX, viewY, w, h)
  const light = lctx.getImageData(0, 0, w, h)
  const wd = world.data
  const ld = light.data
  if (shadePixels) {
    shadePixels(wd, ld, !!extra)
    if (shelter) {
      // putImageData ignores the clipping path. Write the four outdoor
      // strips without replacing the already illuminated interior pixels.
      const left = Math.max(0,Math.min(w,Math.round(shelter.x)))
      const right = Math.max(left,Math.min(w,Math.round(shelter.x+shelter.w)))
      const top = Math.max(0,Math.min(h,Math.round(shelter.y)))
      const bottom = Math.max(top,Math.min(h,Math.round(shelter.y+shelter.h)))
      if(top>0)ctx.putImageData(world,viewX,viewY,0,0,w,top)
      if(bottom<h)ctx.putImageData(world,viewX,viewY,0,bottom,w,h-bottom)
      if(bottom>top&&left>0)ctx.putImageData(world,viewX,viewY,0,top,left,bottom-top)
      if(bottom>top&&right<w)ctx.putImageData(world,viewX,viewY,right,top,w-right,bottom-top)
    } else ctx.putImageData(world, viewX, viewY)
    return
  }
  const exR = extra ? (extra.r * extra.r) / 255 : 0
  const exG = extra ? (extra.g * extra.g) / 255 : 0
  const exB = extra ? (extra.b * extra.b) / 255 : 0
  for (let i = 0; i < wd.length; i += 4) {
    const lr = ld[i]
    const lg = ld[i + 1]
    const lb = ld[i + 2]
    const a = ld[i + 3] / 255
    // Opaque lightmap texels: use full strength; punch holes keep A=255 in vanilla.
    const strength = a > 0.001 ? (a >= 0.999 ? 1 : a) : lr + lg + lb > 0 ? 1 : 0
    if (strength > 0.001) {
      wd[i] = Math.max(0, wd[i] - ((lr * lr) / 255) * strength - exR)
      wd[i + 1] = Math.max(0, wd[i + 1] - ((lg * lg) / 255) * strength - exG)
      wd[i + 2] = Math.max(0, wd[i + 2] - ((lb * lb) / 255) * strength - exB)
    } else if (exR || exG || exB) {
      wd[i] = Math.max(0, wd[i] - exR)
      wd[i + 1] = Math.max(0, wd[i + 1] - exG)
      wd[i + 2] = Math.max(0, wd[i + 2] - exB)
    }
  }
  ctx.putImageData(world, viewX, viewY)
}

/**
 * Lightmap fill with outdoorLight + LightSource (Color.Black × texture), LQ scale,
 * LinearClamp upscale, then ReverseSubtract onto world.
 * Rain OrangeRed×0.45 folded into the same lightingBlend batch.
 */
export function drawOutdoorLightOverlay(input: AtmosphereDrawInput) {
  const fill = outdoorLightFill(input.timeOfDay, input.weather, input.season)
  const raining = input.weather === 'rain'
  if (!fill && !raining) return

  const { ctx, viewX, viewY, viewW, viewH } = input
  const tileSize = input.tileSize ?? VANILLA_TILE_SIZE
  const lq = input.lightingQuality ?? DEFAULT_LIGHTING_QUALITY
  const lqHalf = lightingQualityHalf(lq)
  const fullW = Math.max(1, Math.ceil(viewW))
  const fullH = Math.max(1, Math.ceil(viewH))
  // Game1.allocateLightmap: (viewport + 64) / (LQ/2)
  const pad = tileSize
  const lmW = Math.max(1, Math.ceil((fullW + pad) / lqHalf))
  const lmH = Math.max(1, Math.ceil((fullH + pad) / lqHalf))
  const lm = getLightmapCanvas(lmW, lmH)
  const lctx = lm.getContext('2d')
  if (!lctx) return

  lctx.setTransform(1, 0, 0, 1, 0, 0)
  lctx.globalCompositeOperation = 'source-over'
  lctx.globalAlpha = 1
  lctx.imageSmoothingEnabled = false
  lctx.clearRect(0, 0, lmW, lmH)
  if (fill) {
    lctx.fillStyle = `rgb(${fill.r},${fill.g},${fill.b})`
    lctx.fillRect(0, 0, lmW, lmH)

    if (input.lights?.length) {
      const originX = input.worldOriginX ?? viewX
      const originY = input.worldOriginY ?? viewY
      const textures = input.lightTextures ?? {}
      const cull = 512 * (tileSize / VANILLA_TILE_SIZE) * 1.1
      for (const light of input.lights) {
        const worldCx = light.x * tileSize + tileSize / 2
        const worldCy = light.y * tileSize + tileSize / 2
        const screenCx = worldCx - originX
        const screenCy = worldCy - originY
        if (
          screenCx < -cull ||
          screenCy < -cull ||
          screenCx > fullW + cull ||
          screenCy > fullH + cull
        ) {
          continue
        }
        // GlobalToLocal(pos) / (LQ/2)
        drawLightSourceOnLightmap(lctx, light, {
          cx: screenCx / lqHalf,
          cy: screenCy / lqHalf,
          tileSize,
          lightingQuality: lq,
          alpha: light.alpha,
          textures,
        })
      }
    }
  }

  // Upscale with LinearClamp (Game1 lightingBlend SamplerState.LinearClamp).
  const full = getLightmapFullCanvas(fullW, fullH)
  const fctx = full.getContext('2d')
  if (!fctx) return
  fctx.setTransform(1, 0, 0, 1, 0, 0)
  fctx.globalCompositeOperation = 'source-over'
  fctx.globalAlpha = 1
  fctx.imageSmoothingEnabled = true
  fctx.imageSmoothingQuality = 'high'
  // Avoid transparent gaps (purple void) if upscale is smaller than the viewport.
  if (fill) {
    fctx.fillStyle = `rgb(${fill.r},${fill.g},${fill.b})`
    fctx.fillRect(0, 0, fullW, fullH)
  } else {
    fctx.clearRect(0, 0, fullW, fullH)
  }
  // render_zoom = LQ/2 (Game1.DrawLightmapOnScreen)
  fctx.drawImage(lm, 0, 0, lmW, lmH, 0, 0, lmW * lqHalf, lmH * lqHalf)

  const rainOrange = raining
    ? { r: Math.round(255 * 0.45), g: Math.round(69 * 0.45), b: 0 }
    : null

  applyLightingReverseSubtract(ctx, viewX, viewY, full, input.shadePixels, input.shelter, rainOrange)
}

export function drawRainOverlay(input: AtmosphereDrawInput) {
  if (input.weather !== 'rain') return
  const { ctx, viewX, viewY, viewW, viewH, timeMs } = input
  tickRainDrops(viewW, viewH, timeMs)
  const drops = ensureRainDrops(viewW, viewH)
  const tex = input.rainTexture
  const tileSize = input.tileSize ?? 64
  // Vanilla: 16×16 × scale 4 onto the screen RT (not world-translated).
  const scale = RAIN_DRAW_SCALE * (tileSize / 64)
  const drawSize = RAIN_SRC * scale

  ctx.save()
  // Caller may ctx.translate(-cam) for the world — weather is screen-space.
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.imageSmoothingEnabled = false
  if (tex) {
    const { w: tw, h: th } = texSize(tex)
    if (tw > 0 && th > 0) {
      for (const d of drops) {
        // getSourceRectForStandardTileSheet(rainTexture, frame, 16, 16)
        // Vanilla rain sheet is 64×32 (4 frames × 2 rows).
        const sx = (d.frame * RAIN_SRC) % tw
        const sy = Math.floor((d.frame * RAIN_SRC) / tw) * RAIN_SRC
        if (sy + RAIN_SRC > th) continue
        ctx.drawImage(
          tex,
          sx,
          sy,
          RAIN_SRC,
          RAIN_SRC,
          viewX + d.x,
          viewY + d.y,
          drawSize,
          drawSize,
        )
      }
    }
  } else {
    ctx.strokeStyle = 'rgba(180,200,255,0.55)'
    ctx.lineWidth = 1.5
    for (const d of drops) {
      ctx.beginPath()
      ctx.moveTo(viewX + d.x, viewY + d.y)
      ctx.lineTo(viewX + d.x - 3, viewY + d.y + 12)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * Game1.drawWeather snow:
 *   mouseCursors (368 + (ms%1200)/75*16, 192, 16, 16)
 *   grid every 64px, offset snowPos, Color.White * 0.8 * snowTransparency
 */
export function drawSnowOverlay(input: AtmosphereDrawInput) {
  if (input.weather !== 'snow') return
  const { ctx, viewX, viewY, viewW, viewH, timeMs } = input
  const tileSize = input.tileSize ?? 64
  const scale = 4 * (tileSize / 64)
  const drawSize = 16 * scale
  const grid = 64 * (tileSize / 64)
  // Campus snow is composed after lighting, so keep the flakes translucent.
  const alpha = input.shadePixels ? 0.4 : 0.8

  const frame = Math.floor((timeMs % 1200) / 75)
  snowPosX %= grid
  snowPosY %= grid

  let tex: HTMLImageElement | HTMLCanvasElement | null | undefined = input.cursorsTexture
  let srcBaseX = 368
  let srcY = 192
  if (!tex) {
    tex = input.snowTexture
    srcBaseX = 0
    srcY = 0
  }

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = alpha

  if (!tex) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    for (let x = -grid + (snowPosX % grid); x < viewW; x += grid) {
      for (let y = -grid + (snowPosY % grid); y < viewH; y += grid) {
        ctx.beginPath()
        ctx.arc(viewX + x + 8, viewY + y + 8, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
    return
  }

  const { w: tw, h: th } = texSize(tex)
  if (tw < 1 || th < 1) {
    ctx.restore()
    return
  }
  const sx = srcBaseX + frame * 16
  if (sx + 16 > tw || srcY + 16 > th) {
    ctx.restore()
    return
  }

  for (let x = -grid + (snowPosX % grid); x < viewW; x += grid) {
    for (let y = -grid + (snowPosY % grid); y < viewH; y += grid) {
      ctx.drawImage(
        tex,
        sx,
        srcY,
        16,
        16,
        viewX + Math.floor(x),
        viewY + Math.floor(y),
        drawSize,
        drawSize,
      )
    }
  }
  ctx.restore()
}

/** @deprecated OrangeRed is applied inside drawOutdoorLightOverlay via ReverseSubtract. */
export function drawRainLightingTint(_input: AtmosphereDrawInput) {
  /* folded into drawOutdoorLightOverlay */
}

export function drawRainBlueVeil(input: AtmosphereDrawInput) {
  if (input.weather !== 'rain') return
  const { ctx, viewX, viewY, viewW, viewH } = input
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = input.shadePixels ? 'rgba(57,84,154,0.12)' : 'rgba(0,0,255,0.2)'
  ctx.fillRect(viewX, viewY, viewW, viewH)
  ctx.restore()
}

/**
 * Vanilla order after AlwaysFront:
 *   weather particles → lightmap ReverseSubtract (+ rain OrangeRed) → rain Blue×0.2
 */
export function drawWorldAtmosphere(input: AtmosphereDrawInput) {
  syncWeatherCamera(input)
  // A palette-aware compositor needs the original sprite colours.
  // Semitransparent flakes change those colours, so layer them afterwards.
  if (input.shadePixels) drawOutdoorLightOverlay(input)
  const {shelter,ctx,viewX,viewY}=input
  if(shelter){
    ctx.save()
    ctx.setTransform(1,0,0,1,0,0)
    const air=new Path2D()
    air.rect(viewX,viewY,input.viewW,input.viewH)
    air.rect(viewX+Math.round(shelter.x),viewY+Math.round(shelter.y),shelter.w,shelter.h)
    ctx.clip(air,'evenodd')
  }
  // Mutual exclusion like Game1.updateWeather early-outs
  if (input.weather === 'snow') {
    drawSnowOverlay(input)
  } else if (input.weather === 'rain') {
    drawRainOverlay(input)
  }
  if (!input.shadePixels) drawOutdoorLightOverlay(input)
  drawRainBlueVeil(input)
  if(shelter)ctx.restore()
}

export function formatTimeOfDay(timeOfDay: number): string {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  const h = Math.floor(t / 100)
  const m = Math.floor(((t % 100) / 100) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
