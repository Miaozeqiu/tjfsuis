// Exercise real pointer events in the campus. Observe draw calls without
// adding a test API to the tour or to the production shader.
;async (page) => {
  const tab = await page
    .context()
    .browser()
    .newPage({
      viewport: { width: 1040, height: 680 },
      deviceScaleFactor: 2,
      reducedMotion: 'no-preference',
      serviceWorkers: 'block',
    })
  const failures = []
  tab.on('pageerror', (e) => failures.push(e.message))
  tab.on('console', (msg) => {
    if (msg.type() === 'error' || /GL_INVALID|WebGL: INVALID|Shader Error/.test(msg.text()))
      failures.push(msg.text().slice(0, 200))
  })
  try {
    await tab.addInitScript(() => {
      const stats = (window.waterStats = { hits: 0, active: false, frames: 0, cube: false, native: false })
      const observer = (window.__THREE_DEVTOOLS__ = new EventTarget())
      observer.addEventListener('observe', ({ detail: renderer }) => {
        if (!renderer.isWebGLRenderer) return
        const draw = renderer.render
        let lake
        renderer.render = function (scene, camera) {
          if (scene.name === 'water-hit-test') stats.hits++
          if (scene.name === 'water-disturbance') stats.frames++
          const result = draw.apply(this, arguments)
          if (!scene.isScene || !camera.isPerspectiveCamera || camera.far < 600) return result
          lake ??= scene.getObjectByName('campus-water')
          if (!lake || camera === lake.camera || scene !== lake.parent) return result
          const u = lake.material.uniforms
          stats.cube = !!u.lakeSky.value?.isCubeTexture
          stats.active = u.disturbed.value
          stats.native = u.opaqueColour.value?.image.width === renderer.domElement.width
          stats.steps = u.traceSteps.value
          return result
        }
      })
    })
    const url = new URL('/game/3d?map=binhai&scene=real&mode=orbit&at=映清湖&view=spangle', page.url())
    await tab.goto(url.href, { waitUntil: 'domcontentloaded' })
    await tab.locator('.tour.real:not(:has(.loading)) canvas.viewport').waitFor({ timeout: 95000 })
    await tab.waitForFunction(() => window.waterStats.cube && window.waterStats.native)
    const read = () => tab.evaluate(() => window.waterStats)
    const mouse = tab.mouse
    await mouse.move(510, 454)
    await mouse.down()
    await mouse.move(561, 474, { steps: 4 })
    await mouse.move(510, 454, { steps: 4 })
    await mouse.up()
    await tab.waitForTimeout(180)
    if ((await read()).hits) throw Error('Orbit drag made a splash')
    await mouse.click(510, 454)
    await tab.waitForFunction(() => window.waterStats.frames >= 3)
    const desktop = await read()
    if (desktop.hits !== 1 || !desktop.active || desktop.steps !== 24) throw Error(JSON.stringify(desktop))
    await tab.waitForFunction(() => !window.waterStats.active && window.waterStats.native)
    await tab.setViewportSize({ width: 390, height: 844 })
    await tab.emulateMedia({ reducedMotion: 'reduce' })
    await tab.waitForFunction((old) => window.waterStats.steps < old, desktop.steps)
    const client = await tab.context().newCDPSession(tab)
    // Start on a desktop, then attach a touchscreen. A coarse pointer at
    // initial navigation now selects the mobile budget even in landscape.
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    const touch = (type, ...points) =>
      client.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
    await touch('Start', [164, 521], [231, 495])
    await touch('Move', [150, 551], [248, 465])
    await touch('End')
    await tab.waitForTimeout(200)
    if ((await read()).hits !== 1) throw Error('Pinch zoom made a splash')
    await touch('Start', [170, 530])
    await touch('End')
    await tab.waitForFunction(() => window.waterStats.hits === 2 && window.waterStats.active)
    const mobile = await read()
    if (mobile.steps !== 13 || !mobile.native) throw Error(JSON.stringify(mobile))
    await tab.setViewportSize({ width: 874, height: 402 })
    await tab.reload({ waitUntil: 'domcontentloaded' })
    await tab.locator('.tour.real:not(:has(.loading)) canvas.viewport').waitFor({ timeout: 95000 })
    await tab.waitForFunction(() => window.waterStats.cube && window.waterStats.native)
    const landscape = await read()
    if (landscape.steps !== mobile.steps || failures.length) throw Error(JSON.stringify({ landscape, failures }))
    return { desktop: desktop.steps, mobile: mobile.steps, landscape: landscape.steps, hits: mobile.hits }
  } finally {
    await tab.close()
  }
}
