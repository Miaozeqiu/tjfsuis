import { assetUrl } from './assetUrl'

/**
 * Curated terrain brushes + placeable objects from Stardew source art.
 * Sheets live under /game/ (synced from Maps/ / TerrainFeatures/ / TileSheets/).
 */

import { cellHasTag, getCachedAnnotation, type TileAnnoTag } from './tilesetAnnotations'

export {
  SEASON_WATER_COLOR,
  seasonWaterColor,
  locationWaterColor,
  BEACH_GREEN_TIDE_COLOR,
  sharedWaterAnim,
  drawVanillaWaterTile,
} from '@shared/worldWater'

export const GROUND_GRASS = 0
export const GROUND_LAND_LEGACY = 1
export const GROUND_WATER = 2
export const GROUND_BORDER = 3
/** TerrainFeatures/hoeDirt — neighbor autotile like HoeDirt.cs */
export const GROUND_HOE_DIRT = 4
export const GROUND_FLOOR_BASE = 20
/** Single-cell map fills: ground id = 40 + index */
export const GROUND_OUTDOOR_BASE = 40

/** Maps/ tilesheets used by static ground brushes (and base grass/water/border). */
export type MapSheetKey =
  | 'spring_outdoors'
  | 'summer_outdoors'
  | 'fall_outdoors'
  | 'winter_outdoors'
  | 'spring_outdoors2'
  | 'summer_outdoors2'
  | 'fall_outdoors2'
  | 'winter_outdoors2'
  | 'spring_outdoors_extra'
  | 'summer_outdoors_extra'
  | 'fall_outdoors_extra'
  | 'winter_outdoors_extra'
  | 'spring_beach'
  | 'summer_beach'
  | 'fall_beach'
  | 'winter_beach'
  | 'spring_shadows'
  | 'summer_shadows'
  | 'fall_shadows'
  | 'winter_shadows'
  | 'spring_waterfalls'
  | 'summer_waterfalls'
  | 'fall_waterfalls'
  | 'winter_waterfalls'
  | 'spring_island'
  | 'summer_island'
  | 'fall_island'
  | 'winter_island'
  | 'desert'

export type MapSheetMeta = {
  key: MapSheetKey
  label: string
  src: string
  cols: number
  rows: number
}

export const MAP_SHEETS: Record<MapSheetKey, MapSheetMeta> = {
  spring_outdoors: {
    key: 'spring_outdoors',
    label: '春季户外',
    src: '/game/maps/spring_outdoors.png',
    cols: 25,
    rows: 79,
  },
  summer_outdoors: {
    key: 'summer_outdoors',
    label: '夏季户外',
    src: '/game/maps/summer_outdoors.png',
    cols: 25,
    rows: 79,
  },
  fall_outdoors: {
    key: 'fall_outdoors',
    label: '秋季户外',
    src: '/game/maps/fall_outdoors.png',
    cols: 25,
    rows: 79,
  },
  winter_outdoors: {
    key: 'winter_outdoors',
    label: '冬季户外',
    src: '/game/maps/winter_outdoors.png',
    cols: 25,
    rows: 79,
  },
  spring_outdoors2: {
    key: 'spring_outdoors2',
    label: '春季温泉森林整表',
    src: '/game/maps/spring_outdoors2.png',
    cols: 16,
    rows: 70,
  },
  summer_outdoors2: {
    key: 'summer_outdoors2',
    label: '夏季温泉森林整表',
    src: '/game/maps/summer_outdoors2.png',
    cols: 16,
    rows: 70,
  },
  fall_outdoors2: {
    key: 'fall_outdoors2',
    label: '秋季温泉森林整表',
    src: '/game/maps/fall_outdoors2.png',
    cols: 16,
    rows: 70,
  },
  winter_outdoors2: {
    key: 'winter_outdoors2',
    label: '冬季温泉森林整表',
    src: '/game/maps/winter_outdoors2.png',
    cols: 16,
    rows: 70,
  },
  spring_outdoors_extra: {
    key: 'spring_outdoors_extra',
    label: '春季户外扩展',
    src: '/game/maps/spring_outdoors_extra.png',
    cols: 8,
    rows: 8,
  },
  summer_outdoors_extra: {
    key: 'summer_outdoors_extra',
    label: '夏季户外扩展',
    src: '/game/maps/summer_outdoors_extra.png',
    cols: 8,
    rows: 8,
  },
  fall_outdoors_extra: {
    key: 'fall_outdoors_extra',
    label: '秋季户外扩展',
    src: '/game/maps/fall_outdoors_extra.png',
    cols: 8,
    rows: 8,
  },
  winter_outdoors_extra: {
    key: 'winter_outdoors_extra',
    label: '冬季户外扩展',
    src: '/game/maps/winter_outdoors_extra.png',
    cols: 8,
    rows: 8,
  },
  spring_beach: {
    key: 'spring_beach',
    label: '春季海滩',
    src: '/game/maps/spring_beach.png',
    cols: 17,
    rows: 31,
  },
  summer_beach: {
    key: 'summer_beach',
    label: '夏季海滩',
    src: '/game/maps/summer_beach.png',
    cols: 17,
    rows: 31,
  },
  fall_beach: {
    key: 'fall_beach',
    label: '秋季海滩',
    src: '/game/maps/fall_beach.png',
    cols: 17,
    rows: 31,
  },
  winter_beach: {
    key: 'winter_beach',
    label: '冬季海滩',
    src: '/game/maps/winter_beach.png',
    cols: 17,
    rows: 31,
  },
  spring_shadows: {
    key: 'spring_shadows',
    label: '春季阴影',
    src: '/game/maps/spring_shadows.png',
    cols: 19,
    rows: 25,
  },
  summer_shadows: {
    key: 'summer_shadows',
    label: '夏季阴影',
    src: '/game/maps/summer_shadows.png',
    cols: 19,
    rows: 25,
  },
  fall_shadows: {
    key: 'fall_shadows',
    label: '秋季阴影',
    src: '/game/maps/fall_shadows.png',
    cols: 19,
    rows: 25,
  },
  winter_shadows: {
    key: 'winter_shadows',
    label: '冬季阴影',
    src: '/game/maps/winter_shadows.png',
    cols: 19,
    rows: 25,
  },
  spring_waterfalls: {
    key: 'spring_waterfalls',
    label: '春季瀑布',
    src: '/game/maps/spring_waterfalls.png',
    cols: 36,
    rows: 25,
  },
  summer_waterfalls: {
    key: 'summer_waterfalls',
    label: '夏季瀑布',
    src: '/game/maps/summer_waterfalls.png',
    cols: 36,
    rows: 25,
  },
  fall_waterfalls: {
    key: 'fall_waterfalls',
    label: '秋季瀑布',
    src: '/game/maps/fall_waterfalls.png',
    cols: 36,
    rows: 25,
  },
  winter_waterfalls: {
    key: 'winter_waterfalls',
    label: '冬季瀑布',
    src: '/game/maps/winter_waterfalls.png',
    cols: 36,
    rows: 25,
  },
  spring_island: {
    key: 'spring_island',
    label: '春季海岛',
    src: '/game/maps/spring_island.png',
    cols: 32,
    rows: 40,
  },
  summer_island: {
    key: 'summer_island',
    label: '夏季海岛',
    src: '/game/maps/summer_island.png',
    cols: 32,
    rows: 40,
  },
  fall_island: {
    key: 'fall_island',
    label: '秋季海岛',
    src: '/game/maps/fall_island.png',
    cols: 32,
    rows: 40,
  },
  winter_island: {
    key: 'winter_island',
    label: '冬季海岛',
    src: '/game/maps/winter_island.png',
    cols: 32,
    rows: 40,
  },
  desert: {
    key: 'desert',
    label: '沙漠',
    src: '/game/maps/desert.png',
    cols: 16,
    rows: 23,
  },
}

/** Sheet used for ground ids 0 / 2 / 3 (草地 / 水塘 / 边界). */
export const BASE_MAP_SHEET: MapSheetKey = 'spring_outdoors'

export type OutdoorFillBrush = {
  index: number
  label: string
  sheet: MapSheetKey
  col: number
  row: number
}

/** Shared outdoors tile coords (same layout across seasons). First 15 keep stable ground ids. */
const OUTDOORS_FILL_TILES: { label: string; col: number; row: number }[] = [
  { label: '深草', col: 0, row: 16 },
  { label: '深绿草', col: 5, row: 15 },
  { label: '亮草', col: 0, row: 11 },
  { label: '实心泥土', col: 1, row: 9 },
  { label: '浅色泥土', col: 1, row: 7 },
  { label: '碎石泥土', col: 6, row: 9 },
  { label: '沙地', col: 21, row: 18 },
  { label: '沙地 B', col: 22, row: 18 },
  { label: '岩石地', col: 18, row: 18 },
  { label: '岩石地 B', col: 19, row: 18 },
  { label: '石砌', col: 2, row: 18 },
  { label: '石拱', col: 2, row: 19 },
  { label: '深水', col: 10, row: 13 },
  { label: '木梁沙地', col: 5, row: 18 },
  { label: '沙径', col: 6, row: 19 },
]

/** Extra outdoors terrain (edges / variants) — no props/buildings. */
const OUTDOORS_TERRAIN_EXTRA: { label: string; col: number; row: number }[] = [
  { label: '斑驳草', col: 0, row: 12 },
  { label: '斑驳草 B', col: 1, row: 12 },
  { label: '草变体', col: 1, row: 11 },
  { label: '泥土上', col: 1, row: 6 },
  { label: '泥土下', col: 1, row: 10 },
  { label: '泥土左', col: 0, row: 7 },
  { label: '泥土右', col: 2, row: 7 },
  { label: '泥土左上', col: 0, row: 6 },
  { label: '泥土右上', col: 2, row: 6 },
  { label: '泥土左下', col: 0, row: 10 },
  { label: '泥土右下', col: 2, row: 10 },
  { label: '泥土中', col: 1, row: 8 },
  { label: '浅坑', col: 3, row: 6 },
  { label: '水', col: 8, row: 13 },
  { label: '水上', col: 8, row: 12 },
  { label: '水下', col: 8, row: 14 },
  { label: '水左', col: 7, row: 13 },
  { label: '水右', col: 9, row: 13 },
  { label: '石砌 B', col: 3, row: 18 },
  { label: '石砌 C', col: 1, row: 18 },
  { label: '沙地 C', col: 23, row: 18 },
  { label: '木板', col: 14, row: 4 },
  { label: '木板 B', col: 15, row: 4 },
]

const BEACH_FILL_TILES: { label: string; col: number; row: number }[] = [
  { label: '主沙滩', col: 8, row: 2 },
  { label: '沙滩', col: 7, row: 1 },
  { label: '沙滩 B', col: 1, row: 5 },
  { label: '细沙', col: 8, row: 1 },
  { label: '海星沙', col: 9, row: 1 },
  { label: '岩滩', col: 10, row: 4 },
  { label: '石滩', col: 12, row: 4 },
  { label: '岸草', col: 13, row: 1 },
  { label: '木板', col: 9, row: 17 },
]

