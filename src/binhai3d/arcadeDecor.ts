import type { Model, XYZ } from './model'
import { vault } from './facade'

const cream = '#f0ddc4'
const coral = '#bd644c'

// Local coordinates follow the facade, including the oblique faces at No. 3.
function along(x: number, z: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return (u: number, d: number): [number, number] => [x + c * u + s * d, z - s * u + c * d]
}

// A quarter-round canopy with individual scallops. Use the solid batch so
// every awning on campus shares one draw and casts a real, curved shadow.
export function awning(m: Model, x: number, y: number, z: number, yaw: number, w: number, color: string) {
  const pos = along(x, z, yaw)
  const pt = (u: number, drop: number, d: number): XYZ => {
    const [a, b] = pos(u, d)
    return [a, y - drop, b]
  }
  const bands = 7
  const reach = Math.min(1.32, w * 0.31)
  const rise = reach * 0.56
  for (let k = 0; k < bands; k++) {
    const left = (k / bands - 0.5) * w,
      right = left + w / bands,
      tint = !m.soft && k % 2 ? cream : color
    const arc = (u: number, t: number) => pt(u, rise * (1 - Math.cos(t)), reach * Math.sin(t) + 0.035)
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * i) / 12,
        b = (Math.PI * (i + 1)) / 12
      m.quad('solid', [arc(left, b), arc(right, b), arc(right, a), arc(left, a)], tint)
      if (k === 0 || k === bands - 1) {
        const side = k === 0 ? left : right
        m.quad('solid', [arc(side, b), arc(side, a), pt(side, rise, 0.035), pt(side, rise, 0.035)], color)
      }
    }
    const hem = (u: number, t: number) => pt(u, rise + 0.09 + 0.136 * Math.sin(t * Math.PI), reach + 0.035)
    for (let j = 0; j < 5; j++) {
      const a = left + ((right - left) * j) / 5,
        b = left + ((right - left) * (j + 1)) / 5
      m.quad(
        'solid',
        [hem(a, j / 5), hem(b, (j + 1) / 5), pt(b, rise, reach + 0.035), pt(a, rise, reach + 0.035)],
        m.soft ? '#e7c89e' : tint,
      )
    }
  }
}

// The low classroom ranges wrap around an open court. A single tall bay
// follows each short chord on the inside of the curve.
export function courtBays(m: Model, x: number, z: number, yaw: number, span: number, count: number) {
  const pos = along(x, z, yaw)
  const wide = count > 1
  const w = wide ? 2.84 : 1.58
  const edge = wide ? 0.13 : 0.05
  const [a, b] = pos(0, edge)
  m.wall(a, b, 0.21, span, 8.04, yaw, 'brick', coral)
  for (const [y, h, d, tint] of [
    [0.41, 0.82, 0.48, '#e1b080'],
    [7.99, 0.51, 0.93, cream],
    [8.42, 0.43, 0.89, '#b64a36'],
  ] as const)
    m.round(a, y, b, span + (wide ? 0.47 : 0.24), h, d, tint, yaw)
  for (let j = 0; j < count; j++) {
    const u = span * ((j + 0.5) / count - 0.5)
    const [px, pz] = pos(u, edge + 0.053)
    m.opening(px, pz, 1.25, w, 5.96, yaw, w * 0.49, 2)
    m.round(px, 4.35, pz, w, 0.244, 0.39, '#316176', yaw)
    if (wide && j === 1) flowers(m, px, 1.14, pz, yaw, w + 0.51, '#286b74')
  }
  if (wide)
    for (const k of [-1, 1]) {
      const [px, pz] = pos(k * (span / 2 - 0.17), edge)
      m.round(px, 4.14, pz, 0.768, 7.91, 0.85, cream, yaw)
      m.round(px, 0.55, pz, 0.959, 1.1, 1.01, '#f2ba85', yaw)
    }
}

