import { illuminated } from './lighting'
import { paint, type Pen } from './paint'
import { dormProfile } from './binhaiPlan'

const outline = '#472841',
  cream = '#ffedcc',
  shade = '#89636a',
  roofShade = '#772f42'

// Deep tiled slopes with a narrow ridge. Small breaks in the highlights
// keep long roofs readable at the 1:1 overview scale.
function tiles({ box, random }: Pen, x: number, w: number, vents: boolean) {
  for (let j = 0; j < 26; j++) {
    const dx = Math.floor((26 - j) / 5),
      left = x + dx,
      span = w - 2 * dx
    box(left, 3 + j, span, 1, outline)
    box(
      left + 1,
      3 + j,
      span - 2,
      1,
      ['#df6645', '#ce5140', '#c3493c', '#ba433f', '#9a393d', '#8a3440'][Math.floor(j / 5)],
    )
    for (let i = x + 7 + (j % 10 < 5 ? 2 : 0); i < x + w - 6; i += 6) {
      box(i, j + 3, 1, 1, '#6c213742')
      if (j % 5 < 3) box(i + 1, j + 3, 1, 1, '#ffb75651')
      if (j % 5 === 4) box(i - 3, j + 3, 6, 1, '#74263965')
      if (j % 5 === 0 && random(3)) box(i - 2, j + 3, 3, 1, '#ffb17881')
    }
    box(left + 1, j + 3, 2, 1, '#ffc183')
    box(left + span - 4, j + 3, 3, 1, roofShade)
  }
  box(x + 3, 1, w - 6, 4, outline)
  box(x + 4, 2, w - 8, 2, '#bd4938')
  box(x + 4, 2, w - 8, 1, '#ffa15c')
  for (let i = x + 6; i < x + w - 6; i += 7) box(i, 2, 1, 2, roofShade)
  if (vents)
    for (let i = x + 16; i < x + w - 8; i += 25) {
      box(i + 1, 7, 7, 2, roofShade)
      box(i, 0, 6, 8, outline)
      box(i + 1, 2, 3, 5, '#d4875b')
      box(i - 1, 0, 8, 3, outline)
      box(i, 1, 6, 1, '#fbb973')
    }
  box(x, 28, w, 7, outline)
  box(x + 1, 29, w - 2, 2, cream)
  box(x + 1, 31, w - 2, 1, '#c38e74')
  box(x + 1, 32, w - 2, 2, '#703944')
  for (let a = x + 4; a < x + w - 4; a += 6) box(a, 32, 2, 2, '#d6a479')
}

function windowBay(p: Pen, x: number, y: number, w: number, night: boolean, deep: boolean) {
  const { box, random } = p
  const light = night && random(10) > 3
  const color = light ? illuminated('#ffbc53') : ['#6484ae', '#517494', '#7c89ad', '#779db5'][random(4)]
  box(x, y, w, 10, deep ? '#743947' : '#ad5452')
  const start = x + 2,
    span = w - 4
  box(start - 1, y + 1, span + 2, 8, deep ? '#ad8074' : '#f0ccac')
  box(start, y + 1, span, 7, outline)
  box(start + 1, y + 2, span - 2, 6, light ? illuminated('#e68642') : '#343851')
  box(start + 1, y + 2, span - 2, 3, color)
  box(start + 1, y + 2, 2, 4, light ? illuminated('#fff5a6') : '#a4ced2')
  const mid = start + Math.floor(span / 2)
  box(mid, y + 1, 1, 7, deep ? '#bd9f90' : '#edb791')
  if (random(5) === 0) box(mid + 1, y + 2, 2, 5, light ? illuminated('#ffdc89') : '#b4a3a0')
  box(x, y, w, 2, '#431e343e')
}

// A23 and P10. The paired balconies are interrupted by narrow lit
// landing windows. Their vertical brick piers project through the eave.
function lakeFront(p: Pen, w: number, night: boolean, floor: number) {
  const { box } = p
  const y = 34 + floor * 11,
    pitch = (w - 12) / 5
  for (let i = 0; i < 5; i++) {
    const a = Math.round(6 + pitch * i),
      b = Math.round(6 + pitch * (i + 1))
    const mid = Math.floor((a + b) / 2)
    for (const [x, width] of [
      [a + 4, mid - a - 4],
      [mid, b - mid - 4],
    ]) {
      windowBay(p, x, y, width, night, true)
      box(x, y + 7, width, 4, outline)
      box(x + 1, y + 8, width - 2, 2, '#90aeb3')
      for (let t = x + 3; t < x + width - 1; t += 4) box(t, y + 8, 1, 2, shade)
      if (floor === 5) for (let j = x + 1; j < x + width; j += 2) box(j, y + 1, 1, 8, outline)
      else {
        box(x + 1, y + 4, 4, 3, '#ecdbb4')
        box(x + 2, y + 5, 2, 2, shade)
      }
    }
    for (const x of [a, b - 4]) {
      box(x, y, 4, 11, '#b95e55')
      box(x, y, 1, 11, '#ed9074')
      box(x + 1, y + 1, 3, 7, shade)
      box(x + 1, y + 1, 2, 6, cream)
      box(x + 2, y + 2, 1, 4, night ? illuminated('#ffdc89') : '#537188')
    }
  }
}

