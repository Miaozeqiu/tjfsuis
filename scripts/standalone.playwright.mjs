// Exercise the same routes as a fresh clone, with only the local web server.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

const built = process.argv.includes('--preview')
for (const key of ['VITE_API_BASE', 'VITE_ARENA_URL', 'VITE_CAMPUS_PRINTS', 'VITE_PIXEL_PACK', 'CAMPUS_PUBLIC_DIR', 'CAMPUS_KIT_DIR', 'CAMPUS_PROJECT_DIR'])
  process.env[key] = ''
process.env.VITE_ASSET_BASE = '/'
const options = { host: '127.0.0.1', port: 0, strictPort: false, open: false }
const server = built
  ? await preview({ preview: options })
  : await createServer({ server: { ...options, hmr: false, watch: null } })
let browser
try {
  if (!built) await server.listen()
  const origin = new URL(server.resolvedUrls.local[0]).origin
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ locale: 'zh-CN', serviceWorkers: 'block', reducedMotion: 'reduce' })
  const errors = []
  const runtimeRequests = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (/\/(viewmodels|kit-sounds)(-[^/]+)?\.(glb|bin)$/.test(path)) runtimeRequests.push(path)
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || /^\/(api|play)(\/|$)/.test(url.pathname)) {
      errors.push('Unexpected request ' + url.href)
      return route.abort()
    }
    return route.continue()
  })
  await page.routeWebSocket('**/*', socket => {
    const url = new URL(socket.url())
    // Vite's dev client keeps a same-origin socket for reloads.
    if (!built && url.host === new URL(origin).host && url.pathname === '/' && url.searchParams.has('token')) {
      socket.connectToServer()
      return
    }
    errors.push('Unexpected socket ' + url.origin + url.pathname)
    return socket.close()
  })
  // The first visit must reach the companion without mounting the pixel
  // map first or starting a second document to perform the redirect.
  let documents = 0
  let loadedPixelMap = false
  const record = request => {
    if (request.resourceType() === 'document') documents++
    if (request.url().includes('PixelWalkPage')) loadedPixelMap = true
  }
  page.on('request', record)
  await page.goto(origin + '/')
  await page.locator('.tour.cartoon:not(:has(.loading)) .tricks').waitFor({ state: 'attached', timeout: 90000 })
  page.off('request', record)
  const home = new URL(page.url())
  assert.equal(home.pathname, '/game/3d')
  assert.equal(home.searchParams.get('map'), 'binhai')
  assert.equal(home.searchParams.get('mode'), 'walk')
  assert.equal(home.searchParams.has('room'), false)
  assert.equal(documents, 1)
  assert.equal(loadedPixelMap, false)
  assert.deepEqual(errors, [])
  console.log('Home opens the Binhai companion directly')
  await page.goto(origin + '/game?map=binhai&at=主楼')
  await page.locator('canvas.screen[aria-label="滨海校区"]').waitFor()
  if (!built) {
    const api = await page.evaluate(async () => {
      const { listPlayableMaps, fetchGameMap, streamChat } = await import('/src/api.ts')
      return [await listPlayableMaps(), await fetchGameMap(), await streamChat([], {}).catch(e => e.message)]
    })
    assert.deepEqual(api, [[], null, '校园问答暂不可用'])
  }
  assert.deepEqual(errors, [])
  console.log('2D campus ready')
  for (const scene of ['cartoon', 'real']) {
    const path = '/game/3d?map=binhai&mode=walk&at=主楼&room=ABCDEFGH23&scene=' + scene
    await page.goto(origin + path)
    await page.locator(`.tour.${scene}:not(:has(.loading)) canvas.viewport`).waitFor({ timeout: 90000 })
    const menu = page.locator('dialog.tour-menu[open]')
    await page.keyboard.press('p')
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    assert.equal(await menu.count(), 0, 'Room invitation or P should have no effect')
    await page.keyboard.press('Escape')
    await menu.waitFor()
    assert.equal(await menu.locator('[aria-keyshortcuts="P"], .online-link').count(), 0)
    assert.doesNotMatch(await menu.innerText(), /联机|加入房间/)
    await page.keyboard.press('h')
    await menu.locator('#menu-title').filter({ hasText: /说明/ }).waitFor()
    assert.doesNotMatch(await menu.innerText(), /联机|加入房间/)
    assert.deepEqual(errors, [])
    console.log(scene, 'ready, single player only')
  }
  assert.deepEqual(runtimeRequests, [], 'Walking should not load the CS2 rig or sounds')
  await page.goto(origin + '/game/3d?map=binhai&scene=real&mode=cs2&at=阅新广场')
  await page.locator('.tour:not(:has(.loading)) .match .open-library').waitFor({ timeout: 90000 })
  assert.ok(runtimeRequests.some(path => path.endsWith('.glb')), 'CS2 should load the bundled rig')
  console.log('CS2 runtime ready, loaded on demand')
  await page.close()
  assert.deepEqual(errors, [])
  console.log('No API, room or external requests')
} finally {
  await browser?.close()
  await server.close()
}
