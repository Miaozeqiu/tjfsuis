// P16, A20–A21, B04. A curved return at the northwest corner
// continues eastward beside the second dining hall.
const cx = -41,
  cz = -322
export const basin = { x: cx, z: cz, r: 8.49 }
export const shadeHouse = { x: -68, z: -332, w: 7.1, d: 11 }
export const shadeAt = (i: number, r = 0) => {
  const turn = (Math.min(i, 36) * Math.PI) / 72
  const a = turn - Math.PI / 2
  return {
    x: cx + (14.66 + r) * Math.sin(a) + Math.max(0, i - 36) * 0.63,
    z: cz - (14.66 + r) * Math.cos(a),
    a,
  }
}
// The dry, circular pool in P16 has two curved lines of stepping
// stones. Water level and reflections are seasonal game details.
export const stones = Array.from({ length: 30 }, (_, j) => {
  const a = Math.PI * ((j / 28) * 1.74 - 0.32)
  return { x: cx + 5.16 * Math.cos(a), z: cz + 5.16 * Math.sin(a), r: 0.34 }
})
  .concat(
    Array.from({ length: 10 }, (_, j) => ({
      x: cx - 5.45 * Math.cos(0.17 + 0.225 * j),
      z: cz - 4.47 + 0.122 * j * j,
      r: 0.297,
    })),
  )
  .filter(({ x, z }) => Math.hypot(x - cx, z - cz) < 7.92)

// The photographed pool and its water use the same pier footprints.
export const detailedStones = (() => {
  // Smooth, spaced arcs traced from the pool photograph. Keep clear of
  // the rim and avoid intersecting stone caps where two paths converge.
  const placed: { x: number; z: number; r: number }[] = []
  function arc(a: number, b: number, pathRadius: number, start: number, end: number, n: number) {
    for (let i = 0; i <= n; i++) {
      const t = start + ((end - start) * i) / n
      const u = a + pathRadius * Math.sin(t),
        v = b + pathRadius * Math.cos(t)
      if (
        Math.hypot(u, v) > basin.r - 0.43 ||
        placed.some((p) => Math.hypot(cx + u - p.x, cz + v - p.z) < 0.69)
      )
        continue
      placed.push({ x: cx + u, z: cz + v, r: 0.305 + 0.014 * Math.cos(37 * i) })
    }
  }
  arc(1.34, 2.46, 3.73, -0.58, 4.33, 22)
  arc(1.34, 2.46, 2.05, -0.22, 4.31, 11)
  arc(-5.06, -5, 5.19, -0.59, 1.73, 11)
  return placed
})()

export const squareGardens = [
  [-72, -370, 42, 19],
  [-27, -367, 15, 16],
  [-70, -310, 8, 17],
  [-59, -304, 43, 17],
  [-72, -283, 38, 8],
  [-31, -283, 14, 8],
] as const
