import * as T from 'three'
import { residentialGround } from './residentialGround'
import { outskirts, windbreaks } from './outskirts'
import { pattern } from '../binhai3d/model'

// The distant fronts are only a few pixels per window. Bake the reveals,
// frames, enclosed balconies and curtain variations into one repeating atlas.
// Floor and bay counts still follow the dimensions of each individual block.
function fronts(limit?: number) {
  return pattern(1024, 1024, (c) => {
    let seed = 163
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
    const fill = (ink: string, x: number, y: number, w: number, h: number) => {
      c.fillStyle = ink
      c.fillRect(x, y, w, h)
    }
    for (let style = 0; style < 4; style++) {
      c.save()
      c.translate((style % 2) * 512, Math.floor(style / 2) * 512)
      const shop = style === 3,
        balcony = style === 1,
        glass = style === 2
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const x = i * 128,
            y = j * 128
          const w = shop ? 119 : glass ? 126 : balcony ? 112 : i === 2 ? 53 : 79
          const h = shop ? 91 : glass ? 100 : balcony ? 82 : 65
          const left = x + (128 - w) / 2,
            top = y + (shop ? 36 : glass ? 10 : 20)
          fill('#f1ede6', x, y, 128, 128)
          fill('#332e3544', x, y, 128, balcony ? 11 : 4)
          fill('#483c4150', left - 1, top + 6, w + 5, h + 4)
          fill('#faf6f0', left - 3, top - 3, w + 6, h + 6)
          fill('#37353a', left, top, w, h)
          const cols = glass || shop ? 3 : balcony ? 4 : w > 72 ? 3 : 2
          for (let k = 0; k < cols; k++) {
            const u = left + 2 + (k * (w - 3)) / cols,
              span = (w - 3) / cols - 2
            const tone = random()
            const grad = c.createLinearGradient(0, top, 0, top + h)
            grad.addColorStop(0, tone < 0.25 ? '#36404b' : tone < 0.65 ? '#8ca1af' : '#c7d4db')
            grad.addColorStop(0.44, tone < 0.4 ? '#464653' : '#7894a3')
            grad.addColorStop(1, tone < 0.58 ? '#20262c' : '#4f5051')
            c.fillStyle = grad
            c.fillRect(u, top + 2, span, h - 4)
            if (tone > 0.77 && !shop && !glass) fill('#e9d2bbad', u, top + 2, span * 0.82, h - 4)
            fill('#efeae4', u - 2, top + 2, 1.7, h - 4)
          }
          fill('#34344659', left, top, w, 9)
          fill('#eee6da', left, top + h * 0.34, w, 2)
          if (shop) {
            fill(
              ['#8a3432', '#2c505d', '#494547', '#a56636', '#476773', '#a54236'][(i + j * 3) % 6],
              x + 2,
              y + 3,
              124,
              29,
            )
            fill('#231e2580', x + 2, y + 32, 124, 7)
            for (let k = 0; k < 4; k++) fill('#e8e4da75', x + 8 + k * 28, y + 67, 22, 3)
          } else if (!glass) {
            fill('#fffcf3', left - 4, top + h + 1, w + 8, 4)
            if (random() < 0.37) {
              fill('#4c444380', x + 5, y + 89, 31, 24)
              fill('#dddcd1', x + 4, y + 85, 29, 19)
              fill('#727776', x + 10, y + 88, 14, 12)
            }
          }
        }
      c.restore()
    }
  }, limit)
}

type Part = {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  ink: string
  type: number
  floors: number
  yaw: number
  tilt: number
}

