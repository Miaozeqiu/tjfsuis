import { illuminated } from './lighting'
import { diningPlaza } from './boyuArt'
import { dining } from './dining'
import { restaurantArt } from './diningArt'
import { thirdFaces } from './thirdCollege'
import { edgeSprite } from './eastEdge'
import { pairedGate, eastStreet, xuefuStreet, boundaryPosts } from './sideGates'
import { northSprite } from './yardAngle'
import { westSprite } from './westWings'
import { yardSprite } from './yard'
import { tennisHall } from './tennis'
// Elevations and massing from https://bhws.tjfsu.edu.cn/xygk.jsp,
// gallery photos 1–6 and 9, and the aerial on p.5 of the college prospectus.
// All measurements in the drawings below are native sprite pixels.
import { apartment, dormLink } from './apartments'
import type { Campus, Prop } from './maps'
import type { MapSeason } from '../gameContent'
import { paint, type Pen } from './paint'
const ink = '#412c39',
  maroon = '#693039',
  wine = '#832f32',
  brick = '#9c4337',
  cream = '#fff4da',
  stone = '#eddbb7',
  sand = '#c7ab8a',
  brown = '#896453',
  blue = '#324858'
function kit(p: Pen, night: boolean) {
  const { box, oval, random } = p
  function wall(x: number, y: number, w: number, h: number, c = brick) {
    box(x, y, w, h, ink)
    box(x + 1, y + 1, w - 2, h - 2, c)
    for (let j = y + 2; j < y + h - 2; j += 3)
      for (let a = x + 2 + random(7); a < x + w - 6; a += 6 + random(7))
        box(a, j, 3 + random(3), 1, random(2) ? '#ffdf9526' : '#25163330')
    box(x + 1, y + 1, 1, h - 2, '#ffda8c60')
    box(x + w - 4, y + 1, 3, h - 2, '#37153455')
  }
  function cornice(x: number, y: number, w: number, teeth = false) {
    box(x, y, w, 5, ink)
    box(x + 1, y + 1, w - 2, 3, sand)
    box(x + 1, y + 1, w - 2, 1, cream)
    box(x + 1, y + 3, w - 2, 1, stone)
    if (teeth) for (let a = x + 2; a < x + w - 2; a += 5) box(a, y + 4, 2, 2, stone)
  }
  function pane(x: number, y: number, w: number, h: number, frame = stone) {
    const lit = night && random(4) > 0
    box(x - 1, y - 1, w + 2, h + 2, frame)
    box(x, y, w, h, ink)
    box(x + 1, y + 1, w - 2, h - 1, lit ? illuminated('#ffc96c') : blue)
    box(
      x + 1,
      y + 1,
      w - 2,
      Math.floor(h * 0.5),
      lit ? illuminated('#ffedac') : random(2) ? '#7193a6' : '#689098',
    )
    box(x + 1, y + 2, 1, h - 3, lit ? cream : '#b2c6bf')
    box(x + Math.floor(w / 2), y, 1, h, frame)
    if (h > 7) box(x, y + 3, w, 1, frame)
    box(x - 1, y + h, w + 2, 1, cream)
  }
  function row(x: number, y: number, w: number, cols: number, rows: number, pitch: number, trim = stone) {
    const size = Math.min(10, Math.floor(w / cols) - 5)
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        pane(Math.round(x + ((i + 0.5) * w) / cols - size / 2), y + j * pitch, size, pitch - 6, trim)
  }
  function arch(x: number, y: number, r: number, rows: number, pitch: number) {
    oval(x, y, r + 3, r + 3, brown)
    oval(x, y, r + 2, r + 2, cream)
    oval(x, y, r, r, ink)
    oval(x, y, r - 1, r - 1, night ? illuminated('#ffe385') : '#86abb2')
    box(x, y - r, 1, r, cream)
    box(x - 1, y - r - 4, 3, 4, cream)
    box(x - r - 2, y, 2 * r + 5, rows * pitch, sand)
    box(x - r - 1, y, 2 * r + 3, rows * pitch, cream)
    for (let j = 0; j < rows; j++) pane(x - r, y + j * pitch, 2 * r + 1, pitch - 3)
  }
  function base(x: number, y: number, w: number, h: number, n: number) {
    wall(x, y, w, h, stone)
    for (let a = y + 1; a < y + h - 1; a += 4) box(x + 1, a, w - 2, 1, sand)
    for (let i = 0; i < n; i++) arch(Math.round(x + ((i + 0.5) * w) / n), y + 10, 3, 1, Math.max(8, h - 12))
    cornice(x - 1, y - 2, w + 2)
    box(x, y + h - 3, w, 3, brown)
  }
  function gable(x: number, y: number, r: number) {
    for (let a = -r; a <= r; a++) {
      const h = Math.ceil((r - Math.abs(a)) * 0.41)
      box(x + a, y - h, 1, h + 2, ink)
      box(x + a, y - h + 1, 1, h + 1, cream)
      if (h > 4) box(x + a, y - h + 4, 1, h - 3, wine)
    }
    oval(x, y - 4, 5, 5, cream)
    oval(x, y - 4, 3, 3, blue)
    box(x, y - 6, 1, 5, sand)
  }
  function roof(x: number, y: number, w: number, h: number, c = '#b44432') {
    for (let j = 0; j < h; j++) {
      const d = h - j
      box(x + d, y + j, w - 2 * d, 1, ink)
      box(x + d + 1, y + j, w - 2 * d - 2, 1, c)
      if (j % 4 === 3) box(x + d + 1, y + j, w - 2 * d - 2, 1, '#70303b66')
      for (let i = x + d + 4; i < x + w - h; i += 5) box(i, y + j, 1, 1, '#ffbd6e5c')
      box(x + w - h, y + j, j, 1, '#60253688')
    }
    box(x + h, y, w - 2 * h, 1, '#ffac6e')
    cornice(x, y + h, w)
  }
  function porch(x: number, y: number, w: number) {
    wall(x, y, w, 26, '#52343a')
    for (let j = x + 7; j < x + w - 8; j += 8) pane(j, y + 6, 6, 16, brown)
    for (let i = 0; i < 4; i++) {
      const a = x + 1 + Math.round((i * (w - 7)) / 3)
      box(a, y, 5, 24, brown)
      box(a + 1, y, 3, 24, cream)
      box(a - 1, y + 20, 7, 4, stone)
    }
    cornice(x - 4, y - 4, w + 8)
    for (let i = 0; i < 4; i++) {
      box(x - 1 - i, y + 24 + 2 * i, w + 2 + i * 2, 2, brown)
      box(x - 1 - i, y + 24 + 2 * i, w + 2 + i * 2, 1, stone)
    }
  }
  return { wall, cornice, pane, row, arch, base, gable, roof, porch }
}

