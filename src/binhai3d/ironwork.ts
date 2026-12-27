import { type Model, type XZ, pattern } from './model'
import { enamel } from './enamel'
export function ironwork(m: Model, a: XZ, b: XZ, len: number) {
  const metal = m.tile('street-rail', () =>
    pattern(128, 128, (c) => {
      if (m.soft) {
        c.fillStyle = enamel
        for (let j = 0; j < 4; j++) {
          c.beginPath()
          c.roundRect(11 + j * 32, 2, 10, 125, 5)
          c.fill()
        }
        c.fillRect(0, 15, 128, 9)
        c.fillRect(0, 103, 128, 9)
        return
      }
      c.fillStyle = '#393b35'
      for (let j = 0; j < 8; j++) {
        c.fillRect(6 + j * 16, 9, 3, 119)
        c.beginPath()
        c.moveTo(3 + j * 16, 12)
        c.lineTo(7.5 + j * 16, 0.4)
        c.lineTo(12 + j * 16, 12)
        c.lineTo(7.5 + j * 16, 17)
        c.fill()
      }
      for (const h of [21, 29, 108]) c.fillRect(0, h, 128, 5)
    }),
  )
  // Thin bars are alpha-tested by a dedicated batch in Model.finish.
  m.quad(
    metal,
    [
      [a[0], 0.63, a[1]],
      [b[0], 0.63, b[1]],
      [b[0], 2.31, b[1]],
      [a[0], 2.31, a[1]],
    ],
    '#ffffff',
    len / 1.62,
    1,
  )
}
