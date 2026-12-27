import type { Pen } from './paint'
import { neighbours } from './cityContext'
import type { MapSeason } from '../gameContent'

// Muted background elevations distinguish the surrounding blocks from
// campus destinations. Keep the whole silhouette inside the verge.
export function cityBackdrop(p: Pen, season: MapSeason) {
  const { box, oval } = p
  const dark = '#5c4242',
    stone = '#e8cb99'
  for (const [x, z, width, depth, n, profile] of neighbours) {
    const left = Math.round((x - width / 2) * 16 + 8),
      top = Math.round((z - depth / 2) * 16 + 8)
    const w = Math.round(width * 16),
      d = Math.round(depth * 16)
    const h = Math.min(Math.floor(d * 0.66), n * 10 + 5)
    const tiled = profile === 'tile',
      a = left,
      y = top + d - h
    const edge = tiled ? '#bb6b46' : '#a9917a'
    const roof = tiled ? '#a95543' : '#847476'
    box(a + 3, top + 5, w, d, '#4e3d384d')
    box(a - 1, top - 1, w + 2, d + 2, dark)
    box(a, y, w, h, tiled ? '#b87e57' : profile === 'slab' ? '#c49672' : '#bd9070')
    box(a, y, w, 4, '#9c6d57')
    box(a + w - 3, y, 3, h, '#956959')
    box(a, y + h - 3, w, 3, '#7d5b58')
    const count = Math.max(2, Math.floor(w / 13)),
      rows = Math.max(1, Math.floor(h / 10))
    for (let j = 0; j < rows; j++) {
      const b = y + Math.floor((j * h) / rows) + 3
      for (let k = 0; k < count; k++) {
        const u = a + Math.round(((k + 0.5) * w) / count)
        const shade = (k * 31 + j * 17) % 5 === 0 ? '#5d505a' : '#526070'
        box(u - 4, b, 8, 6, '#764b45')
        box(u - 3, b, 6, 5, shade)
        box(u - 3, b, 6, 2, '#9aadae')
        box(u, b, 1, 5, '#e3c7a4')
        box(u - 4, b + 6, 8, 1, stone)
        if (k % 5 === 1) box(u + 3, b + 4, 3, 2, '#dfceb6')
      }
    }
    box(a, top, w, d - h + 1, edge)
    box(a + 2, top + 2, w - 4, d - h - 3, season === 'winter' ? '#cedadc' : roof)
    box(a + 2, top + 1, w - 2, 1, tiled ? '#dd986b' : '#d6bf95')
    box(a, y - 1, w, 1, stone)
    if (tiled) {
      for (let i = 3; i < w - 2; i += 4) box(a + i, top + 2, 1, d - h - 3, '#79433d88')
      const ridge = Math.round((d - h) / 2)
      box(a + 1, top + ridge, w - 2, 2, '#d28b62')
      box(a + 3, top + 2, w - 6, ridge - 2, '#6c304044')
    } else {
      for (let k = 0; k < w - 16; k += 18) box(a + 5 + k, top + 2, 1, d - h - 3, '#6353604d')
      box(a + 8, top + 3, 16, 7, dark)
      box(a + 9, top + 3, 14, 5, '#c9b79f')
      box(a + 10, top + 3, 12, 1, '#f2dfbd')
    }
    for (let i = 0; i < w - 6; i += 9) {
      const u = a + i + 2
      const fill = season === 'winter' ? '#709095' : season === 'fall' ? '#a26037' : '#597c4a'
      oval(u, y + h + 4, 5, 3, '#38343444')
      oval(u, y + h + 1, 5, 4, fill)
      box(u - 3, y + h - 2, 4, 1, season === 'winter' ? '#d5eeee' : season === 'fall' ? '#efab4b' : '#95a64c')
    }
  }
}
