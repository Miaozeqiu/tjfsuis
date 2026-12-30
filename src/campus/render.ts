import { historyFront } from './buildings'
import { insideHall, pixelLobby, hall } from './lobby'
import { cycleRows } from './cycles'
import { teachingBeds } from './binFlowers'
import { lotusPixels } from './lotus'
import { cityMarkings } from './cityRoads'
import { cityBackdrop } from './cityBackdrop'
import { edgeOfTown } from './cityGates'
import { cityGarden } from './cityGarden'
import { adminParking } from './cityParking'
import { cityStadium, cityCourts } from './cityStadium'
import { lakeTerrace } from './jetty'
import { clockGarden, spray } from './clockGarden'
import { drawSports } from './courts'
import { planting } from './binhai'
import { drawStands } from './stands'
import type { WorldActor } from '@shared/worldCompositor'
import type { MapSeason } from '../gameContent'
import type { Campus } from './maps'
import { paint, type Pen } from './paint'
import { sprite, type CampusSheets } from './scenery'
import { paintGround } from './terrain'
import { drawRoute } from './directions'
import type { Point } from './maps'

function binhaiField(p: Pen, track: Campus['track']) {
  const { x, y, w, h } = track
  const bend = Math.round(w * 0.32),
    mid = (x + w / 2) * 16,
    top = (y + bend) * 16,
    bottom = (y + h - bend) * 16
  const white = '#fff5cf'
  for (let d = 0; d <= 32; d++) {
    const color = d === 32 ? '#bd513c' : d % 4 === 0 ? white : '#cd5940'
    for (const cy of [top, bottom]) p.oval(mid, cy, w * 8 - d - 1, bend * 16 - 1 - d, color)
    p.box(mid - w * 8 + d, top, w * 16 - d * 2 - 1, bottom - top, color)
  }
  const r = Math.round(w * 5.3)
  const north = top - Math.floor(bend * 6),
    south = bottom + Math.floor(bend * 6)
  {
    p.box(mid - r - 5, north - 5, r * 2 + 10, south - north + 10, '#61abab')
    p.box(mid - r - 3, north - 3, r * 2 + 6, south - north + 6, '#5b994c')
    for (const s of [-1, 1])
      for (const y of [north + 68, south - 68]) {
        const x = mid + s * r
        p.box(x, y - 12, 9 * s, 24, white)
        for (let j = -10; j <= 10; j += 3) p.box(x + 2 * s, y + j, 6 * s, 2, '#8ea78d')
      }
  }
  for (let j = north; j < south; j += 24) p.box(mid - r, j, r * 2, 12, '#7ab957')
  const ctx = p.ctx
  ctx.strokeStyle = white
  ctx.lineWidth = 2
  ctx.strokeRect(mid - r, north, 2 * r, south - north)
  ctx.beginPath()
  ctx.arc(mid, (north + south) / 2, 31, 0, 2 * Math.PI)
  ctx.stroke()
  p.box(mid - r, (north + south) / 2, r * 2, 2, white)
  for (const side of [-1, 1]) {
    const cy = side === -1 ? south : north
    ctx.strokeRect(mid - 68, cy, 136, side * 48)
    ctx.strokeRect(mid - 32, cy, 64, side * 18)
    p.oval(mid, cy + side * 35, 2, 2, white)
    for (let k = -15; k <= 15; k += 3) p.box(mid + k, cy - side * 9, 1, side * 9, white)
    p.box(mid - 16, cy - side * 9, 32, 2, white)
    for (let k = 0; k < 6; k++) p.box(mid - 16, cy - side * k * 2, 32, 1, '#ffffff90')
  }
  ctx.lineWidth = 1
}

