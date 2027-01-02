import * as T from 'three'
import { lakeSeats, stepPath } from '../campus/lakeWalk'
import { libraryPlan, libraryTrees } from './details'
import { dorms, lake, island } from '../campus/binhaiPlan'
import { courtTrees } from './teachingCourt'
import { dining, diningBays } from '../campus/dining'
import { landscape } from './landscape'
import { boulevard } from './xuefu'
import { arbour } from './arbour'
import { amber, bookBanner, enamel, fingerpost, ivory, noticeboard } from './enamel'
import type { Streetlight } from './streetlights'
import { blossoms, type Species } from '../campus/orchard'
import { floweringTrees } from '../campus/binFlowers'
import { medianFlowers, teachingGarden } from './teachingGarden'
import { motto } from './motto'
import { floorHeight, roadMargin } from './roads'
import { parterre } from './entranceGarden'
import { campusEdge, sideGate } from './perimeter'
import { northern } from '../campus/perimeter'
import { contains } from './footprint'
import { saloon } from './saloon'
import { southGate } from './southGate'
import { Planting } from './scenery'
import { boyuSquare } from './boyu'
import { Model, pattern, pi, type XZ } from './model'
import { lakeside } from './lakeside'
import { left, top, width, depth } from './ground'
const trunk = '#684738'

// P01/P37. Turn the mounting flange, inset band and rounded cap as one
// continuous steel shell. The pole and its twelve placements share a batch.
function entranceBollard() {
  const section = [
    [0.195, -0.004, 0x353839],
    [0.195, 0.012, 0x474747],
    [0.19, 0.016, 0x858887],
    [0.185, 0.036, 0xa4a49e],
    [0.154, 0.038, 0x5b605f],
    [0.146, 0.057, 0x94958d],
    [0.142, 0.096, 0xb2afaa],
    [0.132, 0.101, 0x616869],
    [0.13, 0.11, 0xb1b4b1],
    [0.13, 0.686, 0xd7d7cb],
    [0.128, 0.69, 0x454844],
    [0.128, 0.7, 0x787e7f],
    [0.128, 0.762, 0x858b88],
    [0.128, 0.77, 0x484847],
    [0.13, 0.775, 0xd8d8ce],
    [0.13, 0.85, 0xd4d5cc],
    [0.128, 0.855, 0x787b76],
    [0.134, 0.861, 0xe1e1d8],
    [0.135, 0.883, 0xc2c4c2],
    [0.129, 0.903, 0xd4d5d1],
    [0.104, 0.924, 0xcecfc8],
    [0.061, 0.94, 0xc5c6bf],
    [0, 0.946, 0xc7c8bf],
  ] as const
  const shell = new T.LatheGeometry(section.map(([r, y]) => new T.Vector2(r, y)), 24)
  const tint = new T.Color()
  const colors = new T.BufferAttribute(new Uint8Array(shell.attributes.position.count * 3), 3, true)
  const uv = shell.attributes.uv
  for (let i = 0; i < colors.count; i++) {
    const [, height, color] = section[i % section.length]!
    tint.setHex(color)
    colors.setXYZ(i, tint.r, tint.g, tint.b)
    uv.setY(i, height * 6)
  }
  shell.setAttribute('color', colors)
  return shell
}

