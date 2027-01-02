// Paired readbacks of the final canvas, including reused backgrounds.
// Keep only one pair in memory. These frames must never enter GPU timings.
import sharp from 'sharp'
import { deepStrictEqual } from 'node:assert'

const width = 1920, height = 1080
const tileWidth = 96, tileHeight = 72
async function decode(png, w = width, h = height) {
  const image = sharp(Buffer.from(png.split(',')[1], 'base64')).removeAlpha()
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
  deepStrictEqual([info.width, info.height, info.channels], [w, h, 3])
  return data
}

async function difference(before, after) {
  if (before === after) return { mean: 0, local: 0, changed: 0, peak: 0, over5: 0 }
  const [x, y] = await Promise.all([decode(before), decode(after)])
  const tiles = new Uint32Array(width / tileWidth * (height / tileHeight))
  let sum = 0, changed = 0, peak = 0, over5 = 0
  for (let i = 0, pixel = 0; i < x.length; i += 3, pixel++) {
    const r = Math.abs(x[i] - y[i]), g = Math.abs(x[i+1] - y[i+1]), b = Math.abs(x[i+2] - y[i+2])
    const delta = Math.max(r, g, b)
    if (!delta) continue
    changed++
    if (delta > 5) over5++
    peak = Math.max(delta, peak)
    sum += r + g + b
    const tile = Math.floor(pixel / (tileHeight * width)) * (width / tileWidth) + Math.floor(pixel % width / tileWidth)
    tiles[tile] += r + g + b
  }
  return { mean: sum / x.length, local: Math.max(...tiles) / (tileWidth * tileHeight * 3), changed, peak, over5 }
}

async function luma(png, size) {
  const rgb = await decode(png, size.width, size.height)
  const y = new Float32Array(size.width * size.height)
  for (let p = 0, i = 0; p < y.length; p++, i += 3)
    y[p] = .2126 * rgb[i] + .7152 * rgb[i + 1] + .0722 * rgb[i + 2]
  return y
}

// Compare changes at the same screen pixel, including edges that just
// disappeared. Restart the history on every route, including camera cuts.
function edgeMeter(size) {
  const { width, height } = size
  let previous
  return async (reference, candidate) => {
    deepStrictEqual(reference.target, [width, height, 4], 'Expected a native 4x campus draw on every frame')
    const [a, b] = await Promise.all([luma(reference.png, size), luma(candidate.png, size)])
    const mask = new Uint8Array(a.length)
    let edges = 0, transitions = 0, spatial = 0, temporal = 0
    for (let y = 1; y < height - 1; y++) {
      for (let p = y * width + 1; p < (y + 1) * width - 1; p++) {
        const lo = Math.min(a[p], a[p - 1], a[p + 1], a[p - width], a[p + width])
        const hi = Math.max(a[p], a[p - 1], a[p + 1], a[p - width], a[p + width])
        if (hi - lo >= 40) {
          mask[p] = 1
          edges++
          spatial += Math.abs(b[p] - a[p])
        }
        if (previous && (mask[p] || previous.mask[p])) {
          transitions++
          temporal += Math.abs((b[p] - previous.b[p]) - (a[p] - previous.a[p]))
        }
      }
    }
    if (!edges) throw Error('No reference edges in the campus frame')
    previous = { mask, a, b }
    return { edges, spatial: spatial / edges, temporal: transitions ? temporal / transitions : null }
  }
}

export function edgeAverages(frames) {
  const pairs = frames.filter(f => f.temporal !== null)
  return {
    frames: frames.length, pairs: pairs.length,
    spatial: frames.reduce((sum, f) => sum + f.spatial, 0) / frames.length,
    temporal: pairs.reduce((sum, f) => sum + f.temporal, 0) / pairs.length,
  }
}

export async function compareMotion(pages, at, turnBack, auditAA = false) {
  // On a Retina viewport the game's pixel budget can cap the canvas
  // below twice the CSS width. Test the actual output grid on both tabs.
  const size = auditAA ? await pages[0].evaluate(() => {
    const { width, height } = document.querySelector('canvas')
    return { width, height }
  }) : { width, height }
  const measure = auditAA ? edgeMeter(size) : undefined
  for (const page of pages) await page.evaluate(name => window.beginRoute([name, true]), at)
  const frames = []
  let first, targets, previous, targetChanges = 0, still = 0
  // Releasing W does not stop the camera immediately. Include the coast
  // and four consecutive poses at rest before declaring the view settled.
  for (let i = 0; i < 180; i++) {
    const action = i === 60 ? 'release' : turnBack && i === 30 ? 'reverse' : 'continue'
    const [a, b] = await Promise.all(pages.map(p => p.evaluate(flag => window.captureLayer(flag), action)))
    deepStrictEqual(a.pose, b.pose, 'Unequal poses at ' + at + ', frame ' + i)
    if (JSON.stringify(a.targets) !== JSON.stringify(b.targets)) targetChanges++
    still = i >= 60 && a.pose.every((v, k) => v === previous[k]) ? still + 1 : 0
    previous = a.pose
    first ??= a.pose
    if (i === 59) {
      if (Math.hypot(a.pose[0] - first[0], a.pose[2] - first[2]) <= .1) throw Error('No movement at ' + at)
      targets = [a.targets, b.targets]
    }
    if (measure) {
      if (i < 60) frames.push({ i, ...await measure(a, b) })
      if (still >= 4 && i >= 64) return { ...size, targets, frames, average: edgeAverages(frames) }
      continue
    }
    frames.push({ i, still, ...await difference(a.png, b.png) })
    if (still >= 4 && i >= 64) return { width, height, targets, targetChanges, frames }
  }
  throw Error('Camera did not stop at ' + at)
}
