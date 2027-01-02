// End-to-end room test. Start the Go arena with the test page in -origins.
// BINDINGS: ONLINE_SITE defaults to Vite on 5276. Only explicit private
// invitations are used so an acceptance run never enters another game.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const website = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
// Release checks may serve a staged HTML entry over the live origin.
// Static assets and game connections always use the real network.
const entry = process.env.ONLINE_INDEX && await readFile(process.env.ONLINE_INDEX)
const shots = process.env.ONLINE_SHOTS
const reconnectSmoke = process.argv.includes('--smoke-reconnect')
const smokePeers = reconnectSmoke || process.argv.includes('--smoke-pair')
const arsenal = smokePeers || process.argv.includes('--arsenal')
const bodyOnly = process.argv.includes('--body')
const phone = process.argv.includes('--mobile')
const slowAudio = process.argv.includes('--slow-audio')
const audioGate = Promise.withResolvers()
let heldSounds = 0
if (slowAudio) assert(!arsenal, 'Use the standard AK for the slow sound bank test')
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    '--no-proxy-server', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    ...(process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader']),
  ],
})
const errors = []
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args)
async function wait(test, name, ms = 6500) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await test()) return
    await delay(20)
  }
  throw Error('Timed out: ' + name)
}
async function shot(page, name) {
  if (!shots) return
  await page.waitForTimeout(280)
  // A kill entry fades at the end of its lifetime. Fast-forwarding the
  // animation during capture would hide the very feedback being checked.
  await page.screenshot({
    path: shots + '/' + name + '.jpg', type: 'jpeg', quality: 92,
    timeout: name.startsWith('fail-') ? 5000 : 25000,
  })
}
function observe(page) {
  const data = { arrivals: 0, id: 0, code: '', players: [], frames: 0, round: 0, phase: 0 }
  page.on('requestfailed', req => {
    const url = new URL(req.url())
    console.warn('Failed request', url.origin + url.pathname, req.failure()?.errorText)
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 180)) })
  page.on('websocket', socket => {
    if (!socket.url().includes('/play/v1')) return
    socket.on('framereceived', ({ payload: b }) => {
      if (typeof b === 'string') {
        const welcome = JSON.parse(b)
        if (welcome.error) { data.error = welcome.error; return }
        if (arsenal) assert.equal(welcome.arsenal, 1)
        data.id = welcome.id
        data.code = welcome.room
        data.arrivals++
        return
      }
      const end = 12 + 28 * b[9]
      const extra = b[8] & 128
      const length = extra ? b.readUInt16LE(b.length - 8) : b.length
      assert.equal((length - end) % 14, 0)
      if (extra) {
        assert.equal(b.readUInt16BE(b.length - 2), 0x5356)
        data.traces ||= b[b.length - 5]
        data.blasts ||= b[b.length - 4]
        data.fields = (data.fields ?? 0) + b[b.length - 6]
      }
      data.throws = []
      data.impacts = []
      for (let k = end; k < length; k += 14) {
        if (b[k + 2] & 128) data.impacts[b[k + 2] & 31] = b.subarray(k, k + 14).toString('hex')
        else data.throws.push({
          id: b.readUInt16LE(k), item: b[k + 2], owner: b[k + 3], active: b[k + 12],
          x: b.readUInt16LE(k + 4), z: b.readUInt16LE(k + 6),
        })
      }
      if (smokePeers && data.blasts && data.blastOffset === undefined) {
        const cloud = data.throws.find(t => t.item === 59 && t.active)
        const blast = data.throws.find(t => t.item === 57 && t.active)
        if (cloud && blast) data.blastOffset = Math.hypot((cloud.x - blast.x) / 100, (cloud.z - blast.z) / 64)
      }
      const frame = []
      for (let k = 12; k < end; k += 28) frame[b[k]] = {
        id: b[k], flags: b[k + 1], skin: b[k + 2], item: b[k + 3],
        x: b.readUInt16LE(k + 4) / 100 - 256, z: b.readUInt16LE(k + 6) / 64 - 768,
        hp: b[k + 14], ammo: b[k + 15], hold: b[k + 16], anim: b[k + 17],
        life: b[k + 19], hit: b[k + 20], kills: b.readUInt16LE(k + 22), deaths: b.readUInt16LE(k + 24),
      }
      data.frames++
      data.players = frame
      data.phase = b[8] & 127
      data.round = b.readUInt16LE(10)
      data.left = b.readUInt32LE(4)
    })
  })
  return data
}

