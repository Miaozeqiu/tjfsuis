import { cityOval } from './cityTrack'
import type { Campus } from './maps'
import type { Pen } from './paint'

const chalk = '#fff4d6',
  rust = '#9f3d31',
  orange = '#f87a3f',
  shade = '#5e3435'

function mesh({ box, line }: Pen, x: number, y: number, w: number, h: number) {
  box(x, y - 1, w, 3, '#28263560')
  for (let i = 0; i < w - h; i += 4) {
    line(x + i, y, x + i + h, y - h, '#9b3b2977')
    line(x + i, y - h, x + i + h, y, '#b5452977')
  }
  for (let j = 0; j <= w; j += 16) {
    box(x + j - 1, y - h - 2, 3, h + 3, rust)
    box(x + j - 1, y - h - 2, 1, h + 3, orange)
  }
  box(x, y - h, w, 2, rust)
  box(x, y - h, w, 1, orange)
}
function frame({ box }: Pen, x: number, y: number, w: number, h: number, col = chalk) {
  box(x, y, w, 1, col)
  box(x, y + h - 1, w, 1, col)
  box(x, y, 1, h, col)
  box(x + w - 1, y, 1, h, col)
}
// M01 and M03. Three courts along Olympia Road, two at the gate
// and a pair of tennis courts south of Heping. Nets run east-west.
export function cityCourts(p: Pen, map: Campus) {
  const { box } = p
  for (const { x, y, w, h } of map.courts) {
    const a = x * 16,
      b = y * 16,
      u = w * 16,
      v = h * 16
    const tennis = y === 37,
      volleyball = y === 58
    const count = volleyball ? 3 : 2
    const span = Math.floor(u / count)
    box(a - 1, b - 1, u + 2, v + 2, '#473646')
    box(a, b, u, v, volleyball ? '#3e867f' : '#4f9169')
    for (let i = 0; i < count; i++) {
      const l = a + i * span + 5,
        top = b + 6,
        width = span - 10,
        height = v - 12
      const mid = b + v / 2
      box(l, top, width, height, volleyball ? '#4990b0' : '#3d7699')
      frame(p, l, top, width, height)
      if (tennis) {
        for (const offset of [5, width - 6]) box(l + offset, top, 1, height, chalk)
        for (const offset of [9, height - 10]) box(l + 5, top + offset, width - 10, 1, chalk)
        box(l + (width >> 1), top + 9, 1, height - 18, chalk)
      } else for (const side of [-1, 1]) box(l, mid + side * Math.floor(height / 6), width, 1, chalk)
      for (const px of [l - 2, l + width + 1]) box(px, mid - 6, 2, 8, '#392f3a')
      box(l - 1, mid - 5, width + 3, 4, '#234354a8')
      box(l - 1, mid - 5, width + 3, 1, chalk)
      for (let j = 1; j < width; j += 3) box(l + j, mid - 4, 1, 3, '#14394888')
    }
    mesh(p, a, b, u, 10)
  }
}