// Only the curved spandrel is added. Keep the arcade's existing piers,
// through-lane, walking plane and collision extents.
export function archSpan(m: Model, x: number, from: number, to: number, top: number, limit = 1.22) {
  const r = (to - from) / 2
  const rise = Math.min(limit, 0.46 * r)
  const pt = (i: number, face: number, high = false): XYZ => {
    const t = (i * Math.PI) / 12
    return [x + face * 0.34, high ? top + 0.14 : top - rise * (1 - Math.sin(t)), from + r * (1 - Math.cos(t))]
  }
  for (let i = 0; i < 12; i++) {
    for (const f of [-1, 1])
      m.quad('solid', [pt(i, f), pt(i + 1, f), pt(i + 1, f, true), pt(i, f, true)], cream)
    m.quad('solid', [pt(i, -1), pt(i, 1), pt(i + 1, 1), pt(i + 1, -1)], '#efca99')
  }
}

// Root the leaves in the trough and angle the flower heads towards the
// pavement. A pair of colours and a few gaps keep long facades quiet.
export function windowGarden(m: Model, x: number, y: number, z: number, yaw: number, w: number, size: number) {
  if (!m.grove) return
  const pos = along(x, z, yaw)
  m.box(x, y + 0.015, z, w - 0.086, 0.038, 0.53 * size, '#73503a', yaw)
  const n = Math.ceil(w / (0.3 * size))
  const phase = x * 0.79 + z * 1.23 + y * 2.08
  for (let i = 0; i < n; i++) {
    const u = w * ((i + 0.5) / n - 0.5)
    const a = phase + i * 2.39
    const h = (0.321 + 0.067 * Math.cos(a)) * size
    const [px, pz] = pos(u, size * (i % 2 ? 0.187 : -0.026))
    m.grove.foliage(px, y + 0.025, pz, 0.383 * size, h, a)
    if (i % 2) continue
    const [fx, fz] = pos(u + 0.069 * Math.cos(a), size * (0.136 + 0.058 * Math.cos(a)))
    const r = size * (0.178 + 0.025 * Math.sin(i + phase))
    const tint = Math.cos(phase + 0.91 * i) > 0.21 ? '#ff9479' : '#fff2cf'
    m.pole(fx, y + h / 2, fz, 0.012, h, '#63813e')
    m.grove.flower('bloom', fx, y + h, fz, r, yaw + 0.49 * Math.sin(a), 1.24 + 0.26 * Math.cos(a), tint)
  }
}

export function flowers(m: Model, x: number, y: number, z: number, yaw: number, w: number, tint: string) {
  const pos = along(x, z, yaw)
  const [a, b] = pos(0, 0.23)
  m.round(a, y - 0.18, b, w, 0.47, 0.67, tint, yaw)
  m.round(a, y + 0.02, b, w + 0.13, 0.15, 0.74, cream, yaw)
  if (m.grove) return windowGarden(m, a, y + 0.083, b, yaw, w, 1)
  const n = Math.round(w / 0.37)
  for (let j = 0; j < n; j++) {
    const u = w * ((j + 0.5) / n - 0.5)
    const top = y + 0.18 + 0.105 * Math.cos(2.3 * j + x + z)
    if (j % 2) continue
    const [fx, fz] = pos(u, 0.54)
    const bloom = j % 3 ? '#ffdda4' : '#ff796b'
    for (let k = 0; k < 5; k++) {
      const phi = (2 * Math.PI * k) / 5
      const [a, b] = pos(u + 0.098 * Math.cos(phi), 0.54)
      m.oval(a, top + 0.174 + 0.095 * Math.sin(phi), b, 0.084, 0.085, 0.082, bloom, true, yaw)
    }
    m.oval(fx, top + 0.18, fz, 0.078, 0.078, 0.109, '#ef9d39', true, yaw)
  }
}

