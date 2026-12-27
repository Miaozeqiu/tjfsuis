import { lake } from './binhaiPlan'
import type { MapSeason } from '../gameContent'
import type { Campus } from './maps'
import type { Pen } from './paint'

// B03, B06: the leaves hug the bank of the east cove, leaving the passage
// beside the bridge clear. The shoreline, not an ellipse, defines the bed.
type Pad = { x: number; z: number; tone: number; r: number; height: number; turn: number; bloom: boolean }
let cache: Pad[] | undefined
export function lotusBed() {
  if (cache) return cache
  const c = document.createElement('canvas').getContext('2d')!
  const shore = new Path2D(lake)
  let seed = 1323
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const leaves: Pad[] = []
  c.lineWidth = 2.22
  for (let j = 0; j < 49; j++)
    for (let i = 0; i < 42; i++) {
      const z = -47 + j * 0.89 + 0.62 * rnd()
      const x = -122 + i * 0.935 + 0.61 * rnd()
      if (x < -119.7 + Math.sin(z * 1.4) + 1.76 * Math.sin(z * 0.63) + rnd()) continue
      if (!c.isPointInPath(shore, x, z) || c.isPointInStroke(shore, x, z)) continue
      const raised = rnd() > 0.7
      const tone = rnd() * 0.53 + 0.22 + 0.14 * Math.sin(x * 0.46 + z * 0.53) + 0.1 * Math.cos(z * 0.63)
      const height = raised ? 0.21 + rnd() * 0.32 : 0.088 + rnd() * 0.117
      const r = (raised ? 0.35 : 0.41) + rnd() * 0.247
      leaves.push({ x, z, tone, r, height, turn: rnd() * Math.PI * 2, bloom: rnd() < 0.032 })
    }
  cache = leaves.sort((a, b) => a.height - b.height)
  return cache
}
export function lotusPixels({ oval, box }: Pen, map: Campus, season: MapSeason) {
  if (season === 'winter') return
  const autumn = season === 'fall',
    summer = season === 'summer'
  const greens = autumn
    ? ['#466550', '#617d3c', '#97853f', '#b6a343']
    : ['#155a58', '#16816d', '#57a548', '#9bbb3d']
  const blooms: number[][] = []
  for (const [j, p] of lotusBed().entries()) {
    if (j % (summer ? 3 : 5)) continue
    const x = Math.round(56 * 16 + 8 + p.x * 4),
      y = Math.round(152 * 16 + 8 + p.z * 4)
    if (
      ![
        [0, -5],
        [5, 0],
        [-5, 0],
        [0, 5],
      ].every(([a, b]) => map.terrain[(y + b) >> 4]?.[(x + a) >> 4] === 'lake')
    )
      continue
    const r = Math.round(p.r * (summer ? 7 : 5))
    const idx = Math.min(3, Math.floor(p.tone * 4))
    oval(x, y + 2, r + 1, r, '#214d596a')
    oval(x, y + 1, r, r - 1, '#164d49')
    oval(x, y, r, r - 1, greens[idx])
    box(x + Math.round(Math.sin(p.turn)), y - r + 1, r - 1, 1, autumn ? '#dcc670' : '#b8d957')
    box(x - 1, y, 2, 1, greens[Math.max(idx - 1, 0)])
    if (summer && p.bloom) blooms.push([x, y])
  }
  for (const [x, y] of blooms) {
    box(x, y - 5, 1, 5, '#477737')
    oval(x, y - 4, 4, 2, '#8b335e')
    for (const s of [-1, 1]) {
      box(x + 2 * s - 1, y - 6, 3, 3, '#ff91a1')
      box(x + 3 * s, y - 7, 1, 2, '#ffe0d9')
    }
    oval(x, y - 6, 1, 3, '#fff1dc')
    box(x - 1, y - 5, 3, 2, '#ffd443')
  }
}
