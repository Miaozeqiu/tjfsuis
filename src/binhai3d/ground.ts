import { glade, gardenPots } from './glade'
import { accessCover, pavementPattern, plazaStone, slabs } from './paving'
import { wingPaving } from './wingPaving'
import { teachingCourts } from './teachingCourt'
import { squareGardens } from '../campus/boyu'
import { dining, diningBays } from '../campus/dining'
import { medianPlan } from './xuefu'
import { circles, walkRadius } from '../campus/entranceGarden'
import { gatewayBays } from '../campus/forecourts'
import { saloon } from './saloon'
import { cycle } from './cycles'
import { teachingLot, teachingBays } from '../campus/thirdCollege'
import { boundary } from '../campus/perimeter'
import { paveNorth } from './northYard'
import { footprintPath } from './footprint'
import { planPaint } from './markings'
import { servicePaving } from '../campus/services'
import { stepPath } from '../campus/lakeWalk'
import { lakeParking } from './lakeParking'
import { forecourt as lakeLot } from '../campus/lakeParking'
import { basketball } from './courts'
import { sports, hardcourt } from '../campus/sports'
import { roads, lanePaint, terrain, squareLevel, fountainLevel, floorHeight } from './roads'
import { field } from './field'
import {
  lake,
  island,
  islandWalk,
  jetsPlan,
  bridgeLanding,
  outer,
  bridges,
  lakeDeck,
  jetty,
  lakeCourt,
  lakeApproach,
  parcel,
} from '../campus/binhaiPlan'
import { Model, pattern, pi, type XZ, type XYZ } from './model'
export const left = -256,
  top = -746,
  width = 540,
  depth = 1020
