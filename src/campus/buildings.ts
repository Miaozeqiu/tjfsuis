import { illuminated } from './lighting'
import { cityHousing } from './cityHousing'
import { exchange } from './exchange'
import { historicHall } from './historicHalls'
import { museum } from './museum'
import { facade } from './facades'
import type { Prop } from './maps'
import { paint, type Pen } from './paint'

const ink = '#492e39',
  cream = '#ffe9b0',
  ivory = '#fff3cb',
  sand = '#dca56c'
const shade = '#986352',
  red = '#b64e37',
  tile = '#e87545',
  dark = '#763438'

export function clockFace(p: Pen, x: number, y: number, time: number) {
  const { oval, box, line } = p
  for (const [i, c] of [ink, sand, cream, '#364454', '#fff0bf'].entries()) oval(x, y, 12 - i, 12 - i, c)
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI / 6) * i
    box(x + 7 * Math.cos(a), y + 7 * Math.sin(a), 1, 1, ink)
  }
  const hour = ((Math.floor(time / 100) + (time % 100) / 60) * Math.PI) / 6
  line(x, y, x + Math.round(4 * Math.sin(hour)), y - Math.round(4 * Math.cos(hour)), ink)
  const minute = ((time % 100) * Math.PI) / 30
  line(x, y, x + Math.round(6 * Math.sin(minute)), y - Math.round(6 * Math.cos(minute)), ink)
  box(x - 1, y - 1, 3, 3, red)
}

