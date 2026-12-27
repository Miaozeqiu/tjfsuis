import { lanes, laneNames } from '../campus/binhaiPlan'
import type { Campus } from '../campus/maps'
import { tile } from '../machang3d/projection'
import type { XZ } from './model'

const segments = lanes.flatMap((points, i) =>
  points.slice(1).map(([x, z], j) => {
    const [u, v] = points[j]
    return {
      x,
      z,
      dx: u - x,
      dz: v - z,
      radius: i <= 2 ? 7.4 : i <= 10 ? 6.55 : i < 24 ? 4.6 : 3.75,
      name:
        i === 7 && j === 1
          ? '新北门内'
          : i === 2
            ? x < 0 && u < 0
              ? '主楼西侧'
              : x > 0 && u > 0
                ? '主楼东侧'
                : '学府路门内'
            : laneNames[i],
    }
  }),
)

// Return an on-campus description only when the walker is on that lane.
// Outside a lane (e.g. on the running track) distance remains available.
export function streetAt([x, z]: XZ, campus?: Campus) {
  if (campus) {
    const [i, j] = tile(x, z)
    return (campus.streets[j]?.[i] ?? '').split(' · ')[0]
  }
  let min = Infinity,
    name = ''
  for (const p of segments) {
    const a = x - p.x,
      b = z - p.z
    const t = Math.max(0, Math.min(1, (a * p.dx + b * p.dz) / (p.dx * p.dx + p.dz * p.dz || 1)))
    const d = (a - p.dx * t) ** 2 + (b - p.dz * t) ** 2
    if (d <= p.radius ** 2 && d < min) {
      min = d
      name = p.name
    }
  }
  return name
}

// Simplify only for spoken-style turns. The walker, route line and distances
// follow all original samples, including the last metre to the entrance.
const distance = ([x, z]: XZ, [u, v]: XZ) => Math.hypot(x - u, z - v)
function corners(path: XZ[]) {
  const n = path.length - 1
  const keep = [0, n],
    todo = [[0, n]]
  while (todo.length) {
    const [i, j] = todo.pop()!
    const [a, b] = path[i],
      dx = path[j][0] - a,
      dz = path[j][1] - b
    let max = 4.18 ** 2,
      corner = 0
    for (let k = i + 1; k < j; k++) {
      const x = path[k][0] - a,
        z = path[k][1] - b
      const t = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz || 1)))
      const e = (x - dx * t) ** 2 + (z - dz * t) ** 2
      if (e > max) {
        max = e
        corner = k
      }
    }
    if (corner) {
      keep.push(corner)
      todo.push([i, corner], [corner, j])
    }
  }
  return keep.sort((a, b) => a - b)
}
export function routeGuide(path: XZ[], campus?: Campus) {
  if (path.length < 2) return
  const metres = [0]
  for (let i = 1; i < path.length; i++) metres.push(metres[i - 1] + distance(path[i - 1], path[i]))
  const total = metres[metres.length - 1]
  const pts = corners(path)
  const turns: { at: number; angle: number; action: string; arrow: string; road: string }[] = []
  for (let k = 1; k < pts.length - 1; k++) {
    const a = pts[k - 1],
      b = pts[k],
      c = pts[k + 1]
    if (metres[b] < 4 || total - metres[b] < 8) continue
    const u = path[b][0] - path[a][0],
      v = path[b][1] - path[a][1]
    const x = path[c][0] - path[b][0],
      z = path[c][1] - path[b][1]
    const angle = (Math.atan2(u * z - v * x, u * x + v * z) * 180) / Math.PI
    if (Math.abs(angle) < 26) continue
    const road = streetAt(path[Math.min(c, b + 10)], campus)
    const right = angle > 0
    const turn = { at: metres[b], angle, action: right ? '右转' : '左转', arrow: right ? '↱' : '↰', road }
    const prev = turns[turns.length - 1]
    const gap = prev ? turn.at - prev.at : Infinity
    // Grid routing often clips a street corner with two 45° turns.
    // Treat the pair as a single junction but keep full right-angle bends.
    if (prev && prev.action === turn.action && gap < 22 && Math.abs(prev.angle + turn.angle) < 131) {
      prev.angle += turn.angle
      prev.road = turn.road
    } else if (
      prev &&
      prev.action !== turn.action &&
      gap < 13 &&
      Math.abs(prev.angle) < 62 &&
      Math.abs(turn.angle) < 62
    ) {
      turns.pop()
    } else turns.push(turn)
  }
  for (const t of turns)
    if (Math.abs(t.angle) < 59) {
      t.action = t.angle > 0 ? '向右前方' : '向左前方'
      t.arrow = t.angle > 0 ? '↗' : '↖'
    }
  function next(position: XZ, remaining: number) {
    const i = Math.max(1, path.length - remaining)
    const walked = remaining ? metres[i] - distance(position, path[i]) : total
    const turn = turns.find((t) => t.at > walked)
    const arrow = turn?.arrow ?? '↑'
    const d = Math.max(1, Math.round((turn?.at ?? total) - walked))
    const text = turn
      ? (d <= 3 ? '即将' : d + ' 米后') + turn.action
      : remaining
        ? '距终点约 ' + d + ' 米'
        : '已到达'
    const street = turn && d <= 9 && turn.road ? turn.road : streetAt(position, campus)
    const progress = Math.floor(100 * Math.min(1, Math.max(0, walked / (total || 1))))
    return { arrow, text, street, progress }
  }
  return { total, turns, next }
}