// A17: separate stone and terracotta borders, centred on the dry fountain.
const plazaBands = [
  [51, 32, 1.3, '#ad8680'],
  [45, 29, 0.42, '#8d7c75'],
  [34, 26, 0.87, '#4d4d49'],
  [26, 23.5, 1.1, '#997572'],
  [22.7, 22.7, 0.35, '#494947'],
] as const
function path(points: XZ[]) {
  const p = new Path2D()
  points.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z)))
  return p
}
function lawn(m: Model) {
  return pattern(192, 192, (c) => {
    c.fillStyle = '#90ad58'
    c.fillRect(0, 0, 192, 192)
    for (let i = 0; i < 2600; i++) {
      const x = m.rand() * 192,
        y = m.rand() * 192
      c.fillStyle = m.rand() > 0.55 ? '#28533a19' : '#f8e37718'
      c.fillRect(x, y, m.rand() * 5 + 0.25, m.rand() * 3 + 0.25)
    }
  })
}
export function ground(m: Model) {
  const nav = document.createElement('canvas')
  nav.width = width
  nav.height = depth
  const a = nav.getContext('2d')!
  a.translate(-left, -top)
  a.fillStyle = '#555'
  a.clip(path(boundary))
  a.fillRect(left, top, width, depth)
  const turf = lawn(m)
  const scale = m.budget?.atlasScale ?? 4
  m.tile('terrain', () =>
    pattern(width * scale, depth * scale, (atlas) => {
      atlas.scale(scale, scale)
      atlas.translate(-left, -top)
      const c = m.groundPlan?.record(atlas) ?? atlas
      const stone = m.soft ? pavementPattern(atlas, 'sandstone') : undefined
      const brick = m.soft ? pavementPattern(atlas, 'terracotta') : undefined
      const rect = (x: number, z: number, w: number, d: number, color: string | CanvasPattern) => {
        c.fillStyle = color
        c.fillRect(x, z, w, d)
      }
      const line = (p: Path2D, w: number, color: string | CanvasPattern) => {
        c.lineWidth = w
        c.strokeStyle = color
        c.stroke(p)
      }
      const paint = (p: Path2D, color: string) => {
        c.fillStyle = color
        c.fill(p)
      }
      const disk = (x: number, z: number, r: number, color: string) => {
        c.beginPath()
        c.arc(x, z, r, 0, pi * 2)
        c.fillStyle = color
        c.fill()
      }
      const navy = (p: Path2D, w: number, v: string) => {
        a.lineWidth = w
        a.strokeStyle = v
        a.stroke(p)
      }
      const area = (x: number, z: number, w: number, d: number) => {
        a.fillStyle = '#fefefe'
        a.fillRect(x, z, w, d)
      }
      const trim = (x: number, z: number, w: number, d: number, color: string, t = 0.23) => {
        c.lineWidth = t
        c.strokeStyle = color
        c.strokeRect(x, z, w, d)
      }
      c.fillStyle = atlas.createPattern(turf.image, 'repeat')!
      c.fillRect(left, top, width, depth)
      for (const [x, z, w, d] of [
        [-49, -83, 98, 121],
        [-157, 56, 82, 102],
        [75, 56, 82, 102],
        [69, -72, 84, 92],
        [-185, -489, 160, 296],
        [14, -364, 136, 149],
        [-87, -194, 210, 93],
        [-92, -583, 60, 67],
        [32, -472, 106, 76],
      ]) {
        rect(x, z, w, d, stone ?? '#d5bca3')
        if (!stone) {
          for (let i = 0; i < w; i += 3.6) rect(x + i, z, 0.1, d, '#c2a890')
          for (let j = 0; j < d; j += 3.6) rect(x, z + j, w, 0.1, '#c2a890')
        }
      }
      function water(p: Path2D) {
        line(p, 5.15, '#cbb795')
        line(p, 1.5, '#8f896c')
        a.fillStyle = '#000'
        a.fill(p)
        navy(p, 1, '#000')
        c.save()
        c.clip(p)
        paint(p, '#498f91')
        for (const [s, col] of [
          [16, '#55a19b'],
          [7, '#75b3a1'],
          [2, '#609796'],
        ] as const)
          line(p, s, col)
        for (let i = 0; i < 12500; i++) {
          const x = -255 + m.rand() * 176, z = -440 + m.rand() * 520, length = 1 + m.rand() * 3
          atlas.fillStyle = m.rand() < 0.7 ? '#c6f1da59' : '#255e673b'
          atlas.fillRect(x, z, length, 0.23)
        }
        c.restore()
      }
      water(new Path2D(outer))
      const pond = new Path2D(lake)
      navy(pond, 5.25, '#fefefe')
      water(pond)
      const isle = new Path2D(island)
      paint(isle, '#8eb258')
      line(isle, 1, '#c4c29a')
      a.fillStyle = '#bbb'
      a.fill(isle)
      const footpath = new Path2D(islandWalk)
      line(footpath, 2.65, '#a49276')
      line(footpath, 2.4, '#d5b999')
      navy(footpath, 3.38, '#fff')
      disk(-158, -29, 3.58, '#c5bbab')
      const approach = path([bridges[0][bridges[0].length - 1], bridgeLanding])
      line(approach, 3.36, '#c5bbab')
      navy(approach, 3.76, '#fff')
      for (const p of bridges) {
        line(path(p), 3.4, '#bb8660')
        navy(path(p), 3.9, '#fff')
      }
      const courtyard = new Path2D()
      courtyard.arc(lakeCourt.x, lakeCourt.z, lakeCourt.radius, 0, 2 * pi)
      a.fillStyle = '#fff'
      a.fill(courtyard)
      const entry = path(lakeApproach)
      line(entry, 3.6, '#9c8876')
      line(entry, 3.18, '#dbcbad')
      navy(entry, 3.3, '#fff')
      paint(courtyard, '#cec6b5')
      line(courtyard, 0.4, '#958779')
      c.save()
      c.clip(courtyard)
      const lakeJoint = m.soft ? '#beb5a4' : '#acaa9b'
      for (let i = -12; i <= 12; i += m.soft ? 2 : 1) {
        rect(lakeCourt.x + i, lakeCourt.z - 12, 0.055, 24, lakeJoint)
        rect(lakeCourt.x - 12, lakeCourt.z + i, 24, 0.055, lakeJoint)
      }
      c.restore()
      for (const r of m.soft ? [9.1] : [8.6, 9.1]) {
        const ring = new Path2D()
        ring.arc(lakeCourt.x, lakeCourt.z, r, 0, 2 * pi)
        line(ring, 0.17, '#b29d87')
      }
      line(path(jetty), 3.76, '#97483b')
      navy(path(jetty), 3.7, '#fff')
      const { x: cx, z: cz, width: w, depth: d } = lakeDeck
      area(cx - w / 2, cz - d / 2, w, d)
      rect(cx - w / 2, cz - d / 2, w, d, '#99473b')
      field(m, c)
      area(32, -378, 105, 162)
      const meshCourts = m.finishMaps?.gym?.outside(m)
      // B07: a bank of six fenced courts. Leave a way in at the end of each net.
      function fence(x: number, z: number, len: number, alongX: boolean) {
        meshCourts?.fence(x, z, len, alongX)
        const n = Math.ceil(len / 3.6),
          dx = alongX ? len : 0,
          dz = alongX ? 0 : len
        for (let j = 0; j <= n; j++) m.pole(x + (dx * j) / n, 1.72, z + (dz * j) / n, 0.061, 3.44, '#255a4b')
        for (const h of [0.2, 1.3, 2.36, 3.4])
          m.box(x + dx / 2, h, z + dz / 2, dx || 0.058, 0.062, dz || 0.058, '#336859')
        m.obstacles.push({ x: x + dx / 2, z: z + dz / 2, w: dx || 0.1, d: dz || 0.1, h: 3.44 })
      }
      function net(x: number, z: number, w: number, h: number) {
        if (meshCourts) return meshCourts.net(x, z, w, h)
        for (const s of [-1, 1]) m.pole(x + (s * w) / 2, h / 2, z, 0.064, h + 0.16, '#2b4845')
        for (let j = 0; j < 8; j++)
          m.box(x, h - j * 0.112, z, w, j ? 0.024 : 0.079, 0.036, j ? '#424945' : white)
        for (let i = 0; i <= w * 4; i++)
          m.box(x - w / 2 + i * 0.25, h - 0.39, z, 0.018, 0.78, 0.024, '#394442')
        m.obstacles.push({ x, z, w, d: 0.1, h })
      }
      const { tennis, volleyball } = sports
      for (let i = 0; i < tennis.cols; i++) {
        const x = tennis.x + i * tennis.w
        rect(x, -201, 20, 36, '#729967')
        rect(x + 3.5, -197, 13, 28, '#3075a2')
        trim(x + 4.5, -195, 11, 24, white, 0.15)
        for (const a of [5.9, 14.1]) rect(x + a, -195, 0.15, 24, white)
        for (const b of [-189.4, -176.6]) rect(x + 5.9, b, 8.2, 0.15, white)
        rect(x + 10, -189.4, 0.15, 12.8, white)
        net(x + 10, -183, 12, 1.02)
        for (const a of [-201, -165]) fence(x + 1.6, a, 16.8, true)
      }
      for (let i = 0; i <= tennis.cols; i++) {
        fence(tennis.x + i * tennis.w, -201, 16, false)
        fence(tennis.x + i * tennis.w, -181, 16, false)
      }
      rect(114, -151, 36, 50, '#b96254')
      for (let i = 0; i < volleyball.cols; i++)
        for (let j = 0; j < volleyball.rows; j++) {
          const x = volleyball.x + volleyball.w * (i + 0.5),
            z = volleyball.z + volleyball.h * (j + 0.5)
          rect(x - 4.5, z - 9, 9, 18, '#a3b696')
          trim(x - 4.5, z - 9, 9, 18, white, 0.18)
          for (const s of [-1, 0, 1]) rect(x - 4.5, z + s * 3, 9, 0.15, white)
          net(x, z, 10, 2.33)
        }
      for (const x of [114, 150]) for (const z of [-151, -124]) fence(x, z, 23, false)
      for (const z of [-151, -101]) fence(114, z, 36, true)
      meshCourts?.finish()
      for (const side of [-1, 1]) {
        const start = side === -1 ? -86 : 68
        rect(start, 57, 18, 61, brick ?? '#b78572')
        area(start, 57, 18, 61)
        rect(77 * side - 3, 57, 6, 61, '#937575')
      }
      const stall = (x: number, z: number, w: number, d: number) => {
        trim(x - w / 2, z - d / 2, w, d, white, 0.16)
      }
      for (const { x, z, color } of gatewayBays) {
        stall(x, z, 5.05, 2.93)
        if (color) saloon(m, x, z, color, x < 0, true)
      }
      const { x: tx, z: tz, w: tw, d: td } = teachingLot
      const teachingPaver = m.finishMaps?.forecourt ? '#bc6961' : '#817b78'
      if (m.finishMaps?.forecourt) {
        // A12–13. Continue the red paving down both sides of the road,
        // including the forecourt between the classroom ranges.
        for (const [x, z, w, d] of [[65.4, -51, 8.6, 106], [44, -9, 10.7, 37]]) {
          rect(x, z, w, d, teachingPaver)
          area(x, z, w, d)
        }
        saloon(m, 52.34, -32.5, '#dbd9ce', true)
        saloon(m, 71.81, -0.38, '#bcbfc0', false)
        for (let i = 0; i < 3; i++) cycle(m, 70.13 + i * 1.04, 4.5 + 0.12 * i, -1, i + 2)
        m.obstacles.push({ x: 71.17, z: 4.62, w: 2.83, d: 1.94, h: 1.12 })
      }
      rect(tx, tz, tw, td, teachingPaver)
      rect(tx + 6, tz - 3, 9, 4, teachingPaver)
      area(tx, tz, tw, td)
      for (const { x, z, side, paint } of teachingBays) {
        stall(x, z, 5, 2.76)
        if (paint) saloon(m, x, z, paint, !!side, true)
      }
      for (const { z } of dining) {
        // Run the apron past the side steps to the corner of the stair tower.
        const start = m.finishMaps?.dining && z === dining[0].z ? 15.25 : 10
        rect(-15, z - start, 11.1, start + 10, stone ?? '#cdb69b')
        area(-15, z - start, 11.1, start + 10)
        rect(-14.93, z - 3.86, 10.2, 7.72, brick ?? '#b98672')
        rect(-13.52, z - 3.57, 8.44, 7.14, '#dfc8a3')
        for (let j = -4; j <= 4; j += m.soft ? 2 : 1)
          rect(-13.52, z + j * 0.83, 8.44, 0.052, m.soft ? '#ceb595' : '#b39479')
      }
      rect(-73, -237, 65, 11, '#9c9390')
      area(-73, -237, 65, 11)
      for (const { x, z, across, color } of diningBays) {
        // The first hall now has a projecting vestibule and steps here.
        if (m.finishMaps?.dining && across && Math.abs(z - dining[0].z) < 10) continue
        stall(x, z, across ? 5.12 : 2.96, across ? 2.85 : 5.09)
        if (color) saloon(m, x, z, color, x < -41, across)
      }
      lakeParking(m, c)
      area(lakeLot.x, lakeLot.z, lakeLot.w, lakeLot.d)
      basketball(m, c)
      area(hardcourt.x, hardcourt.z, hardcourt.w, hardcourt.h)
      area(
        sports.basketball.x,
        sports.basketball.z,
        sports.basketball.w * sports.basketball.cols,
        sports.basketball.h,
      )
      // The shops below the west stand open onto the main road pavement.
      rect(6.6, -360, 3.45, 128, '#dcb790')
      area(6.6, -360, 2.38, 128)
      for (let i = 0; i < 128; i += m.soft ? 2 : 1)
        rect(6.6, -360 + i, 3.45, 0.056, m.soft ? '#bb9982' : '#927360')
      // Paved courts and the two-stage fountain square in A13/A18.
      rect(-46, 27, 92, 10, '#c59880')
      rect(-33, 31, 66, 59, '#d5c4b2')
      area(-33, 31, 66, 60)
      area(-34, 10, 68, 28)
      // The detailed square lies a few centimetres above this atlas.
      // A plain backing prevents the old inlays bleeding through at distance.
      if (m.finishMaps?.plaza) {
        rect(-24, 9, 48, 21, '#bab1a7')
        rect(-33, 35.5, 66, 52.1, '#aba9a4')
      } else if (m.soft) {
        rect(-24, 9, 48, 21, '#d5bfa7')
      } else {
        for (let i = 0; i < 34; i++) {
          rect(-33 + i * 2, 31, 0.083, 59, '#a6968b')
          rect(-33, 31 + i * 1.74, 66, 0.088, '#ae998a')
        }
        for (const [w, d, t, col] of plazaBands) trim(-w / 2, jetsPlan.z - d / 2, w, d, col, t)
        const { half, z, rows } = jetsPlan
        const pitch = (2 * half) / rows
        rect(-half, z - half, 2 * half, 2 * half, '#989f9c')
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < rows; j++) {
            const x = -half + i * pitch,
              y = z - half + j * pitch
            rect(x + 0.06, y + 0.06, pitch - 0.12, pitch - 0.12, (i + j) % 2 ? '#bcbeb4' : '#aaa99e')
            disk(x + pitch / 2, y + pitch / 2, 0.12, '#5b6363')
          }
        rect(-24, 9, 48, 21, '#bab1a7')
        for (let j = -12; j <= 12; j++) rect(j * 2, 9, 0.09, 21, '#8f867c')
        for (let j = 0; j < 11; j++) rect(-24, 9 + 2 * j, 48, 0.09, '#978f84')
      }
      for (const [x, z, w, d] of servicePaving) {
        rect(x, z, w, d, stone ?? '#c8b5a2')
        area(x, z, w, d)
        if (!stone) {
          for (let i = 0; i <= w; i++) rect(x + i, z, 0.065, d, '#97877e')
          for (let j = 0; j <= d; j++) rect(x, z + j, w, 0.065, '#97877e')
        }
      }
      paveNorth(c, a)
      const apron = parcel.z + parcel.d / 2
      rect(parcel.x - 17, apron, 34, 11, '#c5ae98')
      area(parcel.x - 17, apron, 34, 11)
      for (let i = -8; i <= 8; i++) rect(parcel.x + i * 2, apron, 0.082, 9, '#968e85')
      for (let j = 1; j <= 4; j++) rect(parcel.x - 17, apron + j * 2, 34, 0.082, '#968e85')
      // Draw road layers as connected paths, with pavement and a curb around the union.
      const roadDefs = roads.map(({ points, w, drive }) => ({
        p: path(points),
        w,
        drive,
        stepping: m.finishMaps?.forecourt && points[0][0] === -136 && points[0][1] === -40,
      }))
      for (const [edge, col] of [
        [6, '#b09c88'],
        [5.6, '#ceac90'],
        [1.2, '#eee3d2'],
        [0.55, '#8e8176'],
        [0, '#676f73'],
      ] as const) {
        c.lineJoin = 'round'
        c.lineCap = 'round'
        for (const { w, p, drive } of roadDefs) {
          if (drive) line(p, w + edge, col)
        }
      }
      a.lineJoin = 'round'
      a.lineCap = 'round'
      for (const { w, p, drive, stepping } of roadDefs) {
        if (stepping) {
          // Keep the old clearance for seeded trees. Granite is drawn
          // separately, exposing the worn grass in the gaps.
          line(stepPath(), 1.4, '#818c53')
        } else if (!drive && w < 9) {
          line(p, w + 0.46, '#a79076')
          line(p, w, stone ?? '#dcc4a2')
        }
        navy(p, w + 1.2, '#fff')
      }
      rect(-33, 180, 66, 18, brick ?? '#c18f7b')
      area(-33, 180, 66, 18)
      rect(28, 169, 23, 14, '#a89986')
      area(28, 169, 23, 14)
      trim(34, 172, 14, 4, '#f8e7c1', 0.16)
      rect(-5, 179, 10, 20, '#676f73')
      for (const side of [-1, 1]) {
        rect(8 * side - 2.4, 174, 4.8, 25, stone ?? '#d2b9a0')
        for (let j = 0; j < 4; j++) trim(19 * side - 7 + j * 3.5, 192, 3.5, 5.8, '#f7e7cf', 0.16)
      }
      for (const side of [-1, 1]) {
        const start = side < 0 ? -110 : 65
        rect(start, 92, 45, 17, '#c99c84')
        area(start, 92, 45, 17)
        for (let j = 0; j < 4; j++)
          trim(start + 1.5 + j * 4.3 + (side < 0 ? 25 : 0), 102.8, 4.3, 5.7, '#ead7ba', 0.21)
      }
      for (let i = 0; i < 4; i++) {
        const z = 143 - i * 39
        const p = path([
          [160, z + 14],
          [211, z + 14],
        ])
        line(p, 4.5, '#b08e74')
        line(p, 4.12, stone ?? '#d4b59a')
        navy(p, 4.12, '#fff')
        for (const x of [174, 190, 206]) {
          rect(x - 2.42, z + 9, 4.84, 4, stone ?? '#d4b59a')
          area(x - 2.42, z + 9, 4.84, 4)
        }
      }
      // A09: warm brick paving extends to the curb, with pale service covers.
      const cover = m.soft ? accessCover() : undefined
      for (const s of [-1, 1]) {
        const x = s < 0 ? -54.7 : 26.9
        rect(x, -48, 27.8, 39, brick ?? '#bc8371')
        area(x, -48, 27.8, 39)
        if (!brick) for (let i = 0; i < 39; i++) rect(x, -48 + i, 27.8, 0.14, '#af7668')
        for (let k = 0; k < 7; k++) {
          const a = (38.62 + (k % 3) * 5.88) * s,
            b = -45.7 + k * 5.17
          if (cover) c.drawImage(cover, a - 0.09, b - 0.084, 1, 1.1875)
          else {
            trim(a, b, 0.82, 1.04, '#e0b49a', 0.16)
            disk(a + 0.41, b + 0.51, 0.31, '#9a7065')
          }
        }
      }
      saloon(m, -34, -13.51, '#e0e0d7', false, true)
      rect(-49, -83, 98, 17, brick ?? '#c58d7b')
      area(-49, -83, 98, 17)
      if (m.soft) wingPaving(m, c, area)
      else {
        for (const s of [-1, 1]) {
          for (let j = 0; j < 9; j++) trim(s * 49 - 1.22, 1 + 2.71 * j, 2.45, 2.71, '#f6dfc5', 0.16)
          for (let j = 0; j < 6; j++) trim(s * 45 - 7.5 + 2.5 * j, 34, 2.5, 4.9, '#f9e8d6', 0.15)
          rect(s * 50 - 4.7, 30, 9.4, 6, '#c3a496')
          rect(s * 49 - 4.5, 31, 9, 4, '#ceaa99')
          for (let k = 0; k < 2; k++) rect(s * 49 - 4.5, 31 + k * 3.8, 9, 0.14, '#f5dec9')
        }
      }
      for (const { x, z, radius } of circles) {
        if (m.finishMaps?.forecourt) {
          disk(x, z, walkRadius + 0.741, '#b3ad9c')
          disk(x, z, walkRadius + 0.637, '#e8ddc9')
          disk(x, z, walkRadius - 0.665, '#56733a')
          disk(x, z, walkRadius - 1.78, '#829d51')
          const ring = new Path2D()
          ring.arc(x, z, walkRadius, 0, pi * 2)
          navy(ring, 2, '#fff')
          continue
        }
        for (const [r, col] of [
          [radius + 1.11, '#c5ab91'],
          [radius + 0.87, '#f5ddba'],
          [radius - 0.94, '#4e8137'],
          [radius - 2.21, '#82a646'],
        ] as const)
          disk(x, z, r, col)
        const ring = new Path2D()
        ring.arc(x, z, radius, 0, pi * 2)
        navy(ring, 2.35, '#fff')
      }
      medianPlan(c)
      // The road mesh already carries the full-resolution paint.
      planPaint(atlas, lanePaint(m))
      c.lineCap = 'butt'
      for (const s of [-1, 1]) {
        rect(s * 43 - 4, 41, 8, 41, m.soft ? '#82a64f' : '#6b8e43')
        if (!m.soft) trim(s * 43 - 4, 41, 8, 41, '#505e39', 0.69)
      }
      for (const [x, z, w, d] of squareGardens) {
        rect(x - 1, z - 1, w + 2, d + 2, '#ad8e77')
        rect(x - 0.8, z - 0.8, w + 1.6, d + 1.6, '#ded2b1')
        c.fillStyle = atlas.createPattern(turf.image, 'repeat')!
        c.fillRect(x, z, w, d)
        if (!m.soft) for (let i = 0; i < d; i += 2.1) rect(x, z + i, w, 1.09, '#51772528')
      }
      for (const [x, z] of [[-41, -322]]) {
        rect(-73, -339, 15, 18, '#c58f79')
        rect(-66, -342, 7, 43, '#d0b28d')
        rect(-58, -341, 39, 8, '#e0c4a3')
        area(-73, -339, 15, 18)
        area(-66, -342, 7, 43)
        area(-58, -341, 39, 8)
        const court = new Path2D()
        court.arc(x, z, 19, 0, 2 * pi)
        a.fillStyle = '#fff'
        a.fill(court)
        for (const [r, col] of [
          [19, m.soft ? '#dfc9b1' : '#ecdcc5'],
          [12.5, m.soft ? '#cfaf95' : '#bd9073'],
          [11, m.soft ? '#dfc9b1' : '#e7d6bf'],
          [9.2, '#c1b297'],
          [8.6, '#54959a'],
        ] as const)
          disk(x, z, r, col)
        a.fillStyle = '#000'
        a.beginPath()
        a.arc(x, z, 9, 0, 2 * pi)
        a.fill()
        a.fillStyle = '#fefefe'
        a.fillRect(-31, -325, 31, 6)
        rect(-32, -325, 27, 6, '#d5bca3')
        for (let j = 0; j < 40; j += m.soft ? 2 : 1) {
          const t = (j * pi) / 20
          if (Math.abs(Math.sin(t)) < 0.22 && Math.cos(t) > 0) continue
          const path = new Path2D()
          path.moveTo(x + 9.5 * Math.cos(t), z + 9.5 * Math.sin(t))
          path.lineTo(x + 18.8 * Math.cos(t), z + 18.8 * Math.sin(t))
          line(path, 0.067, m.soft ? '#c5aa91' : '#a9917b')
        }
      }
      // Local paving with clear walking edges through the residential courtyards.
      for (const z of [-350, -381, -423, -294]) {
        for (const x of [-153, -103]) rect(x - 18, z + 7, 36, 3.2, '#d4b29e')
      }
      for (const block of m.blocks) {
        const p = footprintPath(block)
        for (const t of [6, 3, 1.4]) line(p, t, '#30191b1f')
      }
      m.finishMaps?.westCourt?.paint(c)
      // Fine ground grain is stable at every camera angle.
      const pixels = atlas.getImageData(0, 0, atlas.canvas.width, atlas.canvas.height)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const noise = (m.rand() - 0.5) * (m.soft ? 6 : 14)
        for (let j = 0; j < 3; j++) pixels.data[i + j]! += noise
      }
      atlas.putImageData(pixels, 0, 0)
      if (scale < 4) m.skipRandom(width * depth * (16 - scale * scale))
    }),
  )
  // P20, P39. Keep the middle path to the court separate.
  const courtBrick = m.tile('dorm-court', () =>
    pattern(384, 384, (c) => {
      if (m.soft) return slabs(c, 3, 3, 'clay')
      c.fillStyle = '#897974'
      c.fillRect(0, 0, 384, 384)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 6; j++) {
          const grey = (i + j) % 2
          c.save()
          c.translate(i * 64 + 32, j * 64 + 32)
          if (grey) c.rotate(pi / 2)
          for (let a = 0; a < 4; a++)
            for (let b = 0; b < 2; b++) {
              const variation = (a + 3 * b + i * 2 + j * 7) % 3
              c.fillStyle = (grey ? ['#aba79c', '#aca99f', '#b3ada3'] : ['#c69183', '#bc8b80', '#c59587'])[
                variation
              ]
              c.fillRect(-31 + b * 32, -31 + a * 16, 31, 15)
              c.fillStyle = '#e9dcca55'
              c.fillRect(-31 + b * 32, -31 + a * 16, 30, 1)
            }
          c.restore()
        }
    }),
  )
  for (const [x, z, w, d] of [
    [-75.5, -567, 41, 12.5],
    [-75.5, -545.5, 41, 12.5],
    [-180.5, -202, 57, 3.12],
  ]) {
    m.quad(
      courtBrick,
      [
        [x, 0.022, z + d],
        [x + w, 0.022, z + d],
        [x + w, 0.022, z],
        [x, 0.022, z],
      ],
      '#ffffff',
      w / 4.32,
      d / 4.32,
    )
  }
  teachingCourts(m)
  forecourt(m)
  if (m.soft) {
    glade(m)
    gardenPots(m)
  }
  turf.dispose()
  terrain(m, left, top, width, depth)
  // Surround the site with separate, lower quads so oblique views keep
  // the precision of the walkable surface on lower-precision depth buffers.
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      if (!i && !j) continue
      m.box(left + (i + 0.5) * width, -1.02, top + (j + 0.5) * depth, width, 2, depth, '#94ad70')
    }
  return nav
}
const white = '#f6f1df'