async function visit(mode, invite = '') {
  const page = await browser.newPage({
    viewport: phone ? { width: 874, height: 402 } : { width: 1140, height: 760 },
    locale: 'zh-CN', hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block',
  })
  page.setDefaultTimeout(25000)
  const net = observe(page)
  if (smokePeers) await page.addInitScript(watchDisruptions)
  if (mode === 'cs2' && invite) {
    if (slowAudio) await page.route(/\/kit-sounds(?:-[\w-]+)?\.bin(?:\?|$)/, async route => {
      heldSounds++
      await audioGate.promise
      await route.continue().catch(() => {})
    })
    page.on('requestfinished', request => {
      const asset = new URL(request.url()).pathname.split('/').pop()
      if (/^(kit-sounds|reports|contacts|squad-physics)(?:-[\w-]+)?\.bin$|\.wasm$/.test(asset)) log('listener received', asset)
    })
  }
  if (arsenal) await page.addInitScript(ids => {
    localStorage.setItem('campus.arsenal.v1', JSON.stringify(ids))
  }, invite ? [9, 28, 2, smokePeers ? 57 : 60] : [4, 30, 47, 59])
  // Interrupt just this visitor's connection. Never alter packets, timers
  // or a controller to manufacture a hit. Keep the token inside the page.
  await page.addInitScript(() => {
    window.audioStarts = 0
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.audioStarts++
      return play.apply(this, args)
    }
    // Exercise the real copy command without changing the desktop clipboard.
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async url => { window.copiedInvite = url },
    } })
    const Native = window.WebSocket
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args)
        if (this.url.includes('/play/v1')) window.dropGameLink = () => this.close()
      }
    }
  })
  const url = new URL('/game/3d', website)
  url.searchParams.set('map', 'binhai')
  url.searchParams.set('mode', mode === 'cs2' ? 'cs2' : 'walk')
  if (mode === 'cs2') url.searchParams.set('scene', 'real')
  if (invite) {
    url.searchParams.set('room', invite)
    if (mode === 'party') url.searchParams.set('actor', 'panda')
  }
  const press = async selector => {
    const button = page.locator(selector)
    if (phone) await button.tap()
    else await button.click()
  }
  const menu = async () => {
    if (phone) await press('.menu-toggle')
    else await page.keyboard.press('Escape')
    await page.locator('.tour-menu[open]').waitFor()
  }
  if (entry) await page.route('**/game/3d*', route => route.request().resourceType() === 'document'
    ? route.fulfill({ contentType: 'text/html', body: entry }) : route.continue())
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.tour:not(:has(.loading)) .menu-toggle').waitFor({ state: 'attached', timeout: 90000 })
  if (!invite) {
    await menu()
    await shot(page, mode + '-menu')
    await press('.online-link')
  }
  await page.locator('.room-panel .options').waitFor()
  assert.equal(net.arrivals, 0, 'no socket before explicit opt-in')
  if (invite) assert.equal(await page.getByLabel('房间码', { exact: true }).inputValue(), invite)
  else await shot(page, mode + '-lobby')
  await press(invite ? '.room-panel form button' : '.room-panel .create')
  await page.locator('.room-bar').waitFor({ timeout: 60000 })
  await wait(() => !!net.players[net.id], 'first room frame')
  log(mode, 'joined', net.id)
  return { page, net, menu, press }
}

