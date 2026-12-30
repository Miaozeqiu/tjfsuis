// Small devices must enter even if the browser denies tab storage.
;async (page) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const url = new URL('/game/3d?map=machangdao&scene=real&mode=walk', page.url())
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 4 })
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage unavailable', 'SecurityError')
      },
    })
  })
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.tour.real:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  const canvas = page.locator('canvas.viewport')
  if (new URL(page.url()).searchParams.get('map') !== 'binhai' ||
      await canvas.getAttribute('aria-label') !== '滨海校区三维漫游')
    throw Error('Unexpected campus on a legacy mobile bookmark')
  await page.locator('.mode .active', { hasText: '步行' }).waitFor({ state: 'attached' })
  const sizes = [await canvas.evaluate((c) => [c.width, c.height])]
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas.viewport')
    return canvas.height > canvas.width
  })
  sizes.push(await canvas.evaluate((c) => [c.width, c.height]))
  if (sizes.some(([w, h]) => w * h > 390000 || w * h < 300000))
    throw Error('Unexpected canvas sizes ' + sizes)
  const previous = await canvas.evaluateHandle((c) => c.getContext('webgl2'))
  await page.locator('.menu-toggle').tap()
  await page.getByRole('button', { name: '猛兽派对', exact: true }).tap()
  await page.locator('.tour.cartoon:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  if (!(await previous.evaluate((gl) => gl.isContextLost()))) throw Error('Old campus still owns its context')
  await previous.dispose()
  await page.goBack()
  await page.locator('.tour.real:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  if (errors.length) throw Error(errors.join(' | '))
  return { sizes, restrictedStorage: true, released: true }
}
