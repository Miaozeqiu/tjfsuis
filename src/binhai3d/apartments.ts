import { flowers, awning } from './arcadeDecor'
import { parkCycles } from './cycles'
import { balconyCloth, courtStair, endPier, houseColor, stairBay } from './residenceDetails'
import { clayRoof } from './kiln'
import { dormProfile, dorms, northResidence } from '../campus/binhaiPlan'
import { type Model, pi } from './model'

const trim = '#f4f1ec',
  steel = '#464651',
  level = 3.26
type Entrance = (m: Model, x: number, z: number, dir: number, id: number, w: number) => void

function screen(m: Model, x: number, z: number, y: number, w: number, h: number) {
  for (const dy of [0.06, h * 0.72, h]) m.box(x, y + dy, z, w, 0.045, 0.06, steel)
  const bars = Math.ceil(w / 0.2)
  for (let a = 0; a <= bars; a++) m.box(x + w * (a / bars - 0.5), y + h / 2, z, 0.024, h, 0.03, steel)
}

// P10, A23. The light blue panels belong to projecting service
// balconies. The narrow vertical stair windows have their own brows.
function serviceBalconies(
  m: Model,
  x: number,
  z: number,
  side: number,
  rows: number,
  width: number,
  lake: boolean,
) {
  const yaw = (side * pi) / 2,
    grey = '#b6c7cb'
  for (let j = 0; j < rows; j++) {
    const y = j * level
    if (!m.finishMaps?.residence) m.opening(x + side * 0.05, z + 0.32, y + 0.14, 1.03, 2.49, yaw, 0, 2, 0.46)
    m.box(x + side * 0.16, y + 1.31, z + 0.32, 0.12, 0.057, 1.12, grey)
    if (!j) continue
    if (m.soft) {
      m.round(x + side * 0.75, y + 0.08, z, 1.64, 0.31, width + 0.19, '#ffe7bf')
      m.round(x + side * 1.45, y + 0.7, z, 0.36, 1.07, width + 0.08, '#549b99')
      m.round(x + side * 1.45, y + 1.26, z, 0.42, 0.19, width + 0.21, '#ffe8bb')
      for (const k of [-1, 1]) {
        m.box(x + side * 0.76, y + 0.62, z + width * 0.47 * k, 1.59, 0.87, 0.14, '#549b99')
        m.box(x + side * 0.77, y + 1.26, z + width * 0.47 * k, 1.65, 0.19, 0.16, '#ffe8bb')
      }
      continue
    }
    m.box(x + side * 0.74, y + 0.09, z, 1.56, 0.19, width + 0.19, grey)
    m.box(x + side * 1.48, y + 0.76, z + 0.43, 0.14, 1.22, width - 0.75, lake ? '#8fc5cd' : '#b5c8ce')
    m.box(x + side * 0.84, y + 0.73, z + width / 2, 1.41, 1.19, 0.16, '#9dbac3')
    m.box(x + side * 1.48, y + 1.38, z, 0.17, 0.079, width + 0.19, trim)
    const u = z - width / 2
    for (let a = 0; a < 5; a++) {
      m.box(x + side * (0.23 + a * 0.29), y + 0.8, u, 0.052, 1.19, 0.054, steel)
      m.box(x + side * 1.48, y + 0.8, u + 0.18 * a, 0.046, 1.16, 0.052, steel)
    }
    m.box(x + side * 0.78, y + 1.41, u, 1.52, 0.072, 0.062, steel)
  }
  m.box(x + side * 0.81, rows * level - 0.08, z, 1.83, 0.29, width + 0.45, grey)
  for (const k of [-1, 1])
    m.box(x + side * 0.86, rows * level - 0.29, z + width * k * 0.45, 1.73, 0.21, 0.19, trim)
}

