import { illuminated } from './lighting'
import { paint, type Pen } from './paint'
import { pixelAvenue } from './perimeter'
import type { MapSeason } from '../gameContent'

// Small paired gatehouses leave the centre of the approach visible.
// On the diagonal, offset the two footprints along its perpendicular.
export function pairedGate(name: string, night: boolean) {
  const p = paint(112, 156, 184)
  const { box, oval, line } = p
  const ink = '#402639',
    cream = '#fff2cc'
  const diagonal = name === '新北门'
  for (const side of [-1, 1]) {
    const x = 56 + side * (diagonal ? 15 : 0),
      y = 84 + side * 48
    oval(x + 2, y + 6, 27, 10, '#32253b4d')
    box(x - 20, y - 20, 40, 29, ink)
    box(x - 19, y - 18, 38, 25, '#aa5240')
    for (let j = 0; j < 5; j++) {
      box(x - 19, y - 16 + j * 5, 38, 1, '#cf7951')
      for (let k = 0; k < 4; k++) box(x - 17 + (j % 2) * 3 + 9 * k, y - 15 + j * 5, 1, 4, '#853739')
    }
    box(x - 20, y + 3, 40, 4, '#79554d')
    box(x - 20, y + 2, 40, 2, '#dec291')
    for (const s of [-1, 1]) box(x + s * 18 - 1, y - 20, 3, 22, cream)
    const glass = (a: number, b: number, w: number, h: number) => {
      box(a - 1, b - 1, w + 2, h + 2, ink)
      box(a, b, w, h, night ? illuminated('#f39e40') : '#3e6682')
      box(a, b, w, 3, night ? illuminated('#fff59d') : '#8dc0c7')
      box(a + Math.floor(w / 2), b, 1, h, cream)
      box(a, b + 4, w, 1, cream)
      box(a - 2, b + h, w + 4, 2, cream)
    }
    if (side === -1) {
      glass(x - 15, y - 14, 16, 12)
      box(x + 4, y - 16, 12, 24, ink)
      glass(x + 6, y - 14, 8, 12)
      box(x + 6, y + 1, 8, 4, '#865446')
      box(x + 6, y + 1, 1, 2, '#e4b467')
    } else {
      box(x - 17, y - 16, 34, 16, ink)
      box(x - 16, y - 15, 32, 14, '#f6c46c')
      box(x - 15, y - 14, 30, 12, '#793032')
      p.title(x, y - 7, name, '#ffe7a2', 9)
    }
    box(x - 23, y - 22, 46, 4, ink)
    box(x - 22, y - 21, 44, 2, cream)
    for (let i = 0; i <= 11; i++) {
      const r = 22 - i
      box(x - r - 1, y - 23 - i, r * 2 + 2, 1, ink)
      box(x - r, y - 23 - i, r * 2, 1, i % 3 === 0 ? '#9a3934' : '#d35339')
      box(x - r, y - 23 - i, 4, 1, '#fa9651')
      box(x + r - 5, y - 23 - i, 4, 1, '#812a37')
      for (let j = 1; j < r; j += 5) box(x + j - 6, y - 23 - i, 1, 1, '#f28447')
    }
    box(x - 12, y - 36, 24, 3, ink)
    box(x - 11, y - 35, 22, 1, '#fcad70')
    for (const k of [-1, 1]) {
      const a = 56 + side * (diagonal ? 8 : 0) + k * 11,
        b = 84 + side * 21 - (diagonal ? k * 4 : 0)
      box(a - 2, b - 7, 5, 10, ink)
      box(a - 1, b - 6, 3, 7, '#566477')
      box(a - 1, b - 4, 3, 2, '#ffe396')
      if (k === -1) {
        box(a - 3, b - 14, 7, 8, ink)
        oval(a, b - 11, 2, 2, side < 0 ? '#6fe19c' : '#ff6860')
        line(a - 2, b - 13, a + 2, b - 13, cream)
      }
    }
  }
  return p.canvas
}

