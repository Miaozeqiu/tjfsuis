import * as T from 'three'

// A periodic height spectrum. Integer wave vectors meet exactly at the
// tile seam, so the gradients survive mip filtering without a bright rim.
// RG = x/z slope, B = height, A = focused irradiance on the bed.
export function windWaves() {
  const n = 256,
    count = n * n
  const height = new Float32Array(count)
  const slope = new Float32Array(count * 2)
  const light = new Float32Array(count)
  const sine = Float32Array.from({ length: n }, (_, i) => Math.sin((i * 2 * Math.PI) / n))
  let seed = 37277
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let mode = 0; mode < 92; mode++) {
    const frequency = 2.4 * Math.pow(8.8, random())
    const angle = (random() + random() - 1) * 1.57
    const kx = Math.round(frequency * Math.cos(angle)),
      kz = Math.round(frequency * Math.sin(angle))
    const phase = Math.floor(random() * n)
    const amplitude = (0.45 + random()) / frequency
    for (let j = 0; j < n; j++) {
      let s = phase + j * kz
      for (let i = j * n; i < (j + 1) * n; i++, s += kx) height[i] += amplitude * sine[s & 255]
    }
  }
  const address = (i: number, j: number) => (i & 255) + ((j & 255) << 8)
  let variance = 0,
    energy = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      const x = (height[address(i - 1, j)] - height[address(i + 1, j)]) * 0.5
      const z = (height[address(i, j - 1)] - height[address(i, j + 1)]) * 0.5
      slope[k * 2] = x
      slope[k * 2 + 1] = z
      variance += x * x + z * z
      energy += height[k] * height[k]
    }
  const scale = Math.sqrt(count / variance),
    level = Math.sqrt(count / energy)
  // Deposit a dense grid of refracted light samples. Where neighbouring
  // rays cross, the receiving texels brighten. The material projects this
  // field with the sun and attenuates it with depth and direct visibility.
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 2
      const u = i - slope[k] * scale * 3.9,
        v = j - slope[k + 1] * scale * 3.9
      const x = Math.floor(u),
        z = Math.floor(v)
      const a = u - x,
        b = v - z
      light[address(x, z)] += (1 - a) * (1 - b)
      light[address(x + 1, z)] += a * (1 - b)
      light[address(x, z + 1)] += (1 - a) * b
      light[address(x + 1, z + 1)] += a * b
    }
  const data = new Uint8ClampedArray(count * 4)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      const sum =
        light[address(i - 1, j)] +
        light[address(i + 1, j)] +
        light[address(i, j - 1)] +
        light[address(i, j + 1)]
      data[k * 4] = 127.5 + 48 * scale * slope[k * 2]
      data[k * 4 + 1] = 127.5 + 48 * scale * slope[k * 2 + 1]
      data[k * 4 + 2] = 127.5 + 38 * level * height[k]
      data[k * 4 + 3] = (sum + light[k] * 4) * 7
    }
  const waves = new T.DataTexture(new Uint8Array(data.buffer), n, n)
  waves.wrapS = waves.wrapT = T.RepeatWrapping
  waves.magFilter = T.LinearFilter
  waves.minFilter = T.LinearMipMapLinearFilter
  waves.generateMipmaps = true
  waves.needsUpdate = true
  return waves
}

// A sparse six-metre patch of leaf litter. Pack the two folded normals
// about the midrib in RG, colour family in B and coverage in A. A single
// premultiplied mip chain keeps slender stems visible at oblique angles.
export function lakeLitter() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const c = canvas.getContext('2d')!
  let seed = 29529
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let i = 0; i < 67; i++) {
    const x = 15 + 738 * next(),
      z = 15 + 738 * next()
    const size = 1.4 + 11 * next() ** 1.6
    const width = size * (0.13 + 0.26 * next())
    const angle = next() * 2 * Math.PI
    const tone = Math.floor(20 + 225 * next())
    c.setTransform(1, 0, 0, 1, x, z)
    c.rotate(angle)
    for (const face of [-1, 1]) {
      const nx = Math.round(128 - 65 * face * Math.sin(angle))
      const nz = Math.round(128 + 65 * face * Math.cos(angle))
      c.fillStyle = `rgb(${nx},${nz},${tone})`
      c.beginPath()
      c.moveTo(-size * 0.5, 0)
      c.bezierCurveTo(-size * 0.29, face * width, size * 0.12, face * width * 0.47, size * 0.5, 0)
      c.quadraticCurveTo(0, face * -0.46, -size * 0.5, 0)
      c.fill()
    }
    if (size < 5) continue
    c.beginPath()
    c.moveTo(-size * 0.7, -size * 0.034)
    c.quadraticCurveTo(-size * 0.31, 0.3, size * 0.34, 0)
    c.lineWidth = 0.63
    c.strokeStyle = 'rgb(128,128,101)'
    c.stroke()
  }
  const layer = new T.CanvasTexture(canvas)
  layer.wrapS = layer.wrapT = T.RepeatWrapping
  layer.flipY = false
  layer.premultiplyAlpha = true
  return layer
}
