// One document and one world even if the kit arrives after a rotation.
;async (page) => {
  const errors = []
  let documents = 0,
    starts = 0,
    atlas = 0,
    resume,
    early = false
  const stalled = new Promise((resolve) => (resume = resolve))
  const url = new URL('/game/3d?map=binhai&at=主楼&scene=real&mode=cs2', page.url())
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (req) => {
    if (req.resourceType() === 'document') documents++
    if (/-light-v\d+\.bin/.test(req.url())) atlas++
  })
  await page.addInitScript(() => {
    // Safari does not provide a device-memory estimate.
    Object.defineProperty(navigator, 'deviceMemory', { value: undefined })
    const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
    window.stats = { renderers: 0, arrivals: 0, lost: 0, frames: 0, maxSurface: 0, shadow: 0 }
    const stats = window.stats
    window.addEventListener('webglcontextlost', () => stats.lost++, true)
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node.nodeType === 1 && (node.matches('.arrival') || node.querySelector('.arrival')))
            stats.arrivals++
    }).observe(document, { childList: true, subtree: true })
    events.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer.isWebGLRenderer) return
      stats.renderers++
      const original = renderer.render
      renderer.render = function (scene, camera) {
        const canvas = renderer.domElement
        stats.maxSurface = Math.max(stats.maxSurface, canvas.width * canvas.height)
        if (scene.isScene && camera.isPerspectiveCamera && camera.far >= 600 && scene.children.length > 20) {
          stats.frames++
          stats.shadow = scene.children.find((o) => o.isDirectionalLight)?.shadow.mapSize.x
        }
        return original.apply(this, arguments)
      }
    })
  })
  const kit = /\/(?:strafe(?:-[\w-]+)?\.bin|viewmodels(?:-[\w-]+)?\.glb)(?:\?.*)?$/
  await page.route(kit, async (route) => {
    const req = route.request()
    if (req.resourceType() === 'fetch') {
      if (!req.headers().range || req.headers().range.startsWith('bytes=0-')) {
        starts++
        if (!(await page.evaluate(() => window.stats.frames))) early = true
      }
      await stalled
    }
    await route.continue()
  })
  const mode = (name) => page.locator('.mode').getByRole('button', { name, exact: true })
  const belt = page.locator('.match .belt')
  try {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.tour.real:not(:has(.loading)) .kit-notice').waitFor({ timeout: 90000 })
    await page.waitForFunction(() => window.stats.frames > 0)
    await page.evaluate(() => ((window.firstCanvas = document.querySelector('.viewport')), true))
    // Leaving and returning during the download must join the same request.
    await mode('步行').tap()
    await page.locator('.kit-notice').waitFor({ state: 'hidden' })
    await mode('CS2 模式').tap()
    await page.locator('.kit-notice').waitFor()
    await page.setViewportSize({ width: 402, height: 874 })
    await page.waitForFunction(() => window.firstCanvas.height > window.firstCanvas.width)
  } finally {
    resume()
  }
  await belt.waitFor({ timeout: 90000 })
  await page.setViewportSize({ width: 874, height: 402 })
  await page.waitForFunction(() => window.firstCanvas.width > window.firstCanvas.height)
  for (let i = 0; i < 3; i++) {
    await mode('步行').tap()
    await belt.waitFor({ state: 'hidden' })
    await mode('CS2 模式').tap()
    await belt.waitFor()
  }
  const stats = await page.evaluate(() => ({
    ...window.stats,
    same: window.firstCanvas === document.querySelector('.viewport'),
  }))
  if (
    documents !== 1 ||
    starts !== 1 ||
    early ||
    atlas ||
    stats.renderers !== 1 ||
    stats.arrivals !== 1 ||
    !stats.same ||
    stats.lost ||
    !stats.frames ||
    stats.shadow !== 1280 ||
    stats.maxSurface > 780000
  )
    throw Error(JSON.stringify({ documents, starts, early, atlas, stats }))
  if (errors.length) throw Error(errors.join(' | '))
  return { documents, starts, atlas, ...stats }
}