// Main building: a tall central slab, recessed colonnade and two long
// six-storey wings. Render the inward walls before the gabled end faces.
function mainHall(night: boolean) {
  const p = paint(336, 196, 71)
  const { box, oval } = p
  const { wall, cornice, row, arch, base, gable, porch } = kit(p, night)
  const m = 168
  wall(27, 21, 282, 141)
  row(34, 47, 93, 6, 6, 14)
  row(209, 47, 93, 6, 6, 14)
  for (const x of [31, 48, 64, 80, 96, 112, 126, 206, 221, 237, 253, 269, 285, 301]) {
    box(x, 43, 3, 92, '#772e32')
    box(x, 43, 1, 92, '#ca7150')
    box(x - 1, 44, 5, 3, stone)
  }
  base(27, 135, 282, 27, 16)
  // Recessed roof behind the balustrade and barrel-vaulted crest.
  wall(27, 16, 282, 8, '#846961')
  for (let x = 29; x < 309; x += 5) box(x, 12, 1, 7, ink)
  box(27, 13, 282, 1, brown)
  box(28, 4, 280, 12, ink)
  box(29, 5, 278, 10, '#635262')
  box(29, 5, 278, 2, stone)
  for (let x = 32; x < 306; x += 8) box(x, 8, 1, 6, '#433445')
  // Rooftop equipment on both sides of the recessed crown, visible in A18.
  for (const x of [48, 71, 250, 279]) {
    box(x - 1, 6, 2, 10, brown)
    oval(x, 6, 5, 5, ink)
    oval(x, 6, 4, 4, stone)
    oval(x - 1, 5, 3, 3, cream)
    p.line(x, 7, x - 4, 3, brown)
    box(x - 4, 3, 2, 2, ink)
    box(x - 2, 10, 5, 2, brown)
  }
  for (let i = -55; i <= 55; i++) {
    const lift = Math.round(13 * Math.sqrt(1 - (i / 55) ** 2))
    box(m + i, 17 - lift, 1, lift + 3, ink)
    box(m + i, 18 - lift, 1, lift + 1, i % 9 ? wine : '#a44e3a')
  }
  for (const [r, c] of [
    [20, ink],
    [19, cream],
    [16, sand],
    [14, maroon],
    [7, cream],
    [5, brown],
    [4, stone],
  ] as const)
    oval(m, 12, Math.ceil(r * 0.78), Math.ceil(r * 0.58), c)
  for (const d of [-1, 1]) {
    box(m + d * 20 - 2, 8, 5, 14, stone)
    box(m + d * 20 - 3, 7, 7, 2, cream)
  }
  wall(26, 20, 284, 22, '#a85542')
  row(30, 25, 276, 19, 1, 15)
  cornice(24, 18, 288)
  cornice(24, 38, 288, true)
  wall(m - 42, 21, 84, 115, brick)
  row(m - 40, 25, 80, 5, 1, 15)
  cornice(m - 45, 18, 90)
  cornice(m - 45, 38, 90, true)
  for (const d of [-25, 0, 25]) {
    arch(m + d, 54, 7, 6, 13)
    box(m + d - 10, 54, 1, 78, cream)
    box(m + d + 10, 54, 1, 78, brown)
  }
  for (const x of [m - 38, m + 38]) {
    box(x, 43, 2, 89, '#bb6451')
    for (let y = 47; y < 132; y += 5) box(x - 1, y, 4, 1, maroon)
  }
  porch(m - 42, 132, 84)
  for (const dir of [-1, 1]) {
    const x = dir === -1 ? 1 : 263
    const join = dir === -1 ? 72 : 263
    for (let i = 0; i < 31; i++) {
      const a = join - i * dir,
        b = 196 - Math.round(i * 1.16)
      box(a, b - 118, 1, 118, ink)
      box(a, b - 116, 1, 114, dir < 0 ? '#74323b' : '#8f4037')
      box(a, b - 115, 1, 8, i % 5 ? wine : maroon)
      box(a, b - 106, 1, 3, stone)
      box(a, b - 90, 1, 3, sand)
      box(a, b - 26, 1, 24, dir < 0 ? '#b29781' : '#ceb493')
      box(a, b - 28, 1, 2, cream)
      if (i % 8 < 5) {
        for (let j = 0; j < 5; j++) {
          box(a, b - 101 + j * 15, 1, 10, sand)
          if (i % 8 !== 0 && i % 8 !== 4)
            box(a, b - 100 + j * 15, 1, 8, night ? illuminated('#ffcb6b') : '#253549')
        }
        box(a, b - 19, 1, 13, blue)
      }
    }
    wall(x, 84, 72, 112, dir < 0 ? '#ad4e39' : brick)
    row(x + 2, 92, 68, 5, 1, 14)
    row(x + 2, 108, 68, 5, 4, 15)
    base(x, 169, 72, 27, 5)
    cornice(x - 1, 86, 74)
    cornice(x - 1, 101, 74, true)
    gable(x + 36, 87, 35)
    arch(x + 36, 101, 7, 5, 13)
    for (const a of [x + 20, x + 49]) {
      box(a, 92, 3, 77, '#752e36')
      box(a, 92, 1, 77, '#d58365')
    }
    for (let j = 0; j < 37; j++) {
      const center = x + 36 - Math.round(j * 0.84) * dir
      for (let col = -34; col <= 34; col++) {
        const y = 73 - j + Math.round(Math.abs(col) * 0.39)
        box(
          center + col,
          y,
          1,
          3,
          Math.abs(col) > 32
            ? stone
            : col === 0
              ? '#de7655'
              : col * dir > 0
                ? j % 4
                  ? wine
                  : maroon
                : j % 4
                  ? '#b34936'
                  : '#993632',
        )
      }
    }
    cornice(x - 1, 86, 74)
    gable(x + 36, 87, 35)
  }
  return p.canvas
}

// Separate sprites give the court a real walkable floor. Each wing occludes
// independently when the player passes behind it.
function thirdSprite(prop: Prop, night: boolean) {
  const w = prop.width * 16,
    high = prop.width === 5,
    terrace = prop.section === 'side' && (prop.depth ?? 0) > 10,
    small = prop.section === 'side' && !high && !terrace
  const h = high ? 205 : terrace ? 267 : small ? 98 : 94
  const p = paint(w, h, prop.x)
  const { box, oval } = p
  const { wall, roof, pane, arch, cornice } = kit(p, night)
  const y = h - 65
  wall(1, y, w - 2, 65, '#af4a42')
  wall(1, y + 46, w - 2, 19, '#91817a')
  if (terrace) {
    box(1, 4, w - 2, y, ink)
    box(2, 6, w - 4, y - 5, '#655151')
    for (let j = 6; j < y; j += 6) box(3, j, w - 6, 1, '#544046')
    for (const j of [0, y - 23]) wall(1, j, w - 2, 28, wine)
    for (let j = 29; j < y - 26; j += 13) {
      box(4, j, w - 7, 9, '#35273a77')
      box(2, j - 3, w - 4, 6, brown)
      box(2, j - 4, w - 4, 4, cream)
      box(2, j - 2, w - 4, 2, sand)
    }
    for (const x of [1, w - 6]) {
      box(x, 23, 5, y - 40, ink)
      box(x, 21, 4, y - 41, cream)
      box(x, 22, 1, y - 42, sand)
    }
  } else if (high) {
    wall(2, 1, w - 4, y, maroon)
    for (let i = 3; i < w - 3; i++) {
      const dy = Math.max(0, Math.abs(w / 2 - i) - 21)
      box(i, 3 + dy, 1, y - 4 - dy * 2, dy > 0 ? wine : '#a73a3b')
      if (i % 4 === 0) box(i, 3 + dy, 1, y - 4 - dy * 2, '#55132f66')
      box(i, 4 + dy, 1, 1, '#e06a4e')
      box(i, y - 2 - dy, 1, 2, '#6b2e32')
    }
    for (const x of [8, w - 9])
      for (let j = 20; j < y - 12; j += 24) {
        oval(x, j, 5, 5, cream)
        pane(x - 4, j, 9, 8, cream)
        oval(x, j, 3, 3, night ? illuminated('#ffdf94') : '#aac1c7')
        box(x, j - 3, 1, 6, stone)
      }
    box(w / 2 - 11, 9, 22, 30, '#5c3a3d')
    box(w / 2 - 9, 10, 18, 28, '#835052')
    for (let j = 13; j < 37; j += 4) box(w / 2 - 9, j, 18, 1, maroon)
  } else roof(0, 1, w, y, brick)
  cornice(0, y - 2, w)
  cornice(0, y + 44, w)
  const order = high
    ? 'waw'
    : small || terrace
      ? 'wrw'
      : prop.section === 'north'
        ? thirdFaces.courtyard
        : thirdFaces.south
  const span = (w - 4) / order.length
  for (let i = 0; i < order.length; i++) {
    const x = 2 + Math.floor((i + 0.5) * span),
      a = order[i]
    if (a === 'a') {
      arch(x, y + 10, 4, 3, 12)
    } else {
      if (a === 'r') {
        oval(x, y + 1, 8, 8, ink)
        oval(x, y + 1, 7, 7, cream)
        oval(x, y + 1, 5, 5, wine)
        box(x - 6, y + 1, 13, 43, wine)
        for (const k of [-1, 1]) {
          box(x + 6 * k - 1, y + 1, 2, 44, cream)
          box(x + 6 * k - 2, y + 1, 4, 3, stone)
        }
      }
      for (let j = 0; j < 3; j++) pane(x - 4, y + 7 + 13 * j, 8, 8)
    }
    pane(x - 5, y + 51, 10, 9, cream)
  }
  if (high) {
    oval(w / 2, y + 20, 18, 18, cream)
    oval(w / 2, y + 20, 16, 16, blue)
    box(w / 2 - 17, y + 20, 35, 44, cream)
    pane(w / 2 - 15, y + 20, 31, 41, cream)
    for (const k of [-1, 0, 1]) box(w / 2 + 9 * k, y + 7, 1, 53, cream)
    for (const j of [18, 29, 42]) box(w / 2 - 16, y + j, 33, 2, stone)
  }
  box(1, h - 2, w - 2, 2, ink)
  return p.canvas
}

