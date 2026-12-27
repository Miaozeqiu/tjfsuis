import { forecourt, spaces, beds, residentsCars } from '../campus/lakeParking'
import { saloon } from './saloon'
import type { Model } from './model'

export function lakeParking(m: Model, c: CanvasRenderingContext2D) {
  const { x, z, w, d } = forecourt
  c.save()
  c.fillStyle = '#ba8276'
  c.fillRect(x, z, w, d)
  c.fillStyle = '#915d5255'
  for (let i = 0; i < w; i += 1.3) c.fillRect(x + i, z, 0.05, d)
  for (let j = 0; j < d; j += 1.3) c.fillRect(x, z + j, w, 0.05)
  c.strokeStyle = '#f9edde'
  c.lineWidth = 0.16
  for (const b of spaces) c.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  for (const [i, color] of residentsCars) {
    const b = spaces[i]
    saloon(m, b.x, b.z, color, i % 2 === 0, b.across)
  }
  const cx = beds.x + beds.w / 2,
    cz = beds.z + beds.d / 2
  m.obstacles.push({ x: cx, z: cz, w: beds.w, d: beds.d, h: 1.2 })
  c.fillStyle = '#739957'
  c.fillRect(beds.x, beds.z, beds.w, beds.d)
  // B04: alternating lawn, hard covers and a continuous dark perimeter.
  for (let j = 0; j < 3; j++) {
    const bz = beds.z + (beds.d * (j + 0.5)) / 3
    m.box(cx, 0.13, bz, 7.8, 0.26, 2.4, j === 1 ? '#bb9276' : '#cfbca7')
    if (j !== 1) m.box(cx, 0.32, bz, 1.48, 0.16, 0.86, '#727c75')
  }
  for (const side of [-1, 1]) {
    for (const across of [true, false]) {
      const span = across ? beds.w : beds.d,
        n = Math.ceil(span / 2.4)
      const fx = cx + (across ? 0 : (side * beds.w) / 2),
        fz = cz + (across ? (side * beds.d) / 2 : 0)
      for (const h of [0.19, 0.76, 1.18])
        m.box(fx, h, fz, across ? span : 0.06, 0.07, across ? 0.06 : span, '#424c4f')
      for (let i = 0; i < 6 * n; i++) {
        const u = (i / (6 * n) - 0.5) * span
        const r = i % 6 ? 0.036 : 0.095
        m.box(fx + (across ? u : 0), 0.61, fz + (across ? 0 : u), r, 1.22, r, '#405155')
      }
    }
  }
  c.restore()
}
