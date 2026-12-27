import { project } from './binhaiLayout'
import { lakeCourt, lakeDeck } from './binhaiPlan'
import type { Pen } from './paint'
import type { MapSeason } from '../gameContent'

// P31. Draw the joints at sprite resolution. Leave the timber ramp and
// the eastern opening visible when the player crosses the paved circle.
export function lakeTerrace(p: Pen, season: MapSeason) {
  const [cx, cy] = project([lakeCourt.x, lakeCourt.z])
  const [dx, dy] = project([lakeDeck.x, lakeDeck.z])
  const { box, oval, line } = p
  const x = cx * 16 + 8,
    y = cy * 16 + 8
  const snow = season === 'winter'
  oval(x, y, 44, 34, '#8f624a')
  oval(x, y - 1, 43, 33, '#ffe4af')
  oval(x, y - 1, 41, 31, snow ? '#d9e4e7' : '#cf9c77')
  oval(x, y - 1, 40, 30, snow ? '#f2fdff' : '#ffdfac')
  for (let i = -4; i <= 4; i++) {
    const l = Math.floor(37 * Math.sqrt(1 - (i / 5) ** 2))
    box(x - l, y + 6 * i, l * 2, 1, '#a365472f')
    for (let j = 0; j <= l * 2 - 7; j += 10)
      box(x - l + j + (i % 2 === 0 ? 2 : 5), y + 6 * i + 1, 1, 5, '#a365472f')
  }
  oval(x, y - 1, 24, 18, '#d5a478')
  oval(x, y - 1, 23, 17, '#ffe7b6')
  oval(x, y - 1, 21, 16, snow ? '#e3f0f2' : '#f3c897')
  for (let i = -2; i <= 2; i++) box(x - 9, y - 1 + 5 * i, 19, 1, '#ac754332')
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= 3; i++) {
      const a = i * 0.4
      const u = x + Math.round(37 * Math.cos(a)),
        v = y + sign * Math.round(31 * Math.sin(a))
      box(u - 3, v - 1, 13, 3, '#58334452')
      box(u - 2, v - 17, 5, 18, '#754333')
      box(u - 1, v - 16, 3, 16, '#ffd39b')
      box(u - 1, v - 16, 1, 15, '#fff5d9')
      box(u - 3, v - 2, 7, 3, '#98543d')
      box(u - 3, v - 3, 7, 2, '#f4ba79')
    }
  }
  // Curved, open-topped pergola.
  const arc = (i: number, r: number, h: number) =>
    [x + Math.round(r * Math.cos(i * 0.08)), y + Math.round(0.84 * r * Math.sin(i * 0.08)) - h] as const
  for (const r of [31, 43])
    for (let i = -15; i < 15; i++)
      for (let k = 0; k <= 3; k++)
        line(...arc(i, r, 16 + k), ...arc(i + 1, r, 16 + k), ['#502e35', '#ac5037', '#e87b47', '#ffd29a'][k])
  for (let i = -15; i <= 15; i++)
    for (let k = 0; k <= 2; k++)
      line(
        ...arc(i, 29, 20 + k),
        ...arc(i, 45, 20 + k),
        ['#562d37', '#af4431', snow ? '#fff9ef' : '#f37c45'][k],
      )
  // Raised canopy on the deck. The front row is kept clear for landing.
  const u = dx * 16 + 8,
    v = dy * 16 + 7
  box(u - 9, v - 5, 25, 17, '#44253a80')
  for (const side of [-1, 1])
    for (const d of [-1, 1]) {
      box(u + side * 10 - 1, v + 6 * d - 14, 3, 16, '#4e2430')
      box(u + side * 10 - 1, v + 6 * d - 14, 1, 14, '#ed8151')
      box(u + side * 10 - 2, v + 6 * d, 5, 2, '#692e30')
    }
  box(u - 14, v - 23, 29, 18, '#512435')
  box(u - 13, v - 22, 27, 15, '#a75839')
  box(u - 12, v - 21, 25, 13, snow ? '#f3fbff' : '#68a5a0')
  for (let j = -12; j <= 12; j += 6) {
    box(u + j, v - 21, 1, 13, '#d9f5dc')
    if (j < 12) box(u + j + 1, v - 20, 4, 4, '#f1ffee77')
  }
  box(u - 15, v - 8, 31, 2, '#9c4334')
  box(u - 15, v - 8, 31, 1, '#ffa066')
}
