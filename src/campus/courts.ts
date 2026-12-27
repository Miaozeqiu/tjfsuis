import { dining, diningBays } from './dining'
import { gatewayBays } from './forecourts'
import { teachingBays } from './thirdCollege'
import { lotCars } from './lakeParking'
import type { Pen } from './paint'
import { bayX, bayZ, hardcourt, parked, sports } from './sports'

const edgeColor = '#e1e4cf'
const chalk = '#fff2ca'
const ink = '#362f42'

export function drawSports(p: Pen) {
  const { box, oval } = p
  lakeLot(p)
  function frame(x: number, y: number, w: number, h: number, color: string) {
    box(x, y, w, 1, color)
    box(x, y + h - 1, w, 1, color)
    box(x, y, 1, h, color)
    box(x + w - 1, y, 1, h, color)
  }
  function ring(x: number, y: number, r: number, c: string, bg: string) {
    oval(x, y, r, r, c)
    oval(x, y, r - 1, r - 1, bg)
  }
  // Six tennis courts and two rows of three volleyball courts. The mesh
  // is offset north of its little foot shadow, like the other pixel props.
  for (const court of Object.values(sports)) {
    const [x, y, w, h] = court.tiles
    const north = court === sports.basketball,
      tennis = court === sports.tennis
    const bx = x * 16,
      by = y * 16
    box(bx, by, w * 16, h * 16, ink)
    box(bx + 1, by + 1, w * 16 - 2, h * 16 - 2, tennis ? '#54875c' : '#b2604e')
    for (let row = 0; row < court.rows; row++)
      for (let col = 0; col < court.cols; col++) {
        const u = (w * 16) / court.cols,
          v = (h * 16) / court.rows
        const a = bx + u * col,
          b = by + v * row
        const mx = a + u / 2,
          my = b + v / 2
        const pad = tennis ? 12 : 6,
          color = north ? '#67978c' : tennis ? '#336e9c' : '#859379'
        box(a + pad - 2, b + 4, u - 2 * pad + 4, v - 8, color)
        frame(a + pad, b + 6, u - 2 * pad, v - 12, chalk)
        box(a + pad, my, u - 2 * pad, 1, chalk)
        if (north) {
          oval(mx, my, 7, 7, chalk)
          oval(mx, my, 6, 6, '#c05946')
          for (const s of [-1, 1]) {
            const cy = my + s * (v / 2 - 6)
            ring(mx, cy - s * 16, 6, chalk, color)
            frame(mx - 9, cy - (s > 0 ? 16 : 0), 19, 17, chalk)
            oval(mx + 2, cy, 5, 2, '#31424c88')
            box(mx - 2, cy - 8, 4, 9, ink)
            box(mx - 1, cy - 8, 2, 8, '#55a082')
            box(mx - 6, cy - 11, 13, 7, ink)
            box(mx - 5, cy - 10, 11, 5, '#d2d9bb')
            frame(mx - 3, cy - 9, 7, 4, '#b45d40')
            oval(mx, cy - 5, 3, 2, '#7d3830')
            oval(mx, cy - 5, 2, 1, '#ef823b')
          }
        } else {
          const sy = tennis ? 25 : 12,
            extra = tennis ? 6 : 0
          for (const s of [-1, 1]) {
            if (tennis) box(mx + s * (u / 2 - pad - extra), b + 6, 1, v - 12, chalk)
            box(a + pad + extra, my + s * sy, u - 2 * (pad + extra), 1, chalk)
            box(mx + s * (u / 2 - pad + 2) - 1, my - 8, 3, 10, ink)
          }
          if (tennis) box(mx, my - sy, 1, 2 * sy, chalk)
          box(a + pad, my - 2, u - 2 * pad, 5, '#24364966')
          box(a + pad, my - 7, u - 2 * pad, 7, '#183941aa')
          for (let k = pad; k < u - pad; k += 3) box(a + k, my - 7, 1, 7, ink)
          box(a + pad, my - 7, u - 2 * pad, 1, chalk)
        }
        if (!north) {
          box(a + 1, b - 3, u - 1, 4, '#30494277')
          for (let k = 1; k < u; k += 4) box(a + k, b - 4, 1, 5, '#1e383699')
          box(a, b - 5, u, 2, '#304741')
          box(a + 1, b - 5, u - 1, 1, '#84ae82')
          for (let k = 1; k < u; k += 16) box(a + k, b - 7, 2, 9, '#213f3b')
        }
      }
  }

  const lot = hardcourt,
    [x, y, w, h] = lot.tiles
  const a = x * 16,
    b = y * 16,
    u = w * 16,
    v = h * 16
  const px = (t: number) => a + Math.round(((t - lot.x) * u) / lot.w)
  const py = (t: number) => b + Math.round(((t - lot.z) * v) / lot.h)
  box(a, b, u, v, '#4d4754')
  box(a + 1, b + 1, u - 2, v - 2, '#797574')
  const faded = '#b2aa91'
  for (let j = 0; j < lot.rows; j++)
    for (let i = 0; i < lot.cols; i++) {
      const cx = a + ((i + 0.5) * u) / lot.cols,
        cy = b + ((j + 0.5) * v) / lot.rows
      frame(cx - 56, cy - 25, 112, 50, faded)
      box(cx, cy - 25, 1, 50, faded)
      ring(cx, cy, 6, faded, '#797574')
      for (const s of [-1, 1]) {
        frame(cx + (s > 0 ? 34 : -56), cy - 7, 22, 15, faded)
        const hx = cx + s * 56
        box(hx - 3, cy - 2, 7, 4, ink)
        box(hx - 1, cy - 11, 3, 11, '#194440')
        box(hx, cy - 11, 1, 10, '#529d81')
        box(hx - s * 4 - 2, cy - 13, 5, 8, ink)
        box(hx - s * 4 - 1, cy - 12, 3, 6, edgeColor)
        oval(hx - s * 7, cy - 7, 2, 1, '#e97737')
      }
    }
  for (const [j, offset] of lot.stripes.entries()) {
    const cy = py(lot.z + offset)
    box(px(bayX(0)), cy, px(bayX(lot.slots)) - px(bayX(0)), 1, '#e1cfa4')
    for (let i = 0; i <= lot.slots; i++) box(px(bayX(i)), cy, 1, j % 2 ? -15 : 15, '#d1c8a8')
  }
  for (const [j, i, color] of parked) {
    const cx = px(bayX(i + 0.5)),
      cy = py(bayZ(j))
    box(cx - 3, cy - 6, 9, 15, '#382d3e77')
    box(cx - 4, cy - 8, 9, 15, ink)
    box(cx - 3, cy - 9, 7, 17, ink)
    box(cx - 3, cy - 8, 7, 15, color)
    box(cx - 3, cy - 6, 7, 10, '#273649')
    box(cx - 2, cy - 5, 4, 1, '#82a4b0')
    box(cx - 2, cy - 3, 5, 5, color)
    box(cx - 2, cy - 3, 5, 1, '#fff5d999')
    for (const k of [-1, 1]) box(cx + 2 * k - 1, cy + 5, 2, 1, j % 2 ? '#ee6641' : chalk)
  }
}