function teaching(prop: Prop, night: boolean) {
  const first = prop.name.startsWith('一'),
    third = prop.name.startsWith('三')
  const { section } = prop
  const side = section === 'side',
    arc = section === 'arcade',
    curved = section === 'curve'
  if (third && !arc) return thirdSprite(prop, night)
  if (section === 'annex' && prop.width === 1) {
    const p = paint(16, 21, prop.y)
    const { wall, roof, pane } = kit(p, night)
    wall(1, 8, 15, 13, stone)
    roof(0, 2, 16, 6, '#bc5144')
    pane(4, 11, 6, 5)
    return p.canvas
  }
  const w = arc ? (third ? 40 : 22) : prop.width * 16
  const h = arc ? (third ? 85 : 168) : side ? (prop.depth ?? 4) * 16 + 30 : curved ? 97 : 84
  const p = paint(w, h, prop.x)
  const { box, line } = p
  const { wall, roof, row, cornice, pane } = kit(p, night)
  const color = '#b25843'
  const tile = '#bf5540'
  if (section === 'annex') {
    const levels = (prop.depth ?? 0) <= 2 ? 2 : 3
    const top = h - levels * 13 - 5
    wall(1, top, w - 2, h - top, prop.y === 42 ? '#c56c53' : '#c88c65')
    roof(0, top - 17, w, 17, tile)
    row(3, top + 6, w - 6, Math.floor(w / 14), levels, 13)
    box(2, h - 3, w - 4, 2, brown)
  } else if (arc && !third) {
    // P19. Low paired rows of piers. Leave the passage on tile 174 unobstructed.
    for (const top of [3, 21, 39, 57, 75, 93, 111, 154]) {
      const len = top === 154 ? 11 : 16
      for (const x of [2, 15]) {
        wall(x, top + 2, 5, len, stone)
        box(x + 1, top + 5, 1, len - 3, cream)
        box(x - 1, top + len - 1, 7, 2, brown)
      }
      box(1, top, 20, 8, ink)
      box(2, top + 1, 18, 5, stone)
      box(2, top + 1, 18, 1, cream)
      for (const x of [6, 11, 16]) box(x, top + 2, 1, 4, sand)
    }
    for (const x of [1, 18]) {
      box(x, 1, 3, 116, brown)
      box(x + 1, 2, 1, 114, cream)
    }
    for (const x of [3, 15]) {
      box(x, 116, 4, 6, brown)
      box(x + 1, 117, 2, 4, night ? illuminated('#fbca73') : '#8caaa6')
    }
  } else if (arc) {
    // The two rows of stone piers frame an unobstructed east-west opening.
    // The back lintel sits above head height, the near return below the path.
    const x = first ? 4 : 1
    for (const top of [1, 22, 72]) {
      const depth = top === 72 ? 10 : 15
      for (const dx of [x + 1, x + 27]) {
        wall(dx, top + 3, 7, depth, stone)
        box(dx + 1, top + 3, 2, depth - 1, cream)
        box(dx - 1, top + depth, 9, 3, brown)
        box(dx, top + depth, 7, 2, sand)
      }
      box(x, top, 35, 8, brown)
      box(x + 1, top + 1, 33, 5, stone)
      for (let i = 1; i < 4; i++) box(x + i * 9, top + 1, 1, 5, sand)
      box(x, top, 35, 1, cream)
      box(x + 1, top + 7, 33, 1, ink)
    }
    for (const dx of [x + 2, x + 30]) {
      box(dx, 12, 4, 12, brown)
      box(dx + 1, 12, 2, 12, cream)
      box(dx - 1, 29, 6, 7, ink)
      box(dx, 30, 4, 5, night ? illuminated('#ffcc63') : '#a2bbc0')
    }
  } else if (side) {
    const front = h - 58
    wall(1, 18, w - 2, h - 18, color)
    for (let x = 2; x < w - 2; x++) {
      const d = Math.abs(x - w / 2),
        a = Math.floor(d * 0.46)
      box(x, a + 1, 1, front - 1, ink)
      box(x, a + 3, 1, front - 5, x === w / 2 ? '#ffbc75' : x < w / 2 ? tile : wine)
      if (x % 4 === 1) box(x, a + 3, 1, front - 6, '#4c273b35')
      for (let i = a + 8; i < front + a - 3; i += 7) box(x, i, 1, 1, '#ffd69c42')
      box(x, front + a - 2, 1, 3, cream)
    }
    for (let j = 0; j < 4; j++) {
      const x = first ? w - 17 : 8,
        y = front + 9 + 12 * j
      pane(x, y, 9, 8)
      box(x + 5, y + 8, 6, 3, stone)
      box(x + 6, y + 9, 4, 2, brown)
    }
    cornice(1, h - 6, w - 2)
  } else if (curved) {
    if (!first) {
      p.ctx.translate(w, 0)
      p.ctx.scale(-1, 1)
    }
    const bend = w - 96
    for (const x of [30, bend - 12]) {
      box(x, 10, 19, 33, ink)
      box(x + 1, 11, 17, 32, brown)
      box(x + 3, 12, 13, 26, '#605159')
    }
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 24
      box(x - 3, 13, 21, 12, '#5e783f')
      for (let j = 0; j < 5; j++) p.oval(x + j * 4, 18 - (j % 3), 6, 5, j % 2 ? '#71893b' : '#88a343')
    }
    for (let i = 0; i < 96; i++) {
      const dy = 56 - Math.round(56 * Math.sqrt(1 - (i / 96) ** 2))
      if (i < 89) box(bend + i, 18, 1, 26 - dy, '#665457')
    }
    wall(2, 42, bend - 2, 54, '#c7765b')
    wall(2, 72, bend - 2, 24, '#806a62')
    box(1, 27, bend + 3, 19, ink)
    box(2, 28, bend + 1, 16, brown)
    box(3, 30, bend - 4, 12, '#645357')
    for (let i = 18; i < bend; i += 14) box(i, 30, 1, 12, '#52414a')
    for (let j = 0; j < 2; j++) {
      const y = 52 + j * 22
      for (let i = 0; i < 7; i++) {
        const x = 44 + 19 * i
        pane(x, y, 13, 12)
        box(x + 4, y, 1, 12, cream)
        box(x + 8, y, 1, 12, cream)
        box(x - 4, 72, 2, 22, cream)
      }
    }
    cornice(0, 44, bend)
    cornice(0, 67, bend)
    for (let i = 0; i < 96; i++) {
      const x = bend + i,
        dy = 56 - Math.round(56 * Math.sqrt(1 - (i / 96) ** 2))
      const y = 95 - dy
      box(x, y - 50, 1, 51, ink)
      box(x, y - 48, 1, 47, i > 64 ? wine : color)
      box(x, y - 62, 1, 16, '#573441')
      box(x, y - 59, 1, 11, '#786254')
      box(x, y - 62, 1, 2, cream)
      box(x, y - 54, 1, 6, i % 4 ? tile : '#e67945')
      box(x, y - 49, 1, 3, stone)
      if (i % 12 === 10) box(x, y - 25, 2, 24, cream)
      for (const j of [20, 39]) {
        if (i % 12 < 8) {
          box(x, y - j, 1, 14, ink)
          box(x, y - j + 1, 1, 10, night ? illuminated('#ffc468') : blue)
          box(x, y - j + 1, 1, 4, night ? cream : '#7497a0')
          if (i % 4 === 0) box(x, y - j, 1, 12, stone)
        }
        box(x, y - j + 13, 1, 2, sand)
      }
      box(x, y - 4, 1, 3, brown)
    }
    wall(2, 38, 40, 58, brick)
    roof(0, 21, 44, 21, '#bf5836')
    row(5, 50, 35, 2, 2, 23)
    cornice(2, 66, 41)
  } else {
    wall(2, 20, w - 4, h - 20, '#be6652')
    roof(0, 1, w, 20, '#c45b3b')
    box(1, 20, w - 2, 2, maroon)
    const n = 13,
      span = (w - 8) / n
    for (let j = 0; j < 4; j++) {
      const y = 26 + 14 * j
      if (j) {
        box(2, y - 4, w - 4, 2, cream)
        box(3, y - 2, w - 6, 1, '#854342')
      }
      for (let i = 0; i < n; i++) {
        const x = 4 + Math.floor((i + 0.5) * span)
        if (i % 3 === 1) for (const k of [-1, 1]) box(x + 6 * k, y - 3, 1, 13, stone)
        pane(x - 4, y, 8, 7)
        if (j < 3 && (i % 2 === 0 || section === 'north')) {
          box(x + 1, y + 7, 6, 3, brown)
          box(x + 1, y + 7, 5, 2, stone)
          box(x + 3, y + 7, 2, 2, '#978a7d')
        }
      }
    }
    box(1, h - 5, w - 2, 4, brown)
    if (section === 'north') {
      const x = w / 2
      pane(x - 11, h - 17, 22, 15)
      box(x - 14, h - 21, 28, 6, brown)
      box(x - 13, h - 20, 26, 4, tile)
      box(x - 13, h - 16, 26, 1, cream)
    }
    line(1, h - 1, w - 2, h - 1, ink)
  }
  return p.canvas
}

