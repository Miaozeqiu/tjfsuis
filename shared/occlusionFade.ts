/**
 * Occlusion fade when scenery covers the farmer.
 *
 * ## Buildings
 * Fade only when:
 * 1. Farmer body center is within the building’s opaque horizontal span (not side-grazing),
 * 2. Sprite overlaps a solid artMask cell (or opaque bounds if no mask), AND
 * 3. Building sorts in front (drawn on top): buildingSortY > farmerStandingY.
 *
 * ## Wild Tree / Fruit Tree
 * Fixed probe rects from Tree.cs / FruitTree.cs (unchanged).
 */

export type FadeRect = { x: number; y: number; w: number; h: number }
export type FadeBox = { x: number; y: number; w: number; h: number }

function intersects(a: FadeBox, b: FadeRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

/**
 * World-space sprite bounds — matches `drawStructure` bottom-align + DrawOffset.
 */
export function buildingSpriteRect(
  tileX: number,
  tileY: number,
  tilesHigh: number,
  spriteSourceWidthPx: number,
  spriteSourceHeightPx: number,
  tileSize: number,
  drawOffset?: { x: number; y: number } | null,
): FadeRect {
  const z = tileSize / 16
  const dw = Math.max(1, spriteSourceWidthPx) * z
  const dh = Math.max(1, spriteSourceHeightPx) * z
  const ox = (drawOffset?.x ?? 0) * z
  const oy = (drawOffset?.y ?? 0) * z
  return {
    x: tileX * tileSize + ox,
    y: tileY * tileSize + Math.max(1, tilesHigh) * tileSize - dh + oy,
    w: dw,
    h: dh,
  }
}

/** Tighten sprite rect to artMask solid cells (skip empty sheet padding). */
export function buildingOpaqueSpriteRect(
  tileX: number,
  tileY: number,
  tilesHigh: number,
  spriteSourceWidthPx: number,
  spriteSourceHeightPx: number,
  tileSize: number,
  drawOffset?: { x: number; y: number } | null,
  artMask?: string[] | null,
): FadeRect {
  const full = buildingSpriteRect(
    tileX,
    tileY,
    tilesHigh,
    spriteSourceWidthPx,
    spriteSourceHeightPx,
    tileSize,
    drawOffset,
  )
  if (!artMask?.length) return full
  const rows = artMask.length
  let cols = 0
  for (const line of artMask) cols = Math.max(cols, line.length)
  if (rows < 1 || cols < 1) return full

  let c0 = cols
  let c1 = -1
  let r0 = rows
  let r1 = -1
  for (let r = 0; r < rows; r++) {
    const line = artMask[r] ?? ''
    for (let c = 0; c < cols; c++) {
      if (line[c] !== 'X') continue
      c0 = Math.min(c0, c)
      c1 = Math.max(c1, c)
      r0 = Math.min(r0, r)
      r1 = Math.max(r1, r)
    }
  }
  if (c1 < c0 || r1 < r0) return full

  const cellW = full.w / cols
  const cellH = full.h / rows
  return {
    x: full.x + c0 * cellW,
    y: full.y + r0 * cellH,
    w: (c1 - c0 + 1) * cellW,
    h: (r1 - r0 + 1) * cellH,
  }
}

/**
 * @deprecated Prefer buildingSpriteRect / buildingOpaqueSpriteRect.
 */
export function buildingFadeRect(
  tileX: number,
  tileY: number,
  tilesWide: number,
  tilesHigh: number,
  spriteSourceHeightPx: number,
  tileSize: number,
): FadeRect | null {
  return buildingSpriteRect(
    tileX,
    tileY,
    tilesHigh,
    Math.max(1, tilesWide) * 16,
    spriteSourceHeightPx,
    tileSize,
  )
}

export function wildTreeFadeRect(tileX: number, tileY: number, tileSize: number): FadeRect {
  return {
    x: tileSize * (tileX - 1),
    y: tileSize * (tileY - 5),
    w: (tileSize * 192) / 64,
    h: (tileSize * 288) / 64,
  }
}

export function fruitTreeFadeRect(tileX: number, tileY: number, tileSize: number): FadeRect {
  return {
    x: tileSize * (tileX - 1),
    y: tileSize * (tileY - 4),
    w: (tileSize * 192) / 64,
    h: (tileSize * 224) / 64,
  }
}

export type TreeFadeKind = 'wild' | 'fruit'

export function treeFadeRect(
  kind: TreeFadeKind,
  tileX: number,
  tileY: number,
  tileSize: number,
): FadeRect {
  return kind === 'fruit'
    ? fruitTreeFadeRect(tileX, tileY, tileSize)
    : wildTreeFadeRect(tileX, tileY, tileSize)
}

export const OCCLUSION_FADE_MIN = 0.4
export const TREE_FADE_OUT_STEP = 0.09
export const TREE_FADE_IN_STEP = 0.05
export const BUILDING_FADE_OUT_STEP = 0.08
export const BUILDING_FADE_IN_STEP = 0.05

export function stepOcclusionAlpha(
  current: number,
  occluding: boolean,
  fadeOutStep: number,
  fadeInStep: number,
  minAlpha = OCCLUSION_FADE_MIN,
): number {
  if (occluding) return Math.max(minAlpha, current - fadeOutStep)
  return Math.min(1, current + fadeInStep)
}

export function farmerBehindTree(
  farmerBb: FadeBox,
  kind: TreeFadeKind,
  tileX: number,
  tileY: number,
  tileSize: number,
): boolean {
  return intersects(farmerBb, treeFadeRect(kind, tileX, tileY, tileSize))
}

/** Building.draw sort Y — keep in sync with worldCompositor.buildingDepth. */
export function buildingSortY(
  tileY: number,
  tilesHigh: number,
  tileSize: number,
  sortTileOffset = 0,
): number {
  return (tileY + tilesHigh - sortTileOffset) * tileSize
}

export type BuildingOcclusionOpts = {
  spriteSourceWidthPx?: number
  drawOffset?: { x: number; y: number } | null
  /** Same standingY used in FrontToBack sort (farmerStandingPixelY). */
  farmerStandingY?: number
  sortTileOffset?: number
  artMask?: string[] | null
}

/** True if farmer overlaps any solid artMask cell (not just the AABB). */
function overlapsArtMaskCells(
  farmerBb: FadeBox,
  full: FadeRect,
  artMask: string[],
): boolean {
  const rows = artMask.length
  let cols = 0
  for (const line of artMask) cols = Math.max(cols, line.length)
  if (rows < 1 || cols < 1) return intersects(farmerBb, full)

  const cellW = full.w / cols
  const cellH = full.h / rows
  if (cellW < 1e-6 || cellH < 1e-6) return false

  const c0 = Math.max(0, Math.floor((farmerBb.x - full.x) / cellW))
  const c1 = Math.min(cols - 1, Math.floor((farmerBb.x + farmerBb.w - 1e-6 - full.x) / cellW))
  const r0 = Math.max(0, Math.floor((farmerBb.y - full.y) / cellH))
  const r1 = Math.min(rows - 1, Math.floor((farmerBb.y + farmerBb.h - 1e-6 - full.y) / cellH))
  if (c1 < c0 || r1 < r0) return false

  for (let r = r0; r <= r1; r++) {
    const line = artMask[r] ?? ''
    for (let c = c0; c <= c1; c++) {
      if (line[c] !== 'X') continue
      const cell: FadeRect = {
        x: full.x + c * cellW,
        y: full.y + r * cellH,
        w: cellW,
        h: cellH,
      }
      if (intersects(farmerBb, cell)) return true
    }
  }
  return false
}

/**
 * True when the building is visually covering the farmer.
 * Side grazing does not count — farmer center must sit in the opaque span,
 * and overlap must hit a solid art cell when a mask exists.
 */
export function farmerBehindBuilding(
  farmerBb: FadeBox,
  tileX: number,
  tileY: number,
  tilesWide: number,
  tilesHigh: number,
  spriteSourceHeightPx: number,
  tileSize: number,
  spriteSourceWidthPxOrOpts?: number | BuildingOcclusionOpts,
  drawOffset?: { x: number; y: number } | null,
  farmerStandingY?: number,
  sortTileOffset = 0,
): boolean {
  let sw = Math.max(1, tilesWide) * 16
  let offset = drawOffset
  let depth = farmerStandingY
  let sort = sortTileOffset
  let mask: string[] | null | undefined

  if (spriteSourceWidthPxOrOpts && typeof spriteSourceWidthPxOrOpts === 'object') {
    const o = spriteSourceWidthPxOrOpts
    sw = o.spriteSourceWidthPx ?? sw
    offset = o.drawOffset
    depth = o.farmerStandingY
    sort = o.sortTileOffset ?? 0
    mask = o.artMask
  } else if (typeof spriteSourceWidthPxOrOpts === 'number') {
    sw = spriteSourceWidthPxOrOpts
  }

  const sh = Math.max(1, spriteSourceHeightPx | 0)
  const full = buildingSpriteRect(tileX, tileY, tilesHigh, sw, sh, tileSize, offset)

  // Reject pure side-grazing: body center must lie within opaque horizontal span.
  const opaque = buildingOpaqueSpriteRect(
    tileX,
    tileY,
    tilesHigh,
    sw,
    sh,
    tileSize,
    offset,
    mask,
  )
  const farmerCx = farmerBb.x + farmerBb.w * 0.5
  if (farmerCx < opaque.x || farmerCx >= opaque.x + opaque.w) return false

  if (mask?.length) {
    if (!overlapsArtMaskCells(farmerBb, full, mask)) return false
  } else if (!intersects(farmerBb, opaque)) {
    return false
  }

  // Building must paint over the farmer (same rule as composeWorld depth sort).
  if (typeof depth === 'number') {
    const bDepth = buildingSortY(tileY, tilesHigh, tileSize, sort)
    if (bDepth <= depth) return false
  }
  return true
}