// Close-up paving for the two points where the player faces the main façade.
// Keep the low resolution plan underneath for the minimap and route raster.
function forecourt(m: Model) {
  const stone = m.daylight
  const slab = m.tile('forecourt', () =>
    pattern(512, 512, (c) => {
      if (m.soft) return slabs(c, 3, 3, 'limestone')
      c.fillStyle = '#797672'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          c.fillStyle = ['#b2aea7', '#b6b2ae', '#b8b6b3', '#bdb7b0'][(i * 9 + j * 5 + i * j) % 4]
          c.fillRect(64 * i + 1, 64 * j + 1, 63, 63)
        }
    }),
  )
  m.quad(
    slab,
    [
      [-24, 0.032, 30],
      [24, 0.032, 30],
      [24, 0.032, 9],
      [-24, 0.032, 9],
    ],
    '#ffffff',
    8,
    3.5,
  )
  // P38: red granite strips in the grey paving in front of both wings.
  for (const side of [-1, 1]) {
    for (const [a, t] of [
      [16.8, 0.25],
      [18, 0.84],
      [19.2, 0.28],
    ]) {
      if (m.soft && a !== 18) continue
      const x = side * a
      m.quad(
        'paving-inlay',
        [
          [x - t / 2, 0.048, 30],
          [x + t / 2, 0.048, 30],
          [x + t / 2, 0.048, 9],
          [x - t / 2, 0.048, 9],
        ],
        m.soft ? '#c69d88' : '#a6827a',
      )
    }
  }
  if (m.finishMaps?.plaza) m.finishMaps.plaza(m)
  else illustratedSquare(m, stone)
}