async function party(a, b) {
  const { page, net } = a
  const self = () => net.players[1], other = () => net.players[2]
  assert.equal(other().skin, 3)
  // Test two actual touch contacts. One finger steers while the other
  // holds a captured grab, then swipes up to throw or lifts to release.
  const cdp = phone && await page.context().newCDPSession(page)
  const center = async (selector, id) => {
    const rect = await page.locator(selector).boundingBox()
    assert(rect?.width && rect?.height, selector)
    return { id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  }
  const stick = phone && await center('.stick', 1)
  const grip = phone && await center('.tricks .grab', 2)
  const finger = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const approach = async () => {
    if (phone) {
      await finger('touchStart', stick, grip)
      await finger('touchMove', { ...stick, y: stick.y - 45 }, grip)
    } else {
      await page.keyboard.down('i')
      await page.keyboard.down('w')
    }
    await wait(() => self().hold === 2, 'grab', 5000)
    if (phone) await finger('touchMove', stick, grip)
    else await page.keyboard.up('w')
    await wait(() => b.net.players[2]?.flags & 64, 'second player was held')
    await delay(210)
  }
  await approach()
  await shot(page, 'party-hold')
  if (phone) {
    await finger('touchMove', stick, { ...grip, y: grip.y - 88 })
    await finger('touchEnd')
  } else {
    await page.keyboard.press('j', { delay: 160 })
    await page.keyboard.up('i')
  }
  await wait(() => !self().hold && self().anim === 7 && self().hit === 1 && other().flags & 16, 'throw')
  await wait(() => b.net.players[1]?.hit === 1, 'throw replicated')
  await delay(900)
  await approach()
  if (phone) await finger('touchEnd')
  else await page.keyboard.up('i')
  await wait(() => !self().hold && !(other().flags & 64), 'release')
  await delay(130)
  if (phone) await a.press('.strike[aria-keyshortcuts="J"]')
  else await page.keyboard.press('j')
  await wait(() => self().anim === 1 && self().hit === 2, 'punch')
  await wait(() => b.net.players[1]?.hit === 2, 'punch replicated')
  log('grab, throw, release and punch confirmed')
}

async function equip(a, b, slot, id) {
  if (phone) await a.press('.belt button:nth-child(' + slot + ')')
  else await a.page.keyboard.press(String(slot))
  await wait(() => a.net.players[1]?.item === id && b.net.players[1]?.item === id, 'both see ' + id)
  await delay(1400)
}
async function alternate(a) {
  if (phone) await a.press('.moves .secondary')
  else await a.page.keyboard.press('x', { delay: 36 })
}
async function extensions(a, b) {
  await wait(() => a.net.players[2]?.item === 9 && b.net.players[1]?.item === 4, 'restored kits')
  await alternate(a)
  await wait(() => b.net.players[1]?.flags & 64, 'suppressor detached')
  await shot(b.page, 'cs2-suppressor')
  // Replace a sidearm while the live round and the other client continue.
  if (phone) await a.press('.open-library')
  else await a.page.keyboard.press('b')
  await a.press('.library nav button:nth-child(2)')
  await a.press('.entry[data-id="29"]')
  await a.press('.library .apply')
  const changed = a.page.locator('.match[data-weapon="29"]')
  const failure = a.page.locator('.library [role=alert]')
  await changed.or(failure).first().waitFor()
  if (await failure.isVisible()) throw Error('Sidearm could not be equipped: ' + await failure.innerText())
  await changed.waitFor()
  await wait(() => b.net.players[1]?.item === 29, 'in-game sidearm replacement')
  await delay(1300)
  assert.equal(b.net.players[1].ammo, 30)
  assert.equal(b.net.players[1].flags & 64, 0)
  await equip(a, b, 3, 47)
  if (phone) await a.press('.moves .heavy')
  else await alternate(a)
  await wait(() => b.net.players[1]?.anim === 9, 'heavy knife')
  assert.equal(b.net.players[2].hp, 100)
  await equip(a, b, 1, 4)
  assert.ok(b.net.players[1].flags & 64)
  log('AWP, M4A1-S suppressor, dual pistols and dagger attack replicated')
}

async function deploy(a, b) {
  await equip(a, b, 4, 59)
  await alternate(a)
  await wait(() => b.net.throws[0]?.item === 59 && !b.net.throws[0].active, 'smoke flight')
  const { id, owner } = b.net.throws[0]
  assert.equal(owner, 1)
  await wait(() => a.net.throws[0]?.active && b.net.throws[0]?.active, 'smoke volume')
  assert.equal(a.net.throws[0].id, id)
  assert.deepEqual(a.net.throws[0], b.net.throws[0])
  assert.ok(a.net.fields && b.net.fields, 'both clients should receive the deployed smoke field')
  assert.equal(b.net.players[1].item, 4)
  await delay(900)
  await shot(a.page, 'cs2-smoke')
  await shot(b.page, 'cs2-smoke-remote')
  log('both browsers saw the same throw, smoke volume and auto-switch')
}

// --smoke-pair starts a fresh invitation with the two players facing each
// other. Observe uniforms as well as snapshots to detect stale render caches.
function watchDisruptions() {
  const api = WebGL2RenderingContext.prototype
  const lookup = api.getUniformLocation
  const upload = api.uniform1i
  const vectors = api.uniform4fv
  const refill = new WeakSet()
  const samples = window.refillCurve = []
  const locations = new WeakMap()
  const events = window.smokeProbe = { numTraces: [], numBlasts: [] }
  api.getUniformLocation = function (program, name) {
    const location = lookup.call(this, program, name)
    if (location && /^refill(\[0\])?$/.test(name)) refill.add(location)
    if (location && Object.hasOwn(events, name)) locations.set(location, events[name])
    return location
  }
  api.uniform1i = function (location, value) {
    const history = locations.get(location)
    if (history && (value || history.length) && history.at(-1)?.value !== value)
      history.push({ value, at: performance.now() })
    return upload.call(this, location, value)
  }
  // Three can retain a count of 1 across a reconnect. The changing HE
  // refill curve shows whether both clients are actually at the same age.
  api.uniform4fv = function (address, data) {
    if (refill.has(address) && samples.at(-1)?.[1] !== data[0])
      samples.push([performance.timeOrigin + performance.now(), data[0]])
    return vectors.apply(this, arguments)
  }
}
async function reconnectDuringBlast(a, b) {
  const { frames, id } = b.net
  const cloud = a.net.throws.find(t => t.item === 59).id
  const start = Date.now()
  await b.page.evaluate(() => window.dropGameLink())
  b.net.blasts = 0
  await wait(() => b.net.arrivals === 2 && b.net.frames > frames + 5 && b.net.blasts && b.net.fields === 2,
    'rejoin with smoke and active HE')
  assert.equal(b.net.id, id)
  assert.equal(b.net.code, a.net.code)
  assert.equal(b.net.throws.find(t => t.item === 59)?.id, cloud)
  log('same seat and active smoke restored, ms', Date.now() - start)
  const back = await b.page.evaluate(() => performance.timeOrigin + performance.now())
  await b.page.waitForFunction(t => window.refillCurve.some(([at, f]) => at > t && f > .005 && f < .98),
    back, { timeout: 4400 })
  return back
}
async function checkRefill(peers, back) {
  const [host, guest] = await Promise.all(peers.map(({ page }) => page.evaluate(() => window.refillCurve)))
  const errors = []
  for (const [t, fill] of guest) {
    if (t <= back || fill <= .008 || fill >= .99) continue
    const [at, value] = host.reduce((a, b) => Math.abs(a[0] - t) < Math.abs(b[0] - t) ? a : b)
    if (Math.abs(at - t) <= 64) errors.push(Math.abs(value - fill))
  }
  assert(errors.length >= 12, 'not enough matching refill samples')
  errors.sort((a, b) => a - b)
  const p95 = errors[Math.floor(errors.length * .95)]
  log('refill samples after reconnect', errors.length, 'P95/max difference', p95, errors.at(-1))
  assert(p95 < .08, 'clients disagree on smoke age')
}
async function approachCloud(b) {
  // Step forward from the second spawn so the underarm HE lands in
  // the centre of the cloud. Use live controls and authoritative positions.
  const origin = b.net.players[2].z
  const startMove = Date.now()
  const cdp = phone && await b.page.context().newCDPSession(b.page)
  if (phone) {
    const rect = await b.page.locator('.stick').boundingBox()
    const stick = { id: 1, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...stick, y: stick.y - 50 }] })
  } else await b.page.keyboard.down('w')
  await wait(() => b.net.players[2]?.z > origin + 2.68, 'approach the smoke')
  if (phone) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
  } else await b.page.keyboard.up('w')
  await delay(Math.max(520, 1620 - (Date.now() - startMove)))
}
async function smokePair(a, b) {
  const peers = [a, b]
  const capture = async (label) => {
    if (!shots) return
    await Promise.all(peers.map(({ page }, k) => page.screenshot({
      path: shots + '/smoke-' + label + '-' + k + '.png', timeout: 3000,
    })))
  }
  const rendered = async (key, closed, timeout = 3500) => Promise.all(peers.map(({ page }) =>
    page.waitForFunction(([key, closed]) => {
      const history = window.smokeProbe[key]
      return closed ? history.length > 1 && history.at(-1).value === 0 : history.some(x => x.value > 0)
    }, [key, closed], { timeout })))
  await deploy(a, b)
  await delay(880)
  await wait(() => !(a.net.players[2].flags & 2), 'spawn shield expired')
  if (phone) await a.press('.moves .crouch')
  else await a.page.keyboard.press('c')
  await wait(() => a.net.players[1].flags & 1, 'crouch')
  await delay(270)
  await capture('before')
  if (phone) await a.press('.moves .fire')
  else await a.page.keyboard.press('j', { delay: 21 })
  await wait(() => peers.every(v => v.net.traces), 'both peers receive bullet through smoke')
  await rendered('numTraces', false)
  await capture('bullet')
  await wait(() => peers.every(v => v.net.players[2].hp === 65), 'body hit through smoke')
  log('one bullet through smoke accepted, damage and tunnel on both peers')
  if (phone) await b.press('.belt button:nth-child(4)')
  else await b.page.keyboard.press('4')
  await wait(() => peers.every(v => v.net.players[2].item === 57), 'remote HE')
  await approachCloud(b)
  await rendered('numTraces', true)

  await alternate(b)
  await wait(() => peers.every(v => v.net.blasts), 'both peers receive HE in smoke')
  await rendered('numBlasts', false)
  const offset = b.net.blastOffset
  assert.equal(a.net.blastOffset, offset)
  assert(offset < 1.8, 'HE missed centre by ' + offset)
  log('HE distance to centre, metres', offset)
  await delay(200)
  await capture('blast')
  const back = reconnectSmoke && await reconnectDuringBlast(a, b)
  if (back) await capture('restored')
  await rendered('numBlasts', true, 8000)
  await capture('refill')
  if (back) await checkRefill(peers, back)
  for (const { page, net } of peers) {
    assert.ok(net.throws.some(v => v.item === 59 && v.active), 'cloud survives HE')
    const rejoined = reconnectSmoke && net === b.net
    assert.equal(net.arrivals, rejoined ? 2 : 1, 'unexpected connection count')
    assert.equal(net.fields, net.arrivals, 'one grid per connection')
    const probe = await page.evaluate(() => window.smokeProbe)
    assert.deepEqual(probe.numTraces.map(e => e.value), [1, 0])
    const blasts = probe.numBlasts.map(e => e.value)
    if (rejoined && blasts.length === 4) assert.deepEqual(blasts, [1, 0, 1, 0])
    else assert.deepEqual(blasts, [1, 0])
    const elapsed = events => Math.round(events.at(-1).at - events[0].at)
    log('peer', net.id, 'tunnel ms', elapsed(probe.numTraces), 'blast ms', elapsed(probe.numBlasts))
  }
}

