import { illuminated } from './lighting'
import { orchardTree } from './orchard'
import { shuttle } from './shuttle'
import { cityGate } from './cityGates'
import { stoneFountain } from './clockGarden'
import { binhaiBuilding } from './binhai'
import { drawGameObject, OBJECT_BY_ID, type MapSeason, type SheetKey } from '../gameContent'
import type { Prop } from './maps'
import { paint } from './paint'
import { building } from './buildings'

const leaves = {
  spring: ['#173f39', '#225940', '#358044', '#61a940', '#91c947', '#c4e657'],
  summer: ['#123f41', '#125446', '#1f7750', '#42984b', '#79b745', '#a6da57'],
  fall: ['#692c37', '#a14330', '#d45c28', '#ed8536', '#ffb337', '#ffdd60'],
  winter: ['#304257', '#44687a', '#6190a6', '#95c1cc', '#c7e7ee', '#fffdf2'],
}
const ink = '#392f3e',
  gold = '#ffbc50',
  white = '#fff2c7',
  wood = '#9b5137'

export type CampusSheets = {
  outdoors: HTMLImageElement | null
  flooring: HTMLImageElement | null
  sheets: Partial<Record<SheetKey, HTMLImageElement>>
}

// Use the sheets already loaded by the world compositor, including the
// seasonal tree canopies and matching trunks from the outdoor atlas.
export function sprite(prop: Prop, season: MapSeason, time: number, assets: CampusSheets) {
  const { kind, width, name } = prop
  const night = time >= 1900 || time < 600
  const atlas = assets.outdoors
  if (prop.campus === 'machangdao' && kind === 'gate') return cityGate(name, night)
  if (prop.campus === 'binhai') {
    const custom = binhaiBuilding(prop, night)
    if (custom) return custom
  }
  if (!atlas && (kind === 'willow' || kind === 'tree' || kind === 'bush')) {
    const seed = prop.x * 113 + prop.y * 5
    if (kind === 'tree') return orchardTree(seed, 'acacia', season)
    const willow = kind === 'willow'
    const p = paint(willow ? 64 : 32, willow ? 112 : 32, seed)
    const palette = leaves[season]
    if (willow) {
      p.box(28, 42, 9, 70, '#512e33')
      p.box(29, 40, 3, 70, '#ac6441')
      for (let i = 0; i < 12; i++) p.line(32, 62, 4 + i * 5, 22 + p.random(14), '#6c4034')
    }
    for (let i = 0; i < (willow ? 55 : 20); i++) {
      const x = willow ? 8 + p.random(48) : 4 + p.random(24)
      const y = willow ? 12 + p.random(32) + Math.abs(x - 32) * 0.4 : 12 + p.random(15)
      const r = willow ? 8 : 4
      p.oval(x, y, r, r, palette[0])
      p.oval(x, y - 1, r - 1, r - 1, palette[2])
      p.oval(x - 1, y - 3, r - 2, r - 3, palette[3])
      if (willow) {
        const drop = 20 + p.random(26)
        for (let k = 0; k < drop; k++) {
          const u = x + Math.round(2 * Math.sin((k + x) / 12))
          p.box(u, y + k, 2, 1, palette[k % 4 === 0 ? 4 : 1 + i % 3])
        }
      }
    }
    return p.canvas
  }
  const crop = (sx: number, sy: number, w: number, h: number) => {
    const { ctx, canvas } = paint(w, h)
    ctx.drawImage(atlas!, sx, sy, w, h, 0, 0, w, h)
    return canvas
  }
  if (kind === 'bus') return shuttle(prop.campus === 'binhai', night)
  if (kind === 'tree') {
    const variant = (prop.x + prop.y * 3) % 3
    if (season !== 'spring')
      return crop([48, 96, 160][variant], 0, variant === 1 ? 64 : 48, variant === 1 ? 112 : 96)
    const p = paint(48, 96)
    drawGameObject(p.ctx, assets.sheets, OBJECT_BY_ID[['tree_oak', 'tree_maple', 'tree_pine'][variant]], 1, 5)
    return p.canvas
  }
  if (kind === 'bush') {
    if (season !== 'spring') return crop(208, 48, 32, 32)
    const p = paint(32, 48)
    drawGameObject(p.ctx, assets.sheets, OBJECT_BY_ID['bush_md'], 0.5, 2)
    return p.canvas
  }
  if (kind === 'willow') {
    const tree = crop(96, 0, 64, 112)
    // The trunk shares an atlas row with two unrelated terrain cells.
    const ctx = tree.getContext('2d')!
    ctx.clearRect(0, 96, 16, 16)
    ctx.clearRect(48, 96, 16, 16)
    return tree
  }
  if (kind === 'blossom')
    return orchardTree(
      prop.x * 113 + prop.y * 5,
      prop.species ?? (prop.campus === 'machangdao' && prop.y > 67 ? 'magnolia' : 'crabapple'),
      season,
    )
  if (kind === 'lamp' && assets.sheets.craftables) {
    const p = paint(16, 64)
    p.box(7, 38, 2, 24, ink)
    p.box(6, 61, 5, 3, ink)
    p.ctx.drawImage(assets.sheets.craftables, 48, 192, 16, 32, 0, 12, 16, 32)
    if (night) p.box(6, 16, 4, 6, illuminated('#fff4a8'))
    return p.canvas
  }
  const w = width * 16
  const p = paint(w, 80, prop.x + prop.y)
  const { box, oval, random } = p
  switch (kind) {
    case 'lamp':
      box(6, 40, 4, 39, ink)
      box(7, 42, 1, 33, '#7f8164')
      for (const y of [47, 72, 75, 77]) box(4, y, 8, 2, ink)
      box(5, 74, 6, 1, gold)
      box(2, 32, 12, 13, ink)
      box(4, 34, 8, 9, night ? illuminated('#fff8a1') : gold)
      box(5, 34, 3, 7, white)
      box(8, 34, 1, 9, wood)
      for (let i = 0; i < 7; i++) box(7 - i, 26 + i, 2 + i * 2, 1, ink)
      box(7, 25, 2, 3, gold)
      box(2, 32, 12, 1, gold)
      break
    case 'bench':
      for (const x of [5, 39]) box(x, 59, 4, 21, ink)
      for (const y of [58, 63, 69, 72]) {
        box(2, y, 44, 5, ink)
        box(3, y + 1, 42, 3, wood)
        box(3, y + 1, 42, 1, '#ffac52')
      }
      break
    case 'flowers':
      box(1, 69, w - 2, 11, ink)
      box(2, 70, w - 4, 8, wood)
      for (let i = 2; i < w - 4; i += 6) box(i, 72, 5, 5, '#d58148')
      box(1, 71, w - 2, 1, white)
      for (let i = 0; i < 95; i++) {
        const x = 4 + random(w - 8),
          y = 62 + random(8)
        oval(x, y, 3, 2, leaves[season][1 + random(4)])
      }
      for (let i = 0; i < 38; i++) {
        const x = 4 + random(w - 8),
          y = 60 + random(9)
        oval(x, y, 2, 2, [white, '#ff8396', '#f04450', gold][i % 4])
        box(x, y, 1, 1, wood)
      }
      break
    case 'pavilion': {
      for (const x of [5, w - 10]) {
        box(x, 29, 6, 51, ink)
        box(x + 1, 29, 4, 49, '#b93526')
        box(x + 1, 31, 1, 45, gold)
        box(x - 1, 73, 8, 7, '#97745c')
      }
      box(0, 75, w, 5, '#e4ceb0')
      box(2, 76, w - 4, 1, white)
      box(10, 39, 28, 4, wood)
      box(10, 40, 28, 1, gold)
      for (const x of [14, 34]) {
        box(x, 42, 1, 12, wood)
        oval(x, 49, 3, 5, '#982f2c')
        oval(x, 49, 2, 3, '#fa5731')
        box(x - 1, 46, 2, 5, gold)
        box(x, 54, 1, 3, gold)
      }
      for (const x of [10, 29]) {
        box(x, 63, 9, 3, wood)
        box(x, 63, 9, 1, gold)
        for (let j = 0; j < 3; j++) box(x + j * 3, 66, 2, 8, wood)
      }
      for (let i = 0; i < 20; i++) box(w / 2 - i, 12 + i, i * 2 + 1, 1, i % 3 ? '#bf4527' : gold)
      box(w / 2 - 1, 7, 3, 6, ink)
      for (let x = 0; x < w; x++) {
        const rise = Math.round(10 * Math.pow(Math.abs(x - w / 2) / (w / 2), 4))
        box(x, 29 - rise, 1, 10, ink)
        box(x, 30 - rise, 1, 6, x % 4 ? '#da5031' : '#89322d')
        box(x, 29 - rise, 1, 1, gold)
      }
      break
    }
    case 'fountain':
      p.ctx.translate(16, 0)
      stoneFountain(p)
      p.ctx.resetTransform()
      break
    default:
      return building(prop, night, time)
  }
  return p.canvas
}
