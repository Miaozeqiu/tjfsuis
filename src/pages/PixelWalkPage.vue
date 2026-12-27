<script setup lang="ts">
import { assetUrl } from '../assetUrl'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { buildCampus, campuses, isCampus, type Point, type Spot } from '../campus/maps'
import { tourName, resolvePlace } from '../campus/views'
import PixelIcon from '../campus/pixel/PixelIcon.vue'
import PixelClock from '../campus/pixel/PixelClock.vue'
import WalkMenu from '../campus/pixel/WalkMenu.vue'
import '../campus/pixel/walk.css'
import CampusGuide from '../campus/CampusGuide.vue'
import { instructions, walkingPath } from '../campus/directions'
import { hall, insideHall } from '../campus/lobby'
import { shadeCampus } from '../campus/lighting'
import { campusArt } from '../campus/render'
import { studentSprite } from '../campus/pixel/student'
import {
  fetchGameMap,
  listPlayableMaps,
  resolveAssetUrl,
  type DayNightTile,
  type GameMapData,
  type GameMapBundle,
  type Placement,
  type MapTileAction,
  type MapWarp,
  type MapNoSpawn,
  type SeasonalForageEntry,
  type PlayableMapInfo,
} from '../api'
import {
  GROUND_BORDER,
  GROUND_GRASS,
  GROUND_LAND_LEGACY,
  GROUND_WATER,
  WHICH_GRAVEL,
  computeNeighborMask,
  drawBorderCell,
  drawFlooringCell,
  drawGrassCell,
  drawWaterCell,
  groundToWhichFloor,
  whichFloorToGround,
} from '../flooringAutotile'
import {
  DEFAULT_MAP_SEASON,
  GROUND_HOE_DIRT,
  MAP_SHEETS,
  OBJECT_BY_ID,
  SHEET_SRC,
  baseOutdoorsSheet,
  baseSheetForTileset,
  mapTileFromGround,
  parseMapSeason,
  parseTilesetKey,
  resolveSheetForSeason,
  sheetForMapTileKind,
  drawMapSheetTile,
  drawBeachOverlayTile,
  isBeachWaterGround,
  isBeachWoodGround,
  isBeachRuntimeOverlayGround,
  isShoreFoamMapTile,
  isCollisionOnlyBuildingsTile,
  beachWoodUnderlay,
  ensureMapLayer,
  type MapSeason,
  type MapSheetKey,
  type SheetKey,
  type TilesetKey,
  computeSameTileMask,
  drawGameObject,
  drawHoeDirtTile,
  migrateGroundId,
  outdoorFillFromGround,
  beachObjectSheet,
  drawStructure,
  buildPlacementBlockSet,
  isFarmerCollidingAt,
  FARMER_BB_H,
  resolveAnimatedTileId,
  animatedTilesNeedRedraw,
  getStructureDef,
  registerExtraStructures,
  reinforceStructureFootprint,
  structureHumanDoorWorldTile,
  syncStructurePlacementFootprint,
  farmerShadowAboveBuildings,
  canStandAt,
  isBuildingsBlocking,
  annotationSheetForKind,
  forageCatalogId,
  groundHasAnnoTag,
  farmerBoundingBox,
  type AnimatedTilesByLayer,
  type MapStructure,
  type MapTileKind,
  type StructureDef,
} from '../gameContent'
import { cellHasTag, loadTilesetAnnotation } from '../tilesetAnnotations'
import {
  composeWorld,
  drawActorShadow,
  drawVanillaShadow,
  farmerShadowDrawParams,
  buildingDepth,
  farmerStandingPixelY,
  farmerSpriteTopLeft,
  farmerBehindTree,
  farmerBehindBuilding,
  stepOcclusionAlpha,
  TREE_FADE_OUT_STEP,
  TREE_FADE_IN_STEP,
  BUILDING_FADE_OUT_STEP,
  BUILDING_FADE_IN_STEP,
  type TreeFadeKind,
  formatTimeOfDay,
  BEACH_MAP_LIGHTS,
  BEACH_DAY_TILES,
  BEACH_NIGHT_TILES,
  resolveActiveMapLights,
  windowLightFadeAlpha,
  sharedWaterAnim,
  drawVanillaWaterTile,
  locationWaterColor,
  parseActionKind,
  isDoorOpenAt,
  spawnSeasonalForage,
  applyBeachBridgeFixed,
  restoreBeachBridge,
  snapshotBeachBridge,
  drawBeachBridgeRepairHint,
  spawnBeachSeagulls,
  Seagull,
  type BridgeTileSnapshot,
  type DayNightTileEntry,
  type MapLight,
  type WorldWeather,
} from '@shared/worldCompositor'
import {
  farmerMovePixels,
  tickFarmerAnim,
  createFarmerAnimState,
  resetFarmerAnim,
  farmerFeatureYOffset,
  FARMER_SPRITE_W,
  FARMER_SPRITE_H,
} from '@shared/farmerMovement'
import { drawClothedFarmer, type FarmerSheets } from '@shared/farmerRenderer'
import type { LightTextureKey } from '@shared/worldLights'

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef')
const ready = ref(false)
const loadError = ref('')
const sceneLabel = ref('')
const sceneKey = ref('')
const pixelPack = import.meta.env.VITE_PIXEL_PACK === '1'
const requestedMap = new URLSearchParams(window.location.search).get('map') || 'machangdao'
const wantMap = isCampus(requestedMap) || pixelPack ? requestedMap : 'machangdao'
const campus = isCampus(wantMap) ? buildCampus(wantMap) : null
let art: ReturnType<typeof campusArt> | undefined
let artKey = ''
let route: Point[] = []
const autoWalking = ref(false)
type Panel = 'guide' | 'scenes' | 'menu'
const panel = ref<Panel>()
const guideTab = ref<'收藏' | '打卡'>()
const showMini = ref(false)
const pinBar = ref(false)
const avoidPlayer = ref(false)
const stage = useTemplateRef<HTMLElement>('stage')
const dock = useTemplateRef<HTMLElement>('dock')
let sizeObserver: ResizeObserver | undefined
const destination = ref<Spot>()
const street = ref('')
const junction = ref('')
const direction = ref('')
let trail: Point[] = []
let previousTile = ''
const mini = useTemplateRef<HTMLCanvasElement>('mini')
const nearby = ref<Spot>()
function tourLink(real: boolean) {
  const machang = campus?.mapKey === 'machangdao'
  const name = nearby.value?.name
  return {
    path: '/game/3d',
    query: {
      map: machang ? 'machangdao' : undefined,
      at: machang ? name : campus && name ? tourName(name) : undefined,
      scene: real ? 'real' : undefined,
    },
  }
}
const stops = campus?.spots.filter((s) => s.stamp) ?? []
function savedPlaces(key: string, places: Spot[]) {
  const names = ref<string[]>([])
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) names.value = places.map((s) => s.name).filter((n) => saved.includes(n))
  } catch { /* Storage may be disabled. */ }
  watch(names, (value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch { /* Keep the list available for this session. */ }
  })
  return names
}
const stamps = savedPlaces('tjfsu.walk.' + wantMap, stops)
const favorites = savedPlaces('tjfsu.favorites.' + wantMap, campus?.spots ?? [])
function toggleFavorite(name: string) {
  favorites.value = favorites.value.includes(name)
    ? favorites.value.filter((item) => item !== name)
    : [...favorites.value, name]
}
try {
  showMini.value = localStorage.getItem('tjfsu.mini') === 'true'
  pinBar.value = localStorage.getItem('tjfsu.pinBar') === 'true'
} catch { /* Use the defaults. */ }
watch([showMini, pinBar], ([map, pinned]) => {
  previousTile = ''
  lastCamX = -1
  try {
    localStorage.setItem('tjfsu.mini', String(map))
    localStorage.setItem('tjfsu.pinBar', String(pinned))
  } catch { /* Session only. */ }
})
const canStamp = computed(() => nearby.value?.stamp && !stamps.value.includes(nearby.value.name))
const actionLabel = computed(() => {
  const spot = nearby.value
  if (!spot) return ''
  if (spot.destination) return '乘校车去' + spot.detail
  return (canStamp.value ? '打卡' : '查看') + ' · ' + spot.name
})
/** Stardew-like clock 600–2600; T cycles. */
const timeOfDay = ref(1200)
const weather = ref<WorldWeather>('sun')
const clockLabel = ref('12:00')
const weatherLabel = ref('晴')
const seasonLabel = ref('春')
const dayLabel = ref('1日')
const bridgeLabel = ref('断桥')
const statusMsg = ref('')
let statusMsgUntil = 0

const SEASON_ORDER: MapSeason[] = ['spring', 'summer', 'fall', 'winter']
const SEASON_CN: Record<MapSeason, string> = {
  spring: '春',
  summer: '夏',
  fall: '秋',
  winter: '冬',
}