// M26–M30. Keep the covered platform outside the lanes and the
// orange entrance opposite it. Field markings follow the football axis.
export function cityStadium(p: Pen, { x, y, w, h }: Campus['track']) {
  const { box, line, oval } = p
  const middle = x * 16 + w * 8,
    cy = y * 16 + h * 8
  const left = x * 16,
    right = (x + w) * 16,
    top = y * 16,
    bottom = (y + h) * 16
  const bend = cityOval.rz,
    radius = cityOval.rx,
    north = top + bend + 8,
    south = bottom - bend - 8
  box(left, top, w * 16, h * 16, '#669e54')
  for (let j = 0; j < 900; j++)
    box(left + p.random(w * 16 - 2), top + p.random(h * 16 - 2), 2, 1, '#2b693758')
  function ovalTrack(k: number, color: string) {
    for (const end of [north, south]) oval(middle, end, radius - k, bend - k, color)
    box(middle - radius + k, north, 2 * (radius - k) + 1, south - north, color)
  }
  ovalTrack(-4, '#853432')
  ovalTrack(-2, '#f88758')
  for (let k = 0; k < 31; k++) ovalTrack(k, k % 5 === 0 ? chalk : k % 5 === 1 ? '#ac483c' : '#cc5948')
  ovalTrack(31, '#a53b37')
  ovalTrack(34, '#629752')
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const px = middle + side * (radius - 5 * i)
      const py = cy + side * 75 - i * 5
      box(px - (side === 1 ? 5 : 0), py, 6, 1, chalk)
    }
  }
  const rw = cityOval.pitchX,
    rh = cityOval.pitchY
  box(middle - rw - 4, cy - rh - 4, 2 * rw + 9, 2 * rh + 9, '#417747')
  for (let j = -rh; j <= rh; j++) {
    const col = Math.floor((j + rh) / 21) % 2 === 1 ? '#64a149' : '#73b54e'
    box(middle - rw, cy + j, 2 * rw + 1, 1, col)
  }
  for (let i = 0; i < 1800; i++)
    box(
      middle - rw + p.random(2 * rw - 2),
      cy - rh + p.random(2 * rh),
      2,
      1,
      i % 2 ? '#336a4225' : '#fbefac30',
    )
  frame(p, middle - rw, cy - rh, 2 * rw + 1, 2 * rh + 1)
  box(middle - rw, cy, 2 * rw, 2, chalk)
  for (let i = 0; i < 228; i++) {
    const t = (i * Math.PI) / 114
    box(middle + Math.sin(t) * 29, cy + Math.cos(t) * 29, 2, 2, chalk)
  }
  for (const side of [-1, 1]) {
    const gy = cy + side * rh
    for (const [r, d] of [
      [58, 43],
      [27, 16],
    ]) {
      box(middle - r, gy - side * d, 2 * r, 2, chalk)
      for (const edge of [-1, 1]) box(middle + r * edge, gy, 2, -side * d, chalk)
    }
    oval(middle, gy - side * 32, 2, 2, chalk)
    for (let k = -19; k <= 19; k++)
      box(middle + k, gy - side * (44 + Math.sqrt(19 ** 2 - k * k) * 0.49), 1, 2, chalk)
    box(middle - 17, gy + side * 5, 36, 8, '#1a484a50')
    for (let k = -16; k <= 16; k += 3) line(middle + k, gy - 10, middle + k, gy + side * 7 - 5, '#efe6d8b0')
    for (let k = 0; k < 4; k++) box(middle - 16, gy - 10 + k * (side === 1 ? 3 : -1), 34, 1, '#efe6d8b0')
    box(middle - 17, gy - 11, 35, 2, chalk)
    for (const edge of [-1, 1]) box(middle + edge * 17, gy - 10, 2, 12, chalk)
  }
  for (const b of [top, bottom - 1]) mesh(p, left, b, w * 16, 15)
  for (const edge of [left, right - 1]) {
    for (let j = top; j < bottom; j += 3) {
      if (edge > middle && Math.abs(j - cy) < 24) continue
      box(edge - 1, j - 7, 4, 9, '#74342b64')
      if ((j - top) % 24 === 0) box(edge - 3, j - 17, 6, 20, rust)
      box(edge - 3, j - 15, 2, 4, orange)
    }
  }
  // The east opening is aligned to the path from Yifu.
  for (const sign of [-1, 1]) {
    const b = cy + sign * 24
    box(right - 7, b - 19, 12, 23, shade)
    box(right - 6, b - 19, 9, 21, orange)
    box(right - 5, b - 18, 4, 21, '#ffb957')
  }
  for (const side of [-1, 1]) {
    const y = cy + side * 24 - 14
    box(right - 6, y, 6, 4, '#ffb867')
    box(right - 7, y - 7, 10, 4, '#ffd693')
    box(right - 8, cy + side * 24 + 2, 11, 3, '#862f32')
  }
  for (let i = -3; i <= 3; i++) box(right - 6, cy + i * 4 - 2, 14, 2, '#dfab7f')
  // Raised platform with a projecting rounded roof, orange columns,
  // a dark fascia and a pale gold rim.
  box(left - 7, cy - 35, 31, 88, '#3f262d70')
  box(left - 9, cy - 41, 26, 82, shade)
  box(left - 8, cy - 40, 24, 79, '#ce5d3a')
  for (let i = -34; i <= 34; i += 17) {
    box(left + 9, cy + i - 21, 5, 24, rust)
    box(left + 10, cy + i - 21, 2, 24, orange)
  }
  for (let k = -2; k < 4; k++) {
    const color = [shade, rust, orange, '#ea6934', '#ffad55', '#ec713c'][k + 2]
    const wide = 13 - k
    for (const b of [cy - 59, cy + 12]) oval(left + 2, b, wide, 10 - k, color)
    box(left + 2 - wide, cy - 59, wide * 2 + 1, 71, color)
  }
  box(left + 15, cy - 54, 3, 62, '#4d2930')
  for (let i = 0; i < 9; i++) box(left + 16, cy - 50 + i * 6, 1, 3, '#ffda77')
}
