// The signs are painted once, when the world is constructed. Wait for these
// two local subsets, but always allow play with system fonts on a failed load.
export async function prepareLettering() {
  if (!document.fonts) return
  let timer = 0
  const limit = new Promise<void>((resolve) => {
    timer = window.setTimeout(resolve, 1200)
  })
  try {
    await Promise.race([
      Promise.allSettled([
        document.fonts.load('400 48px "Campus Atlas SC"', '主楼12'),
        document.fonts.load('400 48px "Campus Inscription SC"', '天津外国语大学'),
      ]),
      limit,
    ])
  } finally {
    clearTimeout(timer)
  }
}

export const wayfinding = '"Campus Atlas SC", "PingFang SC", "Microsoft YaHei", sans-serif'
export const inscription = '"Campus Inscription SC", "Kaiti SC", "STKaiti", serif'

// Lay out the text on a canvas with the same aspect as the physical sign.
// Extra width goes between letters, never into the glyph outlines.
export function paintSign(c: CanvasRenderingContext2D, text: string, bg: string, fg: string) {
  const { width: w, height: h } = c.canvas
  if (bg) {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    const sheen = c.createLinearGradient(0, 0, 0, h)
    sheen.addColorStop(0, '#fff3cd26')
    sheen.addColorStop(0.45, '#ffebbd00')
    sheen.addColorStop(1, '#2e16132b')
    c.fillStyle = sheen
    c.fillRect(0, 0, w, h)
    c.lineWidth = h * 0.018
    c.strokeStyle = fg
    c.globalAlpha = 0.68
    c.strokeRect(h * 0.067, h * 0.067, w - h * 0.134, h * 0.866)
    c.globalAlpha = 1
  }

  const name = text.replace(/\s/g, '')
  if (!name) return
  const gilt = /^(天津外国语大学(校史馆)?|图书馆|滨海校区)$/.test(name)
  const brush = gilt || name === '北疆博物院' || /^[\u3400-\u9fff]$/.test(name)
  const latin = !/[\u3400-\u9fff0-9]/.test(text)
  const face = brush ? inscription : latin ? 'Georgia, serif' : wayfinding
  c.font = (latin ? 'bold ' : '400 ') + '100px ' + face
  const parts = latin ? [text] : name.match(/\d+|./gu) ?? [name]
  const metrics = parts.map((char) => c.measureText(char))
  const advance = metrics.reduce((sum, m) => sum + m.width, 0)
  const ascent = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent))
  const descent = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent))
  const room = w - h * (bg ? 0.36 : 0.08)
  const size = Math.min(room / advance, (h * (bg ? 0.68 : 0.9)) / Math.max(90, ascent + descent))
  const tracking = Math.min(brush ? 22 : 32, (room / size - advance) / Math.max(1, parts.length - 1))
  const half = (advance + tracking * (parts.length - 1)) / 2
  c.translate(w / 2, h * 0.475)
  c.scale(size, size)
  c.lineJoin = 'round'
  const y = (ascent - descent) / 2
  const gold = gilt ? c.createLinearGradient(0, -44, 0, 45) : undefined
  gold?.addColorStop(0, '#fff9d2')
  gold?.addColorStop(0.5, '#ffe6a1')
  gold?.addColorStop(1, '#fac06a')
  let x = -half
  for (const [i, char] of parts.entries()) {
    if (!bg) {
      c.fillStyle = gold ? '#61391c' : '#2c1d18a8'
      c.fillText(char, x + 1.2, y + 4)
    }
    if (gold) {
      c.fillStyle = '#c58336'
      c.fillText(char, x, y + 2)
      c.strokeStyle = gold
      c.lineWidth = 1.6
      c.strokeText(char, x, y)
    }
    c.fillStyle = gold ?? fg
    c.fillText(char, x, y)
    x += metrics[i].width + tracking
  }
}


export function mapLandmark(name: string) {
  return /^(主楼|图书馆|钟楼|体育场|映清湖|北疆博物院|逸夫教学楼|行政楼)$/.test(name)
}