/** Vanilla Layer.Draw uses pixelZoom 4: 16px sheet → 64px world. */
const SRC = 16
const TILE = 64
const ZOOM = TILE / SRC
const view = ref({ w: 16, h: 12 })
const closeView = ref(false)
// Project partial tiles at the viewport edges. Rendering, light maps and
// pointer hit tests all use the same world rectangle, even after rotation.
// The widest campus view can exceed 100 tiles. Keep native pixels there
// so that night lighting doesn't read back a supersampled 7 MP canvas.
const canvasTile = computed(() => {
  if (!campus) return TILE
  const native = campus.mapKey === 'binhai' ? SRC : SRC * 2
  return closeView.value ? native * 2 : native
})
let screenW = 0
let screenH = 0
let barHalf = 0
let barHeight = 0
const shortScreen = window.matchMedia('(max-height: 480px) and (min-width: 470px)')
function toggleZoom() {
  closeView.value = !closeView.value
  resizeView()
}
function resizeView() {
  if (!stage.value) return
  screenW = stage.value.clientWidth
  screenH = stage.value.clientHeight
  if (!screenW || !screenH) return
  const binhai = campus?.mapKey === 'binhai'
  // Extend the view vertically on a narrow screen, keeping the entrance
  // and the roof in frame. Cap the horizontal span on very wide screens.
  const narrow = Math.min(1, Math.max(0, (1.08 - screenW / screenH) * 2))
  const rows = !campus ? 12 : closeView.value ? 17 + 8 * narrow
    : binhai ? 60 + 3 * narrow : 35 + 7 * narrow
  const columns = !campus ? 19 : closeView.value ? 34 : binhai ? 111 : 68
  // The south gate is only nine tiles from the map edge. A larger
  // toolbar on desktop needs a little more room there than on a phone.
  const gateMargin = screenW > 720 && screenH > 510 ? 18 : 16
  const minTile = !campus ? 0 : binhai ? 10 : shortScreen.matches ? 11 : gateMargin
  const px = Math.max(minTile, screenW / columns, screenH / rows, screenW / mapW, screenH / mapH)
  const unit = canvasTile.value
  view.value = {
    w: Math.round(screenW / px * unit) / unit,
    h: Math.round(screenH / px * unit) / unit,
  }
  lastCamX = lastCamY = -1
}
function measureDock() {
  if (!dock.value) return
  barHalf = dock.value.offsetWidth / 2
  barHeight = dock.value.offsetHeight + 18
}
type Dir = 'down' | 'right' | 'up' | 'left'
/**
 * Speeds from Farmer.getMovementSpeed (speed * 0.066 * dtMs).
 * autoRun on: move = run, Shift = walk.
 */
const CHAR_W = FARMER_SPRITE_W
const CHAR_H = FARMER_SPRITE_H

/** legacy alias — default paths use gravel Flooring */
const GROUND_LAND = GROUND_LAND_LEGACY

let mapW = 48
let mapH = 36
let raf = 0
let shoreAnimNeeded = false
let lastCamX = -1
let lastCamY = -1
let lastAnimBucket = -1
let lastAtmosBucket = -1
let wasMoving = false
let ground: number[][] = []
let front: number[][] = []
let alwaysFront: number[][] = []
let buildingsLayer: number[][] = []
let back2Layer: number[][] = []
let buildings2Layer: number[][] = []
let animatedTiles: AnimatedTilesByLayer = {}
let placements: Placement[] = []
let placementBlocks = new Set<string>()
let structures: MapStructure[] = []
/** Beach.bridgeFixed NetBool — default unrepaired like a fresh save. */
let bridgeFixed = false
let bridgeSnapshot: BridgeTileSnapshot | null = null
let seagulls: Seagull[] = []
let dayOfMonth = 1
let isBeachScene = false
let gameTimeMs = 0
/** Tree / building occlusion alpha (vanilla fade-when-behind). */
const placementAlpha = new Map<string, number>()
const structureAlpha = new Map<string, number>()
let mapActions: MapTileAction[] = []
let mapWarps: MapWarp[] = []
let mapNoSpawn: MapNoSpawn[] = []
let seasonalObjects: Partial<Record<MapSeason, SeasonalForageEntry[]>> = {}
let mapMusic: string | null = null
/** Placements from map JSON (paths trees etc.) before forage merge. */
let basePlacements: Placement[] = []
let dayTiles: DayNightTileEntry[] = []
let nightTiles: DayNightTileEntry[] = []
let mapLights: MapLight[] = []
let mapSeason: MapSeason = DEFAULT_MAP_SEASON
let mapTileset: TilesetKey = 'outdoors'
const keys = new Set<string>()

const player = {
  x: (48 * TILE) / 2,
  y: (36 * TILE) / 2,
  dir: 'down' as Dir,
  moving: false,
  /** Matches Farmer.running (auto-run on unless Shift). */
  running: false,
  anim: createFarmerAnimState(),
}

const assets = {
  mapSheets: {} as Partial<Record<MapSheetKey, HTMLImageElement>>,
  flooring: null as HTMLImageElement | null,
  hoeDirt: null as HTMLImageElement | null,
  hoeDirtSnow: null as HTMLImageElement | null,
  waterOverlay: null as HTMLImageElement | null,
  player: null as HTMLImageElement | null,
  farmerSheets: null as FarmerSheets | null,
  shadow: null as HTMLImageElement | null,
  rain: null as HTMLImageElement | null,
  snow: null as HTMLImageElement | null,
  critters: null as HTMLImageElement | null,
  cursors: null as HTMLImageElement | null,
  lightTextures: {} as Partial<Record<LightTextureKey, HTMLImageElement>>,
  sheets: {} as Partial<Record<SheetKey, HTMLImageElement>>,
}

/** Sheet-authored building sprites for the active custom map. */
let customStructureImages: Record<string, HTMLImageElement | null> = {}

const playableMaps = ref<PlayableMapInfo[]>([...campuses])
const currentMapKey = ref('farm')

function baseOutdoors() {
  const preferred = baseSheetForTileset(mapTileset, mapSeason)
  return (
    assets.mapSheets[preferred] ??
    assets.mapSheets[baseOutdoorsSheet(mapSeason)] ??
    assets.mapSheets.spring_outdoors ??
    null
  )
}

function activeHoeSheet() {
  if (mapSeason === 'winter') return assets.hoeDirtSnow ?? assets.hoeDirt
  return assets.hoeDirt
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`加载失败: ${src}`))
    img.crossOrigin = 'anonymous'
    img.src = assetUrl(src)
  })
}

function isDefaultLandCell(x: number, y: number) {
  if (x <= 0 || y <= 0 || x >= mapW - 1 || y >= mapH - 1) return false
  const onH = y === 18 && x > 6 && x < 42
  const onH2 = y === 10 && x >= 24 && x <= 36
  const onV = x === 24 && y > 6 && y < 30
  const onV2 = x === 12 && y >= 10 && y <= 18
  return onH || onH2 || onV || onV2
}

function refreshShoreAnimFlag() {
  if (animatedTilesNeedRedraw(animatedTiles)) {
    shoreAnimNeeded = true
    return
  }
  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      const g = ground[y]?.[x] ?? 0
      const b = buildingsLayer[y]?.[x] ?? 0
      if (isBeachWaterGround(g)) {
        shoreAnimNeeded = true
        return
      }
      // Vanilla Buildings AnimatedTile foam must keep redrawing (~250ms frames).
      if (b && isShoreFoamMapTile(mapTileFromGround(b))) {
        shoreAnimNeeded = true
        return
      }
      if (isBeachRuntimeOverlayGround(b)) {
        shoreAnimNeeded = true
        return
      }
    }
  }
  shoreAnimNeeded = false
}

function getGround(tx: number, ty: number) {
  return ground[ty]?.[tx] ?? GROUND_GRASS
}

function toDayNightEntries(list: DayNightTile[] | undefined | null): DayNightTileEntry[] {
  if (!list?.length) return []
  const out: DayNightTileEntry[] = []
  for (const e of list) {
    const layer = e.layer
    if (layer !== 'Back' && layer !== 'Buildings' && layer !== 'Front' && layer !== 'AlwaysFront') {
      continue
    }
    out.push({ layer, x: e.x | 0, y: e.y | 0, tile: e.tile | 0 })
  }
  return out
}

function buildDefaultMap() {
  mapW = 48
  mapH = 36
  mapSeason = DEFAULT_MAP_SEASON
  ground = Array.from({ length: mapH }, (_, y) =>
    Array.from({ length: mapW }, (_, x) => {
      if (x === 0 || y === 0 || x === mapW - 1 || y === mapH - 1) return GROUND_BORDER
      if (isDefaultLandCell(x, y)) return whichFloorToGround(WHICH_GRAVEL)
      if (x >= 32 && x <= 40 && y >= 22 && y <= 28) return GROUND_WATER
      return GROUND_GRASS
    }),
  )
  placements = []
  placementBlocks = new Set()
  structures = []
  front = []
  alwaysFront = []
  buildingsLayer = []
  back2Layer = []
  buildings2Layer = []
  animatedTiles = {}
  dayTiles = []
  nightTiles = []
  mapLights = []
  mapActions = []
  mapWarps = []
  mapNoSpawn = []
  seasonalObjects = {}
  mapMusic = null
  basePlacements = []
  isBeachScene = false
  bridgeFixed = false
  bridgeSnapshot = null
  seagulls = []
  placementAlpha.clear()
  structureAlpha.clear()
  player.x = (mapW * TILE) / 2
  player.y = (mapH * TILE) / 2
  refreshShoreAnimFlag()
  lastCamX = -1
  lastCamY = -1
  lastAnimBucket = -1
}

function applyMapLights(data: GameMapData) {
  if (data.lights?.length) {
    mapLights = data.lights.map((l) => ({
      x: l.x | 0,
      y: l.y | 0,
      texture: l.texture | 0,
      radius: l.radius && l.radius > 0 ? l.radius : 1,
      context: l.context ?? 'MapLight',
    }))
    return
  }
  // Seed from Beach.tmx when this is the vanilla beach scene.
  const key = (data.mapKey || data.tilesetKey || '').toLowerCase()
  if (key.includes('beach') && !key.includes('farm')) {
    mapLights = BEACH_MAP_LIGHTS.map((l) => ({ ...l }))
  } else {
    mapLights = []
  }
}

function applyDayNightTiles(data: GameMapData) {
  if (data.dayTiles?.length || data.nightTiles?.length) {
    dayTiles = toDayNightEntries(data.dayTiles)
    nightTiles = toDayNightEntries(data.nightTiles)
    return
  }
  const key = (data.mapKey || data.tilesetKey || '').toLowerCase()
  if (key.includes('beach') && !key.includes('farm')) {
    dayTiles = BEACH_DAY_TILES.map((e) => ({ ...e }))
    nightTiles = BEACH_NIGHT_TILES.map((e) => ({ ...e }))
  } else {
    dayTiles = []
    nightTiles = []
  }
}