// Reference anchors A07 (east), A25 (south), A03/G12 (west), P31 (SE).
// Outlying heights and spacing represent the angular skyline, not a survey.
export function district(
  scene: T.Scene,
  roof: T.Texture,
  road: T.Texture,
  sun: T.Vector3,
  branches?: T.Texture,
  limit?: number,
) {
  const shadows: { x: number; z: number; w: number; h: number; d: number }[] = []
  let seed = 229
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = (palette: string[]) => palette[Math.floor(rand() * palette.length)]
  const groups = new Map<string, Part[]>()
  // Split the panorama into cullable patches. These don't participate in
  // campus shadow maps, collision, driving or the moving window geometry.
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ink: string,
    type = -1,
    floors = 0,
    yaw = 0,
    tilt = 0,
  ) {
    const key = Math.floor((x + 130) / 820) + '/' + Math.floor((z + 240) / 820)
    let parts = groups.get(key)
    if (!parts) {
      parts = []
      groups.set(key, parts)
    }
    parts.push({ x, y, z, w, h, d, ink, type, floors, yaw, tilt })
  }
  const brick = ['#cc8b74', '#c78a7b', '#b07668', '#e0b3a0']
  const light = ['#ded8ca', '#d7d0bf', '#d7d5c9', '#c0b8af', '#e4d2c1']
  const red = ['#993d39', '#88413a', '#a7493c', '#8c393c']
  function slab(x: number, z: number, w: number, d: number, color: string, y = 0.045) {
    box(x, y - 0.055, z, w, 0.11, d, color)
  }
  const landmarks: [number, number][] = []
  function high(x: number, z: number, w: number, d: number, floors: number, finish: string, office = false) {
    landmarks.push([x, z])
    const h = floors * 3.04
    box(x, h * 0.5, z, w, h, d, finish, office ? 2 : 0, floors)
    const n = Math.max(2, Math.floor(w / 11))
    const pitch = w / n
    const strip = office ? '#ddcbb9' : pick(['#e0d6ca', '#ac7362', '#d3b5a2', '#c7b8a5'])
    for (let i = 0; i < n; i++) {
      const u = x + pitch * (i + 0.5 - n * 0.5)
      const forward = i % 2 === 0
      const h2 = h + (i === n - 1 || i === 0 ? 1.1 : 0)
      box(u, h2 * 0.5, z, pitch * 0.56, h2, d + 3.5, i % 2 ? finish : strip, office ? 2 : 1, floors)
      box(u, h2 + 0.45, z + (forward ? 1 : -1), pitch * 0.68, 1.04, d + 2.65, '#ccc0b6')
    }
    box(x, h + 0.31, z, w + 1, 0.76, d + 0.95, '#ac9b92')
    const lift = 2.1 + rand() * 2.7
    box(x - w * 0.12, h + lift * 0.5, z, w * 0.34, lift, d * 0.54, finish)
    box(x - w * 0.12, h + lift, z, w * 0.36, 0.56, d * 0.59, '#938177')
    if (floors > 12) box(x + w * 0.16, h + 2, z, 1.1, 5, 1.1, '#827b75')
    slab(x, z, w + 5, d + 7, '#7b7d68')
  }

  function pitched(x: number, z: number, w: number, d: number, y: number, color: string) {
    const tilt = 0.365,
      span = (d / 2 + 0.57) / Math.cos(tilt)
    for (const side of [-1, 1]) {
      box(
        x,
        y + span * 0.5 * Math.sin(tilt),
        z + side * (d / 2 + 0.57) * 0.5,
        w + 0.82,
        0.44,
        span + 0.11,
        color,
        4,
        0,
        0,
        side * tilt,
      )
    }
    box(x, y + span * Math.sin(tilt), z, w + 1, 0.45, 0.55, '#d2907b')
    box(x, y + 0.52, z, w - 0.18, 1.1, d * 0.61, '#c3ac9b')
    box(x, y + 1.36, z, w - 0.22, 0.94, d * 0.28, '#cfbcac')
  }
  function terrace(x: number, z: number, w: number, floors: number, shop = false) {
    const d = shop ? 18 : 14.2
    const h = 3.04 * floors,
      body = pick(brick)
    if (x < 246) shadows.push({ x, z, w, d: d + 1.8, h: h + 2 })
    else slab(x, z, w + 3.5, d + 5.2, '#676859')
    const start = shop ? 4 : 0
    box(x, start + (h - start) / 2, z, w, h - start, d, body, 0, floors - (shop ? 1 : 0))
    if (shop) {
      box(x, 2, z, w, 4, d + 0.42, '#ffffff', 3, 1)
      box(x, 3.08, z - d / 2 - 0.42, w + 0.12, 0.19, 1.05, '#f4ecdb')
      box(x, 4.14, z, w + 0.72, 0.47, d + 0.86, '#eae5de')
    }
    const bays = Math.round(w / 10)
    for (let i = 0; i < bays; i++) {
      const u = x + w * ((i + 0.5) / bays - 0.5)
      const width = (w / bays) * 0.54
      box(
        u,
        start + (h - start) / 2,
        z,
        width,
        h - start,
        d + 2.01,
        i % 2 === 1 ? '#efded4' : '#e8d6bb',
        1,
        floors - (shop ? 1 : 0),
      )
      box(u, h - 0.16, z, width + 0.68, 0.57, d + 2.66, '#e7decf')
      if (i % 2 === 0) {
        box(u, h + 1.78, z + 1.33, 1, 3.88, 1.33, '#c2a592')
        box(u, h + 3.75, z + 1.33, 1.45, 0.24, 1.74, '#59565b')
      }
    }
    box(x, h - 0.16, z, w + 1, 0.54, d + 0.92, '#f2e6d5')
    pitched(x, z, w, d, h, pick(red))
  }
  // A25: residential courts are broken up by cross streets. The low shop
  // frontage faces the parallel road, while the taller bays turn into the courts.

  for (let i = 0; i < 17; i++) {
    const x = -893 + i * 69
    if (Math.abs(x + 112) < 31) {
      continue
    }
    const length = 50 + rand() * 10
    terrace(x, 314, length, i % 3 === 0 ? 3 : 4, true)
    for (let j = 0; j < 5; j++) {
      if ((i + j * 9) % 23 === 7) continue
      const z = 360 + j * 45
      terrace(x + (rand() - 0.5) * 5, z, 47 + rand() * 8, (i % 5 === 4 ? 5 : 6) + (j % 4 === 3 ? 1 : 0))
    }

    for (let k = 0; k < 8; k++) {
      const u = x - 24 + k * 6.8
      if (rand() < 0.34) continue
      const paint = pick(['#dcded8', '#6c7581', '#386081', '#4c4543', '#f1eae0'])
      box(u, 0.58, 300, 1.87, 1.08, 4.48, paint)
      box(u, 1.16, 300, 1.73, 0.58, 2.58, '#53616c')
      box(u, 1.48, 300, 1.68, 0.12, 2.24, paint)
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = -1040 + i * 69
    if (Math.abs(x - 270) < 45 || Math.abs(x + 134) < 36) continue
    for (let j = 0; j < 3; j++) {
      if ((i + j * 7) % 13 === 5) continue
      const z = 611 + j * 52 + rand() * 6
      const n = 4 + Math.floor(rand() * 3)
      const w = 45 + rand() * 12
      if (x < 246) shadows.push({ x, z, w, d: 17, h: n * 3.04 + 2 })
      box(x, n * 1.52, z, w, n * 3.04, 17, pick(light), 0, n)
      if (j !== 1) pitched(x, z, w, 17, n * 3.04, pick(red))
      else box(x, n * 3.04, z, w + 1, 0.92, 18, '#b79f95')
    }
  }
  // No wall of high-rises directly behind the red roofs. The sparse
  // taller landmarks in A25 are set back behind multiple lower streets.
  for (const [x, z, w, d, n] of [
    [-862, 859, 48, 20, 11],
    [-811, 867, 45, 19, 11],
    [-691, 988, 33, 24, 13],
    [-417, 822, 46, 22, 9],
    [-330, 1162, 51, 25, 14],
    [-65, 973, 35, 22, 12],
    [-13, 979, 36, 22, 12],
    [36, 973, 35, 22, 12],
    [439, 845, 59, 19, 10],
    [513, 839, 63, 18, 10],
  ])
    high(x, z, w, d, n, pick(light))
  // The narrow warm-toned vertical facade and the adjoining lower complex
  // in A07 sit just beyond the SE corner, either side of the main road.
  high(331, 180, 31, 19, 14, '#c48372', true)
  for (const [x, z, w, d, n] of [
    [395, 177, 64, 26, 5],
    [471, 178, 68, 24, 4],
    [548, 175, 60, 23, 5],
    [627, 174, 45, 20, 6],
    [354, 311, 83, 24, 5],
    [452, 309, 86, 28, 6],
    [590, 305, 89, 25, 4],
  ])
    high(x, z, w, d, n, pick(light), true)
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      const x = 352 + i * 70,
        z = 372 + j * 59
      if (i === 1 && j === 1) continue
      terrace(x, z, 51 + rand() * 6, 4 + ((i + j) % 3))
    }
  }
  for (let k = 0; k < 9; k++) {
    const x = 749 + (k % 3) * 66,
      z = 42 - Math.floor(k / 3) * 100
    high(x, z, 53, 20, 5 + (k % 3), pick(light), true)
  }

  // Industrial roofs run east along the existing lanes (B01, A07).
  // Keep the water side lower, and step up groups of towers beyond it.
  for (let i = 0; i < 11; i++) {
    const z = 128 - i * 92
    for (let j = 0; j < 3; j++) {
      const x = 992 + j * 127 + (rand() - 0.5) * 14
      const height = 7 + rand() * 6
      box(x, height / 2, z, 104, height, 49, pick(light), 0, 2)
      const sheet = pick(['#a9b8bb', '#688ca9', '#b4b5ab', '#88adbf'])
      box(x, height, z, 106, 0.93, 52, sheet)
      for (let k = -1; k <= 1; k++) box(x, height + 0.76, z + k * 15, 94, 0.55, 2, '#ccd0c5')
    }
    slab(1049, z - 36, 526, 11, '#818585', 0.058)
  }
  for (const [x, z, h] of [
    [827, 277, 49],
    [1431, 401, 64],
    [1630, -310, 76],
    [-620, 1249, 66],
    [-572, 1233, 69],
  ]) {
    for (let k = 0; k < 6; k++)
      box(x, (h * (k + 0.5)) / 6, z, 2.05, h / 6, 2.05, k % 2 ? '#bf7769' : '#e6dace')
  }
  for (const [x, z, n, dx, dz, floors] of [
    [1141, 398, 7, 65, 8, 13],
    [909, 643, 5, 10, 76, 12],
    [1431, 83, 6, 12, -72, 11],
    [1624, -481, 5, 19, -67, 9],
    [-845, -1116, 4, 63, 5, 7],
    [-1130, -936, 7, 64, -4, 12],
    [-1420, -709, 7, -3, 74, 8],
    [-1404, 293, 7, 60, -6, 7],
    [-972, 1406, 10, 73, 5, 12],
    [56, 1580, 7, 74, -3, 14],
    [788, 1328, 7, 63, 8, 17],
  ]) {
    for (let i = 0; i < n; i++)
      high(x + dx * i, z + dz * i, 41 + rand() * 7, 19, floors + Math.floor(rand() * 3), pick(light))
  }
  // Continue the low rooftops behind the terraces. Separate the distant
  // streets with breaks between blocks instead of a solid horizon strip.
  for (let row = 0; row < 10; row++) {
    const z = 769 + row * 85
    for (let col = 0; col < 31; col++) {
      const x = -1199 + col * 77
      if (Math.abs(x - 275) < 46 || rand() < 0.21) continue
      const v = z + rand() * 14
      if (landmarks.some(([u, w]) => Math.abs(u - x) < 70 && Math.abs(w - v) < 37)) continue
      const h = 3 + Math.round(rand() * 4)
      const length = 39 + rand() * 26
      box(x, h * 1.51, v, length, h * 3.02, 20, pick(light), 0, h)
      box(x, h * 3.02, v, length + 1.61, 0.98, 21.6, rand() > 0.7 ? pick(red) : '#a59a92')
    }
  }
  // Streets seen across the reservoir (A03), south (A25) and east
  // (A07). Leave the view cone from the gate through the dorms open.
  // Neighbouring blocks share finishes and a roof line, with occasional
  // gaps between courts. Far parapets need only a silhouette and a lift.
  for (const [x, z, cols, rows, floors] of [
    [-2260, -880, 6, 4, 9],
    [-1930, -445, 5, 4, 7],
    [-2100, 132, 8, 3, 12],
    [-1960, 644, 5, 3, 9],
    [-1610, 1050, 5, 3, 7],
    [-1440, 1490, 8, 3, 13],
    [-964, 1780, 5, 3, 8],
    [-450, 1930, 6, 2, 11],
    [190, 1810, 7, 4, 8],
    [810, 1630, 4, 3, 16],
    [1240, 1240, 8, 4, 9],
    [1580, 759, 6, 4, 15],
    [1835, 354, 6, 3, 11],
    [1790, -177, 5, 4, 16],
    [1880, -753, 6, 4, 9],
    [-997, -1850, 4, 2, 11],
    [1570, -1970, 3, 2, 8],
  ]) {
    const finish = pick(light)
    for (let j = 0; j < rows; j++) {
      const shift = rand() * 30
      const pitch = 62 + rand() * 14
      const n = floors + Math.floor(rand() * 4) - 2
      for (let i = 0; i < cols; i++) {
        if (rand() < 0.19) continue
        const u = x + i * pitch + shift,
          v = z + j * 84 + i * 2
        const w = 29 + rand() * 23,
          d = 17 + rand() * 9
        const f = n + (rand() < 0.2 ? 2 : 0),
          h = f * 3.04
        box(u, h / 2, v, w, h, d, finish, 0, f)
        box(u - w * 0.19, h + 1.7, v, w * 0.37, 3.4, d * 0.73, '#b9ac99')
        if (f > 10) box(u + w * 0.23, h * 0.5 + 1.35, v, w * 0.26, h + 2.7, d + 3.6, '#ccb8a8', 1, f + 1)
      }
    }
  }

  // Low white walls and long blue metal roofs on the near side of
  // the ponds (W01). Taller blocks are confined to the west shore.
  for (const [start, z, count] of [
    [-275, -933, 5],
    [238, -988, 6],
    [-114, -1060, 7],
    [807, -1024, 4],
  ]) {
    for (let i = 0; i < count; i++) {
      const x = start + i * 125 + rand() * 14,
        v = z + rand() * 11
      // Gaps between service yards, alternating side and gable views.
      if ((i === 2 && start === 238) || (i === 4 && start === -114)) continue
      // Keep the diagonal road beyond the north gate visible.
      if (Math.abs(x - (102.62 + (v + 746) * 0.376)) < 53) continue
      const yaw = (rand() - 0.5) * 0.19
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const turned = (i + count) % 4 === 1
      const w = turned ? 33 + rand() * 7 : 53 + rand() * 46,
        d = turned ? 52 + rand() * 4 : 22 + rand() * 18
      const h = 4.7 + rand() * 6
      function local(
        a: number,
        y: number,
        b: number,
        width: number,
        height: number,
        depth: number,
        color: string,
        style = -1,
        n = 0,
        tilt = 0,
      ) {
        box(x + c * a + s * b, y, v - s * a + c * b, width, height, depth, color, style, n, yaw, tilt)
      }
      const paint = pick(['#88a9b8', '#436c91', '#c3cdca', '#2d699e', '#799393'])
      local(0, 0.114, 0, w + 12, 0.18, d + 9, '#908f80')
      local(0, h / 2, 0, w, h, d, pick(['#e5ded2', '#babeb7', '#d1c4aa']), 0, h > 8 ? 2 : 1)
      const rise = 1.2 + rand() * 1.38
      const tilt = Math.atan2(rise, d / 2)
      for (const side of [-1, 1]) {
        local(
          0,
          h + rise * 0.5,
          d * 0.25 * side,
          w + 1.6,
          0.63,
          (d * 0.5) / Math.cos(tilt) + 1,
          paint,
          -1,
          0,
          tilt * side,
        )
        local(0, h + rise * 0.5 + 0.39, d * 0.25 * side, w * 0.71, 0.27, 1.15, '#bcbfc0')
      }
      local(0, h + 0.42, 0, w - 0.22, 0.95, d * 0.53, paint)
      for (let a = -w * 0.34; a < w * 0.43; a += 16) {
        local(a, 1.9, d / 2 + 0.15, 7.3, 3.8, 0.6, '#58636a')
        local(a, 4, d / 2 + 0.8, 8.3, 0.25, 2.6, paint)
      }
      if (w > 65) local(w * 0.38, h * 0.29, d * 0.5 + 3.4, 13, h * 0.58, 7.2, '#aca895', 0, 1)
    }
  }
  // A14 and W01: isolated, blue-sided sheds among the far field breaks.
  for (const [x, z, w, d, h] of [
    [-465, -1365, 66, 29, 8],
    [139, -1540, 78, 38, 9],
    [228, -1535, 63, 34, 7],
    [724, -1590, 106, 47, 12],
    [847, -1594, 98, 38, 10],
    [533, -2080, 107, 45, 9],
    [1124, -2240, 144, 36, 11],
    [-108, -2320, 86, 23, 6],
  ]) {
    box(x, h / 2, z, w, h, d, pick(['#305f94', '#295896', '#88a1ac']))
    box(x, h + 0.6, z, w + 2, 1.23, d + 1, '#aab6c1')
  }
  // Narrow masts with transverse arms stand above the roofs in W01.
  for (const [x, z, h] of [
    [-88, -755, 35],
    [217, -885, 47],
    [526, -917, 44],
    [880, -998, 41],
    [1240, -1062, 38],
  ]) {
    box(x, h * 0.5, z, 0.69, h, 0.69, '#c3c4bb')
    for (const f of [0.75, 0.89]) box(x, h * f, z, 9, 0.46, 0.6, '#939894')
  }
  const plots = []
  for (const group of groups.values())
    for (const part of group) {
      if (
        (part.floors > 0 || (part.z < -1130 && part.y === part.h / 2)) &&
        part.w > 20 &&
        (part.z > 752 || part.z < -1130 || part.x < -1230 || part.x > 1330)
      )
        plots.push(part)
    }
  outskirts(scene, plots, sun, limit)
  if (branches) windbreaks(scene, branches)
  residentialGround(scene, shadows, sun, road, limit)
  const atlas = fronts(limit)
  // Explicit gradients keep the atlas stable as individual windows
  // shrink below a pixel. Skip its window sample for roofs and trim.
  const material = new T.MeshLambertMaterial({ map: atlas })
  material.customProgramCacheKey = () => 'binhai-district-v1'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clayTiles = { value: roof }
    shader.vertexShader =
      'attribute vec4 front; varying vec3 districtUv; varying float wallHeight;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      float style=front.w;
      if(abs(normal.y)>.5 && style!=4.)style=-1.;
      float columns=abs(normal.x)>.5?front.y:front.x;
      districtUv=vec3(uv*vec2(columns,front.z),style);
      wallHeight=uv.y;
    `,
      )
    shader.fragmentShader =
      'varying vec3 districtUv; varying float wallHeight; uniform sampler2D clayTiles;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 coord=districtUv.xy*.25;
      vec2 dx=dFdx(coord),dy=dFdy(coord);
      float style=districtUv.z;
      if(style>3.5){
        vec3 clay=textureGrad(clayTiles,coord*4.,dx*4.,dy*4.).rgb;
        diffuseColor.rgb*=.66+clay.r*1.6;
      } else if(style>-.5){
        vec2 offset=vec2(mod(floor(style+.5),2.),1.-floor((style+.5)*.5));
        vec2 samplePos=(offset+fract(coord))*.5;
        vec3 face=textureGrad(map,samplePos,dx*.5,dy*.5).rgb;
        diffuseColor.rgb*=face*mix(.61,1.02,smoothstep(0.,.48,wallHeight));
      }
    `,
      )
  }
  const t = new T.Object3D(),
    color = new T.Color()
  for (const [key, parts] of groups) {
    const g = new T.BoxGeometry()
    const fronts = new T.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4)
    g.setAttribute('front', fronts)
    const mesh = new T.InstancedMesh(g, material, parts.length)
    mesh.name = 'binhai-district-' + key
    parts.forEach(({ x, y, z, w, h, d, ink, type, floors, yaw, tilt }, i) => {
      const spacing = type === 3 ? 6.7 : type === 4 ? 4.1 : 3.54
      fronts.setXYZW(
        i,
        Math.max(1, Math.round(w / spacing)),
        Math.max(1, Math.round(d / spacing)),
        type === 4 ? d / 4 : floors,
        type,
      )
      t.position.set(x, y, z)
      t.rotation.set(tilt, yaw, 0, 'YXZ')
      t.scale.set(w, h, d)
      t.updateMatrix()
      mesh.setMatrixAt(i, t.matrix)
      mesh.setColorAt(i, color.set(ink))
    })
    mesh.computeBoundingSphere()
    scene.add(mesh)
  }
}
