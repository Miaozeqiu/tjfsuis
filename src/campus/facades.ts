import { illuminated } from './lighting'
import type { Prop } from './maps'
import { paint } from './paint'

// At campus scale a bay can be only twelve pixels wide. Build the individual
// elevations before projecting the side walls and placing the canopies.
const outline = '#482c36',
  rust = '#8b4040',
  red = '#b95741',
  limestone = '#ffdfac',
  cream = '#fff1c9',
  tan = '#d69d71',
  brown = '#925849'
const glass = '#283a53',
  steel = '#608999'
const masonry = [red, '#a84b40', '#c36a49', '#ba553c']
export function facade(prop: Prop, night: boolean) {
  const { kind, name, entrance } = prop
  const yifu = kind === 'yifu',
    dorm = kind === 'dorm',
    gym = kind === 'gym'
  const library = kind === 'library'
  const cafe = kind === 'cafe'
  const side = entrance?.facing === 'east' || entrance?.facing === 'west'
  const east = entrance?.facing === 'east'
  const w = prop.width * 16,
    m = w / 2
  const archive = prop.campus === 'machangdao' && library
  const westBlock = prop.campus === 'machangdao' && kind === 'hall'
  const h = westBlock
    ? name === '19 号楼'
      ? 68
      : name === '留学生公寓'
        ? 81
        : 91
    : archive
      ? name.includes('A')
        ? 103
        : 89
      : yifu
        ? 204
        : dorm
          ? 99
          : gym
            ? 138
            : cafe
              ? 91
              : library
                ? 118
                : 126
  const p = paint(w, h, prop.x * 41 + prop.y)
  const { box, oval, random } = p
  function ledge(x: number, y: number, len: number, size = 5) {
    box(x, y, len, size + 2, outline)
    box(x + 1, y + 1, len - 2, size - 1, tan)
    box(x + 1, y + 1, len - 2, 1, cream)
    box(x + 2, y + size - 1, len - 4, 1, limestone)
    if (size > 4) for (let a = x + 3; a < x + len - 3; a += 6) box(a, y + size, 2, 2, brown)
  }
  function pillar(x: number, y: number, tall: number, b = 5) {
    box(x, y, b, tall, brown)
    box(x, y, b - 1, tall, tan)
    box(x, y, b - 2, tall, limestone)
    box(x, y, 1, tall, cream)
    for (const v of [y, y + tall - 4]) ledge(x - 1, v, b + 2, 3)
  }
  function wall(x: number, y: number, u: number, v: number, c: string) {
    box(x, y, u, v, outline)
    box(x + 1, y + 1, u - 2, v - 2, c)
    for (let j = y + 3; j < y + v - 2; j += 3)
      for (let i = x + 2 + random(6); i < x + u - 6; i += 6 + random(7))
        box(i, j, 2 + random(4), 1, random(2) ? '#fed57236' : '#64243a40')
    box(x + 1, y + 1, 2, v - 3, '#ffb46d66')
    box(x + u - 4, y + 1, 3, v - 2, '#531e365e')
  }
  function window(x: number, y: number, u: number, v: number, trim = true) {
    const lit = night && random(5) > 1
    const sky = lit ? illuminated('#fff5ac') : ['#84b5ba', '#94c3c0', '#6298a9'][random(3)]
    box(x - 1, y - 1, u + 2, v + 2, trim ? tan : rust)
    box(x, y, u, v, outline)
    box(x + 1, y + 1, u - 2, v - 2, lit ? illuminated('#ffac4d') : glass)
    box(x + 1, y + 1, u - 2, Math.max(2, Math.floor(v / 2)), lit ? illuminated('#ffdc7b') : steel)
    box(x + 1, y + 1, 1, v - 3, sky)
    box(x + 1, y + 2, u - 3, 1, sky)
    if (v > 8) box(x + 1, y + 4, u - 2, 1, outline)
    if (u >= 6) box(x + (u >> 1), y, 1, v, trim ? limestone : brown)
    if (random(9) === 0) box(x + 1, y + 1, u - 2, 2, '#e3c09a')
    if (trim) box(x - 1, y + v, u + 2, 1, limestone)
  }
  function deck(x: number, y: number, u: number, v: number, c = '#ad8170') {
    wall(x + 2, y, u - 4, v, c)
    for (let j = 4; j < v - 2; j += 4) box(x + 3, y + j, u - 6, 1, '#66383c6b')
    for (let i = x + 8; i < x + u - 8; i += 10) box(i, y + 1, 1, v - 1, '#fff6be4d')
    box(x + 3, y + 1, u - 6, 2, limestone)
    box(x + 3, y + 2, 2, v - 3, cream)
    ledge(x, y + v - 3, u)
  }
  function gable(cx: number, y: number, r: number) {
    for (let d = -r; d <= r; d++) {
      const rise = Math.floor((r - Math.abs(d)) * 0.35)
      box(cx + d, y - rise, 1, rise + 3, outline)
      box(cx + d, y - rise + 1, 1, rise + 1, limestone)
      if (rise > 4) box(cx + d, y - rise + 4, 1, rise - 3, rust)
    }
    oval(cx, y - 3, 5, 5, tan)
    oval(cx, y - 3, 4, 4, cream)
    oval(cx, y - 3, 3, 3, glass)
    box(cx, y - 5, 1, 5, tan)
    box(cx - 2, y - 3, 5, 1, tan)
  }
  function rows(x: number, y: number, u: number, cols: number, floors: number, pitch: number, trim = true) {
    const dim = Math.min(10, Math.floor(u / cols) - 5)
    for (let j = 0; j < floors; j++) {
      const top = y + j * pitch
      for (let i = 0; i < cols; i++)
        window(x + Math.floor(((i + 0.5) * u) / cols - dim / 2), top, dim, pitch - 5, trim)
    }
  }
  // Receding side of a wing. Every source column has an integer offset.
  function flank(x: number, bottom: number, run: number, height: number, d: number, front = false) {
    for (let i = 0; i < run; i++) {
      const col = x + i * d,
        base = bottom - Math.round(i * 0.82)
      const top = base - height
      box(col, top, 1, height, outline)
      box(col, top + 1, 1, height - 2, i === run - 1 ? outline : d > 0 ? '#783542' : '#99483e')
      box(col, top + 1, 1, 3, tan)
      box(col, top + 6, 1, 2, brown)
      box(col, base - 7, 1, 5, brown)
      for (let v = base - 12; v > top + 12; v -= 16) {
        if (i % 9 < 5) {
          box(col, v - 7, 1, 9, outline)
          box(col, v - 6, 1, 6, night ? illuminated('#da9144') : i % 9 === 1 ? steel : glass)
          box(col, v + 1, 1, 1, tan)
        }
        if (i % 9 === 7) box(col, v - 10, 1, 16, brown)
      }
      if (front && i >= 5 && i < Math.min(24, run - 4)) {
        box(col, base - 29, 1, 28, outline)
        if (i % 6) box(col, base - 20, 1, 18, night ? illuminated('#ffcb70') : steel)
        box(col, base - 30, 1, 4, limestone)
        box(col, base - 4, 1, 2, cream)
      }
    }
  }
  function entranceHall(cx: number, bottom: number, span: number) {
    const x = cx - span / 2
    box(x, bottom - 36, span, 35, outline)
    for (let i = x + 7; i < x + span - 8; i += 8) {
      window(i, bottom - 26, 7, 19, false)
      box(i + 4, bottom - 15, 1, 3, cream)
    }
    for (const i of [x, x + span - 6]) pillar(i, bottom - 32, 29, 6)
    ledge(x - 3, bottom - 36, span + 6)
    for (let i = 0; i < 3; i++) {
      box(x - i * 2, bottom - 6 + i * 2, span + i * 4, 2, brown)
      box(x - i * 2, bottom - 6 + i * 2, span + i * 4, 1, limestone)
    }
  }
  function crown(x: number, y: number, u: number) {
    ledge(x, y + 14, u)
    for (let j = 0; j < 3; j++) box(x + 1, y + 20 + j, u - 2, 1, '#55203555')
    rows(x + 2, y + 2, u - 4, Math.max(3, Math.floor(u / 13)), 1, 14)
    ledge(x - 1, y - 5, u + 2)
  }
  if (westBlock) {
    const short = name === '19 号楼',
      dormitory = name === '留学生公寓',
      expert = name === '专家公寓'
    const top = h - (short ? 40 : 58)
    const recess = side ? 22 : 0
    if (side) {
      for (let j = 0; j < recess; j++) {
        const y = top - Math.floor(0.82 * j)
        box(recess - j, y, 3, h - top, outline)
        box(recess - j, y + 1, 2, h - top - 2, rust)
        for (let i = 0; i < (short ? 2 : 3); i++) {
          if (j % 7 >= 4) continue
          box(recess - j, y + 5 + i * 16, 1, 10, glass)
          box(recess - j, y + 6 + i * 16, 1, 4, night ? illuminated('#ffd885') : steel)
        }
        if (j > 4 && j < 18) box(recess - j, h - 28 - j * 0.82, 1, 27, j % 6 === 0 ? outline : steel)
        box(recess - j, h - 30 - j * 0.82, 1, 3, limestone)
      }
    }
    wall(recess + 1, top, w - recess - 2, h - top, dormitory ? '#a45c3f' : '#b85a43')
    const cols = short ? 4 : dormitory ? 6 : 11
    rows(recess + 2, top + 5, w - recess - 5, cols, short ? 2 : 3, 17)
    for (let j = 1; j < (short ? 2 : 3); j++) ledge(recess, h - 4 - j * 17, w - recess, 2)
    if (dormitory) {
      for (let j = 0; j < 24; j++) {
        const a = 13 + Math.floor((24 - j) * 0.91),
          b = w - a - Math.floor((24 - j) * 0.84)
        box(a, j + 2, b, 1, outline)
        box(a + 1, j + 2, b - 2, 1, j % 5 === 1 ? '#845653' : '#a98065')
        box(a + 2, j + 2, 3, 1, tan)
      }
      ledge(recess, top - 1, w - recess, 4)
    } else {
      deck(recess, top - 18, w - recess, 18, '#ad8778')
      if (short) {
        deck(2, 1, 28, 15)
        for (let i = 0; i < 16; i++) box(2 + i, 14 + Math.floor(i * 0.76), 2, 3, brown)
      } else {
        if (expert) {
          wall(w - 34, top - 4, 32, h - top + 4, '#e2ab76')
          rows(w - 33, top + 1, 30, 2, 3, 18)
          for (let j = 0; j < 22; j++) {
            const a = Math.max(0, 12 - Math.floor(j * 0.62))
            box(w - 36 + a, j + 3, 36 - 2 * a, 1, outline)
            box(w - 35 + a, j + 3, 34 - 2 * a, 1, j % 4 === 1 ? rust : '#db6d43')
          }
          ledge(w - 36, top - 8, 36, 4)
        } else {
          wall(m - 43, 0, 34, 13, rust)
          ledge(m - 44, 0, 36, 3)
          for (let k = 0; k < 3; k++) box(m - 38, 6 + k * 2, 24, 1, outline)
        }
        entranceHall(m, h, expert ? 36 : 50)
      }
    }
  } else if (prop.campus === 'machangdao' && cafe) {
    if (name === '医务室') {
      // Low hipped roofs and two distinct eave heights as seen from the south.
      for (const [a, b, j, n] of [
        [0, 98, 19, 3],
        [98, 46, 38, 2],
      ]) {
        wall(a + 1, j, b - 2, h - j, '#ae775c')
        for (let k = 0; k < 19; k++) {
          const d = Math.floor((18 - k) * 0.81)
          box(a + d, j - 17 + k, b - 2 * d, 1, outline)
          box(a + d + 1, j - 17 + k, b - 2 * d - 2, 1, k % 4 === 0 ? '#be926b' : '#f0c687')
          box(a + d + 2, j - 17 + k, 2, 1, cream)
          box(a + b - d - 5, j - 17 + k, 4, 1, '#c49369')
        }
        for (let i = 0; i < (n === 3 ? 8 : 4); i++) {
          const u = a + 3 + i * (n === 3 ? 12 : 11)
          box(u - 2, j + 3, 2, h - j - 6, brown)
          for (let r = 0; r < n; r++) {
            const y = h - 18 - 19 * r
            box(u, y - 3, 9, 17, tan)
            window(u + 1, y, 7, 12)
            if ((r * 2 + i) % 4 === 1) {
              box(u + 5, y + 8, 7, 5, outline)
              box(u + 5, y + 8, 6, 4, cream)
              box(u + 6, y + 9, 2, 2, brown)
            }
          }
        }
        ledge(a, j, b, 4)
      }
      entranceHall(m, h, 28)
      box(m - 8, h - 55, 17, 16, brown)
      box(m - 7, h - 54, 15, 14, cream)
      box(m - 5, h - 49, 11, 4, red)
      box(m - 2, h - 52, 5, 10, red)
    } else if (name === '学生食堂') {
      wall(2, 26, w - 4, h - 26, red)
      deck(0, 8, w, 19, '#ac8c75')
      for (let i = 0; i < 3; i++) {
        const u = m + 48 * (i - 1)
        wall(u - 10, 10, 21, 9, limestone)
        for (let k = 0; k < 3; k++) box(u - 8, 12 + k * 2, 17, 1, brown)
      }
      wall(w - 37, 0, 24, 21, '#785856')
      window(w - 34, 3, 18, 15)
      ledge(w - 38, 0, 26, 3)
      for (let j = 0; j < 9; j++) {
        const x = 5 + j * 19
        for (let k = 0; k < 3; k++) {
          if (k === 0) oval(x + 6, 36, 7, 4, cream)
          window(x, 36 + k * 19, 13, 13)
        }
        box(x - 3, 30, 2, 60, tan)
      }
      for (let j = 0; j < 3; j++) ledge(0, 29 + j * 19, w, 3)
    } else if (prop.section === 'annex') {
      wall(1, 30, w - 2, 61, '#b6563c')
      deck(0, 2, w, 30, '#a07968')
      for (let i = 0; i < 3; i++) {
        ledge(0, 32 + 18 * i, w, 3)
        rows(2, 38 + 18 * i, w - 4, 3, 1, 15)
      }
    } else {
      wall(2, 31, w - 4, 60, red)
      // Curved metal roof above the assembly hall.
      for (let j = 0; j < 31; j++) {
        const a = Math.floor(8 * (1 - Math.sqrt(1 - ((j - 30) / 30) ** 2)))
        box(a + 1, j + 2, w - 2 * a - 2, 1, outline)
        box(
          a + 2,
          j + 2,
          w - 2 * a - 4,
          1,
          ['#896274', '#b5887c', '#d7ac88', '#b9927c', '#977077'][Math.floor(j / 7)],
        )
      }
      for (let x = 9; x < w - 4; x += 11) {
        box(x, 2, 2, 29, '#4d38466b')
        box(x + 2, 4, 1, 27, '#ffe2977b')
      }
      ledge(0, 30, w)
      for (let i = 0; i < 12; i++) {
        const a = i * 17 + 4
        window(a + 1, 40, 11, 18)
        window(a + 1, 67, 11, 15)
        box(a - 2, 36, 2, 53, brown)
        box(a - 2, 37, 1, 52, tan)
      }
      ledge(0, 59, w, 3)
      const u = (entrance!.x - prop.x) * 16 + m
      entranceHall(u, h, 59)
      for (const s of [-1, 1]) {
        const a = u + s * 45
        wall(a - 8, h - 25, 16, 21, brown)
        box(a - 7, h - 24, 14, 4, '#275049')
        for (let j = -1; j < 2; j++) box(a + j * 4 - 2, h - 18, 3, 11, [tan, steel, red][j + 1])
      }
    }
  } else if (archive) {
    // M10 and M19. The approach is on the north, so the visible rear
    // elevation has no duplicate door facing the running track.
    if (name.includes('A')) {
      wall(2, 24, w - 4, h - 25, '#a06346')
      for (let j = 0; j < 5; j++) box(3, h - 16 + 3 * j, w - 6, 3, '#c5a989')
      deck(0, 10, w, 15, '#af8774')
      wall(9, 2, 32, 14, '#cb9973')
      ledge(8, 0, 34, 3)
      for (let j = 0; j < 4; j++) box(15, 7 + j * 2, 18, 1, brown)
      for (let i = 3; i < w - 9; i += 13) box(i, 22, 8, 2, tan)
      rows(4, 28, w - 8, 7, 6, 10, false)
      ledge(1, 85, w - 2, 3)
      rows(4, 91, w - 8, 7, 1, 12)
      oval(w - 11, 30, 5, 5, cream)
      oval(w - 11, 30, 4, 4, '#3b5490')
      p.title(w - 11, 30, '10', cream, 6)
    } else {
      const zinc = (x: number, y: number, span: number, d: number) => {
        box(x, y, span, d, outline)
        box(x + 1, y + 1, span - 2, d - 2, '#8a8990')
        for (let i = 3; i < span - 1; i += 4) box(x + i, y + 1, 1, d - 2, '#b6b8ad')
        box(x, y + 2, span, 1, cream)
        box(x, y + d - 2, span, 1, tan)
      }
      wall(36, 20, w - 72, 60, '#b36b48')
      zinc(33, 8, w - 66, 16)
      for (let i = 40; i < w - 40; i += 15) box(i, 24, 3, 54, brown)
      rows(40, 30, w - 80, 13, 3, 16)
      ledge(36, 75, w - 72, 3)
      for (const x of [1, w - 45]) {
        wall(x, 26, 44, 62, '#aa6341')
        zinc(x - 1, 1, 46, 30)
        rows(x + 3, 37, 38, 3, 3, 16)
        for (const dx of [0, 41]) pillar(x + dx, 30, 56, 3)
        ledge(x - 1, 29, 46, 3)
        for (let i = -21; i <= 21; i++) box(x + 22 + i, 32, 1, 1, '#dfaf7f')
      }
    }
  } else if (yifu) {
    // M15. A recessed centre between two lower projecting wings.
    wall(40, 23, w - 80, h - 45, '#9e4640')
    deck(38, 16, w - 76, 10)
    for (const x of [45, w - 113]) rows(x, 44, 68, 5, 10, 13, false)
    for (let i = 0; i < 6; i++) for (const x of [43 + i * 13, w - 111 + i * 13]) pillar(x, 42, 129, 3)
    crown(39, 27, w - 78)
    for (let i = -3; i <= 3; i++) pillar(m + i * 12 - 2, 42, 120, 4)
    rows(m - 36, 44, 72, 6, 10, 13)
    // Two pediments above the long upper colonnade, then a pair of
    // projecting wings either side of the lower entrance (M15).
    for (const side of [-1, 1]) {
      const cx = m + side * 56
      wall(cx - 27, 12, 54, 13, rust)
      ledge(cx - 28, 21, 56)
      gable(cx, 13, 24)
    }
    for (let j = 0; j < 12; j++) {
      const x = 40 + j * 19.7
      pillar(Math.round(x), 24, 19, 4)
    }
    for (const x of [1, w - 68]) {
      const left = x === 1
      const mid = x + 33
      flank(left ? x + 66 : x, h, 32, 109, left ? 1 : -1)
      wall(x, 93, 67, 111, '#b25540')
      // A short pitched roof, ridge cap, and triangular gable.
      for (let k = 0; k < 22; k++) {
        const d = left ? k : -k
        for (let u = -32; u <= 32; u++) {
          const y = 91 - k - Math.floor((32 - Math.abs(u)) * 0.36)
          box(mid + d + u, y, 1, 3, u === 0 ? tan : k % 4 ? (u < 0 ? '#cb563d' : '#8e343a') : '#752e3a')
        }
      }
      gable(mid, 92, 33)
      wall(x, 160, 67, 44, '#ce9f7b')
      for (let y = 165; y < 202; y += 4) box(x + 1, y, 65, 1, '#8c63555d')
      rows(x + 3, 166, 61, 4, 2, 16)
      for (const j of [98, 116, 133]) window(mid - 17, j, 34, 15)
      box(mid - 28, 97, 56, 62, '#351d3444')
      for (let j = 0; j < 4; j++) pillar(x + 8 + j * 15, 97, 63, 5)
      for (const a of [x + 1, x + 60]) {
        pillar(a, 94, 107, 6)
        for (let j = 0; j < 23; j++) box(a, 99 + j * 4, 5, 1, '#87565980')
      }
      for (let u = x + 7; u < x + 61; u += 4) box(u, 151, 2, 8, limestone)
      box(x + 4, 150, 59, 2, cream)
      ledge(x - 1, 158, 69)
      ledge(x, 200, 67, 3)
      entranceHall(mid, 204, 39)
    }
    // The doors of the centre lobby sit back from the projecting stair wings.
    wall(m - 52, 130, 104, 52, '#d8a273')
    deck(m - 54, 120, 108, 14, '#72949d')
    rows(m - 50, 141, 100, 8, 2, 18)
    entranceHall(m, h - 18, 68)
    for (let i = 0; i < 5; i++) {
      box(m - 36 - i * 2, h - 18 + i * 2, 72 + 4 * i, 2, brown)
      box(m - 36 - i * 2, h - 18 + i * 2, 72 + 4 * i, 1, limestone)
    }
  } else if (gym) {
    // M17: curved end wall, oculus and stone porch. Show the west
    // return and its secondary doorway from the lane beside Yifu.
    const front = 26,
      span = w - front,
      mid = front + span / 2,
      r = span / 2 - 2
    flank(front, h, 26, 90, -1, true)
    for (let x = -r; x <= r; x++) {
      const rise = Math.round(47 * Math.sqrt(1 - (x / r) ** 2))
      const top = 49 - rise
      box(mid + x, top, 1, h - top, outline)
      box(mid + x, top + 1, 1, 66 - top, '#be5c47')
      box(mid + x, top + 1, 1, 4, limestone)
      box(mid + x, top + 1, 1, 1, cream)
      box(mid + x, top + 5, 1, 2, '#863d39')
      if (x % 6 === 0) box(mid + x, top + 7, 1, 3, '#f1855466')
    }
    wall(front, 65, span, 73, '#9e453e')
    for (const x of [front + 2, w - 31]) {
      wall(x, 46, 29, 83, rust)
      p.oval(x + 14, 64, 10, 10, limestone)
      p.oval(x + 14, 64, 8, 8, glass)
      box(x + 14, 56, 1, 10, cream)
      box(x + 6, 61, 17, 1, tan)
      ledge(x - 1, 44, 31)
    }
    for (const [j, text] of ['天津外国语大学', '体 育 馆'].entries()) {
      p.title(mid, 20 + j * 12, text, brown, 10)
      p.title(mid, 19 + j * 12, text, '#ffdf85', 10)
    }
    wall(mid - 20, 46, 40, 31, rust)
    for (const x of [mid - 19, mid + 14]) pillar(x, 46, 30, 5)
    for (const [r, col] of [
      [14, outline],
      [13, limestone],
      [11, brown],
      [10, rust],
      [7, cream],
      [6, glass],
    ] as const)
      p.oval(mid, 51, r, r, col)
    box(mid - 5, 51, 11, 1, tan)
    box(mid, 46, 1, 11, tan)
    for (let i = 0; i < 8; i++) window(front + 8 + i * 17, 83, 14, 46)
    for (let i = 0; i < 9; i++) pillar(front + 3 + 17 * i, 78, 54)
    for (let i = 0; i < 3; i++) ledge(front + 4 - i * 2, 72 + i * 3, span - 8 + i * 4, 3)
    for (let i = front + 5; i < w - 5; i += 4) box(i, 67, 2, 5, cream)
    box(front + 4, 66, span - 8, 2, limestone)
    entranceHall(mid, h, 51)
    for (const side of [-1, 1])
      for (let j = 0; j < 5; j++) {
        const x = mid + side * (33 + 8 * j)
        p.oval(x, h - 4, 5, 4, '#305034')
        p.oval(x - 1, h - 6, 4, 3, '#547d38')
        box(x - 3, h - 8, 4, 1, '#acc551')
      }
  } else {
    const run = side ? (w > 160 ? 46 : 32) : 0
    const start = side && !east ? run : 0
    const u = w - run
    const floors = dorm ? 6 : cafe ? 3 : library ? 5 : 6
    const pitch = dorm ? 11 : cafe ? 16 : 14
    const top = h - 7 - floors * pitch
    const cols = Math.max(3, Math.floor((u - 4) / (dorm ? 15 : 13)))
    const plaster = library || name === '医务室'
    if (side) flank(east ? w - run - 1 : run, h, run, h - top + 1, east ? 1 : -1, true)
    wall(start + 1, top, u - 2, h - top, dorm ? '#edcaa2' : plaster ? '#d6a776' : masonry[prop.x % 4])
    deck(
      start,
      top - (side ? Math.ceil(run * 0.82) : 13),
      u,
      side ? Math.ceil(run * 0.82) : 13,
      dorm ? '#887475' : '#96624d',
    )
    if (side) {
      for (let i = 0; i < run; i++) {
        const x = east ? w - run + i : run - 1 - i
        box(x, top - Math.ceil(run * 0.82), 1, Math.ceil(run * 0.82) - Math.ceil(i * 0.82), '#89523f')
        box(x, top - Math.ceil(run * 0.82), 1, 2, tan)
      }
    }
    if (side && !dorm) {
      // Set-back roof plant and the short returns of the teaching wings.
      const wing = Math.floor(u * 0.4)
      const a = east ? start + 4 : start + u - wing - 4
      wall(a, top - 27, wing, 25, rust)
      rows(a, top - 21, wing, Math.max(2, Math.floor(wing / 14)), 1, 14)
      deck(a - 1, top - 35, wing + 2, 8)
      ledge(a - 1, top - 6, wing + 2)
      const dx = east ? 1 : -1
      const corner = east ? w - run : run
      for (let i = 0; i < run; i++) {
        const y = h - Math.floor(i * 0.82)
        const x = corner + dx * i
        if (i > 3 && i < 24) {
          box(x, y - 32, 1, 3, outline)
          box(x, y - 36, 1, 5, '#65858b')
          box(x, y - 37, 1, 1, limestone)
          if (i % 5 === 0) box(x, y - 36, 1, 5, '#afd1c9')
        }
      }
    }
    if (dorm) {
      // White balcony lattice framing brick recesses and alternating stairwells.
      const bay = (u - 8) / cols
      wall(start + 3, top + 3, u - 6, h - top - 10, '#a55243')
      for (let j = 0; j < floors; j++) {
        const y = top + 4 + j * pitch
        for (let i = 0; i < cols; i++) {
          const a = start + 4 + Math.floor(i * bay)
          window(a + 3, y + 1, 8, 7, false)
          box(a, y, 2, pitch, limestone)
          box(a, y + 9, bay, 2, tan)
          box(a, y + 9, bay, 1, cream)
          if (!random(4)) box(a + 4, y + 7, 6, 2, ['#a3cabc', '#e8ae54', '#f0846c'][random(3)])
        }
      }
      const shaft = prop.x % 2 ? start + 3 : start + u - 19
      wall(shaft, top - 6, 16, h - top + 5, rust)
      for (let j = 0; j < floors; j++) window(shaft + 4, top + 4 + j * pitch, 8, 7)
      ledge(shaft - 1, top - 7, 18, 3)
    } else {
      rows(start + 3, top + 6, u - 6, cols, floors, pitch, !library)
      for (let i = 0; i <= cols; i += 3) pillar(start + 2 + ((u - 9) * i) / cols, top + 3, h - top - 8, 4)
      if (library) {
        for (let i = start + 5; i < start + u - 7; i += 12) window(i, top + 7, 8, 34, false)
        ledge(start, top + 42, u)
      }
      if (cafe) {
        for (let j = 0; j < 9; j++) box(start + 1, top - 21 + j, u - 2, 1, j % 3 === 0 ? rust : '#de7948')
        for (let i = start + 3; i < start + u - 6; i += 6)
          box(i, h - 30, 6, 8, i % 12 < 6 ? '#df5839' : cream)
      }
      if (name === '三号教学楼') {
        for (let i = start + 1; i < start + u - 6; i += 11) box(i, top - 21, 3, 18, limestone)
        ledge(start, top - 24, u, 4)
      }
    }
    if (entrance?.facing === 'south') entranceHall(m, h, dorm ? 30 : 44)
    if (entrance?.facing === 'north') {
      // A rear elevation has no south porch or signboard.
      ledge(start, h - 10, u)
      for (const x of [start + 4, start + u - 7]) {
        box(x, top, 3, h - top - 2, brown)
        box(x, top, 1, h - top - 2, limestone)
      }
    }
  }
  return p.canvas
}
