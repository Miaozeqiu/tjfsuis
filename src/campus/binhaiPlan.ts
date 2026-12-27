import { northern } from './perimeter'
type XZ = [number, number]
// B03 and B06. The island narrows towards the white bridge. All map
// layers, water masks and navigation use the same pair of outlines.
export const lake =
  'M-192 -181 Q-157 -177 -136 -189 Q-107 -195 -112 -173 C-114 -157 -141 -161 -150 -141 C-160 -114 -128 -119 -118 -105 Q-134 -86 -108 -94 C-99 -102 -100 -77 -121 -79 Q-145 -104 -148 -79 Q-131 -65 -114 -73 C-101 -74 -90 -83 -84 -66 C-77 -49 -96 -45 -98 -59 Q-101 -67 -107 -64 C-120 -61 -117 -49 -136 -46 Q-139 -39 -137 -31 C-136 -25 -127 -24 -122 -21 C-116 -20 -118 -35 -105 -37 C-94 -39 -80 -29 -85 -17 C-88 -5 -95 -3 -103 -6 C-119 -13 -125 -12 -130 -2 Q-133 5 -148 3 Q-151 -4 -158 -5 L-171 -6 C-192 -8 -196 -35 -181 -49 C-171 -58 -168 -63 -172 -78 C-196 -100 -201 -136 -192 -181 Z'
export const island =
  'M-171 -26 Q-170 -32 -164 -34 C-159 -36 -154 -49 -149 -50 Q-143 -50 -145 -45 Q-146 -42 -146 -37 C-146 -30 -145 -14 -152 -15 Q-158 -18 -163 -16 Q-166 -15 -171 -23 Z'
export const islandWalk = 'M-161 -16 Q-163 -24 -158 -29 C-154 -33 -151 -40 -145 -40'
export const bridgeLanding: XZ = [-159, 5.9]
export const bridges: XZ[][] = [
  [
    [-161, -17],
    [-159, -12],
    [-161, -10],
    [-159, -5],
  ],
  [
    [-147, -40],
    [-136, -40],
  ],
]
// A22–A25, P31. The northern timber pier stops in open water.
// It is independent of the island's two crossings farther south.
export const lakeCourt = { x: -133, z: -133, radius: 11.8 }
export const lakeApproach: XZ[] = [
  [-90, -149],
  [-102, -146],
  [-112, -134],
  [-133, -133],
]
export const jetty: XZ[] = [
  [-140, -125],
  [-150, -117],
  [-149, -112],
  [-156, -107],
  [-156, -103],
]
export const lakeDeck = { x: -156, z: -97, width: 14, depth: 12 }
export const outerShore =
  'M-256 -474 C-172 -435 -226 -358 -218 -266 C-213 -183 -185 -98 -209 -33 Q-220 55 -256 93 '
// A03, A11 and A23. The open lake continues around a wooded island
// across from the library. The distant shore is scenic, not navigable.
export const outer =
  outerShore +
  'Q-289 92 -313 61 Q-349 19 -403 38 Q-440 59 -494 77 Q-665 153 -764 139 C-841 126 -971 156 -1053 96 Q-1148 48 -1124 -119 Q-1113 -253 -1035 -310 Q-969 -338 -870 -339 C-725 -357 -684 -319 -640 -382 C-556 -497 -507 -538 -425 -517 Q-316 -532 -256 -474 Z'
export const seaHill =
  'M-332 -71 Q-355 -9 -396 -8 C-451 -20 -525 28 -594 3 C-680 -22 -718 -8 -779 -85 Q-807 -147 -724 -212 C-646 -253 -583 -296 -494 -276 Q-365 -255 -350 -196 Q-324 -129 -332 -71 Z'
