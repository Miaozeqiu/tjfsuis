// Integer coordinates keep the art crisp at the game's 16 source pixels per tile.
export function paint(w: number, h: number, seed = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  function random(n: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  function box(x: number, y: number, width: number, height: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height))
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let i = -ry; i <= ry; i++) {
      const span = Math.round(rx * Math.sqrt(1 - (i / (ry + 0.3)) ** 2))
      box(x - span, y + i, span * 2 + 1, 1, color)
    }
  }
  function line(x: number, y: number, u: number, v: number, color: string) {
    const d = Math.max(Math.abs(u - x), Math.abs(v - y), 1)
    for (let i = 0; i <= d; i++) box(x + ((u - x) * i) / d, y + ((v - y) * i) / d, 1, 1, color)
  }
  function title(x: number, y: number, text: string, color: string, size = 10) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold ' + size + 'px "PingFang SC", sans-serif'
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  return { canvas, ctx, box, oval, line, random, title }
}
export type Pen = ReturnType<typeof paint>
