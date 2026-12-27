import type { Opening } from './windows'
import { pattern, pi } from './model'

// One texture per type of elevation. The tiled masonry is drawn behind the actual window bays.
export function masonry(
  width: number,
  floors: number,
  bays: number,
  mode: 'tower' | 'wing' | 'library' | 'side' | 'hall' | 'school' | 'end',
  soft = false,
) {
  const h = 5 + (floors - 1) * 3.65
  const px = width > 60 ? 34 : 40
  const openings: Opening[] = []
  const texture = pattern(Math.round(width * px), Math.round(h * px), (c) => {
    c.scale(c.canvas.width / width, c.canvas.height / h)
    const rect = (color: string, x: number, y: number, w: number, d: number) => {
      c.fillStyle = color
      c.fillRect(x, y, w, d)
    }
    const rule = (color: string, x: number, y: number, w: number, d: number, t: number) => {
      c.strokeStyle = color
      c.lineWidth = t
      c.strokeRect(x, y, w, d)
    }
    let seed = 217
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const cream = '#fff3da',
      shade = '#b49f89',
      stone = '#c9bdae'
    const base = h - 5
    rect(soft ? '#d6674d' : '#9f4740', 0, 0, width, h)
    if (!soft) {
      for (let r = 0; r < base / 0.16; r++) {
        const y = r * 0.16
        for (let x = r % 2 ? -0.25 : 0; x < width; x += 0.5)
          rect('rgba(88,20,21,' + (rand() * 0.26 + 0.18) + ')', x, y, 0.479, 0.142)
      }
      for (let r = 0; r < 10; r++)
        for (let x = r % 2 ? -0.65 : 0; x < width; x += 1.3) {
          rect('#a49789', x, base + r * 0.5, 1.3, 0.5)
          rect(rand() > 0.55 ? '#d2c7b6' : stone, x, base + r * 0.5, 1.28, 0.475)
        }
    } else rect('#f4c791', 0, base, width, 5)
    function glass(x: number, y: number, w: number, d: number, arch = false, cols = 3) {
      if (soft) {
        const radius = arch ? Math.min(w * 0.5, d * 0.42) : 0.32
        openings.push({ u: x + w / 2, v: h - y - d, w, h: d, arch: radius, cols: 2 })
        c.beginPath()
        c.roundRect(x - 0.16, y - 0.16, w + 0.32, d + 0.32, [radius + 0.09, radius + 0.09, 0.2, 0.2])
        c.fillStyle = cream
        c.fill()
        rect('#ffc46d', x - 0.27, y + d, w + 0.54, 0.25)
        return
      }
      const a = arch ? Math.min(w * 0.5, d * 0.37) : 0
      openings.push({ u: x + w * 0.5, v: h - y - d, w, h: d, arch: a, cols })
      c.save()
      c.beginPath()
      c.moveTo(x, y + d)
      c.lineTo(x, y + a)
      if (arch) c.ellipse(x + w / 2, y + a, w * 0.5, a, 0, pi, 2 * pi)
      else c.lineTo(x + w, y)
      c.lineTo(x + w, y + d)
      c.closePath()
      c.lineWidth = 0.32
      c.strokeStyle = '#54261f68'
      c.stroke()
      c.lineWidth = 0.19
      c.strokeStyle = cream
      c.stroke()
      c.clip()
      const g = c.createLinearGradient(x, y, x + 0.38, y + d)
      const flip = rand() > 0.7
      g.addColorStop(0, '#6c7ea0')
      g.addColorStop(0.25, flip ? '#c5d4e9' : '#9ebce4')
      g.addColorStop(0.64, flip ? '#afaab4' : '#8795b2')
      g.addColorStop(1, '#656883')
      c.fillStyle = g
      c.fillRect(x, y, w, d)
      for (let i = 0; i < cols; i++) {
        if (rand() > 0.76) rect('#ecd8b461', x + (w * i) / cols, y, w / cols, d)
        rect('#f5f0dc', x + (w * i) / cols - 0.025, y, 0.058, d)
      }
      const rows = arch && d > 4 ? 5 : 3
      for (let i = 1; i < rows; i++) rect('#e3e0d3', x, y + (d * i) / rows, w, i === 1 ? 0.08 : 0.055)
      if (arch) rect(cream, x, y + a, w, 0.083)
      rect('#15152255', x, y, w, 0.12)
      rect('#15152233', x, y, 0.11, d)
      c.restore()
      rect('#36181a55', x - 0.13, y + d + 0.1, w + 0.36, 0.105)
      rect(cream, x - 0.15, y + d, w + 0.3, 0.115)
      if (!arch) {
        rect(cream, x - 0.17, y - 0.18, w + 0.34, 0.15)
        rect('#130d1426', x - 0.17, y - 0.02, w + 0.34, 0.095)
      } else rect(cream, x + w * 0.5 - 0.115, y - 0.18, 0.23, 0.31)
    }
    const step = width / bays
    const wing = mode === 'wing',
      main = mode === 'tower',
      library = mode === 'library'
    const grouped = main || wing || library
    const libraryWing = wing && floors === 5
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5) * step
      const rel = Math.abs(x - width / 2)
      const featured = grouped && rel < (wing ? 2 : 13)
      if (mode === 'end') continue
      if (libraryWing) {
        glass(x - 0.76, base + 0.89, 1.52, 2.45)
      } else if (!grouped || rel > (wing ? 1.92 : library ? 6.9 : 4.72))
        glass(x - step * 0.235, base + 0.83, step * 0.47, 2.75, true)
      if (library && featured) {
        // Six evenly spaced square windows in the part under the barrel roof (B05).
        glass(width / 2 + (i + 0.5 - bays / 2) * 3.97 - 1.04, 0.75, 2.08, 2.13)
      } else if (!featured || !wing) glass(x - step * 0.245, 0.77, step * 0.49, 2.05)
      if (featured) continue
      for (let j = 1; j < floors - 1; j++) {
        const y = j * 3.65 + 0.55
        if (mode === 'school' && j === 1) {
          glass(x - step * 0.31, y - 0.13, step * 0.62, 2.68, true)
        } else glass(x - step * 0.246, y, step * 0.492, 2.38)
      }
    }
    // Projecting bands cast their own shadow on the brickwork.
    for (const y of [0, 3.34, base - 0.15]) {
      rect('#3e211a5c', 0, y + 0.1, width, 0.58)
      rect(cream, 0, y, width, 0.34)
      rect(shade, 0, y + 0.28, width, 0.08)
      for (let x = 0.15; x < width; x += 0.59) rect('#e6d6bd', x, y + 0.35, 0.21, 0.16)
    }
    if (main || library) {
      for (const sign of [-1, 1]) {
        const x = width / 2 + sign * 24
        const g = c.createLinearGradient(x, 0, x - sign * 5, 0)
        g.addColorStop(0, '#220e184b')
        g.addColorStop(1, '#220e1800')
        c.fillStyle = g
        c.fillRect(x, base - (library ? 12 : 18), -sign * 5, library ? 17 : 23)
      }
    }
    if (grouped) {
      for (const s of wing ? [0] : [-1, 0, 1]) {
        const cx = width / 2 + s * (main ? 8.1 : 7.45),
          w = wing ? 3.4 : 3.33
        const y = wing ? 0.29 : 3.97
        rect('#7b3330', cx - w * 0.5 - 0.43, y + 2, w + 0.86, base - y - 2)
        if (library) {
          // The two glazed floors stop at a solid spandrel. Separate panes
          // keep the reflection shader from covering the pale stone band.
          glass(cx - w * 0.5, 4.08, w, 4.17, true, 4)
          rect(cream, cx - w * 0.5, 8.25, w, 0.92)
          glass(cx - w * 0.5, 9.17, w, 3.03, false, 4)
        }
        for (let j = wing ? 0 : 1; !library && j < floors - 1; j++) {
          const top = j * 3.65 + 0.55
          glass(cx - w * 0.5, top, w, 2.82, j === (wing ? 0 : 1), 5)
          if (j !== (wing ? 0 : 1)) {
            rect('#eae0cb', cx - w * 0.5, top - 0.76, w, 0.76)
            for (let k = 0; k < 5; k++)
              rule('#b7af9b', cx - w * 0.5 + 0.1 + (k * w) / 5, top - 0.62, w / 5 - 0.2, 0.46, 0.04)
          }
        }
        for (const side of [-1, 1]) {
          const x = cx + side * (w / 2 + 0.16)
          rect('#55201dc0', x + 0.12, y + 1.78, 0.34, base - y - 1.75)
          rect(cream, x - 0.15, y + 1.42, 0.31, base - y - 1.44)
          rect(cream, x - 0.36, y + 1.36, 0.72, 0.22)
        }
        c.beginPath()
        c.ellipse(cx, y + 1.7, w / 2 + 0.16, 1.52, 0, pi, pi * 2)
        c.lineWidth = 0.22
        c.strokeStyle = cream
        c.stroke()
      }
    }
    for (const side of [0, width - 0.62]) {
      for (let y = 0; y < base; y += 0.65) {
        rect('#61251e', side, y, 0.62, 0.64)
        rect('#aa5345', side, y, 0.62, 0.57)
      }
    }
    const shadow = c.createLinearGradient(0, 0, 0, 0.88)
    shadow.addColorStop(0, '#2715159c')
    shadow.addColorStop(1, '#27151500')
    c.fillStyle = shadow
    c.fillRect(0, 0, width, 0.88)
  })
  texture.userData.openings = openings
  return texture
}
