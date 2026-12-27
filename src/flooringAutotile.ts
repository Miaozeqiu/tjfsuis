/**
 * Port of StardewValley.TerrainFeatures.Flooring
 * Source: tmp/StardewValley/StardewValley/TerrainFeatures/Flooring.cs
 * Art: TerrainFeatures/Flooring.png → /game/flooring.png
 */

export const N = 1
export const E = 2
export const S = 4
export const W = 8
export const NE = 16
export const NW = 32
export const SE = 64
export const SW = 128
export const CARDINALS = 15

/** @deprecated use N/E/S/W */
export const FLOOR_N = N
export const FLOOR_E = E
export const FLOOR_S = S
export const FLOOR_W = W

export const WHICH_WOOD = 0
export const WHICH_STONE = 1
export const WHICH_GHOST = 2
export const WHICH_ICE = 3
export const WHICH_STRAW = 4
export const WHICH_GRAVEL = 5
export const WHICH_BOARDWALK = 6
export const WHICH_COLORED_COBBLE = 7
export const WHICH_COBBLE = 8
export const WHICH_STEPPING = 9
export const WHICH_BRICK = 10
export const WHICH_PLANK = 11
export const WHICH_TOWN = 12

/** Alias used by older call sites */
export const WHICH_FLOOR_GRAVEL = WHICH_GRAVEL

/** Ground cell encoding: legacy land=1 (gravel); Flooring whichFloor → 20+which */
export const GROUND_GRASS = 0
export const GROUND_LAND_LEGACY = 1
export const GROUND_WATER = 2
export const GROUND_BORDER = 3
export const GROUND_FLOOR_BASE = 20

export type FloorFlags = {
  isPathway: boolean
  isSteppingStone: boolean
  drawContouredShadow: boolean
  cornerDecoratedBorders: boolean
}

/** Flooring.ApplyFlooringFlags + loadSprite pathway bits */
export function applyFlooringFlags(whichFloor: number): FloorFlags {
  const flags: FloorFlags = {
    isPathway: false,
    isSteppingStone: false,
    drawContouredShadow: false,
    cornerDecoratedBorders: false,
  }
  if (
    whichFloor === 5 ||
    whichFloor === 6 ||
    whichFloor === 8 ||
    whichFloor === 7 ||
    whichFloor === 11 ||
    whichFloor === 9
  ) {
    flags.isPathway = true
  }
  if (whichFloor === 11 || whichFloor === 12) {
    flags.drawContouredShadow = true
  }
  if (whichFloor === 12) {
    flags.cornerDecoratedBorders = true
  }
  if (whichFloor === 9) {
    flags.isSteppingStone = true
    flags.isPathway = true
  }
  return flags
}

export const FLOOR_TYPES: { which: number; label: string }[] = [
  { which: 0, label: '木板' },
  { which: 1, label: '石砖' },
  { which: 2, label: '幽灵板' },
  { which: 3, label: '冰砖' },
  { which: 4, label: '草垫' },
  { which: 5, label: '泥土小路' }, // Flooring.gravel — TerrainFeatures/Flooring
  { which: 6, label: '木栈道' },
  { which: 7, label: '彩卵石' },
  { which: 8, label: '鹅卵石' },
  { which: 9, label: '踏脚石' },
  { which: 10, label: '红砖' },
  { which: 11, label: '厚木板' },
  { which: 12, label: '城镇石' },
]

/** Flooring.populateDrawGuide — cardinal mask → sourceRectPosition */
export const FLOORING_DRAW_GUIDE: Readonly<Record<number, number>> = {
  0: 0,
  6: 1,
  14: 2,
  12: 3,
  4: 16,
  7: 17,
  15: 18,
  13: 19,
  5: 32,
  3: 33,
  11: 34,
  9: 35,
  1: 48,
  2: 49,
  10: 50,
  8: 51,
}

/**
 * Flooring.populateDrawGuide → drawGuideList (insertion order).
 * Stepping stones use drawGuideList[whichView] instead of neighbor mask.
 */
export const FLOORING_DRAW_GUIDE_LIST: readonly number[] = [
  0, 1, 2, 3, 16, 17, 18, 19, 32, 33, 34, 35, 48, 49, 50, 51,
]

/**
 * Maps/* outdoors tiles used as base ground (hand-placed map art).
 * Default sheet: /game/maps/spring_outdoors.png
 */
