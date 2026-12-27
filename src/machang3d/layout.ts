import { poolRow } from '../campus/clockGarden'
import { buildCampus, type Prop } from '../campus/maps'
import type { XZ } from '../binhai3d/model'
import type { View } from '../binhai3d/routes'
import { GROUND_GRASS } from '../gameContent'

// This is the rectified street grid of the 2D game. Both views use the
// entrance tile as the arrival point, including side doors and courtyards.
export const town = buildCampus('machangdao')
import { unit, X, Z, tile, coords } from './projection'
export { unit, X, Z, tile, coords }
export const walk = (i: number, j: number) => town.data.ground[j]?.[i] === GROUND_GRASS
export function building(p: Prop) {
  const rows = p.depth ?? 1
  return { x: X(p.x), z: Z(p.y - (rows + 1) / 2), w: unit * p.width - 0.7, d: unit * rows - 0.7 }
}

// The Shaoxing Road gate is the starting point when requesting a route
// from an aerial view. The actual stops retain their order in the guide.
const first = [
  '钟楼',
  '绍兴道门',
  '逸夫教学楼',
  '体育场',
  '北疆博物院',
  '体育馆',
  '图书馆 A 区',
  '马场道门',
  '学生食堂',
]
function rank(name: string) {
  const index = first.indexOf(name)
  return index < 0 ? first.length : index
}
type Frame = [number, number, number, number, number, number]
// centre in tiles, height, range, bearing and elevation of the camera
const views: Record<string, Frame> = {
  钟楼: [45, 19.2, 7.93, 62, 172, 9.3],
  '图书馆 A 区': [51, 53.1, 11.82, 48, 151, 24],
  '图书馆 B 区': [33, 53.4, 6.2, 61, -155, 24],
  行政楼: [62.5, 17, 6.51, 48, -106, 29],
  和平楼: [60, 31, 4.25, 38, -71, 22],
  和平楼语言墙: [59.83, 31.87, 1.91, 4.31, -90, 1.2],
  校史馆: [45, 22.8, 6, 48, 15, 32],
  钟楼前喷泉: [45, poolRow, 3.91, 26, 146, 8],
  北疆博物院: [36, 29, 5, 29, -160, 24],
  博物院南楼: [39, 37.7, 4, 33, -26, 24],
  国际交流中心: [33, 66.5, 20, 55, 69, 20],
  学生食堂: [31, 77, 6.55, 45, -113, 24],
  医务室: [63, 43.8, 4.9, 39, 19, 21],
  大学生活动中心: [68, 53, 6.89, 58, -26, 26],
  培训中心: [25, 13.7, 5.7, 43, 18, 34],
  专家公寓: [24, 22, 4.45, 44, 23, 24],
  '19 号楼': [25.8, 34, 3.81, 25, -56, 28],
  留学生公寓: [26.64, 38.5, 4.84, 32, -63, 23],
  第1学生公寓: [12, 55.7, 5.51, 46, 6, 39],
  第2学生公寓: [9, 69, 5, 45, -41, 34],
  第3学生公寓: [13, 80, 20, 72, -28, 19],
  第4学生公寓: [18, 69, 9, 49, -73, 36],
  第5学生公寓: [40, 77, 20, 66, 52, 16],
  第6学生公寓: [80, 30, 10, 54, 24, 17],
  体育场: [59, 76.5, 1, 121, 82, 59],
  体育场主席台: [48.3, 76, 3, 53, 80, 19],
  排球场: [97, 60.5, 1, 46, 14, 44],
  南门球场: [79.5, 94, 1, 29, 159, 42],
  网球场: [63, 38.5, 1, 42, -74, 46],
  逸夫楼北侧: [89, 74.5, 17.85, 91, -144, 24],
  逸夫教学楼: [89, 79, 19.6, 87, -19, 13],
  逸夫楼西配楼: [82, 82, 10, 48, -28, 17],
  逸夫楼东配楼: [96, 82, 10, 48, 28, 17],
  体育馆: [109, 82, 8.4, 49, -19, 9],
  体育馆西侧门: [104, 82, 4.5, 24, -41, 25],
  校训园: [40, 42.21, 1.3, 22, -40, 32],
  钟楼南花园: [50, 39.7, 1.93, 23, 0, 18],
  校车站: [100, 92, 1.83, 17, -8, 22],
  体育馆东侧停车场: [119, 77, 1, 47, 19, 46],
  行政楼东侧停车区: [79, 21, 2, 58, 148, 45],
  绍兴道门: [89, 98, 3.7, 48, 10, 19],
  马场道门: [63, 4, 3.7, 46, 160, 18],
  钟楼前喷泉门: [45, 4, 3.7, 32, 164, 17],
}
// Stop on the same approach as the pixel marker, leaving space to see
// a full doorway at eye level. Values are in tiles along the access lane.
const approaches: Record<string, XZ> = {
  钟楼南花园: [0, 0.47],
  南门球场: [0.16, -1.93],
  网球场: [-2, 0.17],
  行政楼东侧停车区: [0.8, 1.3],
  博物院南楼: [2, 1.1],
  国际交流中心: [0, 1.12],
  和平楼: [-0.71, -0.44],
  第1学生公寓: [0.28, 2.16],
  校训园: [1.86, 1.87],
  体育场主席台: [2.7, 0],
  北疆博物院: [0.34, -2.91],
  体育馆西侧门: [-1.9, 0],
  体育馆: [-0.73, 2.91],
  逸夫楼东配楼: [0, 2.6],
  逸夫楼西配楼: [0, 2.6],
  逸夫教学楼: [0, 2.9],
  大学生活动中心: [-0.5, 1.33],
  医务室: [-0.78, 1.38],
  校史馆: [-1.49, 0.79],
  '图书馆 A 区': [0, -1.34],
  '图书馆 B 区': [0, -1.21],
  第2学生公寓: [0, 1.8],
  第3学生公寓: [0, 1.8],
  第4学生公寓: [0, 1.8],
  第5学生公寓: [0, 1.8],
  第6学生公寓: [0, 0.92],
  学生食堂: [0.8, -0.48],
  专家公寓: [0, 0.76],
  行政楼: [-0.44, 0],
  和平楼语言墙: [0.89, -0.1],
  留学生公寓: [-1.22, 0.4],
  '19 号楼': [-0.91, 0.71],
  逸夫楼北侧: [0, -1.32],
  校车站: [0, 1],
  钟楼前喷泉门: [0, 1.08],
  马场道门: [0, 1.1],
}
const aims: Record<string, XZ> = {
  校史馆: coords(43.87, 23.38),
  '19 号楼': coords(23.5, 34),
  留学生公寓: coords(23.5, 38.8),
  钟楼南花园: coords(49, 25),
  绍兴道门: coords(89, 81),
  马场道门: coords(59, 9),
  钟楼前喷泉门: coords(45, 20),
  行政楼东侧停车区: coords(80, 14),
  博物院南楼: coords(36.36, 37.8),
}
const eyeHeight: Record<string, number> = {
  校史馆: 3.14,
  北疆博物院: 6.08,
  体育馆: 7.41,
  钟楼南花园: 11.2,
  学生食堂: 3.7,
  绍兴道门: 13,
  钟楼前喷泉门: 9,
  逸夫楼北侧: 7.78,
  逸夫教学楼: 9.42,
  钟楼: 10.2,
  医务室: 3.37,
  博物院南楼: 5.54,
}
// The lower view keeps the clock face clear of the dormitory roofline.
// Do not change the surveyed positions or the photographic camera.
const animated: Record<string, NonNullable<View['animatedOrbit']>> = {
  钟楼: { elevation: 7.06, distance: 60, angle: 180, tilt: 1.82 },
  钟楼前喷泉: { elevation: 4.97, distance: 27, angle: 146, tilt: 3 },
  钟楼南花园: { elevation: 1.8, distance: 25, angle: -4, tilt: 7 },
  和平楼语言墙: { elevation: 1.91, distance: 5.18, angle: -90, tilt: 1.2 },
}
const arrivals: Record<string, NonNullable<View['animatedWalk']>> = {
  // Stay on the paved side of the leaf, with the street name and lantern in view.
  马场道门: { stand: coords(60.62, 6), lookAt: coords(61.15, 4.25), lookHeight: 2.56 },
  // From just outside the arch all seven lines of the 4.65 m panel fit a narrow screen.
  和平楼语言墙: { portraitStand: coords(58.02, 31.87) },
}
export const places: View[] = town.spots
  .map(({ name, x, y }) => {
    const p = town.props.find((p) => p.name === name)
    if (!p && !views[name]) throw new Error('Missing destination ' + name)
    const facing = p?.entrance?.facing
    const [i, j, elevation, distance, angle, tilt] = views[name] ?? [
      p!.x,
      p!.y - 2.5,
      7,
      Math.max(39, p!.width * 4.7),
      facing === 'north' ? 164 : facing === 'west' ? -70 : 18,
      33,
    ]
    const [dx, dy] = approaches[name] ?? [0, 0]
    const lookAt = aims[name]
    const lookHeight = eyeHeight[name] ?? (name.includes('配楼') ? 6.66 : Math.min(6, elevation))
    return {
      name,
      animatedOrbit: animated[name],
      lookAt,
      lookHeight,
      stand: coords(x + dx, y + dy),
      animatedWalk: arrivals[name],
      at: coords(i, j),
      elevation,
      distance,
      angle,
      tilt,
    }
  })
  .sort((a, b) => rank(a.name) - rank(b.name))
export const streets = town.roads.filter(
  (r) =>
    r.surface === 'paving' &&
    !['体育馆南侧', '图书馆 A 区北门', '图书馆 B 区北门', '食堂北侧', '医务室南侧'].includes(r.name),
)
export const driving = {
  lanes: streets.map(road => road.points.map(point => coords(...point))),
  origin: coords(town.spawn.x, town.spawn.y),
  allows(x: number, z: number) {
    const [i, j] = tile(x, z)
    const surface = town.terrain[j]?.[i]
    return (
      !!town.streets[j]?.[i] &&
      (surface === 'paving' || surface === 'square' || town.streets[j][i] === '绍兴道门内') &&
      !(i >= 48 && i <= 72 && j >= 61 && j <= 92)
    )
  },
}
