// Bake the two authoritative walk grids and shot blockers from the game builders.
// No geometry, textures, or user files are included in the server runtime.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const output = process.argv[2]
if (!output) throw Error('Usage: node scripts/export-arena.mjs <arena.gz>')
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined })
  const chunks = [Buffer.from('BHA1')]
  for (const party of [false, true]) {
    const page = await browser.newPage()
    page.on('pageerror', error => console.error(error.message))
    await page.route('**/__arena', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body/>' }))
    await page.goto(new URL('/__arena', server.resolvedUrls.local[0]).href)
    const data = await page.evaluate(async party => {
      const { Model } = await import('/src/binhai3d/model.ts')
      const { buildAxis } = await import('/src/binhai3d/axis.ts')
      const { buildings } = await import('/src/binhai3d/campus.ts')
      const { ground } = await import('/src/binhai3d/ground.ts')
      const { garden } = await import('/src/binhai3d/park.ts')
      const { Paths } = await import('/src/binhai3d/routes.ts')
      const { surfaceHeight } = await import('/src/binhai3d/lakeside.ts')
      const photo = party ? null : await (await import('/src/real3d/index.ts')).loadScene(false)
      const model = new Model(true, photo?.windows, party)
      buildAxis(model)
      buildings(model)
      const nav = ground(model)
      const trees = garden(model, nav)
      const paths = new Paths(model, nav, party)
      const resolution = party ? 4 : 1
      const width = 425 * resolution + 1, depth = 911 * resolution + 1
      const mask = new Uint8Array(Math.ceil(width * depth / 8))
      let valid = 0
      for (let i = 0; i < width * depth; i++) {
        const x = -201 + (i % width) / resolution, z = -713 + Math.floor(i / width) / resolution
        if (party ? paths.walkable(x, z, .86) : paths.free(x, z)) {
          mask[i >> 3] |= 1 << (i & 7)
          valid++
        }
      }
      const heights = new Int16Array(426 * 912)
      for (let i = 0; i < heights.length; i++)
        heights[i] = Math.round(surfaceHeight(-201 + (i % 426), -713 + Math.floor(i / 426), !party) * 100)
      const blocks = model.obstacles.filter(b => b.h > .12 && b.w > 0 && b.d > 0)
        .map(b => [b.x, b.z, b.w, b.d, b.h, b.yaw || 0])
      if (!party) for (const [x, z] of trees) blocks.push([x, z, .28, .28, 3.4, 0])
      const base64 = a => {
        const bytes = new Uint8Array(a.buffer)
        let s = ''
        for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384))
        return btoa(s)
      }
      return { mask: base64(mask), heights: base64(heights), valid, blocks }
    }, party)
    if (data.blocks.length < 100 || data.valid < 50000 || data.blocks.flat().some(n => !Number.isFinite(n)))
      throw Error('Incomplete campus')
    const boxes = Buffer.alloc(4 + data.blocks.length * 24)
    boxes.writeUInt32LE(data.blocks.length)
    data.blocks.forEach((b, i) => b.forEach((n, j) => boxes.writeFloatLE(n, 4 + i * 24 + j * 4)))
    chunks.push(Buffer.from(data.mask, 'base64'), Buffer.from(data.heights, 'base64'), boxes)
    console.log(party ? 'party' : 'cs2', 'walkable', data.valid, 'blockers', data.blocks.length)
    await page.close()
  }
  const packed = gzipSync(Buffer.concat(chunks), { level: 9 })
  writeFileSync(output, packed)
  console.log('wrote', packed.length, 'bytes')
} finally {
  await browser?.close()
  await server.close()
}