function dormitory(prop: Prop, night: boolean) {
  const w = prop.width * 16,
    n = Number(prop.name.match(/\d+/)?.[0])
  if (!prop.name.startsWith('教师')) return apartment(w, n, night)
  const h = 82,
    p = paint(w, h, n)
  const { box } = p
  const { pane, roof } = kit(p, night)
  const pink = ['#e6a38a', '#e5a18f', '#e7a595', '#eda98a'][n - 1]
  box(2, 20, w - 4, h - 20, ink)
  box(3, 21, w - 6, h - 25, pink)
  box(3, 65, w - 6, 14, '#9f806d')
  roof(0, 1, w, 18, '#826361')
  for (let j = 0; j < 4; j++) {
    const y = 26 + 13 * j
    box(3, y - 2, w - 6, 2, cream)
    box(3, y, w - 6, 1, '#8e4d424f')
    for (const s of [-1, 1]) {
      const x = w / 2 + s * 28
      for (const k of [-1, 1]) pane(x + k * 7 - 4, y + 2, k === s ? 7 : 9, 8, k === s ? sand : stone)
    }
  }
  for (const cx of [18, w / 2, w - 18]) {
    box(cx - 13, 22, 26, 60, brown)
    box(cx - 12, 23, 23, 56, '#e9c99f')
    box(cx - 12, 23, 2, 56, cream)
    box(cx + 10, 23, 2, 56, '#bc8a72')
    for (let j = 0; j < 3; j++) {
      const y = 27 + j * 13
      pane(cx - 9, y, 18, 8, cream)
      for (const k of [-1, 1]) box(cx + k * 5, y, 1, 8, stone)
      box(cx - 13, y + 9, 26, 2, cream)
    }
    for (let dx = -15; dx <= 15; dx++) {
      const rise = 12 - Math.floor(0.76 * Math.abs(dx))
      box(cx + dx, 23 - rise, 1, rise + 2, ink)
      box(cx + dx, 24 - rise, 1, rise, stone)
      box(cx + dx, 24 - rise, 1, 2, cream)
      if (rise > 4) box(cx + dx, 26 - rise, 1, rise - 3, '#bb9579')
    }
    box(cx - 15, 23, 31, 1, cream)
    box(cx - 7, 65, 14, 16, ink)
    pane(cx - 6, 66, 12, 13, brown)
    box(cx - 9, 63, 18, 4, ink)
    box(cx - 8, 64, 16, 2, cream)
    box(cx - 10, 79, 20, 2, stone)
    box(cx - 9, 81, 18, 1, brown)
  }
  return p.canvas
}

// A08–A10, viewed from the south. The auditorium sits below both tall
// buildings. Its west and east porches are seen from above, not head-on.
function auditorium(night: boolean) {
  const p = paint(240, 112, 17)
  const { box, line, random } = p
  const { cornice, wall, pane } = kit(p, night)
  const cx = 120

  // The tower conceals the southern edge of the roof. Continue the
  // masonry under its parapet so no strip of lawn shows between floors.
  wall(16, 76, 208, 36, '#883b39')
  box(55, 0, 130, 28, '#594353')
  for (let i = 0; i < 5; i++) box(55, 5 * i, 130, 1, '#423343')
  cornice(15, 85, 210)
  for (const s of [-1, 1]) {
    const west = s < 0
    const x = west ? 16 : 179
    for (let i = 0; i < 3; i++) pane(x + 5 + i * 13, 93, 8, 13)
    box(x, 90, 45, 3, '#3b233956')
    const outer = west ? x : x + 42
    // Flat side decks with masonry coping, drains and raised vents.
    box(x, 0, 45, 86, ink)
    box(x + 1, 0, 43, 84, '#625362')
    for (let y = 4; y < 84; y += 9) {
      box(x + 1, y, 43, 1, '#514352')
      box(x + 1, y + 1, 43, 1, '#79646a')
      for (let i = 0; i < 7; i++) box(x + 2 + random(37), y - random(4), 3, 1, '#30253642')
    }
    box(outer, 0, 3, 85, brown)
    box(outer + 1, 0, 1, 85, cream)
    box(x, 83, 45, 2, sand)
    box(x, 83, 45, 1, cream)
    for (const y of [14, 68]) {
      const a = x + (west ? 11 : 24)
      box(a + 3, y + 3, 11, 8, '#37233877')
      box(a, y, 11, 8, ink)
      box(a + 1, y, 9, 6, sand)
      box(a, y, 11, 1, cream)
      for (let i = 2; i <= 8; i += 2) box(a + i, y + 2, 1, 3, '#604651')
    }
    // A portico projects into each brick forecourt. The west flight
    // meets the walkable tile at (48,145), 72 pixels from the north edge.
    const porch = west ? 2 : 214
    box(porch + 3, 43, 23, 46, '#3b23395e')
    box(porch, 63, 24, 22, ink)
    box(porch + 1, 64, 22, 20, sand)
    box(porch + 3, 62, 17, 13, '#342b3b')
    box(porch + 8, 66, 8, 8, night ? illuminated('#efbb5d') : '#486277')
    box(porch + 11, 66, 1, 8, sand)
    box(porch + 8, 68, 8, 1, sand)
    for (const y of [76, 80]) {
      box(porch + 1, y, 22, 1, cream)
      box(porch + 1, y + 1, 22, 2, stone)
    }
    const edge = west ? 0 : 234
    for (let i = 0; i < 3; i++) {
      box(edge + 2 * i, 60, 2, 24, brown)
      box(edge + 2 * i, 60, 1, 24, stone)
    }
    for (const k of [3, 7, 16, 20]) {
      box(porch + k - 1, 59, 3, 17, brown)
      box(porch + k - 1, 59, 2, 16, cream)
      box(porch + k - 2, 73, 4, 3, stone)
    }
    box(porch, 33, 24, 29, ink)
    box(porch + 1, 34, 22, 26, stone)
    box(porch + 3, 36, 18, 22, '#513941')
    for (let j = 39; j < 58; j += 4) box(porch + 4, j, 16, 1, '#705054')
    cornice(porch - 1, 60, 26)
    box(porch + 4, 65, 16, 2, '#3922356e')
  }
  // Both ends of a gable rise towards the same ridge. A08 shows
  // shallow rose metal sheets with fine seams parallel to the pitch.
  const half = 65
  for (let dx = -half; dx <= half; dx++) {
    const x = cx + dx,
      edge = Math.abs(dx)
    const drop = Math.round(edge * 0.17)
    const light = dx < 0
    const top = 6 + drop,
      y = 89 + drop
    box(x, top - 2, 1, y - top + 4, ink)
    box(x, top - 1, 1, 2, stone)
    box(x, top + 1, 1, y - top - 1, light ? '#bd5a50' : '#9f4246')
    for (let j = top + 4; j < y; j += 6) {
      box(x, j, 1, 1, light ? '#a84a47' : '#873840')
      box(x, j + 1, 1, 1, light ? '#d57159' : '#b9544c')
    }
    box(x, y - 2, 1, 1, light ? '#ee9169' : '#c66251')
    box(x, y - 1, 1, 1, maroon)
    box(x, y + 1, 1, 4, brown)
    box(x, y + 1, 1, 2, cream)
    box(x, y + 4, 1, 1, '#552834')
  }
  for (const s of [-1, 1]) {
    const x = cx + s * half
    box(x - 1, 16, 3, 86, brown)
    box(x, 16, 1, 86, cream)
    for (let i = 1; i < 7; i++) box(x + s * i, 16 + i, 1, 78, '#35253745')
  }
  box(cx - 1, 6, 3, 84, maroon)
  box(cx - 1, 6, 1, 83, '#f8a471')
  box(cx, 6, 1, 83, '#da705a')
  for (let y = 10; y < 89; y += 12) box(cx - 1, y, 3, 1, wine)
  // Recess between the gable and the parapet of the main building.
  box(16, 105, 208, 7, '#4a3746')
  box(16, 104, 208, 1, ink)
  box(17, 105, 206, 1, stone)
  for (let x = 20; x < 222; x += 9) box(x, 106, 1, 6, '#806676')
  // The high library casts a stepped shadow over the northern join.
  for (let y = 0; y < 16; y++) {
    box(17, y, 206, 1, y < 4 ? '#38233875' : '#41223b39')
    if (y < 10) box(81 + y, 16 + y, 92, 1, '#41223b39')
  }
  line(17, 0, 222, 0, ink)
  return p.canvas
}