// Vary depth in groups of bays. Leave the central doorway on its original
// centreline, with all projecting bays starting above pedestrian head height.
export function classWing(
  m: Model,
  x: number,
  z: number,
  yaw: number,
  length: number,
  entrance: boolean,
  tint: string,
) {
  const pos = along(x, z, yaw)
  const n = length > 55 ? 11 : 9,
    pitch = length / n
  const school = '#d9b99a'
  const archStone = '#ecceb0'
  const block = (
    u: number,
    d: number,
    y: number,
    w: number,
    h: number,
    depth: number,
    color: string,
    roll = 0,
  ) => {
    const [a, b] = pos(u, d)
    m.round(a, y, b, w, h, depth, color, yaw, roll)
  }
  m.wall(...pos(0, 0.022), 0.35, length, 15.45, yaw, 'brick', coral)
  // Carry the lower arcade in one run of pale stone. The
  // opening coordinates stay on the plane of the doors in teaching.ts.
  block(0, -0.14, 2.54, length + 0.12, 4.75, 0.47, school)
  block(0, 0.24, 4.82, length + 0.83, 0.74, 1.69, cream)
  block(0, 0.21, 15.48, length + 0.56, 0.86, 1.31, cream)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 - n / 2) * pitch
    const center = Math.abs(u) < 0.1
    const bay = i === 1 || i === n - 2
    const deep = bay || center
    if (deep) {
      const top = center ? 17.76 : 15.78
      block(u, 0.63, (5 + top) / 2, pitch + 0.14, top - 5, 1.64, center ? school : archStone)
      block(u, 0.73, top, pitch + 0.75, 0.77, 2.18, cream)
      if (center) {
        const [ax, az] = pos(0, 1.44)
        const [lx, lz] = pos(-pitch * 0.5, 1.44)
        const [rx, rz] = pos(pitch * 0.5, 1.44)
        const tip: XYZ = [ax, top + 1.54, az]
        m.quad('solid', [[lx, top, lz], [rx, top, rz], tip, tip], school)
        m.disk(ax + Math.sin(yaw) * 0.14, top + 0.68, az + Math.cos(yaw) * 0.14, 0.46, tint, yaw)
        for (const side of [-1, 1])
          block(side * pitch * 0.26, 0.64, top + 0.84, pitch * 0.686, 0.82, 2.59, coral, -side * 0.46)
      }
      for (const side of [-1, 1])
        block(u + side * pitch * 0.454, 1.38, (5 + top) / 2, 0.76, top - 5, 0.92, cream)
      const [a, b] = pos(u, 1.49)
      const width = pitch * 0.49
      const sill = center ? 6.41 : 6.02
      const height = top - sill - 1.16
      m.opening(a, b, sill, width, height, yaw, center ? width * 0.49 : 0, 2)
      block(u, 1.66, sill + 0.43 * height, width, 0.32, 0.46, '#2c5c72')
      flowers(m, a, sill - 0.08, b, yaw, width + 0.64, tint)
    } else {
      for (const j of [1, 2]) {
        const width = pitch * 0.453
        const tall = j === 2
        m.opening(...pos(u, 0.08), 0.84 + 5.02 * j, width, tall ? 3.13 : 3.06, yaw, 0, 2)
      }
    }
    if (!center || !entrance) {
      const [px, pz] = pos(u, 0.14)
      m.opening(px, pz, 0.81, pitch * 0.49, 3.08, yaw, pitch * 0.245, 2)
      if (bay) awning(m, px, 4.45, pz, yaw, pitch * 0.84, tint)
    } else {
      block(0, 1.46, 3.88, 8.13, 0.98, 3.84, tint)
      block(0, 1.46, 4.35, 8.32, 0.41, 3.98, '#f1aa4e')
      const [cx, cz] = pos(0, 1.54)
      vault(m, cx, 4.44, cz, yaw, 7.96, 1.14, 3.72, 2, tint, cream, tint, 0.7)
      for (const side of [-1, 1]) {
        block(side * 3.4, 2.55, 1.72, 0.74, 3.48, 0.79, cream)
        block(side * 3.4, 2.55, 0.42, 0.93, 0.86, 0.94, tint)
        const [a, b] = pos(side * 2.54, 2.4)
        m.pole(a, 3.12, b, 0.08, 0.71, tint)
        m.pole(a, 2.83, b, 0.31, 0.21, '#eaa54b')
        m.oval(a, 2.51, b, 0.29, 0.35, 0.29, cream, false, 0)
        const [px, pz] = pos(side * pitch, 0.38)
        flowers(m, px, 1.01, pz, yaw, pitch * 0.57, tint)
      }
    }
  }
  for (const side of [-1, 1]) {
    block(side * (length / 2 - 0.46), 0.12, 7.85, 1.44, 15.7, 1.53, school)
    for (const y of [0.64, 4.82, 14.95]) block(side * (length / 2 - 0.46), 0.16, y, 1.72, 0.89, 1.87, cream)
  }
}
