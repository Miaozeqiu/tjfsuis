import { GROUND_GRASS } from '../gameContent'
import type { Campus, Point } from './maps'

// Integer-cost Dijkstra: prefer street centres over clipping the inside of
// every corner. The same collision layer is used by manual and guided walks.
export function walkingPath(map: Campus, start: Point, end: Point): Point[] {
  const { width, ground } = map.data
  if (ground[end.y]?.[end.x] !== GROUND_GRASS || ground[start.y]?.[start.x] !== GROUND_GRASS) return []
  const first = start.y * width + start.x,
    last = end.y * width + end.x
  const buckets: number[][] = [[first]]
  const distance = new Map([[first, 0]])
  const parent = new Map<number, number>()
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const id of buckets[cost] ?? []) {
      if (distance.get(id) !== cost) continue
      if (id === last) {
        const path: Point[] = []
        for (let step: number | undefined = id; step !== undefined; step = parent.get(step))
          path.push({ x: step % width, y: Math.floor(step / width) })
        return path.reverse()
      }
      for (const next of [id - width, id + width, id + 1, id - 1]) {
        const y = Math.floor(next / width),
          x = next % width
        if (ground[y]?.[x] !== GROUND_GRASS) continue
        const previous = parent.get(id)
        const turn = previous !== undefined && id - previous !== next - id
        const score = cost + (map.centers[y][x] ? 2 : 4) + (turn ? 2 : 0)
        if (score >= (distance.get(next) ?? Infinity)) continue
        distance.set(next, score)
        parent.set(next, id)
        ;(buckets[score] ??= []).push(next)
      }
    }
  }
  return []
}

export function instructions(map: Campus, path: Point[]) {
  const legs: { arrow: string; name: string; turn: string; end: number }[] = []
  const arrows = ['↑', '→', '↓', '←']
  let previous = -1
  for (let i = 1; i < path.length; ) {
    const { x, y } = path[i - 1]
    const dx = path[i].x - x,
      dy = path[i].y - y
    const direction = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0
    let j = i
    while (j + 1 < path.length && path[j + 1].x - path[j].x === dx && path[j + 1].y - path[j].y === dy) j++
    // A single tile on a bend should not announce two turns.
    if (j - i >= 2 || i === 1 || (j === path.length - 1 && j > i)) {
      const names = new Map<string, number>()
      for (let k = i; k <= j; k++) {
        const { x, y } = path[k]
        const name = map.streets[y][x] || (map.terrain[y][x] === 'track' ? '体育场内' : '步道')
        names.set(name, (names.get(name) ?? 0) + 1)
      }
      const name = [...names].sort((a, b) => b[1] - a[1])[0][0]
      const turn =
        previous < 0 ? '沿' : ['直行至', '右转至', '掉头至', '左转至'][(direction - previous + 4) % 4]
      if (previous === direction) legs[legs.length - 1].end = j
      else legs.push({ arrow: arrows[direction], name, turn, end: j })
      previous = direction
    }
    i = j + 1
  }
  return legs
}

export function drawRoute(ctx: CanvasRenderingContext2D, path: Point[], size: number, overview = false) {
  if (!path.length) return
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (const p of path) ctx.lineTo((p.x + 0.5) * size, (p.y + 0.625) * size)
  ctx.strokeStyle = overview ? '#fff6cb' : '#134438b0'
  ctx.lineWidth = size * (overview ? 1.55 : 0.22)
  ctx.stroke()
  ctx.strokeStyle = overview ? '#e54224' : '#fff4a2'
  ctx.lineWidth = size * (overview ? 0.93 : 0.105)
  if (!overview) ctx.setLineDash([size * 0.26, size * 0.34])
  ctx.stroke()
  ctx.setLineDash([])
  const end = path.at(-1)!
  ctx.beginPath()
  ctx.arc((end.x + 0.5) * size, (end.y + 0.625) * size, size * (overview ? 1.26 : 0.32), 0, Math.PI * 2)
  ctx.fillStyle = '#ec4627'
  ctx.fill()
  ctx.lineWidth = size * (overview ? 0.4 : 0.07)
  ctx.strokeStyle = 'white'
  ctx.stroke()
  ctx.restore()
}
