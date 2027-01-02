// A direct desktop visit overlaps equipment restoration with campus loading.
// Hold a required scene file until all four saved slots have downloaded.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const site = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    '--no-proxy-server',
    ...(process.platform === 'darwin'
      ? ['--enable-gpu', '--use-angle=metal']
      : ['--enable-unsafe-swiftshader']),
  ],
})
let release
const campus = new Promise((resolve) => { release = resolve })
try {
  const page = await browser.newPage({
    viewport: { width: 1260, height: 750 },
    locale: 'zh-CN',
    serviceWorkers: 'block',
  })
  const loadout = [9, 29, 47, 59]
  const pieces = new Set()
  let paused = false, documents = 0, rooms = 0
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('websocket', (socket) => {
    if (socket.url().includes('/play/')) rooms++
  })
  page.on('request', (req) => {
    if (req.resourceType() === 'document') {
      documents++
      console.log('Visit', documents, new URL(req.url()).pathname)
    }
  })
  page.on('requestfinished', (req) => {
    const m = new URL(req.url()).pathname.match(/\/(awp|elite|push|smokegrenade)(?:-[\w-]+)?\.(glb|bin)$/)
    if (m && req.resourceType() === 'fetch') pieces.add(m[1] + '.' + m[2])
  })
  await page.addInitScript((ids) => {
    localStorage.setItem('campus.arsenal.v1', JSON.stringify(ids))
  }, loadout)
  if (process.env.ONLINE_INDEX) {
    const body = await readFile(process.env.ONLINE_INDEX)
    await page.route('**/game/3d*', (route) => route.fulfill({ contentType: 'text/html', body }))
  }
  await page.route(/\/campus-trees\.glb\b/, async (route) => {
    paused = true
    await campus
    await route.continue().catch(() => {})
  })
  const url = new URL('/game/3d?map=binhai&scene=real&mode=cs2', site)
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  const deadline = Date.now() + 90000
  while ((!paused || pieces.size < 8) && Date.now() < deadline) await page.waitForTimeout(50)
  assert.ok(paused, 'did not defer the campus')
  console.log('Equipment arrived before campus', [...pieces])
  assert.equal(pieces.size, 8)
  await page.waitForTimeout(450)
  release()
  await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
  const belt = page.locator('.belt button[aria-pressed]')
  const active = await page.locator('.match').getAttribute('data-weapon')
  console.log('Restored', active, await belt.count(), 'slots')
  assert.equal(active, '9')
  assert.equal(await belt.count(), 4)
  for (const id of [1, 2, 3, 4]) {
    await page.keyboard.press(String(id))
    await page.locator('.match[data-weapon="' + loadout[id - 1] + '"]').waitFor({ timeout: 6000 })
  }
  assert.equal(documents, 1)
  assert.equal(rooms, 0)
  assert.deepEqual(errors, [])
  console.log('All four saved slots restored when campus arrived last')
} finally {
  release()
  await browser.close()
}
