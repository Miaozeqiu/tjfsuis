import type { Texture } from 'three'
import type { Model, XYZ } from '../binhai3d/model'
import { mainPorch, towerFront } from '../binhai3d/details'
import { towerStonework, wingStonework } from './mainStonework'
import atlas from './atlas.json'

type Patch = keyof typeof atlas
type Detail = ReturnType<typeof import('./openings').facadeDetail>
// One batch per region for the distant photos. Local x always increases to the
// viewer's right, including on the library's north elevation.
function panel(m: Model, texture: Texture, detail: Detail, x: number, z: number, yaw: number) {
  const wall = detail.wall(x, z, yaw)
  const key = m.tile(wall.key, () => texture)
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const pt = (u: number, y: number, depth: number): XYZ => [x + u * c + depth * s, y, z - u * s + depth * c]
  return (
    id: Patch,
    l: number,
    r: number,
    base: number,
    top: number,
    repeat = 1,
    depth = 0,
    from = 0,
    to = 1,
    heightFraction = 1,
  ) => {
    const [a, b, w, h] = atlas[id],
      step = (r - l) / repeat
    const left = (a + from * w) / 1536,
      right = (a + to * w) / 1536
    const upper = 1 - b / 1024,
      lower = 1 - (b + h * heightFraction) / 1024
    for (let j = 0; j < repeat; j++) {
      const u = l + j * step,
        v = u + step
      wall.build(id, u, v, base, top)
      m.quad(
        key,
        [pt(u, base, depth), pt(v, base, depth), pt(v, top, depth), pt(u, top, depth)],
        id === 'side' || id === 'northSide' || id === 'northBase' || id === 'stone' ? '#ffffff' : '#f8f6f3',
        right,
        upper,
        left,
        lower,
      )
    }
  }
}

export function elevations(texture: Texture, detail: Detail) {
  return {
    axis(m: Model, x: number, z: number, yaw: number, face: string, width: number, h: number) {
      const place = panel(m, texture, detail, x, z, yaw)
      const half = width / 2
      if (face === 'tower' && Math.abs(z) === 9) {
        const edge = 35 / 3
        // Inner columns from W01 are clear all the way down to the stone plinth.
        // The returned wings conceal the outer columns from the cinema camera.
        place('west', -half, -edge, 5, h, 3)
        place('east', edge, half, 5, h, 3)
        const start = mainPorch(true).height
        const middle = z > 0 ? panel(m, texture, detail, x, towerFront, yaw) : place
        middle('tower', -edge, edge, start + (z > 0 ? 0.765 : 0), h)
        if (z > 0) {
          towerStonework(m, h)
          // Solid masonry cheeks join both the photo LOD and the open
          // window mesh. The original ground-floor entrance stays at z=9.
          for (const u of [-edge, edge]) {
            m.quad(
              detail.wall(x, z, yaw).key,
              [
                [u, start, z],
                [u, start, towerFront],
                [u, h, towerFront],
                [u, h, z],
              ],
              '#efe2d7',
              29 / 1536,
              1 - 112 / 1024,
              17 / 1536,
              1 - 384 / 1024,
            )
          }
          m.box(
            0,
            start + 0.39,
            (z + towerFront) * 0.5,
            edge * 2 - 0.01,
            0.77,
            towerFront - z + 0.016,
            '#c5b4a1',
          )
        }
        // A26 shows the same three full-height arched bays facing the
        // auditorium. No entrance opening behind the roof of the hall.
        if (z < 0) {
          place('stone', -half, half, 0, 5, 9)
          place('sideBay', -edge, edge, 5, mainPorch(true).height, 2)
          return true
        }
        for (const sign of [-1, 1]) {
          const end = sign * 3.82
          const l = sign < 0 ? -edge : end,
            r = sign < 0 ? end : edge
          place('stone', l, r, 0, 5)
          place('stone', Math.min(half * sign, edge * sign), Math.max(half * sign, edge * sign), 0, 5, 3)
        }
        // The eight glazed bays and their two flanking brick piers are
        // independent of the LOD switch. Leave the full opening clear.
        for (const sign of [-1, 1]) {
          const l = sign > 0 ? 3.82 : -edge,
            r = sign > 0 ? edge : -3.82
          place('sideBay', l, r, 5, mainPorch(true).height)
        }
        return true
      }
      if (face === 'wing' && (z === 29 || z === -78)) {
        const north = z < 0
        if (!north) wingStonework(m, x, h)
        place(north ? 'northWing' : x < 0 ? 'wingWest' : 'wingEast', -half, half, 5, h)
        // Only the south wings have a central ground-floor doorway.
        for (const sign of [-1, 1]) {
          const a = sign * half,
            b = sign * 2
          place(north ? 'northBase' : 'gate', Math.min(a, b), Math.max(a, b), 0, 5)
        }
        if (north) place('northBase', -2, 2, 0, 5, 1, 0, 0.5)
        else m.box(x, 2.5, z, 4, 5, 0.05, '#b2aca2', yaw)
        return true
      }
      if (face === 'library' && z === -66) {
        const center = 11.175
        place('north', -center, center, 6.24, h)
        place('northSide', -half, -center, 5, h)
        place('northSide', center, half, 5, h)
        for (const sign of [-1, 1]) {
          const side = sign * half,
            ledge = sign * center
          place('northBase', Math.min(side, ledge), Math.max(side, ledge), 0, 5)
        }
        // The recessed door assembly and its returns remain visible at both LODs.
        return true
      }
      if (face === 'side' && (z === 4.5 || (z === 0 && Math.abs(x) === 39.5)) && width === 9) {
        place('sideBay', -half, half, 5, h)
        place('gate', -half, half, 0, 5)
        return true
      }
      if (face === 'side' && Math.abs(Math.sin(yaw)) > 0.99) {
        if (z === 19) {
          place('side', -half, half, 5, h)
          place('gate', -half, half, 0, 5, 3)
        } else if (z === 0 && h > 30) {
          // A08. Five bays continue down from the attic, without a
          // second attic course halfway down the west elevation.
          place('side', -half, half, 5, h)
          place('gate', -half, half, 0, 5, 3)
        } else if (z <= -65 && Math.abs(x) >= 17.5) {
          const n = width > 20 ? 2 : 1
          place('northSide', -half, half, 5, h, n)
          place('northBase', -half, half, 0, 5, n * 2)
        } else return false
        return true
      }
      return false
    },
    // W01 shows the third college behind the two low colonnades.
    // Its raised parapets alternate with four-light arch groups (B02).
    classroom(m: Model, x: number, z: number, yaw: number, order: string, length: number) {
      const place = panel(m, texture, detail, x, z, yaw)
      const raised = panel(m, texture, detail, x + 0.48 * Math.sin(yaw), z + 0.48 * Math.cos(yaw), yaw)
      const pitch = length / order.length
      let arch = 0
      for (let i = 0; i < order.length; i++) {
        const l = i * pitch - length * 0.5,
          r = l + pitch
        if (order[i] === 'a') {
          const idx = arch++ % 4
          place('classArch', l, r, 4.96, 16.55, 1, 0, idx / 4, (idx + 1) / 4)
        } else {
          const draw = order[i] === 'r' ? raised : place
          const idx = i % 3
          draw('classWindow', l, r, 4.96, 12.69, 1, 0, idx / 3, (idx + 1) / 3)
          draw('classWindow', l, r, 12.69, 16.55, 1, 0, idx / 3, (idx + 1) / 3, 0.5)
        }
      }
    },
  }
}
