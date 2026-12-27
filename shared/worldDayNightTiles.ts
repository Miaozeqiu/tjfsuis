/**
 * Vanilla DayTiles / NightTiles — swap map TileIndex at dusk / rain.
 *
 * Format (map property string, 4-tuples): `Layer x y tileIndex …`
 * TileIndex here is our packed ground / overlay id (same as layer grids), not TMX GID.
 *
 * Beach.tmx evidence: Front lamps 369 (day) ↔ 368 (night) at (44,31) and (90,35).
 * See GameLocation.switchOutNightTiles / resetLocalState; Game1.getTrulyDarkTime ≈ 2000 spring.
 */

import type { WorldWeather } from './worldAtmosphere'

export type DayNightLayerName = 'Back' | 'Buildings' | 'Front' | 'AlwaysFront'

export type DayNightTileEntry = {
  layer: DayNightLayerName
  x: number
  y: number
  /** Packed tile id (same encoding as ground / front / buildings cells). */
  tile: number
}

/** Spring/summer getTrulyDarkTime = getStartingToGetDarkTime(1800) + 200. */
export const DEFAULT_TRULY_DARK_TIME = 2000

/** Packed beach Front tile ids (mapTileGroundId beach kind). Vanilla tileIndex 369↔368. */
const BEACH_LAMP_DAY = 5780
const BEACH_LAMP_NIGHT = 5779

/**
 * Beach.tmx DayTiles / NightTiles — pier lamps Front 369 (day) ↔ 368 (night).
 * Positions from vanilla map properties; packed ids match vanilla_beach.json Front layer.
 */
export const BEACH_DAY_TILES: DayNightTileEntry[] = [
  { layer: 'Front', x: 44, y: 31, tile: BEACH_LAMP_DAY },
  { layer: 'Front', x: 90, y: 35, tile: BEACH_LAMP_DAY },
]

export const BEACH_NIGHT_TILES: DayNightTileEntry[] = [
  { layer: 'Front', x: 44, y: 31, tile: BEACH_LAMP_NIGHT },
  { layer: 'Front', x: 90, y: 35, tile: BEACH_LAMP_NIGHT },
]

const LAYER_ALIASES: Record<string, DayNightLayerName> = {
  back: 'Back',
  buildings: 'Buildings',
  front: 'Front',
  alwaysfront: 'AlwaysFront',
  always_front: 'AlwaysFront',
}

export function normalizeDayNightLayer(raw: string): DayNightLayerName | null {
  const key = raw.trim().toLowerCase().replace(/\s+/g, '')
  return LAYER_ALIASES[key] ?? null
}

/** Parse vanilla-style `Layer x y tile …` property (tile = our packed id). */
export function parseDayNightTilesProperty(raw: string | undefined | null): DayNightTileEntry[] {
  if (!raw?.trim()) return []
  const parts = raw.trim().split(/\s+/)
  const out: DayNightTileEntry[] = []
  for (let i = 0; i + 3 < parts.length; i += 4) {
    const layer = normalizeDayNightLayer(parts[i])
    const x = Number(parts[i + 1])
    const y = Number(parts[i + 2])
    const tile = Number(parts[i + 3])
    if (!layer || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(tile)) continue
    out.push({ layer, x: x | 0, y: y | 0, tile: tile | 0 })
  }
  return out
}

export function serializeDayNightTilesProperty(entries: DayNightTileEntry[]): string {
  return entries.map((e) => `${e.layer} ${e.x} ${e.y} ${e.tile}`).join(' ')
}

export function trulyDarkTimeForSeason(season?: string): number {
  switch (season) {
    case 'fall':
      return 1900 // 1700 + 200
    case 'winter':
      return 1800 // 1600 + 200
    default:
      return DEFAULT_TRULY_DARK_TIME // spring/summer 1800 + 200
  }
}

/** Game1.isTimeToTurnOffLighting — window lights off ~100 before truly dark. */
export function isTimeToTurnOffLighting(timeOfDay: number, season?: string): boolean {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  return t >= trulyDarkTimeForSeason(season) - 100
}

/**
 * Night tiles when truly dark, or raining outdoors (vanilla resetLocalState;
 * SandyHouse exception omitted).
 */
