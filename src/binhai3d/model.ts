import type { MobileBudget } from '../real3d/mobile'
import { paintSign } from './lettering'
import { clayRoof, firedClay } from './kiln'
import { sash } from './sashes'
import { streetlightGeometry, type Streetlight } from './streetlights'
import { Grove } from './grove'
import { GroundPlan } from './groundDetail'
import { largeGlobe, mouldedBox, smallGlobe } from './softCampus'
import { campusReflection } from './reflection'
import { Windows, type WindowFinish } from './windows'
import { MeshFloats, quadIndex } from './meshBuffers'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type XZ = [number, number]
export type XYZ = [number, number, number]
export type Footprint = { yaw?: number; roof?: string; x: number; z: number; w: number; d: number; h: number }
export const pi = Math.PI
export function pattern(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
  limit = Infinity,
) {
  // Draw directly at the atlas resolution. Shrinking a finished 4K canvas
  // still reserves its entire backing store during campus construction.
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, limit / Math.max(w, h))
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const context = canvas.getContext('2d')!
  if (scale < 1) context.scale(canvas.width / w, canvas.height / h)
  draw(context)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = w > 1900 ? 8 : 4
  return map
}
function surface(key: string, soft: boolean) {
  const [kind, tint] = key.split(':')
  return pattern(256, 256, (c) => {
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    if (kind === 'roof' || kind === 'panelRoof') {
      rect(kind === 'roof' ? '#b34c3c' : '#e1dfd9', 0, 0, 256, 256)
      if (soft) {
        for (let x = 0; x < 256; x += 32) {
          rect('#66382b27', x, 0, 2, 256)
          rect('#ffebc822', x + 2, 0, 3, 256)
        }
        return
      }
      for (let x = 0; x < 256; x += 8) {
        rect('#ffb59970', x, 0, 2, 256)
        rect('#4b1f3644', x + 5, 0, 2, 256)
      }
      for (let y = 0; y < 256; y += 12) rect('#581d213f', 0, y, 256, 1)
      return
    }
    if (kind === 'stone') {
      rect('#cebfa8', 0, 0, 256, 256)
      const h = soft ? 64 : 32
      for (let y = 0; y < 256; y += h) {
        rect(soft ? '#bcad99' : '#a39888', 0, y, 256, 2)
        for (let x = y % (2 * h) ? h : 0; x < 256; x += h * 2)
          rect(soft ? '#beaf9b' : '#b2a496', x, y, 2, h)
      }
    } else if (kind === 'glass') {
      if (soft) {
        // Mullions are already modelled in front of this backing.
        const sky = c.createLinearGradient(0, 0, 0, 256)
        sky.addColorStop(0, '#7397a4')
        sky.addColorStop(1, '#4e7180')
        c.fillStyle = sky
        c.fillRect(0, 0, 256, 256)
        return
      }
      rect('#838fa5', 0, 0, 256, 256)
      for (let j = 0; j < 256; j += 64)
        for (let i = 0; i < 256; i += 64) {
          const grd = c.createLinearGradient(i, j, i + 30, j + 64)
          grd.addColorStop(0, '#bdd6f3')
          grd.addColorStop(1, '#777a98')
          c.fillStyle = grd
          c.fillRect(i + 2, j + 2, 61, 61)
        }
      return
    } else {
      rect(tint || '#fbfaf5', 0, 0, 256, 256)
      for (let j = 0; j < 256; j += 8)
        for (let i = j % 16 ? -12 : 0; i < 256; i += 24)
          rect(
            ['#350d1430', '#350d1424', '#350d1426', '#350d141b'][((i * 31 + j * 7 + j * i + 97) >>> 3) % 4],
            i,
            j,
            23,
            7,
          )
    }
    if (kind === 'brick' || kind === 'stone') return
    const dorm = kind === 'balcony'
    const flat = kind === 'residence'
    // White lintel, shadowed reveal and a divided sash. The tile is one bay.
    if (dorm) {
      rect('#ece4da', 0, 0, 256, 256)
      rect(tint, 8, 0, 240, 256)
      rect('#68534c', 21, 1, 214, 247)
      rect('#988472', 43, 25, 191, 208)
      rect('#573c3040', 22, 5, 214, 41)
    }
    if (flat) {
      rect(tint, 0, 0, 256, 256)
      rect('#dfdcd4', 40, 196, 176, 60)
      rect('#f1eee4', 0, 0, 256, 39)
      rect('#f3f1ea', 0, 0, 11, 256)
      rect('#f3f1ea', 245, 0, 11, 256)
    }
    const x = dorm ? 37 : flat ? 43 : 60,
      w = 256 - 2 * x
    rect('#3d201e50', x - 2, 44, w + 13, 192)
    rect('#f7f3ea', x - 3, 44, w + 6, 174)
    const g = c.createLinearGradient(0, 53, 0, 212)
    g.addColorStop(0, '#7285a3')
    g.addColorStop(0.2, '#abc6e9')
    g.addColorStop(0.55, '#c6cedd')
    g.addColorStop(1, '#787a90')
    c.fillStyle = g
    c.fillRect(x + 4, 51, w - 8, 161)
    for (const u of [x + 5, x + w - 21]) rect('#f0e9d649', u, 57, 16, 151)
    for (const u of [x + w / 3, x + (2 * w) / 3]) rect('#eae5db', u, 50, 4, 162)
    rect('#eee8dc', x, 97, w, 5)
    rect('#c6baaa', x - 9, 215, w + 18, 7)
    rect('#fff6e3', x - 10, 212, w + 20, 4)
    rect('#f3e4cb', x - 10, 35, w + 20, 11)
    rect('#180f1933', x - 9, 47, w + 22, 6)
    if (dorm) {
      for (let a = 12; a < 249; a += 14) rect('#282b35', a, 185, 2, 67)
      rect('#eee6d6', 8, 180, 240, 5)
      rect('#d5c9bb', 0, 198, 256, 58)
      rect('#fce9d9', 0, 196, 256, 6)
      rect('#382d315e', 20, 13, 210, 11)
    }
  })
}
type Batch = { positions: MeshFloats; uv: MeshFloats; colors: MeshFloats; inlays?: number[] }
type Instance = {
  transforms: T.Matrix4[]
  colors: T.Color[]
  geo: T.BufferGeometry
  cast: boolean
  liveBatchName?: string
  paving?: number[]
}
const sashColour = '#e1ccba'
const randomFactor = 1664525, randomIncrement = 1013904223
export class Model {
  scene = new T.Scene()
  blocks: Footprint[] = []
  obstacles: Footprint[] = []
  readonly kerbs: Footprint[] = []
  lowRoofs: Footprint[] = []
  geometries = new Map<string, Instance>()
  private readonly frames = new Map<string, T.BufferGeometry>()
  batches = new Map<string, Batch>()
  materials = new Map<string, T.Texture>()
  tile(id: string, create: () => T.Texture) {
    if (!this.materials.has(id)) this.materials.set(id, create())
    return id
  }
  readonly finishMaps?: WindowFinish
  readonly reflection: T.Texture
  readonly daylight: boolean
  readonly soft: boolean
  readonly budget?: MobileBudget
  readonly grove?: Grove
  readonly groundPlan?: GroundPlan
  constructor(daylight = true, finishMaps?: WindowFinish, soft = false, budget?: MobileBudget) {
    this.budget = budget
    this.soft = soft
    if (soft) {
      this.grove = new Grove(daylight)
      this.groundPlan = new GroundPlan()
    }
    this.finishMaps = finishMaps
    this.daylight = daylight
    this.reflection = finishMaps?.sky ?? campusReflection(daylight)
  }
  readonly windows = new Windows()
  private seed = 513
  private transform = new T.Object3D()
  rand() {
    this.seed = (Math.imul(this.seed, randomFactor) + randomIncrement) >>> 0
    return this.seed / 4294967296
  }

