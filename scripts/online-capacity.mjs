// One real game viewport and N-1 scripted peers in a newly-created private
// game. The extra sockets use normal room inputs, never privileged commands.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir, readFile } from 'node:fs/promises'
const site = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
// Release checks may serve a staged HTML entry over the live origin.
// Static assets and game connections always use the real network.
const entry = process.env.ONLINE_INDEX && await readFile(process.env.ONLINE_INDEX)
const shots = process.env.ONLINE_SHOTS
const mobile = process.argv.includes('--mobile')
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ['--no-proxy-server', ...(process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'])],
})
const errors = []
try {
  for (const [mode, seats] of [['party', 12], ['cs2', 24]]) {
    const page = await browser.newPage({
      locale: 'zh-CN', isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
      deviceScaleFactor: mobile ? 2 : 1,
      viewport: mobile ? { width: 874, height: 402 } : { width: 1280, height: 720 },
    })
    page.setDefaultTimeout(60000)
    let room, url, n = 0
    page.on('requestfailed', req => {
      const url = new URL(req.url())
      console.warn('Failed request', url.origin + url.pathname, req.failure()?.errorText)
    })
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 140)) })
    page.on('websocket', s => {
      if (!s.url().includes('/play/v1') || url) return
      url = s.url()
      s.on('framereceived', ({payload}) => {
        if (typeof payload === 'string') {
          const welcome = JSON.parse(payload)
          room = welcome.room
          assert.equal(welcome.id, 1)
        } else n = payload[9]
      })
    })
    if (entry) await page.route('**/game/3d*', route => route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: entry }) : route.continue())
    await page.goto(site + '/game/3d?map=binhai&mode=' + (mode === 'cs2' ? 'cs2&scene=real' : 'walk'), {waitUntil: 'domcontentloaded'})
    await page.locator('.tour:not(:has(.loading)) .menu-toggle').waitFor()
    await page.keyboard.press('p')
    await page.locator('.room-panel .create').click()
    await page.locator('.room-bar').waitFor()
    await page.waitForTimeout(1250)
    assert(room && url && n === 1)
    const frames = ms => page.evaluate(ms => new Promise(resolve => {
      const times = []
      let start, last
      function next(t) {
        if (!start) last = start = t
        else { times.push(t - last); last = t }
        if (t - start < ms) requestAnimationFrame(next)
        else {
          times.sort((a, b) => a - b)
          resolve({ fps: +(1000 * times.length / (t - start)).toFixed(1), p95ms: Math.round(times[Math.floor(.95 * times.length)]) })
        }
      }
      requestAnimationFrame(next)
    }), ms)
    const alone = await frames(1800)
    await page.evaluate(async ({ mode, room, url, seats }) => {
      const peers = window.testPeers = []
      for (let i = 1; i < seats; i++) {
        await new Promise((resolve, reject) => {
          const ws = new WebSocket(url)
          ws.binaryType = 'arraybuffer'
          const peer = { ws, n: 0, frames: 0, bytes: 0, seq: 0, i, skin: i % 5 }
          peers.push(peer)
          const alarm = setTimeout(() => reject(Error('join timeout ' + i)), 6500)
          ws.onopen = () => ws.send(JSON.stringify({ mode, room, skin: peer.skin, ...(mode === 'cs2' ? { arsenal: 1 } : {}) }))
          ws.onmessage = e => {
            if (typeof e.data === 'string') {
              const w = JSON.parse(e.data)
              if (w.id !== i + 1 || room !== w.room) return reject(Error('wrong seat ' + i + ' ' + w.error))
              clearTimeout(alarm)
              resolve()
            } else {
              const snap = new DataView(e.data)
              peer.n = snap.getUint8(9)
              peer.bytes += snap.byteLength
              peer.frames++
            }
          }
        })
      }
      const start = performance.now()
      window.peerClock = setInterval(() => {
        for (const p of peers) {
          if (p.ws.readyState !== 1) continue
          const b = new DataView(new ArrayBuffer(16))
          b.setUint16(0, ++p.seq, true)
          const v = (performance.now() - start) / 690 + p.i
          b.setInt8(6, Math.round(Math.sin(v) * 62))
          b.setInt8(7, Math.round(Math.cos(v) * 52))
          b.setInt16(8, Math.round((v + Math.PI) * 32768 / Math.PI), true)
          b.setUint16(12, (p.seq + p.i * 7) % 67 === 1 ? 1 : 0, true)
          if (mode === 'cs2') b.setUint8(14, p.i * 11 % 63)
          b.setUint8(15, p.skin)
          p.ws.send(b.buffer)
        }
      }, 34)
    }, {mode, room, url, seats})
    // The host and peers have independent sockets. A peer can receive
    // the full snapshot one tick before the host updates its room bar.
    await page.waitForFunction(
      seats => window.testPeers.every(p => p.n === seats) &&
        document.querySelector('.population')?.textContent.trim() === seats + ' / ' + seats,
      seats, {timeout: 10000},
    )
    assert.equal(n, seats)
    await page.waitForTimeout(850)
    const before = await page.evaluate(() => window.testPeers[0].frames)
    const full = await frames(5000)
    const stats = await page.evaluate(before => ({
      connected: 1 + window.testPeers.filter(p => p.ws.readyState === 1).length,
      snapshots: window.testPeers[0].frames - before,
      rxKiB: Math.round(window.testPeers.reduce((sum, p) => sum + p.bytes, 0) / 1024),
    }), before)
    assert.equal(n, seats)
    assert.equal(stats.connected, seats)
    assert(stats.snapshots > 60)
    console.log(mode, mobile ? 'touch' : 'desktop', {alone, full, ...stats})
    if (shots) await page.screenshot({path: shots + '/' + mode + '-full.jpg', type: 'jpeg', quality: 90 })
    await page.evaluate(() => {
      clearInterval(window.peerClock)
      for (const p of window.testPeers) { p.ws.send(new ArrayBuffer(0)); p.ws.close() }
    })
    await page.waitForFunction(() => document.querySelector('.population')?.textContent.trim().startsWith('1 /'), undefined, {timeout:7000})
    await page.keyboard.press('Escape')
    await page.locator('.room-panel .leave').click()
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
