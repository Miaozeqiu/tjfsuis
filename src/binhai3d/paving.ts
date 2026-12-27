import { jetsPlan } from '../campus/binhaiPlan'

// Each finish starts with the joint colour. Keep the faces close in value so
// paving reads as a continuous surface behind a character or at street scale.
const stone = {
  limestone: ['#c0bbaf', '#d5cfbf', '#d1cbbd', '#d4cfc2', '#d6d2c6'],
  clay: ['#b29787', '#caa692', '#c8a490', '#c8a796', '#c6a18e'],
  granite: ['#a0a8ac', '#b4bcbf', '#b9bfc1', '#b3b9b9', '#b6bec1'],
  sandstone: ['#ba9e86', '#d6bfa6', '#d4bba4', '#d6bda2', '#d5bca4'],
  terracotta: ['#9f695b', '#bd8170', '#c08672', '#b97e6e', '#bd8373'],
}

export function slabs(
  c: CanvasRenderingContext2D,
  across: number,
  down: number,
  finish: keyof typeof stone,
) {
  const { width, height } = c.canvas
  const w = width / across, h = height / down
  const brick = finish === 'terracotta'
  const grout = Math.min(w, h) * (brick ? 0.014 : 0.0054)
  const palette = stone[finish]
  c.fillStyle = palette[0]!
  c.fillRect(0, 0, width, height)
  // Local seed so a change in paving never moves trees, cars or flowers.
  let seed = 731
  for (let j = 0; j < down; j++) {
    const offset = brick && j % 2 ? 0.5 : 0
    let first = 0
    for (let i = 0; i < across + offset; i++) {
      // The two halves of the brick clipped at a repeat share a colour.
      if (i < across) seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      if (i === 0) first = seed
      c.fillStyle = palette[1 + ((i === across ? first : seed) >>> 30)]!
      const x = (i - offset) * w + grout, y = j * h + grout
      c.beginPath()
      c.roundRect(x, y, w - 2 * grout, h - 2 * grout, grout * 3)
      c.fill()
      // Shade the recessed side and catch light on the opposite arris.
      // All courses, including the broad square, face the same sun.
      c.save()
      c.clip()
      const bevel = Math.max(0.85, grout * 1.6)
      c.fillStyle = '#4237360e'
      c.fillRect(x, y, w, bevel)
      c.fillRect(x, y, bevel, h)
      c.fillStyle = '#fff8db3c'
      c.fillRect(x, y + h - 2 * grout - bevel, w, bevel)
      c.fillRect(x + w - 2 * grout - bevel, y, bevel, h)
      c.restore()
    }
  }
}

export function pavementPattern(c: CanvasRenderingContext2D, finish: 'sandstone' | 'terracotta') {
  const tile = document.createElement('canvas')
  const brick = finish === 'terracotta'
  tile.width = tile.height = 512
  slabs(tile.getContext('2d')!, brick ? 6 : 4, brick ? 12 : 4, finish)
  const paint = c.createPattern(tile, 'repeat')!
  paint.setTransform(new DOMMatrix().scale((brick ? 4.5 : 6) / tile.width))
  return paint
}

// A09. A pale stone surround, a cast rim and two lifting holes. One stamp
// keeps the access covers flush with the paving, including in the shade.
export function accessCover() {
  const tile = document.createElement('canvas')
  tile.width = 128
  tile.height = 152
  const c = tile.getContext('2d')!
  c.translate(64, 76)
  const frame = (w: number, h: number, colour: string) => {
    c.fillStyle = colour
    c.beginPath()
    c.roundRect(-w / 2, -h / 2, w, h, 5)
    c.fill()
  }
  const disc = (x: number, y: number, r: number, colour: string) => {
    c.fillStyle = colour
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  frame(128, 152, '#966758')
  frame(124, 148, '#ecc6a4')
  frame(119, 143, '#d9ac8f')
  frame(99, 123, '#ad7666')
  frame(94, 118, '#bd8170')
  disc(0, 1, 41, '#edb294')
  disc(0, -1, 40, '#614c46')
  disc(0, 0, 37, '#977870')
  disc(0, 0, 34, '#6f534e')
  disc(0, 0, 31, '#95716a')
  c.fillStyle = '#765953'
  for (let y = -24; y <= 24; y += 6) {
    const w = Math.sqrt(26 * 26 - y * y)
    c.fillRect(-w, y, w * 2, 2)
  }
  for (const s of [-1, 1]) disc(0, s * 23, 3.5, '#554440')
  return tile
}

// The single clay inlay traces the dry fountain. Leave the approach open.
export function plazaStone(c: CanvasRenderingContext2D) {
  // An odd number of columns keeps the main entrance axis on a slab face.
  slabs(c, 21, 19, 'limestone')
  const { half, z } = jetsPlan
  c.save()
  c.scale(c.canvas.width / 64.6, c.canvas.height / 50.7)
  c.translate(32.3, z - 36.2)
  c.beginPath()
  c.roundRect(-19, -half - 4, 38, 2 * (half + 4), 3.4)
  c.lineWidth = 1.12
  c.strokeStyle = '#ba9178'
  c.stroke()
  c.restore()
}