async function shooter(a, b) {
  const { page, net } = a
  const self = () => net.players[1], other = () => net.players[2]
  const shoot = async () => phone ? a.press('.moves .fire') : page.keyboard.press('j', { delay: 21 })
  assert.equal(net.phase, 1)
  assert.equal(net.round, 1)
  assert(net.left > 550000 && net.left <= 600000)
  const { x, z, life } = other()
  await wait(() => !(other().flags & 2), 'spawn shield expired')
  if (phone) await a.press('.moves .crouch')
  else await page.keyboard.press('c')
  await wait(() => self().flags & 1, 'crouch')
  await delay(260)
  const sounds = await b.page.evaluate(() => window.audioStarts)
  await shoot()
  // Opposite private spawns are ~16 m apart. AK and M4A1-S deal 35 here.
  const full = arsenal ? 20 : 30
  await wait(() => self().ammo === full - 1 && other().hp === 65, 'body hit')
  await wait(() => b.net.players[2].hp === 65, 'damage shown to both')
  await b.page.locator('.health[aria-valuenow="65"]').waitFor()
  assert.equal(await page.locator('.kill-line, .fan .face').count(), 0, 'body hit cannot deal a card')
  await b.page.waitForFunction(n => window.audioStarts > n, sounds, { timeout: 2500 }).catch(async error => {
    log('listener missed shot', { sounds, heldSounds, ...await b.page.evaluate(() => ({
      starts: window.audioStarts, visibility: document.visibilityState,
    })) })
    throw error
  })
  if (slowAudio) {
    assert(heldSounds > 0, 'listener must still be waiting for the main sound bank')
    log('remote AK audible before the main bank arrived')
    audioGate.resolve()
  }
  log('remote shot sounded')
  if (bodyOnly) {
    await delay(650)
    await shoot()
    await wait(() => other().hp === 30, 'second body hit')
  } else {
    if (phone) await a.press('.moves .crouch')
    else await page.keyboard.press('c')
    await wait(() => !(self().flags & 1), 'stand')
  }
  await delay(650)
  await shoot()
  await wait(() => self().kills === 1 && !other().hp, 'elimination')
  await wait(() => a.net.impacts[2] && b.net.impacts[2], 'replicated lethal impulse', 900)
  assert.equal(a.net.impacts[2], b.net.impacts[2], 'both clients need the same lethal tick, ray and velocity')
  const impact = Buffer.from(a.net.impacts[2], 'hex')
  assert.equal(impact.readUInt16LE(6), bodyOnly ? 24000 : 31200)
  assert.equal((impact[2] >> 5) & 3, bodyOnly ? 2 : 3)
  await b.page.locator('.message', { hasText: '随机复活' }).waitFor({ timeout: 2200 })
  const name = arsenal ? 'M4A1 消音版' : 'AK-47'
  const note = b.page.locator('.defeat[data-impact="' + (bodyOnly ? 'body' : 'head') + '"]')
  await note.waitFor({ timeout: 1200 })
  const report = await note.locator('.details').innerText()
  assert(report.includes(name) && report.includes('玩家 01'))
  assert.equal(report.includes('爆头'), !bodyOnly)
  assert.equal(await b.page.locator('.match, .stick').count(), 0, 'no controls over the death camera')
  const line = '.kill-line.personal:has([data-weapon="' + name + '"])' + (bodyOnly ? ':not(:has(.headshot))' : ':has(.headshot)')
  await page.locator(line).waitFor({ timeout: 1500 })
  await b.page.locator(line).waitFor({ timeout: 1500 })
  assert.equal(await page.locator(line + ' .killer').textContent(), '你 01')
  assert.equal(await b.page.locator(line + ' .victim').textContent(), '你 02')
  assert.equal(await page.locator('.fan .face b').textContent(), '1')
  await delay(250)
  for (const tab of [page, b.page]) {
    await tab.waitForFunction(() => {
      const row = document.querySelector('.kill-line')
      if (!row || Number(getComputedStyle(row).opacity) < .95) return false
      const rect = row.getBoundingClientRect()
      return rect.top >= 0 && rect.top < innerHeight * .3 && rect.right <= innerWidth && rect.left > innerWidth * .5
    }, null, { timeout: 950 })
  }
  await shot(page, 'cs2-card')
  await shot(b.page, 'cs2-eliminated')
  await wait(() => other().life !== life && other().hp === 100 && other().deaths === 1, 'respawn')
  assert(Math.hypot(other().x - x, other().z - z) >= 8)
  assert(other().flags & 2)
  await wait(() => b.net.players[2]?.life === other().life, 'respawn replicated')
  assert(!a.net.impacts[2] && !b.net.impacts[2], 'no stale impulse after respawn')
  await b.page.locator('.defeat').waitFor({ state: 'detached', timeout: 1000 })
  assert.equal(await b.page.locator('.fan .face').count(), 0)
  assert.equal(await page.locator('.kill-line').count(), 1, 'do not repeat the death every snapshot')
  if (phone) await a.press('.moves .reload')
  else await page.keyboard.press('r')
  await wait(() => self().ammo === full, 'reload')
  log('body hit, kill, spawn shield, random respawn, reload confirmed')
}

