import * as T from 'three'
import { bridges, island, jetty, lake, lakeDeck, outer, seaHill } from '../campus/binhaiPlan'
import { basin, detailedStones } from '../campus/boyu'
import { archPiers, timberEdges } from './shore'

// Distance from an impulse to the first solid on each bearing. Cast once
// in a tiny local patch of the plan, never read the WebGL scene back to JS.
// A new wave on the far side of a narrow wall would otherwise be visible.
export function waterContacts(slots: number) {
  const ponds = new Path2D(lake)
  for (const path of [island, outer, seaHill]) ponds.addPath(new Path2D(path))
  ponds.moveTo(basin.x + basin.r - 0.042, basin.z)
  ponds.arc(basin.x, basin.z, basin.r - 0.042, 0, Math.PI * 2)
  // Some bridge ends are on land. Subtract the solid union separately:
  // even-odd filling it together with the shore would add water back there.
  const solids = new Path2D()
  for (const { x, z, r } of detailedStones) {
    solids.moveTo(x + r, z)
    solids.arc(x, z, r, 0, Math.PI * 2)
  }
  for (const { x, z, w, d } of archPiers) solids.rect(x - w / 2, z - d / 2, w, d)
  const { x, z, width, depth } = lakeDeck
  solids.rect(x - width / 2, z - depth / 2, width, depth)
  for (const path of [bridges[0], jetty]) {
    const edge = timberEdges(path)
    const right = edge.map((at) => at(1.9))
    const left = edge.map((at) => at(-1.9))
    solids.moveTo(right[0][0], right[0][2])
    for (const [x, , z] of right.slice(1).concat(left.reverse())) solids.lineTo(x, z)
    solids.closePath()
  }
  const half = 64
  const size = half * 2
  const directions = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const mask = canvas.getContext('2d', { willReadFrequently: true })!
  const table = new Uint8Array(directions * slots)
  const limits = new T.DataTexture(table, directions, slots, T.RedFormat)
  limits.minFilter = limits.magFilter = T.LinearFilter
  limits.wrapS = T.RepeatWrapping
  const rays = Array.from({ length: directions }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / directions
    return [Math.cos(a), Math.sin(a)]
  })
  return {
    limits,
    trace(slot: number, x: number, z: number, power: number) {
      if (!mask.isPointInPath(ponds, x, z, 'evenodd') || mask.isPointInPath(solids, x, z)) return false
      const scale = half / (3.2 * power)
      mask.clearRect(0, 0, size, size)
      mask.setTransform(scale, 0, 0, scale, half - scale * x, half - scale * z)
      mask.fill(ponds, 'evenodd')
      mask.globalCompositeOperation = 'destination-out'
      mask.fill(solids)
      mask.globalCompositeOperation = 'source-over'
      mask.resetTransform()
      const pixels = mask.getImageData(0, 0, size, size).data
      for (let i = 0; i < directions; i++) {
        const [dx, dz] = rays[i]
        let r = 1
        while (r < half) {
          const u = Math.floor(half + dx * r)
          const v = Math.floor(half + dz * r)
          if (pixels[(u + size * v) * 4 + 3] < 128) break
          r++
        }
        table[slot * directions + i] = Math.round((255 * r) / half)
      }
      limits.needsUpdate = true
      return true
    },
  }
}