// The northern extension is visible from Olympia Road, behind the
// tower. Curve both eaves in plan and shade across the rolled metal.
function auditoriumRoof() {
  const { box, canvas, ctx } = paint(240, 84)
  const ink = '#493443'
  for (let x = 0; x < 240; x++) {
    const bend = Math.round((x - 120) ** 2 * 0.00081)
    const y = 1 + bend
    box(x, y, 1, 67, ink)
    box(x, y + 2, 1, 63, '#ab9c99')
    box(x, y + 4, 1, 58, '#69616a')
    box(x, y + 5, 1, 5, '#8b848a')
    box(x, y + 10, 1, 7, '#aaa1a2')
    box(x, y + 17, 1, 20, '#beb5b1')
    box(x, y + 18, 1, 3, '#e5d2bd')
    box(x, y + 37, 1, 6, '#9d9293')
    box(x, y + 43, 1, 12, '#81777f')
    if (x % 8 === 0) box(x, y + 3, 1, 59, '#4431448f')
    if (x % 8 === 1) box(x, y + 3, 1, 52, '#ffefcd86')
  }
  for (let j = 0; j < 65; j++) {
    const t = Math.floor(j / 6)
    ctx.clearRect(0, j + 12, t, 1)
    ctx.clearRect(240 - t, j + 12, t, 1)
    for (const x of [t, 238 - t]) box(x, j + 12, 2, 1, ink)
  }
  return canvas
}
export function building(prop: Prop, night: boolean, time: number) {
  if (prop.campus === 'machangdao' && prop.kind === 'hall' && prop.section === 'curve')
    return auditoriumRoof()
  const { kind } = prop
  if (kind === 'dorm' && prop.campus === 'machangdao') return cityHousing(prop, night)
  if (kind === 'museum') return museum(prop, night)
  if (prop.name === '国际交流中心') return exchange(night)
  if (prop.campus === 'machangdao' && (prop.name === '行政楼' || prop.name === '和平楼'))
    return historicHall(prop, night)
  if (kind !== 'clock') return facade(prop, night)
  const w = prop.width * 16,
    m = w / 2
  const h = 149
  const p = paint(w, h, w + h)
  const { box, oval, random } = p

  function cornice(x: number, y: number, width: number) {
    box(x, y, width, 6, ink)
    box(x, y, width, 2, ivory)
    box(x + 1, y + 2, width - 2, 1, sand)
    box(x + 1, y + 3, width - 2, 1, cream)
    for (let i = x + 2; i < x + width - 2; i += 4) box(i, y + 4, 2, 1, shade)
  }
  function pillar(x: number, y: number, height: number, width = 6) {
    box(x, y, width, height, shade)
    box(x + 1, y, width - 2, height, sand)
    box(x + 1, y, width - 4, height, cream)
    for (const a of [y, y + height - 5]) {
      box(x - 1, a, width + 2, 5, shade)
      box(x - 1, a, width + 2, 2, ivory)
      box(x, a + 2, width, 2, sand)
    }
  }
  function roof(x: number, y: number, width: number, height: number) {
    for (let i = 0; i < height; i++) {
      const d = height - i
      box(x + d, y + i, width - d * 2, 1, ink)
      box(x + d + 2, y + i, width - d * 2 - 4, 1, i % 3 === 0 ? red : tile)
      for (let j = x + d + 4; j < x + width - d - 3; j += 6) box(j, y + i, 1, 1, i % 3 === 0 ? dark : red)
      box(x + width - d - i - 2, y + i, i + 1, 1, dark)
    }
    box(x + height, y, width - 2 * height, 2, '#ffad62')
    cornice(x, y + height, width)
  }
  function pediment(x: number, y: number, width: number) {
    const mid = x + width / 2
    for (let i = 0; i < width / 2; i++) {
      const dy = Math.floor(i / 2)
      box(mid - i, y + dy, i * 2 + 1, 4, ink)
      box(mid - i, y + dy, i * 2 + 1, 2, ivory)
    }
    for (let j = 4; j <= width / 4; j++) box(mid - 2 * j + 6, y + j, 4 * j - 11, 1, j % 3 ? red : dark)
    cornice(x, y + Math.floor(width / 4), width)
  }
  function windowAt(x: number, y: number, height: number, arch = false, width = 8) {
    const lit = night && random(4) !== 0
    if (arch) {
      oval(x, y, 5, 5, sand)
      oval(x, y, 4, 4, ink)
      box(x - 1, y - 6, 3, 3, ivory)
    }
    box(x - width / 2 - 1, y, width + 2, height + 2, shade)
    box(x - width / 2, y, width, height, ink)
    box(x - width / 2 + 1, y + 2, width - 2, height - 3, lit ? illuminated('#ffa043') : '#294259')
    box(x - width / 2 + 1, y + 2, width - 3, 3, lit ? illuminated('#fff1a4') : '#528899')
    box(x - width / 2 + 1, y + 2, 1, height - 4, lit ? illuminated('#ffdc69') : '#87afaf')
    box(x - width / 2 + 1, y + 5, width - 2, 1, ink)
    box(x, y, width > 6 ? 1 : 0, height, sand)
    box(x - width / 2 - 1, y + height, width + 2, 1, cream)
    box(x - width / 2, y + height + 1, width, 1, sand)
  }
  function block(x: number, top: number, width: number, floors: number, pitch: number, stone = false) {
    const body = stone ? '#e3b776' : '#ca6341'
    box(x, top, width, h - top, ink)
    box(x + 1, top, width - 2, h - top - 3, body)
    for (let j = top + 1; j < h - 4; j += 3) {
      for (let i = x + 2 + random(7); i < x + width - 6; i += 5 + random(9)) {
        box(i, j, 3 + random(3), 1, random(2) ? '#59283433' : '#ffdf9155')
      }
    }
    box(x + 1, h - 6, width - 2, 4, shade)
    box(x + 1, h - 6, width - 2, 1, cream)
    for (let j = 0; j < floors; j++) {
      const y = top + pitch * j
      box(x + 1, y, width - 2, 2, j === 0 ? dark : sand)
      box(x + 1, y, width - 2, 1, cream)
      const count = Math.floor((width - 8) / (pitch >= 20 ? 14 : 11))
      for (let a = 0; a < count; a++) {
        const u = Math.round(x + 5 + ((a + 0.5) * (width - 10)) / count)
        windowAt(u, y + 5, pitch - 8, pitch > 19, pitch < 17 ? 6 : 8)
      }
    }
    for (const i of [x + 1, x + width - 6]) {
      box(i, top, 5, h - top - 4, sand)
      for (let j = top + 2; j < h - 5; j += 4) box(i, j, 4, 3, cream)
    }
    box(x + width - 2, top, 2, h - top - 1, '#50243a66')
  }
  block(9, 64, w - 18, 0, 0)
  // M60–61. Behind the short returns, each pair of square upper
  // windows flanks the three arched windows of the clock pavilion.
  for (const side of [-1, 1]) {
    for (const k of [40, 54]) {
      const a = m + side * k
      box(a - 6, 67, 13, 2, cream)
      windowAt(a, 69, 15, false, 9)
      windowAt(a, 90, 13, false, 9)
      box(a - 6, 88, 13, 2, sand)
    }
    for (let j = 0; j < 10; j++) box(m + side * 47 - 2, 68 + j * 4, 4, 3, '#a54b38')
  }
  // M05–M08. A stone ground floor with a row of arched windows.
  box(33, 109, w - 66, 35, '#b1876e')
  for (let y = 110; y < 143; y += 4) {
    box(33, y, w - 66, 3, '#deb084')
    for (let a = 35 + (y % 8 ? 5 : 0); a < w - 34; a += 10) box(a, y, 1, 3, '#7956564b')
  }
  cornice(32, 106, w - 64)
  for (const d of [-1, 1]) {
    for (const offset of [47, 62, 77]) windowAt(m + d * offset, 119, 15, true, 9)
    for (const offset of [44, 54, 64, 74]) box(m + d * offset - 2, 139, 5, 4, ink)
  }
  roof(6, 43, w - 12, 16)
  // Mansard dome, iron crest and flagstaff.
  for (let i = 0; i < 31; i++) {
    const r = Math.round(Math.sqrt(1 - ((30 - i) / 40) ** 2) * 46)
    box(m - r, 19 + i, r * 2, 1, ink)
    box(m - r + 2, 19 + i, r * 2 - 4, 1, i % 4 ? red : '#d36644')
    box(m - r + 3, 19 + i, 8, 1, tile)
    box(m + r - 12, 19 + i, 10, 1, dark)
    for (const k of [-2, -1, 0, 1, 2]) box(m + (k * r) / 3, 19 + i, 1, 1, dark)
  }
  for (let i = -30; i <= 30; i += 4) box(m + i, 14, 1, 6, ink)
  box(m - 30, 16, 61, 1, ink)
  box(m, 1, 1, 18, shade)
  box(m + 1, 2, 12, 7, '#bb2730')
  box(m + 1, 2, 8, 5, '#ef4333')
  box(m + 2, 3, 2, 2, cream)
  block(m - 31, 59, 62, 0, 0)
  for (const d of [-19, 0, 19]) {
    windowAt(m + d, 69, 16, true)
    windowAt(m + d, 92, 14)
  }
  for (const i of [-31, -13, 7, 25]) pillar(m + i, 58, 51)
  cornice(m - 34, 54, 68)
  for (const r of [18, 16, 14]) {
    oval(m, 44, r, r, r === 18 ? ink : r === 16 ? cream : shade)
    box(m - r, 44, r * 2 + 1, 10, r === 18 ? ink : r === 16 ? cream : shade)
  }
  clockFace(p, m, 43, time)
  box(m - 3, 25, 7, 5, ivory)
  // The two short returns turn inward from the projecting gables.
  for (const s of [-1, 1]) {
    const join = s === -1 ? 45 : w - 46
    for (let j = 0; j < 15; j++) {
      const a = join - s * j,
        b = 147 - Math.floor(j * 0.83)
      box(a, b - 91, 1, 91, ink)
      box(a, b - 90, 1, 88, s < 0 ? '#7f3535' : '#944536')
      box(a, b - 90, 1, 3, sand)
      box(a, b - 38, 1, 35, s < 0 ? '#946652' : '#bc835d')
      box(a, b - 38, 1, 2, cream)
      box(a, b - 84, 1, 1, shade)
      if (j > 4 && j < 10) {
        box(a, b - 76, 1, 34, sand)
        if (j > 5 && j < 9) box(a, b - 74, 1, 30, night ? illuminated('#e6ac6c') : '#344657')
        box(a, b - 60, 1, 1, sand)
        box(a, b - 26, 1, 17, ink)
      }
      for (let k = 0; k < 12; k++) box(a, b - 101 + k, 1, 1, k % 3 ? dark : '#af5038')
    }
  }
  for (const x of [0, w - 46]) {
    block(x, 58, 46, 0, 0)
    box(x + 8, 64, 30, 46, dark)
    box(x + 10, 66, 27, 43, '#be5638')
    box(x + 12, 68, 24, 40, '#c96242')
    for (let j = 0; j < 20; j++) box(x + 13 + random(19), 70 + random(34), 3, 1, '#ce7048')
    box(x + 1, 112, 44, 32, sand)
    for (let j = 114; j < 144; j += 4) box(x + 1, j, 44, 1, shade)
    for (const i of [x + 2, x + 37]) pillar(i, 57, 88, 7)
    pediment(x, 42, 46)
    // M07: recessed brick panels, with a small triangular side
    // portal on one end and basement vents on the opposite end.
    for (let j = 0; j < 8; j++) for (const d of [3, 38]) box(x + d, 64 + j * 6, 4, 1, shade)
    for (const a of [10, 35]) box(x + a, 69, 1, 34, '#89393a')
    box(x + 11, 103, 25, 1, '#dd7857')
    if (x) {
      box(x + 14, 119, 18, 24, ink)
      box(x + 16, 120, 14, 21, '#713839')
      box(x + 23, 121, 1, 20, shade)
      for (const a of [10, 33]) pillar(x + a, 118, 25, 4)
      pediment(x + 7, 106, 32)
      for (let j = 0; j < 3; j++) {
        box(x + 9 - j, 142 + j * 2, 28 + j * 2, 2, shade)
        box(x + 9 - j, 142 + j * 2, 28 + j * 2, 1, cream)
      }
    } else for (let k = 0; k < 3; k++) box(x + 12 + k * 8, 137, 5, 4, ink)
  }
  for (let i = -1; i <= 1; i++) windowAt(m + i * 17, 119, 17, true, 9)
  for (const i of [-29, -24, -12, -7, 4, 9, 21, 26]) pillar(m + i, 114, 28, 4)
  box(m - 33, 141, 66, 7, shade)
  for (let j = 0; j < 4; j++) box(m - 34 - j, 140 + 2 * j, 68 + j * 2, 1, cream)
  cornice(m - 35, 111, 70)
  for (let i = -32; i <= 32; i += 4) box(m + i, 105, 2, 7, cream)
  box(m - 35, 104, 70, 2, ivory)
  for (const side of [-1, 1]) {
    for (const offset of [36, 53, 69]) {
      const x = m + side * offset
      oval(x, 145, 9, 3, '#324537')
      oval(x, 143, 8, 3, '#52632e')
      oval(x - 1, 141, 6, 2, '#93a13e')
      box(x - 2, 140, 3, 1, '#c9c84f')
    }
  }
  return p.canvas
}

