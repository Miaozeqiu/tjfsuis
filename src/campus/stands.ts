import { serviceBays, clinicZ, bayCentre } from './services'
import { project } from './binhaiLayout'
import type { Campus } from './maps'
import type { Pen } from './paint'
import { grandstands } from './binhaiPlan'

const ink = '#463144'
const iron = '#68617a'
const stone = '#d0b597'
const edge = '#fff1cf'
const rose = ['#872f52', '#d15a6a', '#ffa486']
const blue = ['#293862', '#516daf', '#95b6df']
const teal = ['#1e4751', '#2d8a82', '#78cdb1']

// North stays up in both halves. The front lip faces the pitch on either side.
export function drawStands(p: Pen, map: Campus) {
  const { box, line, oval } = p
  const { x, y, w, h } = map.track
  const cy = (y + h / 2) * 16
  for (const stand of grandstands) {
    const west = stand.face === 1
    const face = stand.face
    const front = (west ? x - 2 : x + w + 2) * 16
    const depth = stand.rows * 5
    const half = Math.round(stand.d * 1.6)
    const section = Math.round(stand.mid * 3.2)
    // Offset along the viewing direction. Positive offsets are toward the pitch.
    function slab(a: number, b: number, width: number, height: number, color: string) {
      box(front + face * a, cy + b, face * width, height, color)
    }
    slab(-depth - 2, -half + 2, depth + 6, half * 2 + 9, '#52334155')
    slab(-depth - 3, -half - 3, depth + 5, half * 2 + 9, ink)
    slab(-depth - 2, -half - 2, depth + 3, half * 2 + 3, stone)
    slab(-depth - 1, -half - 2, depth + 1, 2, edge)
    // The visitor sees the exposed south end of each bank, including its risers.
    for (let row = 0; row < stand.rows; row++) {
      const a = -5 * (row + 1)
      const rise = Math.round((row + 1) * 1.24)
      slab(a, half - 1, 5, 6, ink)
      slab(a, half - 1, 4, 5, '#86584d')
      slab(a, half - rise, 5, rise + 1, '#bf8972')
      slab(a, half - rise, 5, 1, edge)
      for (let j = -half + 1; j < half - rise - 1; j += 4) {
        const [dark, body, light] = Math.abs(j) < section ? rose : j < 0 ? teal : blue
        slab(a, j, 5, 4, dark)
        slab(a + 1, j, 3, 3, body)
        slab(a + 1, j, 2, 1, light)
      }
      for (const gap of [-half * 0.78, -section, section, half * 0.73, ...(west ? [-35, 35] : [])]) {
        slab(a, gap, 5, 9, iron)
        slab(a, gap + 1, 4, 7, '#c6b9aa')
        slab(a + 2, gap + 1, 1, 7, edge)
      }
    }
    // Low stainless balustrade with regular uprights.
    function rail(a: number, from: number, to: number) {
      slab(a, from, 4, to - from, ink)
      slab(a + 1, from, 2, to - from, '#a4b5bd')
      for (let b = from; b < to; b += 5) slab(a, b, 4, 1, edge)
    }
    if (!west) {
      rail(-1, -section, section)
      slab(-depth - 2, -half, 3, half * 2, edge)
      // Three steel poles on a two-tier stone base. Their feet follow the north/south axis.
      slab(4, -13, 10, 29, ink)
      slab(5, -12, 8, 26, '#873e38')
      slab(6, -11, 6, 23, '#c66347')
      for (const i of [-1, 0, 1]) {
        const a = front - 9 + i * 3,
          b = cy + i * 9,
          len = i ? 38 : 47
        line(a, b, a + 17, b + 8, '#4b324365')
        box(a - 1, b - len, 3, len + 1, ink)
        box(a, b - len, 1, len, edge)
        box(a - 2, b, 5, 2, iron)
        oval(a, b - len, 2, 2, ink)
        oval(a, b - len, 1, 1, '#ffce69')
      }
      continue
    }
    rail(0, -half, -section)
    rail(0, section, half)
    // Eight piers and a continuous pale lintel above the pink middle section.
    slab(-depth - 2, -section, 5, section * 2, ink)
    slab(-depth - 1, -section, 3, section * 2, edge)
    for (let i = 0; i < 8; i++) {
      const j = -section + Math.round((i * section * 2) / 7)
      slab(-depth - 3, j - 3, 11, 10, ink)
      slab(-depth - 2, j - 2, 9, 8, rose[0])
      slab(-depth - 2, j - 3, 9, 7, rose[1])
      slab(-depth - 2, j - 3, 9, 2, rose[2])
    }
    for (const s of [-1, 1]) {
      const b = s * 55
      slab(-22, b - 9, 23, 18, ink)
      slab(-22, b - 9, 23, 2, edge)
      slab(-22, b + 7, 23, 2, edge)
      slab(-16, b - 7, 17, 14, iron)
      for (let j = 0; j < 5; j++) slab(-13 + 3 * j, b - 6, 1, 12, stone)
    }
    // Projecting central dais, front shadow and metal guard.
    slab(-21, -34, 32, 76, ink)
    slab(-20, -33, 30, 69, stone)
    slab(-20, -33, 30, 2, edge)
    for (let i = 0; i < 6; i++) slab(-18, -29 + i * 10, 23, 9, '#b37b65')
    rail(6, -33, 35)
    slab(-20, 36, 30, 4, '#875946')
    // Keep each awning on the same bay as its 3D counterpart.
    const edgeX = front - depth
    for (let i = 0; i < 12; i++) {
      const b = project([4, bayCentre(i)])[1] * 16 + 8
      const color = serviceBays[i]?.[1] ?? [teal, rose, blue][i % 3][1]
      box(edgeX - 14, b - 13, 17, 26, ink)
      box(edgeX - 13, b - 12, 14, 24, color)
      for (let j = -11; j < 12; j += 6) {
        box(edgeX - 12, b + j, 10, 3, edge)
        box(edgeX - 13, b + j, 3, 3, '#deae7a')
      }
      box(edgeX - 1, b - 12, 2, 24, '#ffce79')
    }
    const mid = project([4, clinicZ])[1] * 16 + 8
    box(edgeX - 15, mid - 39, 22, 78, ink)
    box(edgeX - 14, mid - 38, 20, 76, '#208585')
    box(edgeX + 2, mid - 38, 2, 76, '#73e0c9')
    for (let i = -3; i <= 3; i++) {
      const y = mid + 10 * i - 4
      box(edgeX - 12, y, 12, 9, edge)
      box(edgeX - 11, y + 1, 10, 7, '#4c8396')
      box(edgeX - 11, y + 2, 6, 6, '#9ad5cb')
      box(edgeX - 11, y + 4, 10, 1, edge)
    }
    box(edgeX - 16, mid - 9, 15, 19, ink)
    box(edgeX - 15, mid - 8, 12, 17, '#395166')
    box(edgeX - 11, mid - 8, 1, 17, '#b4e1dd')
    box(edgeX - 15, mid, 12, 1, '#eed9af')
    box(edgeX - 19, mid - 27, 22, 16, ink)
    box(edgeX - 18, mid - 26, 20, 14, '#1f746a')
    box(edgeX - 14, mid - 20, 11, 3, edge)
    box(edgeX - 10, mid - 24, 3, 11, edge)
  }
}