async function applyMapBundle(bundle?: GameMapBundle | null) {
  registerExtraStructures([])
  customStructureImages = {}
  if (!bundle) return

  const defs = (bundle.structures ?? []).map((d) => d as StructureDef)
  registerExtraStructures(defs)

  await Promise.all(
    defs.map(async (d) => {
      if (!d.customSrc) return
      try {
        customStructureImages[d.id] = await loadImage(resolveAssetUrl(d.customSrc))
      } catch {
        customStructureImages[d.id] = null
      }
    }),
  )

  await Promise.all(
    (bundle.sheets ?? []).map(async (sh) => {
      const kind = sh.kind as MapTileKind
      const seasonSrc = sh.seasonSrcs?.[mapSeason] || sh.src
      if (!seasonSrc) return
      try {
        const img = await loadImage(resolveAssetUrl(seasonSrc))
        const key = sheetForMapTileKind(kind, mapSeason)
        assets.mapSheets[key] = img
      } catch (err) {
        console.warn('custom sheet load failed', sh.id, err)
      }
    }),
  )
}

function applyRemoteMap(data: GameMapData) {
  mapW = data.width
  mapH = data.height
  mapSeason = parseMapSeason(data.season)
  mapTileset = parseTilesetKey(data.tilesetKey)
  sceneKey.value = data.mapKey || ''
  sceneLabel.value = data.label || data.mapKey || ''
  currentMapKey.value = data.mapKey || currentMapKey.value || 'farm'
  if (data.ground?.length) {
    ground = data.ground.map((row) => row.map((g) => migrateGroundId(g)))
    front = ensureMapLayer(
      (data.front ?? []).map((row) => row.map((g) => migrateGroundId(g))),
      mapW,
      mapH,
    )
    alwaysFront = ensureMapLayer(
      (data.alwaysFront ?? []).map((row) => row.map((g) => migrateGroundId(g))),
      mapW,
      mapH,
    )
    buildingsLayer = ensureMapLayer(
      (data.buildings ?? []).map((row) => row.map((g) => migrateGroundId(g))),
      mapW,
      mapH,
    )
    back2Layer = ensureMapLayer(
      (data.back2 ?? []).map((row) => row.map((g) => migrateGroundId(g))),
      mapW,
      mapH,
    )
    buildings2Layer = ensureMapLayer(
      (data.buildings2 ?? []).map((row) => row.map((g) => migrateGroundId(g))),
      mapW,
      mapH,
    )
    animatedTiles = data.animatedTiles ?? {}
    basePlacements = (data.placements ?? []).filter((p) => !!OBJECT_BY_ID[p.id])
    placements = [...basePlacements]
    placementBlocks = buildPlacementBlockSet(placements)
    structures = (data.structures ?? [])
      .filter((s) => !!getStructureDef(s.id))
      .map((s) => syncStructurePlacementFootprint(s, getStructureDef(s.id)))
    mapActions = data.actions ?? []
    mapWarps = data.warps ?? []
    mapNoSpawn = data.noSpawn ?? []
    seasonalObjects = data.seasonalObjects ?? {}
    mapMusic = data.music ?? null
    applyDayNightTiles(data)
  } else if (data.tiles?.length) {
    // very old packed outdoors indices → coarse ground types
    ground = data.tiles.map((row) =>
      row.map((t) => {
        if (t === -1 || t === 2) return GROUND_LAND
        if (t === 0 || t === 1 || t === 275 || t === 380) return GROUND_GRASS
        if (t === 3 || t === 333 || t === 334) return GROUND_WATER
        if (t === 5 || t === 452) return GROUND_BORDER
        return GROUND_GRASS
      }),
    )
    front = []
    buildingsLayer = []
    back2Layer = []
    buildings2Layer = []
    animatedTiles = {}
    placements = []
    placementBlocks = new Set()
    structures = []
    dayTiles = []
    nightTiles = []
    mapActions = []
    mapWarps = []
    mapNoSpawn = []
    seasonalObjects = {}
    mapMusic = null
    basePlacements = []
  } else {
    buildDefaultMap()
    return
  }
  // JSON spawn is stored in 16px-world units (importer); vanilla world is 64px/tile.
  const at = new URLSearchParams(location.search).get('at')
  const landmark = campus && resolvePlace(campus.spots, at, campus.mapKey)
  player.x = landmark ? (landmark.x + 0.5) * TILE : data.spawnX * ZOOM
  player.y = landmark ? (landmark.y + 0.625) * TILE : data.spawnY * ZOOM
  applyMapLights(data)
  syncBeachObjectSheet()
  isBeachScene = isBeachMapKey(data.mapKey || data.tilesetKey || '')
  bridgeFixed = false
  bridgeSnapshot = isBeachScene ? snapshotBeachBridge(ground, buildingsLayer) : null
  placementAlpha.clear()
  structureAlpha.clear()
  respawnBeachSeagulls()
  respawnSeasonalForage()
  syncClockUi()
  if (mapMusic) showStatus(`Music · ${mapMusic}`, 2200)
  refreshShoreAnimFlag()
  lastCamX = -1
  lastCamY = -1
  lastAnimBucket = -1
}

function syncBeachObjectSheet() {
  const beach = assets.mapSheets[beachObjectSheet(mapSeason)]
  if (beach) assets.sheets = { ...assets.sheets, beach }
}

function drawFlooringAt(ctx: CanvasRenderingContext2D, tx: number, ty: number, which: number) {
  const out = baseOutdoors()
  if (!out) return
  drawGrassCell(ctx, out, tx * TILE, ty * TILE, TILE, tx, ty)
  const flooring = assets.flooring
  if (!flooring) return
  const mask = computeNeighborMask(tx, ty, mapW, mapH, which, getGround)
  drawFlooringCell(ctx, flooring, which, mask, tx * TILE, ty * TILE, TILE, tx, ty)
}

function drawGroundCell(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
  const out = baseOutdoors()
  if (!out) return
  const g = resolveAnimatedTileId('ground', tx, ty, ground[ty][tx], animatedTiles, performance.now())
  const which = groundToWhichFloor(g)
  if (which !== null) {
    drawFlooringAt(ctx, tx, ty, which)
    return
  }
  if (g === GROUND_HOE_DIRT) {
    drawGrassCell(ctx, out, tx * TILE, ty * TILE, TILE, tx, ty)
    const hoe = activeHoeSheet()
    if (hoe) {
      const mask = computeSameTileMask(tx, ty, mapW, mapH, (x, y) => getGround(x, y) === GROUND_HOE_DIRT)
      drawHoeDirtTile(ctx, hoe, mask, tx * TILE, ty * TILE, TILE)
    }
    return
  }
  const fill = outdoorFillFromGround(g)
  if (fill) {
    const sheetKey = resolveSheetForSeason(fill.sheet, mapSeason)
    const sheet = assets.mapSheets[sheetKey] ?? out
    if (isBeachWoodGround(g)) {
      drawMapSheetTile(
        ctx,
        sheet,
        sheetKey,
        fill.col,
        fill.row,
        tx * TILE,
        ty * TILE,
        TILE,
        beachWoodUnderlay(fill.row),
      )
    } else if (isBeachWaterGround(g)) {
      drawMapSheetTile(ctx, sheet, sheetKey, fill.col, fill.row, tx * TILE, ty * TILE, TILE, 'none')
    } else {
      drawMapSheetTile(ctx, sheet, sheetKey, fill.col, fill.row, tx * TILE, ty * TILE, TILE)
    }
    return
  }
  const mapTile = mapTileFromGround(g)
  if (mapTile) {
    const sheetKey = sheetForMapTileKind(mapTile.kind, mapSeason)
    const sheet = assets.mapSheets[sheetKey] ?? out
    if (isBeachWoodGround(g)) {
      drawMapSheetTile(
        ctx,
        sheet,
        sheetKey,
        mapTile.col,
        mapTile.row,
        tx * TILE,
        ty * TILE,
        TILE,
        beachWoodUnderlay(mapTile.row),
        mapTile.flipH,
        mapTile.flipV,
      )
    } else {
      drawMapSheetTile(
        ctx,
        sheet,
        sheetKey,
        mapTile.col,
        mapTile.row,
        tx * TILE,
        ty * TILE,
        TILE,
        isBeachWaterGround(g)
          ? 'none'
          : mapTile.kind === 'beach' || mapTile.kind === 'island'
            ? 'sand'
            : 'none',
        mapTile.flipH,
        mapTile.flipV,
      )
    }
    return
  }
  if (g === GROUND_WATER) {
    drawWaterCell(ctx, out, tx * TILE, ty * TILE, TILE, tx, ty)
    return
  }
  if (g === GROUND_BORDER) {
    drawBorderCell(ctx, out, tx * TILE, ty * TILE, TILE)
    return
  }
  drawGrassCell(ctx, out, tx * TILE, ty * TILE, TILE, tx, ty)
}

/** GameLocation.drawWater — mouseCursors membrane after Back. */
function drawWaterMembraneAt(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
  const g = getGround(tx, ty)
  if (!isBeachWaterGround(g) && g !== GROUND_WATER) return
  const overlay = assets.waterOverlay
  if (!overlay) return
  const now = performance.now()
  const state = sharedWaterAnim(now, mapTileset === 'outdoors')
  drawVanillaWaterTile({
    ctx,
    sheet: overlay,
    tx,
    ty,
    dx: tx * TILE,
    dy: ty * TILE,
    tileSize: TILE,
    state,
    northIsWater: isBeachWaterGround(getGround(tx, ty - 1)) || getGround(tx, ty - 1) === GROUND_WATER,
    southIsWater: isBeachWaterGround(getGround(tx, ty + 1)) || getGround(tx, ty + 1) === GROUND_WATER,
    season: mapSeason,
    waterColor: locationWaterColor(mapSeason, {
      locationKey: sceneKey.value || mapTileset,
      dayOfMonth,
    }),
  })
}

