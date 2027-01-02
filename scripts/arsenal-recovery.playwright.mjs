// Exercise the real mobile load path with interrupted and corrupt downloads.
// No matchmaking or persistent browser profile is required.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'

const origin = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    '--no-proxy-server',
    ...(process.platform === 'darwin'
      ? ['--enable-gpu', '--use-angle=metal']
      : ['--enable-unsafe-swiftshader']),
  ],
})
try {
  const page = await browser.newPage({
    viewport: { width: 874, height: 402 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
    locale: 'zh-CN',
  })
  page.setDefaultTimeout(30000)
  const errors = []
  let sockets = 0,
    documents = 0,
    loads = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('websocket', (ws) => {
    if (ws.url().includes('/play/')) sockets++
  })
  page.on('request', (r) => {
    if (r.resourceType() === 'document') documents++
    if (r.resourceType() === 'fetch' && /\/awp(?:-[\w-]+)?\.(glb|bin)\b/.test(r.url())) loads++
  })
  await page.addInitScript(() => {
    const observer = (window.__THREE_DEVTOOLS__ = new EventTarget())
    observer.addEventListener('observe', (e) => {
      if (e.detail?.isWebGLRenderer) window.sceneInfo = e.detail.info
    })
    localStorage.setItem('campus.arsenal.v1', '[99,-1,0,null,59]')
  })
  if (process.env.ONLINE_INDEX) {
    const body = await readFile(process.env.ONLINE_INDEX)
    await page.route('**/game/3d*', (route) => route.fulfill({ contentType: 'text/html', body }))
  }
  let fail = ''
  let complete
  const intercept = /\/awp(?:-[\w-]+)?\.(glb|bin)\b/
  await page.route(intercept, async (route) => {
    const r = route.request()
    if (r.resourceType() !== 'fetch') return route.continue()
    if (fail === 'cancel' && r.url().includes('.glb')) {
      await new Promise((resolve) => (complete = resolve))
      return route.continue().catch(() => {})
    }
    if (fail && r.url().includes('.' + fail))
      return route.fulfill({
        body: 'truncated',
        contentType: 'application/octet-stream',
        headers: { 'access-control-allow-origin': '*' },
      })
    return route.continue()
  })
  await page.goto(new URL('/game/3d?map=binhai&scene=real&mode=cs2', origin).href, {
    waitUntil: 'domcontentloaded',
  })
  const el = (selector) => page.locator(selector)
  const tap = (selector) => el(selector).tap()
  const current = (id) => el('.match[data-weapon="' + id + '"]').waitFor()
  await el('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 100000 })
  await current(0)
  assert.equal(loads, 0)
  const open = () => tap('.open-library')
  const equip = async (id) => {
    await tap('.entry[data-id="' + id + '"]')
    await tap('.apply')
  }
  for (fail of ['glb', 'bin', 'cancel']) {
    await open()
    await equip(9)
    if (fail === 'cancel') {
      for (let i = 0; i < 80 && !complete; i++) await page.waitForTimeout(40)
      assert.ok(complete)
    } else await el('.confirm [role=alert]').waitFor()
    await tap('.library .close')
    complete?.()
    await el('.library').waitFor({ state: 'detached' })
    await current(0)
    assert.equal(await page.evaluate(() => localStorage.getItem('campus.arsenal.v1')), '[99,-1,0,null,59]')
    await page.waitForTimeout(280)
  }
  fail = ''
  await tap('.moves .fire')
  await el('.ammo strong').filter({ hasText: /^29$/ }).waitFor()
  const values = []
  for (const id of [9, 4, 0, 9, 4, 0, 9, 4, 0]) {
    await open()
    await equip(id)
    await current(id)
    await page.waitForTimeout(500)
    if (id === 0) {
      await el('.ammo strong').filter({ hasText: /^29$/ }).waitFor()
      values.push(
        await page.evaluate(() => ({
          ...window.sceneInfo.memory,
          programs: window.sceneInfo.programs.length,
        })),
      )
    }
  }
  assert.ok(values[2].textures <= values[0].textures + 1)
  assert.ok(values[2].geometries <= values[0].geometries + 1)
  assert.equal(sockets, 0)
  assert.equal(documents, 1)
  assert.deepEqual(errors, [])
  console.log(
    'interrupted model and audio, cancelled request, magazine state, single offline load, memory',
    values,
  )
} finally {
  await browser.close()
}