function landscape(map: Campus, season: MapSeason, assets: CampusSheets) {
  const { width, height } = map.data
  const p = paint(width * 16, height * 16)
  const { box } = p
  paintGround(p, map, assets, season)
  if (map.mapKey === 'binhai') drawSports(p)
  else {
    cityMarkings(p)
    cityBackdrop(p, season)
    edgeOfTown(p, season === 'spring')
    clockGarden(p, season)
    cityGarden(p, season)
    cityCourts(p, map)
    adminParking(p)
  }
  if (map.mapKey === 'binhai') {
    // Continuous roof of the low link behind the two main blocks.
    box(50 * 16, 139 * 16, 13 * 16, 12 * 16, '#823432')
    for (let x = 50 * 16; x < 63 * 16; x += 4) box(x, 139 * 16, 2, 12 * 16, '#ad503b')
    for (let y = 139 * 16; y < 151 * 16; y += 7) box(50 * 16, y, 13 * 16, 1, '#742932')
    for (const x of [50, 63]) box(x * 16 - 2, 139 * 16, 4, 12 * 16, '#e4c39a')
  }
  // The shuttle stands in a marked bay, leaving the access walk clear.
  const bx = (map.spawn.x + 11) * 16 + 8,
    by = map.spawn.y * 16
  for (let i = -52; i <= 54; i += 10) box(bx + i, by + 14, 6, 2, '#ffdf89')
  for (const d of [-1, 1]) box(bx + d * 54, by - 2, 2, 18, '#ffdf89')
  for (const prop of map.props) {
    if (!prop.entrance || prop.kind === 'pavilion') continue
    const x = prop.x * 16 + 8,
      y = prop.y * 16
    const wing = prop.width * 8
    // Restrict planting to grass strips along the building wall.
    for (let k = -wing + 6; k < wing - 4; k += 4) {
      if (Math.abs(k) < 29 && prop.entrance.facing === 'south') continue
      if (map.terrain[prop.y]?.[(x + k) >> 4] !== 'grass') continue
      p.oval(x + k, y + 5, 5, 3, '#394636')
      p.oval(x + k, y + 2, 5, 4, '#335933')
      p.oval(x + k - 1, y, 4, 3, season === 'winter' ? '#b6d9e4' : '#61952f')
      box(x + k - 2, y - 2, 3, 1, '#adcc4c')
      if (p.random(4) === 0 && season !== 'winter')
        box(x + k + 1, y, 2, 2, p.random(2) ? '#ff8491' : '#fff592')
    }
  }
  if (map.mapKey === 'machangdao') cityStadium(p, map.track)
  else binhaiField(p, map.track)
  if (map.mapKey === 'binhai') {
    lotusPixels(p, map, season)
    lakeTerrace(p, season)
    drawStands(p, map)
    planting(p, map, season)
    teachingBeds(p, season)
    cycleRows(p)
  }
  return p
}