/** Vanilla floor-decoration pass — flooring handled in drawGroundCell. */
function drawFloorDecorationAt(_ctx: CanvasRenderingContext2D, _tx: number, _ty: number) {}

function drawOverlayMapTile(
  ctx: CanvasRenderingContext2D,
  g: number,
  tx: number,
  ty: number,
  layer: 'buildings' | 'front' | 'alwaysFront' | 'back2' | 'buildings2',
) {
  if (!g || isCollisionOnlyBuildingsTile(g)) return
  const now = performance.now()
  const resolved = resolveAnimatedTileId(layer, tx, ty, g, animatedTiles, now)
  const mapTile = mapTileFromGround(resolved)
  if (!mapTile) return
  const out = baseOutdoors()
  if (!out) return
  const sheetKey = sheetForMapTileKind(mapTile.kind, mapSeason)
  const sheet = assets.mapSheets[sheetKey] ?? out
  // Authored AnimatedTile owns foam timing; heuristic only as fallback.
  const hasAuthoredAnim = !!animatedTiles[layer]?.[`${tx},${ty}`]
  drawBeachOverlayTile(ctx, sheet, sheetKey, resolved, tx * TILE, ty * TILE, TILE, now, {
    animateFoam: !hasAuthoredAnim,
  })
}

function drawPlayer(ctx: CanvasRenderingContext2D) {
  const sheets = assets.farmerSheets
  const { x: px, y: py } = farmerSpriteTopLeft(player.x, player.y, CHAR_W, CHAR_H, ZOOM)
  if (!sheets) {
    ctx.drawImage(studentSprite(player.dir, player.anim), px, py + player.anim.drawYOff, CHAR_W * ZOOM, CHAR_H * ZOOM)
    return
  }
  drawClothedFarmer(ctx, sheets, {
    destX: px,
    destY: py + player.anim.drawYOff,
    frame: player.anim.frame,
    dir: player.dir,
    flip: player.anim.flip,
    zoom: ZOOM,
    armOffset: player.anim.armOffset,
    eyes: 0,
  })
}

function drawFarmerShadow(ctx: CanvasRenderingContext2D) {
  const { destX, destY, scale } = farmerShadowDrawParams(player.x, player.y, {
    moving: player.moving,
    running: player.running,
    animationIndex: player.anim.index,
    featureYOffset: farmerFeatureYOffset(player.anim.frame),
  })
  if (assets.shadow) {
    drawVanillaShadow(ctx, assets.shadow, destX, destY, scale)
  } else {
    drawActorShadow(ctx, player.x, player.y, { scale })
  }
}

/** Farmer AABB collision (GameLocation.isCollidingPosition) + axis slide. */
function bodyClearAt(px: number, py: number): boolean {
  return !isFarmerCollidingAt(
    px,
    py,
    ground,
    buildingsLayer,
    mapW,
    mapH,
    structures,
    placementBlocks,
    TILE,
  )
}

function playerTile() {
  return { x: Math.floor(player.x / TILE), y: Math.floor((player.y - FARMER_BB_H / 2) / TILE) }
}
function openPanel(name: Panel, tab?: '打卡' | '收藏') {
  if (name === 'guide' && (!campus || !art)) return
  keys.clear()
  guideTab.value = tab
  panel.value = name
}
function closePanel() {
  panel.value = undefined
}
function cancelRoute() {
  autoWalking.value = false
  route = []
  destination.value = undefined
  trail = []
  direction.value = ''
  previousTile = ''
  lastCamX = -1
}
function startAt(spot: Spot) {
  cancelRoute()
  closePanel()
  player.x = (spot.x + 0.5) * TILE
  player.y = (spot.y + 0.625) * TILE
  showStatus(spot.detail, 4000)
}
function goTo(point: Point, auto = true) {
  if (!campus) return
  const path = walkingPath(campus, playerTile(), point)
  if (!path.length) {
    showStatus('请点击道路，或从导览图选择地点。', 1600)
    return
  }
  const follow = !('name' in point) ? destination.value : undefined
  cancelRoute()
  destination.value = follow
  closePanel()
  statusMsg.value = ''
  if ('name' in point) destination.value = point as Spot
  if (auto) route = path
  autoWalking.value = auto && !follow
}
function updateDirections() {
  if (!campus || !art) return
  const here = playerTile()
  const id = here.x + ',' + here.y
  if (previousTile === id) return
  previousTile = id
  street.value = campus.streets[here.y]?.[here.x] || ''
  junction.value = campus.signs.find((s) => Math.hypot(s.x - here.x, s.y - here.y) <= 4)?.text ?? ''
  const target = destination.value
  if (target) {
    if (here.x === target.x && here.y === target.y) {
      showStatus('已到达 · ' + target.name, 1800)
      destination.value = undefined
      trail = []
    } else {
      trail =
        autoWalking.value && route.length
          ? route[0].x === here.x && route[0].y === here.y
            ? [...route]
            : [here, ...route]
          : walkingPath(campus, here, target)
      const steps = instructions(campus, trail)
      const next = steps[1]
      const first = trail.find((p) => p.x !== here.x || p.y !== here.y)
      const arrow = first
        ? first.x === here.x
          ? first.y < here.y
            ? '↑'
            : '↓'
          : first.x < here.x
            ? '←'
            : '→'
        : ''
      direction.value =
        arrow +
        ' ' +
        (next ? (steps[0].end <= 3 ? '即将' : '前方') + next.turn + next.name : '前往' + target.name)
    }
  }
  if (!showMini.value || !mini.value) return
  const ctx = mini.value.getContext('2d')!
  const unit = 3,
    size = mini.value.width,
    half = size / 2
  const ox = Math.max(0, Math.min(mapW * unit - size, (here.x + 0.5) * unit - half))
  const oy = Math.max(0, Math.min(mapH * unit - size, (here.y + 0.5) * unit - half))
  ctx.fillStyle = '#243d2e'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  ctx.translate(-ox, -oy)
  ctx.drawImage(art.overview, 0, 0, mapW * unit, mapH * unit)
  if (trail.length) {
    ctx.lineWidth = 4
    ctx.strokeStyle = '#ffed91'
    ctx.beginPath()
    for (const pt of trail) ctx.lineTo((pt.x + 0.5) * unit, (pt.y + 0.5) * unit)
    ctx.stroke()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc((here.x + 0.5) * unit - ox, (here.y + 0.5) * unit - oy, 7, 0, Math.PI * 2)
  ctx.fillStyle = '#1971fb'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'white'
  ctx.stroke()
}

function clickGround(e: MouseEvent) {
  if (!campus || !canvasRef.value || panel.value || lastCamX < 0) return
  const canvas = canvasRef.value
  const bounds = canvas.getBoundingClientRect()
  const px = lastCamX + ((e.clientX - bounds.left) * view.value.w * TILE) / bounds.width
  const py = lastCamY + ((e.clientY - bounds.top) * view.value.h * TILE) / bounds.height
  const x = Math.floor(px / TILE),
    y = Math.floor(py / TILE)
  const prop = art?.hit(px / ZOOM, py / ZOOM)
  const spot = campus.spots.find(
    (s) => prop && (s.name === prop.name || (prop.kind === 'bus' && s.destination)),
  )
  goTo(spot ?? { x, y })
}

function campusAction() {
  const spot = nearby.value
  if (!spot) return showStatus('走近地标可以查看介绍或打卡。')
  cancelRoute()
  if (spot.destination) return switchPlayMap(spot.destination)
  const fresh = canStamp.value
  if (fresh) stamps.value = [...stamps.value, spot.name]
  const message = fresh
    ? stamps.value.length === stops.length ? '本校区集章完成' : '已打卡 ' + spot.name
    : spot.name
  showStatus(message + ' · ' + spot.detail, 4800)
}

function advance(dt: number) {
  let dx = 0
  let dy = 0
  // Use KeyboardEvent.code (physical), not key — Shift changes key to "W"/"A"/…
  // and keyup then fails to clear the lowercase entry, sticky-walking forever.
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1
  if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1

  if ((dx || dy) && route.length) {
    autoWalking.value = false
    route = []
    previousTile = ''
  }
  const target = route[0]
  if (target) {
    dx = (target.x + 0.5) * TILE - player.x
    dy = (target.y + 0.625) * TILE - player.y
    if (Math.hypot(dx, dy) < 0.1) {
      route.shift()
      dx = dy = 0
    }
  }
  player.moving = dx !== 0 || dy !== 0
  // Options.autoRun=true: running unless Shift (Game1 UpdateControlInput)
  const shiftWalk = keys.has('ShiftLeft') || keys.has('ShiftRight')
  player.running = player.moving && !shiftWalk
  if (player.moving) {
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) player.dir = dx < 0 ? 'left' : 'right'
    else if (dy !== 0) player.dir = dy < 0 ? 'up' : 'down'

    // Farmer.getMovementSpeed; diagonal handled by unit vector (= vanilla *0.707 per axis)
    const len = Math.hypot(dx, dy) || 1
    const step = Math.min(farmerMovePixels(player.running, dt), target ? len : Infinity)
    if (target && step === len) route.shift()
    const stepX = (dx / len) * step
    const stepY = (dy / len) * step

    const tryX = player.x + stepX
    if (bodyClearAt(tryX, player.y)) player.x = tryX
    const tryY = player.y + stepY
    if (bodyClearAt(player.x, tryY)) player.y = tryY

    const min = TILE + 6 * ZOOM
    const maxX = mapW * TILE - TILE - 6 * ZOOM
    const maxY = mapH * TILE - TILE - 6 * ZOOM
    player.x = Math.min(maxX, Math.max(min, player.x))
    player.y = Math.min(maxY, Math.max(min, player.y))

    tickFarmerAnim(player.anim, {
      moving: true,
      running: player.running,
      dir: player.dir,
      dtSec: dt,
      zoom: ZOOM,
    })
    if (target && (player.x !== tryX || player.y !== tryY)) {
      route = []
      autoWalking.value = false
      previousTile = ''
      showStatus('前面走不通，换条路试试。')
    }
    checkWarpEdge()
  } else {
    player.running = false
    resetFarmerAnim(player.anim, player.dir)
  }

  if (statusMsg.value && performance.now() > statusMsgUntil) statusMsg.value = ''

  // Critters.update (Beach seagulls)
  gameTimeMs += dt * 1000
  if (seagulls.length) {
    const env = { ...seagullEnvBase(), farmerX: player.x, farmerY: player.y }
    const elapsed = dt * 1000
    seagulls = seagulls.filter((gull) => {
      gull.updateSwimBob(gameTimeMs)
      return !gull.update(elapsed, env)
    })
  }
}

