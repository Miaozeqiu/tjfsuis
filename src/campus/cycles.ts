import type { Pen } from './paint'

export const cycleBays = [
  [12, 109, 4],
  [21, 109, 4],
  [39, 35, 4],
  [44, 39, 3],
] as const

export function cycleRows({ box, line, oval }: Pen) {
  const tyre = '#493544',
    hubs = '#c1b7ac'
  for (const [u, v, n] of cycleBays) {
    const x = u * 16,
      y = v * 16
    box(x, y, n * 16, 16, '#865e55')
    for (let i = 0; i < n * 4; i++)
      for (let j = 0; j < 4; j++) {
        const col = (i + j) % 2 ? '#ca8562' : '#b6a58c'
        box(x + i * 4, y + j * 4, 4, 4, col)
        box(x + i * 4, y + j * 4, 3, 1, '#ffda995c')
        box(x + i * 4, y + j * 4 + 3, 4, 1, '#6d515037')
      }
    for (let i = 0; i < n; i++) {
      const a = x + 8 + i * 16,
        b = y + 10 + (i % 2)
      const c = ['#478d90', '#b4524a', '#e4bd58', '#538991', '#f5d798'][(i + v) % 5]
      oval(a, b + 2, 7, 2, '#57354370')
      for (const k of [-5, 5]) {
        oval(a + k, b, 2, 3, tyre)
        oval(a + k, b, 1, 2, hubs)
        box(a + k, b, 1, 1, tyre)
      }
      line(a - 4, b, a - 1, b - 4, tyre)
      line(a, b, a - 2, b - 5, tyre)
      line(a + 5, b, a + 3, b - 6, tyre)
      line(a - 5, b, a, b, c)
      line(a - 1, b, a + 3, b - 4, c)
      box(a - 4, b - 6, 4, 2, tyre)
      box(a - 4, b - 6, 3, 1, '#755351')
      box(a + 1, b - 7, 4, 1, tyre)
      if (i % 2) box(a - 3, b - 4, 4, 3, c)
      else {
        box(a + 4, b - 6, 4, 3, tyre)
        box(a + 4, b - 5, 3, 1, hubs)
      }
    }
  }
}
