import type { Species } from './orchard'
import type { NorthBuilding } from './northYard'
import { nearNeighbour } from './cityContext'
import type { YardBuilding, WestWing } from './services'
import { residence, residenceNumber } from './cityResidences'
import { insideTrack } from './cityTrack'
import { adminCars, gymCars } from './cityParking'
import { layoutBinhai } from './binhaiLayout'
import type { GameMapData, MapLightSeed } from '../api'
import { GROUND_BORDER, GROUND_GRASS, GROUND_WATER } from '../gameContent'

export const campuses = [
  { mapKey: 'machangdao', label: '五大道（马场道）校区' },
  { mapKey: 'binhai', label: '滨海校区' },
] as const
type CampusKey = (typeof campuses)[number]['mapKey']
export function isCampus(key: string): key is CampusKey {
  return campuses.some((c) => c.mapKey === key)
}

export type Point = { x: number; y: number }
export type Group = '校门' | '教学' | '生活' | '宿舍' | '文体'
export type Spot = Point & {
  name: string
  detail: string
  group: Group
  stamp: boolean
  destination?: CampusKey
}
type Building =
  | 'clock'
  | 'museum'
  | 'library'
  | 'tower'
  | 'hall'
  | 'gym'
  | 'dorm'
  | 'cafe'
  | 'pavilion'
  | 'yifu'
export type Kind =
  | Building
  | 'tree'
  | 'bush'
  | 'blossom'
  | 'willow'
  | 'lamp'
  | 'bench'
  | 'flowers'
  | 'bus'
  | 'courier'
  | 'fountain'
  | 'motto'
  | 'gate'
export type Facing = 'north' | 'east' | 'west' | 'south'
export type Prop = Point & {
  kind: Kind
  width: number
  name: string
  campus: CampusKey
  depth?: number
  yard?: YardBuilding
  west?: WestWing
  northYard?: NorthBuilding
  eastEdge?: 'east' | 'south' | 'pale'
  species?: Species
  northResidence?: 'rear' | 'link'
  section?: 'north' | 'south' | 'side' | 'arcade' | 'curve' | 'annex'
  entrance?: Point & { facing: Facing }
}
export type Surface = 'grass' | 'paving' | 'brick' | 'lake' | 'bridge' | 'track' | 'square' | 'court'
export type Campus = ReturnType<typeof emptyCampus>
type Coord = [number, number]

// Street grid aligned to the campus axes. Distances are game units.
// 2025 plans and gate diagrams: https://bhws.tjfsu.edu.cn/p.jsp?id=5820&type=2
// https://www.tjfsu.edu.cn/2025/0223/c18a9156/page.htm
// Road names and dorms: https://bhws.tjfsu.edu.cn/p.jsp?id=4953&type=2
function emptyCampus(mapKey: CampusKey) {
  const binhai = mapKey === 'binhai'
  const width = binhai ? 121 : 125
  const height = binhai ? 211 : 104
  const label = campuses.find((c) => c.mapKey === mapKey)!.label
  const grid = <T>(initial: T) => Array.from({ length: height }, () => Array<T>(width).fill(initial))
  const ground = grid<number>(GROUND_BORDER)
  const terrain = grid<Surface>('grass')
  const roads: { name: string; points: Coord[]; radius: number; surface: Surface }[] = []
  const streets = grid('')
  const centers = grid(false)
  const props: Prop[] = []
  const lights: MapLightSeed[] = []
  const spots: Spot[] = []
  const signs: (Point & { text: string })[] = []
  const courts: (Point & { w: number; h: number })[] = []
  const track = binhai ? { x: 66, y: 73, w: 23, h: 31 } : { x: 48, y: 61, w: 23, h: 32 }
  const spawn = binhai ? { x: 56, y: 188 } : { x: 89, y: 94 }

  const data = {
    width,
    height,
    ground,
    lights,
    mapKey,
    label,
    tilesetKey: 'outdoors',
    spawnX: (spawn.x + 0.5) * 16,
    spawnY: (spawn.y + 0.625) * 16,
  } satisfies GameMapData
  return { data, mapKey, label, terrain, props, track, spots, courts, signs, streets, roads, centers, spawn }
}

