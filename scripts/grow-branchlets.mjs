// Offline microgeometry for the real Binhai trees. Each shoot is assembled
// in local (across, along, outward) coordinates and depth rasterised once.
// RG = outward normal.xy, B = leaf pigment / midrib or wood, A = occupancy.
// No light direction, AO from the street or sky colour in these samples.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFile } from 'node:fs/promises'

// Resolve 3 × 3 subpixels offline. The centre sample still identifies one
// leaf for the vein lookup, while the projected contour is antialiased
// even when only a fraction of a texel is covered by a fine stalk.
const span = 384,
  size = span * 4,
  samples = 3,
  tile = span * samples
const pixels = Buffer.alloc((1 + 4 * size) * size)
const frames = Buffer.alloc(pixels.length)
const { sin, cos, PI, hypot, abs, sqrt, min, max } = Math
const unit = (v) => max(0, min(1, v))
const mix = (a, b, t) => a + (b - a) * t

function grow(kind, variant) {
  let seed = (kind * 4067 + variant * 14713 + 37277) >>> 0
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const vary = (r) => (2 * rand() - 1) * r
  const depth = new Float32Array(tile * tile).fill(-Infinity)
  const surface = Buffer.alloc(tile * tile * 3)
  const offset = (i, j) => (size - 1 - kind * span - j) * (4 * size + 1) + 1 + (variant * span + i) * 4
  let count = 0
  const pigment = [0.51, 0.47, 0.56, 0.5][kind]
  const blade = [0.102, 0.119, 0.13, 0.11][kind]
  const aspect = [0.235, 0.304, 0.11, 0.33][kind]
  const phase = rand() * PI * 2

  // A parametric ribbon. At each sample transform the local slopes of the
  // blade into the shoot frame, then keep only its nearest surface.
  function ribbon(a, b, radius, sample) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      length = hypot(dx, dy)
    const ex = dx / length,
      ey = dy / length
    const guard = 2 * samples
    const x0 = max(guard, Math.floor((min(a.x, b.x) - radius) * tile))
    const y0 = max(guard, Math.floor((min(a.y, b.y) - radius) * tile))
    const x1 = min(tile - guard, Math.ceil((max(a.x, b.x) + radius) * tile))
    const y1 = min(tile - guard, Math.ceil((max(a.y, b.y) + radius) * tile))
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        const x = (i + 0.5) / tile - a.x,
          y = (j + 0.5) / tile - a.y
        const t = (x * ex + y * ey) / length
        if (t < 0 || t > 1) continue
        const s = sample(t, (ex * y - ey * x) / length, length)
        if (!s) continue
        const z = mix(a.z, b.z, t) + length * s[0],
          at = i + j * tile
        if (z < depth[at]) continue
        if (depth[at] === -Infinity) count++
        depth[at] = z
        const u = s[1] + (b.z - a.z) / length,
          v = s[2]
        const scale = 127 / sqrt(1 + u * u + v * v)
        surface[at * 3] = Math.round(128 - (ex * u - ey * v) * scale)
        surface[at * 3 + 1] = Math.round(128 - (ey * u + ex * v) * scale)
        surface[at * 3 + 2] = Math.round(255 * unit(s[3]))
        // Keep the winning blade's own coordinates as well as its normal.
        // Do not interpolate orientations across an occluding twig.
        if (i % samples !== samples >> 1 || j % samples !== samples >> 1) continue
        const k = offset(Math.floor(i / samples), Math.floor(j / samples))
        if (s[4] === undefined) {
          frames.writeUInt32BE(0, k)
        } else {
          const id = (variant + Math.floor(97 * a.x + 113 * a.y)) & 3
          frames[k] = Math.round(127.5 * ((id & 1) + 0.5 + 0.477 * s[4]))
          frames[k + 1] = Math.round(127.5 * ((id >> 1) + 0.018 + 0.964 * t))
          frames[k + 2] = Math.round(128 + 126 * ex)
          frames[k + 3] = Math.round(158 + 94 * ey)
        }
      }
  }

  function stem(a, b, r) {
    ribbon(a, b, r, (t, w, len) => {
      const u = (w * len) / (r * (1 - 0.34 * t))
      if (abs(u) > 1) return
      const height = sqrt(max(0.01, 1 - u * u))
      return [(r * height) / len, 0, -u / height, 0.04 + 0.062 * height]
    })
  }
  function leaf(p, angle, length) {
    const roll = vary(0.96),
      bend = vary(0.61),
      twist = vary(0.48)
    const curl = vary(0.093),
      width = (aspect * (1 + vary(0.18))) / hypot(1, roll)
    const tint = pigment + vary(0.153),
      teeth = 9 + Math.floor(rand() * 7)
    const ribAngle = 0.86 + vary(0.25),
      folded = 0.21 + vary(0.13)
    const pitch = vary(0.78) - 0.05
    const petiole = length * (0.07 + 0.12 * rand())
    const a = { x: p.x + petiole * cos(angle), y: p.y + petiole * sin(angle), z: p.z + 0.002 }
    const b = { x: a.x + length * cos(angle), y: a.y + length * sin(angle), z: a.z + length * pitch }
    stem(p, a, 0.00165)
    ribbon(a, b, length * (width * 1.4 + abs(curl)), (t, w) => {
      const u = w - curl * 4 * t * (1 - t)
      const edge =
        kind === 1
          ? 0.105 * sin(12 * PI * t + Math.sign(u)) + 0.045 * cos(24 * PI * t)
          : 0.026 * sin((teeth * t + 0.37 * u) * 2 * PI)
      const wide =
        width *
        sin(PI * t) ** (kind === 2 ? 0.97 : 0.74) *
        (1 + edge + (kind === 1 ? 0.44 : -0.48) * (t - 0.5))
      if (abs(u) > wide) return
      const side = Math.sign(u),
        lateral = abs(u) / wide
      const mid = Math.exp(-abs(u) * 58) * (1 - t * 0.67)
      // Lateral veins alternate along the midrib and curve into the edge.
      // Vary both their spacing and exit angle along a single blade.
      const arc = 0.018 * sin(t * 13 + angle) + 0.008 * cos(24 * t - 7 * angle)
      const phase =
        (t - ribAngle * abs(u) - 0.65 * u * u + arc * (0.36 + lateral) + 0.016 * side) *
        PI *
        (7.7 + 1.52 * bend)
      const rib = Math.exp(-4 * abs(sin(phase))) * (1 - 0.83 * lateral)
      const cell = sin(127 * u + 23 * t) * cos(44 * u - 109 * t)
      const grain = sin(651 * t + 113 * u) * cos(136 * t - 272 * u)
      const vein = (0.082 * cos(phase * 2) + 0.044 * cell + 0.021 * grain) * sin(PI * t)
      const lift = roll + twist * (t - 0.5)
      const slope = bend * (1 - 2 * t) + twist * u - 0.09 * sin(PI * t) + vein
      const fold = lift + side * (folded + 0.23 * lateral - 0.34 * mid - ribAngle * vein)
      const h = bend * t * (1 - t) + u * lift + abs(u) * (folded + 0.115 * lateral)
      const b =
        tint +
        0.256 * mid +
        0.097 * rib +
        0.047 * cell +
        0.034 * grain +
        0.12 * lateral ** 6 +
        0.13 * (t - 0.5) -
        0.033 * side +
        0.03 * sin(15 * t + 31 * u) * cos(21 * u + 26 * t) +
        0.016 * cos(phase * 2) +
        0.021 * sin(44 * u + 21 * t + angle)
      return [h, slope, fold, b, u / wide]
    })
  }
  // Centre leader and alternating side shoots. Their tips are kept away
  // from adjacent tiles. Leave openings for sky and lower branches.
  const lean = vary(0.13)
  const main = (t) => ({
    x: 0.5 + lean * t + 0.041 * (sin(5 * t + phase) - sin(phase)),
    y: t * 0.82,
    z: 0.037 * sin(phase + 4 * t),
  })
  for (let i = 0; i < 10; i++) stem(main(i / 10), main((i + 1) / 10), mix(0.008, 0.0024, i / 10))
  const n = [7, 6, 9, 6][kind]
  for (let i = 0; i < n; i++) {
    const side = (i + variant) % 2 === 0 ? 1 : -1
    const t = 0.098 + (0.78 * i) / n + vary(0.028)
    const a = main(t)
    const end = side > 0 ? 0.839 + vary(0.035) : 0.161 + vary(0.035)
    const reach = (end - a.x) * (1 - 0.58 * t * t) * (0.91 + vary(0.11))
    const climb = min(0.827 - a.y, (0.16 + rand() * 0.191) * (1.05 - 0.32 * t))
    const rise = vary(0.09)
    const shoot = (u) => ({ x: a.x + reach * u, y: a.y + climb * u - 0.12 * u * (1 - u), z: a.z + u * rise })
    const pairs = kind === 1 || kind === 3 ? 3 : 4
    for (let j = 1; j <= pairs; j++) {
      const u = j / pairs
      stem(shoot(u - 1 / pairs), shoot(u), 0.0039 - 0.0019 * u)
      for (const sign of [-1, 1]) {
        const q = u - (0.12 + vary(0.074))
        const angle = Math.atan2(climb + 0.12 * (2 * q - 1), reach) + sign * (1.09 - 0.29 * u + vary(0.34))
        leaf(shoot(q), angle, blade * (1.11 + vary(0.23) - 0.14 * u))
      }
    }
    const angle = Math.atan2(climb + 0.12, reach)
    leaf(shoot(1), angle + vary(0.31), blade * (0.98 + vary(0.09)))
  }
  for (let i = 0; i < 7; i++)
    leaf(main(0.42 + 0.078 * i), PI * 0.5 + (i % 2 ? 1 : -1) * (0.92 + vary(0.25)), blade * (1 + vary(0.19)))
  leaf(main(1), PI * 0.5 + vary(0.21), blade)
  // Integrate occlusion inside the branchlet; the sun pass supplies the
  // longer shadows from nearby branches and the surrounding buildings.
  const taps = Array.from({ length: 18 }, (_, k) => {
    const r = (3 + k * 1.42) * samples,
      theta = k * 2.4
    return [Math.round(cos(theta) * r), Math.round(sin(theta) * r), r / tile]
  })
  for (let j = 0; j < tile; j++)
    for (let i = 0; i < tile; i++) {
      const here = depth[j * tile + i]
      if (here === -Infinity) continue
      let blocked = 0
      for (const [dx, dy, r] of taps) {
        const u = i + dx,
          v = j + dy
        if (u < 0 || u >= tile || v < 0 || v >= tile) continue
        const dz = depth[u + v * tile] - here
        if (dz > r * 0.28) blocked += unit(dz / r - 0.28)
      }
      const k = (j * tile + i) * 3 + 2
      if (surface[k] > 35) surface[k] = max(50, surface[k] * (1.04 - (0.79 * blocked) / taps.length))
    }
  for (let j = 0; j < span; j++)
    for (let i = 0; i < span; i++) {
      let x = 0,
        y = 0,
        tint = 0,
        a = 0
      for (let v = 0; v < samples; v++)
        for (let u = 0; u < samples; u++) {
          const p = (j * samples + v) * tile + i * samples + u
          if (depth[p] === -Infinity) continue
          x += surface[3 * p]
          y += surface[3 * p + 1]
          tint += surface[3 * p + 2]
          a += 255
        }
      const k = offset(i, j),
        total = samples * samples
      pixels[k] = Math.round(x / total)
      pixels[k + 1] = Math.round(y / total)
      pixels[k + 2] = Math.round(tint / total)
      pixels[k + 3] = Math.round(a / total)
    }
  return (count / (tile * tile)).toFixed(3)
}
for (let row = 0; row < 4; row++)
  console.log(
    ['ash', 'oak', 'willow', 'poplar'][row],
    [0, 1, 2, 3].map((i) => grow(row, i)),
  )

