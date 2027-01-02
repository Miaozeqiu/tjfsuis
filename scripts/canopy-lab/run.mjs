// Optional local WebGPU experiment. Nothing from this folder enters the game.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const directory = process.argv.find(s => s.startsWith('--views='))?.slice(8)
if (directory === '') throw Error('Choose an output directory for --views')
const root = fileURLToPath(new URL('../../', import.meta.url))
const vite = await createServer({
  root, base: '/', cacheDir: 'node_modules/.vite-canopy-lab', logLevel: 'error',
  server: { host: '127.0.0.1', port: 5380, strictPort: false, open: false, hmr: false, watch: null },
})
let browser
try {
  await vite.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()) })
  await page.route('**/__canopy_lab', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' }))
  await page.goto(new URL('/__canopy_lab', vite.resolvedUrls.local[0]).href)
  const result = await page.evaluate(async ({ occlusion, inspect }) => {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter || adapter.info.isFallbackAdapter || (!inspect && !adapter.features.has('timestamp-query')))
      return { skipped: 'Requires hardware WebGPU and, for timings, timestamp-query' }
    const { capture } = await import('/scripts/canopy-lab/capture.mjs')
    const { benchmark } = await import('/scripts/canopy-lab/benchmark.mjs')
    const trace = await capture(occlusion)
    return benchmark(adapter, trace, inspect)
  }, { occlusion: !!directory || process.argv.includes('--occlusion'), inspect: !!directory })
  if (directory && !result.skipped) {
    await mkdir(directory, { recursive: true })
    const views = result.runs[0].coverage
    for (const [i,view] of views.entries()) {
      const prefix = String(i+1).padStart(2,'0')
      for (const name of ['campus','removed','retained']) {
        const file = join(directory, prefix + '-' + name + '.png')
        await writeFile(file, Buffer.from(view.maps.images[name],'base64'), { flag: 'wx' })
      }
      delete view.maps.images
    }
    await writeFile(join(directory,'views.json'), JSON.stringify(views,null,2) + '\n', { flag: 'wx' })
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ chromium: browser.version(), ...result }))
  } else if (result.skipped) {
    console.log(result.skipped)
  } else if (directory) {
    console.log('Saved', result.runs[0].coverage.length, 'validated occlusion views to', directory)
  } else {
    console.log('Chromium', browser.version(), result.vendor, result.architecture, result.size.join('×'))
    console.log(result.occlusion
      ? 'Opaque depth + foliage. Cached excludes pyramid construction. Rebuilt includes it. GPU ms per pose.'
      : 'Leaf depth and alpha test only. Median GPU ms per pose, including indirect dispatch.')
    console.table(result.runs.map(({ limit, coverage, samplesNs }) => {
      const mean = key => Math.round(coverage.reduce((n, c) => n + c[key], 0) / coverage.length)
      const row = { limit, input: mean('input'), useful: mean('useful'), submitted: mean('output') }
      if (result.occlusion) row.frustumOnly = Math.round(coverage.reduce((n,c) => n + c.frustum.output, 0) / coverage.length)
      for (const [mode, times] of Object.entries(samplesNs)) {
        const mid = times.length / 2
        times.sort((a,b) => a - b)
        row[mode] = +((times[mid-1] + times[mid]) / (2e6 * coverage.length)).toFixed(4)
      }
      return row
    }))
    console.log('All', result.runs[0].coverage.length, 'poses passed pixel-exact depth checks at every cluster size.')
  }
} finally {
  await browser?.close()
  await vite.close()
}