function library(prop: Prop, night: boolean) {
  const w = prop.width * 16,
    cx = w / 2
  const p = paint(w, 112, prop.x)
  const { box, oval } = p
  const { wall, row, arch, cornice, gable } = kit(p, night)
  // The gate is on the far side. Show the north porch and both returns
  // above the south elevation, which has no entrance (A08, A09, B05).
  box(cx - 49, 0, 98, 18, ink)
  box(cx - 47, 2, 94, 16, '#ad866b')
  for (let x = cx - 46; x <= cx + 46; x += 4) box(x, 2, 2, 6, stone)
  for (const s of [-1, 1]) for (const k of [38, 44]) box(cx + s * k - 2, 0, 5, 8, cream)
  box(cx - 50, 6, 100, 1, brown)
  box(cx - 50, 7, 100, 1, cream)
  // Slate service deck and tiled pitches between the two gables.
  box(56, 13, w - 112, 28, ink)
  for (let i = 1; i < 27; i++)
    box(57, 13 + i, w - 114, 1, i < 8 ? (i % 3 ? brick : wine) : i % 5 ? '#775563' : '#674655')
  for (const s of [-1, 1]) {
    const u = cx + s * 77
    for (let k = -21; k <= 21; k += 3) box(u + k, 10, 1, 5, cream)
    box(u - 22, 9, 45, 2, stone)
  }
  // Low rounded mansard, with the recessed well visible through its rail.
  for (let j = 0; j < 29; j++) {
    const r = 37 + Math.round(13 * Math.sqrt(1 - ((j - 28) / 28) ** 2))
    box(cx - r - 1, 10 + j, r * 2 + 3, 1, ink)
    box(cx - r, 10 + j, 2 * r + 1, 1, j < 4 ? '#d45b42' : j < 15 ? '#b04035' : j < 24 ? '#9c3231' : wine)
    for (let k = -5; k <= 5; k++) box(cx + (k * r) / 6, 10 + j, 1, 1, '#571c3438')
    box(cx - r, 10 + j, 3, 1, '#fb8e5750')
  }
  box(cx - 31, 10, 63, 12, ink)
  box(cx - 30, 10, 61, 9, '#6b5952')
  box(cx - 27, 14, 55, 5, '#443645')
  for (const y of [6, 16]) {
    for (let x = -30; x <= 30; x += 3) box(cx + x, y, 1, 6, stone)
    for (let x = -30; x <= 30; x += 12) box(cx + x - 1, y - 1, 3, 7, cream)
    box(cx - 31, y, 63, 1, cream)
    box(cx - 31, y + 5, 63, 1, sand)
  }
  wall(27, 40, w - 54, 72)
  // Flat roof of the set-back strip between wing gable and rear wall.
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : w - 76
    wall(x, 25, 76, 72)
    row(x + 2, 36, 72, 5, 4, 11)
    cornice(x, 78, 76)
    wall(x + 1, 82, 74, 15, sand)
    row(x + 1, 85, 74, 5, 1, 11)
    // Keep the same receding tile courses as the wings of the main hall.
    for (let j = 0; j < 19; j++) {
      const ridge = x + 38 - s * Math.round(j * 0.63)
      for (let dx = -37; dx <= 37; dx++) {
        const y = 19 - j + Math.round(Math.abs(dx) * 0.41)
        const shade = dx < 0 ? '#bf543c' : '#913539'
        box(
          ridge + dx,
          y,
          1,
          2,
          Math.abs(dx) === 37
            ? stone
            : dx === 0
              ? '#f08a56'
              : j % 4 === 3
                ? dx < 0
                  ? '#a03d33'
                  : maroon
                : shade,
        )
      }
    }
    gable(x + 38, 34, 37)
    cornice(x, 34, 76)
    const a = s < 0 ? 27 : w - 77
    box(a, 39, 50, 9, ink)
    box(a + 1, 40, 48, 7, '#765768')
    for (let k = 0; k < 4; k++) box(a + 6 + k * 11, 41, 4, 2, sand)
  }
  wall(27, 48, w - 54, 64)
  row(29, 54, w - 58, 18, 1, 12)
  cornice(26, 47, w - 52)
  cornice(26, 62, w - 52, true)
  for (const s of [-1, 1]) {
    const u = s < 0 ? 28 : w - 125
    row(u, 69, 97, 6, 2, 12)
    for (const i of [0, 3, 6]) for (let y = 67; y <= 89; y += 3) box(u + 16 * i, y, 3, 2, '#783138')
  }
  wall(27, 94, w - 54, 18, stone)
  row(30, 99, w - 60, 18, 1, 12)
  cornice(26, 91, w - 52)
  for (let i = -1; i <= 1; i++) arch(cx + i * 28, 74, 7, 2, 9)
  cornice(cx - 50, 38, 101)
  box(cx - 49, 43, 99, 5, stone)
  oval(cx, 39, 13, 12, ink)
  oval(cx, 39, 12, 11, cream)
  oval(cx, 39, 10, 9, maroon)
  oval(cx, 38, 5, 5, sand)
  oval(cx, 38, 4, 4, cream)
  box(cx - 15, 46, 31, 2, brown)
  box(cx - 14, 45, 29, 2, cream)
  return p.canvas
}