// Lossless data texture. No colour-profile conversion or runtime canvas.
function word(x) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(x)
  return bytes
}
function chunk(name, data) {
  const payload = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([word(data.length), payload, word(crc32(payload))])
}

async function writeField(file, width, height, data) {
  const header = Buffer.concat([word(width), word(height), Buffer.from([8, 6, 0, 0, 0])])
  for (let j = 0; j < height; j++) {
    const line = j * (width * 4 + 1)
    data[line] = 1
    for (let i = line + width * 4; i > line + 4; i--) data[i] -= data[i - 4]
  }
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
  await writeFile(new URL('../public/game/real/' + file, import.meta.url), png)
}

await writeField('branchlets-v1.png', size, size, pixels)
await writeField('leaf-frames-v1.png', size, size, frames)

// Near leaves have real folded surfaces. Bake only the finer relief, not
// their curvature. Four variants share the same UV space along the midrib.
// RG = tangent normal.xy, B = vein density, A = cuticle roughness.
const width = 256,
  height = 512
const veins = Buffer.alloc((1 + 4 * width) * height)
function relief(u, t, k) {
  const x = 2 * u - 1
  const w = abs(x)
  const phase =
    PI *
    (t * (6.6 + 0.86 * k) +
      0.09 * sin(t * 18 + k) +
      0.09 * Math.sign(x) -
      w * (0.95 + 0.51 * t + 0.14 * k) -
      0.39 * w * w)
  const mid = Math.exp(-((x / (0.043 - 0.023 * t)) ** 2)) * (1 - 0.66 * t)
  const rib = Math.exp(-19 * sin(phase) ** 2) * (1 - 0.76 * w)
  const cells = sin(84 * x + 64 * t) * cos(47 * x - 134 * t + k)
  const network = sin(188 * t + 75 * x + 3 * cells) * cos(184 * x - 58 * t)
  const fade = sin(PI * unit(t)) ** 0.46
  const h =
    0.0055 * mid +
    fade *
      (0.00168 * rib -
        0.00142 * cos(phase * 2) +
        0.00022 * cells +
        0.000097 * network +
        0.0012 * sin(x * 18 - t * 21 + 3 * k))
  return [
    h,
    0.72 * mid + 0.39 * rib + 0.075 * cells + 0.03 * network + 0.11,
    0.396 + 0.24 * mid + 0.103 * rib + 0.034 * cells + 0.039 * k + 0.08 * w * w,
  ]
}
for (let j = 0; j < height; j++) {
  for (let i = 0; i < width; i++) {
    const k = (i >> 7) + (j >> 8) * 2
    const u = ((i % 128) + 0.5) / 128,
      t = ((j % 256) + 0.5) / 256
    const [, density, roughness] = relief(u, t, k)
    const x = (relief(u - 1 / 128, t, k)[0] - relief(u + 1 / 128, t, k)[0]) * 128
    const y = (relief(u, t - 1 / 256, k)[0] - relief(u, t + 1 / 256, k)[0]) * 128
    const a = (height - 1 - j) * (4 * width + 1) + 1 + i * 4
    const scale = 127 / hypot(x, y, 1)
    veins[a] = Math.round(128 + x * scale)
    veins[a + 1] = Math.round(128 + y * scale)
    veins[a + 2] = Math.round(255 * unit(density))
    veins[a + 3] = Math.round(255 * unit(roughness))
  }
}
await writeField('leaf-veins-v1.png', width, height, veins)
