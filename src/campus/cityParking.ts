import type { Pen } from './paint'

// M25 locates the lot east of the administration building.
// Counts and occupancy are illustrative. Leave a through aisle at y=19.
export const adminCars = [
  [74, 14, '#628fa6'],
  [76, 14, '#ece5da'],
  [79, 14, '#983737'],
  [80, 14, '#404a5e'],
  [81, 14, '#e5e2d9'],
  [83, 14, '#824d38'],
  [84, 14, '#566171'],
  [84, 17, '#ebeae2'],
  [84, 18, '#b0c3bf'],
  [74, 17, '#e9dfd5'],
  [74, 18, '#bc5343'],
] as const
// The September 2024 campus notice places a second lot east of the gym.
// Cars face across the long aisle reached from the south.
export const gymCars = [
  [121, 70, '#b04d42'],
  [121, 71, '#a2abb7'],
  [121, 72, '#59677a'],
  [121, 74, '#e3e7e4'],
  [121, 75, '#7b8d94'],
  [121, 78, '#cbd1d9'],
  [121, 80, '#585453'],
  [121, 81, '#6a7c9c'],
  [121, 82, '#eee1d3'],
  [121, 84, '#bdc5c8'],
] as const
export function adminParking(p: Pen) {
  const { box, oval } = p,
    x = 74 * 16,
    y = 14 * 16
  box(x, y, 176, 112, '#9e9789')
  for (let j = 0; j < 460; j++) box(x + p.random(174), y + p.random(110), 2, 1, '#5648483b')
  for (let j = 0; j <= 11; j++) box(x + j * 16, y, 1, 22, '#f4ddaa')
  box(x, y, 176, 1, '#f4ddaa')
  for (let j = 0; j < 4; j++) for (const a of [x, x + 158]) box(a, y + 32 + j * 16, 18, 1, '#f4ddaa')
  for (let j = 0; j < 8; j++) box(x + 35 + j * 14, y + 59, 7, 1, '#ffdd86')
  box(118 * 16, 70 * 16, 64, 15 * 16, '#9e9789')
  box(118 * 16, 85 * 16, 64, 16, '#9e9789')
  for (let j = 70; j <= 85; j++) box(120 * 16 + 7, j * 16, 24, 1, '#f5ebc4')
  for (let j = 71; j <= 84; j++) box(119 * 16, j * 16, 1, 8, '#ffe8af')
  box(118 * 16 + 3, 84 * 16, 13, 13, '#376092')
  p.title(118 * 16 + 9, 84 * 16 + 7, 'P', '#fffbe4', 11)
  for (const [a, b, color] of [...adminCars, ...gymCars]) {
    const cx = a * 16 + 8,
      cy = b * 16 + 8,
      across = b !== 14
    function tile(u: number, v: number, w: number, h: number, c: string) {
      if (across) box(cx + v, cy + u, h, w, c)
      else box(cx + u, cy + v, w, h, c)
    }
    tile(-3, -6, 11, 18, '#352c3c63')
    tile(-5, -7, 10, 15, '#302533')
    tile(-4, -8, 8, 17, '#392837')
    tile(-4, -7, 8, 15, color)
    tile(-4, -5, 8, 10, '#273a52')
    tile(-3, -4, 5, 2, '#82b8ba')
    tile(-3, -2, 6, 6, color)
    tile(-3, -2, 6, 1, '#ffffff90')
    tile(-4, 6, 2, 1, '#ffeebb')
    tile(2, 6, 2, 1, '#ffeebb')
  }
  for (let j = 0; j < 9; j++) {
    oval(x + 3 + j * 7, y + 107, 5, 4, '#325a3c')
    oval(x + 2 + j * 7, y + 105, 4, 3, '#72a741')
    box(x + j * 7, y + 103, 4, 1, '#b1d654')
  }
  box(x + 22, y + 77, 2, 16, '#57303a')
  box(x + 15, y + 65, 16, 16, '#fff2bd')
  box(x + 16, y + 66, 14, 14, '#376092')
  p.title(x + 23, y + 73, 'P', '#fffbe4', 11)
}