const BEACH_TERRAIN_EXTRA: { label: string; col: number; row: number }[] = [
  // more sand fills
  { label: '沙心 B', col: 6, row: 1 },
  { label: '沙心 C', col: 2, row: 5 },
  { label: '沙心 D', col: 5, row: 1 },
  { label: '沙心 E', col: 10, row: 1 },
  { label: '沙心 F', col: 11, row: 1 },
  { label: '沙滩 D', col: 3, row: 1 },
  // water fills
  { label: '深水浪', col: 7, row: 0 },
  { label: '深水浪 B', col: 8, row: 0 },
  { label: '浅海水', col: 0, row: 1 },
  { label: '清水', col: 7, row: 5 },
  { label: '清水 B', col: 8, row: 5 },
  { label: '清水 C', col: 7, row: 6 },
  { label: '清水 D', col: 8, row: 6 },
  { label: '清水 E', col: 4, row: 5 },
  // sand ↔ water (opaque stipple / shallows)
  { label: '浅滩', col: 1, row: 2 },
  { label: '浅滩 B', col: 2, row: 2 },
  { label: '浅滩 C', col: 3, row: 2 },
  { label: '沙水渐变', col: 5, row: 6 },
  { label: '沙水渐变 B', col: 6, row: 6 },
  { label: '沙水渐变 C', col: 5, row: 7 },
  { label: '沙水渐变 D', col: 6, row: 7 },
  // sand ↔ water foam shore (drawn over sand underlay)
  { label: '浪边上', col: 5, row: 8 },
  { label: '浪边上 B', col: 6, row: 8 },
  { label: '浪边上 C', col: 7, row: 8 },
  { label: '浪边上 D', col: 8, row: 8 },
  { label: '浪边上 E', col: 9, row: 8 },
  { label: '浪边上 F', col: 10, row: 8 },
  { label: '浪边上 G', col: 11, row: 8 },
  { label: '浪边中', col: 5, row: 9 },
  { label: '浪边中 B', col: 6, row: 9 },
  { label: '浪边中 C', col: 7, row: 9 },
  { label: '浪边中 D', col: 8, row: 9 },
  { label: '浪边中 E', col: 9, row: 9 },
  { label: '浪边中 F', col: 10, row: 9 },
  { label: '浪边中 G', col: 11, row: 9 },
  { label: '浪边下', col: 5, row: 10 },
  { label: '浪边下 B', col: 6, row: 10 },
  { label: '浪边下 C', col: 7, row: 10 },
  { label: '浪边下 D', col: 8, row: 10 },
  { label: '浪边下 E', col: 9, row: 10 },
  { label: '浪边下 F', col: 10, row: 10 },
  { label: '浪边下 G', col: 11, row: 10 },
  // sand ↔ rock / cobble path
  { label: '沙岩上', col: 5, row: 2 },
  { label: '沙岩上 B', col: 6, row: 2 },
  { label: '沙岩角', col: 4, row: 3 },
  { label: '沙岩中', col: 5, row: 3 },
  { label: '沙岩边', col: 6, row: 3 },
  { label: '沙岩边 B', col: 4, row: 4 },
  { label: '沙岩下', col: 5, row: 4 },
  { label: '沙岩边 C', col: 6, row: 4 },
  // rock pool rim (sand/rock ↔ water) — tide-pool edges
  { label: '岩池上', col: 9, row: 3 },
  { label: '岩池上 B', col: 10, row: 3 },
  { label: '岩池上 C', col: 11, row: 3 },
  { label: '岩池中', col: 9, row: 4 },
  { label: '岩池中 B', col: 11, row: 4 },
  { label: '岩池下', col: 9, row: 5 },
  { label: '岩池下 B', col: 10, row: 5 },
  { label: '岩池下 C', col: 11, row: 5 },
  { label: '岩池底', col: 9, row: 6 },
  { label: '岩池底 B', col: 10, row: 6 },
  { label: '岩池底 C', col: 11, row: 6 },
  { label: '岩池水', col: 10, row: 7 },
  { label: '岩池草水', col: 11, row: 7 },
  // pebbles / rock feet on sand
  { label: '沙石', col: 12, row: 1 },
  { label: '沙石 B', col: 12, row: 2 },
  { label: '石滩 B', col: 12, row: 3 },
  { label: '岩脚', col: 13, row: 7 },
  { label: '岩脚 B', col: 14, row: 7 },
  { label: '岩石', col: 15, row: 8 },
  { label: '岩石 B', col: 16, row: 3 },
  // wet sand
  { label: '湿沙', col: 14, row: 7 },
  { label: '湿沙 B', col: 13, row: 6 },
  { label: '湿沙 C', col: 14, row: 6 },
  // dock planks
  { label: '木板 A', col: 8, row: 17 },
  { label: '木板 C', col: 10, row: 17 },
  // --- from Beach.tmx Back (spring_beach) scan — terrain only ---
  // sand fills used on vanilla Beach
  { label: '卵石沙', col: 1, row: 1 },
  { label: '疏草沙', col: 2, row: 1 },
  { label: '沙滩 E', col: 4, row: 1 },
  { label: '沙滩 F', col: 7, row: 2 },
  { label: '沙纹', col: 9, row: 2 },
  { label: '沙纹 B', col: 10, row: 2 },
  { label: '沙纹 C', col: 11, row: 2 },
  { label: '沙块', col: 0, row: 3 },
  { label: '沙块 B', col: 1, row: 3 },
  { label: '沙块 C', col: 2, row: 3 },
  { label: '沙块 D', col: 3, row: 3 },
  { label: '沙块 E', col: 7, row: 3 },
  { label: '沙块 F', col: 8, row: 3 },
  { label: '沙块 G', col: 0, row: 4 },
  { label: '沙块 H', col: 1, row: 4 },
  { label: '沙块 I', col: 2, row: 4 },
  { label: '沙块 J', col: 3, row: 4 },
  { label: '沙块 K', col: 0, row: 5 },
  { label: '沙块 L', col: 3, row: 5 },
  { label: '暗沙', col: 13, row: 5 },
  { label: '暗沙 B', col: 14, row: 5 },
  { label: '暗沙 C', col: 15, row: 7 },
  { label: '暗沙 D', col: 16, row: 7 },
  { label: '丘沙', col: 15, row: 9 },
  // ocean / clear water fills
  { label: '海水', col: 7, row: 4 },
  { label: '清水 F', col: 5, row: 5 },
  { label: '清水 G', col: 6, row: 5 },
  { label: '清水 H', col: 7, row: 7 },
  { label: '岩水', col: 12, row: 7 },
  { label: '岩水 B', col: 12, row: 8 },
  { label: '岩水 C', col: 12, row: 9 },
  { label: '桥下清水', col: 11, row: 19 },
  { label: '桥下清水 B', col: 12, row: 19 },
  { label: '桥下清水 C', col: 13, row: 19 },
  { label: '桥下水', col: 16, row: 19 },
  { label: '桥下水 B', col: 16, row: 21 },
  { label: '码头水', col: 15, row: 24 },
  { label: '码头水 B', col: 16, row: 24 },
  { label: '码头水 C', col: 15, row: 25 },
  { label: '码头水 D', col: 16, row: 25 },
  { label: '码头水 E', col: 16, row: 26 },
  { label: '码头水 F', col: 16, row: 27 },
  // foam water strips — rare Back tiles in Beach.tmx (not Buildings 浪花)
  { label: '浪条', col: 12, row: 13 },
  { label: '浪条 B', col: 13, row: 13 },
  { label: '浪条 C', col: 14, row: 13 },
  { label: '浪条 D', col: 12, row: 14 },
  { label: '浪条 E', col: 13, row: 14 },
  { label: '浪条 F', col: 14, row: 14 },
  // shore grass
  { label: '岸草 B', col: 13, row: 4 },
  { label: '岸草 C', col: 14, row: 4 },
  { label: '岸草 D', col: 15, row: 5 },
  { label: '岸草 E', col: 16, row: 5 },
  { label: '岸草 F', col: 15, row: 6 },
  { label: '岸草 G', col: 16, row: 6 },
  // cliff / stone bank
  { label: '沙石崖', col: 15, row: 11 },
  { label: '石崖', col: 15, row: 12 },
  { label: '石崖 B', col: 16, row: 12 },
  { label: '石崖 C', col: 15, row: 13 },
  { label: '石崖 D', col: 16, row: 13 },
  { label: '岩边', col: 15, row: 10 },
  { label: '岩边 B', col: 16, row: 10 },
  { label: '岩边 C', col: 16, row: 8 },
  { label: '岩边 D', col: 16, row: 9 },
  { label: '深水岩', col: 16, row: 11 },
  // pier / dock wood (Back)
  { label: '木板 D', col: 11, row: 17 },
  { label: '木板 E', col: 13, row: 17 },
  { label: '码头木', col: 11, row: 24 },
  { label: '码头木 B', col: 12, row: 24 },
  { label: '码头木 C', col: 13, row: 24 },
  { label: '码头木 D', col: 11, row: 26 },
  { label: '码头木 E', col: 12, row: 26 },
  { label: '码头木 F', col: 13, row: 26 },
  { label: '码头木 G', col: 11, row: 27 },
  { label: '码头木 H', col: 12, row: 27 },
  { label: '码头木 I', col: 13, row: 27 },
  { label: '码头木 J', col: 11, row: 28 },
  { label: '码头木 K', col: 12, row: 28 },
  { label: '码头木 L', col: 13, row: 28 },
  { label: '码头木 M', col: 15, row: 28 },
  { label: '码头木 N', col: 11, row: 29 },
  { label: '码头木 O', col: 12, row: 29 },
  { label: '码头木 P', col: 13, row: 29 },
  { label: '码头木 Q', col: 15, row: 29 },
  // --- Beach.tmx Front / AlwaysFront props (trees, foliage, house bits) ---
  { label: '树冠', col: 0, row: 12 },
  { label: '树冠 B', col: 1, row: 12 },
  { label: '树冠 C', col: 2, row: 12 },
  { label: '树冠 D', col: 3, row: 12 },
  { label: '树冠 E', col: 4, row: 12 },
  { label: '树干', col: 0, row: 13 },
  { label: '树干 B', col: 1, row: 13 },
  { label: '树干 C', col: 2, row: 13 },
  { label: '树干 D', col: 3, row: 13 },
  { label: '树干 E', col: 4, row: 13 },
  { label: '树干 F', col: 0, row: 14 },
  { label: '树干 G', col: 1, row: 14 },
  { label: '树干 H', col: 2, row: 14 },
  { label: '树干 I', col: 3, row: 14 },
  { label: '树干 J', col: 4, row: 14 },
  { label: '树根', col: 0, row: 15 },
  { label: '树根 B', col: 1, row: 15 },
  { label: '树根 C', col: 2, row: 15 },
  { label: '树根 D', col: 3, row: 15 },
  { label: '树根 E', col: 4, row: 15 },
  { label: '叶缘', col: 14, row: 1 },
  { label: '叶缘 B', col: 13, row: 2 },
  { label: '叶缘 C', col: 14, row: 2 },
  { label: '叶缘 D', col: 13, row: 3 },
  { label: '叶缘 E', col: 14, row: 3 },
  { label: '棕榈叶', col: 13, row: 8 },
  { label: '棕榈叶 B', col: 12, row: 10 },
  { label: '棕榈叶 C', col: 12, row: 11 },
  { label: '棕榈叶 D', col: 13, row: 11 },
  { label: '棕榈叶 E', col: 12, row: 12 },
  { label: '棕榈叶 F', col: 13, row: 12 },
  { label: '屋檐', col: 1, row: 21 },
  { label: '屋檐 B', col: 2, row: 21 },
  { label: '屋檐 C', col: 3, row: 21 },
  { label: '屋檐 D', col: 4, row: 21 },
  { label: '屋檐 E', col: 5, row: 21 },
  { label: '屋檐 F', col: 6, row: 21 },
  { label: '屋檐 G', col: 7, row: 21 },
  { label: '屋檐 H', col: 8, row: 21 },
  { label: '屋檐 I', col: 9, row: 21 },
  { label: '屋檐 J', col: 10, row: 21 },
  { label: '屋檐 K', col: 12, row: 21 },
  { label: '屋顶', col: 1, row: 22 },
  { label: '屋顶 B', col: 2, row: 22 },
  { label: '屋顶 C', col: 3, row: 22 },
  { label: '屋顶 D', col: 4, row: 22 },
  { label: '屋顶 E', col: 5, row: 22 },
  { label: '屋顶 F', col: 6, row: 22 },
  { label: '屋顶 G', col: 7, row: 22 },
  { label: '屋顶 H', col: 8, row: 22 },
  { label: '屋顶 I', col: 9, row: 22 },
  { label: '烟囱', col: 4, row: 23 },
  { label: '烟囱 B', col: 5, row: 23 },
  { label: '烟囱 C', col: 6, row: 23 },
  { label: '烟囱 D', col: 7, row: 23 },
  { label: '烟囱 E', col: 8, row: 23 },
  { label: '烟囱 F', col: 9, row: 23 },
  { label: '房顶沿', col: 4, row: 24 },
  { label: '房顶沿 B', col: 5, row: 24 },
  { label: '房顶沿 C', col: 6, row: 24 },
  { label: '房顶沿 D', col: 7, row: 24 },
  { label: '房顶沿 E', col: 8, row: 24 },
  { label: '房顶沿 F', col: 9, row: 24 },
  { label: '房顶沿 G', col: 4, row: 25 },
  { label: '房顶沿 H', col: 5, row: 25 },
  { label: '房顶沿 I', col: 6, row: 25 },
  { label: '房顶沿 J', col: 7, row: 25 },
  { label: '房顶沿 K', col: 8, row: 25 },
  { label: '房顶沿 L', col: 9, row: 25 },
  { label: '房顶沿 M', col: 4, row: 26 },
  { label: '房顶沿 N', col: 5, row: 26 },
  { label: '房顶沿 O', col: 6, row: 26 },
  { label: '房顶沿 P', col: 7, row: 26 },
  { label: '房顶沿 Q', col: 8, row: 26 },
  { label: '房顶沿 R', col: 9, row: 26 },
  { label: '屋脊', col: 8, row: 27 },
  { label: '屋脊 B', col: 9, row: 27 },
  { label: '屋脊 C', col: 9, row: 28 },
  // Buildings props often painted on Front too
  { label: '原木堆', col: 0, row: 6 },
  { label: '原木堆 B', col: 1, row: 6 },
  { label: '原木堆 C', col: 2, row: 6 },
  { label: '原木堆 D', col: 3, row: 6 },
  { label: '原木堆 E', col: 4, row: 6 },
  { label: '原木堆 F', col: 0, row: 7 },
  { label: '原木堆 G', col: 1, row: 7 },
  { label: '原木堆 H', col: 2, row: 7 },
  { label: '原木堆 I', col: 3, row: 7 },
  { label: '原木堆 J', col: 4, row: 7 },
]

const DESERT_FILL_TILES: { label: string; col: number; row: number }[] = [
  { label: '沙漠沙', col: 1, row: 1 },
  { label: '浅沙', col: 4, row: 4 },
  { label: '浅沙 B', col: 1, row: 4 },
  { label: '深沙', col: 3, row: 2 },
  { label: '坑沙', col: 3, row: 4 },
  { label: '暗岩', col: 14, row: 10 },
  { label: '深紫地', col: 14, row: 15 },
  { label: '粗砂地', col: 5, row: 8 },
]

const DESERT_TERRAIN_EXTRA: { label: string; col: number; row: number }[] = [
  { label: '沙左边', col: 0, row: 1 },
  { label: '沙下边', col: 1, row: 2 },
  { label: '沙边', col: 2, row: 4 },
  { label: '沙 C', col: 2, row: 1 },
  { label: '沙 D', col: 4, row: 1 },
  { label: '沙 E', col: 5, row: 1 },
  { label: '坑角', col: 6, row: 5 },
  { label: '岩线', col: 13, row: 10 },
  { label: '岩点', col: 14, row: 12 },
]

function packFills(
  startIndex: number,
  sheet: MapSheetKey,
  tiles: { label: string; col: number; row: number }[],
): OutdoorFillBrush[] {
  return tiles.map((t, i) => ({
    index: startIndex + i,
    label: t.label,
    sheet,
    col: t.col,
    row: t.row,
  }))
}

/**
 * Admin drawing tools: static tiles from Maps/* sheets, grouped by tilesheet.
 * Indices 0–14 keep the original spring_outdoors catalog (backward compatible).
 * (Grass / water / border also have dedicated ground ids 0/2/3.)
 */
export const OUTDOOR_FILLS: OutdoorFillBrush[] = [
  ...packFills(0, 'spring_outdoors', OUTDOORS_FILL_TILES),
  ...packFills(15, 'summer_outdoors', OUTDOORS_FILL_TILES),
  ...packFills(30, 'fall_outdoors', OUTDOORS_FILL_TILES),
  ...packFills(45, 'winter_outdoors', OUTDOORS_FILL_TILES),
  ...packFills(60, 'spring_beach', BEACH_FILL_TILES),
  ...packFills(68, 'summer_beach', BEACH_FILL_TILES),
  ...packFills(76, 'fall_beach', BEACH_FILL_TILES),
  ...packFills(84, 'winter_beach', BEACH_FILL_TILES),
  ...packFills(92, 'desert', DESERT_FILL_TILES),
  // Terrain-only extras (no sheet objects/props) — spring canonical; season remaps on draw.
  ...packFills(100, 'spring_outdoors', OUTDOORS_TERRAIN_EXTRA),
  ...packFills(100 + OUTDOORS_TERRAIN_EXTRA.length, 'spring_beach', BEACH_TERRAIN_EXTRA),
  ...packFills(
    100 + OUTDOORS_TERRAIN_EXTRA.length + BEACH_TERRAIN_EXTRA.length,
    'desert',
    DESERT_TERRAIN_EXTRA,
  ),
]

/**
 * Ground id packing:
 * - index 0–14 → 40–54 (original spring fills)
 * - index 15+ → 70+ (skip 60–69 legacy outdoors-blob → gravel migration)
 */
export const GROUND_OUTDOOR_EXT_BASE = 70
const OUTDOOR_LEGACY_COUNT = 15

export const GROUND_OUTDOOR_MAX =
  GROUND_OUTDOOR_EXT_BASE + Math.max(0, OUTDOOR_FILLS.length - OUTDOOR_LEGACY_COUNT) - 1

export type MapSeason = 'spring' | 'summer' | 'fall' | 'winter'

export const MAP_SEASONS: { id: MapSeason; label: string }[] = [
  { id: 'spring', label: '春' },
  { id: 'summer', label: '夏' },
  { id: 'fall', label: '秋' },
  { id: 'winter', label: '冬' },
]

export const DEFAULT_MAP_SEASON: MapSeason = 'spring'

export function parseMapSeason(v: unknown): MapSeason {
  if (v === 'spring' || v === 'summer' || v === 'fall' || v === 'winter') return v
  return DEFAULT_MAP_SEASON
}

/** Scene tileset binding — one map uses one primary sheet family. */
export type TilesetKey = 'outdoors' | 'beach' | 'desert'

export const TILESET_OPTIONS: { id: TilesetKey; label: string; sheet: MapSheetKey }[] = [
  { id: 'outdoors', label: '户外 outdoors', sheet: 'spring_outdoors' },
  { id: 'beach', label: '海滩 beach', sheet: 'spring_beach' },
  { id: 'desert', label: '沙漠 desert', sheet: 'desert' },
]

export function parseTilesetKey(v: unknown): TilesetKey {
  if (v === 'outdoors' || v === 'beach' || v === 'desert') return v
  return 'outdoors'
}

export function baseSheetForTileset(tileset: TilesetKey, season: MapSeason): MapSheetKey {
  if (tileset === 'desert') return 'desert'
  if (tileset === 'beach') return `${season}_beach` as MapSheetKey
  return `${season}_outdoors` as MapSheetKey
}

/** Paint palette: one outdoors + one beach + desert; season remaps sheets at draw time. */
export const OUTDOOR_FILL_GROUPS: { sheet: MapSheetKey; label: string; fills: OutdoorFillBrush[]; tileset: TilesetKey }[] = [
  {
    sheet: 'spring_outdoors',
    label: '户外地表',
    tileset: 'outdoors',
    fills: OUTDOOR_FILLS.filter((b) => b.sheet === 'spring_outdoors'),
  },
  {
    sheet: 'spring_beach',
    label: '海滩',
    tileset: 'beach',
    fills: OUTDOOR_FILLS.filter((b) => b.sheet === 'spring_beach'),
  },
  {
    sheet: 'desert',
    label: '沙漠',
    tileset: 'desert',
    fills: OUTDOOR_FILLS.filter((b) => b.sheet === 'desert'),
  },
]

export function fillGroupsForTileset(tileset: TilesetKey) {
  return OUTDOOR_FILL_GROUPS.filter((g) => g.tileset === tileset)
}

/** Remap a stored brush sheet to the map's current season (desert unchanged). */
export function resolveSheetForSeason(sheet: MapSheetKey, season: MapSeason): MapSheetKey {
  if (sheet === 'desert') return 'desert'
  if (sheet.endsWith('_outdoors_extra')) return `${season}_outdoors_extra` as MapSheetKey
  if (sheet.endsWith('_outdoors2')) return `${season}_outdoors2` as MapSheetKey
  if (sheet.endsWith('_outdoors')) return `${season}_outdoors` as MapSheetKey
  if (sheet.endsWith('_beach')) return `${season}_beach` as MapSheetKey
  if (sheet.endsWith('_shadows')) return `${season}_shadows` as MapSheetKey
  if (sheet.endsWith('_waterfalls')) return `${season}_waterfalls` as MapSheetKey
  if (sheet.endsWith('_island')) return `${season}_island` as MapSheetKey
  return sheet
}

export function baseOutdoorsSheet(season: MapSeason): MapSheetKey {
  return `${season}_outdoors` as MapSheetKey
}

export function hoeDirtSrc(season: MapSeason): string {
  return season === 'winter' ? '/game/hoeDirtSnow.png' : '/game/hoeDirt.png'
}

/** Collapse seasonal duplicate fills onto spring_* / desert ground ids. */
export function canonicalOutdoorGroundId(g: number): number {
  const fill = outdoorFillFromGround(g)
  if (!fill) return g
  let target: MapSheetKey | null = null
  if (fill.sheet.endsWith('_outdoors')) target = 'spring_outdoors'
  else if (fill.sheet.endsWith('_beach')) target = 'spring_beach'
  if (!target || fill.sheet === target) return g
  const spring = OUTDOOR_FILLS.find(
    (b) => b.sheet === target && b.col === fill.col && b.row === fill.row,
  )
  return spring ? outdoorFillGroundId(spring.index) : g
}