function draw(ctx: CanvasRenderingContext2D) {
  const { w: VIEW_W, h: VIEW_H } = view.value
  const camX = player.x - (VIEW_W * TILE) / 2
  // Frame the whole facade on arrival, then ease back towards the walker.
  const arrival = campus
    ? Math.hypot(player.x - campus.data.spawnX * ZOOM, player.y - campus.data.spawnY * ZOOM) / TILE
    : 0
  // Leave space below the entry gate for the toolbar and its interaction hint.
  const space = barHeight + (shortScreen.matches ? 18 : 70)
  const clearance = Math.max(5, space * VIEW_H / screenH)
  const framing = campus && !closeView.value
    ? Math.max(VIEW_H * 0.54, VIEW_H - clearance - arrival * 0.4)
    : VIEW_H / 2
  // Look out over both carriageways as the walker steps under the
  // south gate. Keep the initial view facing the teaching buildings.
  const apron = campus?.mapKey === 'binhai'
    ? Math.max(0, Math.min(1, (player.y - campus.data.spawnY * ZOOM) / (5 * TILE)))
    : 0
  const shift = apron * apron * (3 - 2 * apron)
  const camY = player.y - (framing + (VIEW_H * 0.35 - framing) * shift) * TILE
  if (campus) {
    let radius = 2.6
    let closest: Spot | undefined
    for (const spot of campus.spots) {
      const d = Math.hypot(player.x / TILE - spot.x - 0.5, player.y / TILE - spot.y - 0.625)
      if (d < radius) {
        radius = d
        closest = spot
      }
    }
    nearby.value = closest
  }
  const maxCamX = Math.max(0, mapW * TILE - VIEW_W * TILE)
  const maxCamY = Math.max(0, mapH * TILE - VIEW_H * TILE)
  const cx = Math.min(maxCamX, Math.max(0, camX))
  const cy = Math.min(maxCamY, Math.max(0, camY))
  const rcx = Math.round(cx)
  const rcy = Math.round(cy)
  // Use the actual clamped camera. Near a map boundary the walker can
  // reach a screen edge. The small dead band avoids flipping at the threshold.
  const feet = (player.y - rcy) * screenH / (VIEW_H * TILE)
  const offset = Math.abs(player.x - rcx - VIEW_W * TILE / 2) * screenW / (VIEW_W * TILE)
  const margin = avoidPlayer.value ? 10 : 3
  const hint = !shortScreen.matches && nearby.value && !destination.value ? 46 : 0
  avoidPlayer.value = offset < barHalf + margin + 14 &&
    screenH - feet < barHeight + hint + margin

  const animBucket =
    campus ||
    shoreAnimNeeded ||
    weather.value !== 'sun' ||
    seagulls.length ||
    (isBeachScene && !bridgeFixed)
      ? Math.floor(performance.now() / 125)
      : 0
  const atmosBucket =
    Math.floor(timeOfDay.value / 100) * 10 +
    (weather.value === 'sun' ? 0 : weather.value === 'rain' ? 1 : 2) +
    SEASON_ORDER.indexOf(mapSeason) * 100 +
    dayOfMonth +
    (bridgeFixed ? 1000 : 0)

  // Static outdoors maps: skip full clear/redraw while standing still (was causing flicker).
  // Still draw once when movement stops so the idle sprite replaces the walk frame.
  // Occlusion fade (tree/building alpha) must keep ticking while lerping 1 ↔ 0.4.
  const occlusionFading = updateOcclusionFade()
  const needDraw =
    player.moving ||
    wasMoving ||
    rcx !== lastCamX ||
    rcy !== lastCamY ||
    animBucket !== lastAnimBucket ||
    atmosBucket !== lastAtmosBucket ||
    seagulls.length > 0 ||
    occlusionFading
  wasMoving = player.moving
  if (!needDraw) return
  lastCamX = rcx
  lastCamY = rcy
  lastAnimBucket = animBucket
  lastAtmosBucket = atmosBucket

  // Vanilla-ordered compose + atmosphere
  ctx.save()
  ctx.scale(canvasTile.value / TILE, canvasTile.value / TILE)
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#0e1510'
  ctx.fillRect(0, 0, VIEW_W * TILE, VIEW_H * TILE)
  ctx.translate(-rcx, -rcy)

  const now = performance.now()
  if (campus && artKey !== mapSeason + timeOfDay.value) {
    art = campusArt(campus, mapSeason, timeOfDay.value, {
      outdoors: baseOutdoors(),
      flooring: assets.flooring,
      sheets: assets.sheets,
    })
    previousTile = ''
    artKey = mapSeason + timeOfDay.value
  }
  updateDirections()
  const campusActors =
    art?.frame(ctx, ZOOM, player, now, trail, { x: rcx, y: rcy, w: VIEW_W * TILE, h: VIEW_H * TILE }) ??
    []
  composeWorld({
    ...(campus
      ? {
          showBack: false,
          showWater: false,
          rect: {
            x0: Math.floor(cx / TILE),
            y0: Math.floor(cy / TILE),
            x1: Math.ceil(cx / TILE + VIEW_W),
            y1: Math.ceil(cy / TILE + VIEW_H),
          },
        }
      : {}),
    ctx,
    tileSize: TILE,
    mapW,
    mapH,
    ground,
    buildings: buildingsLayer,
    back2: back2Layer,
    buildings2: buildings2Layer,
    front,
    alwaysFront,
    placements,
    actors: [
      ...campusActors,
      ...structures.map((s) => {
        const raw = getStructureDef(s.id)
        const def = raw ? reinforceStructureFootprint(raw) : null
        const th = def?.tilesHigh ?? s.tilesHigh ?? 1
        const oldH = Math.max(1, s.tilesHigh ?? th)
        // Keep ground line fixed when placement bake is taller than current Size.
        const drawY = s.y + oldH - th
        const alpha = structureAlpha.get(structureKey(s)) ?? 1
        return {
          // Building.draw: ((tileY+tilesHigh - SortTileOffset) * 64) / 10000
          standingY: buildingDepth(drawY, th, TILE, def?.sortTileOffset ?? 0),
          standingX: s.x * TILE,
          draw: (c: CanvasRenderingContext2D) => {
            if (!def) return
            drawStructure(c, assets.sheets, def, s.x, drawY, TILE, alpha, customStructureImages)
          },
        }
      }),
      ...seagulls.map((gull) => ({
        // Critter.draw layerDepth ≈ position.Y
        standingY: gull.positionY,
        standingX: gull.positionX,
        draw: (c: CanvasRenderingContext2D) => {
          if (assets.critters) gull.draw(c, assets.critters)
        },
      })),
      {
        // Farmer.getDrawLayer: StandingPixel.Y = GetBoundingBox().Center.Y
        standingY: farmerStandingPixelY(player.y, FARMER_BB_H),
        standingX: player.x,
        // When true, DrawShadow is in FrontToBack (with farmer); else before Buildings.
        shadowAboveBuildings: farmerShadowAboveBuildings(
          player.x,
          player.y,
          ground,
          buildingsLayer,
          TILE,
        ),
        drawShadow: drawFarmerShadow,
        draw: (c: CanvasRenderingContext2D) => {
          // Vanilla above-buildings path: shadow shares FrontToBack with farmer
          // (getDrawLayer()-1e-6). composeWorld already drew it in batch 5c — skip
          // double-draw by only painting sprite here when above; when above, batch
          // 5c ran drawShadow, then we draw sprite on top in this pass.
          drawPlayer(c)
        },
      },
    ],
    drawBackCell: drawGroundCell,
    isWaterGround: isBeachWaterGround,
    drawWaterMembrane: drawWaterMembraneAt,
    drawFloorDecoration: drawFloorDecorationAt,
    drawOverlayTile: drawOverlayMapTile,
    buildingsDrawable: (g) => !!g && !isCollisionOnlyBuildingsTile(g),
    drawLocationMidground: (c) => {
      if (isBeachScene && !bridgeFixed && assets.cursors) {
        drawBeachBridgeRepairHint(c, assets.cursors, now)
      }
    },
    drawObject: (c, p) => {
      const def = OBJECT_BY_ID[p.id]
      if (!def) return
      const alpha = treeFadeKindForId(p.id) ? (placementAlpha.get(placementKey(p)) ?? 1) : 1
      drawGameObject(c, assets.sheets, def, p.x, p.y, TILE, alpha)
    },
    atmosphere: {
      // Canvas is camera-translated; getImageData is untransformed → use screen 0,0.
      viewX: 0,
      viewY: 0,
      viewW: VIEW_W * canvasTile.value,
      viewH: VIEW_H * canvasTile.value,
      worldOriginX: rcx * canvasTile.value / TILE,
      worldOriginY: rcy * canvasTile.value / TILE,
      timeOfDay: timeOfDay.value,
      weather: weather.value,
      timeMs: now,
      season: mapSeason,
      tileSize: canvasTile.value,
      lights: resolveActiveMapLights(mapLights, timeOfDay.value, weather.value, mapSeason),
      lightTextures: assets.lightTextures,
      shelter: campus?.mapKey === 'binhai' && insideHall(player.x / TILE, player.y / TILE)
        ? { x: (hall.x - rcx / TILE) * canvasTile.value, y: (hall.y - hall.wall - rcy / TILE) * canvasTile.value,
            w: hall.w * canvasTile.value, h: (hall.h + hall.wall) * canvasTile.value }
        : undefined,
      shadePixels: campus ? shadeCampus : undefined,
      rainTexture: assets.rain,
      snowTexture: assets.snow,
      cursorsTexture: assets.cursors,
    },
    dayTiles,
    nightTiles,
    season: mapSeason,
  })
  ctx.restore()
}

