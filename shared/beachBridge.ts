/**
 * Beach.fixBridge + unrepaired draw hint (Beach.draw).
 * Tile indices are beach tilesheet (whichTileSheet=1 for Maps/Beach).
 */

/** Match frontend/gameContent mapTileGroundId for kind=beach. */
const GROUND_MAP_TILE_BASE = 1000
const GROUND_MAP_TILE_STRIDE = 4096
const MAP_TILE_COL_BITS = 5
const MAP_TILE_COL_MASK = 31
const BEACH_KIND_CODE = 1
const BEACH_SHEET_COLS = 17

function packBeachTile(col: number, row: number): number {
  return (
    GROUND_MAP_TILE_BASE +
    BEACH_KIND_CODE * GROUND_MAP_TILE_STRIDE +
    ((row & 127) << MAP_TILE_COL_BITS) +
    (col & MAP_TILE_COL_MASK)
  )
}

/** Vanilla setMapTile indices on beach sheet (17 cols). */
export const BEACH_BRIDGE_BUILDINGS_INDEX = 301 // col 12, row 17 — Passable wood
export const BEACH_BRIDGE_BACK_INDEX = 336 // col 13, row 19

export const BEACH_BRIDGE_TILES = {
  buildings: { x0: 58, x1: 61, y: 13 },
  back: { x0: 58, x1: 61, y: 14 },
} as const

/** Pack beach sheet tile index → ground id (same as beach_to_json). */
export function beachSheetIndexToGround(index: number): number {
  return packBeachTile(index % BEACH_SHEET_COLS, Math.floor(index / BEACH_SHEET_COLS))
}

export const BEACH_BRIDGE_BUILDINGS_ID = beachSheetIndexToGround(BEACH_BRIDGE_BUILDINGS_INDEX)
export const BEACH_BRIDGE_BACK_ID = beachSheetIndexToGround(BEACH_BRIDGE_BACK_INDEX)

export type BridgeTileSnapshot = {
  buildings: number[]
  back: number[]
}

/** Snapshot unrepaired (or current) cells so we can toggle bridgeFixed. */
export function snapshotBeachBridge(
  ground: number[][],
  buildings: number[][],
): BridgeTileSnapshot {
  const { buildings: b, back } = BEACH_BRIDGE_TILES
  const buildingsCells: number[] = []
  const backCells: number[] = []
  for (let x = b.x0; x <= b.x1; x++) {
    buildingsCells.push(buildings[b.y]?.[x] ?? 0)
  }
  for (let x = back.x0; x <= back.x1; x++) {
    backCells.push(ground[back.y]?.[x] ?? 0)
  }
  return { buildings: buildingsCells, back: backCells }
}

/** Beach.fixBridge — write Buildings 301 + Back 336 across the gap. */
export function applyBeachBridgeFixed(ground: number[][], buildings: number[][]) {
  const { buildings: b, back } = BEACH_BRIDGE_TILES
  const bid = BEACH_BRIDGE_BUILDINGS_ID
  const gid = BEACH_BRIDGE_BACK_ID
  for (let x = b.x0; x <= b.x1; x++) {
    if (!buildings[b.y]) buildings[b.y] = []
    buildings[b.y][x] = bid
  }
  for (let x = back.x0; x <= back.x1; x++) {
    if (!ground[back.y]) ground[back.y] = []
    ground[back.y][x] = gid
  }
}

/** Restore pre-fix snapshot (toggle off bridgeFixed). */
export function restoreBeachBridge(
  ground: number[][],
  buildings: number[][],
  snap: BridgeTileSnapshot,
) {
  const { buildings: b, back } = BEACH_BRIDGE_TILES
  for (let i = 0; i < 4; i++) {
    const x = b.x0 + i
    if (!buildings[b.y]) buildings[b.y] = []
    buildings[b.y][x] = snap.buildings[i] ?? 0
  }
  for (let i = 0; i < 4; i++) {
    const x = back.x0 + i
    if (!ground[back.y]) ground[back.y] = []
    ground[back.y][x] = snap.back[i] ?? 0
  }
}

/**
 * Beach.draw unrepaired hint — mouseCursors wood + tool icons with sine bob.
 * World positions: (3704, 720) and (3744, 760); scale 4; alpha 0.75.
 */
export function drawBeachBridgeRepairHint(
  ctx: CanvasRenderingContext2D,
  cursors: HTMLImageElement,
  timeMs: number,
) {
  const yOffset = (4 * Math.round(Math.sin(timeMs / 250) * 100)) / 100
  ctx.save()
  ctx.globalAlpha = 0.75
  // wood plank icon 20×24 @ (141,465) → world (3704, 720+y)
  ctx.drawImage(cursors, 141, 465, 20, 24, 3704, 720 + yOffset, 20 * 4, 24 * 4)
  // tool icon 12×12 @ (175,425), origin center → world (3744, 760+y)
  const tw = 12 * 4
  const th = 12 * 4
  ctx.drawImage(cursors, 175, 425, 12, 12, 3744 - tw / 2, 760 + yOffset - th / 2, tw, th)
  ctx.restore()
}