// Cream side panels, black bumper, blue parcel doors and a sensor mast.
function deliveryCart() {
  const { box, oval, canvas } = paint(32, 25)
  const black = '#282137'
  box(2, 6, 27, 16, black)
  box(0, 9, 31, 12, black)
  box(1, 10, 29, 9, cream)
  box(3, 7, 25, 12, cream)
  box(1, 10, 6, 9, black)
  box(9, 8, 19, 10, blue)
  box(10, 9, 17, 7, '#2864a1')
  box(10, 15, 17, 2, '#23939b')
  for (const x of [12, 22]) {
    box(x, 10, 4, 4, cream)
    box(x + 1, 10, 1, 2, '#da8b3d')
  }
  box(17, 11, 4, 1, cream)
  box(4, 4, 9, 3, black)
  box(6, 1, 5, 3, black)
  box(7, 1, 3, 2, '#9ab2b6')
  box(2, 11, 4, 1, '#5b829d')
  box(2, 15, 2, 3, '#fff5b4')
  box(0, 20, 31, 1, '#574050')
  box(8, 7, 2, 1, '#42efc3')
  for (const x of [9, 25]) {
    oval(x, 21, 3, 3, black)
    oval(x, 21, 1, 1, '#786e73')
  }
  return canvas
}
function parcelStation(night: boolean) {
  const p = paint(116, 89)
  const { box, title } = p
  box(2, 29, 112, 60, ink)
  box(3, 30, 110, 57, stone)
  box(3, 0, 110, 31, ink)
  box(5, 2, 106, 27, '#7e969c')
  for (let x = 7; x < 110; x += 7) box(x, 4, 1, 26, '#b5c9c5')
  box(0, 26, 116, 21, ink)
  box(1, 27, 114, 18, '#286b9c')
  box(1, 28, 114, 2, '#85d7ef')
  title(58, 37, '菜鸟驿站', cream, 12)
  box(4, 48, 108, 35, ink)
  for (let i = 0; i < 2; i++) {
    box(41 + i * 18, 50, 16, 32, night ? illuminated('#ffc978') : '#57889d')
    box(42 + i * 18, 52, 14, 7, night ? cream : '#97c6d1')
    box(55 + i * 5, 67, 1, 6, cream)
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      box(7 + i * 8, 53 + j * 8, 7, 7, j % 2 ? '#c98a4e' : '#e2b57e')
      box(10 + i * 8, 53 + j * 8, 2, 3, cream)
    }
  box(5, 75, 34, 8, '#446281')
  box(4, 74, 36, 2, cream)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      box(79 + i * 6, 51 + j * 6, 5, 5, i === 2 ? '#3190c5' : '#d6e6df')
      box(82 + i * 6, 53 + j * 6, 1, 1, ink)
    }
  box(41, 85, 34, 3, sand)
  return p.canvas
}

// The west door is halfway down the long side; the shop faces south.
function bathHouse(night: boolean) {
  const p = paint(80, 170)
  const { box, title } = p
  const { wall, row, arch, pane, cornice } = kit(p, night)
  wall(1, 6, 78, 158, '#773537')
  box(3, 7, 74, 113, '#926660')
  for (let i = 0; i < 13; i++) box(6, 10 + i * 8, 70, 1, '#815550')
  for (let i = 0; i < 5; i++) {
    const y = 14 + i * 17
    box(57, y + 2, 14, 11, ink)
    box(56, y, 13, 11, '#d6c6a6')
    p.oval(62, y + 5, 4, 4, '#6f6164')
    for (let k = 0; k < 3; k++) box(58, y + 2 + 3 * k, 8, 1, '#aa9990')
  }
  for (const v of [1, 76]) {
    box(v, 4, 3, 112, sand)
    box(v, 4, 1, 112, cream)
  }
  cornice(1, 4, 78)
  for (let y = 15; y < 102; y += 12) {
    box(1, y, 7, 9, ink)
    box(2, y + 1, 5, 6, night ? illuminated('#f9cd72') : '#8298a8')
    box(1, y + 3, 6, 1, cream)
  }
  box(0, 76, 16, 26, ink)
  box(0, 77, 13, 24, '#9a3c32')
  for (let i = 0; i < 4; i++) box(0, 77 + i * 6, 11, 2, stone)
  box(13, 83, 35, 14, ink)
  box(14, 84, 33, 12, brick)
  title(30, 90, '浴室', cream, 10)
  wall(1, 105, 78, 65)
  row(24, 110, 54, 4, 2, 15)
  cornice(0, 103, 80, true)
  cornice(24, 134, 55)
  wall(4, 95, 21, 75, maroon)
  arch(14, 106, 6, 3, 13)
  cornice(3, 94, 23)
  pane(8, 146, 13, 19)
  box(26, 139, 52, 30, '#344450')
  for (let i = 0; i < 5; i++) pane(28 + 10 * i, 148, 8, 15)
  box(23, 135, 57, 13, ink)
  box(24, 136, 55, 11, '#216151')
  title(52, 141, '超 市', cream, 10)
  for (let i = 0; i < 11; i++) box(24 + 5 * i, 148, 5, 4, i % 2 ? '#3f9e73' : cream)
  for (let j = 0; j < 3; j++) box(40 - j * 2, 164 + j * 2, 23 + j * 4, 1, cream)
  return p.canvas
}
function waterRoom(night: boolean) {
  const p = paint(144, 38)
  const { wall, roof, row, pane } = kit(p, night)
  wall(2, 13, 140, 25, '#a8503b')
  row(4, 19, 136, 10, 1, 15)
  roof(1, 1, 142, 11, brick)
  pane(63, 18, 18, 17)
  p.box(47, 11, 50, 13, ink)
  p.box(48, 12, 48, 11, '#35566e')
  p.title(72, 17, '开水房', cream, 10)
  return p.canvas
}
export function binhaiBuilding(prop: Prop, night: boolean) {
  switch (prop.kind) {
    case 'courier':
      return deliveryCart()
    case 'gate':
      return prop.name === '学府路门' ? ticketGate(night) : pairedGate(prop.name, night)
    case 'motto':
      return stoneGarden()
    case 'lamp':
      return campusLamp(night)
    case 'tower':
      return mainHall(night)
    case 'dorm':
      return dormitory(prop, night)
    case 'hall':
      if (prop.northResidence)
        return prop.northResidence === 'rear' ? apartment(prop.width * 16, 14, night, true) : dormLink()
      if (prop.eastEdge) return edgeSprite(prop, night)
      if (prop.northYard) return northSprite(prop.northYard, night)
      if (prop.west) return westSprite(prop, night)
      if (prop.yard) return yardSprite(prop, night)
      if (prop.name === '开水房') return waterRoom(night)
      if (prop.name === '学生浴室') return bathHouse(night)
      if (prop.name === '快递站') return parcelStation(night)
      return prop.name === '报告厅' ? auditorium(night) : teaching(prop, night)
    case 'gym':
      return tennisHall(prop.width * 16, night)
    case 'cafe':
      return restaurantArt(dining.find((h) => h.name === prop.name)!, night)
    case 'library':
      return library(prop, night)
  }
}

