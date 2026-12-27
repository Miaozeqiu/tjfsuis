import { illuminated } from './lighting'
import type { Prop } from './maps'
import { paint } from './paint'
import { residence, residenceNumber } from './cityResidences'

const edge = '#472b39',
  shadow = '#783541',
  terra = '#e06e46',
  tile = '#b64a37',
  stone = '#ffe1ab',
  light = '#fff2d1',
  gold = '#d19265',
  dusk = '#90564d'
export function cityHousing(prop: Prop, night: boolean) {
  const n = residenceNumber(prop.name)
  const { floors, tint, depth } = residence[n - 1]
  const high = floors === 14,
    long = depth === 11
  const w = prop.width * 16,
    c = w / 2,
    h = high ? 163 : long ? 185 : n === 6 ? 124 : 83
  const { box, oval, random, canvas } = paint(w, h, 42 + n)
  const pitch = high ? 9 : 14
  const top = h - (floors - 1) * pitch - 26
  function ledge(x: number, y: number, b: number) {
    box(x, y, b, 5, edge)
    box(x + 1, y + 1, b - 2, 3, gold)
    box(x + 1, y + 1, b - 2, 1, light)
    box(x + 1, y + 3, b - 2, 1, dusk)
  }
  function pane(x: number, y: number, b: number, t: number, arch = false) {
    const lit = night && random(6) > 1
    if (arch) {
      oval(x + (b >> 1), y, (b >> 1) + 1, 5, stone)
      oval(x + (b >> 1), y, b >> 1, 4, edge)
      oval(x + (b >> 1), y, (b >> 1) - 1, 3, lit ? illuminated('#ffce6f') : '#87b9bf')
      box(x + (b >> 1), y - 4, 1, 5, stone)
    }
    box(x - 1, y, b + 2, t + 1, shadow)
    box(x, y, b, t, edge)
    box(x + 1, y + 1, b - 2, t - 2, lit ? illuminated('#ed9148') : '#30506a')
    box(x + 1, y + 1, b - 2, Math.floor(t / 2), lit ? illuminated('#ffda76') : '#6493a9')
    box(x + 1, y + 1, 1, t - 3, lit ? illuminated('#fff4b8') : '#acd5ca')
    box(x + 2, y + 2, b - 4, 1, lit ? illuminated('#fff3b5') : '#94c3c9')
    box(x + (b >> 1), y, 1, t, stone)
    box(x - 1, y + t, b + 2, 1, stone)
  }
  // Long north-south blocks have a long roof and a shaded east return.
  const run = long ? 15 : high ? 8 : 2,
    end = w - run
  for (let j = 0; j < top - 2; j++) {
    const left = Math.floor(((top - 3 - j) * (run - 1)) / top)
    box(left, j + 2, end, 1, edge)
    if (j > 0) box(left + 1, j + 2, end - 2, 1, j % 7 === 2 ? dusk : '#b6876f')
    box(left + 1, j + 2, 2, 1, stone)
    box(left + end - 4, j + 2, 2, 1, gold)
  }
  if (long) {
    for (let y = 11; y < top - 16; y += 28) {
      const x = c - Math.floor(y / 9)
      box(x - 6, y, 22, 14, '#4625365e')
      ledge(x - 9, y, 21)
      box(x - 8, y + 4, 19, 7, dusk)
      for (let u = x - 6; u < x + 10; u += 3) box(u, y + 5, 2, 5, edge)
    }
  } else if (high) {
    box(c - 16, 1, 33, 17, edge)
    box(c - 15, 2, 31, 15, tint)
    ledge(c - 17, 0, 35)
    for (let k = 0; k < 5; k++) box(c - 11, 7 + 2 * k, 22, 1, shadow)
  } else {
    for (let j = 0; j < top - 5; j++) {
      const l = Math.max(2, Math.floor((top - j - 5) * 0.7))
      box(l, j + 5, w - 2 * l, 1, edge)
      box(l + 1, j + 5, w - 2 * l - 2, 1, j % 4 === 1 ? tile : terra)
    }
  }
  if (long || high) {
    for (let i = 0; i < run; i++) {
      const rise = Math.round((i * (top - 3)) / run)
      box(end + i, top - rise, 1, h - top, edge)
      box(end + i, top - rise + 1, 1, h - top - 2, shadow)
      box(end + i, top - rise + 1, 1, 2, gold)
      for (let j = 0; j < floors; j++)
        if (i % 3 !== 2) box(end + i, top + 8 + j * pitch - rise, 1, pitch - 4, night ? gold : '#34334a')
    }
  }
  box(1, top, end - 1, h - top, edge)
  box(2, top + 1, end - 3, h - top - 2, tint)
  for (let y = top + 4; y < h - 3; y += 3)
    for (let x = 5; x < end - 7; x += 7 + random(6))
      box(x, y, 2 + random(3), 1, random(2) ? '#ffdf7544' : '#68243544')
  box(2, h - 20, end - 3, 18, '#b9886e')
  for (let j = 0; j < 5; j++) box(2, h - 18 + 3 * j, end - 3, 1, dusk)
  if (n === 6) {
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = c + s * (31 + i * 15)
        for (let k = 0; k < 6; k++) {
          const y = top + 8 + k * 14
          pane(x - 5, y, 11, 8, !k)
          if (k && (i + k) % 3 === 1) {
            box(x + 4, y + 5, 6, 4, edge)
            box(x + 4, y + 5, 5, 3, stone)
            box(x + 5, y + 6, 2, 1, dusk)
          }
        }
      }
    ledge(0, top + 17, w)
    box(c - 24, top - 3, 48, h - top, dusk)
    box(c - 22, top - 3, 44, h - top - 2, stone)
    for (let j = 0; j < 5; j++) for (let i = -1; i <= 1; i++) pane(c - 4 + i * 11, top + 4 + j * 14, 9, 11)
    for (let j = 0; j < 23; j++) for (const x of [c - 22, c + 17]) box(x, top + j * 4, 5, 3, gold)
  } else {
    const cols = high ? (n === 5 ? 5 : 14) : long ? 4 : 13
    const span = (end - 7) / cols,
      b = Math.floor(span) - 4
    for (let i = 0; i < cols; i++) {
      const x = 4 + Math.floor(span * (i + 0.5))
      if (high) {
        box(x - Math.floor(span / 2), top + 3, 2, h - top - 25, gold)
        box(x - Math.floor(span / 2), top + 3, 1, h - top - 25, light)
      }
      for (let j = 0; j < floors; j++) {
        const y = top + 5 + j * pitch
        pane(x - Math.floor(b / 2), y, b, j === floors - 1 ? 12 : pitch - 3)
        if (high && j < floors - 1 && (i + j * 3) % 5 === 1) {
          box(x + 2, y + 4, 5, 4, edge)
          box(x + 2, y + 4, 5, 3, stone)
          box(x + 3, y + 5, 2, 1, dusk)
        }
      }
    }
  }
  ledge(0, top - 2, end + 1)
  if (n === 6) {
    for (let i = -27; i <= 27; i++) {
      const r = Math.floor((27 - Math.abs(i)) * 0.49)
      box(c + i, top - r - 4, 1, r + 5, edge)
      box(c + i, top - r - 3, 1, r + 3, stone)
      if (r > 2) box(c + i, top - r, 1, r, tile)
    }
    oval(c, top - 6, 5, 5, light)
    oval(c, top - 6, 3, 3, edge)
    box(c, top - 9, 1, 7, gold)
    box(c - 3, top - 6, 7, 1, gold)
    ledge(c - 28, top, 56)
  }
  ledge(0, h - 23, end + 1)
  box(c - 16, h - 21, 32, 20, edge)
  for (let i = 0; i < 3; i++) pane(c - 11 + i * 8, h - 18, 7, 13)
  for (const x of [c - 16, c + 12]) {
    box(x, h - 19, 4, 15, gold)
    box(x, h - 19, 2, 15, light)
  }
  ledge(c - 19, h - 23, 38)
  box(c - 6, h - 24, 12, 8, shadow)
  box(c - 5, h - 23, 10, 6, edge)
  const digits = [
    '010110010010111',
    '111001111100111',
    '111001111001111',
    '101101111001001',
    '111100111001111',
    '111100111101111',
  ]
  for (const [i, v] of [...digits[n - 1]].entries())
    if (v === '1') box(c - 1 + (i % 3), h - 23 + Math.floor(i / 3), 1, 1, light)
  for (let j = 0; j < 3; j++) {
    box(c - 15 - j, h - 6 + j * 2, 30 + 2 * j, 2, dusk)
    box(c - 15 - j, h - 6 + j * 2, 30 + 2 * j, 1, stone)
  }
  return canvas
}
