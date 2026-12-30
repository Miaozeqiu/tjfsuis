// Process eviction is outside the page. Emulate the tab-local state it
// leaves behind, then exercise a real context loss and an asset failure.
;async (page) => {
  const origin = page.url()
  const url = new URL('/game/3d?map=binhai&scene=real&mode=walk&at=阅新广场', origin)
  const key = 'campus.real.starting.binhai'
  const errors = []
  let documents = 0,
    assets = 0
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (req) => {
    if (req.resourceType() === 'document' && req.url().includes('/game/3d')) documents++
    if (/\/game\/real\//.test(req.url())) assets++
  })
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: undefined }))
  const enter = async (lite) => {
    await page.goto(origin)
    await page.evaluate(
      ([key, lite]) => {
        sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), lite }))
      },
      [key, lite],
    )
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  }
  const retry = page.getByRole('button', { name: '轻量重试' })
  const ready = () => page.locator('.tour.real:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  const lite = () =>
    page.locator('canvas.viewport').evaluate((c) => c.width * c.height <= 390000 && c.width > 0)
  await enter(true)
  await retry.waitFor()
  if (assets || documents !== 1) throw Error('Repeated interruption restarted the campus')
  await enter(false)
  await ready()
  if (!(await lite())) throw Error('Interrupted visit did not recover in lightweight mode')
  await page
    .locator('canvas.viewport')
    .evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await retry.waitFor()
  if (documents !== 2) throw Error('Context loss triggered an automatic reload')
  await retry.tap()
  await page.waitForURL(/quality=lite/)
  await ready()
  if (documents !== 3 || !(await lite()))
    throw Error('Manual recovery did not start a single lightweight visit')
  await page.goto(origin)
  if (await page.evaluate((key) => sessionStorage.getItem(key), key))
    throw Error('Page exit left a stale marker')
  let failures = 0
  await page.route(/\/campus-trees\.glb(?:\?.*)?$/, (route) => {
    failures++
    return route.abort()
  })
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await retry.waitFor({ timeout: 60000 })
  if (documents !== 4 || failures !== 2) throw Error('Required asset failure did not stop after one retry')
  if (errors.length) throw Error(errors.join(' | '))
  return { documents, failures, stoppedLoop: true, manualRecovery: true }
}