export function shouldUseNightTiles(
  timeOfDay: number,
  opts?: {
    weather?: WorldWeather
    season?: string
    /** Override threshold (map property / preview). */
    nightFrom?: number
  },
): boolean {
  const t = ((timeOfDay % 2600) + 2600) % 2600
  const nightFrom = opts?.nightFrom ?? trulyDarkTimeForSeason(opts?.season)
  if (opts?.weather === 'rain') return true
  return t >= nightFrom || t < 600
}

export type DayNightLookup = Map<string, number>

export function dayNightLookupKey(layer: DayNightLayerName, x: number, y: number): string {
  return `${layer}:${x},${y}`
}

export function buildDayNightLookup(entries: DayNightTileEntry[] | undefined | null): DayNightLookup {
  const m: DayNightLookup = new Map()
  if (!entries?.length) return m
  for (const e of entries) {
    const layer = normalizeDayNightLayer(e.layer) ?? e.layer
    m.set(dayNightLookupKey(layer, e.x, e.y), e.tile)
  }
  return m
}

export function pickActiveDayNightLookup(
  dayTiles: DayNightTileEntry[] | undefined | null,
  nightTiles: DayNightTileEntry[] | undefined | null,
  timeOfDay: number,
  opts?: { weather?: WorldWeather; season?: string; nightFrom?: number },
): DayNightLookup {
  const useNight = shouldUseNightTiles(timeOfDay, opts)
  return buildDayNightLookup(useNight ? nightTiles : dayTiles)
}

/** Resolve one cell; returns base when no swap applies. */
export function tileWithDayNight(
  lookup: DayNightLookup | undefined | null,
  layer: DayNightLayerName,
  x: number,
  y: number,
  base: number,
): number {
  if (!lookup?.size) return base
  const v = lookup.get(dayNightLookupKey(layer, x, y))
  return v !== undefined ? v : base
}

/**
 * Copy-on-write apply of active day/night swaps onto layer grids.
 * Sparse maps (a few lamp cells) only clone touched rows.
 */
export function resolveDayNightTileLayers(input: {
  ground: number[][]
  buildings: number[][]
  front: number[][]
  alwaysFront: number[][]
  dayTiles?: DayNightTileEntry[] | null
  nightTiles?: DayNightTileEntry[] | null
  timeOfDay: number
  weather?: WorldWeather
  season?: string
  nightFrom?: number
}): {
  ground: number[][]
  buildings: number[][]
  front: number[][]
  alwaysFront: number[][]
  usedNight: boolean
} {
  const usedNight = shouldUseNightTiles(input.timeOfDay, {
    weather: input.weather,
    season: input.season,
    nightFrom: input.nightFrom,
  })
  const lookup = buildDayNightLookup(usedNight ? input.nightTiles : input.dayTiles)
  if (!lookup.size) {
    return {
      ground: input.ground,
      buildings: input.buildings,
      front: input.front,
      alwaysFront: input.alwaysFront,
      usedNight,
    }
  }

  const apply = (layer: DayNightLayerName, grid: number[][]): number[][] => {
    let out = grid
    let clonedRows: (number[] | undefined)[] | null = null
    for (const [key, tile] of lookup) {
      if (!key.startsWith(layer + ':')) continue
      const rest = key.slice(layer.length + 1)
      const comma = rest.indexOf(',')
      const x = Number(rest.slice(0, comma))
      const y = Number(rest.slice(comma + 1))
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue
      const row = out[y]
      if (!row || x < 0 || x >= row.length) continue
      if (row[x] === tile) continue
      if (out === grid) {
        out = grid.slice()
        clonedRows = new Array(grid.length)
      }
      let nextRow = clonedRows![y]
      if (!nextRow) {
        nextRow = row.slice()
        clonedRows![y] = nextRow
        out[y] = nextRow
      }
      nextRow[x] = tile
    }
    return out
  }

  return {
    ground: apply('Back', input.ground),
    buildings: apply('Buildings', input.buildings),
    front: apply('Front', input.front),
    alwaysFront: apply('AlwaysFront', input.alwaysFront),
    usedNight,
  }
}
