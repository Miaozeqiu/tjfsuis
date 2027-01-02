// Open only private rooms on the local arena. Diagnose WebGL resource
// ownership separately from timing. This instrumentation incurs overhead.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

const site = new URL('http://127.0.0.1:5276')
const args = process.argv.slice(2)
const desktop = args.includes('--desktop')
const lite = args.includes('--lite')
const useWebKit = args.includes('--webkit')
const awp = args.includes('--awp')
const cycles = Number(args.find(s => s.startsWith('--cycles='))?.split('=')[1] ?? 0)
if (desktop && lite) throw Error('Low memory mode needs a touch viewport')
if (!(Number.isInteger(cycles) && cycles >= 0)) throw Error('Expected a nonnegative integer for --cycles')
const build = resolve(args.find(s => !s.startsWith('--')) ?? 'dist')

const server = await preview({
  build: { outDir: build },
  preview: {
    host: site.hostname, port: Number(site.port), strictPort: true, open: false,
    headers: { 'Content-Security-Policy': "connect-src 'self' blob: data: ws://127.0.0.1:3003" },
  },
})
let browser
try {
  browser = useWebKit
    ? await webkit.launch({ executablePath: process.env.WEBKIT_EXECUTABLE_PATH || undefined })
    : await chromium.launch({
        executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
        args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
      })
  const page = await browser.newPage({
    viewport: desktop ? { width: 1920, height: 1080 } : { width: 874, height: 402 },
    deviceScaleFactor: desktop ? 1 : 1.5, hasTouch: !desktop, isMobile: !desktop,
    locale: 'zh-CN', serviceWorkers: 'block',
  })
  let documents = 0, sockets = 0
  const errors = []
  page.on('request', req => { if (req.resourceType() === 'document') documents++ })
  page.on('websocket', ws => {
    if (new URL(ws.url()).pathname !== '/play/v1') return
    sockets++
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('crash', () => errors.push('renderer crashed'))
  await page.addInitScript(recordObjects, awp)
  const url = new URL('/game/3d?map=binhai&scene=real&mode=cs2&at=阅新广场', site)
  if (lite) url.searchParams.set('quality', 'lite')
  const hit = sel => desktop ? page.locator(sel).click() : page.locator(sel).tap()
  const menu = () => desktop ? page.keyboard.press('Escape') : hit('.menu-toggle')
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  const hud = page.locator('.match .open-library')
  await hud.waitFor({ timeout: 90000 })
  const sample = async (round, phase) => {
    const state = await page.evaluate(() => window.snapshot())
    console.log(JSON.stringify({ round, phase, documents, sockets, ...state }))
    assert.equal(documents, 1, 'Unexpected page reload')
    assert.equal(sockets, round, 'Unexpected reconnect or wrong arena')
    assert.equal(state.lost, 0, 'Lost WebGL context')
    assert.equal(state.closed, phase === 'room' ? round - 1 : round, 'Unexpected room socket lifetime')
    assert.deepEqual(state.abnormal, [], 'Unclean WebSocket close')
    assert.deepEqual(errors, [])
    return state
  }
  await page.waitForTimeout(2800)
  await sample(0, 'start')
  for (let i = 1; i <= (cycles || 1); i++) {
    await menu()
    await hit('.online-link')
    await page.getByLabel('好友房机器人数量').selectOption({ label: '23 个' })
    await hit('.options .create')
    await page.locator('.population').filter({ hasText: '24 / 24' }).waitFor({ timeout: 60000 })
    await page.locator('canvas.viewport').evaluate(beginMatch, awp)
    let state
    do {
      // Short tests alternate between two durations to vary the age of
      // smoke and the state of the respawn timer at departure.
      // The default covers a full match and the start of the next one.
      await page.waitForTimeout(cycles ? (i % 2 ? 8400 : 13500) : 30000)
      state = await sample(i, 'room')
      assert.equal(state.players, '24 / 24')
      assert.equal(state.active, true)
      assert(state.frames > 0, 'Canvas stopped updating')
    } while (!cycles && state.elapsed < 645000)
    if (!cycles) {
      assert(state.summary > 570000 && state.summary < 625000)
      assert(state.next > state.summary && state.next - state.summary < 16000)
      assert(state.throws >= 3 && state.respawns >= 2)
      assert(state.smoke > 0 && state.local > 0 && state.roster > 0)
      if (awp) {
        assert(state.zoom1 > 0 && state.zoom2 > 0, 'Both AWP lenses should reach the GPU')
        assert(state.resets > 1 && !state.stale, 'Scope overlay did not clear after respawn or a weapon change')
      }
    }
    await page.evaluate(() => window.stopMatch())
    await hud.waitFor({ timeout: 20000 })
    await menu()
    await hit('.room-panel .leave')
    await page.locator('.room-bar').waitFor({ state: 'detached' })
    await page.waitForTimeout(2800)
    await sample(i, 'solo')
  }
} finally {
  await browser?.close()
  await server.close()
}

function recordObjects(awp) {
  localStorage.setItem('campus.arsenal.v1', JSON.stringify([awp ? 9 : 0, 1, 2, 59]))
  const proto = WebGL2RenderingContext.prototype
  const owned = new WeakSet(), uniforms = new WeakMap()
  const live = {}, peak = {}
  const totals = { lost: 0, smoke: 0, local: 0, roster: 0, closed: 0, abnormal: [] }
  window.WebSocket = class extends WebSocket {
    constructor(...args) {
      super(...args)
      if (new URL(this.url).pathname !== '/play/v1') return
      this.addEventListener('close', event => {
        totals.closed++
        if (!event.wasClean || event.code !== 1000) totals.abnormal.push(event.code)
      })
    }
  }
  addEventListener('webglcontextlost', () => totals.lost++, true)
  // Track explicitly deleted handles. Weak collections avoid changing the
  // lifetime of GPU objects. Counts are not estimates of resident bytes.
  for (const kind of ['Texture', 'Buffer', 'Renderbuffer', 'Framebuffer', 'VertexArray', 'Program', 'Query', 'Sync']) {
    const make = kind === 'Sync' ? 'fenceSync' : 'create' + kind
    const remove = 'delete' + kind
    const allocate = proto[make], release = proto[remove]
    live[kind] = peak[kind] = 0
    proto[make] = function (...args) {
      const value = allocate.apply(this, args)
      if (value) {
        owned.add(value)
        peak[kind] = Math.max(peak[kind], ++live[kind])
      }
      return value
    }
    proto[remove] = function (value) {
      if (owned.delete(value)) live[kind]--
      return release.call(this, value)
    }
  }
  const get = proto.getUniformLocation, scalar = proto.uniform1i, pair = proto.uniform2f
  proto.getUniformLocation = function (program, name) {
    const loc = get.call(this, program, name)
    if (loc && (name === 'smoking' || name === 'playerKernel' || (awp && name === 'projectionMatrix')))
      uniforms.set(loc, name)
    return loc
  }
  proto.uniform1i = function (loc, value) {
    if (value && uniforms.get(loc) === 'smoking') totals.smoke++
    return scalar.call(this, loc, value)
  }
  proto.uniform2f = function (loc, x, y) {
    if (uniforms.get(loc) === 'playerKernel') {
      if (x > 0) totals.roster++
      if (y > 0) totals.local++
    }
    return pair.call(this, loc, x, y)
  }
  window.resetCoverage = () => { totals.smoke = totals.roster = totals.local = 0 }
  if (awp) {
    // Detect actual lens projections, not just X presses. Count at most
    // once per level per frame, independent of the number of materials.
    const matrix = proto.uniformMatrix4fv
    let level = 0
    proto.uniformMatrix4fv = function (loc, transpose, data) {
      if (uniforms.get(loc) === 'projectionMatrix' && data[11] === -1) {
        const y = data[5]
        if (y > 2.6 && y < 4) level |= 1
        if (y > 11 && y < 16) level |= 2
      }
      return matrix.apply(this, arguments)
    }
    window.readLens = () => {
      const value = level
      level = 0
      return value
    }
  }
  window.snapshot = () => ({ ...totals, live, peak, ...window.progress?.() })
}

function beginMatch(canvas, awp) {
  const gl = canvas.getContext('webgl2')
  window.resetCoverage()
  const start = performance.now(), clear = gl.clear
  let frames = 0, pending = false, zoom1 = 0, zoom2 = 0
  window.readLens?.()
  gl.clear = function (bits) {
    if (!pending && (bits & gl.COLOR_BUFFER_BIT)) {
      pending = true
      requestAnimationFrame(() => {
        if (awp) {
          const lens = window.readLens()
          if (lens && document.querySelector('.match[data-weapon="9"] .optics')) {
            if (lens & 1) zoom1++
            if (lens & 2) zoom2++
          }
        }
        frames++
        pending = false
      })
    }
    return clear.call(this, bits)
  }
  const keys = new Map()
  function send(key, down, until = Infinity) {
    const code = key.startsWith('Arrow') ? key : /^[0-9]$/.test(key) ? 'Digit' + key : 'Key' + key.toUpperCase()
    dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { bubbles: true, cancelable: true, key, code }))
    if (down) keys.set(key, until)
    else keys.delete(key)
  }
  function release() {
    for (const key of keys.keys()) send(key, false)
  }
  let dead = false, summary = 0, next = 0, respawns = 0, throws = 0
  let equipAt = awp ? 8900 : 1000, throwAt = 0, fireAt = 4600
  let zoomAt = 1200, resetAt = 0, resets = 0, stale = 0
  const timer = setInterval(() => {
    const ms = Math.round(performance.now() - start)
    for (const [key, end] of keys) if (ms >= end) send(key, false)
    const report = document.querySelector('.message.summary')
    if (report && !summary) summary = ms
    if (!report && summary && !next) { next = ms; equipAt = ms + 850 }
    const lost = !!document.querySelector('.defeat')
    if (awp && !lost && !report) {
      if (dead || next === ms) {
        // Give the new life a few frames before testing the overlay.
        // Do not issue another zoom command until after the check.
        resetAt = ms + 400
        zoomAt = ms + 1300
      }
      const scope = document.querySelector('.match .optics')
      if (resetAt && ms >= resetAt) {
        resets++
        if (scope) stale++
        resetAt = 0
      } else if (scope && !scope.closest('[data-weapon="9"]')) stale++
    }
    if (dead && !lost && !report) respawns++
    dead = lost
    if (dead || report) {
      release()
      if (throwAt) { throwAt = 0; equipAt = ms + 1800 }
      return
    }
    const current = 'wdsa'[Math.floor(ms / 1770) % 4]
    for (const key of 'wdsa') if (keys.has(key) && key !== current) send(key, false)
    send(current, true)
    const turn = ms % 16800 > 12100
    if (turn || keys.has('ArrowRight')) send('ArrowRight', turn)
    const weapon = document.querySelector('.match')?.dataset.weapon
    if (!throwAt && ms >= equipAt) {
      send('4', true, ms + 180)
      throwAt = ms + 1350
    }
    if (throwAt && ms >= throwAt) {
      if (weapon === '59') {
        send('x', true, ms + 495)
        throws++
        equipAt = ms + 23700
        fireAt = ms + 3350
      } else {
        equipAt = ms + 4200
        send('1', true, ms + 125)
      }
      throwAt = 0
    }
    if (awp && !throwAt && weapon === '9' && ms >= zoomAt && ms + 1550 < equipAt) {
      if (document.querySelector('.ammo strong')?.textContent === '0') {
        send('r', true, ms + 125)
        zoomAt = ms + 3800
      } else {
        send('x', true, ms + 125)
        zoomAt = ms + 950
      }
    }
    if (!throwAt && weapon === (awp ? '9' : '0') && ms >= fireAt && ms + 1350 < equipAt) {
      send('j', true, ms + 265)
      fireAt = ms + 3370
    }
  }, 100)
  window.progress = () => {
    const sample = {
      elapsed: Math.round(performance.now() - start), summary, next, throws, respawns, frames,
      ...(awp && { zoom1, zoom2, resets, stale }),
      players: document.querySelector('.population')?.textContent,
      active: canvas.isConnected && !gl.isContextLost() && !!document.querySelector('.tour.real .live .room-bar'),
    }
    frames = 0
    return sample
  }
  window.stopMatch = () => {
    clearInterval(timer)
    release()
    gl.clear = clear
    delete window.progress
    delete window.stopMatch
  }
}