export function outdoorFillGroundId(index: number) {
  if (index < OUTDOOR_LEGACY_COUNT) return GROUND_OUTDOOR_BASE + index
  return GROUND_OUTDOOR_EXT_BASE + (index - OUTDOOR_LEGACY_COUNT)
}

export function outdoorFillFromGround(g: number): OutdoorFillBrush | null {
  if (g >= GROUND_OUTDOOR_BASE && g < GROUND_OUTDOOR_BASE + OUTDOOR_LEGACY_COUNT) {
    return OUTDOOR_FILLS[g - GROUND_OUTDOOR_BASE] ?? null
  }
  if (g >= GROUND_OUTDOOR_EXT_BASE && g <= GROUND_OUTDOOR_MAX) {
    const index = OUTDOOR_LEGACY_COUNT + (g - GROUND_OUTDOOR_EXT_BASE)
    return OUTDOOR_FILLS[index] ?? null
  }
  return null
}

/** Arbitrary Maps tile kinds (season remaps outdoors / beach / island families). */
export type MapTileKind =
  | 'outdoors'
  | 'beach'
  | 'desert'
  | 'outdoors2'
  | 'outdoors_extra'
  | 'island'
  | 'shadows'
  | 'waterfalls'

export const MAP_TILE_PICKERS: {
  kind: MapTileKind
  label: string
  /** Catalog sheet used for picking (spring / desert). */
  pickSheet: MapSheetKey
}[] = [
  { kind: 'outdoors', label: '户外整表', pickSheet: 'spring_outdoors' },
  { kind: 'outdoors2', label: '温泉森林整表', pickSheet: 'spring_outdoors2' },
  { kind: 'outdoors_extra', label: '户外扩展', pickSheet: 'spring_outdoors_extra' },
  { kind: 'beach', label: '海滩整表', pickSheet: 'spring_beach' },
  { kind: 'island', label: '海岛整表', pickSheet: 'spring_island' },
  { kind: 'desert', label: '沙漠整表', pickSheet: 'desert' },
  { kind: 'shadows', label: '阴影 Shadows', pickSheet: 'spring_shadows' },
  { kind: 'waterfalls', label: '瀑布 Waterfalls', pickSheet: 'spring_waterfalls' },
]

/**
 * Vanilla Maps locations → which tile atlases they use (from Forest/Farm/Beach.tbin etc.).
 * Used by the map editor sheet rail to group atlases by map.
 */
export const VANILLA_MAP_SHEET_GROUPS: {
  id: string
  label: string
  kinds: MapTileKind[]
}[] = [
  {
    id: 'farm',
    label: '标准农场',
    kinds: ['outdoors', 'outdoors_extra', 'shadows'],
  },
  {
    id: 'forest',
    label: '温泉森林',
    kinds: ['outdoors', 'outdoors2', 'waterfalls', 'shadows'],
  },
  {
    id: 'beach',
    label: '海滩',
    kinds: ['beach', 'shadows'],
  },
  {
    id: 'island',
    label: '海岛',
    kinds: ['island'],
  },
  {
    id: 'desert',
    label: '沙漠',
    kinds: ['desert'],
  },
]

const MAP_TILE_KIND_CODE: Record<MapTileKind, number> = {
  outdoors: 0,
  beach: 1,
  desert: 2,
  outdoors2: 3,
  outdoors_extra: 4,
  island: 5,
  shadows: 6,
  waterfalls: 7,
}
const MAP_TILE_CODE_KIND: MapTileKind[] = [
  'outdoors',
  'beach',
  'desert',
  'outdoors2',
  'outdoors_extra',
  'island',
  'shadows',
  'waterfalls',
]

/** ground = 1000 + kind*4096 + (row<<5) + col  [| FLIP_H | FLIP_V] */
export const GROUND_MAP_TILE_BASE = 1000
export const GROUND_MAP_TILE_STRIDE = 4096
export const GROUND_MAP_TILE_MAX = GROUND_MAP_TILE_BASE + 8 * GROUND_MAP_TILE_STRIDE - 1
/** Tiled / TMX horizontal & vertical flip (stored above the tile index). */
export const MAP_TILE_FLIP_H = 1 << 16
export const MAP_TILE_FLIP_V = 1 << 17
export const MAP_TILE_FLIP_MASK = MAP_TILE_FLIP_H | MAP_TILE_FLIP_V
const MAP_TILE_COL_BITS = 5
const MAP_TILE_COL_MASK = 31

export function mapTileBaseId(g: number): number {
  return g & ~MAP_TILE_FLIP_MASK
}

export function mapTileGroundId(
  kind: MapTileKind,
  col: number,
  row: number,
  flipH = false,
  flipV = false,
): number {
  let id =
    GROUND_MAP_TILE_BASE +
    MAP_TILE_KIND_CODE[kind] * GROUND_MAP_TILE_STRIDE +
    ((row & 127) << MAP_TILE_COL_BITS) +
    (col & MAP_TILE_COL_MASK)
  if (flipH) id |= MAP_TILE_FLIP_H
  if (flipV) id |= MAP_TILE_FLIP_V
  return id
}

export type MapTileRef = {
  kind: MapTileKind
  col: number
  row: number
  flipH: boolean
  flipV: boolean
}

export function mapTileFromGround(g: number): MapTileRef | null {
  const flipH = (g & MAP_TILE_FLIP_H) !== 0
  const flipV = (g & MAP_TILE_FLIP_V) !== 0
  const base = mapTileBaseId(g)
  if (base < GROUND_MAP_TILE_BASE || base > GROUND_MAP_TILE_MAX) return null
  const off = base - GROUND_MAP_TILE_BASE
  const kindCode = Math.floor(off / GROUND_MAP_TILE_STRIDE)
  if (kindCode < 0 || kindCode >= MAP_TILE_CODE_KIND.length) return null
  const cell = off % GROUND_MAP_TILE_STRIDE
  return {
    kind: MAP_TILE_CODE_KIND[kindCode],
    col: cell & MAP_TILE_COL_MASK,
    row: cell >> MAP_TILE_COL_BITS,
    flipH,
    flipV,
  }
}

export function sheetForMapTileKind(kind: MapTileKind, season: MapSeason): MapSheetKey {
  if (kind === 'desert') return 'desert'
  if (kind === 'beach') return `${season}_beach` as MapSheetKey
  if (kind === 'shadows') return `${season}_shadows` as MapSheetKey
  if (kind === 'waterfalls') return `${season}_waterfalls` as MapSheetKey
  if (kind === 'island') return `${season}_island` as MapSheetKey
  if (kind === 'outdoors2') return `${season}_outdoors2` as MapSheetKey
  if (kind === 'outdoors_extra') return `${season}_outdoors_extra` as MapSheetKey
  return `${season}_outdoors` as MapSheetKey
}

/** Annotation JSON key for a map tile kind (spring catalog). */
export function annotationSheetForKind(kind: MapTileKind): string {
  return sheetForMapTileKind(kind, 'spring')
}

export function isMapTileInSheet(kind: MapTileKind, col: number, row: number): boolean {
  const sheet = sheetForMapTileKind(kind, 'spring')
  const meta = MAP_SHEETS[sheet]
  return col >= 0 && row >= 0 && col < meta.cols && row < meta.rows
}

/** Solid sand under foam / translucent beach edge tiles. */
export const BEACH_SAND_UNDERLAY = { col: 7, row: 1 } as const

/** Palette: 沙滩 (wet / shore fill) vs 主沙滩 (diggable body). */
export const BEACH_SHORE_SAND = { col: 7, row: 1 } as const
export const BEACH_MAIN_SAND = { col: 8, row: 2 } as const

/** Deep ocean water — underlay for pier deck over water (not sand). */
export const BEACH_WATER_UNDERLAY = { col: 7, row: 4 } as const

/** Diggable body sand (主沙滩 family) — interior stays (8,2). */
export const BEACH_MAIN_SAND_TILES: ReadonlySet<string> = new Set([
  '8,2',
  '8,1',
  '8,3',
  '9,1',
  '9,2',
  '1,1',
  '2,1',
  '3,1',
])

/**
 * Wet / shore sand (沙滩 family) + body↔shore transition tiles from Beach.tmx.
 * Auto-picked when 沙滩 meets 主沙滩 or sand meets water.
 */
export const BEACH_SHORE_SAND_TILES: ReadonlySet<string> = new Set([
  '7,1',
  '7,2',
  '7,3',
  '4,1',
  '5,1',
  '6,1',
  '0,3',
  '0,4',
  '0,5',
  '3,3',
  '3,4',
  '3,5',
])

export type BeachTileUnderlay = 'sand' | 'water' | 'none'

/** Draw a Maps tile; beach sheets default to sand underlay so foam edges stay opaque. */
export function drawMapSheetTile(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  sheetKey: MapSheetKey,
  col: number,
  row: number,
  dx: number,
  dy: number,
  tileSize = 16,
  underlay: BeachTileUnderlay = 'sand',
  flipH = false,
  flipV = false,
) {
  const blit = (c: number, r: number) => {
    if (!flipH && !flipV) {
      ctx.drawImage(sheet, c * 16, r * 16, 16, 16, dx, dy, tileSize, tileSize)
      return
    }
    ctx.save()
    ctx.translate(dx + (flipH ? tileSize : 0), dy + (flipV ? tileSize : 0))
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)
    ctx.drawImage(sheet, c * 16, r * 16, 16, 16, 0, 0, tileSize, tileSize)
    ctx.restore()
  }
  if (sheetKey.includes('beach') && underlay !== 'none') {
    const u = underlay === 'water' ? BEACH_WATER_UNDERLAY : BEACH_SAND_UNDERLAY
    blit(u.col, u.row)
  }
  blit(col, row)
}

/**
 * Vanilla pier deck autotile (Back Type=Wood cols 11–13):
 *   !woodN + land → (11–13,26) sand join
 *   !woodN + water → (11–13,24) north lip (T-junction / platform over water)
 *   woodN + !woodS → (11–13,29) south lip (SW/SE use col 11/13)
 *   else → (11–13,28) with occasional (27) grain
 * Left/right columns use col 11 / 13 when that side has no wood neighbor.
 */
export function resolveBeachPierWoodTile(
  col: number,
  row: number,
  tx: number,
  ty: number,
  isWood: (x: number, y: number) => boolean,
  isWater: (x: number, y: number) => boolean,
): { col: number; row: number; underlay: BeachTileUnderlay } {
  if (col < 11 || col > 13 || row < 24 || row > 29) {
    const overSand = row === 26
    return { col, row, underlay: overSand ? 'sand' : 'water' }
  }
  const woodN = isWood(tx, ty - 1)
  const woodS = isWood(tx, ty + 1)
  const woodE = isWood(tx + 1, ty)
  const woodW = isWood(tx - 1, ty)
  const waterN = isWater(tx, ty - 1)
  const landN = !woodN && !waterN

  let c = 12
  if (!woodW && woodE) c = 11
  else if (!woodE && woodW) c = 13

  if (!woodN && woodS) {
    return { col: c, row: landN ? 26 : 24, underlay: landN ? 'sand' : 'water' }
  }
  if (woodN && !woodS) {
    return { col: c, row: 29, underlay: 'water' }
  }
  const v = (tx * 5 + ty * 11) & 3
  if (v === 0) return { col: c, row: 27, underlay: 'water' }
  return { col: c, row: 28, underlay: 'water' }
}

/**
 * spring_beach tiles with Water=T (from tileset props).
 * Vanilla softens their shore via mouseCursors water overlay + Buildings foam.
 */
export const BEACH_WATER_TILES: ReadonlySet<string> = new Set([
  '7,0',
  '8,0',
  '7,4',
  '4,5',
  '5,5',
  '6,5',
  '7,5',
  '8,5',
  '5,6',
  '6,6',
  '7,6',
  '8,6',
  '5,7',
  '6,7',
  '7,7',
  '8,7',
  '10,7',
  '11,7',
  '12,7',
  '12,8',
  '12,9',
  '15,10',
  '16,11',
  '12,13',
  '13,13',
  '14,13',
  '12,14',
  '13,14',
  '14,14',
  '11,19',
  '12,19',
  '13,19',
  '16,19',
  '16,21',
  '15,24',
  '16,24',
  '15,25',
  '16,25',
  '16,26',
  '16,27',
])

/** spring_beach tiles with Type=Wood (pier/dock deck on Back). */
export const BEACH_WOOD_TILES: ReadonlySet<string> = new Set([
  '5,16',
  '6,16',
  '7,16',
  '8,17',
  '9,17',
  '10,17',
  '10,25',
  '11,17',
  '11,24',
  '11,26',
  '11,27',
  '11,28',
  '11,29',
  '12,17',
  '12,24',
  '12,26',
  '12,27',
  '12,28',
  '12,29',
  '13,17',
  '13,24',
  '13,26',
  '13,27',
  '13,28',
  '13,29',
  '15,28',
  '15,29',
])

export function isBeachWaterCoord(col: number, row: number): boolean {
  // Annotations are source of truth once loaded (editor + /maps/annotations/*.json).
  if (getCachedAnnotation('spring_beach')) {
    return (
      cellHasTag('spring_beach', col, row, 'water') ||
      cellHasTag('spring_beach', col, row, 'shallow')
    )
  }
  return BEACH_WATER_TILES.has(`${col},${row}`)
}

export function isBeachWoodCoord(col: number, row: number): boolean {
  if (getCachedAnnotation('spring_beach')) {
    return cellHasTag('spring_beach', col, row, 'wood')
  }
  return BEACH_WOOD_TILES.has(`${col},${row}`)
}

function beachFillOrMapTile(g: number): { col: number; row: number; beach: boolean } | null {
  const fill = outdoorFillFromGround(g)
  if (fill?.sheet.endsWith('_beach')) return { col: fill.col, row: fill.row, beach: true }
  const mapTile = mapTileFromGround(g)
  if (mapTile?.kind === 'beach') return { col: mapTile.col, row: mapTile.row, beach: true }
  return null
}

/**
 * outdoorsTileSheet2 water cells (SmallBeachFarm river / pond — no Water=T in tsx,
 * identified from cyan/blue sheet pixels used under shore foam).
 */
export const OUTDOOR_POND_OUTDOORS2_WATER: ReadonlySet<string> = new Set([
  // Farm pond dark water (spring_outdoors2) — fills terrace jogs under the north bank.
  '0,51',
  '1,51',
  '4,51',
  '5,51',
  '6,51',
  '0,52',
  '1,52',
  '2,52',
  '3,52',
  '4,52',
  '5,52',
  '6,52',
  '0,53',
  '1,53',
  '2,53',
  '3,53',
  '4,53',
  '5,53',
  '6,53',
  '0,54',
  '1,54',
  '2,54',
  '3,54',
  '4,54',
  '5,54',
  '6,54',
  '0,55',
  '1,55',
  '2,55',
  '3,55',
  // SmallBeachFarm river leftovers (fallback when annotations missing).
  '4,68',
  '5,68',
  '6,68',
  '7,67',
  '5,67',
  '6,67',
])

/** @deprecated Use OUTDOOR_POND_OUTDOORS2_WATER */
export const OUTDOORS2_WATER_TILES = OUTDOOR_POND_OUTDOORS2_WATER

/** True if this ground id draws as water (beach / outdoors TileIndex Water=T). */
export function isBeachWaterGround(g: number): boolean {
  const t = beachFillOrMapTile(g)
  if (t && isBeachWaterCoord(t.col, t.row)) return true
  const mapTile = mapTileFromGround(g)
  if (!mapTile) return false
  if (mapTile.kind === 'outdoors' || mapTile.kind === 'outdoors2' || mapTile.kind === 'outdoors_extra') {
    const ann = annotationSheetForKind(mapTile.kind)
    if (getCachedAnnotation(ann)) {
      return (
        cellHasTag(ann, mapTile.col, mapTile.row, 'water') ||
        cellHasTag(ann, mapTile.col, mapTile.row, 'shallow')
      )
    }
    if (
      mapTile.kind === 'outdoors2' &&
      OUTDOOR_POND_OUTDOORS2_WATER.has(`${mapTile.col},${mapTile.row}`)
    ) {
      return true
    }
  }
  if (mapTile.kind === 'island') {
    return cellHasTag('spring_island', mapTile.col, mapTile.row, 'water')
  }
  return false
}

/** True if this ground id is pier/dock wood (Type=Wood). */
export function isBeachWoodGround(g: number): boolean {
  const t = beachFillOrMapTile(g)
  return !!t && isBeachWoodCoord(t.col, t.row)
}

export function isBeachMainSandCoord(col: number, row: number): boolean {
  return BEACH_MAIN_SAND_TILES.has(`${col},${row}`)
}

export function isBeachShoreSandCoord(col: number, row: number): boolean {
  return BEACH_SHORE_SAND_TILES.has(`${col},${row}`)
}

export function isBeachMainSandGround(g: number): boolean {
  const t = beachFillOrMapTile(g)
  return !!t && isBeachMainSandCoord(t.col, t.row)
}

export function isBeachShoreSandGround(g: number): boolean {
  const t = beachFillOrMapTile(g)
  return !!t && isBeachShoreSandCoord(t.col, t.row)
}