export const OUTDOORS_GRASS: readonly [number, number] = [0, 12]
export const OUTDOORS_WATER: readonly [number, number] = [8, 13]
export const OUTDOORS_BORDER: readonly [number, number] = [2, 18]

export function drawOutdoorsTile(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  col: number,
  row: number,
  dx: number,
  dy: number,
  tileSize = 16,
) {
  ctx.drawImage(sheet, col * 16, row * 16, 16, 16, dx, dy, tileSize, tileSize)
}

export function drawGrassCell(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  dx: number,
  dy: number,
  tileSize: number,
  _tx = 0,
  _ty = 0,
) {
  // Same solid grass tile as typical farm Back layer — not a checker of variants.
  drawOutdoorsTile(ctx, sheet, OUTDOORS_GRASS[0], OUTDOORS_GRASS[1], dx, dy, tileSize)
}

export function drawWaterCell(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  dx: number,
  dy: number,
  tileSize: number,
  _tx = 0,
  _ty = 0,
) {
  drawOutdoorsTile(ctx, sheet, OUTDOORS_WATER[0], OUTDOORS_WATER[1], dx, dy, tileSize)
}

export function drawBorderCell(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  dx: number,
  dy: number,
  tileSize: number,
) {
  drawOutdoorsTile(ctx, sheet, OUTDOORS_BORDER[0], OUTDOORS_BORDER[1], dx, dy, tileSize)
}

export function groundToWhichFloor(g: number): number | null {
  if (g === GROUND_LAND_LEGACY) return WHICH_GRAVEL
  if (g >= GROUND_FLOOR_BASE && g <= GROUND_FLOOR_BASE + 12) return g - GROUND_FLOOR_BASE
  return null
}

export function whichFloorToGround(which: number): number {
  if (which === WHICH_GRAVEL) return GROUND_LAND_LEGACY
  return GROUND_FLOOR_BASE + which
}

export function isFlooringGround(g: number): boolean {
  return groundToWhichFloor(g) !== null
}

/** Stable stand-in for Game1.random.Next(16) when placing stepping stones. */
export function steppingStoneView(tx: number, ty: number): number {
  return Math.abs((tx * 73856093) ^ (ty * 19349663)) % 16
}

type NeighborOffset = { dx: number; dy: number; dir: number }

const OFFSETS: NeighborOffset[] = [
  { dx: 0, dy: -1, dir: N },
  { dx: 0, dy: 1, dir: S },
  { dx: 1, dy: 0, dir: E },
  { dx: -1, dy: 0, dir: W },
  { dx: 1, dy: -1, dir: NE },
  { dx: -1, dy: -1, dir: NW },
  { dx: 1, dy: 1, dir: SE },
  { dx: -1, dy: 1, dir: SW },
]

/**
 * Flooring.gatherNeighbors → neighborMask.
 * Off-map counts as matching floor (same as source).
 * On-map only connects to same whichFloor.
 */
export function computeNeighborMask(
  tx: number,
  ty: number,
  mapW: number,
  mapH: number,
  whichFloor: number,
  getGround: (x: number, y: number) => number,
): number {
  let mask = 0
  for (const o of OFFSETS) {
    const nx = tx + o.dx
    const ny = ty + o.dy
    if (nx < 0 || ny < 0 || nx >= mapW || ny >= mapH) {
      mask |= o.dir
      continue
    }
    const other = groundToWhichFloor(getGround(nx, ny))
    if (other === whichFloor) mask |= o.dir
  }
  return mask
}

export function flooringSourceRect(
  whichFloor: number,
  cardinalMask: number,
  opts?: { steppingView?: number },
) {
  const flags = applyFlooringFlags(whichFloor)
  let pos = FLOORING_DRAW_GUIDE[cardinalMask & CARDINALS] ?? FLOORING_DRAW_GUIDE[15]
  if (flags.isSteppingStone) {
    const view = opts?.steppingView ?? 0
    pos = FLOORING_DRAW_GUIDE_LIST[view % FLOORING_DRAW_GUIDE_LIST.length]!
  }
  const sx = (whichFloor % 4) * 64 + ((pos * 16) % 256)
  const sy = Math.floor(pos / 16) * 16 + Math.floor(whichFloor / 4) * 64
  return { sx, sy, w: 16, h: 16, pos }
}

/** Center (mask 15) preview rect for palette chips */
export function flooringPreviewRect(whichFloor: number) {
  return flooringSourceRect(whichFloor, 15)
}

