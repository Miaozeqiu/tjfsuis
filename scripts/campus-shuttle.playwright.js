// Exercise real renderer teardown, route changes and mobile controls.
;async (page) => {
  const desktop = page.viewportSize()
  const errors = []
  const onConsole = (m) => {
    if (m.type() === 'error' && m.text().includes('THREE.')) errors.push(m.text())
  }
  page.on('console', onConsole)
  try {
    const ready = async (name, other) => {
      await page.locator('.tour:not(:has(.loading))').waitFor()
      await page.locator('canvas.viewport[aria-label="' + name + '校区三维漫游"]').waitFor()
      await page.locator('.dock strong', { hasText: '校车站' }).waitFor()
      const action = page.getByRole('link', { name: '乘车去' + other })
      await action.waitFor()
      if (await page.locator('.dock').evaluate((el) => el.scrollWidth > el.clientWidth + 1))
        throw Error(name + '换乘按钮越界')
      return action
    }
    await page.goto(new URL('/game/3d?at=校车站', page.url()).href, { waitUntil: 'domcontentloaded' })
    const shuttle = await ready('滨海', '马场道')
    await page.keyboard.press('b')
    const roster = page.getByRole('dialog', { name: '切换伙伴' })
    await roster.getByRole('button', { name: '水獭' }).click()
    await shuttle.click()
    await page.setViewportSize({ width: 375, height: 812 })
    await (await ready('马场道', '滨海')).click()
    await ready('滨海', '马场道')
    await page.keyboard.press('b')
    await roster.getByRole('button', { name: '水獭', pressed: true }).waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: '返回 2D' }).click()
    await page.locator('.guide-btn').waitFor()
    await page.locator('.action', { hasText: '乘校车去马场道校区' }).waitFor()
    if (!page.url().includes('map=binhai') || new URL(page.url()).searchParams.get('at') !== '校车站')
      throw Error('2D landing')
    if (errors.length) throw Error(errors.join('\n'))
    return { journey: '滨海 → 马场道 → 滨海', pixel: true }
  } finally {
    page.off('console', onConsole)
    await page.setViewportSize(desktop)
  }
}