export function isBeachSandGround(g: number): boolean {
  return isBeachMainSandGround(g) || isBeachShoreSandGround(g)
}

/**
 * Shore-sand edge tile from which sides touch 主沙滩 (N=1 E=2 S=4 W=8).
 * Matches Beach.tmx body↔shore borders: N→(4,1)/(5,1), E→(0,4), W→(3,4), NE→(7,2).
 */
export function pickBeachShoreSandEdge(
  bodyMask: number,
  tx: number,
): { col: number; row: number } {
  const N = 1
  const E = 2
  const W = 8
  if ((bodyMask & (N | E)) === (N | E) && !(bodyMask & W)) {
    return { col: 7, row: 2 }
  }
  if ((bodyMask & (N | W)) === (N | W) && !(bodyMask & E)) {
    return { col: 4, row: 1 }
  }
  if (bodyMask & N) {
    return tx % 2 === 0 ? { col: 4, row: 1 } : { col: 5, row: 1 }
  }
  if (bodyMask & E) return { col: 0, row: 4 }
  if (bodyMask & W) return { col: 3, row: 4 }
  return { col: BEACH_SHORE_SAND.col, row: BEACH_SHORE_SAND.row }
}

/**
 * Resolve Back sand cell after paint: 主沙滩 body vs 沙滩 / water-edge transitions.
 * Returns null if this cell is not sand-family (leave unchanged).
 */
export function resolveBeachSandTile(
  tx: number,
  ty: number,
  isMain: (x: number, y: number) => boolean,
  isShore: (x: number, y: number) => boolean,
  isWater: (x: number, y: number) => boolean,
  mapW: number,
  mapH: number,
): { col: number; row: number } | null {
  if (!isMain(tx, ty) && !isShore(tx, ty)) return null

  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < mapW && y < mapH
  const mainAt = (x: number, y: number) => at(x, y) && isMain(x, y)
  const shoreAt = (x: number, y: number) => at(x, y) && isShore(x, y)
  const waterAt = (x: number, y: number) => at(x, y) && isWater(x, y)

  const bodyN = mainAt(tx, ty - 1)
  const bodyE = mainAt(tx + 1, ty)
  const bodyS = mainAt(tx, ty + 1)
  const bodyW = mainAt(tx - 1, ty)
  const bodyMask =
    (bodyN ? 1 : 0) | (bodyE ? 2 : 0) | (bodyS ? 4 : 0) | (bodyW ? 8 : 0)

  const touchWater =
    waterAt(tx, ty - 1) ||
    waterAt(tx + 1, ty) ||
    waterAt(tx, ty + 1) ||
    waterAt(tx - 1, ty)
  const touchShore =
    shoreAt(tx, ty - 1) ||
    shoreAt(tx + 1, ty) ||
    shoreAt(tx, ty + 1) ||
    shoreAt(tx - 1, ty)

  if (isMain(tx, ty) && bodyMask === 15) {
    return { col: BEACH_MAIN_SAND.col, row: BEACH_MAIN_SAND.row }
  }

  if (touchWater) {
    return pickBeachShoreSandEdge(bodyMask, tx)
  }

  if (isShore(tx, ty) || (isMain(tx, ty) && touchShore && bodyMask !== 15)) {
    if (isMain(tx, ty) && touchShore && !touchWater) {
      return { col: BEACH_MAIN_SAND.col, row: BEACH_MAIN_SAND.row }
    }
    if (bodyMask !== 0) return pickBeachShoreSandEdge(bodyMask, tx)
    return { col: BEACH_SHORE_SAND.col, row: BEACH_SHORE_SAND.row }
  }

  if (isMain(tx, ty)) {
    return { col: BEACH_MAIN_SAND.col, row: BEACH_MAIN_SAND.row }
  }
  return { col: BEACH_SHORE_SAND.col, row: BEACH_SHORE_SAND.row }
}

/**
 * Auto-form 沙滩 ↔ 主沙滩 (and sand ↔ water) Back transitions after painting.
 */
export function bakeBeachSandAround(
  cx: number,
  cy: number,
  ground: number[][],
  mapW: number,
  mapH: number,
  radius = 3,
): void {
  const x0 = Math.max(0, cx - radius)
  const y0 = Math.max(0, cy - radius)
  const x1 = Math.min(mapW - 1, cx + radius)
  const y1 = Math.min(mapH - 1, cy + radius)

  const mainSnap: boolean[][] = Array.from({ length: mapH }, (_, y) =>
    Array.from({ length: mapW }, (_, x) => isBeachMainSandGround(ground[y]?.[x] ?? 0)),
  )
  const shoreSnap: boolean[][] = Array.from({ length: mapH }, (_, y) =>
    Array.from({ length: mapW }, (_, x) => isBeachShoreSandGround(ground[y]?.[x] ?? 0)),
  )

  const isMain = (x: number, y: number) => !!mainSnap[y]?.[x]
  const isShore = (x: number, y: number) => !!shoreSnap[y]?.[x]
  const isWater = (x: number, y: number) => isBeachWaterGround(ground[y]?.[x] ?? 0)

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!isMain(tx, ty) && !isShore(tx, ty)) continue
      const next = resolveBeachSandTile(tx, ty, isMain, isShore, isWater, mapW, mapH)
      if (!next) continue
      ground[ty][tx] = mapTileGroundId('beach', next.col, next.row)
    }
  }
}

/**
 * Outdoor farmland (耕地) — Back diggable dirt matching vanilla Farm fields.
 * Fill is outdoors (12,23) with speckles (3,6)/(1,9)/…; not TerrainFeatures/hoeDirt.
 */
const OUTDOOR_DIRT_FILL = { col: 12, row: 23 } as const

/** Diggable dirt family the brush writes / clears (Farm field mix). */
const OUTDOOR_DIRT_KEYS = new Set<string>([
  '12,23',
  '12,24',
  '12,22',
  '12,21',
  '10,22',
  '10,23',
  '10,24',
  '14,22',
  '14,23',
  '14,24',
  '13,18',
  '13,19',
  '13,20',
  '13,22',
  '13,23',
  '13,24',
  '11,23',
  '11,24',
  '6,7',
  '6,8',
  '6,9',
  '7,8',
  '0,9',
  '1,7',
  '1,8',
  '1,9',
  '1,10',
  '2,7',
  '2,8',
  '2,9',
  '2,10',
  '3,6',
  '3,7',
  '3,9',
])

/** Packed ground id for outdoor dirt fill. */
export function outdoorDirtFillGroundId(): number {
  return mapTileGroundId('outdoors', OUTDOOR_DIRT_FILL.col, OUTDOOR_DIRT_FILL.row)
}

/** True if this ground id is outdoor diggable dirt the brush owns. */
export function isOutdoorDirtGround(g: number): boolean {
  const t = mapTileFromGround(g)
  return !!t && t.kind === 'outdoors' && OUTDOOR_DIRT_KEYS.has(`${t.col},${t.row}`)
}

/** Land we may overwrite with farmland dirt. */
function isOutdoorDirtReplaceable(g: number): boolean {
  if (g === 0 || g === GROUND_GRASS) return true
  if (isOutdoorDirtGround(g)) return true
  if (g === GROUND_WATER || isBeachWaterGround(g)) return false
  const t = mapTileFromGround(g)
  if (!t || (t.kind !== 'outdoors' && t.kind !== 'outdoors2' && t.kind !== 'outdoors_extra')) {
    return false
  }
  const ann = annotationSheetForKind(t.kind)
  if (!getCachedAnnotation(ann)) return false
  return (
    cellHasTag(ann, t.col, t.row, 'grass') ||
    cellHasTag(ann, t.col, t.row, 'diggable') ||
    cellHasTag(ann, t.col, t.row, 'dirt')
  )
}

/**
 * Pick a Farm-style dirt tile. Interior mix mirrors vanilla_farm counts
 * (≈57% 12,23 / 15% 3,6 / 10% 1,9 + speckles). Edges stay mostly fill with
 * a light pebble mix — Farm fields do not wang-tile against grass.
 */
export function pickOutdoorDirtTile(
  tx: number,
  ty: number,
  isDirt: (x: number, y: number) => boolean,
): { col: number; row: number } {
  const n = isDirt(tx, ty - 1)
  const e = isDirt(tx + 1, ty)
  const s = isDirt(tx, ty + 1)
  const w = isDirt(tx - 1, ty)
  const edge = !n || !e || !s || !w
  const v = (((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 100

  if (edge) {
    if (v < 70) return { col: 12, row: 23 }
    if (v < 78) return { col: 12, row: 21 }
    if (v < 84) return { col: 10, row: 22 }
    if (v < 90) return { col: 14, row: 23 }
    if (v < 94) return { col: 12, row: 24 }
    if (v < 97) return { col: 13, row: 18 }
    return { col: 14, row: 22 }
  }

  if (v < 57) return { col: 12, row: 23 }
  if (v < 72) return { col: 3, row: 6 }
  if (v < 82) return { col: 1, row: 9 }
  if (v < 85) return { col: 13, row: 19 }
  if (v < 88) return { col: 14, row: 23 }
  if (v < 91) return { col: 10, row: 22 }
  if (v < 93) return { col: 13, row: 20 }
  if (v < 95) return { col: 13, row: 18 }
  if (v < 97) return { col: 6, row: 8 }
  return { col: 7, row: 8 }
}

/** Rebake diggable dirt cells near (cx,cy) with Farm field mix. */
export function bakeOutdoorDirtAround(
  cx: number,
  cy: number,
  ground: number[][],
  mapW: number,
  mapH: number,
  radius = 2,
): void {
  const x0 = Math.max(0, cx - radius)
  const y0 = Math.max(0, cy - radius)
  const x1 = Math.min(mapW - 1, cx + radius)
  const y1 = Math.min(mapH - 1, cy + radius)

  const dirtSnap: boolean[][] = Array.from({ length: mapH }, (_, y) =>
    Array.from({ length: mapW }, (_, x) => isOutdoorDirtGround(ground[y]?.[x] ?? 0)),
  )
  const isDirt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= mapW || y >= mapH) return false
    return !!dirtSnap[y]?.[x]
  }

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!isDirt(tx, ty)) continue
      const tile = pickOutdoorDirtTile(tx, ty, isDirt)
      ground[ty]![tx] = mapTileGroundId('outdoors', tile.col, tile.row)
    }
  }
}

/** Paint farmland dirt at (cx,cy) and rebake the neighborhood. */
export function paintOutdoorDirtAt(
  cx: number,
  cy: number,
  ground: number[][],
  mapW: number,
  mapH: number,
): void {
  if (cx < 0 || cy < 0 || cx >= mapW || cy >= mapH) return
  const g = ground[cy]![cx] ?? 0
  if (!isOutdoorDirtReplaceable(g)) return
  ground[cy]![cx] = outdoorDirtFillGroundId()
  bakeOutdoorDirtAround(cx, cy, ground, mapW, mapH, 2)
}

/**
 * Stardew-like beach water: Back tile as authored + mouseCursors water membrane
 * tinted with seasonal {@link seasonWaterColor} (GameLocation.waterColor).
 * Foam / dock stay on Buildings.
 * `waterOverlay` is /game/water_overlay.png (10×2 @ 16px, untinted from mouseCursors).
 */
export type BeachWaterNeighbors = {
  n: boolean
  s: boolean
  e: boolean
  w: boolean
  /** Diagonal neighbors (true = water). Needed for stair-step / outer corners. */
  ne: boolean
  nw: boolean
  se: boolean
  sw: boolean
  /** Pier wood on Back (Type=Wood). Foam must not treat these as sand. */
  woodN: boolean
  woodS: boolean
  woodE: boolean
  woodW: boolean
  woodNE: boolean
  woodNW: boolean
  woodSE: boolean
  woodSW: boolean
  /** Two steps north of NE/NW — detects pier mouth on sand. */
  woodNNE: boolean
  woodNNW: boolean
  /** Two steps north — shallow belt continues one tile south of north-shore foam. */
  nn: boolean
  woodNN: boolean
}

export function beachNeighborsAround(
  tx: number,
  ty: number,
  isWater: (x: number, y: number) => boolean,
  isWood: (x: number, y: number) => boolean,
  /** When set, off-map counts as open ocean (vanilla Beach continues past edges). */
  mapW?: number,
  mapH?: number,
): BeachWaterNeighbors {
  const waterAt = (x: number, y: number) => {
    if (mapW != null && mapH != null) {
      if (x < 0 || y < 0 || x >= mapW || y >= mapH) return true
    }
    return isWater(x, y)
  }
  const woodAt = (x: number, y: number) => {
    if (mapW != null && mapH != null) {
      if (x < 0 || y < 0 || x >= mapW || y >= mapH) return false
    }
    return isWood(x, y)
  }
  return {
    n: waterAt(tx, ty - 1),
    s: waterAt(tx, ty + 1),
    e: waterAt(tx + 1, ty),
    w: waterAt(tx - 1, ty),
    ne: waterAt(tx + 1, ty - 1),
    nw: waterAt(tx - 1, ty - 1),
    se: waterAt(tx + 1, ty + 1),
    sw: waterAt(tx - 1, ty + 1),
    woodN: woodAt(tx, ty - 1),
    woodS: woodAt(tx, ty + 1),
    woodE: woodAt(tx + 1, ty),
    woodW: woodAt(tx - 1, ty),
    woodNE: woodAt(tx + 1, ty - 1),
    woodNW: woodAt(tx - 1, ty - 1),
    woodSE: woodAt(tx + 1, ty + 1),
    woodSW: woodAt(tx - 1, ty + 1),
    woodNNE: woodAt(tx + 1, ty - 2),
    woodNNW: woodAt(tx - 1, ty - 2),
    nn: waterAt(tx, ty - 2),
    woodNN: woodAt(tx, ty - 2),
  }
}

/**
 * Vanilla pier edges live on Buildings over water next to Type=Wood Back:
 *   wood east  → (10,28) scallop (10,27); mouth (10,25); NW (10,24); SW (10,29)
 *   wood west  → (14,28) / (14,27); mouth (14,25); NE (14,24); SE (14,29)
 *   wood north → (12,30); ends (11,30)/(13,30)
 *   diagonal only NE/NW → outer corners (10,30)/(14,30)
 * Sand↔wood join on Back uses (11–13,26) only — no Buildings there.
 */
export function pickBeachDockEdge(
  _tx: number,
  ty: number,
  neighbors: BeachWaterNeighbors,
): { col: number; row: number } | null {
  const {
    n,
    s,
    e,
    w,
    woodN,
    woodS,
    woodE,
    woodW,
    woodNE,
    woodNW,
    woodSE,
    woodSW,
    woodNNE,
    woodNNW,
  } = neighbors
  const hasWood =
    woodN || woodS || woodE || woodW || woodNE || woodNW || woodSE || woodSW
  if (!hasWood) return null
  // Foam owns water cells that also touch real sand/land.
  const sandN = !n && !woodN
  const sandS = !s && !woodS
  const sandE = !e && !woodE
  const sandW = !w && !woodW
  if (sandN || sandS || sandE || sandW) return null

  // Outer corner on the diagonal water cell (no cardinal wood).
  if (!woodN && !woodS && !woodE && !woodW) {
    if (woodNE && !woodNW && !woodSE && !woodSW) return { col: 10, row: 30 }
    if (woodNW && !woodNE && !woodSE && !woodSW) return { col: 14, row: 30 }
    return null
  }

  if (woodE && !woodW) {
    // First water cell west of pier, just below sand-join wood row.
    if (woodNE && !woodN && !woodNNE) return { col: 10, row: 25 }
    // NW outer: west of north-lip wood.
    if (!woodN && !woodS && woodSE && !woodNE) return { col: 10, row: 24 }
    // SW outer: west of south-west deck corner.
    if (!woodN && !woodS && woodNE) return { col: 10, row: 29 }
    if (ty % 4 === 0) return { col: 10, row: 27 }
    return { col: 10, row: 28 }
  }
  if (woodW && !woodE) {
    if (woodNW && !woodN && !woodNNW) return { col: 14, row: 25 }
    if (!woodN && !woodS && woodSW && !woodNW) return { col: 14, row: 24 }
    if (!woodN && !woodS && woodNW) return { col: 14, row: 29 }
    if (ty % 4 === 0) return { col: 14, row: 27 }
    return { col: 14, row: 28 }
  }
  if (woodN && !woodS) {
    if (!woodNW && woodNE) return { col: 11, row: 30 }
    if (!woodNE && woodNW) return { col: 13, row: 30 }
    return { col: 12, row: 30 }
  }
  return null
}

/** Bollard on outer SW/SE deck corners (Buildings (11,18) in vanilla). */
export function pickBeachPierPost(
  tx: number,
  ty: number,
  isWood: (x: number, y: number) => boolean,
): { col: number; row: number } | null {
  const woodN = isWood(tx, ty - 1)
  const woodS = isWood(tx, ty + 1)
  const woodE = isWood(tx + 1, ty)
  const woodW = isWood(tx - 1, ty)
  if (woodN && !woodS && !woodW && woodE) return { col: 11, row: 18 }
  if (woodN && !woodS && !woodE && woodW) return { col: 11, row: 18 }
  return null
}

