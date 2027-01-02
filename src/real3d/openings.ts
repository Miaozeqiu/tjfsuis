import { MeshFloats, quadIndex } from '../binhai3d/meshBuffers'
import * as T from 'three'
import { libraryEntrance } from './library'
import { entrance } from './entrance'
import { windowMirror } from './windowMirror'
import { facadeMaterials } from './facadeMaterials'
import { facadeProfile } from './facadeLod'
import { furnishPanes } from './interiors'
import { frontLights, stackedSash } from './mainStonework'
import type atlas from './atlas.json'

type Point = [number, number, number]
type Patch = keyof typeof atlas
type Surface = 'brick' | 'stone' | 'metal' | 'glass'
type Tint = [number, number, number]
const cream: Tint = [0.84, 0.78, 0.67],
  chalk: Tint = [0.969, 0.941, 0.871],
  sill: Tint = [0.67, 0.616, 0.526],
  paint: Tint = [0.8, 0.82, 0.77],
  gasket: Tint = [0.047, 0.059, 0.058]
const wall: Tint = [1.67, 0.81, 0.79],
  limestone: Tint = [0.52, 0.49, 0.435]
class Batch {
  returns: number[] = []
  pos = new MeshFloats()
  uv = new MeshFloats()
  colors = new MeshFloats()
  rooms = new MeshFloats()
  drip = new MeshFloats()
  mesh(material: T.Material, name: string) {
    const g = new T.BufferGeometry()
    g.setIndex(quadIndex(this.pos.length / 3))
    g.setAttribute('position', this.pos.attribute(3))
    g.setAttribute('uv', this.uv.attribute(2))
    if (this.rooms.length) g.setAttribute('room', this.rooms.attribute(4))
    else g.setAttribute('color', this.colors.attribute(3))
    if (this.drip.length) {
      // Sill runoff coordinates are local to a single window bay.
      const values = this.drip.attribute(3).array
      const runoff = new T.Float16BufferAttribute(values.length, 3)
      for (let i = 0; i < values.length; i++) runoff.array[i] = T.DataUtils.toHalfFloat(values[i])
      g.setAttribute('drip', runoff)
    }
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
export function batches() {
  return { brick: new Batch(), stone: new Batch(), metal: new Batch(), glass: new Batch() }
}
type SetOfBatches = ReturnType<typeof batches>

// All measurements in the elevation's own coordinates. The local +Z axis
// points OUT of the building. A negative depth is a real recess.
export function builder(parts: SetOfBatches, x: number, z: number, yaw: number, main = false) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  let activeSill: Point | undefined
  let frameLight: Tint | undefined
  function quad(kind: Surface, col: Tint, a: Point, b: Point, d: Point, e: Point, room?: number[]) {
    const buffer = parts[kind]
    const vertical = Math.abs(a[0] - b[0]) < 0.0001 && Math.abs(a[0] - d[0]) < 0.0001
    const horizontal = Math.abs(a[1] - d[1]) < 0.0001 && Math.abs(a[1] - e[1]) < 0.0001
    const scale = kind === 'brick' ? 1.28 : 2.15
    for (let i = 0; i < 4; i++) {
      const point = i === 0 ? a : i === 1 ? b : i === 2 ? d : e
      const u = point[0], v = point[1], w = point[2]
      buffer.pos.push(x + c * u + s * w, v, z - s * u + c * w)
      if (room) buffer.rooms.push(...room)
      else {
        if (kind === 'metal' && col === paint && Math.abs(x) < 42 && z >= -78 && z <= -48)
          buffer.colors.push(0.076, 0.083, 0.084)
        else {
          const tint = kind === 'metal' && col === paint && frameLight ? frameLight : col
          buffer.colors.push(tint[0], tint[1], tint[2])
        }
        if (kind === 'brick' || kind === 'stone') {
          if (activeSill) buffer.drip.push(u - activeSill[0], activeSill[1] - v, activeSill[2])
          else buffer.drip.push(0, -1, 0)
        }
        if (kind !== 'metal') buffer.uv.push((vertical ? w : u) / scale, (horizontal ? w : v) / scale)
      }
    }
    if (room || kind === 'metal') buffer.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }
  function panel(kind: Surface, col: Tint, l: number, r: number, b: number, t: number, f: number) {
    if (r - l < 0.0001 || t - b < 0.0001) return
    quad(kind, col, [l, b, f], [r, b, f], [r, t, f], [l, t, f])
  }
  // Open backs are embedded in the wall or terminate against glazing.
  function strip(
    kind: Surface,
    col: Tint,
    l: number,
    r: number,
    b: number,
    t: number,
    back: number,
    f: number,
  ) {
    if (r - l < 0.0001 || t - b < 0.0001) return
    panel(kind, col, l, r, b, t, f)
    if (kind === 'stone' || kind === 'metal') {
      const first = parts[kind].pos.length / 3
      // First rear corner on each of the four returns, in winding order.
      parts[kind].returns.push(first + 3, first + 5, first + 10, first + 12)
    }
    quad(kind, col, [l, b, back], [l, b, f], [l, t, f], [l, t, back])
    quad(kind, col, [r, b, f], [r, b, back], [r, t, back], [r, t, f])
    quad(kind, col, [l, t, f], [r, t, f], [r, t, back], [l, t, back])
    quad(kind, col, [l, b, back], [r, b, back], [r, b, f], [l, b, f])
  }
  function bay(
    l: number,
    r: number,
    b: number,
    t: number,
    width: number,
    height: number,
    cap: number,
    base: boolean,
    feature: boolean,
    school: boolean,
    topStorey = false,
    mid = (l + r) / 2,
    lights?: typeof frontLights.tower,
  ) {
    const left = mid - width / 2,
      right = mid + width / 2
    const low = b + (t - b - height) * (base ? 0.44 : 0.51),
      high = low + height
    const spring = high - cap
    const southStack = main && feature && z > 9
    const divided = lights && !cap
    const outer = school ? 0.3 : 0,
      glass = outer - (base ? 0.37 : feature ? 0.36 : 0.295)
    // The sash sits a third of a metre behind the brick. Account for
    // the sky hidden by both jambs and the lintel at every detail level.
    if (main) {
      const depth = outer - glass
      const visible = (width * height) / ((width + depth) * (height + depth))
      frameLight = [0.883 * visible, 0.901 * visible, 0.854 * visible]
    }
    const kind = base || feature ? 'stone' : 'brick'
    const col: Tint = base
      ? limestone
      : southStack
        ? chalk
        : feature
          ? sill
          : school
            ? [1.88, 1.25, 1.18]
            : wall
    const face = (u: number, v: number, y: number, h: number) => panel(kind, col, u, v, y, h, outer)
    activeSill = [mid, low - 0.199, width / 2]
    const shapedHead = feature && cap && (main || z === -66 || z === -78)
    if (shapedHead || divided) {
      // W01, A26 and B05. Stone follows the curve. Brick fills both spandrels.
      panel('brick', wall, l, left, b, t, outer)
      panel('brick', wall, right, r, b, t, outer)
    } else if (feature) {
      const a = Math.max(l, left - 0.36),
        d = Math.min(r, right + 0.36)
      panel('brick', wall, l, a, b, t, outer)
      panel('brick', wall, d, r, b, t, outer)
      face(a, left, b, t)
      face(right, d, b, t)
    } else {
      face(l, left, b, t)
      face(right, r, b, t)
    }
    face(left, right, b, low)
    if (shapedHead) panel('brick', wall, left, right, high, t, outer)
    else face(left, right, high, t)
    activeSill = undefined
    const groundArch = main && base && cap > 0
    const trim = divided
      ? 0.036
      : southStack
        ? cap
          ? 0.329
          : 0.226
        : shapedHead
          ? main
            ? 0.235
            : 0.29
          : feature
            ? 0.145
            : base
              ? main
                ? 0.046
                : 0.118
              : 0.068
    // W01 and A26. Only the sill and lintel are light on the typical
    // classroom bays. The fired brick turns into the opening at the jamb.
    const plain = main && !base && !feature
    const attic = plain && topStorey
    // Outer reveal, an inner rebate for the aluminium frame, and dark seals.
    const jamb: Tint = base ? [0.42, 0.4, 0.368] : [0.61, 0.558, 0.48]
    for (const sign of [-1, 1]) {
      const a = sign === 1 ? right : left
      quad(
        plain ? 'brick' : 'stone',
        plain ? [1.08, 0.61, 0.54] : jamb,
        [a, low, glass],
        [a, low, outer],
        [a, spring, outer],
        [a, spring, glass],
      )
      if (!plain || attic) {
        const border = attic ? 0.126 : trim
        const jambStart = sign === 1 ? a : a - border
        strip(
          'stone',
          cream,
          jambStart,
          jambStart + border,
          low,
          spring,
          outer - 0.01,
          outer + (feature || attic ? 0.113 : 0.046),
        )
      }
      const v = sign === 1 ? a - 0.087 : a
      strip('metal', paint, v, v + 0.087, low, spring, glass - 0.012, glass + 0.095)
      const seal = sign === 1 ? v - 0.023 : v + 0.087
      strip('metal', gasket, seal, seal + 0.023, low, spring, glass - 0.01, glass + 0.023)
    }
    quad('stone', sill, [left, low, glass], [right, low, glass], [right, low, outer], [left, low, outer])
    strip('stone', sill, left - 0.1, right + 0.1, low - 0.199, low - 0.096, outer - 0.02, outer + 0.117)
    strip('stone', cream, left - 0.18, right + 0.18, low - 0.108, low + 0.015, outer - 0.015, outer + 0.235)
    strip('metal', paint, left, right, low + 0.012, low + 0.089, glass - 0.01, glass + 0.114)
    strip('metal', gasket, left, right, low + 0.085, low + 0.107, glass - 0.01, glass + 0.023)
    if (!cap) {
      quad(
        'stone',
        jamb,
        [left, high, outer],
        [right, high, outer],
        [right, high, glass],
        [left, high, glass],
      )
      strip('metal', paint, left, right, high - 0.085, high, glass - 0.01, glass + 0.1)
      if (attic) {
        strip('stone', sill, left - 0.22, right + 0.22, high + 0.23, high + 0.31, outer - 0.02, outer + 0.19)
        strip('stone', cream, left - 0.29, right + 0.29, high + 0.3, high + 0.39, outer - 0.012, outer + 0.26)
      }
      const head = attic ? 0.19 : plain ? 0.256 : 0.159
      strip('stone', cream, left - 0.15, right + 0.15, high - 0.01, high + head, outer - 0.01, outer + 0.135)
      strip(
        'stone',
        sill,
        left - 0.195,
        right + 0.195,
        high + head - 0.009,
        high + head + 0.051,
        outer - 0.01,
        outer + 0.18,
      )
      if (southStack) {
        // The sill of the next room sits on a continuous pale spandrel.
        // It extends to the ends of the side lights, behind both piers.
        strip('stone', chalk, left - 0.058, right + 0.058, high + 0.039, t + 0.178, -0.004, 0.149)
        strip('stone', cream, left - 0.078, right + 0.078, t + 0.149, t + 0.202, 0.116, 0.184)
      } else if (!school && !plain)
        strip(
          'stone',
          cream,
          mid - 0.131,
          mid + 0.131,
          high + 0.027,
          high + 0.313,
          outer + 0.06,
          outer + 0.188,
        )
    } else {
      const count = 20
      const curve = (i: number, delta: number, depth: number): Point => {
        const a = (i * Math.PI) / count
        return [mid + (width / 2 + delta) * Math.cos(a), spring + (cap + delta) * Math.sin(a), depth]
      }
      for (let i = 0; i < count; i++) {
        const p = curve(i, 0, outer),
          q = curve(i + 1, 0, outer)
        quad(
          shapedHead ? 'brick' : kind,
          shapedHead ? wall : col,
          q,
          p,
          [p[0], high, outer],
          [q[0], high, outer],
        )
        quad('stone', jamb, p, q, curve(i + 1, 0, glass), curve(i, 0, glass))
        for (const [mat, tint, a, h, f] of [
          [
            'stone',
            groundArch ? sill : southStack ? chalk : cream,
            0,
            trim,
            outer + (groundArch ? 0.043 : southStack ? 0.21 : 0.11),
          ],
          ['metal', paint, -0.087, 0, glass + 0.095],
        ] as const) {
          const back = mat === 'metal' ? glass : outer
          quad(mat, tint, curve(i, a, f), curve(i, h, f), curve(i + 1, h, f), curve(i + 1, a, f))
          for (const rim of [a, h]) {
            parts[mat].returns.push(parts[mat].pos.length / 3)
            quad(
              mat,
              tint,
              curve(i, rim, back),
              curve(i + 1, rim, back),
              curve(i + 1, rim, f),
              curve(i, rim, f),
            )
          }
        }
      }
      if (southStack) {
        const key = (side: number, top: boolean, depth: number): Point => [
          mid + side * (top ? 0.173 : 0.116),
          top ? t + 0.103 : high - 0.061,
          depth,
        ]
        quad(
          'stone',
          chalk,
          key(-1, false, 0.308),
          key(1, false, 0.308),
          key(1, true, 0.308),
          key(-1, true, 0.308),
        )
        for (const side of [-1, 1])
          quad(
            'stone',
            cream,
            key(side, false, 0.029),
            key(side, false, 0.308),
            key(side, true, 0.308),
            key(side, true, 0.029),
          )
        for (const top of [false, true])
          quad(
            'stone',
            cream,
            key(-1, top, 0.029),
            key(1, top, 0.029),
            key(1, top, 0.308),
            key(-1, top, 0.308),
          )
        strip('stone', cream, mid - 0.195, mid + 0.195, t - 0.031, t + 0.075, 0.11, 0.347)
      } else if (!groundArch) {
        strip(
          'stone',
          cream,
          mid - 0.135,
          mid + 0.135,
          high - 0.054,
          high + 0.267,
          outer - 0.01,
          outer + 0.18,
        )
        for (const a of [left, right])
          strip(
            'stone',
            cream,
            a - 0.18,
            a + 0.18,
            spring - 0.067,
            spring + 0.085,
            outer - 0.02,
            outer + 0.168,
          )
      }
    }
    if (groundArch) {
      // The tall tapered keystone and single radial divider are clear on P38.
      const a = high - 0.012,
        b = Math.min(t - 0.05, high + 0.59)
      if (b > a) {
        const corner = (side: number, top: boolean, depth: number): Point => [
          mid + side * (top ? 0.149 : 0.1),
          top ? b : a,
          depth,
        ]
        quad(
          'stone',
          cream,
          corner(-1, false, 0.172),
          corner(1, false, 0.172),
          corner(1, true, 0.172),
          corner(-1, true, 0.172),
        )
        for (const side of [-1, 1])
          quad(
            'stone',
            sill,
            corner(side, false, 0),
            corner(side, false, 0.172),
            corner(side, true, 0.172),
            corner(side, true, 0),
          )
        quad(
          'stone',
          sill,
          corner(-1, false, 0),
          corner(1, false, 0),
          corner(1, false, 0.172),
          corner(-1, false, 0.172),
        )
        strip('stone', sill, mid - 0.178, mid + 0.178, b - 0.089, b - 0.042, -0.015, 0.193)
        strip('stone', cream, mid - 0.213, mid + 0.213, b - 0.042, b + 0.04, -0.015, 0.232)
      }
      strip('metal', paint, mid - 0.044, mid + 0.044, spring, high - 0.059, glass - 0.01, glass + 0.08)
      strip(
        'stone',
        sill,
        left - 0.154,
        right + 0.154,
        low - 0.128,
        low - 0.088,
        outer + 0.117,
        outer + 0.196,
      )
      strip(
        'stone',
        cream,
        left - 0.196,
        right + 0.196,
        low - 0.039,
        low + 0.011,
        outer + 0.202,
        outer + 0.26,
      )
    }
    // W01. All six lights look into one room. The two outer sashes
    // flank full-height stone mullions, below a single four-light arch.
    const clear = lights ? lights.inner * 2 : width
    if (divided) {
      for (const sign of [-1, 1]) {
        for (const d of [lights.inner - 0.042, lights.outer + 0.042]) {
          const u = mid + sign * d
          strip('metal', paint, u - 0.043, u + 0.043, low + 0.047, high - 0.04, glass - 0.013, glass + 0.109)
        }
      }
    }
    const cols = clear > 2.75 ? 4 : 3
    const cross = cap ? spring : low + height * (southStack ? stackedSash.transom : 0.688)
    const halfStile = groundArch ? 0.044 : southStack ? 0.038 : plain ? 0.026 : 0.028
    const halfRail = groundArch ? 0.046 : southStack ? 0.031 : plain ? 0.022 : 0.027
    for (let i = 1; i < cols; i++) {
      const u = mid + clear * (i / cols - 0.5)
      const max =
        (main && base) || (southStack && cap && i !== 2)
          ? spring + 0.037
          : spring + cap * Math.sqrt(1 - ((2 * i) / cols - 1) ** 2)
      strip(
        'metal',
        paint,
        u - halfStile,
        u + halfStile,
        low + 0.068,
        max - 0.05,
        glass - 0.01,
        glass + 0.062,
      )
    }
    const rails = [cross]
    if (height > 2.05) rails.push(low + (cross - low) * (southStack && !cap ? stackedSash.lower : 0.49))
    if (!cap && height > 2.2 && !plain && !southStack) rails.push(cross + (high - cross) * 0.5)
    for (const y of rails)
      strip(
        'metal',
        paint,
        left + 0.068,
        right - 0.068,
        y - halfRail,
        y + halfRail,
        glass - 0.009,
        glass + (y === cross ? 0.087 : groundArch ? 0.073 : 0.052),
      )
    if (main && !school) {
      // W01. A narrow meeting stile and a deeper stool under the opening
      // lights. The black seal lies behind the painted face of the rail.
      strip('metal', gasket, left + 0.066, right - 0.066, cross - 0.048, cross + 0.048, glass, glass + 0.022)
      strip(
        'metal',
        paint,
        left + 0.066,
        right - 0.066,
        cross - 0.037,
        cross - 0.019,
        glass + 0.029,
        glass + 0.103,
      )
      if (!cap || feature) {
        for (const s of [-1, 1]) {
          const v = mid + s * clear * (0.5 - 1 / cols)
          const foot = low + 0.092
          strip('metal', gasket, v - 0.039, v + 0.039, foot, cross - 0.022, glass, glass + 0.017)
          const a = v + s * 0.023
          strip('metal', paint, a - 0.016, a + 0.016, foot, cross - 0.022, glass + 0.013, glass + 0.071)
        }
      }
    }
    frameLight = undefined
    // A stable per-room seed varies the blinds without temporal shimmer.
    const f = Math.sin(x * 21.64 + z * 3.02 + mid * 11.06 + low * 4.13) * 3591
    quad(
      'glass',
      paint,
      [left, low, glass],
      [right, low, glass],
      [right, high, glass],
      [left, high, glass],
      [width, height, f - Math.floor(f), cap],
    )
  }
  const build = (id: Patch, l: number, r: number, b: number, t: number) => {
    const base = ['gate', 'stone', 'northBase'].includes(id)
    const school = id === 'classArch' || id === 'classWindow'
    const wing = id === 'wingWest' || id === 'wingEast' || id === 'northWing'
    const center = id === 'tower'
    if (center && z > 9) {
      // Carry the same bond, normal and height maps around the two corners.
      for (const u of [l, r]) {
        const back = 9 - z
        quad('brick', wall, [u, b, back], [u, b, 0], [u, t, 0], [u, t, back])
      }
    }
    if (main && wing && z === 29) {
      // Continue the same bond into the gable, in front of the distant
      // infill, and seat the glazed oculus inside the stone surround.
      const half = (r - l) / 2 + 0.35
      quad('brick', wall, [-half, t, 0.047], [half, t, 0.047], [0, t + 3.46, 0.047], [0, t + 3.46, 0.047])
      const y = t + 0.89,
        radius = 0.816
      quad(
        'glass',
        paint,
        [-radius, y - radius, 0.118],
        [radius, y - radius, 0.118],
        [radius, y + radius, 0.118],
        [-radius, y + radius, 0.118],
        [2 * radius, 2 * radius, 0.423, -3],
      )
      for (const side of [-1, 1])
        strip('metal', paint, side * 0.223 - 0.029, side * 0.223 + 0.029, y - 0.764, y + 0.764, 0.116, 0.168)
      strip('metal', paint, -0.807, 0.807, y + 0.072, y + 0.124, 0.116, 0.179)
    }
    // P37: a single wide arch beside each door set. The upper window
    // lights the space behind the return wall, just under the soffit.
    if (z === 9 && id === 'sideBay') {
      bay(l, r, b, t, 2.51, 2.71, 0, false, false, false)
      strip('stone', sill, l, r, b - 0.23, b + 0.19, 0, 0.31)
      strip('stone', cream, l, r, b + 0.17, b + 0.27, 0.05, 0.41)
      return
    }
    if (id === 'stone' && z === 9 && Math.min(Math.abs(l), Math.abs(r)) < 4) {
      panel('stone', limestone, l, r, 0, 1.14, 0)
      bay(l, r, 1.14, t, 2.68, 3.4, 1.26, true, false, false)
      return
    }
    if (id === 'north') {
      // Two stacked lights clear the terrace slab. Only the central pair
      // has attached columns and a projecting stone impost on either side.
      const pitch = (r - l) / 3,
        attic = t - 3.65,
        lower = 7.52,
        middle = 11.06
      panel('brick', wall, l, r, b, lower, 0)
      for (let i = -1; i <= 1; i++) {
        const a = (i - 0.5) * pitch,
          c = i * pitch,
          d = (i + 0.5) * pitch
        const w = i === 0 ? 3.47 : 3.04
        bay(a, d, lower, middle, w, 2.96, 0, false, true, false)
        bay(a, d, middle, 15.89, w, 4.16, 1.39, false, true, false)
        panel('brick', wall, a, d, 15.89, attic, 0)
        bay(a, c, attic, t, 1.99, 2.04, 0, false, false, false)
        bay(c, d, attic, t, 1.99, 2.04, 0, false, false, false)
        strip('stone', cream, c - w / 2 - 0.32, c + w / 2 + 0.32, middle - 0.17, middle + 0.18, -0.02, 0.174)
        strip('stone', sill, c - w / 2 - 0.39, c + w / 2 + 0.39, middle + 0.13, middle + 0.24, 0.09, 0.24)
      }
      for (const sign of [-1, 1]) {
        for (const u of [(sign * pitch) / 2, sign * (r - 0.27)]) {
          strip('brick', wall, u - 0.53, u + 0.53, b, attic, -0.01, 0.156)
          strip('stone', cream, u - 0.47, u + 0.47, attic - 0.69, attic, 0.05, 0.325)
        }
        const u = sign * 1.94
        for (const [y, w, h] of [
          [7.49, 0.64, 0.26],
          [10.97, 0.78, 0.22],
          [13.75, 0.72, 0.21],
          [14, 0.9, 0.21],
          [14.16, 1.51, 0.18],
        ]) {
          strip('stone', cream, u - w / 2, u + w / 2, y, y + h, -0.05, 0.55)
        }
      }
      strip('stone', sill, l, r, attic - 0.05, attic + 0.28, -0.02, 0.39)
      strip('stone', cream, l, r, attic + 0.26, attic + 0.37, 0.09, 0.48)
      return
    }
    const single = id === 'northBase' && r - l < 4.1 && z === -78
    const cols =
      school || single || (id === 'northSide' && z === -66)
        ? 1
        : wing
          ? 5
          : id === 'side'
            ? main && z === 0
              ? 5
              : 6
            : center || id === 'northSide' || id === 'sideBay'
              ? 3
              : 2
    const pitch = (r - l) / cols
    // Shadow gaps separate the stepped brick quoins on P02. The centre
    // light is wider and has an extra pair of attached limestone columns.
    if (
      id === 'tower' ||
      (wing && (z === 29 || z === -78)) ||
      ((id === 'east' || id === 'west') && Math.abs(z) === 9) ||
      (main && (id === 'side' || (id === 'sideBay' && t > 20)))
    ) {
      const top = t - 3.65
      const relief = (u: number, half: number, depth: number) => {
        const n = Math.round((top - b) / 0.58)
        for (let j = 0; j < n; j++) {
          const y = b + ((top - b) * j) / n
          strip('brick', wall, u - half, u + half, y + 0.026, y + (top - b) / n - 0.022, -0.018, depth)
        }
      }
      if (id === 'tower') {
        for (const sign of [-1, 1]) {
          relief((sign * pitch) / 2, 0.54, 0.27)
          // Broad limestone corbels in P02 and A30. The outer pair turns
          // the corner where the central block steps out above the porch.
          for (const [at, size] of [
            [pitch / 2, 1.08],
            [r - 0.38, 1.38],
          ]) {
            const u = at * sign
            for (const [y0, y1, extra, d] of [
              [-1.04, -0.86, 0.04, 0.35],
              [-0.86, -0.44, 0, 0.32],
              [-0.46, -0.27, 0.16, 0.42],
              [-0.29, -0.08, 0.32, 0.51],
            ]) {
              const width = size + extra
              strip(
                'stone',
                y1 === -0.27 ? sill : cream,
                u - width / 2,
                u + width / 2,
                top + y0,
                top + y1,
                0.025,
                d,
              )
            }
          }
          relief(sign * (r - 0.38), 0.38, 0.23)
          if (z > 9) continue // projecting mullions shared with the distant facade
          const u = sign * 2.02
          for (const [w, f] of [
            [0.33, 0.24],
            [0.19, 0.32],
          ]) {
            strip('stone', cream, u - w / 2, u + w / 2, b + 0.1, top - 1.62, 0.014, f)
          }
          for (const [y, w, h] of [
            [top - 1.64, 0.63, 0.14],
            [top - 1.5, 0.8, 0.18],
            [top - 1.32, 1.04, 0.17],
            [top - 0.35, 0.78, 0.43],
          ]) {
            const centre = sign * Math.max(Math.abs(u), 1.701 + w / 2)
            strip('stone', sill, centre - w / 2, centre + w / 2, y, y + h, 0.01, 0.4)
          }
        }
      } else {
        for (let i = 1; i < cols; i++) {
          if (wing && (i === 2 || i === 3)) continue
          relief(l + i * pitch, 0.31, 0.146)
        }
        if (wing || id === 'side' || id === 'sideBay')
          for (const u of [l + 0.33, r - 0.33]) relief(u, 0.33, 0.17)
        else relief(id === 'west' ? l : r, 0.31, 0.146)
      }
    }
    for (let col = 0; col < cols; col++) {
      const a = l + pitch * col,
        v = a + pitch
      const important = center || (wing && col === 2)
      const lights =
        center && col === 1 && z > 9
          ? frontLights.tower
          : wing && col === 2 && z === 29
            ? frontLights.wing
            : undefined
      const n = base ? 1 : school ? Math.round((t - b) / 3.86) : Math.round((t - b) / 3.65)
      const rows = center ? 7 : n - (important ? 0 : 1)
      const end = (important && !center) || base || school ? t : t - 3.65
      if (!base && !school && (!important || center)) {
        const divisions = center ? 2 : 1
        for (let k = 0; k < divisions; k++) {
          const step = pitch / divisions
          bay(
            a + k * step,
            a + (k + 1) * step,
            end,
            t,
            id === 'northSide' && z === -66 ? 2 : step * 0.52,
            2.12,
            0,
            false,
            false,
            false,
            true,
          )
        }
      }
      const levels = base ? 1 : school ? n : rows
      for (let j = 0; j < levels; j++) {
        const h = (end - b) / levels,
          y = b + h * j
        const arched = base || ((important || id === 'classArch') && j === levels - 1)
        if (lights) {
          const half = arched ? lights.inner : lights.edge
          const span = Math.max(half, pitch / 2)
          bay(
            -span,
            span,
            y,
            y + h,
            2 * half,
            h - stackedSash.spandrel,
            arched ? stackedSash.rise : 0,
            false,
            true,
            false,
            false,
            0,
            lights,
          )
          continue
        }
        const width =
          id === 'tower' && col !== 1
            ? 2.88
            : base
              ? Math.min(1.82, pitch * 0.53)
              : important
                ? Math.min(3.43, pitch * 0.79)
                : pitch *
                  (school
                    ? 0.59
                    : id === 'northWing'
                      ? 0.41
                      : id === 'northSide' && z === -66
                        ? 0.32
                        : main
                          ? 0.484
                          : 0.505)
        const height = base
          ? 2.96
          : important
            ? h - 0.55
            : school
              ? h - 0.94
              : main
                ? h * 0.595
                : h * 0.871 - 0.84
        // The flanking sash projects into the adjacent bay. End its
        // brickwork at the reveal without displacing its window centre.
        const wingReturn = wing && z === 29 && y < t - 3.65
        const start = wingReturn && col === 3 ? frontLights.wing.edge : a
        const stop = wingReturn && col === 1 ? -frontLights.wing.edge : v
        bay(
          start,
          stop,
          y,
          y + h,
          width,
          height,
          arched ? Math.min(0.98, width * 0.47) : 0,
          base,
          important,
          school,
          false,
          (a + v) / 2,
        )
      }
      if (important && !school && !lights) {
        const w = id === 'tower' && col !== 1 ? 2.88 : Math.min(3.43, pitch * 0.79)
        for (const sign of [-1, 1]) {
          const u = (a + v) / 2 + sign * (w / 2 + 0.219)
          strip('stone', cream, u - 0.117, u + 0.117, b + 0.045, end - 0.87, -0.018, 0.108)
        }
      }
      if (!main && !base && !school && col > 0 && pitch > 3.6) {
        strip('brick', wall, a - 0.13, a + 0.13, b + 0.1, t - 3.68, -0.01, 0.078)
      }
    }
    // A18. The top band projects out below the attic windows.
    if (!school && !base && t >= 19.6 && id !== 'sideBay') {
      const y = t - 3.54
      for (let i = 0; i < Math.floor((r - l) / 0.86); i++) {
        const u = l + 0.43 + 0.86 * i
        // Do not run dentils across the high arched light of the pediment.
        if (wing && Math.abs(u) < 2.36) continue
        strip('stone', sill, u - 0.124, u + 0.124, y - 0.26, y - 0.06, -0.012, 0.31)
      }
      if (!wing) strip('stone', cream, l, r, y - 0.108, y + 0.111, -0.01, 0.39)
      if (main) {
        // Broad corbels below the attic course, aligned with the brick piers.
        for (let j = 0; j <= cols; j++) {
          const u = l + j * pitch
          if (wing && Math.abs(u) < 2.35) continue
          const a = Math.max(l, u - 0.45),
            d = Math.min(r, u + 0.45)
          strip('stone', cream, a, d, y - 0.48, y - 0.074, 0.011, 0.295)
          strip('stone', sill, a - 0.036, d + 0.036, y - 0.568, y - 0.47, 0.013, 0.25)
        }
      }
    }
    if (main && base) {
      // P38. A deep, warm string course and an undercut drip line turn
      // the wing corners just below the first row of red brick.
      strip('stone', [0.59, 0.51, 0.378], l, r, 4.514, 4.922, -0.014, 0.143)
      strip('stone', [0.319, 0.295, 0.26], l, r, 4.455, 4.526, -0.012, 0.123)
      strip('stone', sill, l, r, 4.523, 4.586, -0.014, 0.175)
    }
    if (base) {
      // Rusticated stone block joints are cut in the material, including
      // the voussoirs' surrounding courses at an oblique viewing angle.
      strip('stone', sill, l, r, 0.35, 0.465, -0.016, 0.108)
    }
    if (id === 'classArch') {
      // Continuous cream surround down to the grey first storey.
      for (const s of [-1, 1]) {
        const u = (l + r) / 2 + s * (pitch * 0.295 + 0.056)
        strip('stone', cream, u - 0.072, u + 0.072, b, t - 1.41, 0.277, 0.43)
      }
    }
    if (school) {
      // Close the offset between the classroom backing and the window wall.
      for (const u of [l, r]) quad('brick', wall, [u, b, -0.06], [u, b, 0.3], [u, t, 0.3], [u, t, -0.06])
      strip('stone', sill, l, r, b - 0.11, b + 0.045, -0.06, 0.39)
    }
  }
  return { build, strip, panel, bay, quad }
}

// A 1.8 m opening subtends about six drawing-buffer pixels at this
// distance. Use projected size, including zoom and device pixel ratio.
export function facadeRange(camera: T.Camera, pixelsHigh: number) {
  const focal = 0.5 * pixelsHigh * camera.projectionMatrix.elements[5]
  return T.MathUtils.clamp((focal * 1.8) / 6, 126, 310)
}

// Draw the relit photograph once over the complete opaque children.
// Constant-alpha blending interpolates both scene-linear colour and the
// roughness in HDR alpha. No pixel lottery, transparent sorting or holes
// between the window and its inset pane. A small metric depth bias clears
// projecting sills without moving the projected outline of the photograph.
function bindElevation(mesh: T.Mesh) {
  const material = mesh.material as T.Material
  mesh.renderOrder = 1
  mesh.castShadow = false
  material.blendSrc = T.ConstantAlphaFactor
  material.blendDst = T.OneMinusConstantAlphaFactor
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':distant'
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      float cosine=abs(dot(normalize(mvPosition.xyz),normalize(transformedNormal)));
      float lip=.54/max(.28,cosine);
      gl_Position.z+=projectionMatrix[3].z*lip/max(.1,gl_Position.w-lip);
      `,
    )
  }
}

type Elevation = {
  mesh: T.Mesh
  near: T.Group
  box: T.Box3
  blend: number
  reach: number
  profiles: NonNullable<ReturnType<typeof facadeProfile>>[]
}

export function facadeDetail(maps: Record<string, T.Texture>) {
  const mirror = windowMirror()
  const groups = new Map<string, SetOfBatches>()
  const layers: Elevation[] = []
  const eye = new T.Vector4()
  return {
    mirror,
    wall(x: number, z: number, yaw: number) {
      const region = Math.abs(x) > 70 ? 'east' : z < -42 ? 'library' : 'tower'
      const key = 'surveyed-walls-' + region
      let parts = groups.get(key)
      if (!parts) groups.set(key, (parts = batches()))
      return { key, build: builder(parts, x, z, yaw, region === 'tower').build }
    },
    finish(scene: T.Scene) {
      if (!groups.size) return
      if (groups.has('surveyed-walls-library')) libraryEntrance(scene, maps, mirror)
      if (groups.has('surveyed-walls-tower')) entrance(scene, maps, mirror)
      for (const [key, parts] of groups) {
        const mesh = scene.children.find((o) => o.userData.surface === key) as T.Mesh
        if (!mesh) continue
        // Separate uniforms for the three districts. Materials still share
        // their GPU programs, texture maps and reflection probes.
        const use = key === 'surveyed-walls-library' ? 'library' : 'classroom'
        const materials = facadeMaterials(maps, mirror, use)
        const near = new T.Group()
        const profiles: Elevation['profiles'] = []
        near.name = 'recesses-' + key
        for (const kind of Object.keys(parts) as Surface[]) {
          if (!parts[kind].pos.length) continue
          const part = parts[kind].mesh(materials[kind], kind)
          const profile = facadeProfile(part, parts[kind].returns, eye)
          if (profile) profiles.push(profile)
          near.add(part)
          if (kind === 'glass') {
            if (maps.interiors) furnishPanes(part.geometry, use)
            mirror.add(part.geometry, key === 'surveyed-walls-tower' ? 0.126 : undefined)
          }
        }
        mesh.visible = false
        scene.add(near)
        layers.push({
          mesh,
          near,
          profiles,
          box: new T.Box3().setFromObject(mesh),
          blend: 0,
          // Resolve the three tall white arches through the A15 framing.
          reach: key === 'surveyed-walls-tower' ? 1.09 : 0.94,
        })
      }
      groups.clear()
    },
    // Bind after surface() replaces the Lambert atlas materials.
    bind() {
      for (const { mesh } of layers) bindElevation(mesh)
    },
    update(camera: T.Camera, pixelsHigh: number) {
      const range = facadeRange(camera, pixelsHigh)
      const focal = 0.5 * pixelsHigh * camera.projectionMatrix.elements[5]
      eye.set(camera.position.x, camera.position.y, camera.position.z, focal / 1.12)
      for (const layer of layers) {
        const { mesh, near, box, reach, profiles } = layer
        const distance = box.distanceToPoint(camera.position)
        const weight = T.MathUtils.smoothstep(distance / range, reach, reach + 0.24)
        layer.blend = weight
        const detailed = weight < 1
        near.visible = detailed
        // Keep fine windows on the live pass. Distant glass, trim and
        // their photographic parent can reuse one depth sample together.
        near.userData.cacheFacade = distance > range * 0.41
        mesh.visible = weight > 0
        const material = mesh.material as T.Material
        material.blendAlpha = weight
        material.blending = weight > 0 && detailed ? T.CustomBlending : T.NoBlending
        if (detailed) for (const profile of profiles) profile.select(camera.position)
      }
    },
    // The shadow frustum may contain a wall behind the player. Its depth
    // geometry is independent of the eye and never invalidates the sun.
    sun(active: boolean) {
      for (const { near, mesh, profiles, blend } of layers) {
        near.visible = active || blend < 1
        mesh.visible = !active && blend > 0
        for (const p of profiles) p.geometry.setDrawRange(0, active ? Infinity : p.count)
      }
    },
  }
}
