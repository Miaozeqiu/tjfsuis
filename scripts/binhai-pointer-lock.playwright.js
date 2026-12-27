// Run with a browser that grants native Pointer Lock (e.g. Playwright Firefox).
// A CSS-hidden cursor or a camera following ordinary hover must fail this test.
;async (page) => {
  const game = await page.context().browser().newPage({
    viewport: { width: 880, height: 620 }, reducedMotion: 'reduce',
  })
  try {
    await game.addInitScript(() => {
      window.lockMoves = []
      document.addEventListener('mousemove', e => {
        if (e.movementX && document.pointerLockElement)
          window.lockMoves.push([e.clientX, e.clientY, e.movementX, e.buttons, e.target.matches('.viewport')])
      })
    })
    const captured = () => game.waitForFunction(
      () => document.pointerLockElement?.matches('.viewport') && document.querySelector('.tour.mouse-locked'),
      undefined, { timeout: 3000 },
    )
    const free = () => game.waitForFunction(() => !document.pointerLockElement)
    const menu = game.getByRole('dialog', { name: '漫游菜单' })
    const results = []
    for (const [map, at, mode] of [['binhai', '三号教学楼', 'drive'], ['machangdao', '校车站', 'walk']]) {
      await game.goto(new URL('/game/3d?map=' + map + '&at=' + at + '&mode=' + mode, page.url()).href)
      await game.locator('.tour.roaming').waitFor()
      if (at === '校车站') await game.locator('.shuttle').waitFor()
      await free()
      await game.mouse.click(412, 257)
      await captured()
      // Walk the mouse over more than one screen width without any buttons.
      // Playwright Firefox re-centres between moves. Chromium's input
      // protocol uses the previous injected point even when the DOM
      // cursor is locked, so send a continuous sweep past the viewport.
      const cumulative = game.context().browser().browserType().name() === 'chromium'
      for (let i = 0; i < 16; i++) {
        await game.mouse.move(cumulative ? 412 + (i + 1) * 112 : 552 + i % 3, 310)
        await game.evaluate(() => new Promise(done => requestAnimationFrame(done)))
      }
      const samples = await game.evaluate(() => window.lockMoves)
      const distance = samples.reduce((sum, sample) => sum + sample[2], 0)
      if (distance < 1300 || samples.some(([x, y, , buttons, viewport]) =>
        x !== samples[0][0] || y !== samples[0][1] || buttons !== 0 || !viewport))
        throw Error('Pointer escaped or motion stopped at a screen edge in ' + mode)
      await captured()
      await game.keyboard.press('Escape')
      await menu.waitFor()
      await free()
      await menu.getByRole('button', { name: '继续漫游' }).click()
      await captured()
      await game.keyboard.press('m')
      await game.locator('.sheet').waitFor()
      await free()
      results.push({ map, mode, distance })
    }
    // A map route keeps its own controls accessible through the pause menu.
    await game.goto(new URL('/game/3d?map=binhai&at=图书馆&mode=walk', page.url()).href)
    await game.locator('.tour.roaming').waitFor()
    await game.keyboard.press('m')
    const map = game.getByRole('dialog', { name: '滨海校区平面地图' })
    await map.getByRole('searchbox').fill('体育场主席台')
    await map.getByRole('searchbox').press('Enter')
    await map.getByRole('button', { name: '带路' }).click()
    await game.locator('.route-info').waitFor()
    await game.mouse.click(412, 257)
    await captured()
    for (const [action, expected] of [['暂停带路', '继续'], ['继续带路', '暂停'], ['结束带路', '']]) {
      await game.keyboard.press('Escape')
      await menu.waitFor()
      await free()
      await menu.getByRole('button', { name: action }).click()
      await captured()
      if (!expected) await game.locator('.route-info').waitFor({ state: 'detached' })
      else if ((await game.locator('.route-toggle').innerText()).trim() !== expected)
        throw Error('Route control failed: ' + action)
    }

    // Start a new session so the first avatar click has to acquire the lock.
    await game.reload()
    await game.locator('.tour.roaming').waitFor()
    await game.keyboard.press('b')
    await game.getByRole('dialog', { name: '切换伙伴' }).getByRole('button', { name: '水豚' }).click()
    await game.locator('.tricks').waitFor({ state: 'attached' })
    await free()
    await game.mouse.click(412, 257)
    await captured()
    if (await game.locator('.strike.striking, .grab[aria-pressed="true"]').count())
      throw Error('The entry click triggered an attack or grab')
    await game.mouse.click(412, 257)
    await game.locator('.strike.striking').first().waitFor({ state: 'attached', timeout: 3000 })
    return results
  } finally {
    await game.close()
  }
}
