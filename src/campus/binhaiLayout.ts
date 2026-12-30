import { machangdaoOpen } from './access'
import { hall } from './lobby'
import { cycleBays } from './cycles'
import { dining } from './dining'
import { floweringTrees } from './binFlowers'
import { gatewayBays } from './forecourts'
import { teachingBays, cabins } from './thirdCollege'
import { pixelAvenue } from './perimeter'
import { yards, yardCell, spriteCentre } from './northYard'
import { westWings, yard, bath, hotWater, clinicZ, bayCentre } from './services'
import { lotCars } from './lakeParking'
import { sports, hardcourt } from './sports'
import { GROUND_BORDER, GROUND_GRASS, GROUND_WATER } from '../gameContent'
import type { Campus, Kind, Prop, Group, Surface, Facing } from './maps'
import {
  parcel,
  bridges,
  lakeDeck,
  jetty,
  lakeCourt,
  lakeApproach,
  lanes,
  laneNames as names,
  dorms,
  lake,
  island,
  outer,
} from './binhaiPlan'

type XY = [number, number]
// Shorten the receding axis except through the tightly joined central buildings,
// where we need enough room to distinguish the three overlapping rooflines.
export const project = ([x, z]: XY): XY => [
  56 + Math.round(x / 4),
  Math.round(z < -92 ? 129 + (z + 92) / 5 : z > 32 ? 160 + (z - 32) / 5 : 152 + z / 4),
]
export function layoutBinhai(map: Campus) {
  const {
    data: { width, height, ground, lights },
    terrain,
    streets,
    centers,
    props,
    spots,
    signs,
  } = map
  function tile(x: number, y: number, s: Surface, name = '') {
    if (x < 1 || x >= width - 1 || y < 1 || y >= height - 1) return
    terrain[y][x] = s
    ground[y][x] = s === 'lake' ? GROUND_WATER : name ? GROUND_GRASS : GROUND_BORDER
    streets[y][x] = name
    if (!name) centers[y][x] = false
  }
  function rect(x: number, y: number, w: number, h: number, s: Surface, name = '') {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tile(i, j, s, name)
  }
  function road(name: string, path: XY[], radius = 1, surface: Surface = 'paving') {
    for (let k = 1; k < path.length; k++) {
      const [x, y] = path[k - 1],
        [u, v] = path[k]
      const steps = Math.max(1, Math.abs(u - x), Math.abs(v - y))
      let lastX = x
      for (let i = 0; i <= steps; i++) {
        const a = x + Math.round(((u - x) * i) / steps),
          b = y + Math.round(((v - y) * i) / steps)
        if (a <= 0 || a >= width - 1 || b <= 0 || b >= height - 1) continue
        if (!radius && lastX !== a && u !== x && y !== v) tile(lastX, b, surface, name)
        rect(a - radius, b - radius, 1 + radius * 2, 1 + radius * 2, surface, name)
        centers[b][a] = true
        lastX = a
      }
    }
  }
  function prop(kind: Kind, x: number, y: number, w = 1, d = 1, name = '', section?: Prop['section']) {
    const item: Prop = { kind, x, y, width: w, name, campus: 'binhai', section, depth: d }
    props.push(item)
    for (let j = y - d; j < y; j++)
      for (let i = x - (w >> 1); i < x - (w >> 1) + w; i++) {
        ground[j][i] = GROUND_BORDER
        streets[j][i] = ''
        centers[j][i] = false
      }
    if (kind === 'lamp') lights.push({ x, y: y - 2, radius: 0.58, texture: 4 })
    return item
  }
  function point(name: string, group: Group, [x, y]: XY, detail: string, stamp = false) {
    spots.push({ x, y, name, group, detail, stamp })
  }
  function door(item: Prop, group: Group, pos: XY, facing: Facing, detail: string, stamp = false) {
    item.entrance = { x: pos[0], y: pos[1], facing }
    lights.push({
      x: pos[0],
      y: pos[1] - (facing === 'south' ? 1 : 0),
      radius: item.kind === 'tower' ? 1.1 : 0.74,
      texture: 4,
    })
    point(item.name, group, pos, detail, stamp)
  }
  function sign(x: number, y: number, text: string) {
    signs.push({ x, y, text })
  }
  const ctx = document.createElement('canvas').getContext('2d')!
  const shore = new Path2D(lake),
    bank = new Path2D(outer),
    land = new Path2D(island)
  for (let j = 1; j < height - 1; j++)
    for (let i = 1; i <= 37; i++) {
      const x = (i - 56) * 4,
        z = j < 129 ? (j - 129) * 5 - 92 : j > 160 ? (j - 160) * 5 + 32 : (j - 152) * 4
      if (ctx.isPointInPath(bank, x, z) || (ctx.isPointInPath(shore, x, z) && !ctx.isPointInPath(land, x, z)))
        tile(i, j, 'lake')
    }
  for (let y = 1; y < height - 1; y++) if (terrain[y][1] === 'lake') terrain[y][0] = 'lake'
  road('', pixelAvenue.slice(0, 5), 2, 'paving')
  road('', pixelAvenue.slice(4), 2, 'paving')
  for (let x = 78; x <= 82; x++) terrain[0][x] = 'paving'
  rect(102, 129, 9, 3, 'paving')
  rect(98, 48, 8, 3, 'paving')
  road(
    '',
    [
      [75, 7],
      [84, 5],
    ],
    1,
    'paving',
  )
  const track = map.track
  rect(track.x, track.y, track.w, track.h, 'track')
  function court(x: number, y: number, w: number, h: number) {
    map.courts.push({ x, y, w, h })
    rect(x, y, w, h, 'court')
  }
  for (const c of Object.values(sports)) {
    const [x, y, w, h] = c.tiles
    court(x, y, w, h)
  }
  rect(...hardcourt.tiles, 'court')
  for (const x of [35, 37, 39, 41, 43, 46, 48, 50, 52]) prop(x === 35 || x === 52 ? 'tree' : 'bush', x, 117)
  rect(47, 160, 19, 11, 'square', '阅新广场')
  rect(51, 156, 11, 6, 'square', '主楼台阶')
  for (const [i, lane] of lanes.entries()) {
    const path = lane.map(project)
    if (i === 0) path[0] = [56, 191]
    if (i === 38 || i === 39) continue
    if (i === 36) {
      road(
        names[i],
        [
          [49, 186],
          [49, 175],
          [52, 174],
        ],
        0,
        'brick',
      )
      road(
        names[i],
        [
          [63, 186],
          [63, 175],
          [60, 174],
        ],
        0,
        'brick',
      )
      continue
    }
    if (i === 35) {
      road(
        names[i],
        [
          [44, 179],
          [53, 179],
        ],
        0,
        'brick',
      )
      road(
        names[i],
        [
          [59, 179],
          [68, 179],
        ],
        0,
        'brick',
      )
      continue
    }
    if (i === 24 || i === 25) continue
    if (i === 10) path[path.length - 1] = [104, 130]
    if (i === 8) path[path.length - 1] = [99, 49]
    if (i === 5) {
      road(names[i], path, 0, 'square')
      continue
    }
    if (i === 2) {
      road('主楼西侧', path.slice(0, 2))
      road('一教前', path.slice(1, 3))
      road('南门内环路', path.slice(2, 4))
      road('二教前', path.slice(3, 5))
      road('主楼东侧', path.slice(4))
      continue
    }
    if (i === 37 || i === 11 || i === 16 || i === 19 || i === 29) {
      road(names[i], path, 0, i === 16 || i === 29 ? 'paving' : 'brick')
      continue
    }
    if (i === 7) {
      path[path.length - 1] = [76, 7]
      road(names[i], path.slice(0, 2))
      road('新北门内', path.slice(1))
      continue
    }
    if (i === 0) {
      road(names[i], path, 2)
      continue
    }
    road(names[i], path, i >= 24 || i === 14 || i === 17 ? 0 : 1, i >= 16 ? 'brick' : 'paving')
  }
  road(
    '主楼台阶',
    [
      [56, 170],
      [56, 157],
    ],
    1,
    'square',
  )
  road(
    '阅新广场',
    [
      [48, 165],
      [64, 165],
    ],
    0,
    'square',
  )
  rect(56, 176, 1, 9, 'grass')
  rect(54, 187, 5, 3, 'paving', '学府路门内')
  for (const side of [-1, 1]) {
    const x = 56 + side
    for (let j = 174; j <= 186; j++) centers[j][x] = true
  }
  point(
    '阅新广场',
    '文体',
    [56, 165],
    '南门进校，穿过两侧花园就是阅新广场。北面是主楼台阶，东西两侧各有一条路通往图书馆。',
  )
  door(
    prop('tower', 56, 160, 21, 11, '滨海主楼'),
    '教学',
    [56, 158],
    'south',
    '主楼正门朝南，面对阅新广场。面向主楼，左边是一教和映清湖，右边是二教。',
    true,
  )
  rect(51, 158, 11, 2, 'square', '主楼台阶')
  rect(hall.x, hall.y, hall.w, hall.h - 1, 'square', '主楼大厅')
  tile(56, 157, 'square', '主楼大厅')
  for (const x of [53, 59]) tile(x, 154, 'square')
  point('主楼大厅', '教学', [56, 156], '从阅新广场向北上台阶，走进两根石柱之间。出门向南回到广场。')
  // The two courtyards are open from the curb to the steps.
  rect(45, 132, 23, 2, 'brick', '图书馆北门前')
  for (const s of [-1, 1]) {
    for (const i of [7, 9, 10]) prop('bush', 56 + s * i, 134)
    prop('lamp', 56 + s * 6, 133)
    rect(s < 0 ? 43 : 64, 141, 6, 7, 'brick', s < 0 ? '报告厅西门前' : '报告厅东侧')
  }
  tile(47, 147, 'brick')
  road(
    '图书馆北门',
    [
      [56, 130],
      [56, 133],
    ],
    1,
    'square',
  )
  door(
    prop('library', 56, 141, 21, 7, '滨海图书馆'),
    '教学',
    [56, 133],
    'north',
    '图书馆北门朝向运动区。由主楼西侧绕到北面，右转后看路南的柱廊。',
    true,
  )
  door(
    prop('hall', 56, 148, 15, 7, '报告厅'),
    '文体',
    [48, 145],
    'west',
    '主楼和图书馆之间的低楼。沿主楼西侧向北走，看到报告厅的绿牌后右转，台阶上就是西门。',
  )
  road(
    '报告厅西门',
    [
      [41, 145],
      [47, 145],
    ],
    1,
    'brick',
  )
  road(
    '报告厅东侧',
    [
      [64, 145],
      [71, 145],
    ],
    0,
    'brick',
  )
  // Separate the ranges so the player can pass through each arcade into the yard.
  for (const side of [-1, 1]) {
    const first = side < 0,
      name = first ? '一号教学楼' : '二号教学楼'
    const x = 56 + side * 30,
      inner = 56 + side * 22
    rect(x - 6, 169, 13, 7, 'brick', first ? '一教内院' : '二教内院')
    road(
      first ? '一教东门' : '二教西门',
      [
        [56 + side * 15, 174],
        [x, 174],
      ],
      1,
      'square',
    )
    prop('hall', x, 169, 15, 3, name, 'north')
    prop('hall', 56 + side * 37, 178, 3, 12, name, 'side')
    prop('hall', x, 179, 13, 3, name, 'south')
    rect(56 + (first ? -21 : 17), 166, 5, 7, 'brick', first ? '一教东门' : '二教西门')
    for (let j = 166; j < 173; j++) tile(inner, j, 'brick')
    rect(x - 8, 179, 17, 5, 'brick')
    rect(x - 3, 179, 7, 2, 'grass')
    prop('hall', x, 184, 17, 5, name, 'curve')
    const gate = prop('hall', inner, 176, 1, 0, name, 'arcade')
    door(
      gate,
      '教学',
      [inner - side, 174],
      first ? 'east' : 'west',
      first
        ? '广场向西，过主楼西侧路进一教东门。院子以南是弧形楼，往北可去映清湖。'
        : '广场向东，过主楼东侧路进二教西门。北面是三教，东面是教师公寓。',
      first,
    )
    point(
      first ? '一教内院' : '二教内院',
      '教学',
      [x, 173],
      '沿方柱门廊进入内院。出院后可沿主楼侧路向北去图书馆。',
    )
  }
  for (const { tileX, tileY, color } of gatewayBays) if (color) tile(tileX, tileY, 'brick')
  rect(80, 141, 9, 12, 'brick', '三教内院')
  road(
    '三教西门',
    [
      [71, 147],
      [85, 147],
    ],
    1,
    'square',
  )
  prop('hall', 86, 141, 13, 4, '三号教学楼', 'north')
  prop('hall', 91, 155, 3, 15, '三号教学楼', 'side')
  prop('hall', 84, 156, 17, 3, '三号教学楼', 'south')
  prop('hall', 77, 145, 5, 10, '三号教学楼', 'side')
  prop('hall', 77, 153, 3, 4, '三号教学楼', 'side')
  door(
    prop('hall', 76, 149, 1, 0, '三号教学楼', 'arcade'),
    '教学',
    [75, 147],
    'west',
    '从主楼东侧路向北，右手边是三教西门。穿过门廊可进内院，继续向北可到东门。',
  )
  prop('tree', 87, 143)
  point('三教内院', '教学', [84, 147], '从三教西门进去，左边是高顶大厅，前方的连拱窗沿着内院转向南侧。')
  for (let n = 1; n <= 4; n++) {
    const [, y] = project([190, 143 - (n - 1) * 39])
    for (const x of [102, 106]) prop('bush', x, y + 4)
    road(
      '教师公寓前',
      [
        [96, y + 2],
        [108, y + 2],
      ],
      0,
      'brick',
    )
    door(
      prop('dorm', 104, y + 2, 9, 4, '教师公寓' + n),
      '宿舍',
      [104, y + 2],
      'south',
      '二教东侧，沿东侧道路由南向北依次为教师公寓 1 至 4 号楼。',
    )
  }
  prop('hall', 101, 125, 5, 11, '', 'side').eastEdge = 'pale'
  prop('hall', 110, 190, 3, 26, '', 'side').eastEdge = 'east'
  prop('hall', 104, 195, 15, 5, '', 'annex').eastEdge = 'south'
  // The walkway by the basketball courts leads to a cul-de-sac over the lake.
  const [cx, cy] = project([lakeCourt.x, lakeCourt.z])
  road('湖畔小径', lakeApproach.map(project), 0, 'brick')
  for (let j = -2; j <= 2; j++)
    for (let i = -3; i <= 3; i++)
      if (Math.hypot(i * 0.85, j) < 2.65) tile(cx + i, cy + j, 'square', '湖畔长廊')
  const [dx, dy] = project([lakeDeck.x, lakeDeck.z])
  road('北岸栈桥', jetty.map(project), 0, 'bridge')
  rect(dx - 1, dy - 1, 3, 3, 'bridge', '映清湖观景台')
  point(
    '映清湖观景台',
    '文体',
    [dx, dy + 1],
    '从篮球场西侧沿湖畔小径走，穿过弧形长廊，沿木栈桥到水上平台。去湖心亭要先返回岸边。',
  )
  // East stone crossing and the bent red bridge land on different sides of the pavilion.
  const [south, east] = bridges.map((b) => b.map(project))
  tile(32, 142, 'brick', '映清湖东岸')
  road(
    '荷塘东岸',
    [
      [36, 145],
      [35, 145],
    ],
    0,
    'brick',
  )
  point(
    '映清湖荷塘',
    '文体',
    [35, 145],
    '从报告厅西门往西，过主楼西侧路，沿湖边小径向北就能到东岸。夏天可以看荷花。',
  )
  road('映清湖东桥', east, 0, 'bridge')
  road('映清湖南桥', south, 0, 'bridge')
  road('湖心亭', [east[0], [19, 142], [19, 146], [17, 146]], 0, 'square')
  road('映清湖东岸', [east[1], [28, 142], [36, 143], [41, 143]], 0, 'brick')
  door(
    prop('pavilion', 17, 146, 3, 2, '映清湖'),
    '文体',
    [17, 146],
    'south',
    '从主楼西侧经东桥到湖心亭，出亭向南过折桥可到南岸。',
    true,
  )
  point('映清湖南岸', '文体', [17, 154], '向北沿红色折桥上岛，向东沿岸走回主楼西侧路。')
  road(
    '映清湖南岸',
    [
      [17, 154],
      [17, 153],
      [south[south.length - 1][0], 153],
      [south[south.length - 1][0], south[south.length - 1][1] + 1],
    ],
    0,
    'brick',
  )
  road('湖心亭', [[17, 146], [17, 147], south[0]], 0, 'square')
  road(
    '湖心亭',
    [
      [17, 146],
      [18, 146],
    ],
    0,
    'square',
  )
  // Smaller buildings bordering the teaching courtyards (M04).
  rect(11, 184, 7, 2, 'brick', '教工餐厅前')
  rect(11, 171, 1, 3, 'brick', '招待所门前')
  rect(8, 168, 1, 3, 'brick', '专家楼门前')
  for (const wing of westWings) {
    const { kind, name } = wing
    const [x, y, w, d] = {
      guest: [13, 175, 3, 7],
      experts: [6, 172, 3, 5],
      dining: [13, 184, 3, 5],
      court: [19, 164, 3, 5],
      arches: [28, 164, 5, 3],
      ridge: [24, 161, 7, 2],
    }[kind]
    const item = prop('hall', x, y, w, d, name, 'annex')
    item.west = wing
    if (kind === 'guest')
      door(item, '生活', [10, 172], 'west', '在一教西侧。沿教工餐厅西边的小路北行，右手边是招待所。')
    if (kind === 'dining')
      door(item, '生活', [13, 184], 'south', '从学府路门进校左转，沿路向西走到尽头，右手边是教工餐厅。')
    if (kind === 'experts')
      door(item, '生活', [9, 169], 'east', '一教西侧，隔路与招待所相望。从映清湖南岸向西走，再向南转。')
  }
  for (const y of [159, 164, 175, 179, 183, 186]) prop(y % 3 ? 'tree' : 'bush', 4, y)
  for (const x of [13, 16]) prop('bush', x, 166, 2)
  for (const y of [171, 181]) prop('lamp', 8, y)
  sign(11, 187, '↑ 教工餐厅 · 招待所　学府路门 →')
  rect(74, 160, 5, 5, 'paving', '二教北侧停车区')
  rect(76, 159, 1, 1, 'paving', '二教北侧停车区')
  for (const { tileX: x, tileY: y, paint } of teachingBays) if (paint) tile(x, y, 'paving')
  for (const z of cabins) prop('hall', 78, project([90, z])[1] + 1, 1, 1, '', 'annex')
  for (const x of [80, 83, 86, 89, 92]) {
    prop(x === 89 ? 'blossom' : 'tree', x, 161)
    prop('bush', x, 164, 2)
  }
  for (let j = 20; j < 48; j++)
    for (let i = 59; i < 98; i++) {
      const v = yardCell(i, j)
      if (v) tile(i, j, 'brick', v === 'wall' ? '' : '老北门北侧')
    }
  for (const b of yards) {
    const { x, bottom, w } = spriteCentre(b)
    prop('hall', x, bottom, w, 0, '', 'annex').northYard = b
  }
  road(
    '老北门北侧',
    [
      [68, 49],
      [68, 46],
      [69, 45],
    ],
    0,
    'brick',
  )
  for (const building of yard) {
    const [x, y] = project([building.x, building.z + building.d / 2])
    const w = Math.round(building.w / 4),
      depth = Math.round(building.d / 5)
    prop('hall', x, y + 1, w, depth, '', 'annex').yard = building
  }
  // West entrance across the road from the canteen, and an independent
  // south entrance for the supermarket. Keep the lane to the parcel station.
  const [bathX, bathY] = project([bath.x, bath.z + 6])
  const [, shopY] = project([bath.x, bath.south])
  rect(57, bathY - 1, 2, 3, 'brick', '浴室楼西门')
  rect(60, shopY + 1, 4, 4, 'brick', '浴室楼南侧')
  door(
    prop('hall', bathX, shopY + 1, 5, 10, '学生浴室'),
    '生活',
    [58, bathY],
    'west',
    '在二食堂斜对面，体育场北侧。沿生活区主路往北，右手边是浴室楼。',
  )
  point('浴室楼超市', '生活', [62, shopY + 1], '浴室楼南侧，门朝体育场方向。从二食堂沿主路往北，过路口右转。')
  const [stationX, stationY] = project([parcel.x, parcel.z + parcel.d / 2])
  road(
    '快递站前',
    [
      [stationX - 3, stationY],
      [stationX + 3, stationY],
    ],
    0,
    'brick',
  )
  road(
    '快递站前',
    [
      [stationX, stationY],
      [stationX, 50],
    ],
    0,
    'brick',
  )
  door(
    prop('hall', stationX, stationY, 7, 3, '快递站'),
    '生活',
    [stationX, stationY],
    'south',
    '菜鸟驿站在老北门附近。从生活区沿主路向北，到老北门路口右转，沿路往东走，留意左侧的蓝色招牌。',
  )
  prop('courier', stationX - 3, stationY + 1, 2, 1)
  rect(38, 35, 10, 5, 'brick', '十四宿内院')
  road(
    '十四宿内院',
    [
      [56, 37],
      [41, 37],
    ],
    0,
    'brick',
  )
  prop('hall', 41, 35, 13, 3, '', 'north').northResidence = 'rear'
  prop('hall', 36, 40, 3, 5, '', 'side').northResidence = 'link'
  point('十四宿内院', '宿舍', [44, 37], '从生活区主路往北，经过十四宿南侧，再左转进两排楼中间的院子。')
  // A23 and B04 show an open lot here. Leave a walkable aisle
  // between the cars, with access from the lake and the north side.
  rect(26, 103, 8, 6, 'brick', '一宿东侧停车区')
  point('一宿东侧停车区', '生活', [28, 106], '一宿和篮球场之间。沿绿地西侧向南可到映清湖边。')
  const [waterX, waterY] = project([hotWater.x, hotWater.z + 3])
  const water = prop('hall', waterX, waterY + 1, 9, 1, '开水房')
  door(water, '生活', [waterX, waterY + 1], 'south', '在八宿南面，七宿北面。从一食堂北侧小路向西走。')
  rect(waterX - 1, waterY + 1, 3, 1, 'brick', '开水房前')
  // Courts, grandstand, and the two approaches to the sports grounds.
  road('篮球场南侧', [
    [33, 130],
    [56, 130],
  ])
  road(
    '篮球场入口',
    [
      [53, 113],
      [56, 113],
    ],
    0,
    'brick',
  )
  road(
    '图书馆北侧停车区',
    [
      [53, 122],
      [56, 122],
    ],
    0,
    'brick',
  )
  point('图书馆北侧停车区', '文体', [53, 122], '图书馆北面，网球馆西门对面。穿过北侧树带可见红边篮球场。')
  road(
    '网球馆西门',
    [
      [56, 122],
      [66, 122],
    ],
    1,
    'brick',
  )
  door(
    prop('gym', 75, 128, 17, 11, '网球馆'),
    '文体',
    [66, 122],
    'west',
    '篮球场东边，入口在西侧。沿主路往北走，右边就是体育场。',
  )
  road(
    '网球场前',
    [
      [56, 112],
      [59, 112],
    ],
    0,
    'brick',
  )
  point('网球场', '文体', [59, 112], '网球馆北面，体育场南侧。')
  point('篮球场', '文体', [53, 113], '图书馆北门出来沿生活区主路向北，经过停车区和树带，左侧是四块红边球场。')
  point('排球场', '文体', [95, 121], '网球馆东侧，沿东门内道路向北。')
  // Approach from the ends of the field, never through the shops or the seating.
  rect(65, 73, 1, 31, 'brick', '西看台前')
  rect(89, 73, 1, 31, 'brick', '东看台前')
  rect(65, 72, 25, 1, 'brick', '体育场北侧')
  rect(65, 104, 25, 1, 'brick', '体育场南侧')
  // Turf and track are walkable, but retain their markings and no road centreline.
  for (let j = track.y; j < track.y + track.h; j++)
    for (let i = track.x; i < track.x + track.w; i++) ground[j][i] = GROUND_GRASS
  // Nets at both ends and four cross-field practice goals. A player
  // can walk up to a goal, but the route cannot pass through its back.
  for (const y of [77, 99]) for (const x of [76, 77, 78]) ground[y][x] = GROUND_BORDER
  for (const y of [81, 95]) for (const x of [69, 85]) ground[y][x] = GROUND_BORDER
  point('体育场', '文体', [77, 102], '从网球场向北走进体育场。西侧主席台正对东侧升旗台。', true)
  point('体育场主席台', '文体', [65, 88], '西看台中段。沿跑道西侧走到粉色看台前，商铺在看台背面。')
  point('体育场升旗台', '文体', [89, 88], '体育场东看台前，三根旗杆正对西侧主席台。')
  // Keep the west-facing awnings clear of procedural lamps.
  rect(58, 76, 1, 25, 'square')
  point(
    '医务室',
    '生活',
    project([4, clinicZ]),
    '在体育场西看台靠南一段，面对一食堂。沿生活区主路走，不用进入操场。',
  )
  point('看台营业厅', '生活', project([4, bayCentre(1)]), '在体育场西看台靠北一段，往南沿看台走可到医务室。')
  point('看台商铺', '生活', project([4, -288]), '体育场西看台下方，沿生活区主路往东看。')
  point('体育场南入口', '文体', [77, 105], '体育场南侧环路，向南是网球场。')
  for (const { name, y } of dining) {
    // Carry the forecourt under the receding east steps and the two parking bays.
    rect(51, y - 2, 3, 5, 'brick')
    road(
      name + '东门',
      [
        [53, y],
        [56, y],
      ],
      0,
      'brick',
    )
    road(
      name + '南侧',
      [
        [37, y + 3],
        [54, y + 3],
      ],
      0,
      'brick',
    )
    door(
      prop('cafe', 46, y + 3, 13, 5, name),
      '生活',
      [53, y],
      'east',
      name === '一食堂'
        ? '从篮球场沿主路向北，西侧先到一食堂。再往北经过博语广场就是二食堂。'
        : '博语广场北侧，十二宿南侧，隔着主路是体育场。',
      name === '一食堂',
    )
  }
  rect(39, 99, 14, 1, 'paving')
  for (const x of [38, 53]) tile(x, 99, 'brick', '一食堂南侧停车区')
  road(
    '一食堂南侧停车区',
    [
      [37, 100],
      [54, 100],
    ],
    0,
    'brick',
  )
  rect(40, 78, 13, 10, 'square', '博语广场')
  rect(38, 79, 2, 2, 'brick')
  tile(37, 80, 'brick', '博语广场西侧')
  rect(40, 78, 12, 1, 'brick')
  rect(40, 79, 12, 1, 'square', '博语广场花架')
  rect(40, 80, 3, 1, 'brick')
  road(
    '博语广场',
    [
      [37, 83],
      [56, 83],
    ],
    1,
    'square',
  )
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) ground[83 + j][46 + i] = GROUND_BORDER
  for (const [x, y] of [
    [46, 83],
    [46, 80],
    [58, 94],
    [58, 97],
    [58, 99],
    [66, 145],
  ])
    lights.push({ x, y, radius: 0.59, texture: 4 })
  point('博语广场', '生活', [46, 86], '两座食堂之间的生活区广场，东侧连着体育场西侧主路。')
  for (const [id, x, z, w] of dorms) {
    const [u, v] = project([x, z]),
      y = v + 2
    const size = 2 * Math.floor(w / 8) + 1
    if (id === 14)
      road(
        '十四宿楼前',
        [
          [56, y],
          [u, y],
        ],
        0,
        'brick',
      )
    else if (id === 13)
      road(
        '十三宿楼前',
        [
          [56, y],
          [u, y],
        ],
        0,
        'brick',
      )
    else
      road(
        '学生公寓楼前',
        [
          [id === 12 ? 37 : 9, y],
          [id === 12 ? 54 : id === 1 ? 28 : 37, y],
        ],
        0,
        'brick',
      )
    const desc =
      id === 14
        ? '从老北门路口沿主路向北走，左边朝东开口的三面连楼就是十四宿。'
        : id === 13
          ? '六宿、十一宿北面，老北门内道路南侧。'
          : id === 12
            ? '二食堂北侧，沿主路左转。'
            : id === 1
              ? '篮球场以西，映清湖北侧，靠近临潮湖。'
              : (id <= 6 ? '宿舍区中路西侧，靠近临潮湖。' : '宿舍区中路东侧，靠近食堂。') +
                '由南向北依次是' +
                (id <= 6 ? '二至六宿。' : '七至十一宿。')
    door(prop('dorm', u, y, size, 4, '第' + id + '学生公寓'), '宿舍', [u, y], 'south', desc)
  }
  rect(30, 104, 3, 4, 'brick')
  for (const { x, y } of lotCars) tile(x, y, 'brick')
  for (const [x, y, name, detail] of [
    [56, 188, '学府路门', '进校沿中央绿化带两侧直走，到阅新广场。左转去一教，右转去二教。'],
    [101, 130, '东门', '沿路向西经过三教北侧，右边是网球馆，左边是图书馆。'],
    [96, 49, '老北门', '进门往西走，右侧有快递站。继续向西到生活区主路。通行以学校通知为准。'],
    [72, 8, '新北门', '向西南接主路。十四宿在主路西侧，通行以学校通知为准。'],
  ] as const) {
    point(name, '校门', [x, y], detail)
    for (const s of [-1, 1]) {
      const front = name === '学府路门'
      lights.push({ x: front ? x + s * 5 : x + 1, y: front ? y : y + s * 3, radius: 0.68, texture: 4 })
    }
    if (name !== '学府路门')
      for (const s of [-1, 1]) {
        const u = x + (name === '老北门' ? 2 : 1) + (name === '新北门' ? s : 0)
        const v = y + 3 * s
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (terrain[v + dy][u + dx] === 'grass') tile(u + dx, v + dy, 'brick')
          }
      }
    prop(
      'gate',
      x + (name === '学府路门' ? 0 : name === '老北门' ? 2 : 1),
      y + 5,
      name === '学府路门' ? 23 : 7,
      0,
      name,
    )
  }
  road('学府路门内', [
    [58, 188],
    [67, 188],
  ])
  // Southern apron and the divided public avenue. Stop walking at
  // the curb. Only the spaces beneath the canopies connect to campus.
  rect(1, 195, width - 2, 2, 'paving')
  for (const y of [198, 206]) rect(1, y, width - 2, 4, 'paving')
  rect(54, 195, 5, 4, 'paving')
  rect(112, 194, 5, 16, 'paving')
  for (let y = 195; y < height; y++) {
    if (y === height - 1) for (let x = 112; x <= 116; x++) terrain[y][x] = 'paving'
    terrain[y][0] = terrain[y][1]
    terrain[y][width - 1] = terrain[y][width - 2]
  }
  rect(45, 193, 23, 2, 'brick', '学府路门外')
  rect(54, 189, 5, 5, 'paving', '学府路门内')
  for (const side of [-1, 1]) {
    rect(56 + side * 2, 189, 1, 5, 'brick', '学府路门人行通道')
    for (let v = 189; v < 194; v++) centers[v][56 + side * 2] = true
  }
  prop('bus', 67, 187, 7, 1)
  spots.push({
    x: 67,
    y: 188,
    name: '校车站',
    detail: machangdaoOpen ? '马场道校区' : '位于学府路门内，沿路向北可到滨海主楼。',
    group: machangdaoOpen ? '校门' : '生活',
    stamp: false,
    destination: machangdaoOpen ? 'machangdao' : undefined,
  })
  // Prefer continuous walks, leaving the narrow garden paths available
  // for manual exploration and as connectors rather than through streets.
  for (let y = 173; y <= 186; y++)
    for (let x = 41; x <= 71; x++) if (streets[y][x].startsWith('花园')) centers[y][x] = false
  sign(56, 172, '← 一教　↑ 主楼　二教 →')
  sign(41, 173, '← 一教　↑ 映清湖')
  sign(71, 173, '↑ 三教 · 东门　二教 →')
  sign(41, 145, '← 湖心亭　报告厅 →')
  sign(41, 130, '↑ 篮球场　图书馆 →')
  sign(56, 130, '↑ 食堂 · 宿舍区　↓ 图书馆')
  sign(71, 130, '← 图书馆　↓ 三教　东门 →')
  sign(56, 106, '← 一宿　↑ 一食堂　体育场 →')
  sign(56, 95, '← 一食堂　↑ 博语广场　医务室 ↘')
  sign(56, 70, '← 二食堂　↑ 十四宿　超市 ↗')
  sign(56, 50, '↑ 十四宿　快递站 · 老北门 →')
  sign(37, 95, '← 二宿 · 七宿　一食堂 →')
  // P05 faces the central building. The position within the west lawn is approximate.
  prop('motto', 45, 169, 3)
  // The west fork meets the garden diagonally. Fill both inside corners.
  tile(47, 180, 'brick', '花园小径')
  tile(48, 181, 'brick', '花园小径')
  for (const x of [49, 63]) {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (dx || dy) tile(x + dx, 179 + dy, 'brick', '花园小径')
        else tile(x, 179, 'grass')
      }
    prop('bush', x, 180)
  }
  for (const x of [44, 68]) {
    for (const y of [138, 144, 153, 159, 167, 173])
      if (!streets[y - 1][x]) prop(y === 144 ? 'lamp' : 'tree', x, y)
  }
  for (const x of [26, 86])
    for (const side of [-1, 1]) {
      prop('bench', x + side * 4, 171, 3)
      prop('flowers', x + side * 4, 170, 3)
    }
  for (const x of [41, 51]) prop('bench', x, 88, 3)
  for (const x of [38, 54, 58])
    for (let y = 61; y < 126; y += 10)
      if (terrain[y - 1][x] === 'grass' && !streets[y - 1][x]) prop('lamp', x, y)
  for (const x of [44, 68]) for (const y of [180, 184]) if (terrain[y - 1][x] === 'grass') prop('tree', x, y)

  for (const side of [-1, 1]) {
    for (const y of [162, 171]) prop('lamp', 56 + side * 10, y)
    for (const y of [178, 184, 186]) prop('lamp', 56 + side * 3, y)
    for (const y of [163, 168]) if (side !== -1 || y !== 168) prop('flowers', 56 + side * 11, y, 2)
    prop('bench', 56 + side * 10, 177, 3)
    prop('flowers', 56 + side * 5, 186, 3)
  }
  for (const side of [-1, 1]) {
    for (const [dx, y] of [
      [17, 164],
      [19, 170],
      [16, 182],
      [12, 185],
      [21, 191],
      [26, 191],
      [30, 191],
    ]) {
      const x = 56 + side * dx
      if (terrain[y - 1][x] === 'grass') prop(y === 170 ? 'blossom' : 'tree', x, y)
    }
    for (const y of [139, 151, 157, 166]) prop('lamp', 56 + side * 17, y)
    for (const y of [158, 167]) prop('bush', 56 + side * 18, y)
    for (const y of [75, 81, 96, 103]) {
      const column = 56 + side * 2
      if (!streets[y - 1][column] || !centers[y - 1][column]) prop('lamp', column, y)
    }
    for (const y of [163, 171, 178]) prop('lamp', 96 + side * 2, y)
  }
  for (const [x, y, width] of cycleBays) rect(x, y, width, 1, 'brick')
  for (const [u, v, species] of floweringTrees) {
    const [x, y] = project([u, v])
    if (
      terrain[y][x] !== 'grass' ||
      props.some((b) => Math.abs(x - b.x) <= b.width / 2 + 0.5 && y >= b.y - (b.depth ?? 1) - 1 && y <= b.y)
    )
      continue
    prop('blossom', x, y + 1).species = species
  }
  for (let y = 8; y < 191; y += 2)
    for (let x = 3; x < width - 3; x += 2) {
      if ((x >= 58 && x <= 94 && y >= 73 && y <= 109) || (x > 34 && x < 94 && y >= 109 && y <= 131)) continue
      if (x >= 37 && x <= 53 && y >= 76 && y <= 83) continue
      if (x >= 76 && x <= 84 && y < 16) continue
      if (x >= 99 && x <= 104 && y >= 125 && y <= 136) continue
      if (x === 73 && y >= 138 && y <= 156) continue
      if (x >= 28 && x <= 35 && y > 148 && y <= 153) continue
      if (x >= 18 && x <= 27 && y >= 119 && y <= 125) continue
      if ((y >= 158 && x >= 32 && x <= 80) || (y >= 140 && y < 158 && x > 42 && x < 70)) continue
      if (y === 38 && x >= 47 && x <= 55) continue
      if ((x > 38 && x < 55 && y > 75 && y < 93) || (x >= 15 && x <= 21 && y >= 143 && y <= 156)) continue
      if (spots.some((s) => Math.abs(s.x - x) <= 3 && y >= s.y - 1 && y <= s.y + 6)) continue
      if (
        terrain[y][x] !== 'grass' ||
        props.some((p) => Math.abs(x - p.x) < p.width / 2 + 1 && Math.abs(p.y - y) < 5)
      )
        continue
      const adjacent = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ].some(([a, b]) => streets[y + b]?.[x + a])
      const water = terrain[y][x - 1] === 'lake' || terrain[y + 1][x] === 'lake'
      const seed = (x * 13 + y * 7 + x * y) % 23
      if (!adjacent && !water && seed > 3) continue
      if (seed > 15) continue
      prop(
        water
          ? 'willow'
          : adjacent && seed === 6
            ? 'lamp'
            : seed < 9
              ? 'tree'
              : seed < 14
                ? 'bush'
                : 'blossom',
        x,
        y + 1,
      )
    }
}
