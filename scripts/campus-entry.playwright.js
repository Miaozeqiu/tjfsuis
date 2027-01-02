// A stale bookmark must not fetch a closed map or remount a second scene.
;async (page) => {
  const origin = new URL(page.url()).origin
  const errors = []
  let documents = 0
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (request.resourceType() === 'document') documents++
    else if (/^\/api\/game\/maps?|\/game\/examples|\/game\/maps\/.*(?:beach|island|desert)|machangdao|\/M36\./i.test(path))
      errors.push('Unexpected request ' + path)
  })
  const open = async (path) => {
    const prior = documents
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' })
    await page.locator('canvas.screen[aria-label="滨海校区"]').waitFor()
    await page.waitForFunction(() => window.__tjfsu?.getState().camera.x >= 0)
    const url = new URL(page.url())
    if (documents !== prior + 1 || url.pathname !== '/game' ||
      (url.searchParams.has('map') && url.searchParams.get('map') !== 'binhai')) throw Error('Route ' + url)
    return url
  }
  await page.evaluate(() => localStorage.setItem('tjfsu.favorites.machangdao', '["钟楼"]'))
  const bookmarks = ['/game', '/game?map=machangdao&at=钟楼&view=clock#old', '/game?map=farm',
    '/game?map=vanilla_beach', '/game?map=forest', '/game?map=custom_solo',
    '/game?map=machangdao&map=binhai', '/game?map', '/game?map=binhai&at=校车站']
  for (const path of bookmarks) {
    const url = await open(path)
    if (path.endsWith('#old') && (url.hash !== '#old' || url.searchParams.has('at') || url.searchParams.has('view')))
      throw Error('Stale map position')
  }
  await page.locator('.action-hint', { hasText: '校车站' }).waitFor({ state: 'attached' })
  await page.keyboard.press('e')
  await page.locator('.status', { hasText: '校车站' }).waitFor()
  await page.keyboard.press('Escape')
  const menu = page.locator('.walk-menu')
  await menu.waitFor()
  if (await menu.locator('select').count() || !/滨海校区/.test(await menu.innerText())) throw Error('Pixel menu')
  const pixel = await page.locator('canvas.screen').elementHandle()
  await menu.getByRole('link', { name: '猛兽派对' }).click()
  await page.locator('.tour.cartoon:not(:has(.loading)) .map-caption strong', { hasText: '校车站' })
    .waitFor({ state: 'attached', timeout: 90000 })
  if (await pixel.evaluate(c => c.width || window.__tjfsu)) throw Error('Pixel buffers retained')
  await pixel.dispose()
  await page.keyboard.press('e')
  await page.keyboard.press('Escape')
  const tour = page.locator('.tour-menu')
  await tour.waitFor()
  if (await page.locator('a.shuttle').count() || /马场道|乘车去/.test(await tour.innerText()))
    throw Error('3D menu offers a closed campus')
  await tour.getByRole('link', { name: /返回 2D/ }).click()
  await page.locator('.action-hint', { hasText: '校车站' }).waitFor({ state: 'attached' })
  if (documents !== bookmarks.length || await page.evaluate(() => localStorage.getItem('tjfsu.favorites.machangdao')) !== '["钟楼"]')
    throw Error('Unexpected navigation or save change')
  // The default scene needs WebGL, but its escape route must work without it.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return /webgl/i.test(kind) ? null : getContext.call(this, kind, ...args)
    }
  })
  await page.goto(origin + '/?at=阅新广场&mode=overview#campus')
  const fallback = page.getByRole('link', { name: '返回 2D 地图' })
  await fallback.waitFor()
  const entry = new URL(page.url())
  if (entry.pathname !== '/game/3d' || entry.searchParams.get('at') !== '阅新广场' ||
      entry.searchParams.get('mode') !== 'overview' || entry.hash !== '#campus')
    throw Error('Lost explicit entry options')
  await fallback.click()
  await page.locator('canvas.screen[aria-label="滨海校区"]').waitFor()
  if (new URL(page.url()).pathname !== '/game' || documents !== bookmarks.length + 1)
    throw Error('3D fallback did not stay on the pixel map')
  if (errors.length) throw Error(errors.join(' | '))
  return { bookmarks: bookmarks.length, oneDocumentPerVisit: true, roundTrip: true, webglFallback: true }
}