/**
 * Vanilla AnimatedTile columns for shore foam (Beach.tmx tileset, 250ms each).
 * Same sequence on every foam row (8–15): pulse cols 5→11 with holds on 8 and 5.
 * Whole shore shares one frame index so a straight edge stays continuous.
 */
export const BEACH_FOAM_ANIM_COLS = [5, 6, 7, 8, 8, 9, 10, 11, 5, 5, 5] as const
export const BEACH_FOAM_FRAME_MS = 250
/** mouseCursors water overlay frame length (GameLocation.waterAnimationTimer). */
export const BEACH_WATER_OVERLAY_FRAME_MS = 200

/**
 * Shore foam for a water cell — matches Beach.tmx Buildings rows:
 *   N → row 8/9   E → 12   W → 15   NE → 10   NW → 13   tips → 11/14
 * `foamFrame` indexes {@link BEACH_FOAM_ANIM_COLS} (not raw `% 7`).
 * North row 8 vs 9 is spatial (tx), never flipped by time — vanilla places both.
 */
export function pickBeachShoreFoam(
  tx: number,
  _ty: number,
  neighbors: BeachWaterNeighbors,
  foamFrame = 0,
): { col: number; row: number } | null {
  const { n, s, e, w, ne, nw, se, sw, woodN, woodS, woodE, woodW } = neighbors
  // Only non-water, non-wood counts as shore land for foam.
  const landN = !n && !woodN
  const landS = !s && !woodS
  const landE = !e && !woodE
  const landW = !w && !woodW
  if (!landN && !landS && !landE && !landW && ne && nw && se && sw) return null

  const nFrames = BEACH_FOAM_ANIM_COLS.length
  const waveCol = BEACH_FOAM_ANIM_COLS[((foamFrame % nFrames) + nFrames) % nFrames]

  // Inner corners
  if (landN && landE) return { col: waveCol, row: 10 }
  if (landN && landW) return { col: waveCol, row: 13 }
  if (landS && landE) return { col: waveCol, row: 10 }
  if (landS && landW) return { col: waveCol, row: 13 }

  // Outer tips: all cardinals water, one diagonal is sand.
  if (n && e && w && s && !ne && !neighbors.woodNE) return { col: waveCol, row: 11 }
  if (n && e && w && s && !nw && !neighbors.woodNW) return { col: waveCol, row: 14 }
  if (n && e && w && s && !se && !neighbors.woodSE) return { col: waveCol, row: 11 }
  if (n && e && w && s && !sw && !neighbors.woodSW) return { col: waveCol, row: 14 }

  // Spatial 8/9 checker (vanilla mixes both along a straight north shore).
  if (landN) return { col: waveCol, row: 8 + (((tx % 2) + 2) % 2) }
  if (landE) return { col: waveCol, row: 12 }
  if (landW) return { col: waveCol, row: 15 }
  if (landS) return null

  return null
}

/** Shallow shore water under foam (vanilla Back under almost all shore foam). */
export const BEACH_SHORE_WATER = { col: 5, row: 6 } as const

/** Buildings foam family (TMX stores col 5; runtime rolls cols via AnimatedTile). */
export function isBeachFoamOverlayCoord(col: number, row: number): boolean {
  const beachAnn = getCachedAnnotation('spring_beach')
  const islandAnn = getCachedAnnotation('spring_island')
  if (beachAnn || islandAnn) {
    if (beachAnn && cellHasTag('spring_beach', col, row, 'foam')) return true
    if (islandAnn && cellHasTag('spring_island', col, row, 'foam')) return true
    return false
  }
  return col >= 5 && col <= 11 && row >= 8 && row <= 15
}

export function isShoreFoamMapTile(t: MapTileRef | null | undefined): boolean {
  return !!t && (t.kind === 'beach' || t.kind === 'island') && isBeachFoamOverlayCoord(t.col, t.row)
}

/** Pier bollard + dock scallops that live on Buildings (not Back). */
export function isBeachDockOverlayCoord(col: number, row: number): boolean {
  if (getCachedAnnotation('spring_beach')) {
    return cellHasTag('spring_beach', col, row, 'dock')
  }
  if (col === 11 && row === 18) return true
  if ((col === 10 || col === 14) && row >= 24 && row <= 30) return true
  if (col >= 11 && col <= 13 && row === 30) return true
  if ((col === 15 || col === 16) && row === 30) return true
  return false
}

/** Foam / dock / post — safe to overwrite when baking shore effects. */
export function isBeachRuntimeOverlayCoord(col: number, row: number): boolean {
  return isBeachFoamOverlayCoord(col, row) || isBeachDockOverlayCoord(col, row)
}

export function isBeachRuntimeOverlayGround(g: number): boolean {
  const t = mapTileFromGround(g)
  return !!t && t.kind === 'beach' && isBeachRuntimeOverlayCoord(t.col, t.row)
}

/** Animate foam column; TMX static frame is col 5 — row stays. */
export function beachFoamDrawCol(_storedCol: number, timeMs: number): number {
  const n = BEACH_FOAM_ANIM_COLS.length
  const foamFrame = Math.floor(timeMs / BEACH_FOAM_FRAME_MS)
  return BEACH_FOAM_ANIM_COLS[((foamFrame % n) + n) % n]
}

/** Pier wood underlay from authored Back (no neighbor remap). */
export function beachWoodUnderlay(row: number): BeachTileUnderlay {
  return row === 26 ? 'sand' : 'water'
}

/**
 * Water membrane + optional fallback foam/dock when Buildings has no shore overlay.
 * Prefer authored Buildings (vanilla); heuristics only fill gaps on old maps.
 */
export function drawBeachWaterEffects(
  ctx: CanvasRenderingContext2D,
  beachSheet: HTMLImageElement,
  waterOverlay: HTMLImageElement | null | undefined,
  tx: number,
  ty: number,
  dx: number,
  dy: number,
  tileSize: number,
  neighbors: BeachWaterNeighbors,
  /** Wall-clock ms; drives overlay + foam clocks. */
  timeMs = 0,
  /** When true, north-shore foam sits on this cell (full-tile overlay, no bobY crop). */
  northFoamOnCell = false,
  /** True if Buildings already has foam/dock/post for this cell. */
  hasAuthoredShoreOverlay = false,
) {
  const foamFrame = Math.floor(timeMs / BEACH_FOAM_FRAME_MS)
  const dock = hasAuthoredShoreOverlay ? null : pickBeachDockEdge(tx, ty, neighbors)
  const foam =
    hasAuthoredShoreOverlay || dock ? null : pickBeachShoreFoam(tx, ty, neighbors, foamFrame)
  const fallback = dock ?? foam

  // Authored Back usually has (5,6) under foam; heuristics-only maps still need a shallow belt.
  if (fallback) {
    const southOfNorthShore =
      neighbors.n && !neighbors.woodN && !neighbors.nn && !neighbors.woodNN
    if (foam || southOfNorthShore) {
      ctx.drawImage(
        beachSheet,
        BEACH_SHORE_WATER.col * 16,
        BEACH_SHORE_WATER.row * 16,
        16,
        16,
        dx,
        dy,
        tileSize,
        tileSize,
      )
    }
  }

  if (waterOverlay) {
    const frame = Math.floor(timeMs / BEACH_WATER_OVERLAY_FRAME_MS) % 10
    const flip = (tx + ty) % 2 !== 0 ? 1 : 0
    const {
      n: northIsWater,
      e: eastIsWater,
      w: westIsWater,
      woodN,
      woodE,
      woodW,
    } = neighbors
    const northFoam =
      northFoamOnCell ||
      (!!foam && !northIsWater && !woodN && foam.row >= 8 && foam.row <= 9)
    const northOpen = northIsWater || woodN
    const eastOpen = eastIsWater || woodE
    const westOpen = westIsWater || woodW
    const bobY = northFoam || northOpen ? 0 : Math.max(1, Math.floor(tileSize / 8))
    const srcY = flip * 16 + bobY
    const srcH = 16 - bobY
    const bobL = westOpen ? 0 : Math.max(1, Math.floor(tileSize / 10))
    const bobR = eastOpen ? 0 : Math.max(1, Math.floor(tileSize / 10))
    const srcX = bobL
    const srcW = 16 - bobL - bobR
    if (srcH > 0 && srcW > 0) {
      ctx.drawImage(
        waterOverlay,
        frame * 16 + srcX,
        srcY,
        srcW,
        srcH,
        dx + (tileSize * srcX) / 16,
        dy,
        (tileSize * srcW) / 16,
        (tileSize * srcH) / 16,
      )
    }
  }

  if (fallback) {
    ctx.drawImage(
      beachSheet,
      fallback.col * 16,
      fallback.row * 16,
      16,
      16,
      dx,
      dy,
      tileSize,
      tileSize,
    )
  }
}

/**
 * Draw a Buildings/Front map tile. Foam cols animate via AnimatedTile when authored;
 * heuristic {@link beachFoamDrawCol} only when `animateFoam` is true (editor fallback).
 */
export function drawBeachOverlayTile(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  sheetKey: MapSheetKey,
  g: number,
  dx: number,
  dy: number,
  tileSize: number,
  timeMs = 0,
  opts?: { animateFoam?: boolean },
) {
  const mapTile = mapTileFromGround(g)
  if (!mapTile) return
  let col = mapTile.col
  const row = mapTile.row
  if (opts?.animateFoam && mapTile.kind === 'beach' && isBeachFoamOverlayCoord(col, row)) {
    col = beachFoamDrawCol(col, timeMs)
  }
  drawMapSheetTile(
    ctx,
    sheet,
    sheetKey,
    col,
    row,
    dx,
    dy,
    tileSize,
    'none',
    mapTile.flipH,
    mapTile.flipV,
  )
}

/** Ensure overlay grid matches map size (mutate / replace). */
export function ensureMapLayer(layer: number[][], w: number, h: number): number[][] {
  if (layer.length === h && layer.every((row) => row.length === w)) return layer
  const next: number[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => layer[y]?.[x] ?? 0),
  )
  return next
}

/** Back tiles the player may stand on (water / border blocked). */
export function isWalkableGround(g: number): boolean {
  if (g === GROUND_WATER || g === GROUND_BORDER) return false
  if (isBeachWaterGround(g)) return false
  return true
}

/**
 * Vanilla Buildings tiles act as walls unless Passable=T (from tileset annotations).
 * Foam/dock live on water, which is already non-walkable via {@link isWalkableGround}.
 */
export function isBuildingsBlocking(g: number): boolean {
  if (!g) return false
  if (isBeachRuntimeOverlayGround(g)) return false
  const t = mapTileFromGround(g)
  if (!t) return true
  const ann = annotationSheetForKind(t.kind)
  if (cellHasTag(ann, t.col, t.row, 'passable')) return false
  return true
}

/**
 * GameLocation.shouldShadowBeDrawnAboveBuildingsLayer —
 * Passable Buildings, HoeDirt, or water (non-Town pier posts omitted on beach).
 */
export function shouldShadowBeDrawnAboveBuildingsLayer(
  tx: number,
  ty: number,
  ground: number[][],
  buildings: number[][],
): boolean {
  const b = buildings[ty]?.[tx] ?? 0
  if (b) {
    const t = mapTileFromGround(b)
    if (t) {
      const ann = annotationSheetForKind(t.kind)
      if (cellHasTag(ann, t.col, t.row, 'passable')) return true
    }
  }
  const g = ground[ty]?.[tx] ?? 0
  if (g === GROUND_HOE_DIRT) return true
  if (isBeachWaterGround(g) || g === GROUND_WATER) return true
  return false
}

/**
 * Game1.checkCharacterTilesForShadowDrawFlag for the farmer BB (+8 height).
 */
export function farmerShadowAboveBuildings(
  standingX: number,
  standingY: number,
  ground: number[][],
  buildings: number[][],
  tileSize: number,
): boolean {
  const bb = farmerBoundingBox(standingX, standingY)
  const bottom = bb.y + bb.h + 8
  const left = Math.floor(bb.x / tileSize)
  const right = Math.floor((bb.x + bb.w - 1) / tileSize)
  const top = Math.floor(bb.y / tileSize)
  const bot = Math.floor((bottom - 1) / tileSize)
  for (let x = left; x <= right; x++) {
    for (let y = top; y <= bot; y++) {
      if (shouldShadowBeDrawnAboveBuildingsLayer(x, y, ground, buildings)) return true
    }
  }
  return false
}

/** Invisible collision Buildings tiles (no drawable art). */
export function isCollisionOnlyBuildingsTile(g: number): boolean {
  const t = mapTileFromGround(g)
  if (!t) return false
  if (t.kind === 'outdoors' && t.col === 2 && t.row === 4) return true
  if (t.kind === 'outdoors' && t.col === 16 && t.row === 0) return true
  return false
}

/** Foot-tile stand check for Stardew-like maps. */
export function canStandAt(
  tx: number,
  ty: number,
  ground: number[][],
  buildings: number[][],
  w: number,
  h: number,
): boolean {
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false
  const b = buildings[ty]?.[tx] ?? 0
  if (isBuildingsBlocking(b)) return false
  // Passable Buildings (pier deck / Beach.fixBridge plank) — walkable over water Back.
  if (b) {
    const t = mapTileFromGround(b)
    if (t && cellHasTag(annotationSheetForKind(t.kind), t.col, t.row, 'passable')) return true
  }
  if (!isWalkableGround(ground[ty]?.[tx] ?? GROUND_BORDER)) return false
  return true
}

/** Back-layer TileIndexProperty tag (Diggable / Spawnable / …). */
export function groundHasAnnoTag(groundId: number, tag: TileAnnoTag): boolean {
  const t = mapTileFromGround(groundId)
  if (!t) return false
  return cellHasTag(annotationSheetForKind(t.kind), t.col, t.row, tag)
}

/** Farmer.GetBoundingBox size (world px). */
export const FARMER_BB_W = 48
export const FARMER_BB_H = 32

export type PixelRect = { x: number; y: number; w: number; h: number }

/**
 * Standing pixel = bottom-center of the farmer bounding box (feet).
 * Matches drawPlayer feet alignment + Farmer BB 48×32.
 * Sprite top-left: use `farmerSpriteTopLeft` (shared) — not `feetY - h + 4*zoom`.
 */
export function farmerBoundingBox(standingX: number, standingY: number): PixelRect {
  return {
    x: Math.floor(standingX - FARMER_BB_W / 2),
    y: Math.floor(standingY - FARMER_BB_H),
    w: FARMER_BB_W,
    h: FARMER_BB_H,
  }
}

/**
 * Auto shore for the editor (vanilla Buildings foam/dock + Back shallow under foam).
 * Call after painting Back sand / water / pier wood — no manual Buildings foam needed.
 * Overwrites only empty Buildings cells or existing runtime overlays (keeps chests/props).
 * Also sets Back to shallow (5,6) under foam / one row south of north shore.
 */
export function bakeBeachBuildingsAround(
  cx: number,
  cy: number,
  ground: number[][],
  buildings: number[][],
  mapW: number,
  mapH: number,
  radius = 3,
): void {
  const x0 = Math.max(0, cx - radius)
  const y0 = Math.max(0, cy - radius)
  const x1 = Math.min(mapW - 1, cx + radius)
  const y1 = Math.min(mapH - 1, cy + radius)
  const isWater = (x: number, y: number) => isBeachWaterGround(ground[y]?.[x] ?? 0)
  const isWood = (x: number, y: number) => isBeachWoodGround(ground[y]?.[x] ?? 0)
  const shoreWaterId = mapTileGroundId(
    'beach',
    BEACH_SHORE_WATER.col,
    BEACH_SHORE_WATER.row,
  )

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const prev = buildings[ty][tx] ?? 0
      const prevRuntime =
        !prev || isBeachRuntimeOverlayGround(prev) || isCollisionOnlyBuildingsTile(prev)
      if (!prevRuntime) continue

      const g = ground[ty][tx] ?? 0
      let next = 0
      if (isBeachWaterGround(g)) {
        const n = beachNeighborsAround(tx, ty, isWater, isWood, mapW, mapH)
        const dock = pickBeachDockEdge(tx, ty, n)
        const foam = dock ? null : pickBeachShoreFoam(tx, ty, n, 0)
        const ov = dock ?? foam
        if (ov) next = mapTileGroundId('beach', ov.col, ov.row)
        // Vanilla: foam sits on shallow (5,6); also one ocean row south of north foam.
        const southOfNorthShore = n.n && !n.woodN && !n.nn && !n.woodNN
        if (foam || southOfNorthShore) {
          ground[ty][tx] = shoreWaterId
        }
      } else if (isBeachWoodGround(g)) {
        const post = pickBeachPierPost(tx, ty, isWood)
        if (post) next = mapTileGroundId('beach', post.col, post.row)
      }
      buildings[ty][tx] = next
    }
  }
}

