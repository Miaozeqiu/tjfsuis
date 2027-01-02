// Compare complete local builds using the same arena origin and game files.
// Always create a new private room. Do not connect to a remote match service.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { trackTargets } from './track-render-targets.mjs'

const site = new URL('http://127.0.0.1:5276')
const [candidate, baseline] = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
const mobile = !process.argv.includes('--desktop')
const viewport = process.argv.find(arg => arg.startsWith('--viewport='))?.slice('--viewport='.length)
  ?? (mobile ? '874x402' : '1920x1080')
const dpr = Number(process.argv.find(arg => arg.startsWith('--dpr='))?.slice('--dpr='.length)
  ?? (mobile ? 1.5 : 1))
if (!/^[1-9]\d{2,3}x[1-9]\d{2,3}$/.test(viewport)) throw Error('Expected --viewport=WIDTHxHEIGHT')
if (!(dpr > 0 && dpr <= 4)) throw Error('Expected --dpr in (0, 4]')
const [width, height] = viewport.split('x').map(Number)
const uncapped = process.argv.includes('--uncapped')
const targets = process.argv.includes('--targets')
const admissionOnly = process.argv.includes('--admission-only')
const reverse = process.argv.includes('--reverse')
const patrol = process.argv.includes('--patrol')
const turn = process.argv.includes('--turn')
const gpuQueue = process.argv.includes('--gpu-queue')
if (admissionOnly && (turn || gpuQueue)) throw Error('Choose admission or in-game measurements')
if (turn && patrol) throw Error('Choose either a circular route or a four-way patrol')
const matched = process.argv.includes('--same-profile')
const profile = process.argv.find(arg => arg.startsWith('--profile='))?.slice('--profile='.length)
if (profile && (mobile || !['quality', 'balanced', 'speed'].includes(profile)))
  throw Error('Choose --desktop with a known graphics profile')
const url = new URL('/game/3d?map=binhai&scene=real&mode=cs2', site)
const visits = baseline ? ['baseline', 'candidate', 'candidate', 'baseline', 'baseline', 'candidate']
  : ['candidate', 'candidate']
if (reverse) visits.reverse()
const dirs = { candidate: resolve(candidate || 'dist'), baseline: resolve(baseline || 'dist') }

for (const [round, build] of visits.entries()) {
  // Reverse each pair on the moving route to balance warm caches.
  for (const walking of admissionOnly ? [false] : [false, true]) {
    const variant = walking && baseline ? visits[round ^ 1] : build
    const setting = variant === 'candidate' || matched ? profile : undefined
    const result = await visit(dirs[variant], walking, setting)
    console.log(
      JSON.stringify({
        build: variant,
        round,
        mobile,
        viewport,
        dpr,
        walking,
        ...(reverse && { reverse }),
        ...(uncapped && { uncapped }),
        ...(patrol && walking && { patrol }),
        ...(turn && { turn: walking ? 'circle' : 'pivot' }),
        profile: setting,
        ...result,
      }),
    )
  }
}