// Details from the college's oblique view of the plaza and the close-ups
// of the inscribed boulder and iron lamps (images/xxgk2.jpg through 4).
export function campusLamp(night: boolean) {
  const p = paint(40, 64)
  const { box, oval, line } = p
  const black = '#202233',
    bright = '#535059'
  box(17, 17, 6, 46, black)
  box(18, 19, 1, 42, bright)
  for (const j of [22, 49, 56, 61]) {
    box(15, j, 10, 3, black)
    box(16, j, 7, 1, bright)
  }
  for (const d of [-1, 1]) {
    const x = 20 + 13 * d
    line(20, 10, x, 14, black)
    line(20, 11, x, 15, black)
    line(x, 14, 20, 26, black)
    oval(x, 15, 5, 3, black)
    oval(x, 22, 6, 8, black)
    oval(x, 22, 5, 7, night ? illuminated('#ffe598') : '#f3dca7')
    oval(x - 2, 20, 2, 4, cream)
    box(x, 14, 1, 16, black)
    box(x - 6, 20, 12, 1, black)
    box(x - 1, 29, 3, 3, black)
  }
  oval(20, 17, 6, 8, black)
  box(19, 2, 2, 11, black)
  oval(20, 4, 3, 3, black)
  for (let i = 0; i < 3; i++) box(18, 13 + i * 3, 4, 1, sand)
  return p.canvas
}
function stoneGarden() {
  const p = paint(96, 57, 93)
  const { box, oval, line, random, title } = p
  oval(48, 47, 47, 10, '#384433')
  for (let x = 9; x < 95; x += 9) {
    const h = 5 + random(15)
    oval(x, 37, 8, h, '#284939')
    oval(x - 2, 35, 6, h - 2, '#527033')
    oval(x - 4, 33, 3, h - 3, '#849532')
  }
  for (const [x, y, r, h] of [
    [66, 33, 18, 11],
    [42, 26, 29, 22],
    [29, 32, 21, 11],
  ]) {
    oval(x, y, r, h, '#734733')
    oval(x, y - 1, r - 1, h - 1, '#b28760')
    oval(x - 2, y - 3, r - 4, h - 3, '#dec49f')
  }
  for (let i = 0; i < 68; i++)
    box(20 + random(41), 9 + random(31), 1 + random(4), 1, random(2) ? '#d4b089' : '#f2ddb4')
  for (let i = 0; i < 4; i++) {
    title(48, 11 + i * 8, '中外求索'[i], wine, 8)
    title(34, 11 + i * 8, '德业竞进'[i], wine, 8)
  }
  for (let i = 0; i < 80; i++) {
    const x = 4 + random(87),
      y = 47 + random(6)
    line(x, y, x - 2, y - 5, random(2) ? '#56822d' : '#7ca635')
    oval(x, y - 5, 2, 2, random(3) ? '#ac2334' : '#ed423a')
    box(x - 1, y - 6, 1, 1, '#ff9163')
  }
  return p.canvas
}
function ticketGate(night: boolean) {
  const p = paint(368, 82, 38),
    { box, oval } = p
  const { wall, roof, row } = kit(p, night)
  for (const side of [-1, 1]) {
    const x = 184 + side * 144
    const a = side < 0 ? 54 : 226
    // Dark inscription slabs with a blue covered passage behind.
    box(a, 45, 88, 32, ink)
    box(a, 51, 88, 20, '#5d4341')
    for (let j = 0; j < 9; j++) box(a + 1 + j * 9, 71, 8, 5, j % 2 ? '#af9273' : '#c2ac8c')
    for (let j = 0; j < 9; j++) {
      const t = Math.floor(Math.sin((j / 8) * Math.PI) * 3)
      box(a, 42 + j, 88, 1, ['#376078', '#386678', '#5389a2', '#92c4bf'][t])
    }
    for (let j = 0; j < 7; j++) box(a + 6 + j * 12, 43, 1, 8, '#b7d1c4')
    wall(x - 32, 30, 64, 51, '#d8a483')
    row(x - 31, 42, 62, 4, 2, 15)
    roof(x - 35, 13, 70, 21, '#be5841')
    const u = 184 + side * 39
    for (const j of [-16, 16]) {
      box(u + j - 4, 43, 9, 36, ink)
      for (let i = 0; i < 7; i++) box(u + j - 3, 44 + 4 * i, 7, 3, i % 2 ? cream : stone)
      box(u + j - 4, 72, 9, 7, brown)
      oval(u + j, 46, 3, 3, night ? illuminated('#ffec8b') : cream)
    }
    for (const offset of [-10, 10]) {
      const t = u + offset
      box(t - 1, 18, 3, 9, ink)
      box(t, 17, 1, 8, '#efbe61')
      for (let j = -10; j <= 10; j++) {
        const v = 23 + Math.round(Math.pow(Math.abs(j) / 10, 0.59) * 14)
        box(t + j, v, 1, 14, ink)
        box(t + j, v + 1, 1, 11, j < -6 ? '#5c9fb5' : j > 5 ? '#315270' : '#b3dadb')
        box(t + j, v + 9, 1, 2, cream)
      }
    }
    box(u - 21, 45, 43, 2, cream)
    box(u - 21, 47, 43, 1, ink)
  }
  return p.canvas
}

