import { machangdaoOpen } from './access'
import { illuminated } from './lighting'
import { paint } from './paint'

// The cross-campus shuttle is an in-game connection. Match its livery
// and destination board on the two maps without implying a timetable.
export function shuttle(toCity: boolean, night: boolean) {
  const { box, oval, title, canvas } = paint(112, 51)
  const ink = '#41293b',
    white = '#fff4cf',
    warm = '#d8b481',
    teal = '#2f7167',
    mint = '#56b8a0'
  box(4, 8, 104, 36, ink)
  box(2, 11, 108, 29, ink)
  box(1, 22, 110, 15, ink)
  box(6, 6, 98, 3, ink)
  box(7, 7, 96, 6, white)
  box(3, 12, 106, 27, white)
  box(4, 34, 104, 8, teal)
  box(5, 33, 102, 2, mint)
  box(4, 40, 104, 2, ink)
  box(4, 38, 104, 1, '#b6cf8e')
  box(4, 12, 102, 15, ink)
  for (let i = 0; i < 9; i++) {
    const x = 5 + i * 11
    box(x, 13, 10, 13, night ? illuminated('#d67c45') : '#395774')
    box(x, 13, 10, 7, night ? illuminated('#ffe994') : '#7db4bb')
    box(x, 13, 10, 1, white)
    box(x, 15, 2, 9, night ? illuminated('#fff4bd') : '#a3d5ce')
    box(x + 3, 22, 6, 4, '#302e48')
    box(x, 16, 10, 1, teal)
  }
  box(26, 10, 15, 33, ink)
  for (const a of [27, 34]) {
    box(a, 13, 6, 20, '#609696')
    box(a, 14, 5, 7, '#a8c9bd')
    box(a, 24, 5, 9, '#284960')
    box(a, 35, 6, 4, teal)
  }
  box(2, 28, 6, 4, ink)
  box(2, 29, 5, 2, night ? white : '#f8c059')
  box(106, 28, 4, 8, ink)
  box(107, 29, 2, 4, '#ff6545')
  for (const u of [16, 91]) {
    oval(u, 42, 9, 9, ink)
    oval(u, 42, 5, 5, '#b29e88')
    oval(u, 42, 3, 3, ink)
    oval(u, 42, 2, 2, white)
    box(u - 3, 38, 4, 1, white)
  }
  box(46, 2, 32, 6, ink)
  box(47, 3, 30, 3, warm)
  box(47, 3, 29, 1, white)
  for (let j = 0; j < 6; j++) box(50 + j * 4, 4, 2, 2, '#765044')
  box(43, 25, 39, 12, ink)
  box(44, 26, 37, 10, '#245653')
  title(62, 31, machangdaoOpen && toCity ? '马场道' : '滨海', white, 8)
  return canvas
}
