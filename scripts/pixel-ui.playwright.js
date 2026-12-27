// Run from the local game page in a fresh context. Exercise the actual canvas,
// keyboard focus, saved places and suspended auto-walk through the public UI.
;async (page) => {
  const origin = new URL(page.url()).origin
  const errors = []
  const error = (e) => errors.push(e.message)
  const check = (pass, what) => { if (!pass) throw Error(what) }
  const el = (s) => page.locator(s)
  const key = (s) => page.keyboard.press(s)
  const state = () => page.evaluate(() => window.__tjfsu.getState())
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  const open = async (query = '') => {
    await page.goto(origin + '/game' + query)
    await el('.guide-btn').waitFor()
    await page.waitForFunction(() => window.__tjfsu?.getState().camera.x >= 0)
  }
  const dialog = page.getByRole('dialog')
  const press = async (k) => {
    await key(k)
    await dialog.waitFor({ state: 'hidden' })
  }
  const size = page.viewportSize()
  page.on('pageerror', error)
  try {
    const sizes = [[320,568], [390,844], [568,320], [844,390], [768,1024], [1280,800], [1920,1080]]
    await open()
    await page.evaluate(() => document.fonts.ready)
    check(await page.evaluate(() => document.fonts.check('16px "Campus Pixel"')), 'Pixel typeface')
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await frames()
      const bounds = await el('.screen').evaluate((canvas) => {
        const box = canvas.getBoundingClientRect()
        return [Math.round(box.width), Math.round(box.height), canvas.width / canvas.height, document.body.scrollHeight]
      })
      check(bounds[0] === width && bounds[1] === height && Math.abs(bounds[2] * height - width) < 2 &&
        bounds[3] <= height, 'Distorted or scrolling view ' + width + 'x' + height)
      check(!await el('.stage.lifted').count(), 'Toolbar in the way at arrival ' + width + 'x' + height)
    }
    check(!await el('.minimap').count(), 'Minimap must start hidden')
    await el('.calendar [aria-keyshortcuts=Y]').click()
    await el('.calendar [aria-keyshortcuts=N]').click()
    await el('.calendar .sky').click()
    await el('.calendar .time').click()
    const g = await state()
    check(g.season === 'summer' && g.dayOfMonth === 2 && g.weather === 'rain' && g.timeOfDay === 1500, 'Clock controls')
    await el('.progress').click()
    await dialog.locator('nav [aria-pressed=true]', { hasText: '打卡' }).waitFor()
    await press('Escape')
    await key('j')
    await el('.empty-favorites').waitFor()
    check(!await el('.actions button').count(), 'Empty collection must have no stale action')
    await el('.empty-favorites button').click()
    await el('.stops button[aria-label="钟楼"]').click()
    await el('.favorite').click()
    await el('.favorite[aria-pressed=true]').waitFor()
    await press('Escape')
    await open('?map=binhai')
    await el('.favorites-btn').click()
    await el('.empty-favorites').waitFor()
    await press('Escape')
    await open()
    await key('j')
    await el('.stops button[aria-label="钟楼"]').waitFor()
    await el('.favorite').click()
    await el('.empty-favorites').waitFor()
    await press('Escape')
    await key('m')
    await el('.actions button').last().click()
    await page.waitForFunction(() => window.__tjfsu.getState().route.steps > 2)
    await key('Escape')
    await el('.walk-menu').waitFor()
    const paused = await state()
    await key('w')
    await key('t')
    await frames()
    const after = await state()
    check(paused.player.x === after.player.x && paused.player.y === after.player.y &&
        paused.route.steps === after.route.steps && paused.timeOfDay === after.timeOfDay, 'Background moved')
    await press('Escape')
    await page.waitForFunction(p => window.__tjfsu.getState().route.steps < p, paused.route.steps)
    await el('.road-info button').click()
    check(!(await state()).route.steps, 'Route not cancelled')
    await key('v')
    await dialog.locator('.scene-links [aria-current="page"]').waitFor()
    check(await dialog.getByRole('link').count() === 2, 'Scene links')
    await press('Escape')
    await el('.menu-toggle').click()
    await dialog.getByLabel('常显小地图').check()
    await press('Escape')
    await el('.minimap canvas').waitFor()
    await page.evaluate(() => {
      const walk = window.__tjfsu
      const { w, h } = walk.getState().mapSize
      walk.setPos(Math.floor(w / 2), h - 2)
    })
    await el('.stage.lifted').waitFor()
    await key('Escape')
    await dialog.getByLabel('固定快捷栏').check()
    await press('Escape')
    await el('.walk-dock.faded').waitFor()
    await open()
    await el('.minimap canvas').waitFor()
    await key('Escape')
    check(await dialog.getByLabel('固定快捷栏').isChecked(), 'HUD preference')
    await dialog.getByLabel('固定快捷栏').uncheck()
    await dialog.getByLabel('常显小地图').uncheck()
    await dialog.getByLabel('选择地图').selectOption('binhai')
    await page.waitForURL('**/game?map=binhai')
    await el('.action').waitFor()
    check(!await el('.minimap').count(), 'Minimap preference')
    if (errors.length) throw Error(errors.join(', '))
    return { sizes: sizes.length, calendar: true, bookmarks: true, pausedRoute: true, toolbar: true }
  } finally {
    page.off('pageerror', error)
    await page.setViewportSize(size)
  }
}
