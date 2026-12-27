type Point = [number, number]
// M01/M04, aligned to the library axis. The new gate is at the end
// of the diagonal, not midway up the straight road. All distances
// including the setbacks from the public avenue are approximate.
export const northern = {
  bend: [0, -674] as Point,
  gate: [65, -696] as Point,
  stop: [81, -701] as Point,
  exit: [115, -713] as Point,
}
export const avenue: Point[] = [
  [265, 274],
  [264, 219],
  [257, -90],
  [227, -294],
  [211, -389],
  [199, -490],
  [115, -713],
  [102.62, -746],
]
// A14/B01. A service lane along the gate apron, four marked lanes
// either side of a planted median, and a pedestrian axis east of the gate.
// Dimensions estimated against the entrance, in game metres.
export const xuefu = {
  service: 202.5,
  near: 217,
  far: 258,
  crossing: 23,
  width: 14,
  get middle() {
    return (this.near + this.far) / 2
  },
}
export const carriageways: [number, number][] = [
  [xuefu.service, 6],
  [xuefu.near, xuefu.width],
  [xuefu.far, xuefu.width],
]
// Straight sections of railing terminate outside the two gate houses.
export const railings: Point[][] = [
  [
    [-204, -602],
    [47, -698],
    [59, -707],
  ],
  [
    [72, -687],
    [85, -692],
    [111, -635],
    [168, -501],
  ],
  [
    [178, -479],
    [188, -389],
    [207, -265],
    [216, -106],
    [186, -101],
  ],
  [
    [186, -79],
    [219, -73],
    [220, 111],
    [220, 171],
    [157, 171],
    [157, 190],
  ],
  [
    [-182, 190],
    [-202, 190],
    [-205, 132],
  ],
]
// The training area ends behind the road. Keep a short approach at
// each gate so a walker can turn around and face the campus.
export const boundary: Point[] = [
  [-205, 199],
  [-205, -601],
  [59, -713],
  [84, -713],
  [91, -696],
  [74, -686],
  [85, -692],
  [111, -635],
  [168, -501],
  [196, -501],
  [196, -479],
  [178, -479],
  [188, -389],
  [207, -265],
  [216, -106],
  [186, -101],
  [216, -101],
  [216, -79],
  [186, -79],
  [219, -73],
  [220, 111],
  [220, 171],
  [157, 171],
  [157, 199],
]

// Compress only the external roadside on the smaller 2D board. Lanes
// behind the gates keep their respective campus positions.
export const pixelAvenue: Point[] = [
  [80, 1],
  [90, 17],
  [105, 49],
  [110, 77],
  [111, 130],
  [113, 164],
  [114, 194],
]