// South elevation from the museum forecourt, M69–70. The northern
// colonnade remains visible from the fountain side of the building.
export function historyFront(night: boolean) {
  const p = paint(144, 48, 287)
  const { box, oval, line, ctx } = p
  const glass = night ? illuminated('#ffcb70') : '#4a6678'
  const light = night ? illuminated('#fff0ac') : '#92b0b8'
  const steel = '#32313d'
  box(0, 0, 144, 45, ink)
  box(1, 1, 142, 42, sand)
  for (let j = 0; j < 10; j++) {
    box(1, 3 + j * 4, 142, 1, '#a77857')
    for (let x = 4 + 5 * (j % 2); x < 142; x += 10) box(x, 4 + j * 4, 1, 3, '#b68765')
  }
  box(0, 0, 144, 3, cream)
  box(0, 3, 144, 2, shade)
  box(0, 34, 144, 2, cream)
  box(0, 42, 144, 2, shade)
  for (let k = -4; k <= 4; k++) {
    const u = 72 + k * 16
    oval(u, 15, 6, 7, cream)
    oval(u, 15, 5, 6, ink)
    box(u - 5, 15, 11, 16, ink)
    oval(u, 15, 4, 5, light)
    box(u - 4, 15, 9, 15, glass)
    for (let i = -3; i <= 3; i += 3) box(u + i, 15, 1, 15, steel)
    box(u, 10, 1, 20, ink)
    box(u - 5, 15, 10, 1, ink)
    box(u - 5, 22, 10, 1, ink)
    box(u - 6, 31, 13, 2, cream)
    if (k) box(u - 4, 37, 9, 4, steel)
  }
  box(64, 21, 17, 24, ink)
  for (const x of [65, 73]) {
    box(x, 22, 7, 22, '#713d2b')
    box(x + 1, 24, 5, 9, glass)
    box(x + 1, 24, 4, 2, light)
    box(x + 1, 35, 5, 7, dark)
  }
  box(69, 34, 1, 3, cream)
  box(74, 34, 1, 3, cream)
  box(59, 44, 27, 3, shade)
  box(60, 44, 25, 1, cream)
  for (let i = 0; i < 8; i++) {
    box(61 - i, 18 + i, 23 + i * 2, 1, steel)
    box(62 - i, 18 + i, 21 + i * 2, 1, i % 2 ? '#c1dbd7' : '#8cacae')
  }
  for (let j = -3; j <= 3; j++) line(72 + j * 3, 18, 72 + j * 6, 25, steel)
  box(53, 25, 39, 3, steel)
  for (let j = 0; j < 9; j++) box(55 + j * 4, 26, 2, 1, cream)
  line(54, 28, 61, 35, steel)
  line(90, 28, 83, 35, steel)
  box(15, 26, 34, 20, steel)
  box(17, 33, 31, 11, glass)
  for (let x = 18; x < 47; x += 6) box(x, 33, 1, 11, dark)
  box(13, 23, 36, 10, ink)
  box(14, 24, 34, 8, '#855031')
  ctx.font = 'bold 8px "Songti SC", serif'
  ctx.fillStyle = night ? illuminated('#ffdc91') : cream
  ctx.textAlign = 'center'
  ctx.fillText('校史馆', 31, 31)
  box(4, 34, 10, 12, steel)
  box(5, 35, 8, 6, cream)
  box(46, 18, 7, 28, ivory)
  for (let j = 0; j < 6; j++) {
    box(47, 20 + j * 4, 5, 1, steel)
    box(47, 21 + j * 4, 3, 1, shade)
  }
  return p.canvas
}