// Match the breaks at the three pairs of gatehouses. The northern
// property line runs diagonally behind the fourteenth residence.
export function boundaryPosts(p: Pen) {
  const parts = [
    [
      [4, 25],
      [62, 4],
      [72.55, 5.5],
    ],
    [
      [74.4, 11.5],
      [80, 10],
      [88, 24],
      [97, 46],
    ],
    [
      [98.5, 52.5],
      [102, 54],
      [105, 77],
      [107, 126],
      [102.5, 127.5],
    ],
    [
      [102.5, 133.5],
      [107, 135],
      [110.6, 155],
      [110.6, 187],
      [96, 187],
      [96, 192],
    ],
  ]
  const { box, line } = p
  for (const points of parts) {
    for (let k = 1; k < points.length; k++) {
      const x = 16 * points[k - 1][0],
        y = 16 * points[k - 1][1]
      const dx = 16 * points[k][0] - x,
        dy = 16 * points[k][1] - y
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 47))
      const front = Math.abs(dx) > Math.abs(dy)
      const ink = '#563e40'
      for (const offset of [1, 2, 3])
        line(x + offset, y + offset * 1.5, x + dx + offset, y + dy + offset * 1.5, '#48252f50')
      for (let i = 0; i < n; i++) {
        const a = x + (dx * i) / n,
          b = y + (dy * i) / n
        const u = x + (dx * (i + 1)) / n,
          v = y + (dy * (i + 1)) / n
        for (let j = 0; j < 11; j++) {
          const t = j / 11
          if (front) {
            const px = a + t * (u - a),
              py = b + t * (v - b)
            box(px, py - 13, 1, 13, '#3f3d40')
            box(px, py - 13, 1, 2, '#ba9161')
          } else {
            box(a + t * (u - a) - 1, b + t * (v - b) - 8, 3, 3, '#52463d')
          }
        }
        for (const t of [0, -2, -9]) {
          line(a, b + t, u, v + t, ink)
          line(a, b + t - 1, u, v + t - 1, t === -9 ? '#976049' : '#b16d49')
          if (!front) line(a - 1, b + t - 1, u - 1, v + t - 1, '#af7757')
        }
        box(a - 3, b - 14, 6, 17, ink)
        box(a - 2, b - 13, 4, 14, '#b46745')
        box(a - 2, b - 13, 2, 13, '#e4a464')
        box(a - 4, b - 16, 8, 4, '#6b4a42')
        box(a - 3, b - 15, 6, 2, '#fff0bf')
      }
    }
  }
}
export function eastStreet(p: Pen) {
  const { box, line } = p
  for (let i = 1; i < pixelAvenue.length; i++) {
    const [x, y] = pixelAvenue[i - 1],
      [a, b] = pixelAvenue[i]
    const n = Math.round(Math.hypot(a - x, b - y) * 0.64)
    for (let j = 0; j < n; j++) {
      const u = x + ((j + 0.24) / n) * (a - x),
        v = y + ((j + 0.24) / n) * (b - y)
      if ([5, 49, 130].some((q) => Math.abs(q - v) < 2)) continue
      for (const s of [-1, 1]) {
        const dx = 16 * u + 8 + 16 * s,
          dy = 16 * v
        for (const offset of [0, 1])
          line(dx + offset, dy, dx + offset + (12 * (a - x)) / (b - y), dy + 12, '#f2e5bb')
      }
    }
    for (const offset of [5, 9]) line(16 * x + offset, 16 * y + 8, 16 * a + offset, 16 * b + 8, '#f3c469')
  }
  for (const [x, y] of [
    [108, 130],
    [102, 49],
    [79, 6],
  ]) {
    for (let i = -3; i <= 3; i++) {
      const shift = y === 6 ? i * 2 : 0
      box(x * 16 - 8 + shift, y * 16 + 6 + i * 6, 16, 3, '#fff1c5')
    }
  }
}

export function xuefuStreet(p: Pen, season: MapSeason) {
  const { box, oval, random, line } = p
  const cx = 62 * 16 + 8
  const off = 111 * 16
  function sapling(x: number, y: number, color: number) {
    const green =
      season === 'winter'
        ? ['#578598', '#91bac6', '#e8f5f3']
        : season === 'fall' || color === 1
          ? ['#743542', '#c65737', '#fdaa46']
          : color === 2
            ? ['#4f722a', '#a5b731', '#f0db57']
            : ['#225837', '#4e962b', '#b0d847']
    oval(x + 2, y, 9, 4, '#3b363283')
    box(x - 1, y - 10, 3, 10, '#643f36')
    for (const [a, b, r] of [
      [0, -18, 7],
      [4, -11, 6],
      [-4, -11, 6],
      [0, -13, 6],
    ]) {
      oval(x + a, y + b, r, r, '#313133')
      oval(x + a, y + b - 1, r - 1, r - 1, green[0])
      oval(x + a - 1, y + b - 2, r - 2, r - 2, green[1])
      if (random(3)) box(x + a - 3, y + b - 5, 4, 2, green[2])
    }
  }
  for (const y of [198, 206]) {
    for (const delta of [1, 2, 3]) {
      for (let x = 11; x < p.canvas.width - 17; x += 30)
        if (x > off + 110 || x < off) {
          if (Math.abs(x - cx) > 26 && !(y === 198 && Math.abs(x - 904) < 34))
            box(x, 16 * y + delta * 16 - 1, 14, 2, '#ffecba')
        }
    }
    const s = y === 198 ? 1 : -1
    for (let k = 0; k < 12; k++) box(cx - 13, y * 16 + 3 + 5 * k, 27, 3, '#fff1ca')
    for (const dx of [36, 41]) box(cx + dx * s, y * 16 + 3, 2, 58, '#ffecbf')
    for (const dx of [85, 158, 231])
      for (let j = 0; j < 4; j++) {
        const a = cx + dx * s,
          b = y * 16 + j * 16 + 8
        for (const u of [1, -1]) for (const v of [1, -1]) line(a, b + v * 4, a + u * 9, b, '#ffecbf')
      }
  }
  for (let x = 22; x < off; x += 31)
    if (Math.abs(x - 904) > 51 && Math.abs(x - cx) > 19) sapling(x, 197 * 16 + 14, random(3))
  const v = 204 * 16
  box(cx - 8, v - 35, 16, 70, '#d2a376')
  oval(cx, v, 25, 24, '#d5a776')
  oval(cx, v, 17, 16, '#486931')
  oval(cx, v - 2, 14, 14, '#729d38')
  sapling(cx, v + 5, 0)
  for (let k = -11; k <= 9; k++) {
    const a = cx + 87 * k
    if (k && a > 0 && a < off - 41)
      for (let j = -1; j <= 1; j++) {
        for (const s of [-1, 1]) sapling(a + 11 * j + 9 * s, v + 16 * j + 8, Math.abs(k) % 3)
      }
  }
}
