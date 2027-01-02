import { northern } from '../campus/perimeter'
import { blockGrid, footprintPath } from './footprint'
import { companionWalls, routeRadius } from './wallContact'
import { clinicZ, bayCentre, bath, hotWater } from '../campus/services'
import type { Model, XZ } from './model'
import { left, top, width, depth } from './ground'
import { dorms, parcel, track } from '../campus/binhaiPlan'

type Orbit = {
  elevation: number
  distance: number
  angle: number
  tilt: number
}
export type View = Orbit & {
  name: string
  at: XZ
  stand: XZ
  // A third-person arrival needs room for both the player and the camera.
  companion?: { stand?: XZ; lookAt?: XZ; tilt?: number; distance?: number; lift?: number; minAspect?: number }
  animatedWalk?: { stand?: XZ; portraitStand?: XZ; lookAt?: XZ; lookHeight?: number }
  animatedOrbit?: Orbit
  fov?: number
  framingAspect?: number
  portraitLift?: number
  lookAt?: XZ
  indoor?: boolean
  lookHeight?: number
  parking?: { heading: number; orbit: number; distance: number; pitch: number }
}
function stop(name: string, at: XZ, stand: XZ, elevation = 7, distance = 106, angle = 0, tilt = 23): View {
  return { name, at, stand, elevation, distance, angle, tilt }
}
export const places: View[] = [
  {
    ...stop('主楼', [0, 1], [0, 74], 14, 157, -29, 20),
    companion: { stand: [-1, 76] },
    animatedOrbit: { elevation: 16, distance: 96, angle: -23, tilt: 5 },
  },
  {
    ...stop('学府路南门', [0, 178], [8, 196], 5, 78, 0, 16),
    companion: { stand: [2.4, 199], lookAt: [1, 178], distance: 14, tilt: 3.8 },
    lookAt: [8, 182],
    lookHeight: 2.15,
  },
  stop('阅新广场', [0, 53], [0, 84], 1, 134, 8, 40),
  {
    ...stop('报告厅', [0, -28], [-49, -28], 7, 114, -90, 21),
    companion: { tilt: 2, lift: 4.5, minAspect: 0.56 },
  },
  {
    ...stop('图书馆', [0, -61], [0, -110], 8, 112, 158, 18),
    companion: { tilt: 2, lift: 3, distance: 11.2 },
  },
  {
    ...stop('一号教学楼', [-114, 98], [-69, 101], 5, 119, 46, 38),
    companion: { tilt: 2, lift: 2.6, minAspect: 0.78 },
  },
  {
    ...stop('二号教学楼', [116, 98], [69, 101], 5, 119, -47, 38),
    companion: { tilt: 2, lift: 2.6 },
  },
  {
    ...stop('三号教学楼', [111, -21], [61, -21], 7, 142, -32, 33),
    companion: { stand: [51, -20], tilt: 0, lift: 5.9, distance: 13, minAspect: 0.56 },
  },
  {
    ...stop('映清湖', [-158, -29], [-157, -17], 3, 79, -128, 32),
    companion: { stand: [-155, -21], tilt: 3, lift: 5.3, distance: 12.6 },
  },
  stop('篮球场', [-47, -173], [-14, -155], 1, 92, -26, 47),
  {
    ...stop('网球馆', [66, -126], [17, -126], 10.2, 119, -65, 29),
    companion: { stand: [14, -126], tilt: 1, lift: 4.4, distance: 11.5, minAspect: 0.55 },
  },
  stop('体育场', [track.x, track.z], [84, -227], 2, 240, 32, 48),
  {
    ...stop('一食堂', [-20, -254], [-6, -252], 5.98, 35, 88, 13),
    companion: { stand: [-2, -252], lift: 2.1 },
    lookAt: [-14, -251.5],
    lookHeight: 4.5,
  },
  {
    ...stop('二食堂', [-24, -383], [-6, -386], 5.47, 38, 103, 18),
    companion: { stand: [-2, -386], lift: 2.1 },
    lookAt: [-14, -386],
    lookHeight: 4.5,
  },
  {
    ...stop('博语广场', [-41, -322], [-27, -322], 2, 65, 77, 33),
    companion: { stand: [-24, -320] },
  },
  {
    companion: { lookAt: [186, -83], tilt: 2, lift: 3.4, distance: 14, minAspect: 0.79 },
    ...stop('东门', [186, -90], [203, -90], 2, 81, 98, 27),
    animatedOrbit: { elevation: 3.15, distance: 41, angle: 114, tilt: 13 },
  },
  {
    companion: { lookAt: [67, -689], tilt: 2, lift: 3.4, distance: 15, minAspect: 0.8 },
    ...stop('新北门', northern.gate, northern.stop, 2, 72, 109, 25),
    animatedOrbit: { elevation: 3.16, distance: 57, angle: 124, tilt: 14 },
  },
  ...dorms.map(([n, x, z]): View => {
    // No. 8 faces the water station across a narrow lane. Stand just
    // outside the canopy, leaving enough space for the numbered fascia.
    const stand: XZ = [x, z + (n === 8 ? 14 : 15)]
    const place =
      n === 14
        ? stop('14 号宿舍', [x, -547], stand, 6, 112, 52, 36)
        : stop(n + ' 号宿舍', [x, z], stand, 8, 78, 22, 31)
    // Look diagonally down the short gap in front of Nos. 5 and 10.
    // A shallower view here lands on the preceding row of pitched roofs.
    if (n === 5 || n === 10) place.animatedOrbit = { elevation: 10, distance: 62, angle: 40, tilt: 43 }
    else if (n >= 2 && n <= 12) place.animatedOrbit = { elevation: 10, distance: 68, angle: 19, tilt: 38 }
    // A shorter boom clears the facing eaves at Nos. 5 and 10.
    // Approach No. 8 diagonally to stay in the lane beside the water station.
    if (n === 5 || n === 10) place.companion = { stand: [x, z + 14], tilt: 1, distance: 9.5, lift: 4.5 }
    else if (n === 8) place.companion = {
      stand: [x - 5, z + 10], lookAt: [x + 1, z + 8.43], tilt: 0, distance: 8, lift: 5.1, minAspect: 0.58,
    }
    else place.companion = { tilt: 2.5, lift: 2.9 }
    return { ...place, lookAt: [x, z + 7], lookHeight: 4.23 }
  }),
  {
    companion: { lookAt: [175, -483], tilt: 2, lift: 3.4, distance: 15, minAspect: 0.8 },
    ...stop('老北门', [175, -490], [192, -490], 2, 87, 68, 25),
    animatedOrbit: { elevation: 3.15, distance: 41, angle: 116, tilt: 17 },
  },
  stop('一教内院', [-118, 92], [-102, 101], 4, 61, 39, 58),
  stop('二教内院', [118, 92], [102, 101], 4, 61, -39, 58),
  stop('三教内院', [114, -28], [100, -20], 4, 65, -29, 56),
  ...[1, 2, 3, 4].map((n) => stop('教师公寓' + n, [190, 182 - 39 * n], [185, 197 - 39 * n], 5, 63, -32, 24)),
  stop('映清湖荷塘', [-104, -25], [-82, -25], 0.98, 54, 52, 28),
  {
    ...stop('映清湖南岸', [-158, -9], [-158, 7], 2, 52, -31, 47),
    companion: { stand: [-162, 7], lookAt: [-158, -12], distance: 13, tilt: 6.5 },
  },
  stop('网球场', [73, -182], [12, -182], 1, 127, 14, 54),
  stop('排球场', [132, -126], [155, -126], 2, 75, 87, 39),
  {
    ...stop('体育场南入口', [84, -219], [84, -207], 2, 108, 16, 49),
    companion: { stand: [84, -213] },
  },
  {
    companion: { stand: [parcel.x, parcel.z + 17], tilt: 1, lift: 5, distance: 12, minAspect: 0.81 },
    ...stop('快递站', [parcel.x, parcel.z + 3], [parcel.x, parcel.z + 11], 2.55, 52, 27, 26),
    lookHeight: 2.12,
  },
  // Start parallel to the shopfronts, with the camera looking across the street.
  {
    companion: { tilt: 1.8, lift: 3.1, distance: 11.4, minAspect: 0.62 },
    ...stop('看台商铺', [8.9, -288], [2, -288], 2.32, 13, -109, 11),
    parking: { heading: 0, orbit: 1.764, distance: 11.65, pitch: 0.42 },
  },
  {
    ...stop('体育场主席台', [22, -296], [39, -296], 4, 64, 76, 14),
    companion: { tilt: 1, lift: 4, minAspect: 0.55 },
  },
  stop('一宿东侧停车区', [-109, -209], [-114, -201], 1.5, 54, 32, 47),
  stop('图书馆北侧停车区', [-46, -125], [-34, -99], 1, 89, 33, 49),
  {
    ...stop('映清湖观景台', [-145, -115], [-161, -94], 2.2, 76, -114, 37),
    companion: { stand: [-158, -97], distance: 11.7, tilt: 6, lift: 1.9 },
  },
  {
    ...stop('医务室', [8.8, clinicZ], [2, clinicZ], 2.68, 15, -78, 9),
    companion: { tilt: 2, lift: 2.8 },
  },
  {
    ...stop('看台营业厅', [8.9, bayCentre(1)], [2, bayCentre(1)], 2.48, 12.8, -87, 12),
    companion: { tilt: 2, lift: 2.8 },
  },
  {
    ...stop('学生浴室', [bath.west, bath.z + 6], [0, bath.z + 6], 6, 52, -63, 22),
    companion: { tilt: 2, lift: 2.6 },
  },
  stop('浴室楼超市', [bath.x + 2, bath.south], [bath.x + 2, -390], 4, 30, -16, 12),
  { ...stop('校车站', [41, 174], [41, 180], 1.83, 16, 8, 28), companion: { stand: [44, 180] } },
  {
    ...stop('开水房', [hotWater.x, hotWater.z + 3], [hotWater.x, -266], 2.64, 11.3, -12, 15),
    companion: { tilt: 0, lift: 4.9, distance: 7.2, minAspect: 0.58 },
  },
  stop('十四宿内院', [-70, -550], [-35, -550], 5, 82, 90, 29),
  {
    ...stop('招待所', [-178, 94], [-186, 99], 4.04, 45, -43, 32),
    companion: { stand: [-184, 100], tilt: 4, lift: 1.4 },
  },
  stop('教工餐厅', [-171, 148], [-171, 160], 3.75, 38, -26, 21),
  {
    ...stop('专家楼', [-191.5, 78], [-184, 83], 3.72, 39, 43, 34),
    companion: { stand: [-184, 83], tilt: 1, lift: 3.6, distance: 7.5, minAspect: 0.57 },
    animatedOrbit: { elevation: 7.34, distance: 37, angle: 136, tilt: 16 },
  },
  stop('体育场升旗台', [135, -296], [129, -296], 4, 36, -63, 12),
  {
    ...stop('主楼大厅', [0, 4], [0, 8], 3.46, 22, 0, 4.4),
    companion: { stand: [0, 0], tilt: 16, lift: 3, distance: 7.5, minAspect: 0.68 },
    indoor: true,
    lookAt: [0, -7],
    lookHeight: 2,
  },
]
const index = (x: number, z: number) => (Math.round(z) - top) * width + Math.round(x) - left
const inside = (x: number, z: number) => x >= -201 && x <= 224 && z >= -713 && z <= 198
export class Paths {
  private price: Uint8Array
  private terrain?: Uint8Array
  readonly walls?: ReturnType<typeof companionWalls>
  readonly obstacles: Model['obstacles']
  map: HTMLCanvasElement
  constructor(m: Model, canvas: HTMLCanvasElement, companions = false) {
    this.obstacles = m.obstacles
    const c = canvas.getContext('2d')!
    // Preserve water and the campus boundary before stamping the routing
    // grid. Walking uses the continuous footprints, including narrow gaps.
    if (companions) {
      this.walls = companionWalls(m)
      const surface = c.getImageData(0, 0, width, depth).data
      this.terrain = new Uint8Array(width * depth)
      for (let i = 0; i < this.terrain.length; ++i) this.terrain[i] = surface[4 * i] >= 55 ? 1 : 0
    }
    // Sample obstacles on the same integer metre grid as free(). Fractional
    // fillRect edges used to make narrow bollards walkable on pale paving.
    c.fillStyle = '#000'
    for (const o of m.obstacles) blockGrid(c, o)
    const pix = c.getImageData(0, 0, width, depth).data
    this.price = new Uint8Array(width * depth)
    for (let i = 0; i < this.price.length; i++) {
      const v = pix[4 * i]
      this.price[i] = v < 55 ? 0 : v < 158 ? 4 : 1
    }
    this.map = document.createElement('canvas')
    this.map.width = width
    this.map.height = depth
    const mini = this.map.getContext('2d')!
    mini.drawImage(m.materials.get('terrain')!.image, 0, 0, width, depth)
    mini.translate(-left, -top)
    for (const o of m.blocks) {
      mini.fillStyle = o.roof ?? '#a74d3d'
      mini.strokeStyle = '#fff6da'
      const outline = footprintPath(o)
      mini.fill(outline)
      mini.stroke(outline)
    }
  }
  free(x: number, z: number) {
    return inside(x, z) && !!this.price[index(x, z)]
  }
  onLand(x: number, z: number) {
    return inside(x, z) && !!(this.terrain ?? this.price)[index(x, z)]
  }
  walkable(x: number, z: number, radius = routeRadius) {
    return this.onLand(x, z) && (!this.walls || this.walls.clear(x, z, radius))
  }
  nearest([x, z]: XZ): XZ {
    const safe = (a: number, b: number) => this.free(a, b) && (!this.walls ||
      (this.walkable(a, b) && this.walkable(Math.round(a), Math.round(b))))
    for (let r = 0; r < 25; r++)
      for (let i = -r; i <= r; i++)
        for (const j of [-r, r]) {
          if (safe(x + i, z + j)) return [x + i, z + j]
          if (safe(x + j, z + i)) return [x + j, z + i]
        }
    return [8, 196]
  }
  route(start: XZ, goal: XZ): XZ[] {
    const a = index(...start),
      b = index(...goal)
    const scores = new Float32Array(width * depth).fill(Infinity),
      prev = new Int32Array(width * depth)
    const heap: [number, number][] = []
    function push(k: number, g: number) {
      const f = g + Math.hypot((k % width) - (b % width), Math.floor(k / width) - Math.floor(b / width))
      let j = heap.length
      while (j > 0) {
        const p = (j - 1) >> 1
        if (heap[p][1] <= f) break
        heap[j] = heap[p]
        j = p
      }
      heap[j] = [k, f]
      scores[k] = g
    }
    function pop() {
      const k = heap[0][0],
        end = heap.pop()!
      if (heap.length) {
        let j = 0
        while (j * 2 + 1 < heap.length) {
          let p = j * 2 + 1
          if (heap[p + 1] && heap[p + 1][1] < heap[p][1]) p++
          if (heap[p][1] >= end[1]) break
          heap[j] = heap[p]
          j = p
        }
        heap[j] = end
      }
      return k
    }
    push(a, 0)
    const closed = new Uint8Array(width * depth)
    while (heap.length) {
      const k = pop()
      if (k === b) {
        const line: XZ[] = []
        for (let i = k; i !== a; i = prev[i]) line.push([left + (i % width), top + Math.floor(i / width)])
        return [start, ...line.reverse()]
      }
      if (closed[k]) continue
      closed[k] = 1
      // A free, fractional starting position can round into a blocked cell.
      // Validate the first leg from the actual feet, then use grid centres.
      const x = (k % width) + left, z = Math.floor(k / width) + top
      const fromX = k === a ? start[0] : x, fromZ = k === a ? start[1] : z
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const n = k + dz * width + dx
          if (!this.price[n] || closed[n] || !inside(x + dx, z + dz)) continue
          if ((!this.walls || (dx && dz)) && (!this.price[k + dx] || !this.price[k + dz * width])) continue
          const g = scores[k] + this.price[n] * (dx && dz ? Math.SQRT2 : 1)
          if (scores[n] > g) {
            if (this.walls && this.walls.sweep(fromX, fromZ, x + dx - fromX, z + dz - fromZ, routeRadius) < 1) continue
            prev[n] = k
            push(n, g)
          }
        }
    }
    return []
  }
}