function syncClockUi() {
  clockLabel.value = formatTimeOfDay(timeOfDay.value)
  weatherLabel.value =
    weather.value === 'sun'
      ? '晴'
      : weather.value === 'rain'
        ? '雨'
        : weather.value === 'snow'
          ? '雪'
          : '风'
  seasonLabel.value = SEASON_CN[mapSeason]
  dayLabel.value = `${dayOfMonth}日`
  bridgeLabel.value = bridgeFixed ? '已修桥' : '断桥'
}

function isBeachMapKey(key: string) {
  const k = key.toLowerCase()
  return k.includes('beach') && !k.includes('farm')
}

function buildingsTilePassable(tx: number, ty: number): boolean {
  const g = buildingsLayer[ty]?.[tx] ?? 0
  if (!g) return false
  const t = mapTileFromGround(g)
  if (!t) return false
  return cellHasTag(annotationSheetForKind(t.kind), t.col, t.row, 'passable')
}

function seagullEnvBase() {
  return {
    mapW,
    mapH,
    tileSize: TILE,
    isWaterTile: (tx: number, ty: number) => {
      const g = ground[ty]?.[tx] ?? 0
      return isBeachWaterGround(g) || g === GROUND_WATER
    },
    canPlaceItem: (tx: number, ty: number) =>
      canStandAt(tx, ty, ground, buildingsLayer, mapW, mapH) && !placementBlocks.has(`${tx},${ty}`),
    buildingsPassable: buildingsTilePassable,
    collidesAt: (boxX: number, boxY: number, boxW: number, boxH: number) => {
      const samples = [
        [boxX, boxY],
        [boxX + boxW - 1, boxY],
        [boxX, boxY + boxH - 1],
        [boxX + boxW - 1, boxY + boxH - 1],
      ]
      for (const [px, py] of samples) {
        const tx = Math.floor(px / TILE)
        const ty = Math.floor(py / TILE)
        if (tx < 0 || ty < 0 || tx >= mapW || ty >= mapH) return true
        if (isBuildingsBlocking(buildingsLayer[ty]?.[tx] ?? 0)) return true
      }
      return false
    },
    random: Math.random,
    nextBool: () => Math.random() < 0.5,
  }
}

function placementKey(p: Placement) {
  return `${p.id}@${p.x},${p.y}`
}

function structureKey(s: MapStructure) {
  return `${s.id}@${s.x},${s.y}`
}

function treeFadeKindForId(id: string): TreeFadeKind | null {
  // Wild Tree.cs — Path trees oak/maple/pine (mature art).
  if (id === 'tree_oak' || id === 'tree_maple' || id === 'tree_pine') return 'wild'
  // FruitTree.cs — add when fruit-tree placements exist.
  if (id.startsWith('fruit_tree_')) return 'fruit'
  return null
}

/** Tree.cs / FruitTree.cs / Building.UpdateTransparency — per-type probe rects. */
function updateOcclusionFade() {
  const bb = farmerBoundingBox(player.x, player.y)
  let fading = false
  for (const p of placements) {
    const kind = treeFadeKindForId(p.id)
    if (!kind) continue
    const key = placementKey(p)
    const cur = placementAlpha.get(key) ?? 1
    const hit = farmerBehindTree(bb, kind, p.x, p.y, TILE)
    const next = stepOcclusionAlpha(cur, hit, TREE_FADE_OUT_STEP, TREE_FADE_IN_STEP)
    placementAlpha.set(key, next)
    if (next < 0.999) fading = true
  }
  for (const s of structures) {
    const raw = getStructureDef(s.id)
    if (!raw) continue
    const def = reinforceStructureFootprint(raw)
    const key = structureKey(s)
    // Data/Buildings FadeWhenBehind — default true when omitted
    if (def.fadeWhenBehind === false) {
      structureAlpha.set(key, 1)
      continue
    }
    const cur = structureAlpha.get(key) ?? 1
    const th = def.tilesHigh
    const oldH = Math.max(1, s.tilesHigh ?? th)
    const drawY = s.y + oldH - th
    // Drawn farmer sprite + same standingY used for FrontToBack sort.
    const spr = farmerSpriteTopLeft(player.x, player.y, CHAR_W, CHAR_H, ZOOM)
    const farmerVis = {
      x: spr.x,
      y: spr.y,
      w: CHAR_W * ZOOM,
      h: CHAR_H * ZOOM,
    }
    const farmerDepth = farmerStandingPixelY(player.y, FARMER_BB_H)
    const hit = farmerBehindBuilding(farmerVis, s.x, drawY, def.tilesWide, th, def.sh, TILE, {
      spriteSourceWidthPx: def.sw,
      drawOffset: def.drawOffset,
      farmerStandingY: farmerDepth,
      sortTileOffset: def.sortTileOffset ?? 0,
      artMask: def.artMask,
    })
    const next = stepOcclusionAlpha(cur, hit, BUILDING_FADE_OUT_STEP, BUILDING_FADE_IN_STEP)
    structureAlpha.set(key, next)
    if (next < 0.999) fading = true
  }
  return fading
}

function showStatus(msg: string, ms = 2800) {
  statusMsg.value = msg
  statusMsgUntil = performance.now() + ms
}

function switchPlayMap(mapKey: string) {
  if (!mapKey || mapKey === currentMapKey.value) return
  window.location.href = `/game?map=${encodeURIComponent(mapKey)}`
}

function respawnSeasonalForage() {
  const forage = spawnSeasonalForage({
    season: mapSeason,
    seasonalObjects,
    mapW,
    mapH,
    dayOfMonth,
    canPlace: (tx, ty) => {
      // GameLocation.spawnObjects: Spawnable Back, no Front/AlwaysFront, placeable.
      if (!groundHasAnnoTag(ground[ty]?.[tx] ?? 0, 'spawnable')) return false
      if ((front[ty]?.[tx] ?? 0) !== 0) return false
      if ((alwaysFront[ty]?.[tx] ?? 0) !== 0) return false
      if (basePlacements.some((p) => p.x === tx && p.y === ty)) return false
      if (isBeachWaterGround(ground[ty]?.[tx] ?? 0)) return false
      return canStandAt(tx, ty, ground, buildingsLayer, mapW, mapH)
    },
    isNoSpawn: (tx, ty) => mapNoSpawn.some((n) => n.x === tx && n.y === ty),
    resolveId: forageCatalogId,
  })
  placements = [...basePlacements, ...forage]
  placementBlocks = buildPlacementBlockSet(placements)
}

function facingTile(): { x: number; y: number } {
  const tx = Math.floor(player.x / TILE)
  const ty = Math.floor(player.y / TILE)
  if (player.dir === 'up') return { x: tx, y: ty - 1 }
  if (player.dir === 'down') return { x: tx, y: ty + 1 }
  if (player.dir === 'left') return { x: tx - 1, y: ty }
  return { x: tx + 1, y: ty }
}

function tryInteract() {
  if (campus) return destination.value ? cancelRoute() : campusAction()
  if (tryStructureHumanDoor()) return
  const t = facingTile()
  const act = mapActions.find((a) => a.x === t.x && a.y === t.y)
  if (!act) {
    // Also allow standing on action tile (bridge plank)
    const feet = { x: Math.floor(player.x / TILE), y: Math.floor(player.y / TILE) }
    const under = mapActions.find((a) => a.x === feet.x && a.y === feet.y)
    if (!under) {
      showStatus('附近没有可互动瓦片')
      return
    }
    return handleAction(under)
  }
  handleAction(act)
}

/** Building.doAction / OnUseHumanDoor — face or stand on HumanDoor tile. */
function tryStructureHumanDoor(): boolean {
  const t = facingTile()
  const feet = { x: Math.floor(player.x / TILE), y: Math.floor(player.y / TILE) }
  for (const s of structures) {
    const raw = getStructureDef(s.id)
    if (!raw) continue
    const def = reinforceStructureFootprint(raw)
    const door = structureHumanDoorWorldTile(s, def)
    if (!door) continue
    if ((t.x !== door.x || t.y !== door.y) && (feet.x !== door.x || feet.y !== door.y)) continue
    const dest = def.nonInstancedIndoorLocation || def.indoorMap
    if (!dest) {
      showStatus(`${def.label} 门（无 IndoorMap）`)
      return true
    }
    // Indoor maps not loaded yet — same stub as Action Door
    showStatus(`${def.label} → ${dest} · 室内未加载`)
    return true
  }
  return false
}