export function planting(p: Pen, map: Campus, season: MapSeason) {
  const { box, oval, random } = p
  const green = season === 'fall' ? '#c77c34' : season === 'winter' ? '#d1e9ef' : '#74a434'
  const shade = season === 'winter' ? '#759fa9' : season === 'fall' ? '#8b4426' : '#3c763b'
  function hedge(x: number, y: number, len: number, vertical = false) {
    for (let i = 0; i < len; i += 4) {
      const u = x + (vertical ? 0 : i),
        v = y + (vertical ? i : 0)
      if (map.terrain[v >> 4][u >> 4] !== 'grass') continue
      oval(u + 2, v + 2, 6, 4, '#453c4280')
      oval(u, v, 6, 5, '#264e35')
      oval(u - 1, v - 2, 5, 5, shade)
      oval(u - 2, v - 4, 4, 4, green)
      box(u - 4, v - 6, 3, 1, season === 'winter' ? cream : '#d3db68')
      if (!random(5) && season !== 'winter') box(u - 2, v - 5, 2, 2, random(2) ? '#ffbf52' : '#ff8896')
    }
  }
  const cx = 56 * 16 + 8
  // The stone plaza is interrupted only by the landing on the north side.
  for (const d of [0, 3, 10, 14]) {
    const a = cx - 127 + d,
      b = 160 * 16 + 5 + d,
      w = 255 - 2 * d,
      h = 158 - 2 * d
    const c = d === 3 ? cream : d === 14 ? '#987c62' : '#a46652'
    box(a, b, w, 2, c)
    box(a, b + h, w, 2, c)
    box(a, b, 2, h, c)
    box(a + w, b, 2, h, c)
  }
  for (let j = 0; j < 8; j++)
    for (let i = -6; i <= 6; i++) {
      const x = cx + i * 16,
        y = 160 * 16 + 29 + 16 * j
      box(x - 8, y - 8, 16, 16, (i + j) % 2 ? '#bab7a6' : '#cecbb9')
      box(x - 8, y - 8, 16, 1, '#e8dfca')
      box(x - 8, y - 8, 1, 16, '#a2917d')
      oval(x, y, 1, 1, '#7a6c68')
    }
  for (let j = 0; j < 5; j++) {
    box(cx - 45 - j, 157 * 16 + j * 3, 90 + 2 * j, 3, brown)
    box(cx - 45 - j, 157 * 16 + j * 3, 90 + 2 * j, 2, stone)
  }
  for (const s of [-1, 1]) {
    for (const dx of [10, 12]) hedge(cx + s * dx * 16, 160 * 16 + 9, 152, true)
    // W01. Pergola over the two long edges. Planks and posts remain
    // visible when bare, with fresh leaves in spring and snow in winter.
    arbour(p, cx + s * 10 * 16, season, s)
    hedge(cx + s * 49, 175 * 16, 173, true)
    hedge(cx + s * 206, 131 * 16 + 9, 447, true)
    // Circular garden on either side of the approach.
    const x = cx + s * 7 * 16,
      y = 179 * 16 + 8
    for (const [r, c] of [
      [24, '#a86b44'],
      [23, '#e6b273'],
      [21, '#d89266'],
      [14, '#eeba7e'],
      [12, '#794f38'],
      [11, shade],
      [9, green],
    ] as const)
      oval(x, y, r, r, c)
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12
      const u = x + Math.round(18 * Math.cos(a)),
        v = y + Math.round(18 * Math.sin(a))
      box(u, v, 2, 1, '#ffdda462')
    }
    for (let i = 0; i < 39; i++) {
      const a = (i * Math.PI * 2) / 39
      hedge(x + Math.round(33 * Math.cos(a)), y + Math.round(26 * Math.sin(a)), 4)
    }
    for (const off of [-1, 1])
      for (let j = 0; j < 28; j++) {
        const a = x + off * (10 + random(16)),
          b = y + random(26) - 14
        if (map.terrain[b >> 4][a >> 4] !== 'grass') continue
        oval(a, b, 3, 2, shade)
        if (season !== 'winter') box(a, b - 2, 2, 2, random(2) ? '#ffcf5a' : '#f67260')
      }
  }
  hedge(cx, 176 * 16 + 5, 140, true)
  diningPlaza(p, season)
  hedge(46 * 16 + 8 - 70, 83 * 16 + 86, 141)
  // Connected boundary, lamp plinths and cycle stands around the teaching zone.
  for (const side of [-1, 1]) {
    const x = cx + side * 182
    for (let j = 0; j < 41; j++) {
      const u = x + side * j * 14
      box(u, 192 * 16, 14, 3, '#704939')
      box(u, 192 * 16 + 6, 14, 2, '#9c6944')
      for (let k = 0; k < 14; k += 4) box(u + k, 192 * 16 - 3, 1, 14, '#3d4445')
      if (j % 3 === 0) {
        box(u - 2, 192 * 16 - 6, 6, 18, brown)
        box(u, 192 * 16 - 6, 3, 18, '#d18b62')
        box(u - 3, 192 * 16 - 7, 8, 3, cream)
      }
    }
    for (const j of [132, 144, 157, 165]) {
      const px = cx + side * 18 * 16,
        y = j * 16
      if (map.terrain[j][56 + side * 18] !== 'grass') continue
      box(px - 11, y - 19, 24, 44, '#937a6388')
      box(px - 13, y - 21, 24, 44, '#cfb391')
      for (let a = 0; a < 4; a++) {
        const v = y - 16 + a * 10,
          u = px - 2 + random(3)
        for (const sign of [-1, 1]) {
          oval(u + sign * 6, v, 4, 4, ink)
          oval(u + sign * 6, v, 2, 3, '#c8ba9e')
          p.line(u, v + 1, u + sign * 6, v, '#6f4130')
        }
        const metal = ['#b14a31', '#397684', '#57647c', '#b6732a'][a]
        p.line(u - 5, v - 4, u + 2, v, metal)
        p.line(u + 1, v + 1, u + 5, v - 6, metal)
        box(u - 6, v - 5, 5, 2, ink)
        box(u + 3, v - 7, 4, 1, ink)
      }
    }
    for (const y of [135, 142, 149, 156, 163, 169]) {
      hedge(cx + side * 203, y * 16, 73, true)
    }
    for (let i = 0; i < 6; i++) {
      const x = cx + side * (102 + random(20)),
        y = 178 * 16 + random(11)
      oval(x, y, 5, 4, shade)
      oval(x, y - 2, 4, 3, green)
    }
  }
  // Xuefu Road runs past the apron; crosswalks stop at its outer edge.
  xuefuStreet(p, season)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = cx + s * (73 + 16 * k)
      box(x - 7, 193 * 16 + 2, 1, 23, cream)
      box(x - 7, 193 * 16 + 2, 16, 1, cream)
      box(x + 8, 193 * 16 + 2, 1, 23, cream)
    }
  }
  boundaryPosts(p)
  eastStreet(p)
  // White crossings and lane dashes stop short of the junctions.
  for (const [a, b, across] of [
    [53, 187, 1],
    [59, 187, 1],
    [54, 172, 1],
    [58, 172, 1],
    [44, 172, 1],
    [68, 172, 1],
    [41, 157, 0],
    [71, 157, 0],
    [41, 133, 0],
    [71, 133, 0],
    [56, 127, 0],
    [56, 103, 0],
    [56, 92, 0],
    [56, 73, 0],
    [56, 53, 0],
    [96, 133, 0],
    [60, 130, 1],
  ]) {
    const x = a * 16 + 8,
      y = b * 16 + 8
    for (let i = -3; i <= 3; i++)
      box(
        x + (across ? -9 : i * 6 - 2),
        y + (across ? i * 6 - 2 : -9),
        across ? 18 : 4,
        across ? 4 : 18,
        '#ffefcf',
      )
  }
  for (let y = 3; y < map.data.height - 2; y++)
    for (let x = 3; x < map.data.width - 3; x++) {
      if (!map.streets[y][x]) continue
      if (x >= 52 && x <= 60 && ((y >= 186 && y <= 189) || (y >= 171 && y <= 173))) continue
      if (!map.centers[y][x] || map.terrain[y][x] !== 'paving' || (x + y) % 2) continue
      const horizontal = map.centers[y][x - 1] && map.centers[y][x + 1]
      const vertical = map.centers[y - 1][x] && map.centers[y + 1][x]
      if (horizontal === vertical || map.terrain[y][x - 1] !== 'paving' || map.terrain[y - 1][x] !== 'paving')
        continue
      if (
        (vertical && map.terrain[y][x + 2] === 'paving') ||
        (horizontal && map.terrain[y + 2][x] === 'paving')
      )
        continue
      box(
        x * 16 + (horizontal ? 1 : 7),
        y * 16 + (horizontal ? 7 : 1),
        horizontal ? 13 : 2,
        horizontal ? 2 : 13,
        '#f4dcaa',
      )
    }
}

function arbour(p: Pen, x: number, season: MapSeason, side: number) {
  const { box, line, oval } = p
  const winter = season === 'winter',
    autumn = season === 'fall'
  const gold = autumn ? '#fac246' : winter ? '#d2e6ee' : '#afcc48'
  const light = autumn ? '#d57c2a' : winter ? '#90aebb' : '#7ab434'
  const deep = autumn ? '#87412b' : winter ? '#586c7f' : '#386b32'
  const top = 162 * 16 + 2
  const base = x - side * 4
  // Side elevation of posts along the rim, all within the grass strip.
  box(base - 9, top + 7, 19, 118, '#25332960')
  box(base - 8, top + 9, 16, 116, '#825948')
  box(base - 7, top + 8, 14, 116, '#c09369')
  for (let j = 0; j < 7; j++) {
    const y = top + 21 + j * 17
    for (const k of [-6, 6]) {
      const u = base + k
      box(u - 2, y - 21, 5, 23, '#543d46')
      box(u - 1, y - 20, 3, 20, '#c09172')
      box(u - 1, y - 20, 2, 19, '#ffe6bb')
      box(u - 2, y - 2, 5, 2, '#fff7d5')
      box(u - 2, y - 4, 5, 2, '#ac7d69')
    }
    if (j % 2 === 0) {
      box(base - 4, y - 9, 9, 5, '#6c4c39')
      box(base - 5, y - 9, 11, 3, '#ffdeaa')
    }
  }
  box(base - 7, top - 2, 14, 110, '#54402c')
  for (let j = 0; j < 109; j += 4) {
    box(base - 10, top + j - 2, 21, 2, winter ? '#d9e3e8' : '#d8ae84')
    box(base - 10, top + j - 2, 21, 1, '#ffefc8')
  }
  for (let i = 0; i < 48; i++) {
    const u = base + side * 4 + Math.round(3 * Math.sin(8.33 * i)),
      v = top + i * 2
    if (winter && i % 5 === 1) continue
    const r = (winter ? 2 : 4) + ((i * 37) % 4)
    oval(u, v + 4, r + 2, r + 1, '#2e4332')
    oval(u, v + 2, r + 1, r + 1, deep)
    oval(u - 1, v, r, r, light)
    for (let k = 0; k < 6; k++) {
      const a = u + Math.round(4 * Math.sin(k * 25 + i)),
        b = v - 3 + ((k * 7 + i) % 6)
      box(a, b, 2, 2, gold)
      if (!k) box(a, b, 2, 1, winter ? '#ffffff' : '#e4ed68')
    }
    if (i % 4 === 0) {
      const a = base - side * 8
      line(a, v, a + side, v + 13, deep)
      for (let k = 1; k <= 4; k++) box(a + (k % 2 ? 1 : -2), v + k * 3, 3, 2, k === 1 ? light : deep)
    }
  }
  const edge = base - side * 8
  box(edge - 1, top, 3, 111, '#543c38')
  box(edge - 1, top, 2, 111, '#ffe7ba')
  for (let k = 0; k < 7; k++) {
    const v = top + 15 * k + 4
    box(edge - 1, v, side * 8, 4, '#584533')
    box(edge - 1, v, side * 9, 2, '#fff4d0')
    box(edge - 2, v + 1, 5, 5, '#6b4e44')
    box(edge - 1, v + 2, 3, 3, '#e3b372')
    box(edge - 2, v, 5, 2, '#ffe2b0')
    if (k % 3 !== 1 || winter) continue
    for (let n = 0; n < 4; n++) oval(edge + side * n, v + 6 + n, 2, 2, n % 2 ? light : deep)
  }
}
