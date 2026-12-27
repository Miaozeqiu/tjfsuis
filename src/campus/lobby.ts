import { paint } from './paint'

// The portal occupies one tile in the tower's south wall. Use the same
// edges for hit testing, the cutaway, lighting and the walking surface.
export const hall = { x: 50, y: 152, w: 13, h: 6, wall: 3 }
export function insideHall(x: number, y: number) {
  return x >= hall.x && x < hall.x + hall.w && y >= hall.y && y < hall.y + hall.h
}

// P42. Red writing on cylindrical stone columns and the large round
// inlay are the two landmarks visible from the entrance.
export function pixelLobby() {
  const w = hall.w * 16,
    h = (hall.h + hall.wall) * 16
  const { box, line, oval, title, random, canvas } = paint(w, h, 219)
  const rim = '#543740',
    dark = '#392c3e',
    cream = '#ffebb4',
    umber = '#926149',
    blue = '#446381',
    m = w / 2
  box(0, 0, w, h, dark)
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 13; i++) {
      const x = i * 16,
        y = 48 + j * 16
      box(x, y, 16, 16, '#c8946e')
      box(x + 1, y + 1, 15, 15, ['#e8b984', '#f1c68e', '#edc187'][random(3)])
      box(x + 1, y + 1, 14, 1, '#ffdf9e')
      box(x + 1, y + 1, 1, 14, '#ffda99')
      if (random(2)) box(x + 7, y + 9, 5, 1, '#ffe3ad')
    }
  box(1, 48, w - 2, 6, '#5f384848')
  box(0, 1, w, 47, rim)
  for (let i = 0; i < 13; i++) {
    const x = i * 16
    box(x + 1, 7, 15, 37, '#b38771')
    for (let j = 0; j < 4; j++) box(x + 1, j * 9 + 7, 15, 8, '#dead83')
    for (let j = 0; j < 8; j++) box(x + 2 + random(10), 10 + random(31), 3, 1, '#ffda9c')
    if (i % 2) {
      box(x + 4, 7, 8, 2, umber)
      box(x + 5, 7, 6, 2, '#fff8b2')
      box(x + 2, 9, 12, 2, '#ffdd9166')
    }
  }
  box(1, 1, w - 2, 4, '#8d4a38')
  box(1, 4, w - 2, 2, '#ed9951')
  box(1, 43, w - 2, 1, cream)
  box(m - 38, 12, 76, 26, rim)
  box(m - 37, 13, 74, 23, '#eaaa61')
  box(m - 36, 14, 72, 21, '#982d28')
  box(m - 35, 15, 70, 18, '#b73c2c')
  title(m, 21, '天津外国语大学', '#ffe591', 9)
  title(m, 30, '滨海校区', '#ffe7b0', 7)
  for (const s of [-1, 1]) {
    const u = m + s * 76
    box(u - 13, 14, 27, 34, dark)
    box(u - 15, 12, 31, 4, rim)
    box(u - 15, 12, 31, 1, cream)
    for (const t of [-1, 1]) {
      const a = u + t * 6
      box(a - 5, 17, 11, 29, '#956452')
      box(a - 5, 17, 10, 27, '#d4a679')
      box(a - 3, 19, 6, 12, rim)
      box(a - 2, 20, 4, 9, blue)
      box(a - 1, 20, 2, 3, '#9dd5d9')
      box(a - 4 * t, 31, 1, 6, dark)
    }
    box(u - 12, 46, 25, 1, '#f8c683')
    const x = s < 0 ? 0 : w - 5
    box(x, 2, 5, h - 2, dark)
    box(x + 1, 4, 3, h - 7, umber)
    box(x + 2, 4, 1, h - 8, cream)
    const a = s < 0 ? 2 : m + 10
    box(a, h - 14, 92, 14, dark)
    box(a, h - 13, 92, 7, '#925041')
    box(a, h - 13, 92, 2, '#ffc87d')
    box(a, h - 5, 92, 2, umber)
    for (let i = 0; i < 5; i++) box(a + 6 + i * 17, h - 11, 2, 5, rim)
    const k = m + 3 * 16 * s
    oval(k, 89, 14, 5, '#673c4755')
    box(k - 9, 90, 19, 18, '#a6402b26')
  }
  // Compass rose, chapter ring and miniature arch in the marble floor.
  for (const [r, c] of [
    [32, umber],
    [30, cream],
    [25, rim],
    [24, '#ffdfa2'],
    [23, blue],
  ] as const)
    oval(m, 104, r, Math.round(0.64 * r), c)
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12,
      c = Math.cos(angle),
      s = Math.sin(angle)
    line(m + 27 * c, 104 + 17 * s, m + 29 * c, 104 + 18 * s, umber)
    if (i % 3 === 0) line(m, 104, m + 22 * c, 104 + 14 * s, cream)
  }
  for (const r of [12, 10, 7, 5]) oval(m, 102, r, r - 3, r === 12 || r === 7 ? rim : cream)
  line(m, 102, m, 99, umber)
  line(m, 102, m - 4, 104, umber)
  for (const s of [-1, 1]) {
    box(m + s * 11 - 2, 103, 5, 8, rim)
    box(m + s * 11 - 1, 103, 3, 8, cream)
  }
  box(m - 15, 110, 31, 3, rim)
  box(m - 14, 111, 29, 1, cream)
  const pillars = [-1, 1].map((s) => {
    const p = paint(24, 55)
    p.oval(12, 50, 11, 4, rim)
    for (const [x, width, col] of [
      [2, 21, rim],
      [3, 18, '#9a7369'],
      [4, 15, '#e7b882'],
      [6, 6, cream],
    ] as const)
      p.box(x, 2, width, 47, col)
    p.oval(12, 47, 9, 2, umber)
    p.box(0, 0, 24, 6, rim)
    p.box(1, 1, 22, 3, cream)
    p.box(6, 6, 13, 38, '#9b2b25')
    p.box(7, 6, 11, 36, '#cc462d')
    for (const [j, char] of [...(s > 0 ? '中外求索' : '德业竞进')].entries())
      p.title(12, 11 + 9 * j, char, cream, 8)
    return { canvas: p.canvas, x: (56.5 + s * 3) * 16 - 12, y: 154.5 * 16 - 51 }
  })
  return { canvas, pillars }
}