export function garden(m: Model, nav: HTMLCanvasElement) {
  const court = m.finishMaps?.westCourt
  const hedge = m.grove?.hedge ?? m.finishMaps?.hedge
  const ctx = nav.getContext('2d')!
  const plan = m.finishMaps?.plantingPlan?.()
  const test: import('../real3d/plantingPlan').Survey = plan ?? ((_layer, _x, _z, measure) => measure())
  let data: Uint8ClampedArray | undefined
  function pixel(x: number, z: number) {
    data ??= ctx.getImageData(0, 0, width, depth).data
    return data[((z - top) * width + x - left) * 4]
  }
  const lawn = (x: number, z: number) => test('grass', x, z, () => pixel(x, z) === 85)
  const occupied = (x: number, z: number, r: number) => m.blocks.some((o) => contains(o, x, z, r))
  if (m.grove) m.grove.pruneStands = true
  const planting = new Planting()
  const trees: XZ[] = []
  const survey = document.createElement('canvas').getContext('2d')!
  const pond = new Path2D(lake),
    isle = new Path2D(island)
  survey.lineWidth = 1.4
  // The ground uses a 5.15 m stroke around the pond. Keep the root flare
  // on the grassy side as well as the centre of the trunk. Only nudge
  // existing trees, before registering both the canopy and its collision.
  const bank = document.createElement('canvas').getContext('2d')!
  bank.lineWidth = 7.06
  const stones = stepPath()
  function shorePosition(x: number, z: number): XZ {
    if (!test('bank', x, z, () => bank.isPointInStroke(pond, x, z))) return [x, z]
    for (const r of [0.42, 0.84, 1.26, 1.68, 2.1]) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, u = x + r * Math.cos(a), v = z + r * Math.sin(a)
        if (test('steps', u, v, () => bank.isPointInStroke(pond, u, v) || bank.isPointInStroke(stones, u, v))) continue
        if (occupied(u, v, 1.2) || roadMargin(u, v) < 1.4) continue
        if (trees.some(([tx, tz]) => Math.hypot(u - tx, v - tz) < 3.09)) continue
        if (lakeSeats.some((b) => Math.hypot(u - b.x, v - b.z) < 2.4)) continue
        return [u, v]
      }
    }
    return [x, z]
  }
  function tree(x: number, z: number, size = 1, choice = -1, species?: Species) {
    if (x < -76 && z > -195 && z < 10) {
      if (test(survey.lineWidth > 2 ? 'path' : 'pond', x, z, () =>
        (!!m.finishMaps && (survey.isPointInPath(isle, x, z) || (Math.abs(x + 153) < 7 && z >= -8 && z <= 19))) ||
        (survey.isPointInPath(pond, x, z) && !survey.isPointInPath(isle, x, z)) ||
        survey.isPointInStroke(pond, x, z) || survey.isPointInStroke(isle, x, z))) return
    }
    // Give doorways room for both the footpath and the lower crowns.
    for (const [, a, b] of dorms) {
      if (z > b + 7 && z < b + 17 && Math.abs(x - a) < 5.55) return
    }
    if (x > -66 && x < -16 && z > -341 && z < -301) return
    if (x < -4 && x > -16 && dining.some((h) => Math.abs(h.z - z) < 11)) return
    if (diningBays.some((b) => Math.abs(x - b.x) < 3.2 && Math.abs(z - b.z) < 3.12)) return
    if (!species && floweringTrees.some(([a, b]) => Math.hypot(x - a, z - b) < 3.85)) return
    if (species && occupied(x, z, 1.8)) return
    if (roadMargin(x, z) < 0.88) return
    const ax = Math.abs(x)
    if (ax < 54.7 && ax > 27 && z >= -48 && z <= -9) return
    if (ax > 63 && ax < 146 && z > 54 && z < 123) return
    if (x > 70 && x < 96 && z > 25 && z < 57) return
    if (x > 68 && x < 147 && z > -70 && z < 19 && !(x === 124 && z === -39)) return
    // Keep the narrow service strip clear of the east stand's rear screen.
    if (m.finishMaps?.stadium && x >= 148 && x < 149 && z > -352 && z < -240) {
      x += 1.65
      size *= 0.72
    }
    if (court && test('court', x, z, () => court.transplant(x, z))) {
      const bank = court.bank(x, z, trees)
      if (!bank) return
      ;[x, z] = bank
    }
    if (m.finishMaps && x > -136 && x < -76 && z > -87 && z < 7) {
      ;[x, z] = shorePosition(x, z)
    }
    const h = (6.3 + m.rand() * 3.3) * size
    const b = h * 0.37
    const col = choice < 0 ? Math.floor(m.rand() * 8) : choice
    if (!m.grove && !m.finishMaps?.branches) m.pole(x, b * 0.73, z, 0.19 * size, b * 1.45, trunk)
    // Keep the seeded rotation draw when replacing the mound with soil.
    if (m.grove || m.finishMaps?.branches) m.rand()
    else m.oval(x, 0.064, z, b * 0.66, 0.053, b * 0.66, '#61713c', true)
    trees.push([x, z])
    const tones = species && blossoms[species]
    const bloom = tones && { leaves: [tones[0], tones[2], tones[4]], petals: tones[5] }
    planting.crown(m, x, b * 1.65, z, b, col, h, bloom)
    m.obstacles.push({ x, z, w: 0.4, d: 0.4, h })
  }
  if (m.finishMaps?.elevations)
    for (const [x, z, scale] of libraryTrees) {
      planting.contact(x, z, 2.6, 2.6)
      m.obstacles.push({ x, z, w: scale * 0.84, d: scale * 0.84, h: 4.3 })
      m.box(x, 0.127, z, 1.47, 0.06, 1.47, '#594433')
      for (const s of [-1, 1]) {
        m.box(x + s * 0.724, 0.159, z, 0.123, 0.127, 1.58, '#928779')
        m.box(x, 0.159, z + s * 0.724, 1.33, 0.127, 0.123, '#928779')
      }
    }
  function lamp(x: number, z: number, kind: Streetlight | 'banner', yaw = 0) {
    if (roadMargin(x, z) < 0.62) return
    planting.contact(x, z, 2.4, 2.4)
    m.obstacles.push({ x, z, w: 0.45, d: 0.45, h: 4.4 })
    const retail = z < -215 && z > -379 && Math.abs(x) < 6 ? m.finishMaps?.retail : undefined
    if (m.soft || retail) {
      // Preserve the three seeded globe rotations for the plantings that follow.
      for (let k = 0; k < 3; k++) m.rand()
      if (retail) return retail.lamp(m, x, z)
      if (kind === 'banner') {
        bookBanner(m, x, z, Math.sign(x))
        kind = 'lantern'
      }
      return m.streetlight(kind, x, z, yaw)
    }
    m.pole(x, 2.36, z, 0.092, 4.72, '#263936')
    m.pole(x, 0.51, z, 0.21, 1.02, '#334342')
    m.oval(x, 4.83, z, 0.19, 0.32, 0.19, '#b58c4c')
    // P06, dark cast-iron twin arms and the round motto medallion.
    m.disk(x, 4.27, z, 0.39, '#202923')
    m.arch(x, 4.27, z, 0.4, 0.038, '#a88750', true)
    const plaque = m.tile('motto', () =>
      pattern(192, 256, (c) => {
        c.fillStyle = '#202923'
        c.fillRect(0, 0, 192, 256)
        c.fillStyle = '#fff0bd'
        c.textAlign = 'center'
        c.font = 'bold 54px "Songti SC",serif'
        for (const [i, words] of ['德业竞进', '中外求索'].entries())
          for (let j = 0; j < 4; j++) c.fillText(words[j], 55 + i * 82, 55 + 61 * j)
      }),
    )
    for (const s of [-1, 1]) m.wall(x, z + s * 0.05, 4, 0.38, 0.53, s > 0 ? 0 : pi, plaque, '#ffffff')
    for (const s of [-1, 1]) {
      m.pole(x + s * 0.75, 3.76, z, 0.081, 0.17, '#253335')
      m.pole(x + s * 0.75, 4.13, z, m.finishMaps?.elevations ? 0.294 : 0.276, 0.032, '#253335')
      m.pole(x + s * 0.75, 4.57, z, 0.17, 0.14, '#253335')
      m.pole(x + s * 0.36, 4.18, z, 0.065, 0.93, '#2f3937', s * 0.99)
      m.oval(x + s * 0.75, 4.13, z, 0.275, 0.39, 0.275, '#fff2c4')
      m.pole(x + s * 0.75, 4.48, z, 0.27, 0.11, '#253335')
    }
  }
  for (const s of [-1, 1]) {
    const { inner, wing } = libraryPlan(!!m.finishMaps?.elevations)
    // The short row under each library gable sits on the pavement (B05).
    for (let k = 0; k < 6; k++) {
      const a = s * (m.finishMaps?.elevations ? inner + ((k + 0.5) * wing) / 6 : 25.7 + k * 3.34),
        z = -79.34
      m.pole(a, 0.28, z, 0.1, 0.53, trunk)
      if (m.finishMaps?.topiary) {
        m.oval(a, 0.844, z, 0.56, 0.431, 0.55, '#3e5c26', true, 0.91 * k)
        m.finishMaps.topiary(a, z)
        // The paving stops at a flush stone edging. Keep a recessed earth
        // fill below the close-up soil and litter when those fade away.
        m.box(a, 0.009, z, 1.07, 0.04, 1.06, '#604633')
        for (const end of [-1, 1]) {
          m.box(a, 0.025, z + end * 0.575, 1.25, 0.076, 0.09, '#b2a18f')
          m.box(a + end * 0.58, 0.025, z, 0.09, 0.076, 1.054, '#9e9285')
        }
      } else {
        m.shrub(a, 0.83, z, 0.62, 0.64, 0.61, '#516f33', false, 0.91 * k)
        m.shrub(a - 0.12, 1.08, z + 0.04, 0.53, 0.45, 0.5, '#718f3b', true, 0.78 * k)
      }
      planting.contact(a, z, 2.43, 2.05)
      m.obstacles.push({ x: a, z, w: 0.85, d: 0.85, h: 1.5 })
    }
    if (m.finishMaps?.elevations) {
      // B05, single arm over the road at either end of the apron.
      const x = s * (inner + 0.23),
        z = -84.53
      m.pole(x, 2.75, z, 0.065, 5.5, '#919792')
      m.pole(x, 0.51, z, 0.156, 1.02, '#3b4344')
      m.pole(x, 0.28, z, 0.223, 0.163, '#343c3c')
      m.pole(x, 5.625, z - 0.62, 0.048, 1.35, '#969e9e', 0, -1.35)
      m.oval(x, 5.74, z - 1.37, 0.195, 0.092, 0.53, '#c4cdcb', false, 0)
      m.oval(x, 5.708, z - 1.37, 0.163, 0.103, 0.43, '#f7f4e8', false, 0)
      m.obstacles.push({ x, z, w: 0.42, d: 0.42, h: 5.7 })
      planting.contact(x, z, 1.72, 1.72)
    } else lamp(s * 22.3, -81.35, 'lantern')
    // P36 looks down the middle between the two lightboxes. The paired
    // lanterns belong to the side walks behind the hedges.
    const aisle = m.finishMaps?.forecourt
    for (const z of aisle ? [108.2, 116, 143.65, 153.45] : [108, 118, 137, 150]) {
      lamp(s * (aisle ? 11.74 : 7.4), z, z === 108 || z === 150 ? 'banner' : 'lantern')
    }
    for (let i = 0; i < 11; i++)
      if (s > 0 || i < 8)
        tree(
          ((m.finishMaps ? 36.4 : 38) + Math.sin((i * pi) / 2) * 0.9) * s, 42 + i * 4,
          m.finishMaps ? 1.08 + 0.18 * Math.sin(1.92 * i + s) : 0.75,
          m.finishMaps && (i + s) % 4 === 0 ? 5 : 2,
        )
    if (m.finishMaps && !m.finishMaps.forecourt) {
      const x = 41 * s
      // A17: twin paths and the round paved landings in the flanking gardens.
      for (let j = 0; j < 36; j++) {
        m.box(x, 0.024, 40.5 + j, 1.84, 0.056, 0.978, j % 3 === 1 ? '#bab3a2' : '#cac6b9')
      }
      m.pole(x, 0.032, 76, 3.41, 0.067, '#666256')
      m.pole(x, 0.038, 76, 3.17, 0.074, '#c1bbad')
      m.pole(x, 0.042, 76, 2.25, 0.078, '#796659')
      m.pole(x, 0.045, 76, 1.99, 0.086, '#afa998')
    }
    arbour(m, planting, s)
    for (const z of [39, 82]) lamp(31.2 * s, z, 'garden')
    for (let i = 0; i < 12; i++) {
      const x = i % 2 ? 51 : 69,
        z = -79 + i * 14
      if (Math.abs(z + 27) > 6 && Math.abs(z - 33) > 5 && !occupied(s * x, z, 3)) tree(x * s, z, 0.86)
    }
    // The teaching loop runs outside the footpath, the dorm drive between both walks.
    for (let i = 0; i < 5; i++) lamp(53 * s, -71 + i * 32, 'street', s > 0 ? 0 : pi)
    for (const x of [34, 48]) {
      if (hedge) hedge(s * x, 62, 1.63, 0.77, 42)
      else m.box(s * x, 0.38, 62, 1.63, 0.78, 42, '#437238')
      // The coping is separate from the planting so it catches light at tyre height.
      const lip = s * (x - 1.08)
      m.box(lip, 0.178, 62, 0.34, 0.36, 42.18, '#955841')
      for (let i = 0; i < 28; i++) {
        m.box(lip, 0.375, 41.75 + 1.5 * i, 0.414, 0.102, 1.478, i % 3 === 0 ? '#e6b78c' : '#f4cea3')
      }
      planting.flowerbed(m, x * s)
      m.obstacles.push({ x: x * s, z: 62, w: 1.7, d: 42, h: 0.97 })
      for (let j = 0; j < 7; j++) planting.contact(x * s, 44 + j * 6, 4, 11)
    }
    // A14 and A15. The lodges splay towards Xuefu Road. A covered
    // pedestrian entrance stands on each side of the central drive.
    const x = 35 * s,
      angle = -s * 0.34
    m.footprint(x, 186, 13.3, 7.2, 4, undefined, angle)
    if (m.finishMaps?.south) m.finishMaps.south.lodge(x, angle, s)
    else {
      const lodge = m.finishMaps ? '#d8c9b3' : '#d9997c'
      m.box(x, 1.92, 186, 13.3, 3.84, 7.2, lodge, angle)
      for (const side of [-1, 1]) {
        m.wall(
          x + Math.sin(angle) * side * 3.62,
          186 + Math.cos(angle) * side * 3.62,
          0.16,
          12.5,
          3.54,
          angle + (side < 0 ? pi : 0),
          'bay',
          lodge,
          4,
        )
        m.wall(
          x + Math.cos(angle) * side * 6.69,
          186 - Math.sin(angle) * side * 6.69,
          0.15,
          6.8,
          3.6,
          angle + (side * pi) / 2,
          'bay',
          lodge,
          2,
        )
      }
      if (m.finishMaps) {
        // A15: light rendered lodges, recessed door on the gate side.
        const front = (u: number, y: number, d: number, w: number, h: number, depth: number, col: string) =>
          m.box(
            x + Math.cos(angle) * u + Math.sin(angle) * d,
            y,
            186 - Math.sin(angle) * u + Math.cos(angle) * d,
            w,
            h,
            depth,
            col,
            angle,
          )
        front(0, 0.23, 3.68, 13.4, 0.44, 0.21, '#797267')
        front(-s * 4.68, 1.48, 3.82, 2.23, 2.97, 0.16, '#383937')
        front(-s * 4.68, 1.74, 3.93, 1.95, 2.09, 0.07, '#4e6065')
        front(-s * 4.68, 1.44, 3.98, 0.087, 2.91, 0.08, '#c5c3bc')
        front(-s * 4.68, 3.11, 4.21, 2.86, 0.13, 1.24, '#899897')
        front(-s * 4.68, 0.086, 4.2, 2.75, 0.2, 0.97, '#aba59a')
      }
    }
    m.box(x, 3.88, 186, 14, 0.37, 7.9, '#fff3df', angle)
    m.roof(x, 186, 14.4, 8.3, 4.08, 1.96, 0.39, m.finishMaps?.south ? '#e1d2c3' : '#fff5db', angle)
    m.obstacles.push({ x: s > 0 ? 99 : -111, z: 190, w: s > 0 ? 116 : 139, d: 0.42, h: 2 })
    if (!m.finishMaps?.south) m.box(s * 43, 1, 190, 6, 2, 0.5, '#b99883')
    for (let i = 0; i < (s > 0 ? 19 : 24); i++) {
      if (!m.finishMaps?.south) {
        m.box((46 + i * 5.77) * s, 1.02, 190, 0.51, 2.1, 0.51, '#b99883')
        m.box((48.9 + i * 5.77) * s, 0.89, 190, 5.77, 1.78, 0.19, '#53635c')
      }
      tree((s === 1 && i === 0 ? 50 : 47 + i * 5.8) * s, 183, 0.84)
    }
    for (let i = 0; i < 21; i++) {
      const z = -112 - i * 15
      if (
        !occupied(8.85 * s, z, 2) &&
        Math.abs(z + 260) > 9 &&
        Math.abs(z + 385) > 9 &&
        Math.abs(z + 322) > 4
      )
        tree(s * 8.85, z, 0.85)
      if (i % 2 === 0 && i !== 10 && i !== 18)
        lamp(
          s * (s < 0 ? 4.74 : 5.45),
          z + (s === 1 && i === 16 ? 4 : s === 1 && i === 12 ? 8 : 6.7),
          'street',
          s > 0 ? pi : 0,
        )
    }
  }
  for (let i = 0; i < 950; i++) {
    const x = Math.round(m.rand() * 421) - 201,
      z = Math.round(m.rand() * 782) - 593
    if (
      !lawn(x, z) ||
      (x > -157 && x < -95 && z > -157 && z < -109) ||
      (x < 0 && x > -87 && z < -504 && z > -583) ||
      occupied(x, z, 4) ||
      (x > 162 && x < 216 && z > 10 && z < 164) ||
      (z > 30 && Math.abs(x) < 70) ||
      (x > 3 && x < 154 && z < -96 && z > -387) ||
      (x < -78 && x > -185 && z < -194 && z > -488) ||
      (Math.abs(x) < 49 && z > -89 && z < 35) ||
      (x < 0 && x > -87 && z < -95 && z > -210)
    )
      continue
    tree(x, z, 0.86 + m.rand() * 0.48)
  }
  for (const x of [97, 105, 113, 121, 129, 137, 145]) {
    tree(x, 32, 0.96)
    tree(x + 2, 51, 0.92)
    for (const i of [-2, 0, 2]) m.shrub(x + i, 0.76, 35, 1.36, 0.88, 1.38, '#5a883e', true)
  }
  // The old summer scene consumed 36 rotations at the pond. The number
  // of lotus pads accepted by Canvas must not move the avenues after it.
  if (plan) m.withRandomBudget(36, () => lakeside(m))
  else lakeside(m)
  for (const [x, z, size] of [
    [-149, -44, 0.52],
    [-147, -24, 0.64],
    [-161, -42, 0.58],
    [-171, -25, 0.52],
    [-123, -36, 0.82],
    [-121, -31, 0.69],
    [-111, -49, 0.89],
    [-119, -48, 0.92],
    [-93, -46, 0.76],
  ])
    if (!m.finishMaps || x > -145 || z < -41) tree(x, z, size)
  // Tree belts on the lake path, the outer lanes and between dormitory rows.
  function avenue(start: XZ, end: XZ, count: number, size = 1) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1),
        x = start[0] + (end[0] - start[0]) * t + 0.65 * m.rand(),
        z = start[1] + (end[1] - start[1]) * t + 0.65 * m.rand()
      const u = Math.round(x), v = Math.round(z)
      if (!occupied(x, z, 1.2) && test('verge', u, v, () => pixel(u, v) >= 70))
        tree(x, z, size)
    }
  }
  avenue([-198, -455], [-198, -148], 43, 1.14)
  avenue([-203, -129], [-198, 26], 31, 1.24)
  avenue([-95, -185], [-96, -107], 12)
  avenue([-178, -186], [-109, -185], 15, 0.94)
  avenue([-91, -89], [-85, -46], 8)
  avenue([-70, -76], [-70, 7], 11)
  avenue([-104, -110], [-99, -100], 3)
  for (const x of [-180, -136, -85, -21]) avenue([x, -417], [x, -212], 23, 0.78)
  for (const z of [-239, -339, -393, -436]) {
    avenue([-180, z], [-90, z], 12, 0.76)
  }
  for (const z of [-98, -154, -200, -233, -370]) avenue([-80, z], [-17, z], 10, 0.91)
  for (const z of [-158]) avenue([15, z], [130, z], 19, 0.74)
  for (const x of [148, 166]) avenue([x, -368], [x, -214], 30)
  for (const x of [65, -66]) avenue([x, 17], [x, 103], 10, 0.89)
  for (const z of [-76, 30, 59, 155, 176]) {
    for (const s of [-1, 1]) if (s < 0 || z !== 30) avenue([78 * s, z], [147 * s, z], 9, 0.87)
  }
  for (const s of [-1, 1]) {
    // Flower beds, campus notice boards and stone seats alongside the broad steps.
    if (!m.finishMaps?.forecourt)
      for (const z of [86, 132]) {
        const x = 21 * s
        if (m.soft) {
          noticeboard(m, x, z)
          continue
        }
        for (const a of [-1, 1]) m.pole(x + 2.8 * a, 1.19, z, 0.1, 2.38, '#396258')
        m.box(x, 1.91, z, 6.53, 1.92, 0.29, '#316150')
        m.box(x, 1.91, z + 0.16, 6.2, 1.64, 0.04, '#d4edeb')
        m.box(x, 3.02, z, 6.98, 0.26, 0.79, '#444f44')
        for (let j = -2; j <= 2; j++) {
          m.box(x + j * 1.16, 2.38, z + 0.2, 1.03, 0.3, 0.04, j % 2 ? '#e39466' : '#658eb1')
          for (let i = 0; i < 4; i++)
            m.box(x + j * 1.16, 1.48 + 0.19 * i, z + 0.2, 0.94, 0.045, 0.06, '#7d938d')
        }
      }
    for (const z of [47, 58, 69, 80]) {
      planting.contact(s * 31.2, z, 2.7, 6)
      m.obstacles.push({ x: 31.2 * s, z, w: 0.89, d: 3.4, h: 0.73 })
      if (m.soft) {
        m.round(31.2 * s, 0.59, z, 0.84, 0.285, 3.39, '#e49857')
        for (const t of [-1, 1]) m.round(31.2 * s, 0.27, z + t * 1.24, 0.65, 0.49, 0.43, enamel)
      } else {
        m.box(31.2 * s, 0.59, z, 0.71, 0.22, 3.39, '#d5cabc')
        for (const t of [-1, 1]) m.box(31.2 * s, 0.27, z + t * 1.24, 0.55, 0.46, 0.42, '#998778')
      }
    }
    for (const j of [5.36, 10.45, 11.96, 13.47]) {
      const a = s * j
      m.pole(a, 0.4, 190, 0.12, 0.8, '#465154')
      m.pole(a, 0.66, 190, 0.125, 0.1, '#fff6bf')
      m.obstacles.push({ x: a, z: 190, w: 0.33, d: 0.33, h: 0.8 })
    }
  }
  parterre(m, tree)
  m.finishMaps?.forecourt?.(m)
  // Keep the stone garden clear of the western walk's southern arc.
  if (m.finishMaps?.forecourt) motto(m, -41, 82.03)
  else motto(m, -38.4, 78)
  // P01. Short silver bollards outside the main portico. Leave
  // breaks on the entrance axis and at each side staircase.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (5 + 2.6 * i),
        z = 24
      if (m.soft) {
        m.pole(x, 0.15, z, 0.293, 0.22, enamel)
        m.pole(x, 0.52, z, 0.217, 0.76, enamel)
        m.pole(x, 0.73, z, 0.226, 0.2, amber)
        m.oval(x, 0.905, z, 0.232, 0.153, 0.232, ivory)
      } else if (m.finishMaps?.forecourt) {
        // Keep the old caps' seeded rotation. Subsequent trees use the
        // same sequence for both their geometry and the routing grid.
        m.fitting('entrance-bollard', entranceBollard, x, floorHeight(x, z, true), z, m.rand() * pi)
      } else {
        m.pole(x, 0.09, z, 0.22, 0.11, '#757676')
        m.pole(x, 0.5, z, 0.147, 0.84, '#c7c7bd')
        m.pole(x, 0.77, z, 0.15, 0.07, '#888d8e')
        m.pole(x, 0.91, z, 0.153, 0.058, '#f1efe3')
        m.oval(x, 0.94, z, 0.146, 0.055, 0.146, '#eeeeea')
      }
      m.obstacles.push({ x, z, w: 0.39, d: 0.39, h: 0.98 })
    }
  }
  // The west approach to the tennis hall, visible in its street view.
  tree(28.4, -134.6, 0.78)
  southGate(m)
  // Low planted median, with breaks at the junctions.
  m.box(0, 0.16, 132, 1.52, 0.32, 44, '#ded2bd')
  if (m.grove) {
    m.grove.hedge(0, 132, 1.06, 0.62, 43.42, 0, 0.32)
    // Keep all later plantings on their original seeds.
    for (let i = 0; i < 38; i++) m.rand()
  } else if (m.finishMaps?.hedge) {
    m.finishMaps.hedge(0, 132, 1.423, 0.483, 43.56, 0, false, 0.308)
    for (let i = 0; i < 38; i++) m.rand()
  } else {
    for (let j = 0; j < 38; j++) {
      const z = 110.8 + 1.15 * j
      const yaw = m.rand() * pi
      m.oval(
        0,
        m.finishMaps ? 0.43 : 0.56,
        z,
        0.76,
        m.finishMaps ? 0.28 : 0.49,
        0.83,
        j % 3 ? '#537834' : '#608549',
        true,
        yaw,
      )
    }
  }
  m.obstacles.push({ x: 0, z: 132, w: 1.6, d: 44, h: 1 })
  for (const [x, z, label] of [
    [-54, 87, '← 一号教学楼'],
    [54, 87, '二号教学楼 →'],
    [7, -96, '体育场 ↑'],
    [7, -477, '快递站 →'],
    [164, -494, '← 快递站'],
    [-8, -103, '← 篮球场'],
    [53, -80, '网球馆 ↑'],
    [66, -13, '三号教学楼 →'],
    [-67, 15, '← 映清湖'],
  ] as const) {
    if (m.soft) {
      fingerpost(m, x, z, label)
      continue
    }
    m.pole(x, 1.19, z, 0.098, 2.38, '#3f5049')
    if (m.finishMaps?.elevations) {
      // Galvanised back and two fixing channels on the unprinted side.
      m.box(x, 2.21, z, 3.39, 0.92, 0.15, '#909895')
      for (const dy of [-0.29, 0.29]) {
        m.box(x, 2.21 + dy, z - 0.106, 3.25, 0.063, 0.058, '#636e6c')
        m.box(x, 2.21 + dy, z - 0.132, 0.295, 0.104, 0.109, '#555f5d')
        for (const sx of [-1, 1]) m.box(x + sx * 0.109, 2.21 + dy, z - 0.193, 0.031, 0.031, 0.035, '#c0c3bc')
      }
    } else m.box(x, 2.21, z, 3.39, 0.92, 0.15, '#f3e9c7')
    m.sign(x, 2.21, z + 0.086, label, 3.31, 0.83)
  }
  // Outer edge of the field and a planted central square between the two cafeterias.
  boyuSquare(m)
  for (const z of [-299, -345]) for (let j = -4; j <= 4; j++) tree(-41 + j * 5, z, 0.77)
  for (const x of [-62, -19]) for (const z of [-311, -327, -336]) tree(x, z, 0.72)
  for (let k = 0; k < 44; k++) {
    const a = (k * pi * 2) / 44
    if (Math.abs(Math.sin(a)) < 0.32 || Math.cos(a) < -0.4) continue
    if (m.finishMaps?.boyu && Math.sin(a) < -0.66) {
      // The continuous planting leaves the covered walk clear.
      m.rand()
      continue
    }
    m.shrub(-41 + 14.4 * Math.cos(a), 0.6, -322 + 14.4 * Math.sin(a), 1.45, 0.84, 1.4, '#608d35', true)
  }
  for (const z of [-343, -249])
    for (const x of [10.5, 146]) {
      m.pole(x, 9, z, 0.19, 18, '#c9c3ae')
      m.box(x, 18, z, 4.8, 1.8, 0.42, '#6a7d74')
      for (let j = -3; j <= 3; j++) m.box(x + j * 0.63, 18, z + 0.22, 0.52, 1.45, 0.21, '#fff5df')
    }
  for (const [x, z, angle, name] of [
    [186, -90, pi / 2, '东 门'],
    [...northern.gate, pi / 2 + Math.atan2(39, 115), '新 北 门'],
    [175, -490, pi / 2, '老 北 门'],
  ] as const) {
    sideGate(m, x, z, angle, name)
  }
  // Paved approaches terminate at the gates. Keep sightlines open down the lane.
  avenue([11, -665], [11, -610], 8, 0.83)
  avenue([-11, -665], [-11, -610], 8, 0.83)
  for (const x of [192, 204, 215]) for (const z of [-103, -77]) tree(x, z, 0.92)
  for (const x of [162, 175, 182]) for (const z of [-504, -477]) tree(x, z, 0.85)
  // P31: a low line of pollarded trees outside the circle, with
  // taller, trailing willows near the water and along the western bank.
  for (const [x, z, size] of [
    [-147, -136, 0.61],
    [-145, -143, 0.53],
    [-137, -148, 0.62],
    [-129, -149, 0.55],
    [-121, -148, 0.7],
    [-128, -119, 0.67],
    [-122, -120, 0.72],
    [-115, -124, 0.89],
    [-108, -129, 1.07],
    [-105, -119, 1.31],
    [-102, -138, 0.84],
    [-103, -155, 0.96],
    [-112, -152, 1.1],
    [-113, -116, 1.06],
    [-103, -113, 0.96],
    [-107, -110, 0.83],
    [-112, -107, 1.12],
  ])
    tree(x, z, size)
  for (const [x, z, size] of [
    [-145, -128, 0.82],
    [-134, -119, 0.71],
    [-135, -149, 0.76],
    [-114, -158, 0.89],
    [-196, -158, 1.1],
    [-191, -64, 1.23],
    [-121, -109, 0.86],
  ]) {
    trees.push([x, z])
    planting.willow(m, x, z, size)
    m.obstacles.push({ x, z, w: 0.42, d: 0.42, h: 6.7 * size })
  }
  // The trees on the lake path continue past the guest wing (B01).
  avenue([-206, 32], [-210, 154], 18, 0.94)
  avenue([-198, 101], [-198, 157], 9, 0.8)
  avenue([-151, 175], [-80, 175], 12, 0.86)
  avenue([-183, 53], [-124, 53], 11, 0.75)
  for (let n = 0; n < 4; n++) {
    const z = 143 - 39 * n
    for (const x of [180, 200]) tree(x, z + 9.48, 0.73)
    for (const x of [172, 183, 198, 207]) tree(x, z - 11, 0.69)
  }
  campusEdge(m, avenue)
  for (const [x, z, species] of floweringTrees) {
    if (lawn(x, z)) tree(x, z, species === 'acacia' ? 0.98 : 0.76, 4, species)
  }
  teachingGarden(m, planting)
  boulevard(m, planting)
  for (const [x, z, size] of courtTrees) tree(x, z, size, 4)
  if (m.finishMaps) {
    // Occupy only existing marked bays, leaving the pedestrian lanes open.
    for (const [x, paint] of [
      [-24.25, '#e3e4df'],
      [-17.25, '#34404b'],
      [-13.75, '#bec5cb'],
      [13.75, '#454a48'],
      [20.75, '#e5e2d8'],
      [24.25, '#525963'],
    ] as const) {
      saloon(m, x, 194.68, paint, x < 0)
      planting.contact(x, 194.68, 2.99, 6.23)
    }
    for (const s of [-1, 1]) {
      // The entrance belt in A15 continues towards both curved lecture buildings.
      for (let i = 0; i < 11; i++) {
        const x = s * (27 + i * 5.6)
        const z = 169 + Math.sin(i * 4.15 + s) * 5
        if (!occupied(x, z, 2.1)) tree(x, z, 1.05 + 0.27 * Math.cos(i + s))
      }
      for (let i = 0; i < 9; i++) {
        const x = s * (12.2 + i * 3.42)
        if (!occupied(x, 87, 1.6)) tree(x, 87, 1.04 + 0.24 * Math.sin(i * 3.74 + s))
      }
    }
    // A17–18: a dense belt of mixed crowns between the main building
    // and the lake. Only plant on grass outside paths and existing crowns.
    for (let i = 0; i < 220; i++) {
      const x = -68 - Math.floor(56 * (0.5 + 0.5 * Math.sin(i * 59.147)))
      const z = -84 + Math.floor(115 * (0.5 + 0.5 * Math.cos(i * 17.125)))
      if (!lawn(x, z) || occupied(x, z, 3)) continue
      if (trees.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 18)) continue
      tree(x, z, 1.06 + 0.3 * Math.sin(i * 1.54))
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const x = side * (51 + Math.sin(j * 13.54)),
          z = 42 + 4.52 * j
        if (!trees.some(([u, v]) => Math.hypot(x - u, z - v) < 3.7))
          tree(x, z, 1.12 + 0.19 * Math.cos(j * 9.1))
      }
    }
    // Closed canopy around the east landing. Reserve the island lawn and both paths.
    for (let i = 0; i < 480; i++) {
      const x = -195 + Math.round(108 * ((i * 0.754877666) % 1))
      const z = -79 + Math.round(92 * ((i * 0.56984029) % 1))
      if (x < -139 && z < -2 && x > -176) continue
      if (!lawn(x, z) || occupied(x, z, 2)) continue
      if (trees.some(([u, v]) => Math.hypot(x - u, z - v) < 3.25)) continue
      tree(x, z, 0.98 + 0.32 * Math.sin(i * 1.7))
    }
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const a = i * 0.32 - 0.77
        const x = -158 - (5.2 + row * 1.36) * Math.cos(a),
          z = -29 + (5.2 + row * 1.36) * Math.sin(a)
        if (m.finishMaps.hedge) {
          m.finishMaps.hedge(x, z, 0.96, 0.68, 0.93, a, true)
          m.rand()
        } else m.oval(x, 0.31, z, 0.5, 0.42, 0.48, '#729448', true)
        // B06: short staggered shrubs on the outside of the island bend.
        if (i < 5) {
          const u = -158 - (5.2 + row * 1.36) * Math.cos(a + 0.16)
          const v = -29 + (5.2 + row * 1.36) * Math.sin(a + 0.16)
          if (m.finishMaps.hedge) m.finishMaps.hedge(u, v, 0.76, 0.56, 0.82, a, true)
          else m.oval(u, 0.267, v, 0.44, 0.348, 0.42, '#859958', true, a)
        }
      }
    }
    medianFlowers(m)
  }
  // Finish the seeded landscape before adding the groves identified in
  // P31 and A25. Keep the circle, the approach and both shore paths open.
  // Preserve the seeded campus layout independently of the outlying
  // ridge. Its perimeter is also sampled with Canvas path tests.
  if (plan) m.withRandomBudget(47972, () => landscape(m))
  else landscape(m)
  if (m.finishMaps?.branches) {
    for (let i = 0; i < 610; i++) {
      const x = -206 + Math.floor(109 * ((i * 0.754877666) % 1))
      const z = -177 + Math.floor(74 * ((i * 0.56984029) % 1))
      if (x < -150 && x > -194) continue
      if (!lawn(x, z) || !lawn(x + 1, z) || !lawn(x - 1, z) || !lawn(x, z + 1) || !lawn(x, z - 1)) continue
      if (occupied(x, z, 2.6) || trees.some(([u, v]) => Math.hypot(x - u, z - v) < 4.16)) continue
      tree(x, z, 1.07 + 0.19 * Math.sin(2.3 * i))
    }
  }
  if (m.finishMaps?.forecourt) {
    // A15–17. Complete both verges after the seeded campus has been laid
    // out. Stagger the avenue ends, leaving gaps across all four walks.
    const add = (x: number, z: number, scale: number) => {
      if (z >= 101 && z <= 150 && Math.abs(Math.abs(x) - 27) < 2.2) return
      if (occupied(x, z, 1.57) || trees.some(([u, v]) => Math.hypot(x - u, z - v) < 3.1)) return
      tree(x, z, scale)
    }
    for (const s of [-1, 1]) {
      for (const u of [12.2, 16, 21.9, 31.6, 36.9, 42.3, 47.83]) {
        add(s * u, 101.36, 1.19 + 0.109 * Math.cos(u * s))
      }
      for (const u of [43.38, 47.73, 51.56]) add(u * s, 86.62, 1.24)
      for (const v of [109, 115, 121, 129, 135, 141, 147, 153]) {
        const u = 60 - 0.61818 * (v - 110)
        add(s * (u - 10.87), v, 1.133 + 0.077 * Math.sin(v * s))
        add(s * (u + 10.89), v, 1.18)
      }
      for (const u of [14.17, 19.4, 24.1]) add(s * u, 155.48, 1.12)
      for (const u of [16.21, 21.85, 27.52, 33.06, 39.41, 45, 49.77, 56.2])
        add(s * u, 174.26 + 0.44 * Math.cos(u * s), 1.17)
      for (const u of [70, 77.36, 84.61, 92.06, 100.3, 107.15, 114.03, 121.4, 129.62, 137.14])
        add(s * u, 157.02 + 0.51 * Math.sin(s * u), 1.14)
    }
    // The tree line in A13–17 follows the outside of the beds. Leave
    // openings beside both ends of the white wall and the crossing.
    for (const s of [-1, 1]) {
      for (const [x, z, size] of [[53.7, 7.6, 1.18], [53, 18, 0.91], [52.8, 26, 1.12],
        [49.85, 43.25, 1.31], [50.33, 67, 1.2], [51.5, 77.6, 1.23], [52.5, 84.7, 1.14]])
        add(s * x, z, size)
    }
    for (const [x, z, size] of [[-88.9, 44.95, 1.13], [-79.9, 19.2, 1.03],
      [-99.8, 50.6, 1.23], [-96, 51.22, 0.84], [-88.7, 59.74, 1.01]])
      add(x, z, size)
    // A13. Keep the sightline through the arch and the crossings clear.
    add(51.87, 12.93, 1.17)
    for (const z of [-49, -41, -33, -26, -13, -3, 4, 12, 19, 34, 41, 49]) {
      add(67.54 + 0.21 * Math.cos(z), z, 1.15 + 0.14 * Math.sin(z))
    }
    for (const [x, z] of trees) {
      if (x < 66 || x > 68.1 || z < -51 || z > 54) continue
      const y = floorHeight(x, z, true)
      m.box(x, y + 0.007, z, 1.27, 0.071, 1.27, '#584437')
      for (const s of [-1, 1]) {
        m.box(x + s * 0.68, y + 0.045, z, 0.11, 0.13, 1.47, '#a79b8d')
        m.box(x, y + 0.045, z + s * 0.68, 1.25, 0.13, 0.11, '#a79b8d')
      }
    }
    // B06 and A18. A dense canopy over the bank, with an open lawn
    // around the pavilion and a distinct tree line facing the main road.
    const path = stepPath()
    survey.lineWidth = 5.92
    for (let i = 1; i <= 3200; i++) {
      const x = -135 + Math.floor(69 * ((i * 0.754877666) % 1))
      const z = -85 + Math.floor(116 * ((i * 0.56984029) % 1))
      if ((x < -104 && z > 12) || (x < -111 && z < -76)) continue
      if (!lawn(x, z) || test('paved', x, z, () =>
        !!court?.paved(x, z) || survey.isPointInPath(pond, x, z) ||
        survey.isPointInStroke(pond, x, z) || survey.isPointInStroke(path, x, z))) continue
      if (
        lakeSeats.some((b) => Math.hypot(x - b.x, z - b.z) < 3.2) ||
        roadMargin(x, z) < 3.3 ||
        occupied(x, z, 4)
      )
        continue
      if (trees.some(([u, v]) => Math.hypot(x - u, z - v) < (z < 6 && x < -78 ? 3.85 : 4.72))) continue
      tree(x, z, 1.03 + 0.21 * Math.sin(i * 6.63))
    }
    // Give both arms the same walking cost as the bridge. Keep this
    // after the seeded planting so changing a bend cannot move other trees.
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, -left, -top)
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#fff'
    ctx.stroke(path)
    ctx.restore()
    m.obstacles.push(...lakeSeats)
  }
  if (m.grove) {
    // Some paved teaching courts and dormitory aprons have the same
    // route cost as lawn. Cross-check the painted surface at metre scale.
    const sample = document.createElement('canvas')
    sample.width = width
    sample.height = depth
    const cover = sample.getContext('2d')!
    cover.drawImage(m.materials.get('terrain')!.image, 0, 0, width, depth)
    const paint = cover.getImageData(0, 0, width, depth).data
    const turf = (x: number, z: number) => {
      const i = ((Math.floor(z) - top) * width + Math.floor(x) - left) * 4
      return pixel(Math.floor(x), Math.floor(z)) === 85 && paint[i + 1] > paint[i] + 12 && paint[i + 1] > paint[i + 2] + 36
    }
    const grove = m.grove
    function lawnSpace(u: number, v: number, r: number) {
      return (
        !(u > 3 && u < 154 && v < -96 && v > -387) &&
        turf(u, v) && turf(u - r, v) && turf(u + r, v) && turf(u, v - r) && turf(u, v + r) &&
        roadMargin(u, v) >= 3.48 && !survey.isPointInPath(pond, u, v) && !occupied(u, v, r)
      )
    }
    function tuft(u: number, v: number, angle: number) {
      if (!lawnSpace(u, v, 0.77)) return
      grove.grass(u, v, angle)
      planting.contact(u, v, 1.9, 1.9)
    }
    for (const [x, z] of trees) {
      if (!turf(x, z) && roadMargin(x, z) > 1.5 && !survey.isPointInPath(pond, x, z)) {
        // A shallow stone rim keeps the tree pit distinct from the paving.
        m.pole(x, 0.046, z, 1.02, 0.114, '#efc69c')
        m.pole(x, 0.089, z, 0.892, 0.045, '#6a4730')
      }
      // Small groups at the feet of selected trees, leaving a continuous
      // strip of open grass along the middle of the two formal gardens.
      const side = Math.sign(x)
      const border = Math.abs(Math.abs(x) - 38) < 1 && z >= 42 && z <= 82
      if (border && Math.sin(z * 0.44 + side) > 0.31) {
        const u = x + side * 0.84
        const v = z + 0.61
        if (lawnSpace(u, v, 1.34) && lawnSpace(u, v - 1.41, 0.86)) {
          grove.bush(u, 0.26, v, 1.12, 0.58, 1.21, z * 1.36)
          grove.bush(u - side * 0.31, 0.17, v - 1.41, 0.76, 0.43, 0.76, -z)
          planting.contact(u, z, 3.3, 4.7)
          continue
        }
      }
      // Confine the short grasses to the tree feet. The entrance lawns
      // have a clearer centre, with flowers concentrated in raised beds.
      const tufts = Math.abs(x) < 66 && z > 30 ? 1 : 3
      for (let j = 0; j < tufts; j++) {
        const a = x * 13.12 + z * 3.23 + j * 2.4
        const r = 0.87 + 0.32 * j + 0.18 * Math.sin(a * 4)
        tuft(x + r * Math.cos(a), z + r * Math.sin(a), a)
      }
    }
    // Low flowers frame the two students on the south lawn.
    for (let j = 0; j < 17; j++) {
      const t = j * 2.4
      tuft(
        -19.6 + Math.cos(t) * (2.75 + 0.63 * Math.sin(j)),
        112.4 + Math.sin(t) * (2 + 0.48 * Math.cos(2 * j)),
        (Math.PI * j) / 3.05,
      )
    }
    // A few ribbons of flowers in open, sunny patches away from the tree line.
    for (let i = 1; i <= 4450; i++) {
      const x = -195 + 395 * ((i * 0.754877666) % 1)
      const z = -411 + 595 * ((i * 0.56984029) % 1)
      if ((Math.abs(x) < 66 && z > 30) || !turf(x, z)) continue
      for (let j = 0; j < 4; j++) {
        const a = i * 3.375 + j * 2.4
        tuft(x + 0.69 * j * Math.cos(a), z + 0.41 * j * Math.sin(a), a)
      }
    }
  }
  court?.install(m, ctx, planting, trees)
  if (m.finishMaps?.branches) {
    // B04 / A20. Leave breaks for the three cross walks. This last row
    // must not change the seeded positions of any earlier trees.
    for (let i = 0; i < 25; i++) {
      const x = -82.6 + i * 2.89
      if ([-77, -46, -14].some((a) => Math.abs(x - a) < 1.84)) continue
      tree(x, -191.32 + 0.39 * Math.sin(53.2 * i), 1.17, 1)
    }
  }
  m.grove?.glade()
  planting.finish(m, floorHeight, plan)
  return trees
}