/**
 * Flooring.draw — corner overlays / shadows / main tile (source order).
 * Pass tileX/tileY so stepping stones can pick whichView stably.
 */
export function drawFlooringCell(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  whichFloor: number,
  neighborMask: number,
  dx: number,
  dy: number,
  tileSize = 16,
  tileX = 0,
  tileY = 0,
) {
  const flags = applyFlooringFlags(whichFloor)
  const s = tileSize / 16 // 1px of source art at game 4× → our tile scale
  const drawSum = neighborMask & CARDINALS
  const { sx, sy, w, h } = flooringSourceRect(whichFloor, drawSum, {
    steppingView: steppingStoneView(tileX, tileY),
  })

  if (flags.cornerDecoratedBorders) {
    const border = 6
    const bs = border * s
    const baseX = (whichFloor % 4) * 64
    const baseY = Math.floor(whichFloor / 4) * 64
    if ((neighborMask & (N | W)) === (N | W) && (neighborMask & NW) === 0) {
      ctx.drawImage(sheet, baseX + 64 - border, baseY + 48 - border, border, border, dx, dy, bs, bs)
    }
    if ((neighborMask & (N | E)) === (N | E) && (neighborMask & NE) === 0) {
      ctx.drawImage(
        sheet,
        baseX + 16,
        baseY + 48 - border,
        border,
        border,
        dx + tileSize - bs,
        dy,
        bs,
        bs,
      )
    }
    if ((neighborMask & (E | S)) === (E | S) && (neighborMask & SE) === 0) {
      ctx.drawImage(
        sheet,
        baseX + 16,
        baseY,
        border,
        border,
        dx + tileSize - bs,
        dy + tileSize - bs,
        bs,
        bs,
      )
    }
    if ((neighborMask & (S | W)) === (S | W) && (neighborMask & SW) === 0) {
      ctx.drawImage(
        sheet,
        baseX + 64 - border,
        baseY,
        border,
        border,
        dx,
        dy + tileSize - bs,
        bs,
        bs,
      )
    }
  } else if (!flags.isPathway) {
    const corner = 4 * s
    const inset = 12 * s // 48/64 of tile at game scale
    const baseX = (whichFloor % 4) * 64
    const baseY = Math.floor(whichFloor / 4) * 64
    if ((neighborMask & (N | W)) === (N | W) && (neighborMask & NW) === 0) {
      ctx.drawImage(sheet, baseX + 60, baseY + 44, 4, 4, dx, dy, corner, corner)
    }
    if ((neighborMask & (N | E)) === (N | E) && (neighborMask & NE) === 0) {
      ctx.drawImage(sheet, baseX + 16, baseY + 44, 4, 4, dx + inset, dy, corner, corner)
    }
    if ((neighborMask & (E | S)) === (E | S) && (neighborMask & SE) === 0) {
      ctx.drawImage(sheet, baseX + 16, baseY, 4, 4, dx + inset, dy + inset, corner, corner)
    }
    if ((neighborMask & (S | W)) === (S | W) && (neighborMask & SW) === 0) {
      ctx.drawImage(sheet, baseX + 60, baseY, 4, 4, dx, dy + inset, corner, corner)
    }
    // Flooring.draw: flat black shadow when !drawContouredShadow (non-pathway only)
    if (!flags.drawContouredShadow) {
      ctx.save()
      ctx.globalAlpha = 0.33
      ctx.fillStyle = '#000'
      ctx.fillRect(dx - s, dy + s, tileSize, tileSize)
      ctx.restore()
    }
  }

  if (flags.drawContouredShadow) {
    ctx.save()
    ctx.globalAlpha = 0.33
    ctx.drawImage(sheet, sx, sy, w, h, dx - s, dy + s, tileSize, tileSize)
    ctx.restore()
  }

  ctx.drawImage(sheet, sx, sy, w, h, dx, dy, tileSize, tileSize)
}

/** @deprecated thin wrapper — prefer drawFlooringCell with full mask */
export function drawFlooringTile(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  whichFloor: number,
  neighborMask: number,
  dx: number,
  dy: number,
  tileSize = 16,
) {
  drawFlooringCell(ctx, sheet, whichFloor, neighborMask & CARDINALS, dx, dy, tileSize)
}

export function flooringSourceRect_legacy(whichFloor: number, neighborMask: number) {
  return flooringSourceRect(whichFloor, neighborMask)
}