export function buildCampus(mapKey: CampusKey) {
  const map = emptyCampus(mapKey)
  if (mapKey === 'binhai') {
    layoutBinhai(map)
    return map
  }
  const {
    data: { ground, lights, width, height },
    props,
    terrain,
    streets,
    centers,
    spots,
    signs,
    courts,
    track,
    spawn,
  } = map
  function sign(x: number, y: number, text: string) {
    signs.push({ x, y, text })
  }
  // The walkable surface is explicitly painted. A lawn, courtyard wall or
  // sports field can never become a shortcut between two unrelated streets.
  function fill(x: number, y: number, w: number, h: number, surface: Surface, street = '') {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        terrain[j][i] = surface
        ground[j][i] = surface === 'lake' ? GROUND_WATER : street ? GROUND_GRASS : GROUND_BORDER
        streets[j][i] = street
      }
  }
  fill(track.x, track.y, track.w, track.h, 'track')
  function court(x: number, y: number, w: number, h: number) {
    courts.push({ x, y, w, h })
    fill(x, y, w, h, 'court')
  }
  function road(name: string, points: Coord[], radius = 1, surface: Surface = 'paving') {
    map.roads.push({ name, points, radius, surface })
    for (let k = 1; k < points.length; k++) {
      const [x, y] = points[k - 1],
        [u, v] = points[k]
      const steps = Math.max(Math.abs(u - x), Math.abs(v - y))
      for (let j = 0; j <= steps; j++) {
        const a = Math.round(x + ((u - x) * j) / steps),
          b = Math.round(y + ((v - y) * j) / steps)
        fill(a - radius, b - radius, radius * 2 + 1, radius * 2 + 1, surface, name)
        centers[b][a] = true
      }
    }
  }
  function prop(kind: Kind, x: number, y: number, w = 1, depth = 1, name = '') {
    const item: Prop = { kind, x, y, width: w, depth, name, campus: mapKey }
    props.push(item)
    for (let j = y - depth; j < y; j++)
      for (let i = x - (w >> 1); i <= x + (w >> 1); i++) {
        ground[j][i] = GROUND_BORDER
        centers[j][i] = false
      }
    if (kind === 'lamp') lights.push({ x, y: y - 3, radius: 0.64, texture: 4 })
    if (kind === 'gate') lights.push({ x, y: y - 2, radius: 0.81, texture: 4 })
    return item
  }
  function point(name: string, group: Group, x: number, y: number, detail: string, stamp = false) {
    spots.push({ name, group, x, y, detail, stamp })
  }
  function place(
    kind: Building,
    x: number,
    y: number,
    w: number,
    name: string,
    group: Group,
    detail: string,
    stamp = false,
    door: Coord = [x, y],
    footprintDepth?: number,
  ) {
    const depth =
      footprintDepth ??
      residence[residenceNumber(name) - 1]?.depth ??
      (kind === 'pavilion' ? 2 : kind === 'yifu' || kind === 'tower' ? 7 : kind === 'gym' ? 6 : 4)
    const building = prop(kind, x, y, w, depth, name)
    const facing =
      door[0] < x - w / 2 ? 'west' : door[0] > x + w / 2 ? 'east' : door[1] < y - depth ? 'north' : 'south'
    building.entrance = { x: door[0], y: door[1], facing }
    if (kind !== 'clock')
      lights.push({ x: door[0], y: door[1] - (facing === 'south' ? 1 : 0), radius: 0.77, texture: 4 })
    point(name, group, ...door, detail, stamp)
  }
  function gate(name: string, x: number, y: number, detail: string, south = false) {
    point(name, '校门', x, y, detail)
    prop('gate', x, south ? y + 5 : y - 1, name === '东门' || name === '老北门' ? 5 : 13, 0, name)
  }
  function trees(x: number, y: number, n: number, dx: number, dy: number, kind: Kind = 'tree') {
    for (let i = 0; i < n; i++) {
      const u = x + i * dx,
        v = y + i * dy
      if (
        terrain[v - 1][u] === 'grass' &&
        !props.some((p) => Math.abs(u - p.x) <= p.width / 2 && Math.abs(v - p.y) < Math.max(5, p.depth ?? 1))
      )
        prop(kind, u, v)
    }
  }
  // Campus street names and junctions follow the university's 2025
  // residence guide, M25. Event vehicle arrows are not permanent routes.
  // https://www.tjfsu.edu.cn/2025/0907/c16a10097/page.htm
  // South entrance, Yifu's courtyard and the two ways around the teaching block.
  road(
    '绍兴道门内',
    [
      [89, 96],
      [89, 86],
    ],
    2,
    'brick',
  )
  fill(81, 85, 17, 5, 'square', '逸夫楼前广场')
  road('长城路 · 逸夫楼南侧', [
    [75, 86],
    [78, 89],
    [101, 89],
    [116, 87],
  ])
  road('逸夫楼与体育馆之间', [
    [101, 89],
    [101, 66],
  ])
  road('体育馆东侧', [
    [116, 87],
    [116, 66],
  ])
  road('奥林匹亚路', [
    [116, 66],
    [101, 66],
  ])
  road('奥林匹亚路', [
    [101, 66],
    [75, 66],
  ])
  road('体育馆南侧', [
    [109, 88],
    [109, 85],
  ])
  road('体育场东侧', [
    [75, 86],
    [75, 66],
    [73, 61],
    [72, 60],
    [71, 59],
    [65, 57],
    [56, 57],
  ])
  road(
    '逸夫楼前广场',
    [
      [89, 89],
      [89, 85],
    ],
    1,
    'square',
  )
  place(
    'yifu',
    89,
    85,
    19,
    '逸夫教学楼',
    '教学',
    '从绍兴道门进校，正对逸夫楼中厅，东西两侧是配楼。',
    true,
    [89, 85],
    11,
  )
  // Projected tip of the lecture hall sits behind the tower. The
  // observation point is on Olympia Road, not a claimed public door.
  prop('hall', 89, 74, 15, 4).section = 'curve'
  point(
    '逸夫楼北侧',
    '教学',
    89,
    66,
    '在奥林匹亚路上，向南可见逸夫楼报告厅的弧形屋顶。沿楼的东西两侧都可绕到正门。',
  )
  // https://kszx.tjfsu.edu.cn/info/1008/1368.htm
  point('逸夫楼西配楼', '教学', 82, 85, '绍兴道门进校后左转，沿长城路向西走，在靠近体育场的一侧。')
  point('逸夫楼东配楼', '教学', 96, 85, '从绍兴道门进校后往右走，入口在靠近体育馆的一侧。')
  place(
    'gym',
    109,
    85,
    11,
    '体育馆',
    '文体',
    '从绍兴道门右转，沿逸夫楼前的路向东走到体育馆南门。西侧门在两栋楼之间。',
    true,
  )
  // South and west entrances were used for registration in 2022.
  // https://www.tjfsu.edu.cn/2022/0906/c18a3960/page.htm
  fill(101, 82, 3, 3, 'square', '体育馆西门')
  for (let x = 101; x <= 103; x++) centers[83][x] = true
  point('体育馆西侧门', '文体', 103, 83, '逸夫楼东面的南北路上，往北走能到排球场，往南可绕回体育馆正面。')
  lights.push({ x: 104, y: 83, radius: 0.8, texture: 4 })
  // https://www.tjfsu.edu.cn/2024/0909/c18a8332/page.htm
  fill(118, 70, 4, 16, 'square', '体育馆东侧停车场')
  road(
    '体育馆东侧停车场入口',
    [
      [116, 87],
      [119, 85],
      [119, 71],
    ],
    0,
    'square',
  )
  for (const [x, y] of gymCars) ground[y][x] = GROUND_BORDER
  // Leave the hedge between the through road and the one-ended parking aisle intact.
  for (let j = 70; j < 84; j++) ground[j][118] = GROUND_BORDER
  point('体育馆东侧停车场', '生活', 119, 81, '沿体育馆南侧往东走，到场馆东南角进入停车场。')
  court(93, 58, 9, 6)
  court(77, 92, 6, 5)
  point(
    '体育场',
    '文体',
    75,
    76,
    '逸夫楼西侧就是体育场。绕过北端弯道，靠西是图书馆，靠东是大学生活动中心。',
    true,
  )
  point('排球场', '文体', 97, 66, '在逸夫楼北侧、体育馆西北方向，沿奥林匹亚路往东走。')
  road(
    '南门球场',
    [
      [81, 89],
      [81, 91],
    ],
    0,
    'brick',
  )
  point('南门球场', '文体', 81, 91, '从绍兴道门往西，球场在逸夫楼和绍兴道之间，西边是体育场南弯道。')
  // Stay outside the bends. There is one access on the east straight,
  // with no through road or route shortcut across the running surface.
  fill(71, 75, 4, 3, 'square', '体育场东侧入口')
  for (let y = 61; y <= 92; y++)
    for (let x = 49; x <= 69; x++) {
      if (!insideTrack(x, y)) continue
      if (Math.abs(x - 59) <= 1 && (y === 66 || y === 87)) continue
      ground[y][x] = GROUND_GRASS
    }
  for (let y = 75; y <= 77; y++) ground[y][70] = GROUND_GRASS
  point('体育场主席台', '文体', 50, 76, '从逸夫楼西侧进体育场，穿过草坪，西侧直道旁有橙红色顶棚。')
  // The track separates the canteen from Yifu.
  road('体育场北弯道', [
    [65, 57],
    [55, 57],
    [45, 58],
  ])
  road('长江道 · 体育场西侧', [
    [45, 58],
    [45, 91],
    [36, 91],
    [22, 83],
  ])
  road('国际交流中心南侧', [
    [45, 71],
    [22, 71],
  ])
  road('图书馆 B 区南侧', [
    [45, 59],
    [22, 59],
  ])
  road('伏尔加路', [
    [22, 83],
    [22, 48],
  ])
  road('学生公寓区', [
    [22, 59],
    [5, 59],
    [5, 76],
    [22, 76],
  ])
  road('学生公寓区中路', [
    [14, 59],
    [14, 76],
  ])
  road('三宿楼前', [
    [12, 84],
    [22, 84],
  ])
  road('五宿楼前', [
    [45, 82],
    [40, 82],
  ])
  road('食堂北侧', [
    [31, 71],
    [31, 74],
  ])
  place(
    'cafe',
    31,
    81,
    11,
    '学生食堂',
    '生活',
    '在体育场西侧、国际交流中心南侧，从两楼之间走到食堂北门。天外时光餐厅在三楼。',
    false,
    [31, 73],
  )
  place(
    'hall',
    33,
    69,
    15,
    '国际交流中心',
    '生活',
    '在图书馆 B 区和食堂之间，从体育场西侧路可进入。',
    false,
    [33, 71],
  )
  place('dorm', 12, 58, 13, '第1学生公寓', '宿舍', '位于图书馆 B 区西侧，公寓区北端。')
  place('dorm', 9, 75, 5, '第2学生公寓', '宿舍', '在一宿西南，四宿西侧。')
  place('dorm', 13, 83, 13, '第3学生公寓', '宿舍', '在学生公寓区南侧，食堂西南方向。')
  place('dorm', 18, 75, 5, '第4学生公寓', '宿舍', '在二宿东侧，隔路就是国际交流中心。')
  place('dorm', 40, 81, 5, '第5学生公寓', '宿舍', '与学生食堂相邻，东面是体育场。')
  // Two north-south axes from the clock tower to the libraries.
  road('长江道', [
    [45, 58],
    [45, 26],
  ])
  road('长城路', [
    [56, 57],
    [56, 9],
  ])
  road('爱丽舍路', [
    [22, 48],
    [78, 48],
  ])
  road('大学生活动中心东侧', [
    [78, 48],
    [78, 59],
    [75, 66],
  ])
  road('图书馆 A 区北门', [
    [51, 48],
    [51, 49],
  ])
  road('图书馆 B 区北门', [
    [33, 48],
    [33, 49],
  ])
  place(
    'library',
    51,
    56,
    7,
    '图书馆 A 区',
    '教学',
    '在体育场北侧，沿长江道往北，A 区和 B 区分列道路两侧。',
    true,
    [51, 49],
  )
  place(
    'library',
    33,
    56,
    17,
    '图书馆 B 区',
    '教学',
    '在 A 区以西、国际交流中心以北，北门临爱丽舍路。',
    false,
    [33, 49],
  )
  place(
    'cafe',
    68,
    55,
    13,
    '大学生活动中心',
    '文体',
    '在体育场东北角，向西可到图书馆 A 区。',
    false,
    [67, 57],
  )
  // M25 shows the return of the auditorium occupying this corner.
  // Its courtyard opens onto the road along the north bend.
  fill(64, 55, 7, 3, 'square', '大学生活动中心南侧')
  const wing = prop('cafe', 73, 58, 3, 3, '大学生活动中心')
  wing.section = 'annex'
  road(
    '校训园北侧',
    [
      [33, 48],
      [33, 39],
      [45, 39],
    ],
    1,
    'brick',
  )
  road('北疆博物院西侧', [
    [33, 39],
    [33, 26],
  ])
  road('汉江路', [
    [22, 26],
    [71, 26],
  ])
  road('樱花路', [
    [33, 26],
    [33, 9],
  ])
  road('牛津路', [
    [20, 9],
    [56, 9],
  ])
  // The loop west of the museum links Hanjiang and Elysee.
  road(
    '专家公寓南侧',
    [
      [22, 26],
      [22, 30],
      [33, 30],
    ],
    0,
    'brick',
  )
  road(
    '校训园西侧',
    [
      [22, 30],
      [22, 48],
    ],
    1,
    'brick',
  )
  // M04 marks 19 beside 21, and M25 puts the expert apartment at 07.
  // Use the number for 19 as the current dining service isn't verified.
  place(
    'hall',
    26,
    36,
    5,
    '19 号楼',
    '生活',
    '在留学生公寓北侧，西面的小路通往爱丽舍路。',
    false,
    [22, 34],
    3,
  )
  place('hall', 24, 25, 11, '专家公寓', '生活', '在钟楼西侧、培训中心以南，从樱花路往西走。', false, [24, 26])
  place(
    'hall',
    27,
    41,
    7,
    '留学生公寓',
    '生活',
    '在北疆博物院西南侧，沿爱丽舍路向西再向北走。',
    false,
    [22, 39],
  )
  road('钟楼前喷泉门内', [
    [45, 6],
    [45, 9],
  ])
  road('马场道门内', [
    [63, 6],
    [59, 9],
    [56, 9],
  ])
  road('行政楼东侧', [
    [63, 6],
    [71, 12],
    [71, 26],
  ])
  road(
    '钟楼前广场',
    [
      [39, 9],
      [39, 14],
      [51, 14],
      [51, 9],
    ],
    1,
    'square',
  )
  road('和平楼东侧', [
    [71, 26],
    [71, 48],
  ])
  road('医务室南侧', [
    [63, 48],
    [63, 46],
  ])
  road(
    '行政楼东侧停车区',
    [
      [71, 19],
      [78, 19],
      [78, 22],
      [84, 22],
    ],
    0,
    'brick',
  )
  fill(74, 14, 11, 7, 'square', '行政楼东侧停车区')
  for (const [x, y] of adminCars) ground[y][x] = GROUND_BORDER
  for (let x = 74; x < 78; x++) ground[20][x] = GROUND_BORDER
  point('行政楼东侧停车区', '生活', 78, 19, '从马场道门进校向左，沿行政楼东侧往南走。')
  road('六宿楼前', [
    [71, 34],
    [82, 34],
  ])
  // M69. Paved forecourt extending west to the low museum entrance.
  fill(41, 24, 7, 2, 'brick', '钟楼南侧')
  road('培训中心南侧', [
    [22, 18],
    [33, 18],
  ])
  place(
    'clock',
    45,
    24,
    15,
    '钟楼',
    '教学',
    '钟楼正面朝向马场道与喷泉。去校史馆可绕到钟楼南侧，向东是行政楼。',
    true,
    [45, 14],
  )
  point('校史馆', '文体', 45, 26, '校史馆在钟楼内。绕到南侧，玻璃雨棚西边有校史馆的门牌。')
  point('钟楼前喷泉', '文体', 50, 12, '喷泉东侧，往南可到钟楼正门，往东通向长城路。')
  prop('fountain', 45, 13, 5, 2)
  fill(41, 11, 9, 2, 'grass')
  for (const [x, y, radius] of [
    [45, 10, 1.12],
    [45, 15, 0.81],
    [45, 17, 0.68],
    [41, 19, 0.75],
    [49, 19, 0.75],
    [36, 28, 0.78],
  ]) {
    lights.push({ x, y, radius, texture: 4 })
  }
  road(
    '行政楼西门',
    [
      [56, 17],
      [57, 17],
    ],
    1,
    'square',
  )
  place(
    'hall',
    63,
    23,
    9,
    '行政楼',
    '教学',
    '又称预科大楼，在钟楼东边、和平楼北边。入口临长城路。',
    false,
    [56, 17],
    11,
  )
  place(
    'hall',
    63,
    35,
    9,
    '和平楼',
    '教学',
    '在长城路东侧，向北是行政楼，南面是网球场。一层长廊内有多语种文化墙。',
    false,
    [56, 31],
    7,
  )
  fill(58, 30, 1, 4, 'square', '和平楼西廊')
  point('和平楼语言墙', '教学', 58, 32, '沿长城路到和平楼，走进一层长廊，可以看到用不同语言写成的校名。')
  place('hall', 25, 16, 11, '培训中心', '教学', '在钟楼西侧。', false, [25, 18])
  // M01/M10. The entrance is on the clock-tower side, towards
  // the west end. M65, M66 show a glazed opening below the link.
  road(
    '北疆博物院北侧',
    [
      [33, 28],
      [45, 28],
    ],
    0,
    'brick',
  )
  road(
    '博物院门前',
    [
      [36, 26],
      [36, 28],
    ],
    0,
    'square',
  )
  const north = prop('museum', 39, 33, 9, 4, '北疆博物院')
  north.section = 'north'
  north.entrance = { x: 36, y: 28, facing: 'north' }
  point(
    '北疆博物院',
    '文体',
    36,
    28,
    '从钟楼南侧向西走，在博物院北楼靠西的石框门前停下。沿西侧小路向南可到校训园。',
    true,
  )
  // Paving in the enclosed courtyard does not imply a through route.
  fill(35, 33, 9, 3, 'square')
  const link = prop('museum', 40, 36, 1, 3)
  link.section = 'side'
  const south = prop('museum', 39, 39, 7, 3, '博物院南楼')
  south.section = 'south'
  point('博物院南楼', '文体', 39, 39, '在校训园北侧。沿西侧小路往北绕过两栋红砖楼，右转可到北楼。')
  road(
    '校训园小径',
    [
      [37, 39],
      [37, 43],
    ],
    0,
    'brick',
  )
  point('校训园', '文体', 37, 42, '北疆博物院南楼和图书馆 B 区之间，沿着石子路可以走到校训石旁。')
  road(
    '校训园小径',
    [
      [37, 43],
      [38, 43],
      [38, 44],
      [39, 44],
      [40, 44],
    ],
    0,
    'brick',
  )
  // M04 distinguishes the garden east of Changjiang Road from the
  // university motto garden on the museum side. Keep the planted island intact.
  road(
    '花园环道',
    [
      [50, 29],
      [48, 29],
      [48, 45],
      [52, 45],
      [52, 29],
      [50, 29],
    ],
    0,
    'square',
  )
  road(
    '花园南侧',
    [
      [50, 45],
      [50, 48],
    ],
    0,
    'square',
  )
  road(
    '花园北侧',
    [
      [50, 29],
      [50, 26],
    ],
    0,
    'square',
  )
  point(
    '钟楼南花园',
    '文体',
    50,
    46,
    '站在校名字母前北望钟楼，左边是北疆博物院，右边是和平楼。往南过爱丽舍路就是图书馆 A 区。',
  )
  court(59, 37, 9, 4)
  road(
    '和平楼南侧',
    [
      [56, 38],
      [58, 38],
    ],
    0,
    'brick',
  )
  point('网球场', '文体', 58, 38, '在和平楼和医务室之间。沿长城路向南走可到大学生活动中心。')
  place('cafe', 63, 46, 9, '医务室', '生活', '在和平楼以南，网球场和爱丽舍路之间。')
  place('dorm', 80, 33, 13, '第6学生公寓', '宿舍', '在和平楼东侧，从医务室附近往北走。', false, [80, 34])
  gate('绍兴道门', 89, 94, '从南门进校，直行是逸夫楼，右边是体育馆，左边是体育场。', true)
  gate('马场道门', 63, 6, '进门后沿行政楼西侧的长城路向南走。钟楼在右，和平楼在左。')
  gate('钟楼前喷泉门', 45, 6, '正对喷泉与钟楼。活动期间按学校通知开放，平时可沿马场道往东找北门。')
  sign(89, 89, '← 体育场　↑ 逸夫楼　体育馆 →')
  sign(101, 89, '← 逸夫楼　↑ 排球场　体育馆 →')
  sign(75, 66, '↖ 体育场北弯道　体育馆 →')
  sign(56, 57, '← 食堂　↑ 和平楼　活动中心 →')
  sign(45, 58, '↑ 长江道　↓ 食堂　体育场 →')
  sign(45, 71, '← 学生食堂 · 公寓区　↑ 图书馆')
  sign(22, 71, '← 学生公寓　食堂 →')
  sign(45, 48, '← B 区　↑ 长江道　A 区 →')
  sign(56, 48, '← 图书馆　↑ 和平楼　医务室 →')
  sign(45, 39, '← 北疆博物院　↑ 钟楼')
  sign(56, 26, '← 汉江路　↑ 马场道门　行政楼 →')
  sign(45, 9, '← 牛津路　↓ 喷泉　长城路 →')
  sign(56, 9, '← 钟楼　↓ 长城路　马场道门 →')
  trees(36, 18, 3, 0, -4)
  trees(54, 18, 3, 0, -4)
  trees(47, 42, 4, 0, -4, 'blossom')
  trees(54, 42, 4, 0, -4)
  trees(43, 45, 2, 0, -3)
  trees(35, 46, 1, 0, 0)
  trees(25, 44, 4, 0, -4)
  trees(56, 5, 12, -4, 0)
  trees(74, 93, 6, -4, 0)
  trees(107, 95, 4, 4, 0)
  for (const y of [70, 74, 84, 88]) trees(72, y, 1, 0, 0)
  trees(82, 71, 3, 4, 0, 'blossom')
  trees(87, 50, 5, 0, -4)
  trees(19, 69, 3, -4, 0)

  // Cross-map transport is a game action, distinct from real campus bus stops.
  const { x, y } = spawn
  road(
    '绍兴道门内',
    [
      [x + 3, y],
      [x + 11, y],
    ],
    1,
    'paving',
  )
  // Keep the entry walk uninterrupted past the bus bay.
  fill(x - 2, y - 2, 5, 5, 'brick', '绍兴道门内')
  prop('bus', x + 11, y - 1, 7)
  spots.push({
    x: x + 11,
    y,
    name: '校车站',
    detail: '滨海校区',
    group: '校门',
    stamp: false,
    destination: 'binhai',
  })
  for (const side of [-1, 1]) {
    prop('lamp', x + side * 3, y - 2)
    prop('flowers', x + side * 5, y - 2, 3)
    if (side < 0) prop('blossom', x - 9, y - 2)
    trees(x + side * 14, y + 4, 2, side * 3, 0)
  }

  // Flowerbeds, benches and paired lights belong on the verge, off the walking lane.
  function furniture(kind: Kind, x: number, y: number, w = 1) {
    if (
      !props.some((p) => Math.abs(x - p.x) < (p.width + w) / 2 && Math.abs(p.y - y) < 3) &&
      terrain[y - 1].slice(x - (w >> 1), x + (w >> 1) + 1).every((s) => s === 'grass')
    )
      prop(kind, x, y, w)
  }
  for (const side of [-1, 1]) {
    furniture('lamp', x + side * 3, y - 7)
    furniture('bench', x + side * 5, y - 5, 3)
    furniture('flowers', x + side * 7, y - 3, 3)
    furniture('flowers', x + side * 11, 86, 3)
    furniture('lamp', x + side * 8, 86)
    furniture('tree', x + side * 10, 81)
  }
  for (const [a, b] of [
    [73, 83],
    [73, 71],
    [47, 64],
    [47, 77],
    [54, 42],
    [54, 30],
    [43, 31],
    [43, 43],
    [24, 64],
    [99, 73],
    [99, 82],
  ])
    furniture('lamp', a, b)
  // Line open roads with the seasonal props from the existing game sheets.
  for (let j = 5; j < height - 1; j += 2)
    for (let i = 2; i < width - 2; i += 2) {
      if (
        nearNeighbour(i, j, 1) ||
        (i >= 36 && i <= 52 && j >= 40 && j <= 46) ||
        (i >= 48 && i <= 52 && j >= 28 && j <= 40) ||
        (i >= 70 && i <= 76 && j >= 74 && j <= 82) ||
        terrain[j][i] !== 'grass' ||
        props.some(
          (p) => Math.abs(p.x - i) <= p.width / 2 + 1 && Math.abs(p.y - j) < Math.max(6, (p.depth ?? 1) + 1),
        )
      )
        continue
      const adjacent = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ].some(([a, b]) => streets[j + b]?.[i + a])
      if (!adjacent || (i * 7 + j * 13) % 10 > 4) continue
      prop((i + j) % 6 === 0 ? 'tree' : 'bush', i, j + 1)
    }
  return map
}