function endWall(
  m: Model,
  x: number,
  z: number,
  h: number,
  s: number,
  body: string,
  lattice: boolean,
  lakeside: boolean,
) {
  const yaw = (s * pi) / 2,
    rows = Math.round(h / level)
  const housing = m.finishMaps?.residence
  if (housing) housing.end(x, z, s, rows, body, lattice, lakeside)
  else m.wall(x, z, 0, 14, h, yaw, 'brick', body, 4, rows)
  if (!lattice) {
    serviceBalconies(m, x, z + (lakeside ? 0 : 5.43), s, rows, lakeside ? 3.67 : 2.82, lakeside)
    if (!lakeside) {
      for (let f = 0; f < rows; f++) {
        const y = f * level
        if (!housing) m.opening(x + s * 0.019, z - 0.77, y + 1.26, 0.73, 1.27, yaw, 0, 2, 0.61)
        m.box(x + s * 0.26, y + 2.89, z - 0.77, 0.68, 0.16, 2.45, '#adb8c1')
        m.box(x + s * 0.49, y + 2.98, z - 0.77, 0.28, 0.08, 2.52, trim)
        for (const dx of [0, 0.56])
          for (const dy of [0, 0.55]) {
            const a = z - 5.82 + dx
            m.box(x + s * 0.067, y + 1.62 + dy, a, 0.14, 0.34, 0.35, '#e4ccc4')
            m.box(x + s * 0.14, y + 1.62 + dy, a, 0.027, 0.218, 0.22, '#59484e')
          }
      }
    }
    return
  }
  // P09. Two grey strips flank the broad red-brown end pier.
  const strips = [
    [4.85, 2.38, 1],
    [-4.65, 4.4, 2],
  ]
  for (const [offset, width, cols] of strips) {
    const mid = z + offset
    if (housing) housing.wall(x + s * 0.11, mid, 0, width, rows, cols, yaw, 'gable', '#e6e4dc')
    else m.wall(x + s * 0.11, mid, 0, width, h, yaw, 'residence', '#aaa7a8', cols, rows)
    for (const side of [-1, 1]) m.box(x + s * 0.1, h * 0.5, mid + side * width * 0.5, 0.3, h, 0.15, trim)
    for (let f = 0; f < rows; f++) {
      const y = f * level
      m.box(x + s * 0.18, y + 0.21, mid, 0.31, 0.51, width, '#797985')
      m.box(x + s * 0.24, y + 0.56, mid, 0.47, 0.14, width + 0.13, trim)
    }
  }
}

function roof(
  m: Model,
  x: number,
  z: number,
  w: number,
  h: number,
  shade: string,
  lakeside: boolean,
  slate = false,
) {
  m.box(x, h, z, w + 0.62, 0.38, 14.82, trim)
  if (m.soft) {
    clayRoof(
      m,
      x,
      z,
      w + 1.04,
      15,
      h + 0.18,
      slate ? 3.34 : 2.78,
      0,
      slate ? 0.29 : 0,
      slate ? 'slate' : undefined,
    )
    return
  }
  m.roof(x, z, w + 1.04, 15, h + 0.18, 2.53, 0, '#ff9eb1')
  for (const s of [-1, 1]) {
    const end = x + (s * w) / 2
    m.quad(
      'solid',
      [
        [end, h, z - 7],
        [end, h, z + 7],
        [end, h + 2.71, z],
        [end, h + 2.71, z],
      ],
      shade,
    )
    for (const j of [-1, 1]) m.box(end, h + 1.43, z + j * 3.68, 0.46, 0.22, 7.96, trim, 0, 0, j * 0.331)
    if (!lakeside) {
      m.opening(end + s * 0.035, z, h + 0.34, 0.74, 1.32, (s * pi) / 2, 0, 2, 0.64)
      m.box(end + s * 0.12, h + 1.73, z, 0.21, 0.11, 1.13, trim)
    }
  }
  if (lakeside)
    for (let dx = -w / 2 + 3; dx < w / 2; dx += 5.7) {
      m.box(x + dx, h + 2.66, z - 1.8, 0.56, 0.97, 0.64, '#a86461')
      m.box(x + dx, h + 3.15, z - 1.8, 0.74, 0.11, 0.78, trim)
    }
}