/**
 * Normalize legacy ground ids from older editors.
 * 60–69 = old outdoors dirt blob → Flooring gravel
 * Seasonal duplicate fills → spring_* canonical ids (season is map-level).
 */
export function migrateGroundId(g: number): number {
  if (g >= 60 && g <= 69) return GROUND_LAND_LEGACY
  return canonicalOutdoorGroundId(g)
}

/** @deprecated use migrateGroundId */
export function isLegacyOutdoorGround(g: number): boolean {
  return g >= 60 && g <= 69
}

/** HoeDirt.populateDrawGuide */
export const HOE_DRAW_GUIDE: Readonly<Record<number, number>> = {
  0: 0,
  8: 15,
  2: 13,
  1: 12,
  4: 4,
  9: 11,
  3: 9,
  5: 8,
  6: 1,
  12: 3,
  10: 14,
  7: 5,
  15: 6,
  13: 7,
  11: 10,
  14: 2,
}

export function hoeDirtSourceRect(cardinalMask: number) {
  const pos = HOE_DRAW_GUIDE[cardinalMask & 15] ?? HOE_DRAW_GUIDE[15]
  return { sx: (pos % 4) * 16, sy: Math.floor(pos / 4) * 16, w: 16, h: 16 }
}

export function drawHoeDirtTile(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  cardinalMask: number,
  dx: number,
  dy: number,
  tileSize = 16,
) {
  const { sx, sy, w, h } = hoeDirtSourceRect(cardinalMask)
  ctx.drawImage(sheet, sx, sy, w, h, dx, dy, tileSize, tileSize)
}

export type SheetKey =
  | 'bushes'
  | 'tree1'
  | 'tree2'
  | 'tree3'
  | 'springobjects'
  | 'craftables'
  | 'grass'
  /** Maps/spring_beach (season remapped at draw time). */
  | 'beach'
  | 'houses'
  | 'greenhouse'
  | 'shipping_bin'
  | 'pet_bowl'

export type GameObjectDef = {
  id: string
  label: string
  sheet: SheetKey
  sx: number
  sy: number
  sw: number
  sh: number
  /** Draw origin relative to tile top-left (default: center-bottom of sprite). */
  originX?: number
  originY?: number
  /** Extra draw offset in pixels. */
  ox?: number
  oy?: number
  /** Extra stump/layer for mature trees */
  stump?: { sx: number; sy: number; sw: number; sh: number; ox: number; oy: number }
  category: 'plant' | 'debris' | 'prop' | 'beach'
  /** Vanilla Object.isPassable / Grass — walkable (default false). */
  passable?: boolean
  /** Resource-clump style footprint in tiles (default 1×1). */
  tilesWide?: number
  tilesHigh?: number
}

/**
 * Placeables from source sheets (Beach props first, then farm sheets).
 * IDs must match backend: ^[a-z][a-z0-9_]{1,31}$
 */
