import { assetUrl } from './assetUrl'

/**
 * Per-tilesheet cell annotations (water / foam / wood / …).
 * JSON lives at /game/maps/annotations/{sheetKey}.json
 */

export type TileAnnoTag =
  | 'water'
  | 'foam'
  | 'wood'
  | 'dock'
  | 'sand'
  | 'dirt'
  | 'grass'
  | 'stone'
  | 'shallow'
  | 'collision'
  | 'passable'
  | 'diggable'
  | 'spawnable'
  | 'buildable'
  | 'nospawn'
  | 'empty'

export const TILE_ANNO_TAGS: { id: TileAnnoTag; label: string; color: string }[] = [
  { id: 'water', label: '水', color: '#2a8fd6' },
  { id: 'shallow', label: '浅水', color: '#3ecfc4' },
  { id: 'foam', label: '浪花', color: '#e8f4ff' },
  { id: 'wood', label: '木', color: '#8b5a2b' },
  { id: 'dock', label: '码头边', color: '#c4a574' },
  { id: 'sand', label: '沙', color: '#e2c48a' },
  { id: 'dirt', label: '泥土', color: '#a67c52' },
  { id: 'grass', label: '草地', color: '#5a9e4b' },
  { id: 'stone', label: '石', color: '#8a8f98' },
  { id: 'diggable', label: '可挖', color: '#c49a6c' },
  { id: 'spawnable', label: '可刷物', color: '#8bc34a' },
  { id: 'buildable', label: '可建造', color: '#6c9bd1' },
  { id: 'collision', label: '隐形墙', color: '#ff4d6a' },
  { id: 'passable', label: '可通行', color: '#7dcea0' },
  { id: 'nospawn', label: '禁刷', color: '#b071a8' },
  { id: 'empty', label: '空', color: '#666' },
]

export type TileAnnoCell = {
  tags: TileAnnoTag[]
  note?: string
}

export type TilesetAnnotationDoc = {
  sheet: string
  cols: number
  rows: number
  tileSize: number
  note?: string
  cells: Record<string, TileAnnoCell>
}

const cache = new Map<string, TilesetAnnotationDoc | null>()
const inflight = new Map<string, Promise<TilesetAnnotationDoc | null>>()

export function cellKey(col: number, row: number): string {
  return `${col},${row}`
}

export function annotationUrl(sheetKey: string): string {
  return `/game/maps/annotations/${sheetKey}.json`
}

export async function loadTilesetAnnotation(sheetKey: string): Promise<TilesetAnnotationDoc | null> {
  if (cache.has(sheetKey)) return cache.get(sheetKey) ?? null
  const pending = inflight.get(sheetKey)
  if (pending) return pending
  const job = (async () => {
    try {
      const res = await fetch(assetUrl(annotationUrl(sheetKey)))
      if (!res.ok) {
        cache.set(sheetKey, null)
        return null
      }
      const doc = (await res.json()) as TilesetAnnotationDoc
      cache.set(sheetKey, doc)
      return doc
    } catch {
      cache.set(sheetKey, null)
      return null
    } finally {
      inflight.delete(sheetKey)
    }
  })()
  inflight.set(sheetKey, job)
  return job
}

/** Replace cache (after editor edits / import). */
export function setTilesetAnnotation(sheetKey: string, doc: TilesetAnnotationDoc | null) {
  cache.set(sheetKey, doc)
}

export function getCachedAnnotation(sheetKey: string): TilesetAnnotationDoc | null {
  return cache.get(sheetKey) ?? null
}

export function cellTags(sheetKey: string, col: number, row: number): TileAnnoTag[] {
  const doc = cache.get(sheetKey)
  if (!doc) return []
  return doc.cells[cellKey(col, row)]?.tags ?? []
}

export function cellHasTag(sheetKey: string, col: number, row: number, tag: TileAnnoTag): boolean {
  return cellTags(sheetKey, col, row).includes(tag)
}

export function toggleCellTag(
  doc: TilesetAnnotationDoc,
  col: number,
  row: number,
  tag: TileAnnoTag,
): TilesetAnnotationDoc {
  const key = cellKey(col, row)
  const prev = doc.cells[key]?.tags ?? []
  const has = prev.includes(tag)
  const tags = has ? prev.filter((t) => t !== tag) : [...prev, tag]
  const cells = { ...doc.cells }
  if (tags.length === 0) delete cells[key]
  else cells[key] = { tags }
  return { ...doc, cells }
}

export function emptyAnnotationDoc(
  sheetKey: string,
  cols: number,
  rows: number,
): TilesetAnnotationDoc {
  return {
    sheet: sheetKey,
    cols,
    rows,
    tileSize: 16,
    note: '',
    cells: {},
  }
}

export function downloadAnnotationJson(doc: TilesetAnnotationDoc) {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${doc.sheet}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
