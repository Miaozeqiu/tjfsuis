// Equipment is optional. Verify a failed request leaves a usable walk and
// that a slow, late request cannot switch the user back to a mode they left.
async page => {
  const url = new URL('/game/3d?scene=real&map=binhai&at=阅新广场&mode=walk', page.url())
  const ready = () => page.locator('.tour.real:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  const mode = name => page.locator('.mode').getByRole('button', { name, exact: true })
  const loadout = page.locator('.loadout strong')
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  // A reset on the grass texture must not cancel startup or reload its neighbours.
  let grassRequests = 0, normalRequests = 0
  await page.route(/\/leafy_grass(_nor_gl)?\.jpg(?:\?.*)?$/, route => {
    if (route.request().url().includes('leafy_grass_nor_gl')) normalRequests++
    else if (++grassRequests === 1) return route.abort('connectionreset')
    return route.continue()
  })
  let attempts = 0
  let atlases = 0, truncate = false
  await page.route(/\/binhai-light-v\d+\.bin(?:\?.*)?$/, route => {
    atlases++
    // Simulate a truncated lightmap on the final walk. The kit must work
    // independently and re-entering the mode should retry just the atlas.
    return truncate ? route.fulfill({ body: 'truncated' }) : route.continue()
  })
  let finish
  const delayed = new Promise(r => (finish = r))
  const binary = /\/field(?:-[\w-]+)?\.bin(?:\?.*)?$/
  await page.route(binary, async route => {
    // Vite also requests a JS module that exports the asset URL.
    if (route.request().resourceType() !== 'fetch') return route.continue()
    attempts++
    if (attempts === 1) return route.fulfill({ status: 503, body: '' })
    if (attempts === 2) await delayed
    await route.continue()
  })
  const csFile = /\/(?:strafe(?:-[\w-]+)?\.bin|viewmodels(?:-[\w-]+)?\.glb)(?:\?.*)?$/
  let csRequests = 0
  let resume
  const late = new Promise(done => (resume = done))
  await page.route(csFile, async route => {
    if (route.request().resourceType() !== 'fetch') return route.continue()
    csRequests++
    if (csRequests === 1) await late
    if (csRequests === 2 || csRequests === 3) return route.fulfill({ status: 503, body: '' })
    await route.continue()
  })
  await page.goto(url.href)
  await ready()
  if (grassRequests !== 2 || normalRequests !== 1) throw Error('Expected only the interrupted texture to retry')
  if (attempts || csRequests || atlases) throw Error('Walk fetched equipment or lightmaps')
  await mode('COD 模式').click()
  await page.getByRole('button', { name: /武器加载失败/ }).waitFor()
  await page.locator('.mode .active', { hasText: '步行' }).waitFor()
  const pending = page.waitForRequest(req => req.resourceType() === 'fetch' && binary.test(req.url()))
  await page.getByRole('button', { name: /武器加载失败，重新加载/ }).click()
  const request = await pending
  try {
    await page.locator('.kit-notice', { hasText: '正在载入' }).waitFor()
    await mode('步行').click()
  } finally {
    finish()
  }
  const response = await request.response()
  if (!response?.ok()) throw Error('Second download failed')
  await response.finished()
  await page.waitForTimeout(400)
  if ((await loadout.count()) || (await page.locator('.kit-notice').count()))
    throw Error('Stale load changed the mode')
  await mode('COD 模式').click()
  await loadout.filter({ hasText: 'HK416' }).waitFor()
  if (attempts !== 2 || grassRequests !== 2) throw Error('Did not reuse the pending download or campus')
  if (csRequests || atlases) throw Error('COD loaded both sets')
  const cs = page.locator('.match .belt')
  const next = page.waitForRequest(req => req.resourceType() === 'fetch' && csFile.test(req.url()))
  const atlas = page.waitForRequest(/\/binhai-light-v\d+\.bin(?:\?.*)?$/)
  await mode('CS2 模式').click()
  const waiting = await next
  try {
    await page.locator('.kit-notice').waitFor()
    await atlas
    await mode('COD 模式').click()
    await loadout.waitFor()
  } finally {
    resume()
  }
  await (await waiting.response()).finished()
  await page.waitForTimeout(350)
  if ((await cs.count()) || !(await loadout.count())) throw Error('Stale CS2 response replaced COD')
  await mode('CS2 模式').click()
  await cs.waitFor()
  if (csRequests !== 1 || attempts !== 2 || atlases !== 1) throw Error('Mode cache miss')
  await page.goto(url.href)
  await ready()
  await mode('CS2 模式').click()
  const retry = page.getByRole('button', { name: /武器加载失败，重新加载/ })
  await retry.waitFor()
  await page.locator('.mode .active', { hasText: '步行' }).waitFor()
  const visit = await page.evaluate(() => performance.timeOrigin)
  await retry.click()
  const reload = page.getByRole('button', { name: /武器加载失败，刷新重试/ })
  await reload.waitFor()
  if (csRequests !== 3 || visit !== await page.evaluate(() => performance.timeOrigin))
    throw Error('First equipment retry reloaded the page')
  await reload.click()
  await cs.waitFor({ timeout: 90000 })
  if (csRequests !== 4 || attempts !== 2 || new URL(page.url()).searchParams.get('mode') !== 'cs2')
    throw Error('Retry used the wrong equipment')
  // A real-scene URL reached via the cartoon campus may retain its actor.
  // Exercise the toolbar from a cold walk, then suspend and resume via the map.
  url.searchParams.set('actor', 'nemo')
  const loaded = atlases
  await page.setViewportSize({ width: 1076, height: 1023 })
  await page.goto(url.href)
  await ready()
  if (attempts !== 2 || csRequests !== 4 || atlases !== loaded) throw Error('Walk requested a loadout early')
  truncate = true
  await mode('CS2 模式').click()
  await cs.waitFor()
  await cs.getByRole('button', { name: '蝴蝶刀', exact: true }).click()
  const knife = cs.getByRole('button', { name: '蝴蝶刀', exact: true, pressed: true })
  await knife.waitFor()
  await page.keyboard.press('m')
  await page.getByRole('searchbox').waitFor()
  await page.keyboard.press('Escape')
  await knife.waitFor()
  if (atlases !== loaded + 1) throw Error('Repeated lightmap request on a single visit')
  truncate = false
  const retryAtlas = page.waitForResponse(/\/binhai-light-v\d+\.bin(?:\?.*)?$/)
  // Force both transitions into one display interval. The retry must
  // depend on entering the mode, even if no walking frame is drawn.
  const modes = await page.evaluate(async () => {
    const seen = []
    for (const key of ['t', 'y']) {
      for (const event of ['keydown', 'keyup'])
        window.dispatchEvent(new KeyboardEvent(event, { key, code: 'Key' + key.toUpperCase() }))
      await Promise.resolve()
      seen.push(document.querySelector('.mode .active')?.textContent.trim())
    }
    return seen
  })
  if (modes.join('/') !== '步行/CS2') throw Error('Missed quick mode transition ' + modes)
  await knife.waitFor()
  if (!(await retryAtlas).ok() || atlases !== loaded + 2) throw Error('Missing lightmap retry')
  await page.keyboard.press('t')
  await cs.waitFor({ state: 'detached' })
  await page.locator('.mode .active', { hasText: '步行' }).waitFor()
  await page.keyboard.press('y')
  await knife.waitFor()
  if (atlases !== loaded + 2) throw Error('Re-fetched a successful lightmap')
  if (attempts !== 2 || csRequests !== 5) throw Error('Walk round trip downloaded another loadout')
  if (errors.length) throw Error(errors.join(' | '))
  return { attempts, csRequests, atlases, fallback: true, lateLoad: true, walkRoundTrip: true }
}
