import type { Campus, Surface } from './maps'
import type { Pen } from './paint'
import type { CampusSheets } from './scenery'
import type { MapSeason } from '../gameContent'
import { computeNeighborMask, drawFlooringCell, WHICH_WOOD, whichFloorToGround } from '../flooringAutotile'

// Three quadratic weights on each axis. Sampling neighbouring cells together
// keeps the curb continuous even where a bend meets a junction or a plaza.
const weights = Array.from({ length: 16 }, (_, i) => {
  const t = (i + 0.5) / 16
  const a = (1 - t) ** 2 / 2,
    b = (t * t) / 2
  return [a, 1 - a - b, b]
})
const masks = new Map<number, Uint8Array>()
function contour(bits: number) {
  let cached = masks.get(bits)
  if (cached) return cached
  cached = new Uint8Array(256)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      let value = 0
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) if (bits & (1 << (j * 3 + i))) value += weights[x][i] * weights[y][j]
      cached[y * 16 + x] = Math.round(255 * value)
    }
  masks.set(bits, cached)
  return cached
}
function noise(x: number, y: number) {
  const z = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  return Math.imul(z ^ (z >>> 13), 1274126177) >>> 24
}
const paved = (s: Surface) => s === 'paving' || s === 'brick' || s === 'square'
const wet = (s: Surface) => s === 'lake' || s === 'bridge'
const greens = {
  spring: ['#417432', '#75a832', '#b6dc47', '#ffe681'],
  summer: ['#33753a', '#6fa439', '#9fd642', '#ffe492'],
  fall: ['#984034', '#c37735', '#efae3c', '#ffdb76'],
  winter: ['#729ab5', '#a6cbdf', '#dceffa', '#ffffff'],
}
export function paintGround(p: Pen, map: Campus, assets: CampusSheets, season: MapSeason) {
  const { terrain } = map
  const { width, height } = map.data
  const { ctx, box, random } = p
  const green = greens[season]
  const banks: [number, number][] = []
  const verges: [number, number][] = []
  if (assets.outdoors) {
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++)
        ctx.drawImage(assets.outdoors, random(10) === 0 ? 16 : 0, 96, 16, 16, i * 16, j * 16, 16, 16)
  } else {
    box(0, 0, width * 16, height * 16, {
      spring: '#99c44e', summer: '#71b543', fall: '#d5a355', winter: '#d7e8ee',
    }[season])
  }
  const image = ctx.getImageData(0, 0, width * 16, height * 16)
  const data = image.data
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      let path = 0,
        water = 0,
        plaza = 0,
        brick = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const s = terrain[j + dy]?.[i + dx]
          const bit = 1 << ((dy + 1) * 3 + dx + 1)
          if (paved(s)) path |= bit
          if (wet(s)) water |= bit
          if (s === 'square') plaza |= bit
          if (s === 'brick') brick |= bit
        }
      const road = contour(path),
        lake = contour(water),
        stone = contour(plaza),
        clay = contour(brick)
      for (let n = 0; n < 256; n++) {
        const x = i * 16 + (n & 15),
          y = j * 16 + (n >> 4),
          index = (y * image.width + x) * 4
        const grain = noise(x, y)
        const patch = noise(x >> 2, y >> 2)
        const v = road[n]
        let color = 0,
          light = 0
        if (v >= 111) {
          const joint = (x + Math.floor(y / 8) * 6) % 12 === 0
          const seam = (x % 12 === 0 && road[n - 1] === v) || (y % 10 === 0 && road[n - 16] === v)
          if (v < 125) color = 0x674b41
          else if (v < 166) color = seam ? 0x907361 : v < 139 ? 0xffe6ae : 0xdabc8e
          else if (v < 179) color = 0x856653
          else if (stone[n] > 115) {
            // Large staggered granite slabs with a sandstone perimeter.
            const binhaiStone = map.mapKey === 'binhai' && j >= 157 && i >= 41 && i <= 71
            color = binhaiStone
              ? stone[n] < 154
                ? 0xb79379
                : 0xe0d6b9
              : stone[n] < 136
                ? 0x96664f
                : stone[n] < 158
                  ? 0xd49360
                  : 0xe6c596
            light = (noise(Math.floor((x + (y >> 3) * 6) / 12), y >> 3) % 13) - 6
            if (!(y % 8) || joint) light -= 23
            else if (y % 8 === 1) light += 12
          } else if (clay[n] > 116) {
            color = 0xd19368
            const u = (x + (y >> 2) * 4) % 8
            light = !(y % 4) || !u ? -21 : y % 4 === 1 ? 10 : 0
          } else {
            // Muted aggregate roadbed, with a slightly worn, lighter centre.
            color = map.mapKey === 'binhai' ? 0x918a81 : 0xa59a8b
            light = v < 206 ? -16 : v < 231 ? -6 : 1
            if (grain < 5) light -= 19
            if (grain > 250) light += 17
          }
          light += (grain & 7) - 3 + ((patch & 7) - 3)
        } else if (lake[n] + (patch % 25) - 12 > 104) {
          const d = lake[n] + (patch % 25) - 12
          color =
            d < 124
              ? 0x644943
              : d < 142
                ? 0xd09450
                : d < 156
                  ? 0x80543f
                  : d < 168
                    ? 0xffedbe
                    : d < 196
                      ? 0x60d4c0
                      : d < 235
                        ? 0x31b5b7
                        : 0x288fae
          light = (noise(x >> 3, y >> 1) % 10) - 5
          if (d < 144 && grain < 9) banks.push([x, y])
          if (d > 184 && noise(x >> 2, y) < 3) light += 48
        } else {
          const shade = (patch % 6) - 3 + (noise((x + (patch % 10)) >> 5, (y + (grain % 9)) >> 5) % 11) - 5
          const shadow = v > 51 + (grain % 12)
          const tint = shadow ? (v > 90 ? -42 : -21) : shade
          const meadow = season === 'spring' || season === 'summer'
          data[index] = meadow ? data[index] * 0.53 + 65 + tint : data[index] + tint
          data[index + 1] = meadow ? data[index + 1] * 0.56 + 79 + tint : data[index + 1] + tint
          data[index + 2] = meadow ? data[index + 2] * 0.56 + 31 + tint : data[index + 2] + tint
          if ((v > 50 && v < 94 && grain < 8) || (v === 0 && grain === 1)) verges.push([x, y])
          continue
        }
        data[index] = (color >> 16) + light
        data[index + 1] = ((color >> 8) & 255) + light
        data[index + 2] = (color & 255) + light
        data[index + 3] = 255
      }
    }
  ctx.putImageData(image, 0, 0)
  // Tufts, seams and drains are drawn after the continuous pavement.
  for (let j = 1; j < height - 1; j++)
    for (let i = 1; i < width - 1; i++) {
      if (terrain[j][i] !== 'paving') continue
      const x = i * 16,
        y = j * 16
      if (terrain[j - 1][i] === 'grass' && terrain[j - 1][i + 1] === 'grass' && i % 7 === 2) {
        box(x + 3, y + 4, 10, 5, '#796a60')
        for (let k = 0; k < 4; k++) box(x + 4 + k * 2, y + 5, 1, 3, '#413943')
        box(x + 3, y + 9, 10, 1, '#c9ad8c')
      } else if (terrain[j][i - 1] === 'grass' && j % 8 === 1) {
        box(x + 4, y + 2, 5, 10, '#726557')
        for (let k = 0; k < 4; k++) box(x + 5, y + 3 + k * 2, 3, 1, '#463940')
        box(x + 4, y + 12, 5, 1, '#c9ad8c')
      } else if (map.centers[j][i] && !random(58)) {
        p.oval(x + 8, y + 8, 6, 4, '#d2b598')
        p.oval(x + 8, y + 7, 6, 4, '#665458')
        p.oval(x + 8, y + 7, 5, 3, '#86706a')
        for (let k = 0; k < 4; k++) box(x + 5 + k * 2, y + 6, 1, 3, '#5e5050')
      }
    }
  for (const [x, y] of verges) {
    box(x - 2, y, 5, 1, green[0])
    for (let a = -2; a <= 2; a++) {
      const h = 1 + random(4)
      box(x + a, y - h, 1, h, green[1])
      box(x + a, y - h, 1, 1, green[2])
    }
    if (random(16) === 0 && season !== 'winter') {
      box(x - 1, y - 4, 3, 2, random(2) ? '#ffdad0' : '#fff7bf')
      box(x, y - 3, 1, 1, '#ed9546')
    }
  }
  for (const [x, y] of banks) {
    p.oval(x, y, 3, 2, '#72533f')
    p.oval(x - 1, y - 1, 2, 1, random(2) ? '#dfaf74' : '#ffdfa2')
    if (!random(5)) for (let a = -2; a <= 2; a++) p.line(x, y, x + a, y - 3 - random(6), green[1 + random(2)])
  }
  const wood = whichFloorToGround(WHICH_WOOD)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const s = terrain[j][i]
      const x = i * 16,
        y = j * 16
      if (s === 'bridge') {
        const mask = computeNeighborMask(i, j, width, height, WHICH_WOOD, (a, b) =>
          terrain[b]?.[a] === 'bridge' ? wood : 0,
        )
        if (assets.flooring) drawFlooringCell(ctx, assets.flooring, WHICH_WOOD, mask, x, y, 16, i, j)
        else {
          box(x, y, 16, 16, '#723d33')
          for (let k = 0; k < 16; k += 4) {
            box(x, y + k, 15, 3, '#c47c47')
            box(x, y + k, 15, 1, '#e7ac66')
            box(x + 2, y + k + 1, 1, 1, '#8b5333')
          }
        }
        const stoneBridge = map.mapKey === 'binhai' && j === 142
        if (stoneBridge) {
          box(x, y, 16, 16, '#c6ab8d')
          for (let k = 0; k < 2; k++) {
            box(x + k * 8, y, 7, 15, '#f0dcba')
            box(x + k * 8, y + 4 + k * 6, 7, 1, '#e5c9a9')
          }
        } else if (map.mapKey === 'binhai') {
          box(x, y, 16, 16, '#b5291d75')
          for (let k = 0; k < 16; k += 4) box(x, y + k, 16, 1, '#852b24')
        }
        for (const [a, b] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ]) {
          if (terrain[j + b]?.[i + a] !== 'lake') continue
          const u = x + (a > 0 ? 13 : 0),
            v = y + (b > 0 ? 13 : 0)
          box(u, v, a ? 3 : 16, b ? 3 : 16, '#674332')
          box(u, v, a ? 1 : 16, b ? 1 : 16, '#ffc779')
          box(u - 1, v - 2, 4, 5, '#884731')
          box(u - 1, v - 2, 4, 2, '#ffd693')
          if (map.mapKey === 'binhai') {
            box(u, v, a ? 3 : 16, b ? 3 : 16, stoneBridge ? '#897765' : '#83332b')
            box(u, v, a ? 2 : 16, b ? 2 : 16, stoneBridge ? '#ffefd2' : '#e85734')
            box(u - 1, v - 4, 5, 7, stoneBridge ? '#b59878' : '#9f3022')
            box(u - 1, v - 5, 5, 2, stoneBridge ? '#fffaea' : '#ffc975')
          }
        }
      } else if (s === 'lake' && random(9) === 0 && terrain[j - 1]?.[i] === 'lake') {
        p.oval(x + 7, y + 9, 6, 3, '#13657b')
        p.oval(x + 7, y + 8, 5, 3, '#72af46')
        p.line(x + 3, y + 7, x + 7, y + 6, '#c5e35a')
        if (random(2)) {
          p.oval(x + 8, y + 5, 3, 2, '#ff8b98')
          box(x + 7, y + 3, 3, 2, '#fff0b7')
        }
      }
    }
}
