// Survey the Binhai planting sites before baking the sky and canopy.
// Measure the real Canvas paths even when a previous survey exists.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dest = new URL('../../src/real3d/plantingPlan.json', import.meta.url)
const server = await createServer({
  root, base: '/', server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null }, logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' })
  await page.route('**/__plant', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body/>' }))
  await page.goto(new URL('/__plant', server.resolvedUrls.local[0]).href)
  const layers = await page.evaluate(async () => {
    const { prepareCampus } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { plotKey } = await import('/src/real3d/plantingPlan.ts')
    const requests = new AbortController()
    const photo = await loadScene(false, undefined, undefined, requests)
    const fields = new Map()
    photo.windows.plantingPlan = () => (layer, x, z, measure) => {
      const result = measure(), key = plotKey(x, z)
      if (!fields.has(layer)) fields.set(layer, new Map())
      const values = fields.get(layer)
      if (values.has(key) && result !== values.get(key)) throw Error('Conflicting plot ' + [layer, x, z])
      values.set(key, result)
      return result
    }
    const { world } = await prepareCampus(undefined, photo, requests.signal, () => {})
    world.dispose()
    requests.abort()
    return [...fields].map(([name, points]) => [name, [...points]])
  })
  const plan = {}
  let count = 0
  for (const [name, points] of layers) {
    const data = []
    let previous = 0
    for (const [key, result] of points.sort(([a], [b]) => a - b)) {
      let delta = (key - previous) * 2 + Number(result)
      if (!Number.isSafeInteger(delta) || delta < 0) throw Error('Invalid plot ' + [name, key])
      while (delta >= 128) {
        data.push((delta & 127) | 128)
        delta = Math.floor(delta / 128)
      }
      data.push(delta)
      previous = key
      count++
    }
    plan[name] = Buffer.from(data).toString('base64')
  }
  if (!plan.grass || !plan.trail || !plan.bank) throw Error('Incomplete planting survey')
  const json = JSON.stringify(plan, null, 2) + '\n'
  if (process.argv.includes('--check')) {
    if (json !== await readFile(dest, 'utf8')) throw Error('Stale survey, run node scripts/campus-light/planting.mjs')
    console.log('Verified Binhai planting', { count, bytes: json.length })
  } else {
    await writeFile(dest, json)
    console.log('Recorded Binhai planting', { count, bytes: json.length })
  }
} finally {
  await browser?.close()
  await server.close()
}