function illustratedSquare(m: Model, stone: boolean) {
  apron(m, 33, 61.55, 26.05, 0.7, m.soft ? '#c9af98' : stone ? '#aaa59d' : '#d1a183')
  const { z: jetZ, half, run, rows } = jetsPlan
  apron(m, half + run, jetZ, half + run, run, m.soft ? '#c9b29e' : stone ? '#b6b6b1' : '#ddb890')
  // Layer the square cuts and terracotta borders at the same scale as the
  // fountain. A repeated patch also keeps joints sharp from the car.
  const plaza = m.tile('squarePavers', () =>
    pattern(2048, 2048, (c) => {
      if (m.soft) return plazaStone(c)
      c.scale(2048 / 64.6, 2048 / 50.7)
      c.translate(32.3, jetZ - 36.2)
      c.fillStyle = stone ? '#a5a49f' : '#c68c71'
      c.fillRect(-33, -33, 66, 66)
      for (let i = -22; i < 22; i++)
        for (let j = -22; j < 22; j++) {
          const seed = ((i * 31 + j * 77 + i * j) >>> 0) % 6
          c.fillStyle = stone
            ? ['#c3c2be', '#c9c7bf', '#c4c3bc', '#c7c7c5', '#c0beba', '#c2c1bd'][seed]
            : ['#edbb8c', '#fac89e', '#efb78c', '#f8c398', '#edb893', '#f0bd92'][seed]
          c.fillRect(i * 1.5 + 0.029, j * 1.5 + 0.029, 1.456, 1.456)
        }
      for (const [w, d, l, col] of plazaBands) {
        c.strokeStyle = col
        c.lineWidth = l
        c.strokeRect(-w / 2, -d / 2, w, d)
      }
      for (const sign of [-1, 1]) {
        c.fillStyle = '#946c67'
        c.fillRect(-32, 78.6 - jetZ + sign * 3.5, 64, 0.51)
        c.fillStyle = '#595453'
        c.fillRect(-32, 78.6 - jetZ + sign * 2.98, 64, 0.18)
      }
      c.save()
      c.translate(0, 78.6 - jetZ)
      c.rotate(pi / 4)
      for (const x of [-2.65, 0])
        for (const y of [-2.65, 0]) {
          c.fillStyle = '#bca79f'
          c.fillRect(x, y, 2.65, 2.65)
          c.strokeStyle = '#785952'
          c.lineWidth = 0.39
          c.strokeRect(x, y, 2.65, 2.65)
          c.strokeStyle = '#454748'
          c.lineWidth = 0.12
          c.strokeRect(x + 0.48, y + 0.48, 1.69, 1.69)
        }
      c.restore()
      for (let j = -22; j <= 22; j++) {
        c.fillStyle = stone ? '#68625940' : '#9343364f'
        c.fillRect(j * 1.5, -33, 0.027, 66)
        c.fillRect(-33, j * 1.5, 66, 0.027)
      }
    }),
  )
  m.quad(
    plaza,
    [
      [-32.3, squareLevel, 86.9],
      [32.3, squareLevel, 86.9],
      [32.3, squareLevel, 36.2],
      [-32.3, squareLevel, 36.2],
    ],
    '#ffffff',
    1,
    1,
  )
  const jets = m.tile('fountain', () =>
    pattern(512, 512, (c) => {
      // Each nozzle already has a metal collar in the animated scene.
      if (m.soft) return slabs(c, 2, 2, 'granite')
      c.fillStyle = '#827480'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          c.save()
          c.translate(i * 256, j * 256)
          c.fillStyle = stone ? '#9f9f9a' : '#b49488'
          c.fillRect(2, 2, 252, 252)
          c.fillStyle = stone ? (i === j ? '#c6c6c1' : '#bdbeba') : i === j ? '#d7bbb0' : '#cbb0a2'
          c.fillRect(13, 13, 230, 230)
          c.strokeStyle = '#878882'
          c.lineWidth = 1.4
          c.strokeRect(13, 13, 230, 230)
          for (let k = 0; k < 4; k++) {
            c.fillStyle = ['#666762', '#99988d', '#3f4744', '#b7afa0'][k]
            c.beginPath()
            c.arc(128, 128, [18, 15, 11, 4][k], 0, 2 * pi)
            c.fill()
          }
          c.restore()
        }
    }),
  )
  m.quad(
    jets,
    [
      [-half, fountainLevel, jetZ + half],
      [half, fountainLevel, jetZ + half],
      [half, fountainLevel, jetZ - half],
      [-half, fountainLevel, jetZ - half],
    ],
    '#ffffff',
    rows / 2,
    rows / 2,
  )
}

// A shallow apron around the plaza and a second one leading up to the jets.
function apron(m: Model, x: number, z: number, half: number, run: number, colour: string) {
  for (const side of [-1, 1]) {
    for (const vertical of [false, true]) {
      const a = vertical ? half : x
      const b = vertical ? x : half
      const n = Math.ceil((a * 2) / 0.5)
      const point = (i: number, r: number): XYZ => {
        const u = ((i * 2) / n - 1) * (a - r)
        const v = side * (b - r)
        const px = vertical ? v : u,
          pz = z + (vertical ? u : v)
        return [px, floorHeight(px, pz), pz]
      }
      for (let i = 0; i < n; i++) {
        const points: [XYZ, XYZ, XYZ, XYZ] = [point(i, 0), point(i + 1, 0), point(i + 1, run), point(i, run)]
        if (vertical === (side === 1)) points.reverse()
        m.quad('solid', points, !m.soft && i % 4 === 0 ? '#c39173' : colour)
      }
    }
  }
}