function handleAction(act: MapTileAction) {
  const info = parseActionKind(act.action)
  if (info.kind === 'bridge') {
    if (bridgeFixed) {
      showStatus('桥已经修好了')
      return
    }
    // Walker: treat as having 300 wood (Beach.checkAction)
    applyBridgeFixedState(true)
    showStatus('用 300 木头修好了断桥（BeachBridge）')
    return
  }
  if (info.kind === 'door') {
    if (!isDoorOpenAt(timeOfDay.value, info.openTime, info.closeTime)) {
      const o = info.openTime != null ? formatTimeOfDay(info.openTime) : '?'
      const c = info.closeTime != null ? formatTimeOfDay(info.closeTime) : '?'
      showStatus(`${info.dest ?? '门'} 锁着（营业 ${o}–${c}）`)
      return
    }
    showStatus(`${info.label}（室内未加载 · Action 已对齐）`)
    return
  }
  if (info.kind === 'dropbox') {
    showStatus(`${info.label}（投递逻辑未做 · Action 已识别）`)
    return
  }
  showStatus(info.label)
}

function checkWarpEdge() {
  const tx = Math.floor(player.x / TILE)
  const ty = Math.floor(player.y / TILE)
  for (const w of mapWarps) {
    // Off-map edge markers (Beach y=-1, Forest x=120 / y=-1 / x=-1, …)
    if (w.y < 0 && ty <= 0 && tx === w.x && player.dir === 'up') {
      showStatus(`Warp → ${w.target} (${w.targetX},${w.targetY}) · 目标地图未加载`)
      player.y = 1.2 * TILE
      return
    }
    if (w.y >= mapH && ty >= mapH - 1 && tx === w.x && player.dir === 'down') {
      showStatus(`Warp → ${w.target} (${w.targetX},${w.targetY}) · 目标地图未加载`)
      player.y = (mapH - 1.2) * TILE
      return
    }
    if (w.x < 0 && tx <= 0 && ty === w.y && player.dir === 'left') {
      showStatus(`Warp → ${w.target} (${w.targetX},${w.targetY}) · 目标地图未加载`)
      player.x = 1.2 * TILE
      return
    }
    if (w.x >= mapW && tx >= mapW - 1 && ty === w.y && player.dir === 'right') {
      showStatus(`Warp → ${w.target} (${w.targetX},${w.targetY}) · 目标地图未加载`)
      player.x = (mapW - 1.2) * TILE
      return
    }
    if (w.x >= 0 && w.y >= 0 && w.x < mapW && w.y < mapH && w.x === tx && w.y === ty) {
      showStatus(`Warp → ${w.target} (${w.targetX},${w.targetY})`)
    }
  }
}

function respawnBeachSeagulls() {
  seagulls = []
  if (!isBeachScene) return
  seagulls = spawnBeachSeagulls(seagullEnvBase())
}

function applyBridgeFixedState(fixed: boolean) {
  if (!isBeachScene || !bridgeSnapshot) {
    bridgeFixed = fixed
    syncClockUi()
    return
  }
  if (fixed) applyBeachBridgeFixed(ground, buildingsLayer)
  else restoreBeachBridge(ground, buildingsLayer, bridgeSnapshot)
  bridgeFixed = fixed
  syncClockUi()
  lastCamX = -1
  lastCamY = -1
  lastAnimBucket = -1
}

function cycleSeason() {
  const i = SEASON_ORDER.indexOf(mapSeason)
  mapSeason = SEASON_ORDER[(i + 1) % SEASON_ORDER.length]
  syncBeachObjectSheet()
  respawnSeasonalForage()
  syncClockUi()
  lastCamX = -1
  lastCamY = -1
  lastAtmosBucket = -1
  lastAnimBucket = -1
}

function cycleDayOfMonth() {
  dayOfMonth = dayOfMonth >= 28 ? 1 : dayOfMonth + 1
  respawnSeasonalForage()
  syncClockUi()
  lastCamX = -1
  lastAtmosBucket = -1
  lastAnimBucket = -1
}

function cycleTimeOfDay() {
  const steps = [600, 900, 1200, 1500, 1800, 2000, 2200, 2400]
  const i = steps.findIndex((s) => s > timeOfDay.value)
  timeOfDay.value = i === -1 ? steps[0] : steps[i]
  syncClockUi()
  lastAtmosBucket = -1
}

function cycleWeather() {
  const order: WorldWeather[] = ['sun', 'rain', 'snow']
  const i = order.indexOf(weather.value)
  weather.value = order[(i + 1) % order.length]
  syncClockUi()
  lastAtmosBucket = -1
}

function onKeyDown(e: KeyboardEvent) {
  if (e.isComposing || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  // Native dialogs handle Escape and keep focus out of the map underneath.
  const shortcut = campus && (e.code === 'KeyM' || e.code === 'KeyJ') ? 'guide'
    : e.code === 'KeyV' ? 'scenes'
    : e.code === 'Escape' && !panel.value ? 'menu' : undefined
  if (shortcut) {
    e.preventDefault()
    if (e.repeat) return
    const favoritesKey = e.code === 'KeyJ'
    if (panel.value === shortcut && (!favoritesKey || guideTab.value === '收藏')) closePanel()
    else openPanel(shortcut, favoritesKey ? '收藏' : undefined)
    return
  }
  if (panel.value) return
  if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
  if (campus && ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(e.code)) {
    const zoom = e.code === 'Equal' || e.code === 'NumpadAdd'
    if (closeView.value !== zoom) toggleZoom()
    e.preventDefault()
    return
  }
  keys.add(e.code)
  // Shortcuts still use e.key (case-insensitive via code would also work)
  if (e.code === 'KeyT') {
    cycleTimeOfDay()
    e.preventDefault()
  }
  if (e.code === 'KeyR') {
    cycleWeather()
    e.preventDefault()
  }
  if (e.code === 'KeyY') {
    cycleSeason()
    e.preventDefault()
  }
  if (e.code === 'KeyN') {
    cycleDayOfMonth()
    e.preventDefault()
  }
  if (e.code === 'KeyB') {
    applyBridgeFixedState(!bridgeFixed)
    e.preventDefault()
  }
  if (e.code === 'KeyG') {
    if (isBeachScene) respawnBeachSeagulls()
    lastCamX = -1
    e.preventDefault()
  }
  if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyF')) {
    tryInteract()
    e.preventDefault()
  }
  if (
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown' ||
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight' ||
    e.code === 'Space'
  ) {
    e.preventDefault()
  }
}
function onKeyUp(e: KeyboardEvent) {
  keys.delete(e.code)
}

function onWindowBlur() {
  keys.clear()
  if (panel.value) return
  previousTile = ''
  autoWalking.value = false
  route = []
  player.moving = false
  player.running = false
}

/** Agent / playwright-cli hook for inspecting and driving the walk scene. */
function publishDebugApi() {
  ;(window as unknown as { __tjfsu?: unknown }).__tjfsu = {
    getState: () => ({
      timeOfDay: timeOfDay.value,
      weather: weather.value,
      mapKey: sceneKey.value,
      label: sceneLabel.value,
      player: { x: player.x, y: player.y },
      mapSize: { w: mapW, h: mapH },
      tile: TILE,
      zoom: ZOOM,
      view: { ...view.value },
      camera: { x: lastCamX, y: lastCamY },
      lights: mapLights.map((l) => ({ ...l })),
      activeLights: resolveActiveMapLights(mapLights, timeOfDay.value, weather.value, mapSeason).length,
      mapLightCount: mapLights.filter((l) => (l.context ?? 'MapLight') === 'MapLight').length,
      windowLightCount: mapLights.filter((l) => l.context === 'WindowLight').length,
      windowLightAlpha: windowLightFadeAlpha(timeOfDay.value, weather.value, mapSeason),
      dayTiles: dayTiles.length,
      nightTiles: nightTiles.length,
      placements: placements.length,
      structures: structures.map((s) => ({ ...s })),
      season: mapSeason,
      dayOfMonth,
      bridgeFixed,
      seagulls: seagulls.length,
      actions: mapActions.length,
      route: { steps: route.length, target: destination.value?.name, street: street.value },
      campusSpots: campus?.spots.map((s) => ({ ...s })),
      warps: mapWarps.length,
      forage: placements.length - basePlacements.length,
      music: mapMusic,
      waterColor: locationWaterColor(mapSeason, {
        locationKey: sceneKey.value || mapTileset,
        dayOfMonth,
      }),
    }),
    setTime: (t: number) => {
      timeOfDay.value = t
      syncClockUi()
      lastAtmosBucket = -1
    },
    setWeather: (w: WorldWeather) => {
      weather.value = w
      syncClockUi()
      lastAtmosBucket = -1
    },
    setSeason: (s: MapSeason) => {
      mapSeason = s
      syncBeachObjectSheet()
      respawnSeasonalForage()
      syncClockUi()
      lastCamX = -1
      lastAtmosBucket = -1
    },
    setDay: (d: number) => {
      dayOfMonth = Math.max(1, Math.min(28, d | 0))
      respawnSeasonalForage()
      syncClockUi()
      lastAtmosBucket = -1
    },
    setBridgeFixed: (v: boolean) => {
      applyBridgeFixedState(!!v)
    },
    respawnSeagulls: () => {
      respawnBeachSeagulls()
      lastCamX = -1
    },
    setPos: (x: number, y: number) => {
      // Accept tile coords (< map size) or world pixels.
      if (x >= 0 && x < mapW && y >= 0 && y < mapH) {
        player.x = (x + 0.5) * TILE
        player.y = (y + 0.5) * TILE
      } else {
        player.x = x
        player.y = y
      }
      lastCamX = -1
      lastCamY = -1
      lastAtmosBucket = -1
    },
  }
}

