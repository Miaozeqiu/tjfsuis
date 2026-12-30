import * as T from 'three'
import { droop } from './sprays'

// Measure gaps on the six deformed prototypes once, not on 1,466 tree
// instances or every frame. Deposit the projected blade area into a small
// 3-D density grid. Integrate light above each socket, skipping its own cell.
// The metre-scale probes handle buildings and neighbouring trees separately.
export function shootExposure(source: T.BufferGeometry, willow: boolean) {
  const p = source.attributes.position
  const count = p.count / 4
  const n = 40,
    scale = 27
  const density = new Float32Array(n ** 3)
  const centres = new Float32Array(count * 3)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (let i = 0; i < count; i++) {
    const j = i * 4
    a.fromBufferAttribute(p, j + 1)
    b.fromBufferAttribute(p, j + 2)
    c.fromBufferAttribute(p, j)
    const area = a.distanceTo(b) * a.distanceTo(c) * scale * scale
    a.add(b).add(c)
    a.add(c.fromBufferAttribute(p, j + 3)).multiplyScalar(0.25)
    if (willow) a.y -= droop(a.x, a.z)
    a.multiplyScalar(scale)
      .add(c.set(n / 2, 4, n / 2))
      .toArray(centres, i * 3)
    const x = Math.floor(a.x),
      y = Math.floor(a.y),
      z = Math.floor(a.z)
    // The existing atlas has 19-26% coverage. Account for the mean
    // projected area of the folded shoots relative to an incoming ray.
    for (let t = 0; t < 8; t++) {
      const u = x + (t & 1),
        v = y + ((t >> 1) & 1),
        w = z + (t >> 2)
      if (u < 0 || u >= n || v < 0 || v >= n || w < 0 || w >= n) continue
      const weight = (1 - Math.abs(a.x - u)) * (1 - Math.abs(a.y - v)) * (1 - Math.abs(a.z - w))
      density[u + n * (v + n * w)] += area * 0.124 * weight
    }
  }
  const rays = Array.from({ length: 20 }, (_, i) => {
    const y = (i + 0.5) / 20,
      r = Math.sqrt(1 - y * y)
    return new T.Vector3(r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996))
  })
  const exposure = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    let light = 0
    a.fromArray(centres, i * 3)
    for (const ray of rays) {
      let path = 0
      for (let d = 1.5; d < 27 && path < 5; d++) {
        const x = Math.round(a.x + ray.x * d),
          y = Math.round(a.y + ray.y * d),
          z = Math.round(a.z + ray.z * d)
        if (x < 0 || x >= n || y >= n || z < 0 || z >= n) break
        if (y < 0) continue
        path += density[x + n * (y + n * z)]
      }
      light += Math.exp(-path)
    }
    exposure[i] = Math.round((255 * light) / rays.length)
  }
  return exposure
}
