// Run against local Vite or a production build. An external site is
// only tested using a private invite, never by joining an existing room.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
const site = process.env.ONLINE_SITE ?? 'http://127.0.0.1:5276'
const shots = process.env.ONLINE_SHOTS
const phone = process.argv.includes('--mobile')
const quick = process.argv.includes('--quick')
const count = process.argv.includes('--full') ? 23 : 5
if (quick) assert(['localhost', '127.0.0.1'].includes(new URL(site).hostname))
if (shots) await mkdir(shots, { recursive: true })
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
const size = phone ? { width: 874, height: 402 } : { width: 1280, height: 800 }
const page = await browser.newPage({
  viewport: size,
  locale: 'zh-CN',
  hasTouch: phone,
  isMobile: phone,
  deviceScaleFactor: phone ? 1.5 : 1,
  serviceWorkers: 'block',
})
page.setDefaultTimeout(22000)
const errors = [],
  downloads = []
const state = { sockets: 0, frames: 0 }
let roomEndpoint, roomCode
const url = new URL('/game/3d?map=binhai&scene=real&mode=cs2', site)
page.on('request', (req) => {
  if (req.resourceType() !== 'script' && /Arsenal|awp|\.glb\b|\.bin\b/.test(req.url()))
    downloads.push(req.url().split('/').at(-1))
})
page.on('response', (res) => {
  if (res.status() >= 400) console.warn(res.status(), res.url().split('/').at(-1))
})
page.on('requestfailed', (req) => {
  // Distinguish a network disconnect from a missing bundle without logging
  // invite parameters. A cancelled request on navigation may be harmless.
  console.warn('Request failed', req.resourceType(), new URL(req.url()).pathname.split('/').at(-1),
    req.failure()?.errorText)
})
page.on('pageerror', (e) => {
  console.error(e.message)
  errors.push(e.message)
})
page.on('console', (msg) => {
  if (msg.type() === 'error') {
    console.error(msg.text().slice(0, 290))
    errors.push(msg.text().slice(0, 180))
  }
})
page.on('websocket', (socket) => {
  if (!socket.url().includes('/play/')) return
  roomEndpoint = socket.url()
  state.sockets++
  socket.on('framereceived', ({ payload: b }) => {
    if (typeof b === 'string') {
      const ack = JSON.parse(b)
      state.id = ack.id
      state.version = ack.arsenal
      roomCode = ack.room
      return
    }
    state.frames++
    state.count = b[9]
    state.bots = 0
    let kills = 0
    for (let offset = 12, i = 0; i < state.count; i++, offset += 28) {
      if (b[offset + 1] & 8) state.bots++
      if (b[offset] === state.id) state.weapon = b[offset + 3]
      kills += b.readUInt16LE(offset + 22)
    }
    state.kills = kills
  })
})
const press = async (selector) => (phone ? page.locator(selector).tap() : page.locator(selector).click())
const capture = async (name) => {
  if (!shots) return
  await page.waitForTimeout(280)
  await page.screenshot({
    path: shots + '/' + (phone ? 'touch-' : '') + name + '.jpg',
    type: 'jpeg',
    quality: 92,
  })
}
if (process.env.ONLINE_INDEX) {
  const body = await readFile(process.env.ONLINE_INDEX)
  await page.route('**/game/3d*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body })
      : route.continue(),
  )
}
async function library() {
  if (phone) await press('.open-library')
  else await page.keyboard.press('b')
  await page.locator('.library[open]').waitFor()
}
async function select(id, slot) {
  await press('.library nav button:nth-child(' + slot + ')')
  await press('.entry[data-id="' + id + '"]')
  await press('.library .apply')
  await page.locator('.match[data-weapon="' + id + '"]').waitFor({ timeout: 40000 })
  await page.waitForTimeout(1520)
}
async function menu() {
  if (phone) await press('.menu-toggle')
  else await page.keyboard.press('Escape')
  await page.locator('.tour-menu[open]').waitFor()
}
// Leave the rendered client in its lobby. A separate local page supplies
// regular quick-play peers without loading six additional 3D scenes.
async function checkSeatChanges() {
  assert(quick && ['localhost', '127.0.0.1'].includes(new URL(roomEndpoint).hostname))
  const peers = await browser.newPage({ serviceWorkers: 'block' })
  const counts = []
  const change = async (humans) => {
    const ok = await peers.evaluate(async ({ humans, endpoint, room }) => {
      const seats = (window.seats ??= [])
      if (seats.length === humans) {
        const ws = seats.pop()
        ws.send(new ArrayBuffer(0))
        ws.close()
        return true
      }
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(endpoint)
        seats.push(ws)
        const timeout = setTimeout(() => reject(Error('local peer timeout')), 5000)
        ws.onerror = () => reject(Error('local peer failed to connect'))
        ws.onopen = () => ws.send(JSON.stringify({ mode: 'cs2', arsenal: 1 }))
        ws.onmessage = ({ data }) => {
          if (typeof data !== 'string') return
          clearTimeout(timeout)
          const reply = JSON.parse(data)
          resolve(reply.room === room && reply.id === humans)
        }
      })
    }, { humans, endpoint: roomEndpoint, room: roomCode })
    assert.ok(ok, 'local quick play did not reuse the room')
    const bots = Math.max(0, 6 - humans)
    await page.waitForFunction(({ humans, bots }) => {
      const rows = Array.from(document.querySelectorAll('.scores li'), (row) => row.textContent)
      return rows.length === humans + bots &&
        rows.filter((name) => name.includes('BOT')).length === bots &&
        document.querySelector('.population')?.textContent.trim() === (humans + bots) + ' / 24'
    }, { humans, bots }, { timeout: 6000 })
    assert.equal(state.count, humans + bots)
    assert.equal(state.bots, bots)
    counts.push(humans + '+' + bots)
  }
  try {
    // Use an actual loopback response so the browser applies the same
    // local-network rules as it does for the campus tab.
    await peers.goto(new URL('/tower.svg', site).href)
    for (let n = 2; n <= 7; n++) await change(n)
    for (let n = 6; n >= 1; n--) await change(n)
    console.log('roster humans+bots', counts.join(' '))
  } finally {
    await peers.close()
  }
}
try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
  assert.equal(state.sockets, 0)
  assert(!downloads.some((n) => /awp.*\.(bin|glb)/.test(n)))
  console.log('offline ready', downloads.filter((n) => /\.(glb|bin)/.test(n) && !n.includes('import')).length)
  await capture('start')
  await library()
  assert.equal(await page.locator('.entry').count(), 24)
  await capture('library')
  if (phone) {
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('portrait')
    await page.setViewportSize(size)
  }
  await page.getByLabel('搜索全部武器').fill('usp-s')
  assert.equal(await page.locator('.entry').count(), 1)
  await page.getByLabel('搜索全部武器').fill('')
  await select(7, 1)
  const toggle = () => phone ? press('.moves .secondary') : page.keyboard.press('x')
  await toggle()
  const dot = page.locator('.optics.dot i')
  await dot.waitFor()
  await capture('aug-aim')
  if (phone) await press('.moves .fire')
  else await page.keyboard.press('j')
  await page.waitForFunction(() => Number(document.querySelector('.ammo strong')?.textContent) < 30)
  const reticle = await dot.boundingBox()
  assert(reticle && Math.abs(reticle.x + reticle.width / 2 - size.width / 2) < 1)
  assert(Math.abs(reticle.y + reticle.height / 2 - size.height / 2) < 1)
  await toggle()
  await dot.waitFor({ state: 'detached' })
  await library()
  await select(9, 1)
  await capture('awp')
  if (phone) await press('.moves .secondary')
  else await page.keyboard.press('x')
  await page.locator('.optics').waitFor()
  await capture('optics')
  if (phone) await press('.moves .fire')
  else await page.keyboard.press('j')
  await page.locator('.ammo strong').filter({ hasText: /^4$/ }).waitFor()
  await library()
  await select(29, 2)
  await capture('dual')
  await library()
  await select(47, 3)
  await capture('knives')
  await library()
  await select(59, 4)
  await capture('grenade')
  if (phone) await press('.moves .secondary')
  else await page.keyboard.press('x')
  await page.locator('.match[data-weapon="47"]').waitFor()
  await page.waitForTimeout(1650)
  await capture('smoke')
  assert.equal(state.sockets, 0)
  await menu()
  await capture('menu')
  await press('.online-link')
  await page.locator('.room-panel .options').waitFor()
  if (!quick) await page.getByLabel('好友房机器人数量').selectOption({ label: count + ' 个' })
  await capture('lobby')
  await press(quick ? '.options .join' : '.options .create')
  await page.locator('.room-bar').waitFor({ timeout: 60000 })
  await page
    .locator('.population')
    .filter({ hasText: count + 1 + ' / 24' })
    .waitFor()
  console.log('joined', state)
  assert.equal(state.bots, count)
  assert.equal(state.version, 1)
  await page.waitForTimeout(1800)
  await capture('match')
  await page.waitForTimeout(3600)
  await capture('bots')
  await menu()
  await page.locator('.scores').waitFor()
  assert.equal(await page.locator('.scores li').count(), count + 1)
  assert.equal(await page.locator('.scores li').filter({ hasText: 'BOT' }).count(), count)
  await capture('scores')
  if (quick) await checkSeatChanges()
  await press('.room-panel .leave')
  await page.locator('.room-bar').waitFor({ state: 'detached' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
  assert.equal(await page.locator('.belt button[aria-pressed]').count(), 4)
  assert.equal(await page.locator('.match').getAttribute('data-weapon'), '9')
  assert.equal(state.sockets, 1)
  console.log('finished', state, errors)
  assert.deepEqual(errors, [])
} catch (e) {
  console.log('state', state, (await page.locator('body').innerText()).slice(0, 420))
  await capture('error')
  throw e
} finally {
  await browser.close()
}
