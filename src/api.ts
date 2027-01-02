import { assetUrl } from './assetUrl'

export type ChatRole = 'user' | 'assistant' | 'system'

export interface SourceRef {
  id: number
  title: string
  section?: string
}

export interface ChatMessage {
  role: ChatRole
  content: string
  sources?: SourceRef[]
  streaming?: boolean
}

// An explicit "/" uses same-origin services. Empty means local data only.
const service = import.meta.env.VITE_API_BASE?.trim()
const API_BASE = service?.replace(/\/$/, '') || ''

export type StreamHandlers = {
  onMeta?: (sources: SourceRef[], status?: string) => void
  onToken?: (delta: string) => void
  onDone?: () => void
  onError?: (message: string) => void
}

export async function streamChat(
  messages: ChatMessage[],
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  if (!service) throw new Error('校园问答暂不可用')
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      messages: messages.map(({ role, content }) => ({ role, content })),
    }),
    signal,
  })

  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error || `请求失败 (${res.status})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    const chunks = buffer.split('\n\n')
    buffer = chunks.pop() || ''

    for (const chunk of chunks) {
      const lines = chunk.split('\n')
      let event = 'message'
      let data = ''
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        if (line.startsWith('data:')) data += line.slice(5).trim()
      }
      if (!data) continue

      let parsed: Record<string, unknown>
      try {
        parsed = JSON.parse(data) as Record<string, unknown>
      } catch {
        continue
      }

      if (event === 'meta') {
        handlers.onMeta?.(
          (parsed.sources as SourceRef[]) || [],
          typeof parsed.status === 'string' ? parsed.status : undefined,
        )
      } else if (event === 'token') {
        handlers.onToken?.(String(parsed.delta ?? parsed.content ?? ''))
      } else if (event === 'done') {
        handlers.onDone?.()
      } else if (event === 'error') {
        handlers.onError?.(String(parsed.message ?? parsed.error ?? 'error'))
      }
    }
  }
  handlers.onDone?.()
}

export function renderAnswerHtml(content: string, _sources?: SourceRef[]): string {
  return content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>')
}

export type TilesetKey = 'outdoors' | 'beach' | 'desert'

export type Placement = {
  x: number
  y: number
  id: string
  /** Override catalog: true = walkable (e.g. grass). */
  passable?: boolean
  tilesWide?: number
  tilesHigh?: number
}

export type MapStructure = {
  id: string
  x: number
  y: number
  tilesWide?: number
  tilesHigh?: number
  /**
   * Per-instance CollisionMap (`X` block / `O` pass).
   * Rows = tilesHigh, each string length = tilesWide.
   * Omit → use StructureDef.collisionMap (or full footprint solid).
   */
  collisionMap?: string[]
}

export type DayNightTile = {
  layer: string
  x: number
  y: number
  tile: number
}

export type MapLightSeed = {
  x: number
  y: number
  texture: number
  radius?: number
  context?: 'MapLight' | 'WindowLight'
}

export interface GameMapData {
  mapKey?: string
  label?: string
  tilesetKey?: TilesetKey
  isActive?: boolean
  width: number
  height: number
  ground: number[][]
  /** Optional Back2+ (e.g. beach Shadows) — drawn after Back, before water. */
  back2?: number[][]
  front?: number[][]
  buildings?: number[][]
  /** Optional Buildings2+ (e.g. beach Shadows) — drawn after Buildings. */
  buildings2?: number[][]
  alwaysFront?: number[][]
  placements?: Placement[]
  structures?: MapStructure[]
  objects?: number[][]
  season?: 'spring' | 'summer' | 'fall' | 'winter'
  spawnX: number
  spawnY: number
  updatedAt?: string
  tiles?: number[][]
  dayTiles?: DayNightTile[]
  nightTiles?: DayNightTile[]
  lights?: MapLightSeed[]
  /**
   * xTile AnimatedTile — keyed by JSON layer then "x,y".
   * frames are packed ground ids; interval is ms per frame (vanilla FrameInterval).
   */
  animatedTiles?: Record<string, Record<string, { interval: number; frames: number[] }>>
  /** Buildings/Back tiles with Action=… */
  actions?: MapTileAction[]
  /** Map property Warp entries. */
  warps?: MapWarp[]
  /** NoSpawn tile markers. */
  noSpawn?: MapNoSpawn[]
  /** Legacy Spring_Objects / Summer_Objects / … */
  seasonalObjects?: Partial<Record<'spring' | 'summer' | 'fall' | 'winter', SeasonalForageEntry[]>>
  music?: string | null
  musicIgnoreInRain?: boolean
  outdoors?: boolean
  /** Published custom map extras (sheets + structure defs). */
  bundle?: GameMapBundle
}

export type MapTileAction = {
  x: number
  y: number
  layer: string
  action: string
  tileIndex?: number
}

export type MapWarp = {
  x: number
  y: number
  target: string
  targetX: number
  targetY: number
}

export type MapNoSpawn = {
  x: number
  y: number
  layer: string
  value: string
}

export type SeasonalForageEntry = {
  objectId: number
  chance: number
}

/** Custom sheets / buildings shipped with a published map. */
export type GameMapBundleSheet = {
  id: string
  label?: string
  kind: string
  cols: number
  rows: number
  tileSize?: number
  src: string
  seasonSrcs?: Partial<Record<'spring' | 'summer' | 'fall' | 'winter', string>>
}

export type GameMapBundleStructure = {
  id: string
  label: string
  sheet?: string
  sx: number
  sy: number
  sw: number
  sh: number
  tilesWide: number
  tilesHigh: number
  collisionMap?: string[]
  drawOffset?: { x: number; y: number }
  sortTileOffset?: number
  customSrc?: string
  customSheetW?: number
  customSheetH?: number
  artMask?: string[]
}

export type GameMapBundle = {
  sheets?: GameMapBundleSheet[]
  structures?: GameMapBundleStructure[]
}

export type PlayableMapInfo = {
  mapKey: string
  label: string
  updatedAt?: string
}

const LOCAL_MAPS: Record<string, { url: string; mapKey: string; tilesetKey: TilesetKey; label: string }> = {
  farm: {
    url: '/game/examples/vanilla_farm.json',
    mapKey: 'farm',
    tilesetKey: 'outdoors',
    label: '标准农场',
  },
  vanilla_farm: {
    url: '/game/examples/vanilla_farm.json',
    mapKey: 'farm',
    tilesetKey: 'outdoors',
    label: '标准农场',
  },
  beach: {
    url: '/game/examples/vanilla_beach.json',
    mapKey: 'beach',
    tilesetKey: 'beach',
    label: '海滩',
  },
  vanilla_beach: {
    url: '/game/examples/vanilla_beach.json',
    mapKey: 'beach',
    tilesetKey: 'beach',
    label: '海滩',
  },
  forest: {
    url: '/game/examples/vanilla_forest.json',
    mapKey: 'forest',
    tilesetKey: 'outdoors',
    label: '森林',
  },
  vanilla_forest: {
    url: '/game/examples/vanilla_forest.json',
    mapKey: 'forest',
    tilesetKey: 'outdoors',
    label: '森林',
  },
}

export function resolveAssetUrl(src: string): string {
  if (!src) return src
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src
  }
  if (src.startsWith('/game/')) return assetUrl(src)
  if (src.startsWith('/')) return `${API_BASE}${src}`
  return src
}

/** Active scene, or a specific key via `mapKey` / `?map=` on the URL. Default: standard Farm. */
export async function fetchGameMap(mapKey?: string): Promise<(GameMapData & { bundle?: GameMapBundle }) | null> {
  if (service) {
    try {
      const q = mapKey ? `?mapKey=${encodeURIComponent(mapKey)}` : ''
      const res = await fetch(`${API_BASE}/api/game/map${q}`)
      if (res.ok) {
        const data = (await res.json()) as GameMapData & { bundle?: GameMapBundle }
        return data
      }
    } catch {
      /* fall through to local vanilla embeds */
    }
  }
  if (import.meta.env.VITE_PIXEL_PACK !== '1') return null
  const key = (mapKey || 'farm').toLowerCase()
  const local = LOCAL_MAPS[key]
  if (!local) {
    // Custom key missing from API — do not silently load Farm.
    return null
  }
  try {
    const res = await fetch(assetUrl(local.url))
    if (!res.ok) return null
    const data = (await res.json()) as GameMapData
    return {
      ...data,
      mapKey: data.mapKey || local.mapKey,
      tilesetKey: data.tilesetKey || local.tilesetKey,
      label: data.label || local.label,
    }
  } catch {
    return null
  }
}

/** Vanilla + published custom maps for the play picker. */
export async function listPlayableMaps(): Promise<PlayableMapInfo[]> {
  const vanilla: PlayableMapInfo[] = import.meta.env.VITE_PIXEL_PACK !== '1' ? [] : [
    { mapKey: 'farm', label: '标准农场' },
    { mapKey: 'beach', label: '海滩' },
    { mapKey: 'forest', label: '森林' },
  ]
  if (!service) return vanilla
  try {
    const res = await fetch(`${API_BASE}/api/game/maps`)
    if (!res.ok) return vanilla
    const data = (await res.json()) as { maps?: PlayableMapInfo[] }
    const custom = (data.maps ?? []).map((m) => ({
      mapKey: m.mapKey,
      label: m.label || m.mapKey,
      updatedAt: m.updatedAt,
    }))
    const seen = new Set(vanilla.map((v) => v.mapKey))
    return [...vanilla, ...custom.filter((m) => !seen.has(m.mapKey))]
  } catch {
    return vanilla
  }
}