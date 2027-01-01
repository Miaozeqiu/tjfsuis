// Tileable RG8 Worley volume, adapted from MakeNoise in SLRender.cpp
// GTL-Render-VolumetricSmoke, (c) 2026 RudAns. See ../src/real3d/smoke/LICENSE.txt.
// Never build a 64³ noise table on the player's first throw.
import { readFileSync, writeFileSync } from 'node:fs'
const size = 64
const bytes = Buffer.alloc(size ** 3 * 2)
function octave(cells, seed, channel) {
  function random() {
    seed = (Math.imul(seed, 196314165) + 907633515) >>> 0
    return (seed >>> 9) / 8388608
  }
  const points = Float32Array.from({ length: cells ** 3 * 3 }, random)
  function evaluate(x, y, z) {
    let best = 9
    const a = Math.floor(x),
      b = Math.floor(y),
      c = Math.floor(z)
    for (let k = c - 1; k <= c + 1; k++)
      for (let j = b - 1; j <= b + 1; j++)
        for (let i = a - 1; i <= a + 1; i++) {
          const wrap = n => (n + cells) % cells
          const at = ((wrap(k) * cells + wrap(j)) * cells + wrap(i)) * 3
          const d = (i + points[at] - x) ** 2 + (j + points[at + 1] - y) ** 2 + (k + points[at + 2] - z) ** 2
          if (d < best) best = d
        }
    return Math.round(255 * Math.max(0, 1 - Math.sqrt(best)))
  }
  const u = i => ((i + 0.5) * cells) / size
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        bytes[((z * size + y) * size + x) * 2 + channel] = evaluate(u(x), u(y), u(z))
      }
}
octave(4, 11, 0)
octave(10, 23, 1)
const path = new URL('../src/real3d/smoke/worley.bin', import.meta.url)
if (process.argv.includes('--check')) {
  if (!bytes.equals(readFileSync(path))) throw Error('Worley volume changed')
} else writeFileSync(path, bytes)
