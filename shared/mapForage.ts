/**
 * Beach / outdoor forage from map Spring_Objects… props (legacy) + simplified spawnObjects.
 */

import type { MapSeason } from './worldWater'

export type ForageEntry = { objectId: number; chance: number }

export type SpawnForageInput = {
  season: MapSeason
  seasonalObjects: Partial<Record<MapSeason, ForageEntry[]>>
  mapW: number
  mapH: number
  /** Day-of-month seed (vanilla uses day-save random). */
  dayOfMonth: number
  year?: number
  canPlace: (tx: number, ty: number) => boolean
  isNoSpawn: (tx: number, ty: number) => boolean
  /** Resolve object index → placement id; skip if null. */
  resolveId: (objectId: number) => string | null
  /** Max forage on map at once (LocationData-ish default for beach ~6). */
  maxAtOnce?: number
  minDaily?: number
  maxDaily?: number
  random?: () => number
}

export type ForagePlacement = { id: string; x: number; y: number }

/**
 * Approximate GameLocation.spawnObjects using map seasonal object tables.
 * Places up to maxDaily picks that pass chance + canPlace.
 */
export function spawnSeasonalForage(input: SpawnForageInput): ForagePlacement[] {
  const table = input.seasonalObjects[input.season] ?? []
  if (!table.length) return []
  const maxAtOnce = input.maxAtOnce ?? 6
  const minDaily = input.minDaily ?? 1
  const maxDaily = input.maxDaily ?? 3
  // Deterministic-ish day seed
  let seed =
    ((input.year ?? 1) * 1000 +
      input.dayOfMonth * 17 +
      (input.season === 'spring' ? 1 : input.season === 'summer' ? 2 : input.season === 'fall' ? 3 : 4) *
        99) >>>
    0
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0x100000000
  }
  const r = input.random ?? next

  let numberToSpawn = Math.floor(r() * (maxDaily - minDaily + 1)) + minDaily
  numberToSpawn = Math.min(numberToSpawn, maxAtOnce)
  const out: ForagePlacement[] = []
  const occupied = new Set<string>()

  for (let i = 0; i < numberToSpawn; i++) {
    for (let attempt = 0; attempt < 11; attempt++) {
      const x = Math.floor(r() * input.mapW)
      const y = Math.floor(r() * input.mapH)
      const key = `${x},${y}`
      if (occupied.has(key)) continue
      if (input.isNoSpawn(x, y)) continue
      if (!input.canPlace(x, y)) continue
      const forage = table[Math.floor(r() * table.length)]!
      if (r() > forage.chance) continue
      const id = input.resolveId(forage.objectId)
      if (!id) continue
      occupied.add(key)
      out.push({ id, x, y })
      break
    }
  }
  return out
}

export function parseActionKind(action: string): {
  kind: 'bridge' | 'door' | 'dropbox' | 'other'
  label: string
  /** LockedDoorWarp destination map name. */
  dest?: string
  /** Open/close in vanilla military time (e.g. 900 / 1700). */
  openTime?: number
  closeTime?: number
} {
  if (action === 'BrokenBeachBridge') return { kind: 'bridge', label: '修复断桥' }
  if (action === 'FixRaccoonStump' || action.startsWith('FixRaccoon')) {
    return { kind: 'other', label: '浣熊树桩（任务物件）' }
  }
  if (action.startsWith('LockedDoorWarp')) {
    // LockedDoorWarp <tx> <ty> <location> <open> <close> [npc] [friendship]
    const parts = action.split(/\s+/)
    const dest = parts[3] ?? '室内'
    const openTime = parts[4] != null ? Number(parts[4]) : undefined
    const closeTime = parts[5] != null ? Number(parts[5]) : undefined
    return {
      kind: 'door',
      label: `进入 ${dest}`,
      dest,
      openTime: Number.isFinite(openTime) ? openTime : undefined,
      closeTime: Number.isFinite(closeTime) ? closeTime : undefined,
    }
  }
  if (action.startsWith('DropBox')) {
    return { kind: 'dropbox', label: action.replace(/^DropBox\s*/, '投递箱 · ') }
  }
  return { kind: 'other', label: action }
}

/** True if military clock `t` is within [open, close) (handles overnight). */
export function isDoorOpenAt(t: number, openTime?: number, closeTime?: number): boolean {
  if (openTime == null || closeTime == null) return true
  if (openTime === closeTime) return true
  if (openTime < closeTime) return t >= openTime && t < closeTime
  return t >= openTime || t < closeTime
}