// A23–24, P10. Five groups of paired balconies alternate with
// projecting stair cores on the wing immediately above the lake.
function lakeWing(m: Model, x: number, z: number, w: number, body: string, rows: number) {
  const housing = m.finishMaps?.residence
  const width = w / 5,
    front = z + 7,
    bay = width - 3.14
  for (let k = 0; k <= 5; k++) {
    const u = x + (k - 2.5) * width
    const edge = k === 0 || k === 5
    const a = u + (edge ? (k === 0 ? 0.78 : -0.78) : 0)
    if (housing) {
      housing.wall(a, front + 0.37, 0, edge ? 1.58 : 3.14, rows, edge ? 1 : 2, 0, 'slot', body)
      const pier = housing.position(a, front, 0)
      for (const s of [-1, 1])
        pier.shell((edge ? 0.73 : 1.51) * s, (rows * level) / 2, -0.54, 0.12, rows * level, 1.34, body)
    } else m.box(a, (rows * level) / 2, front - 0.42, edge ? 1.58 : 3.14, rows * level, 1.55, body)
    for (const s of edge ? [0] : [-1, 1]) {
      const c = a + 0.67 * s
      if (!housing) m.box(c, (rows * level) / 2, front + 0.37, 0.82, rows * level - 0.12, 0.07, '#d8847d')
      for (let f = 0; f < rows; f++) {
        if (!housing) m.opening(c, front + 0.41, f * level + 1.06, 0.65, 1.48, 0, 0, 1, 0.82)
        m.box(c, f * level + 2.66, front + 0.49, 0.88, 0.091, 0.19, trim)
      }
    }
    m.box(a, rows * level + 0.35, front - 0.47, edge ? 1.66 : 3.17, 0.49, 1.79, body)
    m.box(a, rows * level + 0.63, front - 0.47, edge ? 1.74 : 3.26, 0.09, 1.94, trim)
    if (k === 5) continue
    const mid = u + width / 2
    if (m.soft && k === 2) continue
    if (housing) housing.wall(mid, front - 1.24, 0, bay, rows, 2, 0, 'balcony', '#dda393', 1.24)
    else m.wall(mid, front - 1.24, 0, bay, rows * level, 0, 'balcony', '#dfa098', 2, rows, 0.53)
    m.box(mid, (rows * level) / 2, front - 0.62, 0.17, rows * level, 1.3, '#eedbd6')
    for (let j = 0; j < rows; j++) {
      const y = j * level
      m.box(mid, y + 0.064, front - 0.57, bay + 0.18, 0.21, 1.54, '#e7ddd4')
      if (m.soft) {
        if (!j && k !== 2) awning(m, mid, 3.09, front, 0, bay - 0.11, '#387377')
        if (j) {
          m.round(mid, y + 0.47, front, bay, 0.81, 0.33, '#789791')
          m.round(mid, y + 0.94, front, bay + 0.21, 0.18, 0.45, '#e7d6be')
          if ((j + k) % 3 === 0) flowers(m, mid, y + 1, front + 0.08, 0, bay * 0.66, '#da704b')
          else if ((j * 3 + k) % 4 === 1) balconyCloth(m, mid + 0.86, y + 1.09, front - 0.1, j * 7 + k)
        }
        continue
      }
      if (!j) {
        if (k !== 2) screen(m, mid, front, y + 0.15, bay - 0.28, 2.54)
        continue
      }
      m.box(mid, y + 0.54, front + 0.07, bay, 0.85, 0.145, '#b5c6c6')
      m.box(mid, y + 1.04, front + 0.13, bay, 0.083, 0.12, steel)
      for (let i = -4; i <= 4; i++)
        m.box(mid + (bay * i) / 9, y + 0.61, front + 0.16, 0.043, 0.9, 0.045, steel)
      for (const s of [-1, 1]) {
        const px = mid + s * (bay * 0.5 - 0.58)
        if (housing) {
          housing
            .position(mid + s * bay * 0.5, front - 0.59, -s * pi * 0.5, [
              mid + (s * bay) / 4,
              y,
              front,
              bay / 4 - 0.09,
            ])
            .ac(0, y + 1.48, 0.267)
          continue
        }
        m.box(px, y + 1.26, front - 0.83, 0.87, 0.08, 0.87, steel)
        m.box(px, y + 1.57, front - 1.07, 0.39, 0.37, 0.48, steel)
        m.box(px, y + 1.57, front - 0.72, 0.79, 0.57, 0.53, '#f4e6d7')
        m.disk(px, y + 1.57, front - 0.43, 0.2, '#726c70')
      }
    }
  }
}

