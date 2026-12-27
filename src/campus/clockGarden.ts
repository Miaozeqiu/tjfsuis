import type { MapSeason } from '../gameContent'
import type { Pen } from './paint'

export const poolRow = 12.49

// M05, M07 and M08. Fountain in a cut lawn, hedges to each side
// and a stone edge separating the lawn from the paved plaza.
export function clockGarden(p: Pen, season: MapSeason) {
  const { box, oval, random } = p
  const x = 45 * 16 + 8,
    y = 12 * 16 + 6
  const light = season === 'winter' ? '#e8f7ff' : season === 'fall' ? '#ffb63b' : '#abd44b'
  const body = season === 'winter' ? '#7899aa' : season === 'fall' ? '#b0502b' : '#508333'
  for (const side of [-1, 1]) {
    const a = x + side * 57
    for (let i = 0; i < 23; i++) {
      const u = x + side * (5 + 2 * i),
        v = y - 20
      oval(u, v, 4, 3, '#264737')
      oval(u, v - 2, 3, 3, body)
      box(u - 2, v - 4, 3, 2, light)
      if (season !== 'winter' && i < 17) {
        const dy = v + 8 + Math.round(i * i * 0.016)
        oval(u, dy, 2, 2, '#78313b')
        box(u - 2, dy - 2, 3, 2, '#eb3828')
        box(u - 1, dy - 2, 2, 1, '#ffc056')
      }
    }
    box(a - 13, y - 12, 27, 24, '#5e6238')
    box(a - 12, y - 11, 25, 22, '#d6b777')
    box(a - 11, y - 10, 23, 20, season === 'winter' ? '#b8cada' : '#719a3f')
    for (const dx of [-7, 0, 7]) {
      const b = a + dx
      oval(b + 1, y + 3, 5, 4, '#335336')
      oval(b, y, 5, 5, '#264737')
      oval(b, y - 2, 5, 5, body)
      oval(b - 1, y - 4, 4, 3, light)
      for (let j = 0; j < 8; j++)
        box(b - 3 + random(7), y - 5 + random(7), 2, 1, j % 3 ? '#f0e58b91' : '#1b4c385f')
      if (season === 'spring') box(b - 1, y - 4, 2, 1, '#fff8c0')
    }
  }
}

export function stoneFountain({ box, oval }: Pen) {
  const edge = '#4c3943',
    stone = '#d59969',
    light = '#ffe6aa',
    shade = '#93604f'
  const basin = (y: number, r: number, d: number) => {
    oval(24, y + 4, r, d, edge)
    oval(24, y + 3, r - 1, d, shade)
    oval(24, y + 1, r - 1, d, stone)
    oval(24, y, r, d, light)
    oval(24, y, r - 2, d - 1, '#946950')
    oval(24, y + 1, r - 3, d - 2, '#327d97')
    oval(24, y + 2, r - 4, d - 3, '#58babc')
  }
  // The central pool projects into the lawn, with two smaller nozzles
  // above the narrow ends of the long stone rim.
  box(-15, 57, 78, 17, edge)
  box(-14, 57, 76, 15, shade)
  box(-15, 56, 78, 14, light)
  box(-13, 58, 74, 10, '#247995')
  box(-13, 59, 74, 8, '#5ebdc9')
  basin(65, 23, 10)
  for (const s of [-1, 1]) {
    const x = 24 + s * 30
    box(x - 2, 57, 5, 10, edge)
    box(x - 1, 57, 3, 9, shade)
    box(x - 1, 57, 1, 8, light)
    oval(x, 57, 7, 3, edge)
    oval(x, 56, 6, 3, stone)
    oval(x, 55, 6, 2, light)
    oval(x, 55, 4, 1, '#68c5d2')
  }
  box(20, 44, 9, 22, edge)
  box(21, 46, 7, 19, shade)
  box(22, 45, 3, 19, light)
  for (const y of [49, 59, 63]) {
    oval(24, y + 1, 6, 2, edge)
    oval(24, y, 6, 2, stone)
    oval(24, y - 1, 5, 1, light)
  }
  basin(44, 14, 5)
  box(22, 31, 5, 14, shade)
  box(23, 31, 2, 13, light)
  basin(32, 8, 4)
  box(23, 25, 3, 7, stone)
  oval(24, 26, 3, 2, light)
}

export function spray(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  c.translate(x + 16, y)
  const spot = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  // A thin central jet breaks into droplets just above the top dish.
  spot(23, 11 + (t % 3), 3, 17, '#78d8e7')
  spot(24, 9 + (t % 3), 1, 20, '#eaffff')
  for (const side of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const q = ((t + j * 2) % 15) / 15
      spot(24 + side * (30 + q * 4), 53 - 36 * q * (1 - q), 1, 2, j % 3 ? '#b4e7fa' : '#f3fbff')
    }
    for (let i = 0; i < 7; i++) {
      const f = ((t + i * 3) % 16) / 16
      spot(24 + side * (1 + 6 * f), 10 + f * f * 20, 1, 2, i % 2 ? '#c0f8fa' : '#e7ffff')
    }
    // Three staggered streams fall from each side of the second dish.
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 9; i++) {
        const f = ((t * 1.5 + j * 5 + i * 2) % 18) / 18
        spot(
          24 + side * (3 + j * 3 + 10 * f),
          44 + 26 * f * f - 5 * f,
          1,
          2,
          j === 1 ? '#f0ffff' : '#acf0f4bf',
        )
      }
    for (let i = 0; i < 3; i++) {
      const f = (t + 4 * i) % 10
      spot(24 + side * (10 + 3 * i) - f / 2, 64 + i, 1 + f, f % 3 ? 1 : 2, '#bcfaf5')
    }
  }
}