  // Advance the affine PRNG by powers of two. A smaller ground texture
  // consumes fewer noise samples, but must not move trees or parked cars.
  skipRandom(draws: number) {
    let factor = randomFactor, increment = randomIncrement
    for (; draws > 0; draws >>>= 1) {
      if (draws & 1) this.seed = (Math.imul(this.seed, factor) + increment) >>> 0
      increment = Math.imul(increment, factor + 1)
      factor = Math.imul(factor, factor)
    }
  }
  // Isolate layout draws from platform-dependent decoration counts.
  withRandomBudget(draws: number, build: () => void) {
    const seed = this.seed
    build()
    this.seed = seed
    this.skipRandom(draws)
  }
  private instance(
    key: string,
    make: () => T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    ry = 0,
    rz = 0,
    rx = 0,
    cast = true,
  ) {
    const paving = key === 'paving-block'
    if (paving) key = 'box'
    // Split common props into neighbourhoods so a close chase camera can
    // cull whole streets without submitting their geometry to the GPU.
    const liveBatchName = key === 'box' || key === 'post' ? this.liveBatchName : undefined
    if (['box', 'mould', 'leaves', 'globe', 'post'].includes(key)) {
      const cell = this.soft && key === 'mould' ? 64 : 96
      key += ':' + Math.floor(x / cell) + ':' + Math.floor(z / cell)
    }
    let batch = this.geometries.get(key)
    if (!batch) {
      batch = { geo: make(), transforms: [], colors: [], cast }
      this.geometries.set(key, batch)
    }
    if (liveBatchName) batch.liveBatchName = liveBatchName
    if (paving) {
      batch.paving ??= []
      batch.paving.push(batch.transforms.length)
    }
    const o = this.transform
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz, 'YXZ')
    o.scale.set(w, h, d)
    o.updateMatrix()
    batch.transforms.push(o.matrix.clone())
    batch.colors.push(new T.Color(c))
  }
  boxBatch = 'box'
  liveBatchName?: string
  // Reuse a custom solid at its authored size, including any vertex colours.
  fitting(key: string, make: () => T.BufferGeometry, x: number, y: number, z: number, yaw = 0) {
    this.instance('fitting:' + key, make, x, y, z, 1, 1, 1, '#ffffff', yaw)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry = 0, rz = 0, rx = 0) {
    if (this.soft && this.boxBatch === 'box' && Math.min(w, h, d) > 0.24 && Math.max(w, h, d) > 1.3)
      return this.round(x, y, z, w, h, d, c, ry, rz, rx)
    this.instance(this.boxBatch, () => new T.BoxGeometry(), x, y, z, w, h, d, c, ry, rz, rx)
  }
  pavingBlock(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    if (!this.finishMaps?.plaza) return this.box(x, y, z, w, h, d, c)
    this.instance('paving-block', () => new T.BoxGeometry(), x, y, z, w, h, d, c)
  }
  round(x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry = 0, rz = 0, rx = 0) {
    this.instance('mould', mouldedBox, x, y, z, w, h, d, c, ry, rz, rx)
  }
  disk(x: number, y: number, z: number, r: number, c: string, yaw = 0) {
    this.instance('disc', () => new T.CylinderGeometry(1, 1, 0.08, 24), x, y, z, r, 1, r, c, yaw, 0, pi / 2)
  }
  pole(x: number, y: number, z: number, r: number, h: number, c: string, rz = 0, rx = 0) {
    if (this.soft && r > 2.5)
      return this.instance('medal', () => new T.CylinderGeometry(1, 1, 1, 48), x, y, z, r, h, r, c, 0, rz, rx)
    this.instance('post', () => new T.CylinderGeometry(1, 1, 1, 10), x, y, z, r, h, r, c, 0, rz, rx)
  }
  streetlight(kind: Streetlight, x: number, z: number, yaw = 0) {
    this.instance('streetlight:' + kind, () => streetlightGeometry(kind), x, 0, z, 1, 1, 1, '#ffffff', yaw)
  }
  boulder(x: number, z: number, w: number, h: number, d: number, yaw: number, colour: string) {
    const make = () => {
      // Flatten the summit and lean it to one side. Retain part of each
      // facet's normal for a worn edge rather than a spherical highlight.
      const stone = new T.IcosahedronGeometry(1, 1)
      const p = stone.getAttribute('position')
      const n = new T.Vector3()
      for (let i = 0; i < p.count; i++) {
        const { x, y, z } = n.fromBufferAttribute(p, i)
        const r = 1 - 0.14 * y + 0.09 * Math.sin(7 * x + 3 * z)
        p.setXYZ(i, r * x + 0.18 * y, Math.min(0.83 + 0.16 * z, y), r * z)
      }
      stone.computeVertexNormals()
      const normals = stone.getAttribute('normal')
      const face = new T.Vector3()
      for (let i = 0; i < p.count; i++) {
        n.fromBufferAttribute(p, i).normalize().lerp(face.fromBufferAttribute(normals, i), 0.34).normalize()
        normals.setXYZ(i, n.x, n.y, n.z)
      }
      return stone
    }
    this.instance('garden-stone', make, x, h * 0.17, z, w, h, d, colour, yaw)
  }
  // Keep the original seeded yaw and bounds in both rendering styles.
  shrub(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    low = false,
    yaw = this.rand() * pi,
  ) {
    if (this.grove) this.grove.bush(x, y, z, w, h, d, yaw)
    else this.oval(x, y, z, w, h, d, c, low, yaw)
  }
  oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    low = false,
    yaw = this.rand() * pi,
  ) {
    const large = this.soft && !low && w > 0.9 && h > 0.65
    const detail = low && !this.finishMaps ? 0 : !low && this.finishMaps?.elevations ? 2 : 1
    this.instance(
      large ? 'puff' : low ? 'leaves' : 'globe',
      this.soft ? (large ? largeGlobe : smallGlobe) : () => new T.IcosahedronGeometry(1, detail),
      x,
      y,
      z,
      w,
      h,
      d,
      c,
      yaw,
      0,
      0,
      true,
    )
  }
  arch(x: number, y: number, z: number, r: number, tube: number, c: string, full = false, yaw = 0) {
    this.instance(
      (full ? 'ring' : 'arch') + (tube / r).toFixed(2),
      () => new T.TorusGeometry(1, tube / r, 6, 32, full ? 2 * pi : pi),
      x,
      y,
      z,
      r,
      r,
      r,
      c,
      yaw,
    )
  }
  quad(
    key: string,
    pts: [XYZ, XYZ, XYZ, XYZ],
    color: string,
    us = 1,
    vs = 1,
    u0 = 0,
    v0 = 0,
    topU?: [number, number],
  ) {
    // Keep the draw order and shared solid batch. Road paint and stone
    // inlays use its vertex colours but have a different surface finish.
    const inlay = key === 'paving-inlay'
    if (inlay) key = 'solid'
    let b = this.batches.get(key)
    if (!b) {
      b = { positions: new MeshFloats(), uv: new MeshFloats(), colors: new MeshFloats() }
      this.batches.set(key, b)
    }
    if (inlay && this.finishMaps?.plaza) {
      b.inlays ??= []
      b.inlays.push(b.positions.length / 3)
    }
    const tint = new T.Color(color)
    pts.forEach((v) => {
      b.positions.push(...v)
      b!.colors.push(tint.r, tint.g, tint.b)
    })
    // A hip roof tapers towards the ridge. Its tiles keep a constant
    // width if the upper and lower edges can use different UV spans.
    b.uv.push(u0, v0, us, v0, topU?.[1] ?? us, vs, topU?.[0] ?? u0, vs)
  }
  // Independent reveals on masonry that spans several storeys.
  sash(x: number, y: number, z: number, w: number, h: number, arch: number, angle: number) {
    const id = [w, h, arch].map((a) => a.toFixed(2)).join('-')
    // Share a profile across buildings, but cull each district independently.
    let frame = this.frames.get(id)
    if (!frame) {
      frame = sash(w, h, arch)
      this.frames.set(id, frame)
    }
    const key = 'sash:' + id + ':' + Math.floor(x / 192) + ':' + Math.floor(z / 192)
    this.instance(key, () => frame, x, y, z, 1, 1, 1, sashColour, angle)
  }
  opening(x: number, z: number, y: number, w: number, h: number, yaw: number, arch = 0, cols = 3, sky = 1) {
    this.windows.wall(this, x, z, y, w, h, yaw, 'solid', 1, 1, sky, [{ u: w / 2, v: 0, w, h, arch, cols }])
  }
  // Run one elevation along a local u-axis; normal faces outward.
  wall(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    angle: number,
    key: string,
    color: string,
    cols = 1,
    rows = 1,
    skyExposure = 1,
  ) {
    this.windows.wall(this, x, z, y, w, h, angle, key, cols, rows, skyExposure)
    if (key === 'entrance') key = 'solid'
    if (this.soft && ['bay', 'balcony', 'residence', 'brick'].includes(key)) {
      key = this.tile('clay-bricks', () => firedClay(false))
      cols = w / 8
      rows = h / 8
      color = new T.Color(color).lerp(new T.Color('#fff3de'), 0.76).getStyle()
    } else if (key === 'bay' || key === 'balcony' || key === 'residence') {
      key += ':' + color
      color = '#ffffff'
    }
    const dx = (Math.cos(angle) * w) / 2,
      dz = (-Math.sin(angle) * w) / 2
    this.quad(
      key,
      [
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [x + dx, y + h, z + dz],
        [x - dx, y + h, z - dz],
      ],
      color,
      cols,
      rows,
    )
  }
  walls(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    key: string,
    color: string,
    pitch: number,
    rows: number,
  ) {
    for (const side of [-1, 1]) {
      this.wall(
        x,
        z + (side * d) / 2,
        y,
        w,
        h,
        side > 0 ? 0 : pi,
        key,
        color,
        Math.max(1, Math.round(w / pitch)),
        rows,
      )
      this.wall(
        x + (side * w) / 2,
        z,
        y,
        d,
        h,
        (side * pi) / 2,
        key,
        color,
        Math.max(1, Math.round(d / pitch)),
        rows,
      )
    }
  }
  roof(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    hip = 0.48,
    tint = '#ffffff',
    yaw = 0,
    sheet = false,
  ) {
    const material = sheet ? 'panelRoof' : 'roof'
    const across = w >= d
    const u = Math.max(w, d) / 2,
      v = Math.min(w, d) / 2
    const end = u - Math.min(u, 2 * v * hip)
    const pt = (a: number, b: number, c = 0): XYZ => {
      const dx = across ? a : -b,
        dz = across ? b : a
      return [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y + c, z + dz * Math.cos(yaw) - dx * Math.sin(yaw)]
    }
    if (this.soft && !sheet && w > 4 && d > 4) return clayRoof(this, x, z, w, d, y, h, yaw, hip)
    for (const s of [-1, 1]) {
      // Raised course noses and a closed verge on the long tiled gables.
      // Keep the footprint, ridge elevation and yaw of the measured roof.
      if (this.finishMaps?.elevations && !sheet && !hip) {
        const rows = Math.ceil(Math.hypot(v, h) / 0.36)
        const edge = (side: number, i: number, lip = 0) =>
          pt(s * side * u, s * v * (1 - i / rows), (i * h) / rows + lip)
        for (let i = 0; i < rows; i++) {
          const lip = 0.038
          this.quad(material, [edge(-1, i, lip), edge(1, i, lip), edge(1, i + 1), edge(-1, i + 1)], tint)
          this.quad(material, [edge(-1, i), edge(1, i), edge(1, i, lip), edge(-1, i, lip)], '#a77869')
        }
      } else
        this.quad(
          material,
          [pt(-s * u, s * v), pt(s * u, s * v), pt(s * end, 0, h), pt(-s * end, 0, h)],
          tint,
          Math.max(1, w / 8),
          Math.max(1, d / 9),
        )
      if (this.finishMaps?.elevations && !sheet) {
        this.quad(
          'solid',
          [pt(-s * u, s * v, -0.117), pt(s * u, s * v, -0.117), pt(s * u, s * v), pt(-s * u, s * v)],
          '#6e3a31',
        )
        for (const dir of [-1, 1]) {
          const eave = pt(s * u, dir * v),
            cap = pt(s * end, 0, h)
          const dx = cap[0] - eave[0],
            dz = cap[2] - eave[2]
          this.box(
            (cap[0] + eave[0]) / 2,
            y + h / 2,
            (cap[2] + eave[2]) / 2,
            Math.hypot(dx, h, dz) + 0.12,
            0.163,
            0.214,
            '#964338',
            Math.atan2(-dz, dx),
            Math.atan2(h, Math.hypot(dx, dz)),
          )
        }
      }
      if (hip)
        this.quad(
          material,
          [pt(s * u, s * v), pt(s * u, -s * v), pt(s * end, 0, h), pt(s * end, 0, h)],
          tint,
          3,
          2,
        )
    }
    this.box(
      x,
      y + h,
      z,
      across ? 2 * end + 0.2 : 0.26,
      0.23,
      across ? 0.26 : 2 * end + 0.2,
      sheet ? '#928479' : '#853e36',
      yaw,
    )
  }
  footprint(x: number, z: number, w: number, d: number, h: number, roof?: string, yaw = 0) {
    const block = { x, z, w, d, h, roof, yaw }
    this.blocks.push(block)
    this.obstacles.push(block)
  }
  sign(
    x: number,
    y: number,
    z: number,
    text: string,
    w: number,
    h: number,
    angle = 0,
    bg = '#254337',
    fg = '#fff2cf',
  ) {
    // Keep the photo scene's original sign materials and dimensions.
    const width = this.finishMaps ? 512 : Math.round(Math.min(1024, 128 * w / h))
    const height = this.finishMaps ? 128 : Math.round(width * h / w)
    const scale = this.budget ? 0.5 : 1
    const map = pattern(width * scale, height * scale, (c) => {
      if (this.budget) c.scale(scale, scale)
      if (!this.finishMaps) return paintSign(c, text, bg, fg)
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, 512, 128)
        c.strokeStyle = fg
        c.lineWidth = 3
        c.strokeRect(5, 5, 502, 118)
      }
      if (!bg) {
        c.shadowColor = '#32190e'
        c.shadowBlur = 4
        c.shadowOffsetY = 3
      }
      c.fillStyle = fg
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 76px "Songti SC",serif'
      if (text.length === 1) {
        // Individual freestanding glyphs occupy a nearly square sign.
        c.translate(256, 68)
        c.scale(4, 1)
        c.font = 'bold 105px "Kaiti SC","Songti SC",serif'
        c.strokeStyle = '#714021'
        c.lineWidth = 5
        c.strokeText(text, 0, 0)
        c.fillText(text, 0, 0)
      } else c.fillText(text, 256, 68, 470)
    })
    this.signPlane(x, y, z, w, h, map, angle, !bg)
  }
  signPlane(x: number, y: number, z: number, w: number, h: number, map: T.Texture, angle = 0, transparent = true) {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshLambertMaterial({ map, transparent, alphaTest: 0.1 }),
    )
    plane.position.set(x, y, z)
    plane.rotation.y = angle
    this.scene.add(plane)
  }
  finish() {
    this.grove?.finish(this.scene)
    this.windows.finish(this.scene, this.reflection, this.finishMaps, this.soft)
    for (const [key, b] of this.batches) {
      const g = new T.BufferGeometry()
      g.setIndex(quadIndex(b.positions.length / 3))
      g.setAttribute('position', b.positions.attribute(3))
      g.setAttribute('color', b.colors.attribute(3))
      g.setAttribute('uv', b.uv.attribute(2))
      if (b.inlays) {
        const mask = new Uint8Array(g.attributes.position.count)
        for (const i of b.inlays) mask.fill(1, i, i + 4)
        g.setAttribute('dryPaving', new T.BufferAttribute(mask, 1))
      }
      g.computeVertexNormals()
      const mesh = new T.Mesh(
        g,
        new T.MeshLambertMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          alphaTest: key === 'street-rail' ? 0.44 : 0,
          map: key === 'solid' ? null : (this.materials.get(key) ?? surface(key, this.soft)),
        }),
      )
      mesh.userData.surface = key
      mesh.castShadow = mesh.receiveShadow = true
      this.scene.add(mesh)
    }
    // Many porticos have one-off arch sizes. Bake those frames into a
    // local mesh, and retain instancing for the repeated classroom bays.
    const trim = new Map<string, T.BufferGeometry[]>()
    for (const [key, b] of this.geometries) {
      if (key.startsWith('sash:') && b.transforms.length <= 4) {
        for (const matrix of b.transforms) {
          const x = Math.floor(matrix.elements[12] / 96)
          const z = Math.floor(matrix.elements[14] / 96)
          const cell = 'sash-trim:' + x + ':' + z
          if (!trim.has(cell)) trim.set(cell, [])
          trim.get(cell)!.push(b.geo.clone().applyMatrix4(matrix))
        }
        continue
      }
      if (b.paving) {
        const mask = new Uint8Array(b.transforms.length)
        for (const i of b.paving) mask[i] = 1
        b.geo.setAttribute('dryPaving', new T.InstancedBufferAttribute(mask, 1))
      }
      const mesh = new T.InstancedMesh(
        b.geo,
        new T.MeshLambertMaterial({
          vertexColors: b.geo.hasAttribute('color'),
          flatShading: !this.soft && key.startsWith('leaves:'),
        }),
        b.transforms.length,
      )
      b.transforms.forEach((matrix, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, b.colors[i])
      })
      mesh.userData.surface = key
      if (b.liveBatchName) mesh.name = b.liveBatchName
      if (this.soft && key.startsWith('leaves:')) mesh.userData.plant = true
      mesh.castShadow = b.cast
      mesh.receiveShadow = true
      this.scene.add(mesh)
    }
    for (const [key, frames] of trim) {
      const material = new T.MeshLambertMaterial({ vertexColors: true, color: sashColour })
      const mesh = new T.Mesh(mergeGeometries(frames), material)
      mesh.userData.surface = key
      mesh.castShadow = mesh.receiveShadow = true
      this.scene.add(mesh)
    }
    this.materials.clear()
    this.geometries.clear()
    this.frames.clear()
    this.batches.clear()
  }
  dispose() {
    const skeletons = new Set<T.Skeleton>()
    this.scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        if (obj instanceof T.SkinnedMesh) skeletons.add(obj.skeleton)
        if (obj instanceof T.InstancedMesh) obj.dispose()
        obj.customDepthMaterial?.dispose()
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    })
    for (const skeleton of skeletons) skeleton.dispose()
  }
}
