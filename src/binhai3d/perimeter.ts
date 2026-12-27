import { railings, avenue } from '../campus/perimeter'
import { ironwork } from './ironwork'
import { amber, biscuit, enamel, ivory } from './enamel'
import { clayRoof } from './kiln'
import { flowers } from './arcadeDecor'
import { plaque } from './facade'
import { type Model, type XZ } from './model'

type Avenue = (from: XZ, to: XZ, count: number, size: number) => void
export function campusEdge(m: Model, plant: Avenue) {
  // Long sight lines between the older north gate and the approach to the
  // sports ground, with a denser belt of trees outside the low fence.
  for (const line of railings) {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1],
        b = line[k],
        dx = b[0] - a[0],
        dz = b[1] - a[1]
      const length = Math.hypot(dx, dz),
        angle = -Math.atan2(dz, dx)
      const x = (a[0] + b[0]) / 2,
        z = (a[1] + b[1]) / 2
      m.box(x, 0.29, z, length, 0.62, 0.49, m.soft ? '#bc6d54' : '#9a7463', angle)
      m.box(x, 0.59, z, length, m.soft ? 0.21 : 0.12, 0.63, m.soft ? ivory : '#cfba9d', angle)
      m.obstacles.push({ x, z, w: length, d: 0.5, h: 2.31, yaw: angle })
      ironwork(m, a, b, length)
      const n = Math.ceil(length / 6.5)
      for (let j = k === 1 ? 0 : 1; j <= n; j++) {
        const u = a[0] + (dx * j) / n,
          v = a[1] + (dz * j) / n
        if (m.soft) {
          m.round(u, 1.18, v, 0.63, 2.36, 0.63, '#ba6650', angle)
          m.round(u, 2.27, v, 0.836, 0.244, 0.836, ivory, angle)
          continue
        }
        m.box(u, 1.166, v, 0.62, 2.33, 0.62, '#b18f79', angle)
        m.box(u, 2.33, v, 0.79, 0.126, 0.79, '#e1cbad', angle)
      }
      if (length > 36) {
        const point = (t: number): XZ => [
          a[0] + t * dx + (dz * 3.8) / length,
          a[1] + t * dz - (dx * 3.8) / length,
        ]
        plant(point(0.065), point(0.94), Math.round(length / 7.4), 0.91)
      }
    }
  }
  for (let i = 1; i < avenue.length; i++) {
    const [x, z] = avenue[i - 1],
      [u, v] = avenue[i]
    const dx = u - x,
      dz = v - z,
      l = Math.hypot(dx, dz),
      n = Math.floor(l / 36)
    const yaw = -Math.atan2(dz, dx)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n
      for (const s of [-1, 1]) {
        const a = x + t * dx + (dz / l) * 12.62 * s,
          b = z + t * dz - (dx / l) * 12.62 * s
        if (b > 190 || Math.abs(b + 90) < 17 || Math.abs(b + 490) < 16 || Math.abs(b + 710) < 16) continue
        if (m.soft) {
          m.streetlight('avenue', a, b, yaw - (s * Math.PI) / 2)
          continue
        }
        m.pole(a, 4.46, b, 0.105, 8.92, '#817e75')
        m.pole(a, 0.53, b, 0.19, 1.05, '#5f6261')
        m.box(a - ((0.99 * dz) / l) * s, 8.87, b + ((0.99 * dx) / l) * s, 0.14, 0.17, 2.17, '#9da19c', yaw)
        m.box(a - ((2.07 * dz) / l) * s, 8.92, b + ((2.07 * dx) / l) * s, 0.56, 0.28, 1.13, '#ddd8c9', yaw)
      }
    }
  }
}

