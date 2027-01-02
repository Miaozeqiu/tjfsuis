// A CS2 deep link must let the visitor move and leave the mode even with a
// stalled model. Its late arrival must neither switch modes nor fetch twice.
async page => {
  const url = new URL('/game/3d?scene=real&map=binhai&at=阅新广场&mode=cs2', page.url())
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
    events.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer.isWebGLRenderer) return
      const draw = renderer.render
      renderer.render = function (scene, camera) {
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 620 && camera.near === 0.18)
          window.eye = camera.position.toArray()
        return draw.apply(this, arguments)
      }
    })
  })
  let resume, downloads = 0
  const stalled = new Promise(resolve => (resume = resolve))
  const file = /\/(?:strafe(?:-[\w-]+)?\.bin|viewmodels(?:-[\w-]+)?\.glb)(?:\?.*)?$/
  await page.route(file, async route => {
    const req = route.request()
    if (req.resourceType() === 'fetch') {
      const range = req.headers().range
      if (!range || range.startsWith('bytes=0-')) downloads++
      await stalled
    }
    await route.continue()
  })
  const done = page.waitForResponse(res => res.request().resourceType() === 'fetch' && file.test(res.url()),
    { timeout: 120000 })
  const walking = page.locator('.mode .active', { hasText: '步行' })
  try {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.tour.real:not(:has(.loading)) .kit-notice', { hasText: '正在载入' })
      .waitFor({ timeout: 90000 })
    await page.waitForFunction(() => !!window.eye)
    const eye = await page.evaluate(() => window.eye)
    await page.keyboard.down('d')
    try {
      await page.waitForFunction(([x, , z]) => Math.hypot(window.eye[0] - x, window.eye[2] - z) > .2, eye)
    } finally {
      await page.keyboard.up('d')
    }
    await page.keyboard.press('t')
    await walking.waitFor()
  } finally {
    resume()
  }
  await (await done).finished()
  await page.waitForTimeout(500)
  if (!(await walking.count()) || await page.locator('.match, .kit-notice').count())
    throw Error('Late load unexpectedly changed walking mode')
  await page.keyboard.press('y')
  await page.locator('.match .belt').waitFor({ timeout: 60000 })
  if (downloads !== 1) throw Error('Unexpected model starts ' + downloads)
  if (errors.length) throw Error(errors.join(' | '))
  return { downloads, walkedBeforeReady: true, lateLoad: true }
}
