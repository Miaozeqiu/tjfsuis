import type { Footprint, XZ } from './model'

// A Three.js yaw is clockwise in the local x,z plan when viewed from
// below. In the map's downward z axis the outline must rotate by -yaw.
export function unrotate(dx: number, dz: number, yaw: number): XZ {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return [dx * c - dz * s, dx * s + dz * c]
}
export function contains(b: Footprint, x: number, z: number, margin = 0) {
  let a = x - b.x,
    d = z - b.z
  if (b.yaw) [a, d] = unrotate(a, d, b.yaw)
  return Math.abs(a) < b.w / 2 + margin && Math.abs(d) < b.d / 2 + margin
}
export function corners({ x, z, w, d, yaw }: Footprint): XZ[] {
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].map(([u, v]) => {
    const [a, b] = unrotate(u * 0.5, v * 0.5, -(yaw ?? 0))
    return [x + a, z + b]
  })
}
export function footprintPath(b: Footprint) {
  const p = new Path2D()
  const points = corners(b)
  p.moveTo(...points[0])
  for (const a of points.slice(1)) p.lineTo(...a)
  p.closePath()
  return p
}
export function blockGrid(ctx: CanvasRenderingContext2D, o: Footprint) {
  // Consistent integer lattice for a mapped corner and the walker's feet.
  const margin = 0.48
  if (!o.yaw) {
    const dx = o.w / 2 + margin,
      dz = o.d / 2 + margin,
      x = Math.ceil(o.x - dx),
      z = Math.ceil(o.z - dz)
    ctx.fillRect(x, z, Math.floor(o.x + dx) - x + 1, Math.floor(o.z + dz) - z + 1)
    return
  }
  const r = Math.hypot(o.w, o.d) * 0.5 + 1
  for (let z = Math.ceil(o.z - r); z <= o.z + r; z++) {
    let start = Infinity,
      end = -Infinity
    for (let x = Math.ceil(o.x - r); x <= o.x + r; x++)
      if (contains(o, x, z, margin)) {
        start = Math.min(start, x)
        end = x
      }
    if (end >= start) ctx.fillRect(start, z, end - start + 1, 1)
  }
}
