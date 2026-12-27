import * as T from 'three'
import type { Model, XYZ } from './model'

// Broad clay faces with a shallow joint. The same low-contrast roll is used
// for relief so the painted edge doesn't compete with actual sunlight.
export function firedClay(tile: boolean, slate = false) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 768)
  const h = (canvas.height = 768)
  const ctx = canvas.getContext('2d')!
  const dx = 128,
    dy = tile ? 128 : 64
  let state = 17
  const rand = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = tile ? (slate ? '#455465' : '#98534a') : '#c27c6a'
  ctx.fillRect(0, 0, w, h)
  for (let j = 0; j < h / dy; j++)
    for (let i = 0; i < w / dx; i++) {
      const x = i * dx - (tile ? 0 : ((j % 2) * dx) / 2),
        y = j * dy
      const light = (tile ? 0.76 : 0.65) + rand() * (tile ? 0.24 : 0.35)
      const g = tile ? ctx.createLinearGradient(x, y, x + dx, y) : ctx.createLinearGradient(x, y, x, y + dy)
      if (tile) {
        g.addColorStop(0, slate ? '#43596a' : '#a95949')
        g.addColorStop(0.27, slate ? '#617888' : '#c66951')
        g.addColorStop(0.61, slate ? '#5c7182' : '#bf624c')
        g.addColorStop(1, slate ? '#415769' : '#a65648')
      } else {
        g.addColorStop(0, '#d69982')
        g.addColorStop(0.12, '#cf836f')
        g.addColorStop(0.86, '#cc7f6c')
        g.addColorStop(1, '#b97061')
      }
      // Duplicate exactly the same half brick across the wrap seam.
      for (const shift of x < 0 ? [0, w] : [0]) {
        ctx.save()
        ctx.translate(shift, 0)
        ctx.fillStyle = g
        ctx.globalAlpha = light
        ctx.beginPath()
        if (tile) {
          ctx.moveTo(x + 1, y)
          ctx.lineTo(x + dx - 1, y)
          ctx.lineTo(x + dx - 1, y + dy - 9)
          ctx.quadraticCurveTo(x + dx / 2, y + dy + 6, x + 1, y + dy - 9)
        } else ctx.roundRect(x + 1, y + 1, dx - 2, dy - 2, 2)
        ctx.fill()
        if (tile) {
          const overlap = ctx.createLinearGradient(x, y, x, y + dy)
          overlap.addColorStop(0, '#43233036')
          overlap.addColorStop(0.29, '#43233000')
          overlap.addColorStop(0.88, '#ffd49403')
          overlap.addColorStop(0.96, '#ffe8b844')
          ctx.fillStyle = overlap
          ctx.fill()
        }
        ctx.restore()
      }
    }
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = i % 2 ? '#ffe4bb10' : '#6735230e'
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 2)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export function clayRoof(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  yaw: number,
  hip: number,
  finish?: 'college' | 'library' | 'slate',
) {
  const hero = finish === 'college' || finish === 'library'
  const slate = finish === 'library' || finish === 'slate'
  const long = w >= d,
    angle = yaw + (long ? 0 : -Math.PI / 2)
  const u = Math.max(w, d) * 0.5 + (hero ? 1.03 : 0.74),
    v = Math.min(w, d) * 0.5 + (hero ? 1.26 : 0.94)
  // The follow camera rises above low buildings in narrow lanes. Keep
  // the overhang out of its path without blocking the pavement below.
  if (y < 7) m.lowRoofs.push({ x, z, w: u * 2, d: v * 2, h: y + h, yaw: angle })
  const inset = Math.min(u - 0.01, 2 * v * hip),
    c = Math.cos(angle),
    s = Math.sin(angle)
  const key = m.tile(slate ? 'slate' : 'terracotta', () => firedClay(true, slate))
  const cream = '#efdbc4',
    tile = slate ? '#405b6a' : '#9f4f44',
    soffit = slate ? '#384450' : '#80473d'
  const pt = (a: number, b: number, lift: number): XYZ => [x + a * c + b * s, y + lift, z - a * s + b * c]
  const rise = (t: number) => h * (1 - t) * (1 - 0.07 * t) + 0.25
  const pitch = (t: number, span: number) => Math.hypot((1 - t) * span, rise(t) - rise(1)) / 5.8
  const course = (t: number) => (u - inset * (1 - t)) / 5.6
  const lip = hero ? 0.78 : 0.58
  const layers = hero ? 6 : 4
  // Mirrored end caps need opposite winding. Two-sided lighting alone
  // cannot correct a shadow offset that points into the roof.
  const capFace = (points: [XYZ, XYZ, XYZ, XYZ], color: string, reverse: boolean) => {
    const [a, b, c, d] = points
    m.quad('solid', reverse ? [b, a, d, c] : points, color)
  }
  const ridge = (p: XYZ, q: XYZ, r: number, color: string) => {
    const dx = q[0] - p[0],
      dz = q[2] - p[2],
      dy = q[1] - p[1]
    m.round(
      (q[0] + p[0]) * 0.5,
      (q[1] + p[1]) * 0.5,
      (q[2] + p[2]) * 0.5,
      Math.hypot(dx, dy, dz) + r * 0.9,
      r,
      r,
      color,
      Math.atan2(-dz, dx),
      Math.atan2(dy, Math.hypot(dx, dz)),
    )
  }
  // Break long roofs into shorter bays. Set the rear of each dormer
  // into the slope and mount its glazing parallel to the eaves.
  if (u > 18 && v > 5 && h >= 2.3 && y > 8) {
    const run = u - inset - 4
    // Keep the central gable free for a pediment or clock.
    const count = 2 * Math.round(run / 13.8)
    for (const sign of [-1, 1]) {
      const facing = angle + (sign < 0 ? Math.PI : 0)
      for (let i = 0; i < count; i++) {
        const a = run * (((i + 0.5) * 2) / count - 1)
        if (hero && Math.abs(a) < 13) continue
        const t = 0.67 + 0.038 * Math.sin(i * 7.4 + z)
        const lift = rise(t) + lip * 0.51
        const [px, base, pz] = pt(a, sign * v * t, lift)
        const height = hero ? 3.06 : 2.52
        const depth = Math.min(v * 0.58, 4.1)
        const [cx, , cz] = pt(a, sign * (v * t - depth / 2), 0)
        m.round(cx, base + height * 0.43, cz, 3.83, height * 1.14, depth, cream, facing)
        m.opening(px, pz, base + 0.31, 2.18, height - 0.57, facing, 0, 2)
        const top = base + height
        m.round(cx, top - 0.04, cz, 4.29, 0.32, depth + 0.76, cream, facing)
        if (slate && !hero) {
          m.round(cx, top + 0.26, cz, 4.64, 0.36, depth + 1.12, tile, facing)
          continue
        }
        // Cut the infill to the same slope as the cap, including the
        // underside seen from the street. A box here breaks through the tile.
        const endPoint = (offset: number, back: number, thickness = 0) =>
          pt(a + offset, sign * (v * t - back), top - y + 0.93 - Math.abs(offset) * 0.392 + thickness)
        const near = -0.49,
          far = depth + 0.49
        for (const back of [0, depth]) {
          const peak = endPoint(0, back)
          capFace(
            [endPoint(-2.15, back), endPoint(2.15, back), peak, peak],
            cream,
            back ? sign > 0 : sign < 0,
          )
        }
        for (const e of [-2.37, 2.37]) {
          const mirror = e * sign < 0
          for (const thickness of [0, 0.28]) {
            capFace(
              [
                endPoint(0, near, thickness),
                endPoint(e, near, thickness),
                endPoint(e, far, thickness),
                endPoint(0, far, thickness),
              ],
              thickness ? tile : soffit,
              thickness ? mirror : !mirror,
            )
          }
          for (const back of [near, far])
            capFace(
              [endPoint(0, back), endPoint(e, back), endPoint(e, back, 0.28), endPoint(0, back, 0.28)],
              tile,
              back === near ? mirror : !mirror,
            )
          capFace(
            [endPoint(e, near), endPoint(e, far), endPoint(e, far, 0.28), endPoint(e, near, 0.28)],
            tile,
            mirror,
          )
        }
      }
    }
    if (run > (hero ? 20 : 9)) {
      const [bx, , bz] = pt(run * 0.81, -v * 0.21, 0)
      m.round(bx, y + h + 0.13, bz, 1.64, 3.71, 1.66, slate ? '#477073' : '#bc5133', angle)
      m.round(bx, y + h + 1.42, bz, 1.91, 0.35, 1.92, cream, angle)
      m.round(bx, y + h + 2, bz, 2.12, 0.6, 2.15, tile, angle)
    }
  }
  for (const sign of [-1, 1]) {
    const at = (a: number, t: number, lift = 0) => pt(a * (u - inset * (1 - t)), sign * v * t, rise(t) + lift)
    for (let j = 0; j < layers; j++) {
      const t = j / layers,
        f = (j + 1) / layers
      const offset = lip * 0.51
      m.quad(
        key,
        [at(-sign, f, offset), at(sign, f, offset), at(sign, t, offset), at(-sign, t, offset)],
        '#fff9ee',
        course(f),
        pitch(t, v),
        -course(f),
        pitch(f, v),
        [-course(t), course(t)],
      )
      if (hip) {
        const side = (k: number, b: number) => pt(sign * (u - inset * (1 - b)), k * v * b, rise(b) + offset)
        m.quad(
          key,
          [side(sign, f), side(-sign, f), side(-sign, t), side(sign, t)],
          '#fff4ed',
          (v * f) / 5.6,
          pitch(t, inset),
          -(v * f) / 5.6,
          pitch(f, inset),
          [-(v * t) / 5.6, (v * t) / 5.6],
        )
      }
      for (const end of [-1, 1]) {
        if (!hip) {
          const e = (b: number, l: number) => pt(end * (u - 0.5), sign * v * b, l)
          capFace(
            [e(t, -0.25), e(f, -0.25), e(f, rise(f) + 0.22), e(t, rise(t) + 0.22)],
            slate ? '#518487' : '#c67d67',
            end * sign > 0,
          )
        }
        if (hero || j % 2 === 0) {
          const stop = hero ? f : Math.min(1, (j + 2) / layers)
          ridge(at(end, t, hip ? offset : 0), at(end, stop, hip ? offset : 0), lip, hip ? tile : cream)
        }
      }
    }
    // Recess the soffit behind the rolled edge. The overhang casts a
    // continuous shadow, including on the short ends of the hip roofs.
    const eave = (a: number, b: number, da: number, db: number) => {
      ridge(pt(-a + da, -b + db, -lip * 0.33), pt(a + da, b + db, -lip * 0.33), lip * 0.72, soffit)
      ridge(pt(-a + da, -b + db, 0.25), pt(a + da, b + db, 0.25), lip, cream)
    }
    eave(u, 0, 0, sign * v)
    if (hip) eave(0, v, sign * u, 0)
    if (hero && !hip) {
      // Finish the mitred junction at the apex with a small squared cap.
      const [bx, by, bz] = pt(sign * u, 0, h + 0.68)
      m.round(bx, by, bz, 0.82, 0.71, 0.98, tile, angle)
    }
  }
  ridge(pt(-u + inset, 0, h + 0.21 + 0.51 * lip), pt(u - inset, 0, h + 0.21 + 0.51 * lip), lip * 1.23, tile)
}