export function campusArt(map: Campus, season: MapSeason, time: number, assets: CampusSheets) {
  const lobby = map.mapKey === 'binhai' ? pixelLobby() : undefined
  const history = map.mapKey === 'machangdao' ? historyFront(time >= 1900 || time < 600) : undefined
  let inHall = false
  const base = landscape(map, season, assets)
  const topPadding: Partial<Record<Campus['props'][number]['kind'], number>> = {
    bus: 0,
    flowers: 57,
    bench: 58,
    lamp: 0,
    fountain: 29,
    gate: 16,
  }
  const sprites = [...map.props]
    .sort((a, b) => a.y - b.y)
    .map((prop) => {
      const original = sprite(prop, season, time, assets)
      let img = original
      if (prop.campus === 'binhai' && (prop.kind === 'lamp' || prop.kind === 'motto')) {
        const scale = prop.kind === 'lamp' ? 0.65 : 0.82
        const scaled = paint(Math.round(img.width * scale), Math.round(img.height * scale))
        scaled.ctx.imageSmoothingEnabled = false
        scaled.ctx.drawImage(original, 0, 0, scaled.canvas.width, scaled.canvas.height)
        img = scaled.canvas
      }
      // Even footprints straddle a tile boundary, not the centre of a tile.
      const x = prop.x * 16 + (prop.width % 2 ? 8 : 0),
        y = prop.y * 16
      const door = prop.entrance
      if (door && door.facing !== 'south') {
        const u = door.x * 16 + 8,
          v = door.y * 16 + 8
        if (door.facing === 'north') {
          const landing = Math.max(v + 8, y - img.height + (prop.kind === 'library' ? 22 : 0))
          for (let i = v + 4; i < landing + 6; i += 3) {
            base.box(u - 22, i, 44, 3, '#915b44')
            base.box(u - 22, i, 44, 2, '#f7d298')
          }
          for (const d of [-1, 1]) {
            base.box(u + 19 * d - 2, v + 4, 4, landing - v + 5, '#854333')
            base.box(u + 19 * d - 2, v + 4, 3, landing - v + 4, '#e6ae72')
          }
        } else {
          const dir = door.facing === 'east' ? -1 : 1
          for (let i = 2; i < 20; i += 3) {
            base.box(u + i * dir, v - 11, 3, 24, '#a56c51')
            base.box(u + i * dir, v - 11, 2, 24, '#ffe4af')
          }
        }
      }
      if (prop.kind === 'tower') {
        for (let d = 0; d < 12; d++) {
          base.box(x - 159 + d, y - 3 + d, 71, 1, '#46304055')
          base.box(x + 99 + d, y - 3 + d, 71, 1, '#46304055')
        }
      } else if (prop.name && prop.kind !== 'gate' && prop.section !== 'arcade')
        base.box(x - img.width / 2 + 5, y - 12, img.width + 2, 18, '#562f383d')
      else
        base.oval(
          x + 6,
          y - 2,
          Math.floor(img.width * 0.47),
          img.height > 90 ? 12 : Math.min(10, prop.width * 4 + 2),
          '#2c373f40',
        )
      const transparentTop =
        door?.facing === 'north'
          ? Math.max(0, (door.y - prop.y) * 16 + img.height + 14)
          : (topPadding[prop.kind] ?? 0)
      // A paired gate covers two separate footprints. Cache the alpha
      // channel so walking through clear space leaves both houses opaque.
      const gateMask =
        prop.campus === 'binhai' && prop.kind === 'gate'
          ? img.getContext('2d')!.getImageData(0, 0, img.width, img.height).data
          : undefined
      return { prop, img, x: x - img.width / 2, y: y - img.height, transparentTop, gateMask }
    })
  function drawProp(ctx: CanvasRenderingContext2D, s: (typeof sprites)[number], z: number) {
    const { x, y, img, prop } = s
    ctx.drawImage(img, x * z, y * z, img.width * z, img.height * z)
    if (prop.kind === 'gate' && prop.name === '学府路门') {
      ctx.font = 'bold ' + 8 * z + 'px "Songti SC", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const d of [0, 1]) {
        ctx.fillStyle = d ? '#fae2a2' : '#75492e'
        ctx.fillText('天津外国语大学', (x + 99) * z, (y + 62 - d) * z, 49 * z)
        ctx.fillText('滨海外事学院', (x + 270) * z, (y + 62 - d) * z, 48 * z)
      }
      return
    }
    if (prop.kind === 'gate' && prop.campus === 'binhai') return
    if (prop.kind === 'gate') {
      ctx.save()
      ctx.scale(z, z)
      ctx.translate(x + img.width / 2, y + 31)
      const r = prop.name.length * 5 + 6
      ctx.fillStyle = '#412535'
      ctx.fillRect(-r, -8, r * 2, 16)
      ctx.fillStyle = '#f1b55d'
      ctx.fillRect(-r + 1, -7, 2 * r - 2, 14)
      ctx.fillStyle = '#783330'
      ctx.fillRect(-r + 2, -6, 2 * r - 4, 12)
      ctx.fillStyle = '#fff0ab'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 10px "Songti SC", serif'
      ctx.fillText(prop.name, 0, 0.5, 2 * r - 6)
      ctx.restore()
      return
    }
    if (prop.kind === 'yifu') {
      ctx.save()
      ctx.scale(z, z)
      ctx.font = 'bold 8px "Songti SC", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const side of [-1, 1]) {
        const cx = x + img.width / 2 + 118 * side
        ctx.fillStyle = '#462c39'
        ctx.fillRect(cx - 16, y + 161, 32, 11)
        ctx.fillStyle = '#833c31'
        ctx.fillRect(cx - 15, y + 162, 30, 9)
        ctx.fillStyle = '#ffedba'
        ctx.fillText(side < 0 ? '西配楼' : '东配楼', cx, y + 167, 26)
      }
      ctx.restore()
    }
    const door = prop.entrance
    if (!door || prop.kind === 'pavilion' || prop.kind === 'tower' || prop.name === '开水房') return
    if (prop.section === 'arcade') ctx.globalAlpha = 1
    const facing = door.facing
    const plaque = prop.name
    const cx =
      facing === 'south'
        ? (prop.campus === 'machangdao' ? door.x : prop.x) * 16 + 8
        : door.x * 16 + 8 + (facing === 'north' ? 38 : 0)
    const cy =
      facing === 'south'
        ? prop.y * 16 - (prop.kind === 'yifu' ? 51 : 32)
        : door.y * 16 - (facing === 'north' ? 2 : 32)
    const size = prop.kind === 'yifu' ? 10 : 8
    const w = plaque.length * size + 6
    if (facing !== 'south') {
      for (const offset of [4 - w / 2, w / 2 - 6]) {
        ctx.fillStyle = '#492f32'
        ctx.fillRect((cx + offset) * z, cy * z, 3 * z, 15 * z)
        ctx.fillStyle = '#d29660'
        ctx.fillRect((cx + offset) * z, cy * z, z, 14 * z)
      }
    }
    ctx.fillStyle = '#452536'
    ctx.fillRect((cx - w / 2 - 1) * z, (cy - 7) * z, (w + 2) * z, 14 * z)
    ctx.fillStyle = facing === 'south' ? '#853c2c' : '#21514c'
    ctx.fillRect((cx - w / 2) * z, (cy - 6) * z, w * z, 12 * z)
    ctx.fillStyle = '#edba72'
    ctx.fillRect((cx - w / 2) * z, (cy - 6) * z, w * z, z)
    ctx.fillStyle = '#fff2bf'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold ' + size * z + 'px "Songti SC", serif'
    ctx.fillText(plaque, cx * z, (cy + 0.5) * z, (w - 4) * z)
  }
  // The full Binhai overview alone needs 25 MiB. Most arrivals don't
  // open the guide or mini map, so wait for their first draw.
  let overview: HTMLCanvasElement | undefined
  function getOverview() {
    if (!overview) {
      const sheet = paint(base.canvas.width, base.canvas.height)
      sheet.ctx.drawImage(base.canvas, 0, 0)
      for (const s of sprites) drawProp(sheet.ctx, s, 1)
      overview = sheet.canvas
    }
    return overview
  }

  // Keep the foreground silhouette, but clear the space around the walker
  // and the next few steps. Do all masking at native pixel resolution.
  const layer = paint(
    Math.max(...sprites.map((s) => s.img.width)) + 160,
    Math.max(...sprites.map((s) => s.img.height)) + 160,
  )
  const cutaways = new Set<(typeof sprites)[number]>()
  let centreX = 0,
    centreY = 0
  function cutaway(ctx: CanvasRenderingContext2D, s: (typeof sprites)[number], zoom: number) {
    const { x, y, img } = s
    const left = x - 80,
      top = y - 80,
      w = img.width + 160,
      h = img.height + 160
    const c = layer.ctx
    c.save()
    c.clearRect(0, 0, w, h)
    c.translate(-left, -top)
    drawProp(c, s, 1)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'destination-out'
    const mask = c.createRadialGradient(
      centreX,
      centreY,
      s.gateMask ? 9 : 24,
      centreX,
      centreY,
      s.gateMask ? 26 : 84,
    )
    mask.addColorStop(0, '#000')
    mask.addColorStop(0.37, '#000000e8')
    mask.addColorStop(1, s.gateMask ? '#00000000' : '#00000038')
    c.fillStyle = mask
    c.fillRect(left, top, w, h)
    c.restore()
    ctx.drawImage(layer.canvas, 0, 0, w, h, left * zoom, top * zoom, w * zoom, h * zoom)
    cutaways.add(s)
  }
  function frame(
    ctx: CanvasRenderingContext2D,
    zoom: number,
    player: { x: number; y: number },
    ms: number,
    path: Point[],
    view: { x: number; y: number; w: number; h: number },
  ): WorldActor[] {
    ctx.drawImage(
      base.canvas,
      view.x / zoom,
      view.y / zoom,
      view.w / zoom,
      view.h / zoom,
      view.x,
      view.y,
      view.w,
      view.h,
    )
    drawRoute(ctx, path, zoom * 16)
    const t = Math.floor(ms / 125)
    if (map.mapKey === 'binhai') {
      ctx.fillStyle = '#b7fafa'
      for (let n = 0; n < 82; n++) {
        const x = 7 + ((n * 37 + Math.floor(t / 2)) % 572),
          y = 1630 + ((n * 79) % 849)
        if (map.terrain[y >> 4]?.[x >> 4] === 'lake') {
          ctx.fillRect(x * zoom, y * zoom, zoom * (1 + ((n + t) % 5)), zoom)
        }
      }
    }
    cutaways.clear()
    centreX = Math.round(player.x / zoom)
    centreY = Math.round(player.y / zoom) - 10
    inHall = !!lobby && insideHall(player.x / (16 * zoom), player.y / (16 * zoom))
    const actors: WorldActor[] = sprites
      .filter(
        ({ x, y, img }) =>
          (x + img.width) * zoom >= view.x &&
          (y + img.height) * zoom >= view.y &&
          x * zoom <= view.x + view.w &&
          y * zoom <= view.y + view.h,
      )
      .map((s) => ({
        standingX: s.x * zoom,
        standingY:
          (s.prop.kind === 'tower' ? (inHall ? hall.y - 1 : s.prop.entrance!.y) : s.prop.y) * 16 * zoom,
        draw(c) {
          const { prop, img, x, y } = s
          const px = player.x / zoom,
            py = player.y / zoom
          c.save()
          if (
            history &&
            prop.kind === 'clock' &&
            py >= prop.y * 16 &&
            Math.abs(px - (prop.x * 16 + 8)) < 16 * 10
          ) {
            drawProp(c, s, zoom)
            const a = x + (img.width - history.width) / 2
            c.drawImage(
              history,
              a * zoom,
              (y + img.height - history.height) * zoom,
              history.width * zoom,
              history.height * zoom,
            )
            c.restore()
            return
          } else if (inHall && lobby && prop.kind === 'tower') {
            drawProp(c, s, zoom)
            const a = hall.x * 16 * zoom,
              b = (hall.y - hall.wall) * 16 * zoom
            c.drawImage(lobby.canvas, a, b, lobby.canvas.width * zoom, lobby.canvas.height * zoom)
            c.beginPath()
            c.rect(a, b, lobby.canvas.width * zoom, lobby.canvas.height * zoom)
            c.clip()
            drawRoute(c, path, 16 * zoom)
            c.restore()
            return
          }
          if (
            py < (prop.kind === 'tower' ? prop.entrance!.y : prop.y) * 16 &&
            py > y + s.transparentTop &&
            px > x - 4 &&
            px < x + img.width + 4 &&
            (!s.gateMask ||
              [-6, 0, 6].some((dx) => {
                const u = Math.floor(px - x) + dx
                if (u < 0 || u >= img.width) return false
                return [2, 10, 18].some(
                  (offset) => s.gateMask![4 * (Math.round(py - y - offset) * img.width + u) + 3] > 140,
                )
              })) &&
            (!prop.section ||
              img
                .getContext('2d')!
                .getImageData(Math.round(px - x), Math.max(0, Math.round(py - y) - 8), 1, 1).data[3] > 0)
          ) {
            if (s.gateMask || (prop.entrance && !prop.section && prop.kind !== 'tower')) cutaway(c, s, zoom)
            else {
              c.globalAlpha = 0.45
              drawProp(c, s, zoom)
            }
          } else drawProp(c, s, zoom)
          if (prop.kind === 'blossom' && season === 'spring') {
            c.fillStyle = '#ffd2ba'
            for (let i = 0; i < 5; i++) {
              const f = (t + prop.x + i * 11) % 54
              const left = x + ((i * 19 + prop.y) % 61) + Math.round(Math.sin(f / 5) * 4)
              c.fillRect(left * zoom, (y + 24 + f) * zoom, 2 * zoom, zoom)
            }
          }
          if (prop.kind === 'fountain') {
            c.scale(zoom, zoom)
            spray(c, x, y, t)
          }
          c.restore()
        },
      }))
    if (inHall && lobby) {
      for (const { x, y, canvas } of lobby.pillars)
        actors.push({
          standingY: (y + 51) * zoom,
          draw(c) {
            c.save()
            if (Math.abs(centreX - x - 12) < 19 && centreY < y + 47 && centreY > y - 7) c.globalAlpha = 0.43
            c.drawImage(canvas, x * zoom, y * zoom, canvas.width * zoom, canvas.height * zoom)
            c.restore()
          },
        })
    }
    return actors
  }
  // Hit testing follows the projected silhouette, including setbacks and roofs.
  const interactive = [...sprites].reverse().filter((s) => s.prop.name || s.prop.kind === 'bus')
  function hit(x: number, y: number) {
    if (inHall && insideHall(x / 16, y / 16)) return
    for (const s of interactive) {
      if (cutaways.has(s) && Math.hypot(x - centreX, y - centreY) < (s.gateMask ? 16 : 61)) continue
      const a = Math.floor(x - s.x),
        b = Math.floor(y - s.y)
      if (a < 0 || b < 0 || a >= s.img.width || b >= s.img.height) continue
      if (s.img.getContext('2d')!.getImageData(a, b, 1, 1).data[3] > 100) return s.prop
    }
  }
  function dispose() {
    base.canvas.width = layer.canvas.width = 0
    if (overview) overview.width = 0
    for (const s of sprites) s.img.width = 0
  }
  return { frame, get overview() { return getOverview() }, hit, dispose }
}
