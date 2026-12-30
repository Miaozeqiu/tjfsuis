// Use a production build so hot reloading and live transforms don't enter
// the measurement. Compare runs on one machine, not against a CI threshold.
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

const wideTurn = process.argv.includes('--wide-turn')
const [outDir, scale, reference, viewport = '1152x768'] = process.argv.slice(2).filter(arg => arg !== '--wide-turn')
const dpr = Number(scale ?? 2)
if (!(dpr > 0 && dpr <= 4)) throw Error('Expected a display scale in (0, 4]')
if (!/^[1-9]\d{2,3}x[1-9]\d{2,3}$/.test(viewport)) throw Error('Expected viewport WIDTHxHEIGHT')
const [width, height] = viewport.split('x').map(Number)
// Optional third argument: an older build. Interleave both directions
// per location so that background GPU load affects both versions.
const serve = dir => preview({
  build: { outDir: resolve(dir) },
  preview: { host: '127.0.0.1', port: 0, open: false },
})
const candidate = await serve(outDir || 'dist')
let browser, baseline
try {
  if (reference) baseline = await serve(reference)
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
  })
  const sites = wideTurn ? [['映清湖', 'avenue'], ['学府路南门', 'avenue']] : [
    ['映清湖', 'avenue'],
    ['映清湖'],
    ['篮球场'],
    ['学府路南门'],
    ['图书馆', 'near'],
  ]
  if (baseline && !wideTurn) sites.push(
    ['阅新广场'],
    ['一号教学楼', 'sideSeats'],
    ['8 号宿舍', 'room'],
    ['阅新广场', undefined, 'cs2'],
    ['映清湖', undefined, 'cs2'],
    ['学府路南门', undefined, 'cs2'],
    ['学府路南门', 'avenue'],
    ['主楼', 'forecourt'],
  )
  for (const [at, view, mode = view ? 'orbit' : 'walk'] of sites) {
    const order = baseline ? [baseline, candidate, candidate, baseline] : [candidate]
    for (const [round, vite] of order.entries()) {
      const result = await sample(vite, at, view, mode)
      const pair = baseline ? { build: vite === baseline ? 'baseline' : 'candidate', round } : {}
      console.log(JSON.stringify({ at, mode, view, viewport, dpr, wideTurn, ...pair, ...result }))
    }
  }

  async function sample(vite, at, view, mode) {
    const orbit = mode === 'orbit'
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      locale: 'zh-CN',
      reducedMotion: 'no-preference',
      serviceWorkers: 'block',
    })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || /Shader Error|WebGL: INVALID/.test(message.text()))
        errors.push(message.text().slice(0, 220))
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    try {
      const url = new URL('/game/3d?map=binhai&scene=real', vite.resolvedUrls.local[0])
      url.searchParams.set('at', at)
      url.searchParams.set('mode', mode)
      if (view) url.searchParams.set('view', view)
      const started = performance.now()
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      const ready = mode === 'cs2'
        ? '.tour.strafe:not(:has(.loading)) .match .belt'
        : '.tour.real:not(:has(.loading)) strong[title="' + at + '"]'
      await page.locator(ready).waitFor({ timeout: 90000 })
      const readyMs = Math.round(performance.now() - started)
      await page.waitForTimeout(750)
      // Start before the first input. Otherwise a long first link can fall
      // inside the frame-rate warmup and disappear from the report.
      await page.locator('canvas.viewport').evaluate((canvas) => {
        const gl = canvas.getContext('webgl2')
        const link = gl.linkProgram
        let links = 0
        gl.linkProgram = function (program) {
          links++
          return link.call(this, program)
        }
        canvas.finishLinks = () => {
          gl.linkProgram = link
          return links
        }
      })
      if (orbit) {
        // Start above the minimum elevation of older orbit controllers.
        await page.mouse.move(540, 388)
        await page.mouse.down()
        await page.mouse.move(540, 436)
      } else await page.keyboard.down('w')
      const results = await page.locator('canvas.viewport').evaluate(async (canvas, { orbit, wideTurn }) => {
        // Count animation frames with an actual colour draw on the campus
        // context. Several HDR, mirror or shadow clears still count as one.
        const gl = canvas.getContext('webgl2')
        const clear = gl.clear
        const frames = []
        let queued = false,
          done = false
        const start = performance.now()
        gl.clear = function (bits) {
          if (!queued && bits & this.COLOR_BUFFER_BIT) {
            queued = true
            requestAnimationFrame((t) => {
              queued = false
              if (!done && t - start >= 250) frames.push(t)
            })
          }
          return clear.call(this, bits)
        }
        // A short pan stays inside the first stand of trees. Sweep the
        // whole avenue twice to expose first-use stalls on both sides.
        const sweep = wideTurn ? 305 : 28
        const period = wideTurn ? 4150 / Math.PI : 710
        const duration = wideTurn ? 16600 : 4300
        const turn = (t) => {
          if (done) return
          canvas.dispatchEvent(
            new PointerEvent('pointermove', {
              bubbles: true,
              pointerId: 1,
              pointerType: 'mouse',
              buttons: 1,
              clientY: 436,
              clientX: 540 + sweep * Math.sin((t - start) / period),
            }),
          )
          requestAnimationFrame(turn)
        }
        if (orbit) requestAnimationFrame(turn)
        await new Promise((resolve) => setTimeout(resolve, 250 + duration))
        done = true
        gl.clear = clear
        if (gl.isContextLost() || frames.length < 3 || frames.at(-1) - frames[0] < duration - 1100)
          throw Error('No continuous WebGL draws at this location')
        const dt = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b)
        const percentile = (p) => Number(dt[Math.ceil(dt.length * p) - 1].toFixed(1))
        return {
          canvas: [canvas.width, canvas.height],
          frames: frames.length,
          fps: Number(((1000 * dt.length) / (frames.at(-1) - frames[0])).toFixed(1)),
          medianMs: percentile(0.5),
          p95Ms: percentile(0.95),
          p99Ms: percentile(0.99),
          slowFrames: dt.filter(ms => ms > 34).length,
          maxMs: percentile(1),
          shaderLinks: canvas.finishLinks(),
        }
      }, { orbit, wideTurn })
      if (errors.length) throw Error(errors.join('\n'))
      return { readyMs, ...results }
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await baseline?.close()
  await candidate.close()
}
