import { illuminated } from './lighting'
import { paint } from './paint'

// West is left on the plan. The low lobby runs north/south, across
// the end of the barrel roof. The access path arrives at its midpoint.
export function tennisHall(w: number, night: boolean) {
  const p = paint(w, 174, 35)
  const { box, oval, random } = p
  const ink = '#432636',
    wine = '#752d3a',
    red = '#ae4037',
    cream = '#fff1ce',
    sand = '#d9a779'
  const eave = 122
  const start = 39
  box(start - 1, 1, w - start, 173, ink)
  box(start, 2, w - start - 2, 170, '#b65240')
  // The blind south wall is punctuated by brick ribs, not a window arcade.
  box(start, 169, w - start - 2, 4, '#754341')
  for (let i = start; i < w - 3; i += 20) {
    box(i, eave, 3, 48, '#78343b')
    box(i, eave, 2, 46, '#de7754')
    for (let j = 0; j < 14; j++) {
      box(i + 4 + random(9), eave + 4 + 3 * j, 4, 1, j % 3 ? '#dc865135' : '#632b332c')
    }
  }
  for (let j = 0; j < 120; j++) {
    const y = j + 2
    const c = ['#662838', '#843040', '#a03a3a', '#ac433c', '#c24c3e', '#b2463c', '#a23b3a', '#87343a'][
      Math.floor(j / 15)
    ]
    box(start, y, w - start - 2, 1, c)
    if (j % 4 === 0) box(start, y, w - start - 2, 1, '#6827326c')
    if (j % 4 === 1) box(start, y, w - start - 2, 1, '#e8794d77')
    for (let x = start + 6; x < w - 4; x += 18) box(x, y, 1, 1, '#5c253767')
    box(start, y, 2, 1, sand)
    box(w - 4, y, 2, 1, wine)
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      const x = start + 31 + i * 48,
        y = 27 + j * 33
      oval(x + 4, y + 4, 5, 3, '#67263488')
      box(x - 3, y - 5, 7, 9, ink)
      box(x - 2, y - 4, 5, 7, '#984b43')
      oval(x, y - 5, 4, 2, wine)
      oval(x, y - 6, 4, 2, sand)
      box(x - 3, y - 7, 5, 1, cream)
    }
  box(start, eave, w - start - 1, 4, ink)
  box(start, eave, w - start - 2, 2, '#e87e53')
  box(start + 1, eave + 4, w - start - 4, 5, '#5a1d3455')
  // Recessed west entry and six columns projected along its depth.
  box(0, 9, 47, 159, ink)
  box(1, 10, 45, 154, '#8b5751')
  for (let i = 4; i < 43; i += 6) box(i, 11, 1, 150, '#e594694d')
  box(1, 10, 25, 154, red)
  box(25, 10, 2, 154, '#f18b5f')
  for (const y of [11, 141]) {
    box(1, y, 45, 23, ink)
    box(2, y + 1, 43, 20, wine)
    box(4, y + 2, 39, 14, '#b05945')
    box(2, y + 17, 43, 2, '#ea7850')
  }
  box(1, 56, 15, 62, ink)
  box(2, 57, 14, 60, night ? illuminated('#c77f4e') : '#443849')
  for (let j = 0; j < 6; j++) box(3, 65 + j * 7, 11, 5, night ? illuminated('#ffd46c') : '#7593a4')
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const y = 87 + side * (15 + j * 6)
      box(1, y - 2, 15, 5, ink)
      box(1, y - 1, 15, 3, sand)
      box(1, y - 1, 15, 1, cream)
    }
    for (let i = 0; i < 8; i++) {
      const y = 87 + side * (5 + 5 * i)
      box(19, y, 5, 3, ink)
      box(19, y, 1, 3, '#f39157')
      box(21, y, 2, 1, night ? illuminated('#ffdd78') : '#678099')
    }
  }
  box(15, 35, 2, 104, '#d36247')
  for (const y of [54, 77, 100]) {
    box(28, y, 14, 16, ink)
    box(29, y + 1, 12, 14, '#803537')
    box(29, y + 1, 12, 1, '#ecbe75')
  }
  for (const [i, glyph] of [...'网球馆'].entries()) p.title(35, 63 + i * 23, glyph, '#ffda81', 12)
  return p.canvas
}