function serviceEnd(p: Pen, w: number, rows: number, night: boolean, lake: boolean) {
  const { box, line } = p
  // Foreshorten just the outer bay. Keep the entrance axis unchanged.
  for (let k = 0; k < 22; k++) {
    const x = w - 23 + k,
      top = 14 - Math.round(Math.min(11, k, 21 - k) * 0.8)
    const base = 34 + rows * 11 - Math.round(k * 0.64)
    if (k > 10) p.ctx.clearRect(x, 0, 1, top)
    p.ctx.clearRect(x, base, 1, p.canvas.height - base)
    box(x, top, 1, base - top + 1, outline)
    box(x, top + 1, 1, base - top - 3, k % 4 === 0 ? '#ad5050' : '#b45651')
    box(x, top + 1, 1, 2, cream)
    box(x, base - 3, 1, 2, shade)
  }
  p.ctx.clearRect(w - 1, 0, 1, p.canvas.height)
  box(w - 23, 14, 1, rows * 11 + 20, roofShade)
  line(w - 23, 14, w - 13, 4, '#ffb26b')
  line(w - 13, 4, w - 2, 14, outline)
  line(w - 23, 14, w - 23, 33, shade)
  box(w - 2, 15, 1, rows * 11 + 5, outline)
  for (let j = 0; j < rows; j++) {
    const y = j * 11 + 22
    const x = lake ? w - 14 : w - 20
    box(x, y, 5, 9, cream)
    box(x + 1, y + 1, 3, 7, night ? illuminated('#ffbc53') : '#395b73')
    box(x + 2, y + 1, 1, 5, '#f8cfa6')
    if (j !== rows - 1) {
      box(x - 1, y + 5, 9, 5, outline)
      box(x, y + 6, 6, 3, '#7fa8ac')
      box(x - 1, y + 5, 8, 1, '#c7dad4')
      box(x + 2, y + 6, 1, 3, shade)
    }
    if (!lake) {
      box(w - 11, y - 1, 2, 6, cream)
      box(w - 11, y, 1, 4, night ? illuminated('#ffc96c') : '#454258')
      box(w - 12, y - 2, 5, 1, '#ac9fa1')
      for (const u of [-6, -4]) for (const d of [-1, 1]) box(w + u, y + d, 1, 1, outline)
    }
  }
}
export function apartment(width: number, id: number, night: boolean, rear = false) {
  const { floors, lakeside, terrace, lattice } = dormProfile(id)
  const h = 39 + floors * 11,
    p = paint(width, h, id)
  const { box, oval, random } = p
  const body = lattice ? '#93404a' : lakeside ? '#df8772' : '#c96a60'
  const edge = terrace ? 16 : 0,
    bays = Math.floor((width - 8) / 18)
  const base = h - 5
  box(2, 30, width - 4, base - 27, outline)
  box(3, 31, width - 6, base - 29, body)
  box(3, base, width - 6, 3, shade)
  for (let j = 0; j < floors; j++) {
    const y = 34 + j * 11,
      last = j === floors - 1
    if (lakeside) lakeFront(p, width, night, j)
    else
      for (let i = 0; i < bays; i++) {
        const x = 4 + Math.round((i * (width - 8)) / bays),
          right = 4 + Math.round(((i + 1) * (width - 8)) / bays)
        const w = right - x
        const pier = lattice ? 2 : i % 2 ? 4 : 1
        const a = x + pier,
          span = w - pier
        windowBay(p, a, y, span, night, lattice)
        box(x, y, 1, 11, lattice ? cream : '#ffa583')
        box(x + pier - 1, y, 1, 11, lattice ? '#c59883' : shade)
        if (lattice && (!j || last)) {
          for (let u = a + 1; u < right; u += 3) box(u, y + 2, 1, 8, '#34253cbb')
          box(a, y + 6, span, 1, outline)
        } else {
          box(a, y + 7, span, 4, lattice ? '#d6b9a6' : '#be9892')
          box(a, y + 7, span, 1, cream)
          if (!lattice) for (let t = 1; t < span; t += 4) box(a + t, y + 7, 1, 3, shade)
          if (j && !last && random(10) === 1) {
            const u = a + 2
            box(u, y + 6, 4, 4, random(2) ? '#6397c9' : '#efad4f')
            box(u, y + 6, 4, 1, cream)
          }
        }
        box(lattice ? x : a, y + 10, lattice ? w : span, 1, lattice ? cream : roofShade)
        if (!last && random(4) !== 0) {
          const u = i % 2 ? right - 6 : a + 1
          box(u, y + 5, 5, 4, outline)
          box(u, y + 5, 5, 3, '#e4d3b7')
          box(u + 1, y + 6, 2, 2, '#6b6471')
        }
      }
    if (lattice && last) {
      box(2, y - 1, width - 4, 2, outline)
      box(3, y - 1, width - 6, 1, '#e09b4f')
    }
  }
  if (terrace)
    for (const x of [1, width - edge - 2]) {
      box(x, 22, edge + 1, 22, outline)
      box(x + 1, 23, edge - 1, 17, '#674455')
      box(x + 2, 24, edge - 3, 14, '#98675e')
      box(x, 37, edge + 1, 7, roofShade)
      box(x, 37, edge + 1, 2, cream)
      box(x + 1, 39, edge - 1, 4, body)
    }
  tiles(p, edge, width - 2 * edge, lakeside)
  for (const x of [4, width - 7]) {
    box(x, terrace ? 44 : 34, 2, base - (terrace ? 44 : 34), roofShade)
    box(x, terrace ? 44 : 34, 1, base - (terrace ? 44 : 34), '#e29978')
  }
  if (lakeside) {
    for (let i = 0; i <= 5; i++) {
      const u = Math.round(6 + ((width - 12) * i) / 5)
      box(u - 4, 26, 8, 9, '#af524c')
      box(u - 4, 25, 8, 1, cream)
      box(u - 4, 26, 1, 8, '#ef9c79')
      box(u + 3, 26, 1, 8, roofShade)
    }
  }
  if (!lattice && !terrace) serviceEnd(p, width, floors, night, lakeside)
  if (rear) return p.canvas
  // Glass double door, shallow canopy and two steps. The name is
  // painted by the map renderer at the current zoom.
  const cx = width / 2
  box(cx - 14, h - 24, 28, 20, outline)
  for (const s of [-1, 1]) {
    const x = s === 1 ? cx + 1 : cx - 8
    box(x, h - 22, 7, 18, '#d59866')
    box(x + 1, h - 20, 5, 14, night ? illuminated('#fbac5e') : '#3e4c71')
    box(x + 1, h - 20, 5, 5, night ? illuminated('#ffe192') : '#78a7bd')
    box(x + 3 - 2 * s, h - 12, 1, 3, cream)
    box(cx + 11 * s - 1, h - 23, 3, 18, cream)
    box(cx + 11 * s, h - 22, 2, 17, '#c48c76')
    box(cx + 16 * s - 2, h - 18, 5, 6, outline)
    box(cx + 16 * s - 1, h - 17, 3, 4, night ? illuminated('#ffdc61') : '#faaf53')
  }
  box(cx - 17, h - 26, 34, 5, outline)
  box(cx - 16, h - 25, 32, 2, cream)
  for (let i = 0; i < 2; i++) {
    box(cx - 14 - i * 2, h - 5 + i * 2, 28 + i * 4, 3, shade)
    box(cx - 14 - i * 2, h - 5 + i * 2, 28 + i * 4, 1, '#ffdaad')
  }
  for (let x = 8; x < width - 6; x += 5 + random(8)) {
    if (Math.abs(x - cx) < 23) continue
    const r = random(3) + 3
    oval(x, h - 4, r + 1, 3, '#334338')
    oval(x, h - 6, r, r - 1, '#587039')
    oval(x - 1, h - 8, r - 1, r - 2, '#8fa73b')
    box(x - 2, h - 9, 2, 1, '#c6ce58')
  }
  return p.canvas
}

// The tiled west wing joins the two ridges without a phantom gable or door.
export function dormLink() {
  const p = paint(48, 144, 14)
  const { box } = p
  box(0, 0, 48, 144, outline)
  for (let i = 1; i < 47; i++) {
    box(i, 0, 1, 144, ['#f48654', '#d3543f', '#c44738', '#a23c3d', '#8e3138', '#732939'][Math.floor(i / 8)])
    for (let j = i % 8 < 4 ? 2 : 5; j < 144; j += 6) box(i, j, 1, 1, '#5f1d3e4d')
    if (i % 4 === 0) box(i, 0, 1, 144, '#5f23375e')
  }
  for (const x of [1, 22, 45]) box(x, 0, 2, 144, x === 22 ? '#ffad6c' : cream)
  return p.canvas
}