// These lanes are shared by the rendered ground and walking cost field.
// Metres, north = -Z. Coordinates are rectified to the main building's axis.
// The two roads include 4 m of carriageway and 3 m of pavement on either side.
// Leave 4 m beyond both bends, including the outer lane, before the pavement.
// A17: the dry fountain is north of the centre of the full apron.
export const jetsPlan = { z: 55, half: 10.4, run: 0.66, rows: 13 }
export const track = { x: 84, z: -297, r: 41.5, straight: 37.5, lanes: 8, laneWidth: 1 }
export const parcel = { x: 142, z: -505, w: 28, d: 12 }
export const lanes: XZ[][] = [
  [
    [0, 210],
    [0, 93],
  ],
  [
    [-60, 93],
    [60, 93],
  ],
  [
    [-60, -90],
    [-60, 110],
    [-26, 165],
    [26, 165],
    [60, 110],
    [60, -90],
  ],
  [
    [-181, 165],
    [-71, 165],
    [-26, 165],
  ],
  [
    [26, 165],
    [160, 165],
    [165, 165],
  ],
  [
    [-60, 33],
    [-48, 33],
    [48, 33],
    [60, 33],
  ],
  [
    [-60, -90],
    [60, -90],
    [160, -90],
    [160, 165],
  ],
  [[0, -90], northern.bend, northern.exit],
  [
    [0, -485],
    [63, -476],
    [153, -490],
    [199, -490],
  ],
  [
    [0, -387],
    [156, -387],
    [156, -207],
    [0, -207],
  ],
  [
    [156, -207],
    [160, -90],
    [257, -90],
  ],
  [
    [-190, -195],
    [-124, -195],
  ],
  [
    [-190, -270],
    [0, -270],
  ],
  [
    [-190, -329],
    [-73, -329],
  ],
  [
    [-6.1, -195],
    [-6.1, -450],
  ],
  [
    [-190, -195],
    [-190, -450],
    [-10, -450],
  ],
  [
    [-90, -195],
    [-90, -218],
    [-85, -225],
    [-79.5, -225],
    [-79.5, -450],
  ],
  [
    [-127.75, -223],
    [-127.75, -450],
  ],
  [
    [-190, -225],
    [0, -225],
  ],
  [
    [-190, -232],
    [-76, -232],
  ],
  [
    [-190, -310],
    [-86, -310],
  ],
  [
    [-190, -366],
    [-76, -366],
  ],
  [
    [-190, -401],
    [-10, -401],
  ],
  [
    [0, -503],
    [-113, -503],
    [-113, -597],
    [0, -597],
  ],
  [
    [-60, 93],
    [-78, 93],
    [-84, 101],
    [-123, 101],
  ],
  [
    [60, 93],
    [78, 93],
    [84, 101],
    [123, 101],
  ],
  [
    [60, -20],
    [110, -20],
    [110, -36],
    [102, -36],
  ],
  [
    [60, 24],
    [160, 24],
  ],
  [
    [152, -295],
    [193, -295],
    [193, -217],
    [158, -217],
  ],
  [
    [-60, -90],
    [-82, -90],
    [-90, -117],
    [-90, -195],
  ],
  [
    [-61, -27],
    [-34, -27],
  ],
  [
    [61, -27],
    [34, -27],
  ],
  [
    [-187, 65],
    [-190, 27],
    [-189, 6],
    [-158, 6],
    [-120, 9],
    [-65, 13],
  ],
  [
    [-136, -40],
    [-112, -43],
    [-96, -44],
    [-78, -36],
  ],
  [
    [-60, -90],
    [-78, -71],
    [-77, 3],
    [-60, 17],
  ],
  // A14–16. The two cross paths end at the sidewalks, on opposite sides of the median.
  [
    [-44, 125],
    [-8, 125],
  ],
  [
    [-27, 101],
    [-27, 148],
  ],
  [
    [-181, 165],
    [-187, 65],
  ],
  [
    [44, 125],
    [8, 125],
  ],
  [
    [27, 101],
    [27, 148],
  ],
]
export const dorms: [number, number, number, number][] = [
  [1, -152, -209, 57],
  [2, -153, -252, 43],
  [3, -153, -294, 43],
  [4, -153, -350, 43],
  [5, -153, -381, 43],
  [6, -153, -423, 43],
  [7, -103, -252, 42],
  [8, -103, -294, 42],
  [9, -103, -350, 42],
  [10, -103, -381, 42],
  [11, -103, -423, 42],
  [12, -49, -423, 56],
  [13, -119, -472, 85],
  [14, -62, -526, 55],
]

// B04, M01, M04 and M06. Three ranges of a single residence open
// east onto the north–south lane. The southern range is in dorms.
export const northResidence = { north: -574, west: -82.5, mid: -550, link: 34 }

// West stand faces east. Looking at it from the pitch, south is on the left.
// P10, P11, B09 and the September 2026 flag ceremony. Dimensions are estimates.
export const grandstands = [
  { x: 18, z: -296, w: 18, d: 128, h: 9.84, mid: 24, rows: 16, face: 1 },
  { x: 142.5, z: -296, w: 8, d: 102, h: 5.96, mid: 17, rows: 8, face: -1 },
] as const
export const flagBase = { x: 135, z: grandstands[1].z, w: 2.4, d: 6.4 }

// A23 and the two approaches in aerial A at 01:48–01:55. Buildings 2
// and 7 step back on the top storey. P09 shows the later white lattice.
export function dormProfile(id: number) {
  const terrace = id === 2 || id === 7
  return { floors: terrace ? 5 : 6, terrace, lattice: id >= 11 && id <= 14, lakeside: id === 1 }
}

// Route descriptions in the same order as lanes.
export const laneNames = [
  '学府路门内',
  '阅新广场南侧',
  '主楼两侧',
  '一教南侧',
  '二教南侧',
  '主楼台阶',
  '图书馆北侧',
  '生活区主路',
  '老北门内',
  '体育场环路',
  '东门内',
  '一宿南侧',
  '一食堂北侧',
  '学生公寓中路',
  '食堂东侧',
  '临潮湖畔',
  '学生公寓东侧',
  '学生公寓中路',
  '一宿北侧',
  '二宿南侧',
  '三宿北侧',
  '五宿南侧',
  '二食堂北侧',
  '十四宿西侧',
  '一教东门',
  '二教西门',
  '三教西门',
  '三教南侧',
  '体育场东侧',
  '篮球场西侧',
  '报告厅西门',
  '报告厅东侧',
  '映清湖南岸',
  '映清湖东岸',
  '映清湖步道',
  '花园横道',
  '花园小径',
  '招待所西侧',
  '花园横道',
  '花园小径',
]