function courtWings(m: Model, x: number, w: number, h: number, body: string) {
  const { north, west, mid, link } = northResidence
  m.footprint(x, north, w, 14, h)
  m.footprint(west, mid, 14, link, h)
  const housing = m.finishMaps?.residence
  if (housing) {
    housing.wall(x, north - 7, 0, w, 6, 16, pi, 'court')
    housing.wall(x + 7, north + 5.95, 0, w - 14, 6, 12, 0, 'balcony', undefined, 1.05)
  } else {
    m.wall(x, north - 7, 0, w, h, pi, 'bay', body, 16, 6)
    m.wall(x + 7, north + 5.95, 0, w - 14, h, 0, 'balcony', body, 12, 6)
  }
  for (const s of [-1, 1]) {
    endWall(m, x + (s * w) / 2, north, h, s, body, true, false)
    const yaw = (s * pi) / 2
    if (!housing || s < 0) m.wall(west + s * 7, mid, 0, link, h, yaw, 'brick', body, 10, 6)
    // The long west gable is much paler than the red end pier.
    if (s < 0) {
      m.box(west - 7.06, h / 2, mid, 0.13, h, link - 0.42, '#d5c8bd')
      for (let j = -3; j <= 3; j++) m.box(west - 7.16, h / 2, mid + 4.44 * j, 0.11, h, 0.089, '#bfb6b1')
    } else {
      if (housing) housing.wall(west + 7.03, mid, 0, link, 6, 10, yaw, 'court')
      else if (m.soft) {
        // The centre pair is occupied by the stairs and glazed entry.
        const pitch = (link - 0.13) / 10
        for (const side of [-1, 1])
          m.wall(west + 7.03, mid + side * 3 * pitch, 0, 4 * pitch, h, yaw, 'bay', body, 4, 6)
      } else m.wall(west + 7.03, mid, 0, link - 0.13, h, yaw, 'bay', body, 10, 6)
    }
    m.box(west + 7.06 * s, h / 2, mid, 0.16, h, 3.93, body)
    m.wall(west + 7.19 * s, mid, 0.33, 2.44, h - 0.54, yaw, 'glass', '#bebcc7', 2, 6)
  }
  for (let j = 0; j <= 6; j++) {
    const y = j * level
    m.box(x + 7, y, north + 6.53, w - 14, 0.23, 1.25, trim)
    m.box(west + 7.17, y, mid, 0.43, 0.18, link, trim)
    if (j > 0) m.box(x + 7, y - 2.68, north + 7, w - 14, 0.89, 0.18, '#e0d8d2')
  }
  for (let k = 0; k <= 12; k++)
    m.box(x - w / 2 + 14 + ((w - 14) * k) / 12, h / 2, north + 6.49, 0.31, h, 1.29, trim)
  for (let i = 0; i < 12; i++) {
    const u = x - w / 2 + 14 + ((i + 0.5) * (w - 14)) / 12
    if (m.soft) {
      if (i % 2 === 0) awning(m, u, 3.07, north + 7.11, 0, 3.19, '#33757b')
      for (let j = 1; j <= 5; j++) {
        const y = j * level
        if ((i + 2 * j) % 7 === 0) flowers(m, u, y + 1.04, north + 7.08, 0, 2.51, '#b8543c')
        else if ((i * 3 + j) % 9 === 1) balconyCloth(m, u, y + 1.06, north + 6.77, i * 7 + j)
      }
      continue
    }
    if (i !== 5 && i !== 6) screen(m, u, north + 7.14, 0.16, 3.15, 2.47)
    for (let j = 1; j <= 5; j++) {
      const px = u + (i % 2 ? 1 : -1) * 0.99,
        y = level * j + 1.38
      if (housing) {
        const side = i % 2 ? 1 : -1
        housing
          .position(u + (side * ((w - 14) / 12 - 0.31)) / 2, north + 6.49, (-side * pi) / 2, [
            u,
            level * j,
            north + 7,
            ((w - 14) / 12 - 0.31) / 2,
          ])
          .ac(0, y, 0.267)
        continue
      }
      m.box(px, y - 0.32, north + 6.37, 0.91, 0.065, 0.81, steel)
      m.box(px, y, north + 6.37, 0.86, 0.57, 0.43, '#efe8de')
      m.disk(px - 0.091, y, north + 6.608, 0.21, '#81797d')
      m.disk(px - 0.091, y, north + 6.655, 0.062, '#b2adb0')
    }
    m.box(u, level - 0.05, north + 7.19, 0.083, 0.087, 0.68, steel)
  }
  m.box(x + 7, level, north + 7.42, w - 14, 0.12, 0.13, '#bc8c52')
  m.box(west, h, mid, 14.73, 0.38, link + 0.3, trim)
  if (m.soft) courtStair(m, west + 7, mid, h)
  if (m.soft) clayRoof(m, west, mid, 15, link + 14, h + 0.18, 3.34, 0, 0.29, 'slate')
  else m.roof(west, mid, 15, link + 14, h + 0.18, 2.53, 0, '#ff9eb1')
  roof(m, x, north, w, h, body, false, true)
}