// Parking spaces are simplified to tile-sized slots for collision.
function lakeLot({ box, oval }: Pen) {
  const a = 26 * 16,
    b = 103 * 16
  box(a, b, 8 * 16, 6 * 16, '#bc7860')
  for (let i = 0; i < 128; i += 6) box(a + i, b, 1, 96, '#a96a5488')
  for (let j = 0; j < 96; j += 5) box(a, b + j, 128, 1, '#874d5859')
  for (const [x, y] of [
    [26, 103],
    [29, 104],
  ]) {
    box(x * 16, y * 16, 1, 64, chalk)
    for (let j = 0; j < 5; j++) box(x * 16, y * 16 + j * 16, 17, 1, chalk)
  }
  box(a + 33, b + 95, 94, 1, chalk)
  for (let j = 0; j < 7; j++) box(a + 33 + j * 15, b + 80, 1, 16, chalk)
  const x = a + 64,
    y = b + 16
  box(x, y, 48, 64, ink)
  box(x + 1, y + 1, 46, 61, '#739342')
  for (let j = 0; j < 3; j++) {
    const v = y + 5 + j * 20
    box(x + 4, v, 39, 11, '#795044')
    box(x + 4, v, 39, 9, j === 1 ? '#c28365' : '#dfbf97')
    box(x + 4, v, 39, 1, '#ffdeb1')
    if (j !== 1) box(x + 19, v + 2, 8, 4, '#685c53')
    for (let i = 0; i < 4; i++) oval(x + 5 + i * 11, v + 13, 2, 1, '#96b438')
  }
  for (const side of [0, 1]) {
    box(x + 47 * side, y - 3, 1, 65, ink)
    box(x, y + side * 64 - 3, 48, 1, ink)
    for (let j = 0; j < 48; j += 4) box(x + j, y + side * 64 - 5, 1, 6, ink)
    for (let j = 0; j < 64; j += 4) box(x + 47 * side, y + j - 5, 1, 6, ink)
  }
  box(74 * 16, 160 * 16, 80, 80, '#777275')
  for (const x of [74, 78]) {
    box(x * 16 + (x === 74 ? 0 : 15), 160 * 16, 1, 80, chalk)
    for (let j = 0; j <= 5; j++) box(x * 16, 160 * 16 + Math.min(79, j * 16), 16, 1, chalk)
  }
  for (const side of [-1, 1]) {
    for (const col of [18, 20]) {
      const x = (56 + side * col) * 16
      const line = col === 18 ? side < 0 : side > 0
      box(x + (line ? 15 : 0), 166 * 16, 1, 96, chalk)
      for (let i = 0; i <= 6; i++) box(x, 166 * 16 + Math.min(i * 16, 95), 16, 1, chalk)
    }
  }
  const otherCars = teachingBays
    .filter((b) => b.paint)
    .map(({ tileX: x, tileY: y, paint }) => ({ x, y, paint }))
  for (const { tileX: x, tileY: y, color } of gatewayBays) if (color) otherCars.push({ x, y, paint: color })
  otherCars.push({ x: 47, y: 147, paint: '#e0e0d7' })
  for (const { y } of dining)
    for (const s of [-1, 1]) {
      const x = 53,
        v = y + s
      box(16 * x, 16 * v, 16, 16, '#7f7174')
      box(16 * x, 16 * v, 16, 1, chalk)
      box(16 * x, 16 * v + 15, 16, 1, chalk)
      box(16 * x, 16 * v, 1, 16, chalk)
      if (s === 1) otherCars.push({ x, y: v, paint: '#e2ded4' })
    }
  for (let i = 0; i < 14; i++) {
    const x = 39 + i,
      y = 99,
      u = x * 16,
      v = y * 16
    box(u, v, 16, 16, '#837272')
    box(u, v, 1, 16, chalk)
    box(u, v, 16, 1, chalk)
    const c = diningBays[Math.floor((i * 18) / 14)].color
    if (c) {
      box(u + 3, v, 11, 16, ink)
      box(u + 4, v + 1, 9, 14, c)
      box(u + 4, v + 3, 9, 10, '#354051')
      box(u + 5, v + 5, 7, 5, c)
      box(u + 5, v + 5, 7, 1, '#f4edda91')
      for (const a of [5, 10]) box(u + a, v + 14, 2, 1, chalk)
    }
  }
  for (const { x, y, paint: c } of [...lotCars, ...otherCars]) {
    const u = x * 16,
      v = y * 16
    box(u + 1, v + 5, 17, 10, '#4f33416a')
    box(u, v + 4, 16, 9, ink)
    box(u + 1, v + 3, 14, 11, ink)
    box(u + 1, v + 4, 14, 9, c)
    box(u + 3, v + 4, 10, 8, '#273649')
    box(u + 4, v + 5, 8, 1, '#b1d1d4')
    box(u + 5, v + 5, 5, 7, c)
    box(u + 5, v + 5, 5, 1, '#fff5d999')
    for (const t of [5, 10]) box(u + 14, v + t, 1, 2, chalk)
  }
}
