// Match the native, unsmoothed pixel colours after depth sorting. Lights
// disappear naturally behind a tree, the avatar or an overlapping roof.
const luminous = new Set([0xfff4a2, 0xec4627]) // walking route and destination
const known = new Set<string>()
export function illuminated(s: string) {
  if (!known.has(s)) {
    known.add(s)
    luminous.add(parseInt(s.slice(1), 16))
  }
  return s
}

// Keep the existing lamp falloff and weather particles. Scale channels
// proportionally to retain the colour steps in dark brick and asphalt.
// The blue sky contributes a little reflected light in the shadows.
export function shadeCampus(world: Uint8ClampedArray, light: Uint8ClampedArray, rain: boolean) {
  const damp = rain ? 0.91 : 1
  for (let i = 0; i < world.length; i += 4) {
    const r = world[i],
      g = world[i + 1],
      b = world[i + 2]
    if (r >= 192 && g >= 64 && luminous.has((r << 16) | (g << 8) | b)) {
      world[i] = r * 0.98
      world[i + 1] = g * 0.92
      world[i + 2] = b * 0.86
      continue
    }
    const shadow = light[i] / 255
    const v = shadow * shadow
    world[i] = r * (1 - v * 0.91) * damp + v * 12
    world[i + 1] = g * (1 - v * 0.84) + v * 16
    world[i + 2] = b * (1 - v * 0.53) + v * 38
  }
}
