// Real offline input, flight and detonation, even on a saved loadout.
// No arena sockets should be opened by any of these checks.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import weapons from '../src/real3d/arsenal.json' with { type: 'json' }
const shots = process.env.ONLINE_SHOTS
if (shots) await mkdir(shots, { recursive: true })
const site = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    '--no-proxy-server',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    ...(process.platform === 'darwin'
      ? ['--enable-gpu', '--use-angle=metal']
      : ['--enable-unsafe-swiftshader']),
  ],
})
const errors = []
const still = process.argv.includes('--still-smoke')
const ids = still ? [59] : process.argv.slice(2).map(Number)
// A static camera may never redraw the campus on the firing frame.
// Observe the actual render uniforms without adding hooks to the game.
function watchTunnels() {
  const api = WebGL2RenderingContext.prototype
  const uniform = api.getUniformLocation
  const set = api.uniform1i
  const locations = new WeakSet()
  const state = (window.smokeProbe = { opened: 0, closed: false })
  api.getUniformLocation = function (program, name) {
    const location = uniform.call(this, program, name)
    if (location && name === 'numTraces') locations.add(location)
    return location
  }
  api.uniform1i = function (location, count) {
    if (locations.has(location)) {
      state.opened = Math.max(state.opened, count)
      if (state.opened && !count) state.closed = true
    }
    return set.call(this, location, count)
  }
}
try {
  for (const { id, key } of weapons.filter((w) => w.slot === 3 && (!ids.length || ids.includes(w.id)))) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 730 }, serviceWorkers: 'block' })
    if (still) {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(watchTunnels)
    }
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('websocket', (socket) => {
      if (socket.url().includes('/play/')) errors.push('unexpected room')
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 950))
    })
    await page.addInitScript(
      (id) => localStorage.setItem('campus.arsenal.v1', JSON.stringify([0, 1, 2, id])),
      id,
    )
    const save = async (label) => {
      if (shots)
        await page.screenshot({ path: shots + '/' + key + '-' + label + '.jpg', quality: 93, type: 'jpeg' })
    }
    try {
      const url = new URL('/game/3d?map=binhai&scene=real&mode=cs2', site)
      if (still) url.searchParams.set('at', '阅新广场')
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
      await page.keyboard.press('4')
      await page.locator('.match[data-weapon="' + id + '"]').waitFor({ timeout: 12000 })
      await page.waitForTimeout(1320)
      await page.keyboard.down('x')
      await page.locator('.empty').filter({ hasText: '松开投掷' }).waitFor({ timeout: 2500 })
      await page.waitForTimeout(530)
      await save('pin')
      await page.keyboard.up('x')
      await page.locator('.match[data-weapon="0"]').waitFor({ timeout: 4500 })
      if (id === 58) await page.locator('.match .flash').waitFor({ timeout: 2400 })
      else await page.waitForTimeout(id === 57 ? 925 : id === 59 ? 1950 : 1350)
      await save('deploy')
      if (still) {
        await page.waitForTimeout(800)
        await page.keyboard.press('j')
        await page.waitForFunction(() => window.smokeProbe.opened, undefined, { timeout: 2500 })
        await save('tunnel')
        await page.waitForFunction(() => window.smokeProbe.closed, undefined, { timeout: 4500 })
        assert.equal(await page.evaluate(() => window.smokeProbe.opened), 1)
        await save('refill')
      }
      if (id === 59) {
        await page.keyboard.down('w')
        await page.waitForTimeout(980)
        await page.keyboard.up('w')
        await save('inside')
      }
      assert.equal(errors.length, 0, errors.join('\n'))
      console.log(key, 'ok')
    } catch (e) {
      await save('error')
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