async function visit(dir, walking, setting) {
  // Serve the document over loopback. An intercepted HTML response may
  // have a different address space from the WebSocket in Chromium.
  const server = await preview({
    build: { outDir: dir },
    preview: {
      host: site.hostname, port: Number(site.port), strictPort: true, open: false,
      headers: { 'Content-Security-Policy': "connect-src 'self' blob: data: ws://127.0.0.1:3003" },
    },
  })
  let browser
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
      args: [
        ...(process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : []),
        ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
      ],
    })
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr, hasTouch: mobile, isMobile: mobile,
      locale: 'zh-CN', serviceWorkers: 'block',
    })
    if (setting) await page.addInitScript(value => localStorage.setItem('campus.real.graphics', value), setting)
    if (targets) await page.addInitScript(trackTargets)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text().slice(0, 170)) })
    const press = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click()
    const menu = () => mobile ? press('.menu-toggle') : page.keyboard.press('Escape')
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
    if (admissionOnly) await page.evaluate(traceAdmission)
    await menu()
    await press('.online-link')
    await page.getByLabel('好友房机器人数量').selectOption({ label: '23 个' })
    await page.evaluate(() => {
      const marks = window.roomJoin = { last: 0, max: 0 }
      document.querySelector('.options .create').addEventListener('click', () => {
        marks.last = marks.start = performance.now()
      }, { capture: true, once: true })
      const tick = t => {
        if (!window.roomJoin) return
        // Use a timestamp from the page. Polling a Playwright locator
        // can turn a 1 s wait into 1.3 s depending on the polling phase.
        if (marks.start && !marks.admitted && document.querySelector('.population')?.textContent.includes('24 / 24'))
          marks.admitted = performance.now()
        if (marks.start && t > marks.last) {
          marks.max = Math.max(marks.max, t - marks.last)
          marks.last = t
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await press('.options .create')
    await page.locator('.population').filter({ hasText: '24 / 24' }).waitFor({ timeout: 60000 })
    await page.waitForFunction(() => !!window.roomJoin.admitted, undefined, { timeout: 60000 })
    const admissionMs = await page.evaluate(async () => {
      const { admitted, start } = window.roomJoin
      await new Promise(resolve => setTimeout(resolve, Math.max(0, 1800 - (performance.now() - admitted))))
      return Math.round(admitted - start)
    })
    if (walking && !patrol && !turn) await page.keyboard.down('w')
    const result = admissionOnly
      ? await page.evaluate(() => window.admission())
      : await page.locator('canvas.viewport').evaluate(measure, { walking, patrol, turn, gpuQueue })
    if (walking && !patrol && !turn) await page.keyboard.up('w')
    await menu()
    await press('.room-panel .leave')
    await page.locator('.room-bar').waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
    if (admissionOnly) assert(result.receivedMs >= 0)
    else assert(!result.lost && result.observedMs >= 15990 && result.live.frames > 1)
    return { admissionMs, ...result }
  } finally {
    await browser?.close()
    await server.close()
  }
}

// Diagnostic visits use their own browser. Do not instrument program
// completion, file decoding or WebSockets during gameplay measurements.
function traceAdmission() {
  const begin = performance.now()
  const events = {}
  const mark = key => { events[key] = performance.now() }
  window.WebSocket = new Proxy(window.WebSocket, {
    construct(target, args) {
      mark('connectMs')
      const ws = Reflect.construct(target, args)
      ws.addEventListener('open', () => mark('openMs'), { once: true })
      ws.addEventListener('message', () => mark('receivedMs'), { once: true })
      return ws
    },
  })
  const proto = WebGL2RenderingContext.prototype
  const link = proto.linkProgram, status = proto.getProgramParameter
  const programs = new Map()
  let checks = 0
  proto.linkProgram = function (program) {
    if (!programs.size) mark('linkMs')
    programs.set(program, { queued: performance.now() })
    return link.call(this, program)
  }
  proto.getProgramParameter = function (program, query) {
    const ready = status.call(this, program, query)
    if (programs.has(program) && query === 0x91b1) { // COMPLETION_STATUS_KHR
      checks++
      if (ready) {
        mark('linkedMs')
        programs.get(program).linked = events.linkedMs
      }
    }
    return ready
  }
  window.admission = () => {
    const { start, max } = window.roomJoin
    delete window.roomJoin
    const offset = t => Math.round(t - start)
    const assets = performance.getEntriesByType('resource')
      .filter(r => r.startTime >= begin && /\.(js|bin|wasm|webp)($|[?])/.test(r.name))
    return {
      joinMs: +max.toFixed(1), menuMs: -offset(begin), links: programs.size, checks,
      completion: Array.from(programs.values(), p => [offset(p.queued), p.linked ? offset(p.linked) : null]),
      ...Object.fromEntries(Object.entries(events).map(([k, t]) => [k, offset(t)])),
      assetCount: assets.length,
      lastAssetMs: assets.length ? Math.max(...assets.map(r => offset(r.responseEnd))) : undefined,
    }
  }
}

async function measure(canvas, { walking, patrol, turn, gpuQueue }) {
  const joinMs = +window.roomJoin.max.toFixed(1)
  delete window.roomJoin
  const gl = canvas.getContext('webgl2')
  const clear = gl.clear, times = [], active = [], start = performance.now()
  let queued = false, dead = false, respawns = 0, first, shaderLinks = 0
  const link = gl.linkProgram
  gl.linkProgram = function (program) {
    shaderLinks++
    return link.call(this, program)
  }
  const passes = {}
  // Diagnostic only. Sample after the render callback has submitted all
  // passes. Poll once per RAF without a wait or a gl.finish(). This is a
  // completion observation including polling granularity, not display lag.
  function observeQueue() {
    let frames = 0, last = -Infinity, token, failed = false, stopped = false
    const pending = [], samples = []
    function poll() {
      const now = performance.now()
      while (pending.length) {
        const { fence, at, id } = pending[0]
        const status = gl.clientWaitSync(fence, 0, 0)
        if (status === gl.TIMEOUT_EXPIRED) break
        pending.shift()
        gl.deleteSync(fence)
        if (status === gl.WAIT_FAILED) failed = true
        else if (!dead) samples.push([now - at, frames - id])
      }
      token = requestAnimationFrame(poll)
    }
    poll()
    return {
      mark() {
        const id = ++frames
        const at = performance.now()
        if (at - start < 350 || at - last < 42 || dead) return
        last = at
        queueMicrotask(() => {
          if (stopped) return
          const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          if (fence) pending.push({ fence, at, id })
          else failed = true
        })
      },
      result() {
        if (failed || !samples.length) throw Error('Missing GPU completion samples')
        function summary(axis) {
          const values = samples.map(sample => sample[axis]).sort((a, b) => a - b)
          const pct = q => +values[Math.ceil(q * values.length) - 1].toFixed(1)
          return { p50: pct(.5), p95: pct(.95), p99: pct(.99), max: pct(1) }
        }
        return { samples: samples.length, pending: pending.length, ms: summary(0), newerFrames: summary(1) }
      },
      dispose() {
        stopped = true
        cancelAnimationFrame(token)
        for (const { fence } of pending) gl.deleteSync(fence)
      },
    }
  }
  const queue = gpuQueue ? observeQueue() : undefined
  // Count active play separately. A finished defeat report can keep its
  // last black frame until respawn. That gap is not a missed draw in play.
  let liveFrames = 0,
    moving = false,
    lastKey
  const motion = []
  // Death and spawn clear the held keys. Re-apply the movement command
  // on a short loop and independently verify speed on the visible HUD.
  const send = (key, type) =>
    window.dispatchEvent(
      new KeyboardEvent(type, {
        key,
        code: key === 'ArrowRight' ? key : 'Key' + key.toUpperCase(),
        bubbles: true,
        cancelable: true,
      }),
    )
  const walk = () => {
    if (turn) {
      send('ArrowRight', 'keydown')
      if (walking) send('w', 'keydown')
      return
    }
    const key = 'wdsa'[Math.floor((performance.now() - start) / 1550) % 4]
    if (lastKey && lastKey !== key) send(lastKey, 'keyup')
    send(key, 'keydown')
    lastKey = key
  }
  const replay = turn || (patrol && walking)
  const timer = replay ? setInterval(walk, 200) : undefined
  if (replay) walk()
  let speed = document.querySelector('.match .velocity .speed')
  // Count each animation frame once, including hands-only presentation.
  // A moving world can be followed by a native foreground. A lone native
  // pass may instead be the foreground composited on a stationary world.
  gl.clear = function (bits) {
    if (!queued && (bits & this.COLOR_BUFFER_BIT)) {
      queued = true
      queue?.mark()
      requestAnimationFrame(t => {
        queued = false
        const target = first
        first = undefined
        if (t - start < 250) return
        if (target) passes[target] = (passes[target] || 0) + 1
        times.push(t)
        const down = !!document.querySelector('.defeat')
        if (!speed?.isConnected) speed = document.querySelector('.match .velocity .speed')
        const underway = !down && Number(speed?.textContent) > 10
        if (moving && underway && times.length > 1) motion.push(t - times.at(-2))
        moving = underway
        if (!down) {
          liveFrames++
          if (!dead && times.length > 1) active.push(t - times.at(-2))
        }
        if (dead && !down) respawns++
        dead = down
      })
    }
    if (this.campusTarget && !first && (bits & this.COLOR_BUFFER_BIT)) first = this.campusTarget()
    return clear.call(this, bits)
  }
  try {
    await new Promise(resolve => setTimeout(resolve, 16250))
    const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
    const ms = times.at(-1) - times[0]
    active.sort((a, b) => a - b)
    const activeMs = active.reduce((sum, dt) => sum + dt, 0)
    const movingMs = motion.reduce((sum, dt) => sum + dt, 0)
    motion.sort((a, b) => a - b)
    if (!activeMs || gl.isContextLost()) throw Error('No live frames in the room')
    return {
      canvas: [canvas.width, canvas.height], frames: times.length, ms: Math.round(ms),
      observedMs: Math.round(performance.now() - start - 250),
      ...(gl.campusTarget && { firstPass: passes }),
      ...(queue && { gpuQueue: queue.result() }),
      motion: {
        intervals: motion.length, ms: Math.round(movingMs),
        fps: movingMs ? +(1000 * motion.length / movingMs).toFixed(1) : null,
        p95: motion.length ? +motion[Math.ceil(.95 * motion.length) - 1].toFixed(1) : null,
      },
      fps: +(1000 * intervals.length / ms).toFixed(1),
      p95: +intervals[Math.ceil(0.95 * intervals.length) - 1].toFixed(1),
      p99: +intervals[Math.ceil(0.99 * intervals.length) - 1].toFixed(1),
      max: +intervals.at(-1).toFixed(1), slowFrames: intervals.filter(t => t > 34).length,
      live: {
        frames: liveFrames, ms: Math.round(activeMs), fps: +(1000 * active.length / activeMs).toFixed(1),
        p95: +active[Math.ceil(0.95 * active.length) - 1].toFixed(1),
        p99: +active[Math.ceil(0.99 * active.length) - 1].toFixed(1), max: +active.at(-1).toFixed(1),
        slowFrames: active.filter(t => t > 34).length,
      },
      joinMs, respawns, shaderLinks, lost: gl.isContextLost(),
    }
  } finally {
    queue?.dispose()
    clearInterval(timer)
    if (turn) {
      send('ArrowRight', 'keyup')
      if (walking) send('w', 'keyup')
    }
    if (lastKey) send(lastKey, 'keyup')
    gl.clear = clear
    gl.linkProgram = link
  }
}