export const OBJECT_CATALOG: GameObjectDef[] = [
  // --- Beach (spring_beach Buildings/Front props + forage) ---
  {
    id: 'beach_crate',
    label: '海滩木箱',
    sheet: 'beach',
    sx: 7 * 16,
    sy: 19 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_basket',
    label: '海滩藤筐',
    sheet: 'beach',
    sx: 11 * 16,
    sy: 16 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_log',
    label: '海滩圆木',
    sheet: 'beach',
    sx: 15 * 16,
    sy: 8 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_drift_a',
    label: '浮木 A',
    sheet: 'beach',
    sx: 0,
    sy: 8 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_drift_b',
    label: '浮木 B',
    sheet: 'beach',
    sx: 2 * 16,
    sy: 8 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_drift_c',
    label: '浮木 C',
    sheet: 'beach',
    sx: 0,
    sy: 9 * 16,
    sw: 32,
    sh: 16,
    originX: 16,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_stick',
    label: '海滩枯枝',
    sheet: 'beach',
    sx: 0,
    sy: 10 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_rock',
    label: '海滩圆石',
    sheet: 'beach',
    sx: 16 * 16,
    sy: 9 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_palm_trunk',
    label: '棕榈树干',
    sheet: 'beach',
    sx: 15 * 16,
    sy: 3 * 16,
    sw: 32,
    sh: 32,
    originX: 16,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_palm_leaf',
    label: '棕榈叶',
    sheet: 'beach',
    sx: 13 * 16,
    sy: 8 * 16,
    sw: 32,
    sh: 32,
    originX: 16,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  // springobjects forage (24-col sheet)
  {
    id: 'beach_coral',
    label: '珊瑚',
    sheet: 'springobjects',
    sx: (393 % 24) * 16,
    sy: Math.floor(393 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_shell',
    label: '彩虹壳',
    sheet: 'springobjects',
    sx: (394 % 24) * 16,
    sy: Math.floor(394 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_urchin',
    label: '海胆',
    sheet: 'springobjects',
    sx: (397 % 24) * 16,
    sy: Math.floor(397 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_clam',
    label: '蛤蜊',
    sheet: 'springobjects',
    sx: (372 % 24) * 16,
    sy: Math.floor(372 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'forage_spice_berry',
    label: '香料浆果',
    sheet: 'springobjects',
    sx: (382 % 24) * 16,
    sy: Math.floor(382 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'forage_crystal_fruit',
    label: '水晶果',
    sheet: 'springobjects',
    sx: (392 % 24) * 16,
    sy: Math.floor(392 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_mussel',
    label: '贻贝',
    sheet: 'springobjects',
    sx: (718 % 24) * 16,
    sy: Math.floor(718 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  {
    id: 'beach_oyster',
    label: '牡蛎',
    sheet: 'springobjects',
    sx: (723 % 24) * 16,
    sy: Math.floor(723 / 24) * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'beach',
  },
  // Bushes — Bush.cs spring variants
  {
    id: 'bush_sm',
    label: '小灌木',
    sheet: 'bushes',
    sx: 0,
    sy: 224,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'plant',
  },
  {
    id: 'bush_md',
    label: '中灌木',
    sheet: 'bushes',
    sx: 0,
    sy: 0,
    sw: 32,
    sh: 48,
    originX: 16,
    originY: 48,
    ox: 8,
    oy: 16,
    category: 'plant',
  },
  {
    id: 'bush_tea',
    label: '茶丛',
    sheet: 'bushes',
    // Bush.size=3 spring mature (age≥20): (Min(2,age/10)*16, 256) → (32, 256)
    sx: 32,
    sy: 256,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'plant',
  },
  {
    id: 'bush_walnut',
    label: '大灌木',
    sheet: 'bushes',
    sx: 0,
    sy: 128,
    sw: 48,
    sh: 48,
    originX: 24,
    originY: 48,
    ox: 8,
    oy: 16,
    category: 'plant',
  },
  // Trees — Tree.cs mature (top + stump)
  {
    id: 'tree_oak',
    label: '橡树',
    sheet: 'tree1',
    sx: 0,
    sy: 0,
    sw: 48,
    sh: 96,
    originX: 24,
    originY: 96,
    ox: 8,
    oy: 16,
    stump: { sx: 32, sy: 96, sw: 16, sh: 32, ox: 0, oy: -16 },
    category: 'plant',
  },
  {
    id: 'tree_maple',
    label: '枫树',
    sheet: 'tree2',
    sx: 0,
    sy: 0,
    sw: 48,
    sh: 96,
    originX: 24,
    originY: 96,
    ox: 8,
    oy: 16,
    stump: { sx: 32, sy: 96, sw: 16, sh: 32, ox: 0, oy: -16 },
    category: 'plant',
  },
  {
    id: 'tree_pine',
    label: '松树',
    sheet: 'tree3',
    sx: 0,
    sy: 0,
    sw: 48,
    sh: 96,
    originX: 24,
    originY: 96,
    ox: 8,
    oy: 16,
    stump: { sx: 32, sy: 96, sw: 16, sh: 32, ox: 0, oy: -16 },
    category: 'plant',
  },
  {
    id: 'tree_sapling',
    label: '树苗',
    sheet: 'tree1',
    sx: 0,
    sy: 96,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'plant',
  },
  // springobjects — rocks / weeds (24 cols)
  {
    id: 'rock_sm',
    label: '小石块',
    sheet: 'springobjects',
    sx: 20 * 16,
    sy: 27 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'debris',
  },
  {
    id: 'rock_md',
    label: '石头',
    sheet: 'springobjects',
    sx: 18 * 16,
    sy: 27 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'debris',
  },
  {
    id: 'twig',
    label: '树枝',
    sheet: 'springobjects',
    sx: 12 * 16,
    sy: 22 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'debris',
  },
  {
    id: 'weed_a',
    label: '杂草 A',
    sheet: 'springobjects',
    sx: 16 * 16,
    sy: 22 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'debris',
  },
  {
    id: 'weed_b',
    label: '杂草 B',
    sheet: 'springobjects',
    sx: 17 * 16,
    sy: 22 * 16,
    sw: 16,
    sh: 16,
    originX: 8,
    originY: 16,
    ox: 8,
    oy: 16,
    category: 'debris',
  },
  // Craftables
  {
    id: 'chest',
    label: '箱子',
    sheet: 'craftables',
    sx: 2 * 16,
    sy: 16 * 16,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'prop',
  },
  {
    id: 'scarecrow',
    label: '稻草人',
    sheet: 'craftables',
    sx: 0,
    sy: 8 * 16,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'prop',
  },
  {
    id: 'campfire',
    label: '篝火',
    sheet: 'craftables',
    sx: 2 * 16,
    sy: 4 * 16,
    sw: 16,
    sh: 32,
    originX: 8,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'prop',
  },
  // Tall grass sprigs — Grass.cs (15×20); terrain grass is passable
  {
    id: 'grass_tuft_a',
    label: '高草 A',
    sheet: 'grass',
    sx: 0,
    sy: 0,
    sw: 15,
    sh: 20,
    originX: 7.5,
    originY: 17.5,
    ox: 8,
    oy: 14,
    category: 'plant',
    passable: true,
  },
  {
    id: 'grass_tuft_b',
    label: '高草 B',
    sheet: 'grass',
    sx: 15,
    sy: 0,
    sw: 15,
    sh: 20,
    originX: 7.5,
    originY: 17.5,
    ox: 8,
    oy: 14,
    category: 'plant',
    passable: true,
  },
  {
    id: 'grass_tuft_c',
    label: '高草 C',
    sheet: 'grass',
    sx: 30,
    sy: 0,
    sw: 15,
    sh: 20,
    originX: 7.5,
    originY: 17.5,
    ox: 8,
    oy: 14,
    category: 'plant',
    passable: true,
  },
  // Paths resource clumps — springobjects indices match ResourceClump
  // stump=600, hollowLog=602, boulder=672 (24-col sheet → getSourceRect then ×2×2).
  {
    id: 'stump',
    label: '树桩',
    sheet: 'springobjects',
    sx: 0 * 16,
    sy: 25 * 16,
    sw: 32,
    sh: 32,
    originX: 16,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'debris',
    tilesWide: 2,
    tilesHigh: 2,
  },
  {
    id: 'boulder',
    label: '巨石',
    sheet: 'springobjects',
    sx: 0 * 16,
    sy: 28 * 16,
    sw: 32,
    sh: 32,
    originX: 16,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'debris',
    tilesWide: 2,
    tilesHigh: 2,
  },
  {
    id: 'log_large',
    label: '大圆木',
    sheet: 'springobjects',
    sx: 2 * 16,
    sy: 25 * 16,
    sw: 32,
    sh: 32,
    originX: 16,
    originY: 32,
    ox: 8,
    oy: 16,
    category: 'debris',
    tilesWide: 2,
    tilesHigh: 2,
  },
]

export const OBJECT_BY_ID = Object.fromEntries(OBJECT_CATALOG.map((o) => [o.id, o])) as Record<
  string,
  GameObjectDef
>

/** Map property seasonal forage object index → catalog id (Beach Spring_Objects etc.). */
export const FORAGE_OBJECT_BY_INDEX: Record<number, string> = {
  372: 'beach_clam',
  382: 'forage_spice_berry',
  392: 'forage_crystal_fruit',
  393: 'beach_coral',
  394: 'beach_shell',
  397: 'beach_urchin',
  718: 'beach_mussel',
  723: 'beach_oyster',
}

export function forageCatalogId(objectIndex: number): string | null {
  return FORAGE_OBJECT_BY_INDEX[objectIndex] ?? null
}

export const SHEET_SRC: Record<SheetKey, string> = {
  bushes: '/game/bushes.png',
  tree1: '/game/tree1_spring.png',
  tree2: '/game/tree2_spring.png',
  tree3: '/game/tree3_spring.png',
  springobjects: '/game/springobjects.png',
  craftables: '/game/craftables.png',
  grass: '/game/grass.png',
  beach: '/game/maps/spring_beach.png',
  houses: '/game/buildings/houses.png',
  greenhouse: '/game/buildings/greenhouse_ruined.png',
  shipping_bin: '/game/buildings/shipping_bin.png',
  pet_bowl: '/game/buildings/pet_bowl.png',
}

/** Default Farm buildings (Data/Buildings-style footprints + source art). */
export type StructureDef = {
  id: string
  label: string
  sheet: SheetKey
  sx: number
  sy: number
  sw: number
  sh: number
  tilesWide: number
  tilesHigh: number
  /**
   * Data/Buildings `DrawOffset` in texture pixels.
   * World draw adds `drawOffset * (tileSize/16)` (vanilla: `* 4` at tileSize 64).
   */
  drawOffset?: { x: number; y: number }
  /**
   * Data/Buildings `SortTileOffset` — subtracts from building Y-sort so
   * passable porch/steps (CollisionMap `O`) draw behind the farmer.
   */
  sortTileOffset?: number
  /**
   * Data/Buildings `CollisionMap`: `X` blocked, `O` passable.
   * Rows = tilesHigh, cols = tilesWide. Null → all footprint tiles blocked.
   */
  collisionMap?: string[]
  /**
   * Custom building art (Sheet Annotator). When set, draw from this image
   * instead of SHEET_SRC[sheet] (sheet may be a placeholder).
   */
  customSrc?: string
  /** Full custom atlas pixel size (for CSS previews). */
  customSheetW?: number
  customSheetH?: number
  /**
   * Optional art occupancy inside SourceRect (atlas cells): `X` = draw, `O` = hole.
   * Size = (sw / cell) × (sh / cell). Omit / solid → draw full AABB.
   */
  artMask?: string[]
  /**
   * Data/Buildings `HumanDoor` — door tile relative to footprint top-left.
   * Omit or `{x:-1,y:-1}` = no entry. Interact on this tile; exit stand = door+(0,1).
   */
  humanDoor?: { x: number; y: number }
  /**
   * Data/Buildings `FadeWhenBehind`. Default true when omitted.
   */
  fadeWhenBehind?: boolean
  /** Data/Buildings `IndoorMap` (Maps asset name for instanced interior). */
  indoorMap?: string
  /** Data/Buildings `NonInstancedIndoorLocation` (global location name). */
  nonInstancedIndoorLocation?: string
}

/** True when HumanDoor is enabled (not omitted / not -1,-1). */
export function isStructureHumanDoorEnabled(
  door?: { x: number; y: number } | null,
): boolean {
  return !!door && door.x >= 0 && door.y >= 0
}

/**
 * World tile of a structure's HumanDoor, or null if disabled.
 * Honors reinforceStructureFootprint top-Y alignment.
 */
export function structureHumanDoorWorldTile(
  s: { id: string; x: number; y: number; tilesWide?: number; tilesHigh?: number },
  def: StructureDef,
): { x: number; y: number } | null {
  if (!isStructureHumanDoorEnabled(def.humanDoor)) return null
  const catalog = reinforceStructureFootprint(def)
  const h = Math.max(1, catalog.tilesHigh)
  const oldH = Math.max(1, s.tilesHigh ?? h)
  const topY = s.y + oldH - h
  return { x: s.x + def.humanDoor!.x, y: topY + def.humanDoor!.y }
}

export const STRUCTURE_CATALOG: StructureDef[] = [
  {
    id: 'farmhouse',
    label: '农舍',
    sheet: 'houses',
    sx: 0,
    sy: 0,
    sw: 160,
    sh: 144,
    tilesWide: 9,
    // Data/Buildings Farmhouse Size (9, 5) — not 9×4
    tilesHigh: 5,
    // houses.png has 16px empty pad on the left; vanilla shifts sprite left by 1 tile
    drawOffset: { x: -16, y: 2 },
    // Building.draw: sortY = (tileY+tilesHigh - SortTileOffset)*64 — porch walks in front
    sortTileOffset: 2,
    collisionMap: [
      'XXXXXXXXX',
      'XXXXXXXXX',
      'XXXXXXXXX',
      'XOOOOOOOX',
      'XXXXOOOXXX',
    ],
    // Data/Buildings Farmhouse HumanDoor / NonInstancedIndoorLocation
    humanDoor: { x: 5, y: 2 },
    fadeWhenBehind: true,
    indoorMap: 'FarmHouse',
    nonInstancedIndoorLocation: 'FarmHouse',
  },
  {
    id: 'greenhouse',
    label: '温室（未修好）',
    // Sheet is greenhouse_ruined.png (already cropped). Full Buildings\\Greenhouse
    // SourceRect for repaired art is (0,160,112,160) on the 240×320 atlas.
    sheet: 'greenhouse',
    sx: 0,
    sy: 0,
    sw: 112,
    sh: 160,
    tilesWide: 7,
    tilesHigh: 6,
    fadeWhenBehind: true,
    humanDoor: { x: 3, y: 5 },
    indoorMap: 'Greenhouse',
    nonInstancedIndoorLocation: 'Greenhouse',
  },
  {
    id: 'shipping_bin',
    label: '出货箱',
    sheet: 'shipping_bin',
    sx: 0,
    sy: 0,
    sw: 32,
    sh: 32,
    tilesWide: 2,
    tilesHigh: 1,
    fadeWhenBehind: true,
    // HumanDoor disabled (−1,−1)
  },
  {
    id: 'pet_bowl',
    label: '宠物碗',
    sheet: 'pet_bowl',
    sx: 0,
    sy: 0,
    sw: 32,
    sh: 32,
    tilesWide: 2,
    tilesHigh: 2,
    fadeWhenBehind: true,
  },
]

export const STRUCTURE_BY_ID = Object.fromEntries(
  STRUCTURE_CATALOG.map((s) => [s.id, s]),
) as Record<string, StructureDef>

/** Runtime extras from Sheet Annotator (admin / custom maps). */
const EXTRA_STRUCTURES: Record<string, StructureDef> = {}

export function registerExtraStructures(defs: StructureDef[]) {
  for (const k of Object.keys(EXTRA_STRUCTURES)) delete EXTRA_STRUCTURES[k]
  for (const d of defs) {
    if (d?.id) EXTRA_STRUCTURES[d.id] = d
  }
}

export function getStructureDef(id: string): StructureDef | undefined {
  return EXTRA_STRUCTURES[id] ?? STRUCTURE_BY_ID[id]
}

/** Admin catalog: which example map to browse (tileset + JSON). */
export type CatalogMapRef = {
  key: string
  label: string
  tileset: TilesetKey
  /** Local example JSON under public/ (relative URL). */
  exampleUrl: string
}

export const CATALOG_MAPS: CatalogMapRef[] = [
  {
    key: 'farm',
    label: '标准农场 Farm',
    tileset: 'outdoors',
    exampleUrl: '/game/examples/vanilla_farm.json',
  },
  {
    key: 'beach',
    label: '海滩 Beach',
    tileset: 'beach',
    exampleUrl: '/game/examples/vanilla_beach.json',
  },
  {
    key: 'forest',
    label: '温泉森林 Forest',
    tileset: 'outdoors',
    exampleUrl: '/game/examples/vanilla_forest.json',
  },
]

/** Annotation JSON keys (spring catalog) used by a tileset family. */
export function annotationSheetsForTileset(tileset: TilesetKey): string[] {
  if (tileset === 'beach') return ['spring_beach', 'spring_shadows']
  if (tileset === 'desert') return ['desert']
  return ['spring_outdoors', 'spring_outdoors2', 'spring_outdoors_extra', 'spring_shadows']
}

/** Placeables that belong on a given tileset family. */
export function objectsForTileset(tileset: TilesetKey): GameObjectDef[] {
  if (tileset === 'beach') {
    return OBJECT_CATALOG.filter((o) => o.category === 'beach' || o.sheet === 'beach')
  }
  if (tileset === 'desert') {
    return OBJECT_CATALOG.filter((o) => o.sheet === 'craftables' || o.category === 'prop')
  }
  // outdoors / farm — exclude beach-only props
  return OBJECT_CATALOG.filter((o) => o.category !== 'beach' && o.sheet !== 'beach')
}

/** Buildings typically placeable on this tileset (farm structures vs none on beach). */
export function structuresForTileset(tileset: TilesetKey): StructureDef[] {
  if (tileset === 'beach' || tileset === 'desert') return []
  return STRUCTURE_CATALOG
}

export type MapStructure = {
  id: string
  x: number
  y: number
  tilesWide?: number
  tilesHigh?: number
  /** Per-instance CollisionMap; omit → StructureDef.collisionMap / full solid. */
  collisionMap?: string[]
}

/** True when artMask is missing or every cell is X (full AABB). */
export function isSolidArtMask(
  map: string[] | undefined | null,
  cols: number,
  rows: number,
): boolean {
  if (!map?.length) return true
  const w = Math.max(1, cols | 0)
  const h = Math.max(1, rows | 0)
  const solid = 'X'.repeat(w)
  if (map.length !== h) return false
  for (let y = 0; y < h; y++) {
    if ((map[y] ?? '').length !== w) return false
    if (map[y] !== solid) return false
  }
  return true
}

/** CSS mask so AABB previews punch O cells out of irregular buildings. */
export function artMaskCssMask(mask: string[] | undefined | null): Record<string, string> {
  if (!mask?.length) return {}
  const h = mask.length
  const w = mask[0]?.length ?? 0
  if (!w || isSolidArtMask(mask, w, h)) return {}
  const parts: string[] = []
  for (let y = 0; y < h; y++) {
    const line = mask[y] ?? ''
    for (let x = 0; x < w; x++) {
      if (line[x] === 'X') {
        parts.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="white"/>`)
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${parts.join('')}</svg>`
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  return {
    WebkitMaskImage: url,
    maskImage: url,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  }
}

/** Draw building with vanilla bottom-aligned footprint (Building.draw). */
export function drawStructure(
  ctx: CanvasRenderingContext2D,
  sheets: Partial<Record<SheetKey, HTMLImageElement | null>>,
  def: StructureDef,
  tileX: number,
  tileY: number,
  tileSize = 64,
  alpha = 1,
  customImages?: Record<string, HTMLImageElement | null>,
) {
  const img = def.customSrc ? (customImages?.[def.id] ?? null) : sheets[def.sheet]
  if (!img) return
  const z = tileSize / 16
  const dw = def.sw * z
  const dh = def.sh * z
  // Building.draw: origin bottom-left of footprint + DrawOffset * 4
  const ox = (def.drawOffset?.x ?? 0) * z
  const oy = (def.drawOffset?.y ?? 0) * z
  const dx = tileX * tileSize + ox
  const dy = tileY * tileSize + def.tilesHigh * tileSize - dh + oy
  ctx.save()
  ctx.globalAlpha = alpha
  // Custom sheet buildings already have transparent pixels in the PNG — blit the
  // full source rect. Cell-by-cell artMask drawing punches holes when the mask
  // misses edge pixels and makes roofs look incomplete.
  if (def.customSrc) {
    ctx.drawImage(img, def.sx, def.sy, def.sw, def.sh, dx, dy, dw, dh)
    ctx.restore()
    return
  }
  const mask = def.artMask
  const cols = mask?.[0]?.length ?? 0
  const rows = mask?.length ?? 0
  if (mask && cols > 0 && rows > 0 && !isSolidArtMask(mask, cols, rows)) {
    const cw = def.sw / cols
    const ch = def.sh / rows
    for (let r = 0; r < rows; r++) {
      const line = mask[r] ?? ''
      for (let c = 0; c < cols; c++) {
        if (line[c] !== 'X') continue
        ctx.drawImage(
          img,
          def.sx + c * cw,
          def.sy + r * ch,
          cw,
          ch,
          dx + c * cw * z,
          dy + r * ch * z,
          cw * z,
          ch * z,
        )
      }
    }
  } else {
    ctx.drawImage(img, def.sx, def.sy, def.sw, def.sh, dx, dy, dw, dh)
  }
  ctx.restore()
}

export function structureBlocksTile(
  structures: MapStructure[],
  tx: number,
  ty: number,
): boolean {
  for (const s of structures) {
    const raw = getStructureDef(s.id)
    // Prefer catalog Size (with walk-behind overhang). Stale taller placement bakes
    // used to block the northern roof zone so the farmer could never enter the fade rect.
    const catalog = raw ? reinforceStructureFootprint(raw) : null
    const w = Math.max(1, catalog?.tilesWide ?? s.tilesWide ?? 1)
    const h = Math.max(1, catalog?.tilesHigh ?? s.tilesHigh ?? 1)
    const oldH = Math.max(1, s.tilesHigh ?? h)
    const topY = s.y + oldH - h
    if (tx >= s.x && tx < s.x + w && ty >= topY && ty < topY + h) {
      const map = (catalog?.collisionMap?.length ? catalog.collisionMap : null) ??
        (s.collisionMap?.length ? s.collisionMap : null)
      if (map?.length) {
        const row = map[ty - topY]
        const cell = row?.[tx - s.x]
        // O = passable (Building CollisionMap); anything else blocks
        return cell !== 'O'
      }
      return true
    }
  }
  return false
}

/**
 * Sync a placed structure’s baked footprint to the current def without moving the
 * building’s ground line (bottom edge stays fixed when tilesHigh changes).
 */
export function syncStructurePlacementFootprint<
  T extends { id: string; x: number; y: number; tilesWide?: number; tilesHigh?: number; collisionMap?: string[] },
>(s: T, def: StructureDef | undefined | null): T {
  if (!def) return s
  const aligned = reinforceStructureFootprint(def)
  const oldH = Math.max(1, s.tilesHigh ?? aligned.tilesHigh ?? 1)
  const newH = Math.max(1, aligned.tilesHigh ?? 1)
  const newW = Math.max(1, aligned.tilesWide ?? s.tilesWide ?? 1)
  const y = Math.max(0, s.y + oldH - newH)
  return {
    ...s,
    x: s.x,
    y,
    tilesWide: newW,
    tilesHigh: newH,
    collisionMap: aligned.collisionMap?.length
      ? [...aligned.collisionMap]
      : s.collisionMap,
  }
}

/** Whether a Paths / object placement blocks walking (Object.isPassable). */
export function isPlacementPassable(id: string, passableOverride?: boolean): boolean {
  if (typeof passableOverride === 'boolean') return passableOverride
  return OBJECT_BY_ID[id]?.passable === true
}

/** Build tile occupancy for solid placements (trees, rocks, clumps, …). */
export function buildPlacementBlockSet(
  placements: {
    x: number
    y: number
    id: string
    passable?: boolean
    tilesWide?: number
    tilesHigh?: number
  }[],
): Set<string> {
  const blocked = new Set<string>()
  for (const p of placements) {
    const def = OBJECT_BY_ID[p.id]
    if (!def) continue
    if (isPlacementPassable(p.id, p.passable)) continue
    const tw = p.tilesWide ?? def.tilesWide ?? 1
    const th = p.tilesHigh ?? def.tilesHigh ?? 1
    for (let dy = 0; dy < th; dy++) {
      for (let dx = 0; dx < tw; dx++) {
        blocked.add(`${p.x + dx},${p.y + dy}`)
      }
    }
  }
  return blocked
}

/** Solid X×Y footprint CollisionMap (all blocked). */
export function solidCollisionMap(tilesWide: number, tilesHigh: number): string[] {
  const w = Math.max(1, tilesWide | 0)
  const h = Math.max(1, tilesHigh | 0)
  const row = 'X'.repeat(w)
  return Array.from({ length: h }, () => row)
}

/** Count X cells in a CollisionMap. */
export function countBlockedCollisionCells(map: string[] | undefined | null): number {
  let n = 0
  for (const row of map ?? []) for (const ch of row) if (ch === 'X') n++
  return n
}

/**
 * Suggest ground Size + CollisionMap from art silhouette (Sheet Annotator default).
 * Leaves the top ~35% as walk-behind overhang; footprint uses art-solid cells as blocked,
 * with a solid foundation band on the bottom so tall houses aren't a 1-row porch of O's.
 */
export function suggestBuildingFootprint(
  artMask: string[] | undefined | null,
  artCols: number,
  artRows: number,
): {
  tilesWide: number
  tilesHigh: number
  collisionMap: string[]
  sortTileOffset: number
} {
  const cols = Math.max(1, artCols | 0)
  const rows = Math.max(1, artRows | 0)
  return effectiveStructureCollision({
    id: '_suggest',
    label: '',
    sheet: 'houses',
    sx: 0,
    sy: 0,
    sw: cols * 16,
    sh: rows * 16,
    tilesWide: cols,
    tilesHigh: 1,
    artMask: artMask?.length ? artMask : solidCollisionMap(cols, rows),
    collisionMap: solidCollisionMap(cols, 1),
  })
}

/**
 * True when footprint is too thin for tall art (classic bug: 1×N row of mostly O → walk into house).
 */
export function isWeakBuildingFootprint(
  tilesWide: number,
  tilesHigh: number,
  collisionMap: string[] | undefined | null,
  artRows: number,
): boolean {
  const tw = Math.max(1, tilesWide | 0)
  const th = Math.max(1, tilesHigh | 0)
  const ah = Math.max(1, artRows | 0)
  if (ah >= 3 && th <= 1) return true
  const blocked = countBlockedCollisionCells(collisionMap)
  if (ah > th + 1 && blocked < Math.max(1, Math.floor(tw * th * 0.2))) return true
  return false
}

/** Align footprint with art body + painted collision (see effectiveStructureCollision).
 *  Only repairs clearly broken/legacy stubs — never overwrite an authored CollisionMap.
 *  Always keeps a northern walk-behind overhang on tall art so UpdateTransparency can fade.
 */
export function reinforceStructureFootprint(def: StructureDef): StructureDef {
  const artRows = Math.max(1, Math.round((def.sh || 16) / 16) || def.tilesHigh || 1)
  let next: StructureDef = def
  // Size must stay shorter than sprite on tall buildings (vanilla farmhouse etc.).
  if (artRows > 2) {
    const maxFoot = Math.max(1, artRows - Math.max(1, Math.floor(artRows * 0.25)))
    const th = Math.max(1, def.tilesHigh | 0 || 1)
    if (th > maxFoot) {
      const tw = Math.max(1, def.tilesWide | 0 || 1)
      const full = normalizeCollisionMap(
        def.collisionMap ?? solidCollisionMap(tw, th),
        tw,
        th,
      )
      const sliced = full.length > maxFoot ? full.slice(full.length - maxFoot) : full
      next = {
        ...def,
        tilesHigh: maxFoot,
        collisionMap: normalizeCollisionMap(sliced, tw, maxFoot),
        sortTileOffset:
          typeof def.sortTileOffset === 'number'
            ? Math.min(def.sortTileOffset, Math.max(0, maxFoot - 1))
            : def.sortTileOffset,
      }
    }
  }
  if (!isWeakBuildingFootprint(next.tilesWide, next.tilesHigh, next.collisionMap, artRows)) {
    return next
  }
  const eff = effectiveStructureCollision(next)
  if (
    eff.tilesWide === next.tilesWide &&
    eff.tilesHigh === next.tilesHigh &&
    (next.collisionMap ?? []).join('|') === eff.collisionMap.join('|')
  ) {
    return next
  }
  return {
    ...next,
    tilesWide: eff.tilesWide,
    tilesHigh: eff.tilesHigh,
    collisionMap: eff.collisionMap,
    sortTileOffset: eff.sortTileOffset,
  }
}

/**
 * Collision actually used in-game / when syncing placements.
 * - Footprint height follows solid art from the bottom (not a stubby 1–4 row porch)
 * - When painted CollisionMap is much sparser than the art silhouette, use art solids
 *   so “what you selected on the sprite” matches blocking.
 */
export function effectiveStructureCollision(def: StructureDef): {
  tilesWide: number
  tilesHigh: number
  collisionMap: string[]
  sortTileOffset: number
} {
  const cols = Math.max(1, Math.round(def.sw / 16) || def.tilesWide || 1)
  const rows = Math.max(1, Math.round(def.sh / 16) || def.tilesHigh || 1)
  const art = normalizeCollisionMap(
    def.artMask?.length ? def.artMask : solidCollisionMap(cols, rows),
    cols,
    rows,
  )

  // How tall the solid body is, counting up from the bottom.
  let solidFoot = 1
  for (let r = rows - 1; r >= 0; r--) {
    const xs = (art[r] ?? '').split('').filter((ch) => ch === 'X').length
    if (xs >= Math.max(1, Math.floor(cols * 0.25))) solidFoot = rows - r
    else if (rows - r >= 2) break
  }
  // Keep a northern walk-behind overhang (~25% or at least 1 on tall art).
  const maxFoot = rows <= 2 ? rows : Math.max(1, rows - Math.max(1, Math.floor(rows * 0.25)))
  const artFootH = Math.max(1, Math.min(solidFoot, maxFoot))

  const paintedH = Math.max(1, Math.min(rows, def.tilesHigh | 0 || 1))
  const footH = Math.max(paintedH, artFootH)
  const footW = Math.max(1, def.tilesWide | 0 || cols)

  const artSlice: string[] = []
  const start = rows - footH
  for (let r = 0; r < footH; r++) {
    const src = art[start + r] ?? ''
    let line = ''
    for (let c = 0; c < footW; c++) line += src[c] === 'X' ? 'X' : 'O'
    artSlice.push(line)
  }

  const painted = normalizeCollisionMap(
    def.collisionMap ?? solidCollisionMap(footW, paintedH),
    footW,
    paintedH,
  )
  // Pad painted up to footH (northern rows empty → O)
  const paintedFull: string[] = []
  const pad = Math.max(0, footH - paintedH)
  for (let i = 0; i < pad; i++) paintedFull.push('O'.repeat(footW))
  for (const row of painted) {
    let line = row
    if (line.length < footW) line = line.padEnd(footW, 'O')
    paintedFull.push(line.slice(0, footW))
  }

  const paintedXs = countBlockedCollisionCells(paintedFull)
  const artXs = countBlockedCollisionCells(artSlice)
  // Prefer art silhouette when paint is clearly a stub vs the visible body.
  const useArt = artXs > 0 && paintedXs < artXs * 0.6
  const collisionMap = useArt
    ? artSlice
    : // Union: art solid OR painted X (doors: paint O on art X to carve — only when paint denser)
      artSlice.map((row, ri) => {
        const p = paintedFull[ri] ?? ''
        let line = ''
        for (let c = 0; c < footW; c++) {
          if (p[c] === 'O' && paintedXs >= artXs * 0.6) line += 'O'
          else if (p[c] === 'X' || row[c] === 'X') line += 'X'
          else line += 'O'
        }
        return line
      })

  let sort = 0
  for (let r = collisionMap.length - 1; r >= 0; r--) {
    if ((collisionMap[r] ?? '').includes('O')) sort++
    else break
  }
  return {
    tilesWide: footW,
    tilesHigh: footH,
    collisionMap,
    sortTileOffset:
      typeof def.sortTileOffset === 'number'
        ? Math.min(def.sortTileOffset, Math.max(0, footH - 1))
        : Math.min(sort, Math.max(0, footH - 1)),
  }
}

/** Normalize CollisionMap to exact w×h; missing cells default to X. */
export function normalizeCollisionMap(
  map: string[] | undefined | null,
  tilesWide: number,
  tilesHigh: number,
): string[] {
  const w = Math.max(1, tilesWide | 0)
  const h = Math.max(1, tilesHigh | 0)
  const out: string[] = []
  for (let y = 0; y < h; y++) {
    const src = map?.[y] ?? ''
    let row = ''
    for (let x = 0; x < w; x++) {
      row += src[x] === 'O' ? 'O' : 'X'
    }
    out.push(row)
  }
  return out
}

/** Toggle one cell in a CollisionMap (X ↔ O). */
export function toggleCollisionCell(map: string[], col: number, row: number): string[] {
  const next = map.map((r) => r.split(''))
  const cell = next[row]?.[col]
  if (!cell) return map
  next[row]![col] = cell === 'O' ? 'X' : 'O'
  return next.map((r) => r.join(''))
}

/**
 * Vanilla-like isCollidingPosition for the farmer AABB:
 * sample BB corners against Back/Buildings/structures/objects.
 */
export function isFarmerCollidingAt(
  standingX: number,
  standingY: number,
  ground: number[][],
  buildings: number[][],
  mapW: number,
  mapH: number,
  structures: MapStructure[],
  placementBlocks: Set<string>,
  tileSize = 64,
): boolean {
  const bb = farmerBoundingBox(standingX, standingY)
  const left = bb.x
  const top = bb.y
  const right = bb.x + bb.w
  const bottom = bb.y + bb.h
  // Mirror C# Rectangle.Right/Bottom (X+Width / Y+Height) tile division.
  const tiles: Array<[number, number]> = [
    [Math.floor(left / tileSize), Math.floor(top / tileSize)],
    [Math.floor(right / tileSize), Math.floor(top / tileSize)],
    [Math.floor(left / tileSize), Math.floor(bottom / tileSize)],
    [Math.floor(right / tileSize), Math.floor(bottom / tileSize)],
  ]
  if (bb.w > tileSize) {
    const midX = Math.floor((left + right) / 2 / tileSize)
    tiles.push([midX, Math.floor(top / tileSize)], [midX, Math.floor(bottom / tileSize)])
  }
  const seen = new Set<string>()
  for (const [tx, ty] of tiles) {
    const key = `${tx},${ty}`
    if (seen.has(key)) continue
    seen.add(key)
    if (!canStandAt(tx, ty, ground, buildings, mapW, mapH)) return true
    if (structureBlocksTile(structures, tx, ty)) return true
    if (placementBlocks.has(key)) return true
  }
  return false
}

/** Image assets used when viewing/editing a scene (paths are under admin public/). */
export type SceneAssetRef = {
  id: string
  label: string
  src: string
  role: string
}

export function sceneAssetsForTileset(tileset: TilesetKey, season: MapSeason): SceneAssetRef[] {
  const out: SceneAssetRef[] = []
  const primary = baseSheetForTileset(tileset, season)
  const meta = MAP_SHEETS[primary]
  out.push({
    id: primary,
    label: meta.label,
    src: meta.src,
    role: tileset === 'beach' ? '主图集 · Back / Buildings / Front / AlwaysFront' : '主图集 · 地表',
  })

  // Vanilla: GameLocation.drawWater samples LooseSprites/Cursors (mouseCursors),
  // not a map tileset / AnimatedTile / Object type. We expose the extracted strip as a sheet.
  out.push({
    id: 'water_overlay',
    label: '水面波纹膜',
    src: '/game/water_overlay.png',
    role: 'GameLocation.drawWater · mouseCursors（LooseSprites/Cursors）水格叠层，非地图瓦片类型',
  })

  if (tileset === 'outdoors') {
    const beachKey = `${season}_beach` as MapSheetKey
    const beach = MAP_SHEETS[beachKey]
    out.push({
      id: beachKey,
      label: beach.label,
      src: beach.src,
      role: '海滩叠层（海滩农场等混合图）',
    })
    const outdoors2Key = `${season}_outdoors2` as MapSheetKey
    const outdoors2 = MAP_SHEETS[outdoors2Key]
    out.push({
      id: outdoors2Key,
      label: outdoors2.label,
      src: outdoors2.src,
      role: '温泉森林 outdoors2（悬崖 / 灌木 / 土坡）',
    })
    const shadowsKey = `${season}_shadows` as MapSheetKey
    const shadows = MAP_SHEETS[shadowsKey]
    out.push({
      id: shadowsKey,
      label: shadows.label,
      src: shadows.src,
      role: '阴影层（Back2 / Buildings2）',
    })
    const waterfallsKey = `${season}_waterfalls` as MapSheetKey
    const waterfalls = MAP_SHEETS[waterfallsKey]
    out.push({
      id: waterfallsKey,
      label: waterfalls.label,
      src: waterfalls.src,
      role: '瀑布（Forest Front / AlwaysFront AnimatedTile）',
    })
    const islandKey = `${season}_island` as MapSheetKey
    const island = MAP_SHEETS[islandKey]
    out.push({
      id: islandKey,
      label: island.label,
      src: island.src,
      role: '海岛图集（离岛 / 礁石）',
    })
    out.push({
      id: 'flooring',
      label: '地板 / 小路',
      src: '/game/flooring.png',
      role: '泥土小路等地板 autotile',
    })
    out.push({
      id: 'hoeDirt',
      label: season === 'winter' ? '耕地（雪）' : '耕地',
      src: hoeDirtSrc(season),
      role: 'TerrainFeatures/hoeDirt',
    })
    out.push(
      { id: 'bushes', label: '灌木', src: SHEET_SRC.bushes, role: '物体' },
      { id: 'springobjects', label: '春季物品', src: SHEET_SRC.springobjects, role: '物体' },
      { id: 'craftables', label: '制造物', src: SHEET_SRC.craftables, role: '物体' },
      { id: 'tree1', label: '橡树', src: SHEET_SRC.tree1, role: '物体' },
      { id: 'tree2', label: '枫树', src: SHEET_SRC.tree2, role: '物体' },
      { id: 'tree3', label: '松树', src: SHEET_SRC.tree3, role: '物体' },
      { id: 'grass', label: '草', src: SHEET_SRC.grass, role: '物体' },
      { id: 'houses', label: '农舍图集', src: SHEET_SRC.houses, role: '建筑' },
      { id: 'greenhouse', label: '温室', src: SHEET_SRC.greenhouse, role: '建筑' },
      { id: 'shipping_bin', label: '出货箱', src: SHEET_SRC.shipping_bin, role: '建筑' },
      { id: 'pet_bowl', label: '宠物碗', src: SHEET_SRC.pet_bowl, role: '建筑' },
    )
  }

  if (tileset === 'beach') {
    out.push(
      { id: 'springobjects', label: '春季物品', src: SHEET_SRC.springobjects, role: '物体' },
      { id: 'craftables', label: '制造物', src: SHEET_SRC.craftables, role: '物体' },
    )
  }

  return out
}

/** Strip seasonal prefix: summer_outdoors → outdoors, desert stays desert. */
export function mapSheetFamily(sheetId: string): string {
  return sheetId.replace(/^(spring|summer|fall|winter)_/, '')
}

/** Map atlas id → MapTileKind; null for object/building/special sheets. */
export function mapTileKindForSheetId(sheetId: string): MapTileKind | null {
  const f = mapSheetFamily(sheetId)
  if (f === 'outdoors') return 'outdoors'
  if (f === 'outdoors2') return 'outdoors2'
  if (f === 'outdoors_extra') return 'outdoors_extra'
  if (f === 'beach') return 'beach'
  if (f === 'shadows') return 'shadows'
  if (f === 'waterfalls') return 'waterfalls'
  if (f === 'island') return 'island'
  if (f === 'desert' || sheetId === 'desert') return 'desert'
  return null
}

/** xTile AnimatedTile playback (Layer.Draw advances by FrameInterval). */
export type AnimatedTileDef = { interval: number; frames: number[] }
export type AnimatedTilesByLayer = Record<string, Record<string, AnimatedTileDef>>

export function resolveAnimatedTileId(
  layer: string,
  tx: number,
  ty: number,
  staticId: number,
  animated: AnimatedTilesByLayer | null | undefined,
  timeMs: number,
): number {
  if (!staticId || !animated) return staticId
  const def = animated[layer]?.[`${tx},${ty}`]
  if (!def?.frames?.length) return staticId
  const interval = def.interval > 0 ? def.interval : 250
  const i = Math.floor(timeMs / interval) % def.frames.length
  return def.frames[i] ?? staticId
}

export function animatedTilesNeedRedraw(animated: AnimatedTilesByLayer | null | undefined): boolean {
  if (!animated) return false
  for (const layer of Object.values(animated)) {
    if (layer && Object.keys(layer).length) return true
  }
  return false
}

/** Season sheet for beach placeables (same art family as map ground). */
export function beachObjectSheet(season: MapSeason): MapSheetKey {
  return resolveSheetForSeason('spring_beach', season)
}

export function drawGameObject(
  ctx: CanvasRenderingContext2D,
  sheets: Partial<Record<SheetKey, HTMLImageElement | null>>,
  def: GameObjectDef,
  tileX: number,
  tileY: number,
  tileSize = 16,
  alpha = 1,
) {
  const img = sheets[def.sheet]
  if (!img) return
  // Object defs are authored in 16px source space; scale to world tileSize (vanilla 64).
  const z = tileSize / 16
  const ox = (def.ox ?? 8) * z
  const oy = (def.oy ?? 16) * z
  const originX = (def.originX ?? def.sw / 2) * z
  const originY = (def.originY ?? def.sh) * z
  const dx = tileX * tileSize + ox - originX
  const dy = tileY * tileSize + oy - originY
  ctx.save()
  ctx.globalAlpha = alpha
  if (def.stump) {
    const stump = def.stump
    ctx.drawImage(
      img,
      stump.sx,
      stump.sy,
      stump.sw,
      stump.sh,
      tileX * tileSize + stump.ox * z,
      tileY * tileSize + stump.oy * z,
      stump.sw * z,
      stump.sh * z,
    )
  }
  ctx.drawImage(img, def.sx, def.sy, def.sw, def.sh, dx, dy, def.sw * z, def.sh * z)
  ctx.restore()
}

export function computeSameTileMask(
  tx: number,
  ty: number,
  mapW: number,
  mapH: number,
  matches: (x: number, y: number) => boolean,
): number {
  const N = 1
  const E = 2
  const S = 4
  const W = 8
  let mask = 0
  // HoeDirt.cs: cardinals only; off-map does not count as neighbor
  if (ty > 0 && matches(tx, ty - 1)) mask |= N
  if (tx < mapW - 1 && matches(tx + 1, ty)) mask |= E
  if (ty < mapH - 1 && matches(tx, ty + 1)) mask |= S
  if (tx > 0 && matches(tx - 1, ty)) mask |= W
  return mask
}

const SHEET_PIXEL_SIZE: Record<SheetKey, { w: number; h: number }> = {
  bushes: { w: 128, h: 352 },
  tree1: { w: 48, h: 160 },
  tree2: { w: 48, h: 160 },
  tree3: { w: 48, h: 160 },
  springobjects: { w: 384, h: 544 },
  craftables: { w: 128, h: 736 },
  grass: { w: 66, h: 120 },
  beach: { w: 272, h: 496 },
  houses: { w: 272, h: 432 },
  greenhouse: { w: 112, h: 160 },
  shipping_bin: { w: 32, h: 32 },
  pet_bowl: { w: 96, h: 128 },
}

/** Atlas grid size for a placeable sheet (16px cells). */
export function sheetAtlasGrid(sheet: SheetKey, tileSize = 16): { cols: number; rows: number } {
  const p = SHEET_PIXEL_SIZE[sheet]
  if (!p) return { cols: 1, rows: 1 }
  return {
    cols: Math.max(1, Math.ceil(p.w / tileSize)),
    rows: Math.max(1, Math.ceil(p.h / tileSize)),
  }
}

/** Cell keys covered by a source rect (and optional art mask). */
export function spriteRectCellKeys(
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tileSize = 16,
  artMask?: string[] | null,
): string[] {
  const c0 = Math.floor(sx / tileSize)
  const r0 = Math.floor(sy / tileSize)
  const cw = Math.max(1, Math.round(sw / tileSize))
  const rh = Math.max(1, Math.round(sh / tileSize))
  const out: string[] = []
  for (let r = 0; r < rh; r++) {
    for (let c = 0; c < cw; c++) {
      if (artMask?.length) {
        const row = artMask[r] ?? ''
        if (row[c] !== 'X') continue
      }
      out.push(`${c0 + c},${r0 + r}`)
    }
  }
  return out
}

/** CSS sprite preview — keeps source aspect; do not force a square that CSS can squash. */
export function objectPreviewStyle(def: GameObjectDef, box = 48) {
  const sheet = SHEET_PIXEL_SIZE[def.sheet]
  const scale = Math.min(box / Math.max(1, def.sw), box / Math.max(1, def.sh))
  const w = Math.max(1, Math.round(def.sw * scale))
  const h = Math.max(1, Math.round(def.sh * scale))
  const sx = Math.round(def.sx * scale)
  const sy = Math.round(def.sy * scale)
  return {
    width: `${w}px`,
    height: `${h}px`,
    minWidth: `${w}px`,
    minHeight: `${h}px`,
    flexShrink: '0',
    backgroundImage: `url(${assetUrl(SHEET_SRC[def.sheet])})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${Math.round(sheet.w * scale)}px ${Math.round(sheet.h * scale)}px`,
    backgroundPosition: `${-sx}px ${-sy}px`,
    imageRendering: 'pixelated' as const,
  }
}

/** CSS sprite preview for STRUCTURE_CATALOG (buildings). */
export function structurePreviewStyle(def: StructureDef, box = 72) {
  const sheet = def.customSrc
    ? {
        w: def.customSheetW ?? def.sx + def.sw,
        h: def.customSheetH ?? def.sy + def.sh,
      }
    : SHEET_PIXEL_SIZE[def.sheet]
  const scale = Math.min(box / Math.max(1, def.sw), box / Math.max(1, def.sh))
  const w = Math.max(1, Math.round(def.sw * scale))
  const h = Math.max(1, Math.round(def.sh * scale))
  const sx = Math.round(def.sx * scale)
  const sy = Math.round(def.sy * scale)
  return {
    width: `${w}px`,
    height: `${h}px`,
    minWidth: `${w}px`,
    minHeight: `${h}px`,
    flexShrink: '0',
    backgroundImage: `url(${assetUrl(def.customSrc || SHEET_SRC[def.sheet])})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${Math.round(sheet.w * scale)}px ${Math.round(sheet.h * scale)}px`,
    backgroundPosition: `${-sx}px ${-sy}px`,
    imageRendering: 'pixelated' as const,
    ...artMaskCssMask(def.artMask),
  }
}