// Only external maps use the optional collection of tile and character sheets.
// The campus paths build their own surfaces and sprites without a server.
async function loadMapPack() {
  void listPlayableMaps().then((maps) => {
    playableMaps.value = [...campuses, ...maps.filter((m) => !isCampus(m.mapKey))]
  })
  const mapEntries = Object.entries(MAP_SHEETS) as [MapSheetKey, (typeof MAP_SHEETS)[MapSheetKey]][]
  const sheetEntries = Object.entries(SHEET_SRC) as [SheetKey, string][]
  await Promise.all([
    loadTilesetAnnotation('spring_beach'),
    loadTilesetAnnotation('spring_outdoors'),
    loadTilesetAnnotation('spring_outdoors2'),
    loadTilesetAnnotation('spring_outdoors_extra'),
    loadTilesetAnnotation('spring_shadows'),
  ])
  const loaded = await Promise.all([
    ...mapEntries.map(([, meta]) => loadImage(meta.src)),
    loadImage('/game/flooring.png'),
    loadImage('/game/hoeDirt.png'),
    loadImage('/game/hoeDirtSnow.png'),
    loadImage('/game/water_overlay.png'),
    loadImage('/game/rain.png?v=64x32'),
    loadImage('/game/snow.png'),
    loadImage('/game/lighting/sconceLight.png'),
    loadImage('/game/lighting/indoorWindowLight.png'),
    loadImage('/game/farmer/farmer_base.png'),
    loadImage('/game/farmer/pants.png'),
    loadImage('/game/farmer/shirts.png'),
    loadImage('/game/farmer/hairstyles.png'),
    loadImage('/game/shadow.png'),
    loadImage('/game/critters.png'),
    loadImage('/game/Cursors.png'),
    campus?.data ?? fetchGameMap(wantMap),
    ...sheetEntries.map(([, src]) => loadImage(src)),
  ])
  const maps: Partial<Record<MapSheetKey, HTMLImageElement>> = {}
  mapEntries.forEach(([key], i) => {
    maps[key] = loaded[i] as HTMLImageElement
  })
  assets.mapSheets = maps
  const mapCount = mapEntries.length
  assets.flooring = loaded[mapCount] as HTMLImageElement
  assets.hoeDirt = loaded[mapCount + 1] as HTMLImageElement
  assets.hoeDirtSnow = loaded[mapCount + 2] as HTMLImageElement
  assets.waterOverlay = loaded[mapCount + 3] as HTMLImageElement
  assets.rain = loaded[mapCount + 4] as HTMLImageElement
  assets.snow = loaded[mapCount + 5] as HTMLImageElement
  assets.lightTextures = {
    sconceLight: loaded[mapCount + 6] as HTMLImageElement,
    indoorWindowLight: loaded[mapCount + 7] as HTMLImageElement,
  }
  assets.farmerSheets = {
    base: loaded[mapCount + 8] as HTMLImageElement,
    pants: loaded[mapCount + 9] as HTMLImageElement,
    shirts: loaded[mapCount + 10] as HTMLImageElement,
    hair: loaded[mapCount + 11] as HTMLImageElement,
  }
  assets.player = loaded[mapCount + 8] as HTMLImageElement
  assets.shadow = loaded[mapCount + 12] as HTMLImageElement
  assets.critters = loaded[mapCount + 13] as HTMLImageElement
  assets.cursors = loaded[mapCount + 14] as HTMLImageElement
  const remote = loaded[mapCount + 15] as Awaited<ReturnType<typeof fetchGameMap>>
  const sheets: Partial<Record<SheetKey, HTMLImageElement>> = {}
  sheetEntries.forEach(([key], i) => {
    sheets[key] = loaded[mapCount + 16 + i] as HTMLImageElement
  })
  assets.sheets = sheets
  return remote
}

onMounted(async () => {
  measureDock()
  resizeView()
  sizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === stage.value) resizeView()
      if (entry.target === dock.value) measureDock()
    }
  })
  if (stage.value) sizeObserver.observe(stage.value)
  if (dock.value) sizeObserver.observe(dock.value)
  syncClockUi()
  publishDebugApi()
  try {
    const remote: Awaited<ReturnType<typeof fetchGameMap>> = campus && !pixelPack ? campus.data : await loadMapPack()
    if (remote && (remote.ground?.length || remote.tiles?.length)) {
      mapSeason = parseMapSeason(remote.season)
      await applyMapBundle(remote.bundle)
      applyRemoteMap(remote)
    } else {
      buildDefaultMap()
      syncBeachObjectSheet()
    }
    document.title = (sceneLabel.value || '校园漫游') + ' · 天津外国语大学'
    resizeView()
    ready.value = true
  } catch (e) {
    console.error('Failed to load walk scene', e)
    loadError.value = '地图加载失败，请刷新重试。'
    return
  }

  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d', { willReadFrequently: !!campus })
  if (!ctx) return
  ctx.imageSmoothingEnabled = false

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onWindowBlur)

  let last = performance.now()
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    // A resized canvas needs repainting even while a dialog suspends travel.
    if (!panel.value) advance(dt)
    if (!panel.value || lastCamX < 0) draw(ctx)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
})

onUnmounted(() => {
  sizeObserver?.disconnect()
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onWindowBlur)
  keys.clear()
})
</script>

<template>
  <main class="game-page pixel-walk">
    <section ref="stage" class="stage" :class="{ lifted: avoidPlayer && !pinBar }" aria-label="像素漫游">
      <p v-if="loadError" class="notice wood" role="alert">{{ loadError }}</p>
      <p v-else-if="!ready" class="notice wood" role="status">正在进入校园…</p>
      <canvas
        v-show="ready"
        ref="canvasRef"
        class="screen"
        :aria-label="sceneLabel"
        :width="view.w * canvasTile"
        :height="view.h * canvasTile"
        @click="clickGround"
      />
      <template v-if="ready">
        <PixelClock
          :season="seasonLabel" :day="dayLabel" :weather="weatherLabel" :clock="clockLabel"
          :time="timeOfDay" :count="stamps.length" :total="stops.length"
          @season="cycleSeason" @day="cycleDayOfMonth" @weather="cycleWeather" @time="cycleTimeOfDay"
          @stamps="openPanel('guide', '打卡')"
        />
        <div v-if="campus && (destination || (street && !nearby))" class="road-info wood">
          <template v-if="destination">
            <button aria-label="取消路线" @click="cancelRoute"><PixelIcon name="close" /></button>
            <b>去{{ destination.name }}</b>
            <span>{{ autoWalking ? '自动步行' : '自己走' }} · {{ street || '步道' }}</span>
            <strong>{{ direction }}</strong>
          </template>
          <template v-else>
            <b>{{ street }}</b>
            <span v-if="junction">{{ junction }}</span>
          </template>
        </div>
        <button v-if="campus && showMini" class="minimap wood" aria-label="展开小地图"
          aria-haspopup="dialog" @click="openPanel('guide')">
          <canvas ref="mini" width="180" height="180"></canvas>
          <span>▲ 北</span>
        </button>
      </template>

      <div class="walk-dock" :style="{ visibility: ready ? undefined : 'hidden' }"
        :class="{ faded: avoidPlayer && pinBar }">
        <p v-if="statusMsg" class="status note" role="status">{{ statusMsg }}</p>
        <div ref="dock" class="toolbelt wood" role="group" aria-label="漫游快捷栏">
          <template v-if="campus">
            <button class="guide-btn" title="校园导览 (M)" aria-label="打开校园导览" aria-keyshortcuts="M"
              aria-haspopup="dialog" @click="openPanel('guide')">
              <PixelIcon name="guide" />导览
            </button>
            <button class="favorites-btn" title="收藏地点 (J)" aria-keyshortcuts="J" aria-haspopup="dialog"
              @click="openPanel('guide', '收藏')">
              <PixelIcon name="book" />收藏
            </button>
          </template>
          <button v-if="destination" title="取消步行导航 (E)" @click="cancelRoute">
            <PixelIcon name="stop" />停止
          </button>
          <button v-else :class="{ action: nearby }" :title="(actionLabel || '互动') + ' (E)'"
            :aria-label="actionLabel || '互动'" aria-keyshortcuts="E" @click="tryInteract">
            <PixelIcon :name="canStamp ? 'stamp' : 'talk'" />
            {{ nearby?.destination ? '乘车' : canStamp ? '打卡' : '互动' }}
            <span v-if="nearby" v-show="!statusMsg" class="action-hint note">
              <kbd>E</kbd>{{ actionLabel }}
            </span>
          </button>
          <button v-if="campus" class="zoom-control" :title="closeView ? '拉远视角 (−)' : '拉近视角 (+)'"
            :aria-label="closeView ? '拉远视角' : '拉近视角'" @click="toggleZoom">
            <PixelIcon :name="closeView ? 'far' : 'zoom'" />{{ closeView ? '拉远' : '拉近' }}
          </button>
          <button class="scenes-btn" title="切换场景 (V)" aria-keyshortcuts="V" aria-haspopup="dialog"
            @click="openPanel('scenes')">
            <PixelIcon name="scenes" />场景
          </button>
          <button class="menu-toggle" title="漫游菜单 (Esc)" aria-keyshortcuts="Escape" aria-haspopup="dialog"
            @click="openPanel('menu')">
            <PixelIcon name="pack" />菜单
          </button>
        </div>
      </div>
    </section>

    <CampusGuide
      v-if="campus && panel === 'guide' && art"
      :key="guideTab" :campus="campus" :image="art.overview" :start="playerTile()"
      :stamps="stamps" :favorites="favorites" :initial-tab="guideTab" :target="destination"
      @close="closePanel" @favorite="toggleFavorite" @travel="goTo" @start-at="startAt"
    />
    <WalkMenu v-else-if="panel === 'menu' || panel === 'scenes'"
      :panel="panel" :campus="!!campus" :places="playableMaps" :current="currentMapKey"
      :links="{ cartoon: tourLink(false), real: tourLink(true) }"
      :location="nearby?.name || street" :bridge="isBeachMapKey(sceneKey) ? bridgeLabel : ''"
      v-model:mini="showMini" v-model:pinned="pinBar"
      @switch="switchPlayMap" @close="closePanel" />
  </main>
</template>