try {
  for (const mode of ['party', 'cs2']) {
    if ((arsenal || slowAudio || process.argv.includes('--only-cs2')) && mode !== 'cs2') continue
    if (process.argv.includes('--only-party') && mode !== 'party') continue
    const a = await visit(mode)
    if (mode === 'cs2') assert.equal(a.net.phase, 0)
    await a.menu()
    await a.press('.invite-copy')
    const copied = new URL(await a.page.evaluate(() => window.copiedInvite))
    assert.equal(copied.origin, new URL(website).origin)
    assert.equal(copied.pathname, '/game/3d')
    assert.equal(copied.searchParams.get('mode'), mode === 'cs2' ? 'cs2' : 'walk')
    assert.equal(copied.searchParams.get('scene'), mode === 'cs2' ? 'real' : null)
    assert.equal(copied.searchParams.get('room'), a.net.code)
    await a.press('.tour-menu .main-action')
    const b = await visit(mode, copied.searchParams.get('room'))
    if (mode === 'cs2') {
      if (phone) await b.press('.moves .quiet')
      else await b.page.keyboard.press('ShiftLeft')
    }
    await a.page.bringToFront()
    await wait(() => !!a.net.players[2] && !!b.net.players[1], 'mutual visibility')
    await delay(1120)
    await shot(a.page, mode + '-together')
    const same = a.net.code
    if (smokePeers) await smokePair(a, b)
    else {
      if (mode === 'party') await party(a, b)
      else {
        if (arsenal) await extensions(a, b)
        await shooter(a, b)
        if (arsenal) await deploy(a, b)
      }
      const before = a.net.players[1], frames = a.net.frames
      await a.page.evaluate(() => window.dropGameLink())
      await wait(() => a.net.arrivals === 2 && a.net.frames > frames + 3, 'reconnect')
      assert.equal(a.net.code, same)
      assert.equal(a.net.id, 1)
      assert.equal(a.net.players[1].kills, before.kills)
      assert.equal(a.net.players[1].life, before.life)
      if (arsenal) {
        assert.equal(a.net.throws[0]?.item, 59)
        assert.equal(a.net.players[1].ammo, 20)
      }
      if (mode === 'cs2') {
        await a.page.locator('.medal[data-kills="1"]').waitFor()
        assert.equal(await a.page.locator('.kill-line').count(), 0, 'do not replay a frag after reconnect')
        assert.equal(await a.page.locator('.fan .face').count(), 1)
        log(bodyOnly ? 'body kill' : 'headshot', 'credited weapon, both feeds, card and reconnect confirmed')
      } else assert.equal(await a.page.locator('.medal, .kill-feed').count(), 0)
      log(mode, 'seat and score restored')
    }
    await a.menu()
    await a.page.locator('.room-panel .leave').waitFor()
    assert.equal(await a.page.locator('.code').innerText(), same)
    await shot(a.page, mode + '-room')
    await a.press('.room-panel .leave')
    await wait(() => !b.net.players[1], 'seat freed')
    await a.page.locator('.room-bar').waitFor({ state: 'detached' })
    await b.page.bringToFront()
    await b.menu()
    await b.press('.room-panel .leave')
    await Promise.all([a.page.close(), b.page.close()])
    log(mode, 'left both rooms')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.error('Room check failed', e.message, errors)
  for (const [i, ctx] of browser.contexts().entries()) {
    const p = ctx.pages()[0]
    if (p) await shot(p, 'fail-' + i).catch(() => {})
  }
  throw e
} finally {
  audioGate.resolve()
  await browser.close()
}
