import fields from './plantingPlan.json'

// Canvas antialiasing at a kerb and the tolerance for a stroked Bézier
// depend on the rasterizer. Even a one-pixel disagreement changes the next
// seeded height, species and rotation. Cache only the queried ground tests,
// by position (not call order). New locations still use the live geometry.
export type Plot = 'grass' | 'verge' | 'pond' | 'bank' | 'steps' | 'court' | 'paved' | 'path' | 'trail'
export type Survey = (layer: Plot, x: number, z: number, measure: () => boolean) => boolean

export function plotKey(x: number, z: number) {
  // Millimetre grid, 20 bits per axis within the campus.
  return Math.round((z + 746) * 1024) * 1048576 + Math.round((x + 256) * 1024)
}

export function plantingPlan(): Survey {
  const survey = new Map<string, Map<number, boolean>>()
  for (const [layer, encoded] of Object.entries(fields)) {
    const points = new Map<number, boolean>()
    const bytes = atob(encoded)
    let key = 0
    for (let i = 0; i < bytes.length;) {
      // Sorted coordinate deltas exceed the width of JS bitwise operations.
      let delta = 0, scale = 1, digit
      do {
        digit = bytes.charCodeAt(i++)
        delta += (digit & 127) * scale
        scale *= 128
      } while (digit >= 128)
      key += Math.floor(delta / 2)
      points.set(key, (delta & 1) !== 0)
    }
    survey.set(layer, points)
  }
  return (layer, x, z, measure) => survey.get(layer)?.get(plotKey(x, z)) ?? measure()
}
