import { paint } from './paint'
import type { Prop } from './maps'

// Oblique sprite with a shortened front elevation. The roof occupies
// the actual blocked tiles, including the slim north-south wings.
export function yardSprite(prop: Prop, night: boolean) {
  const { kind, wall, rows, roof } = prop.yard!
  const width = prop.width * 16,
    depth = (prop.depth ?? 1) * 16
  const height = rows * 12 + 7
  const p = paint(width, depth + height, prop.x)
  const { box } = p
  const ink = '#49303a',
    metal = '#f0e1c9'
  const red = kind === 'red' || kind === 'white'
  const shade = red ? '#8e283c' : '#493b44'
  const shine = red ? '#ec6b59' : '#b5957e'
  const tall = depth > width
  box(0, 0, width, depth + height, ink)
  box(2, depth, width - 4, height - 2, wall)
  box(width - 6, depth, 4, height - 2, '#3c233750')
  box(2, depth + height - 5, width - 4, 3, kind === 'white' ? '#607181' : '#856354')
  for (let i = 3; i < width - 4; i += red ? 3 : 13) box(i, depth + 2, 1, height - 8, '#47253925')
  const count = kind === 'white' ? 4 : kind === 'east' ? 1 : kind === 'red' ? 6 : Math.floor(width / 18)
  const ww = width / count >= 20 ? 12 : 10
  for (let j = 0; j < rows; j++) {
    const y = depth + 4 + 12 * j
    for (let i = 0; i < count; i++) {
      const x = Math.round(((i + 0.5) * width) / count - ww / 2)
      if (kind === 'low' && i === count - 3) {
        box(x - 2, y - 1, ww + 4, 15, ink)
        box(x - 1, y, ww + 2, 14, '#645559')
        for (let k = 0; k < 6; k++) box(x - 1, y + k * 2, ww + 2, 1, '#a2988d')
        box(x - 3, y - 2, ww + 6, 2, shade)
        continue
      }
      box(x - 1, y - 1, ww + 2, 9, ink)
      box(x, y, ww, 7, night && (i + j) % 3 ? '#ed9c4b' : '#597482')
      box(x, y, ww, 2, night && (i + j) % 3 ? '#ffec98' : '#accfd4')
      box(x, y + 2, ww, 1, ink)
      for (let a = 3; a < ww; a += 4) box(x + a, y + 3, 1, 4, metal)
      box(x - 1, y + 8, ww + 2, 1, kind === 'red' ? '#e97256' : metal)
    }
  }
  for (const x of [3, width - 7]) {
    box(x, depth, 3, height - 4, ink)
    box(x, depth, 2, height - 4, '#b3927d')
    box(x, depth, 1, height - 4, metal)
  }
  box(1, 1, width - 2, depth, shade)
  box(3, 3, width - 6, depth - 5, roof)
  if (tall) {
    for (let k = 5; k < depth - 4; k += 4) {
      box(4, k, width - 8, 1, '#311e372b')
      box(4, k + 1, width - 8, 1, '#fff0d723')
    }
    box(width / 2, 3, width / 2 - 3, depth - 5, '#3a193432')
    box(width / 2 - 1, 2, 2, depth - 4, shine)
  } else {
    for (let k = 5; k < width - 4; k += 5) {
      box(k, 3, 1, depth - 5, '#4f233638')
      box(k + 1, 3, 1, depth - 5, '#ffdfb82f')
    }
    box(3, 3, width - 6, depth / 2 - 3, '#42162e36')
    box(3, depth / 2, width - 6, 2, shine)
  }
  box(3, 2, width - 5, 1, shine)
  box(1, depth - 1, width - 2, 1, kind === 'white' ? metal : shine)
  box(1, depth, width - 2, 2, '#48233477')
  if (kind === 'east')
    for (let i = 0; i < 9; i++) {
      const y = 8 + i * 19
      box(width - 16, y - 2, 7, 9, ink)
      box(width - 15, y - 1, 5, 7, wall)
      box(width - 16, y - 3, 7, 2, '#c29170')
    }
  return p.canvas
}