// Gatehouse details are indicative. The campus guides give the gate
// locations and road bearings, but do not show every facade.
export function sideGate(m: Model, x: number, z: number, angle: number, name: string) {
  const yaw = angle - Math.PI / 2,
    cs = Math.cos(yaw),
    sn = Math.sin(yaw)
  const at = (u: number, v: number): XZ => [x + u * cs + v * sn, z - u * sn + v * cs]
  const cream = m.soft ? ivory : '#efe4d1',
    red = m.soft ? '#cb7256' : '#a45b46',
    blue = m.soft ? enamel : '#405766'
  for (const s of [-1, 1]) {
    const [a, b] = at(0, s * 10)
    const w = s > 0 ? 6.42 : 5.24,
      d = s > 0 ? 6.18 : 5.61,
      h = 3.61
    const point = (u: number, v: number) => at(u, v + s * 10)
    const box = (u: number, y: number, v: number, w: number, h: number, d: number, c: string) => {
      const [px, pz] = point(u, v)
      m.box(px, y, pz, w, h, d, c, yaw)
    }
    m.footprint(a, b, w, d, h + 1, undefined, yaw)
    box(0, h / 2, 0, w, h, d, red)
    box(0, 0.32, 0, w + 0.21, 0.64, d + 0.21, m.soft ? biscuit : '#8d776d')
    box(0, h - 0.14, 0, w + 0.18, 0.31, d + 0.19, cream)
    box(0, h + 0.06, 0, w + 0.7, 0.2, d + 0.7, '#e1c4a4')
    if (m.soft && s > 0) {
      // A glazed lantern marks the named lodge. The lower companion
      // building keeps its red tiles and a clear view of traffic.
      clayRoof(m, a, b, w + 0.28, d + 0.28, h + 0.08, 1.75, yaw, 0.42, 'slate')
      box(0, 6.21, 0, 2.43, 2.47, 2.48, ivory)
      for (const k of [-1, 1]) {
        m.opening(...point(k * 1.255, 0), 6.05, 1.32, 1.13, yaw + (k * Math.PI) / 2, 0, 2)
        m.opening(...point(0, k * 1.282), 6.05, 1.32, 1.13, yaw + (k > 0 ? 0 : Math.PI), 0, 2)
      }
      box(0, 7.433, 0, 2.85, 0.312, 2.85, amber)
      clayRoof(m, a, b, 1.82, 1.58, 7.58, 1.17, yaw, 0.438, 'slate')
      m.pole(a, 9.51, b, 0.09, 0.77, enamel)
      m.oval(a, 9.95, b, 0.18, 0.18, 0.18, amber, false, 0)
    } else m.roof(a, b, w + 0.85, d + 0.85, h + 0.12, 1.26, 0.4, '#ffd6bf', yaw)
    for (const t of [-1, 1]) {
      const dir = yaw + (t * Math.PI) / 2
      const fx = t * (w / 2 + 0.05)
      if (s < 0) {
        for (const offset of [-1.05, 1.05]) {
          m.opening(...point(fx, offset), 0.89, 1.76, 1.96, dir, 0, 3)
        }
        box(fx, 0.83, 0, 0.41, 0.125, 4.21, cream)
        box(fx, 2.96, 0, 0.86, m.soft ? 0.27 : 0.13, 4.54, blue)
        if (m.soft) {
          const [px, pz] = point(fx + t * 0.13, 0)
          flowers(m, px, 0.81, pz, dir, 3.77, '#af4b37')
        }
      } else if (m.soft) {
        // Keep the outside lettering above the fence where it meets the gatehouse.
        const [u, v] = point(fx + t * 0.174, 0)
        plaque(m, u, t > 0 ? 2.73 : 2.06, v, dir, name, d - 0.72, t > 0 ? 1.46 : 2.04, enamel)
        if (t > 0) {
          box(fx, 1.47, 0, 0.16, 0.64, 2.93, enamel)
          for (const i of [-1, 0, 1]) box(fx + t * 0.119, 1.47 + 0.21 * i, 0, 0.167, 0.09, 3.04, biscuit)
        }
        for (const side of [-1, 1]) {
          box(fx, 1.13, side * 2.48, 0.47, 1.84, 0.38, ivory)
          box(fx, 0.56, side * 2.48, 0.68, 0.71, 0.51, enamel)
        }
      } else {
        box(fx, 0.88, 0, 0.22, 0.46, d - 0.48, cream)
        box(fx, 2.12, 0, 0.22, 1.98, d - 0.48, '#795044')
        const [u, v] = point(fx + t * 0.156, 0)
        m.sign(u, 2.11, v, name, 4.56, 1.31, dir, '#71362d', '#ffe8b7')
      }
      const face = (s * d) / 2
      m.opening(...point(t * 1.35, face + s * 0.06), 0.93, 1.81, 1.76, yaw + (s < 0 ? Math.PI : 0), 0, 3)
      for (const edge of [-1, 1])
        box(
          t * (w / 2 - 0.18),
          1.98,
          edge * (d / 2 - 0.11),
          m.soft ? 0.57 : 0.35,
          3.05,
          m.soft ? 0.56 : 0.37,
          cream,
        )
    }
    const face = -s * (d / 2 + 0.06)
    const u = yaw + (s > 0 ? Math.PI : 0)
    box(-1.52, 1.31, face, 1.45, 2.61, 0.18, blue)
    m.opening(...point(-1.52, face - s * 0.125), 0.27, 1.18, 2.14, u, 0, 2)
    m.opening(...point(0.93, face), 0.87, 2.86, 1.83, u, 0, 4)
    box(0.17, 2.96, face - 0.36 * s, w - 0.09, m.soft ? 0.29 : 0.16, 1.36, blue)
    box(0.93, 0.81, face, 3.08, 0.135, 0.47, cream)
    // A narrow pedestal at each side, outside the 8 m traffic lane.
    const [px, pz] = at(-1.6, s * 4.9)
    m.box(px, 0.59, pz, 0.56, 1.29, 0.46, m.soft ? amber : '#3d5159', yaw)
    m.box(px, 1.53, pz, 0.34, 0.65, 0.32, m.soft ? enamel : '#223039', yaw)
    m.obstacles.push({ x: px, z: pz, w: 0.56, d: 0.46, h: 1.86, yaw })
    for (const t of [-1, 1]) {
      const [u, v] = at(-1.6 + 0.177 * t, s * 4.9)
      m.disk(u, 1.64, v, 0.102, t === s ? '#d56842' : '#63c289', yaw + (t * Math.PI) / 2)
    }
    for (const j of [1, 2]) {
      const [u, v] = at(0.13, s * (4.4 + j))
      m.pole(u, 0.54, v, 0.123, 1.08, m.soft ? enamel : '#384343')
      m.pole(u, 0.83, v, 0.131, m.soft ? 0.22 : 0.12, m.soft ? amber : '#ffefad')
      m.obstacles.push({ x: u, z: v, w: 0.28, d: 0.28, h: 1.08 })
    }
  }
}
