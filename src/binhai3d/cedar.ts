import { pattern, type Model, type XYZ } from './model'

// Four sawn faces, each 4.4 m long. The broad fibres pass through the
// repeat, curving around the knots. Fine fibres go into the mip chain.
function grain() {
  const sheet = pattern(1024, 384, (c) => {
    let state = 3249
    const unit = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
    c.fillStyle = '#f7eee2'
    c.fillRect(0, 0, 1024, 384)
    for (let row = 0; row < 4; row++) {
      c.save()
      c.translate(0, row * 96)
      c.beginPath()
      c.rect(0, 0, 1024, 96)
      c.clip()
      const knot = 250 + 510 * unit(), height = 21 + 51 * unit()
      const sway = unit() * 6.28
      for (let i = 0; i < 126; i++) {
        const y = (i / 126) * 100 - 2
        const phase = unit() * 6.28
        const delta = y - height
        c.beginPath()
        for (let x = -16; x <= 1040; x += 4) {
          const a = x * Math.PI / 512
          const ring = Math.exp(-(((x - knot) / 86) ** 2 + (delta / 21) ** 2))
          const bow = Math.sin(a + sway) * 1.68 + Math.cos(2 * a + y * 0.08) * 1.09
          c.lineTo(x, y + bow + 0.64 * Math.sin(a * 5 + phase) + 7 * Math.sign(delta) * ring)
        }
        c.strokeStyle = i % 3 ? '#9e632e20' : '#fffdf5b5'
        c.lineWidth = 0.32 + unit() * 1.5
        c.stroke()
      }
      c.fillStyle = '#93502925'
      c.beginPath()
      c.ellipse(knot, height, 20, 4.4, -0.036, 0, 2 * Math.PI)
      c.fill()
      // The lip catches the key while the joint stays dark from both ends.
      c.fillStyle = '#754f3c'
      c.fillRect(0, 0, 1024, 2)
      c.fillRect(0, 94, 1024, 2)
      c.fillStyle = '#fff8dc'
      c.fillRect(0, 91.5, 1024, 2.5)
      c.restore()
    }
  })
  sheet.anisotropy = 8
  return sheet
}

const honey = ['#ce986a', '#d6a479', '#c48c5e', '#cf9e72']

export function cedar(m: Model, corners: [XYZ, XYZ, XYZ, XYZ], seed: number) {
  const key = m.tile('cedar', grain)
  const [a, b] = corners
  const length = Math.hypot(a[0] - b[0], a[2] - b[2])
  const hash = Math.imul(seed + 47, 0x6c8e9cf5) >>> 0
  const u = (hash >>> 12) / 0x100000, v = ((hash >>> 4) & 3) / 4
  // Model.quad takes UV endpoints. Turn every second board end for end.
  m.quad(key, corners, honey[(hash >>> 8) & 3], u + (seed % 2 ? -1 : 1) * length / 4.4, v + 0.249, u, v + 0.001)
}