export function apartments(m: Model, entry: Entrance) {
  parkCycles(m)
  for (const [id, x, z, w] of dorms) {
    const { floors, terrace, lakeside, lattice } = dormProfile(id)
    const body = m.soft
      ? lattice
        ? '#b66756'
        : lakeside
          ? '#d7ac89'
          : '#c37a64'
      : lattice
        ? '#944f52'
        : lakeside
          ? '#d68782'
          : '#c47974'
    const bays = m.soft ? 2 * Math.floor(w / 8.6) + 1 : Math.round(w / 3.45),
      pitch = w / bays
    const h = floors * level,
      lower = terrace ? h - level : h,
      cut = terrace ? pitch : 0
    if (id === 14) courtWings(m, x, w, h, body)
    m.footprint(x, z, w, 14, h)
    const inset = lattice ? 1.24 : lakeside ? 0.38 : 0.78
    const front = z + 7 - inset
    function row(base: number, rows: number, offset: number) {
      const span = w - offset * 2,
        count = offset ? bays - 2 : bays
      const housing = m.finishMaps?.residence
      if (housing) {
        housing.wall(x, z - 7, base, span, rows, count, pi, 'court', lattice ? '#ad6d65' : '#c78d80')
        if (!lakeside)
          housing.wall(
            x,
            front,
            base,
            span,
            rows,
            count,
            0,
            'balcony',
            lattice ? '#eee1d5' : '#e5c7ba',
            inset,
          )
        return
      }
      m.wall(x, z - 7, base, span, rows * level, pi, 'bay', body, count, rows)
      if (m.soft && !lakeside) {
        for (const s of [-1, 1])
          m.wall(
            x + (s * (span + pitch)) / 4,
            front,
            base,
            (span - pitch) / 2,
            rows * level,
            0,
            lattice ? 'balcony' : 'residence',
            body,
            (count - 1) / 2,
            rows,
          )
        return
      }
      if (!lakeside)
        m.wall(x, front, base, span, rows * level, 0, lattice ? 'balcony' : 'residence', body, count, rows)
    }
    row(0, floors - Number(terrace), 0)
    if (terrace) row(lower, 1, cut)
    for (const s of [-1, 1]) {
      const end = x + (s * w) / 2
      endWall(m, end, z, lower, s, body, lattice, lakeside)
      if (m.soft) endPier(m, id, end, z, s, lower)
      m.box(end - s * 0.22, lower / 2, z + 7, 0.19, lower, 0.22, body)
      if (terrace) {
        m.wall(end - s * cut, z, lower, 14, level, (s * pi) / 2, 'brick', body, 4, 1)
        m.box(end - (s * cut) / 2, lower, z, cut + 0.14, 0.22, 14.3, '#645862')
        for (const j of [-1, 1]) m.box(end - (s * cut) / 2, lower + 0.38, z + j * 6.96, cut, 0.74, 0.18, body)
        m.box(end, lower + 0.38, z, 0.17, 0.74, 14, body)
        m.box(end, lower + 0.77, z, 0.2, 0.08, 14, '#bf9891')
        if (m.soft) {
          m.round(end, lower + 0.81, z, 0.57, 0.38, 14.21, '#ead6b9')
          for (const sign of [-1, 1]) {
            m.round(end - (s * cut) / 2, lower + 0.7, z + 6.89 * sign, cut, 0.74, 0.63, '#ead6b9')
            flowers(
              m,
              end - (s * cut) / 2,
              lower + 1.15,
              z + 6.76 * sign,
              sign > 0 ? 0 : pi,
              cut - 0.38,
              houseColor(id),
            )
          }
        }
      }
    }
    if (lattice) m.finishMaps?.residence?.lattice(x, z, w, h, bays)
    if (lakeside) lakeWing(m, x, z, w, body, floors)
    else
      for (let f = 0; f < floors; f++) {
        const top = f === floors - 1,
          y = f * level,
          skip = top && terrace ? 1 : 0
        const extent = w - skip * 2 * pitch
        m.box(x, y + 0.07, front + inset / 2, extent, 0.22, inset + 0.12, trim)
        for (let j = skip; j <= bays - skip; j++) {
          const px = x - w / 2 + j * pitch
          const pier = lattice ? (top ? 0.74 : 0.38) : j % 2 ? 0.86 : 0.24
          m.box(
            px,
            y + level / 2,
            front + inset / 2,
            pier,
            level,
            inset + 0.14,
            lattice || j % 2 ? body : trim,
          )
          if (lattice && !top) m.box(px, y + level / 2, z + 7.09, 0.43, level, 0.14, trim)
          if (j === bays - skip) break
          const cx = px + pitch / 2
          if ((m.soft || f === 0) && Math.abs(cx - x) < 2.6) continue
          if (m.soft) {
            const accent = houseColor(id)
            const lip = 0.58
            if (!f) {
              if (j % 3 !== 1) awning(m, cx, 3.04, z + 7, 0, pitch * 0.78, accent)
            } else {
              const offset = Math.abs(j - (bays - 1) / 2)
              const projecting = lattice ? offset % 4 < 2 : terrace ? offset === 2 : offset % 3 === 0
              const extent = projecting ? lip : 0
              const edge = z + 7 + extent
              m.round(
                cx,
                y + 0.44,
                z + 6.92 + extent / 2,
                pitch + 0.14,
                1.04,
                0.67 + extent,
                projecting ? accent : '#d8b797',
              )
              m.round(cx, y + 0.94, edge, pitch + 0.16, 0.21, 0.73, '#f0ddc4')
              const seed = j * 29 + f * 13 + id * 17
              if (projecting && seed % 5 < 2) flowers(m, cx, y + 1.13, edge + 0.04, 0, pitch * 0.74, accent)
              else if (seed % 8 === 0) balconyCloth(m, cx + pitch * 0.11, y + 1.16, edge, seed)
              else if (top && !projecting && j % 2 === 0)
                awning(m, cx, y + 3.19, edge, 0, pitch * 0.86, accent)
            }
            continue
          }
          if (lattice) {
            if (top || !f) screen(m, cx, z + 6.91, y + 0.15, pitch - (top ? 0.7 : 0.38), 2.62)
            else {
              m.box(cx, y + 0.5, z + 6.91, pitch - 0.33, 0.94, 0.16, '#dddcd9')
              m.box(cx, y + 1, z + 6.91, pitch - 0.31, 0.07, 0.23, '#a7a298')
            }
          } else if (f) {
            m.box(cx, y + 0.52, z + 6.95, pitch - 0.52, 0.83, 0.11, '#dbd2c9')
            m.box(cx, y + 1.08, z + 6.99, pitch - 0.45, 0.065, 0.08, steel)
            for (const dx of [-0.9, 0, 0.9]) m.box(cx + dx, y + 0.62, z + 7, 0.045, 0.94, 0.06, steel)
          }
          if (f > 0) {
            const fx = cx + (j % 2 ? 1 : -1) * (pitch / 2 - 0.72),
              fy = y + (lattice ? 1.5 : 1.33),
              fz = front + 0.23
            if (m.finishMaps?.residence) {
              const side = j % 2 ? 1 : -1
              const thickness = lattice ? (top ? 0.74 : 0.38) : 0.24
              m.finishMaps.residence
                .position(cx + side * (pitch - thickness) * 0.5, front + inset * 0.5, -side * pi * 0.5, [
                  cx,
                  y,
                  z + 7,
                  (pitch - thickness) / 2,
                ])
                .ac(0, fy, 0.267)
              continue
            }
            m.box(fx, fy - 0.28, fz - 0.04, 0.86, 0.073, 0.51, steel)
            m.box(fx, fy, fz, 0.79, 0.49, 0.36, '#e4dfd6')
            m.disk(fx - 0.095, fy, fz + 0.19, 0.18, '#656874')
            m.disk(fx - 0.095, fy, fz + 0.21, 0.048, '#c1bbb2')
          }
        }
        if (lattice && !top) m.box(x, y + level - 0.03, z + 7.13, w + 0.32, 0.26, 0.23, trim)
      }
    if (lattice)
      for (const s of [-1, 1]) {
        m.box(x + s * (w / 4 + 1.47), level, z + 7.46, w / 2 - 2.66, 0.12, 0.13, '#bb863d')
        for (let i = 3.6; i < w / 2; i += pitch)
          m.box(x + s * i, level - 0.09, z + 7.26, 0.075, 0.08, 0.62, steel)
      }
    m.box(x, 1.56, z + 6.99, 4.55, 3.12, 0.24, body)
    const slate = terrace || id === 12 || id === 14
    roof(m, x, z, w - cut * 2, h, body, lakeside, slate)
    if (m.soft) {
      stairBay(m, id, x, z, lakeside ? w / 5 - 3.14 : pitch, h, level)
      const rear = z - 7
      if (id === 14) {
        for (const i of [-2, 0, 2, 4]) {
          const u = x + pitch * i
          awning(m, u, 3.11, rear - 0.22, pi, pitch * 0.83, '#33757b')
          flowers(m, u, level * (i === 0 ? 2 : 3) + 0.71, rear - 0.37, pi, pitch * 0.75, '#b8543c')
        }
      }
      for (const y of [0.48, level, lower - 0.39])
        m.round(x, y, rear, w + 0.45, y < 1 ? 0.94 : 0.44, 0.96, y < 1 ? '#d9af8e' : '#e8ceb1')
      for (let j = 0; j <= bays; j++) {
        if (j !== 0 && j !== bays && Math.min(j, bays - j) % 3 !== 0) continue
        const u = x - w / 2 + j * pitch
        m.round(u, lower / 2, rear + 0.07, 0.86, lower, 0.96, '#f7c691')
      }
    }
    entry(m, x, z + 7, 0, id, 4)
  }
}
