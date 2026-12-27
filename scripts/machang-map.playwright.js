// Test the portrait city map, keyboard search and correspondence of gates
// and numbered residences between the WebGL and pixel views.
;async (page) => {
  const size = page.viewportSize()
  const goto = (path) => page.goto(new URL(path, page.url()).href, { waitUntil: 'domcontentloaded' })
  try {
    // Compare the destinations offered by the running pixel map with the
    // 3D search results. This also works on a built site without Vite source URLs.
    await goto('/game?map=machangdao&at=逸夫楼')
    await page.locator('.action', { hasText: '逸夫教学楼' }).waitFor()
    const names = await page.evaluate(() => window.__tjfsu.getState().campusSpots.map((p) => p.name))
    if (!names.length) throw Error('No pixel destinations')
    await goto('/game/3d?map=machangdao&at=逸夫楼')
    await page.locator('.tour:not(:has(.loading))').waitFor()
    await page.locator('.map-caption strong', { hasText: '逸夫教学楼' }).waitFor()
    await page.keyboard.press('m')
    const map = page.getByRole('dialog', { name: '马场道校区平面地图' })
    const button = (name) => map.getByRole('button', { name, exact: true })
    const input = map.getByRole('searchbox')
    for (const name of names) {
      await input.fill(name)
      await input.press('Enter')
      await button(name).and(map.locator('[aria-pressed="true"]')).waitFor({ timeout: 2500 })
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await button('全校地图').click()
    const labels = [
      '钟楼前喷泉门',
      '绍兴道门',
      '马场道门',
      '校车站',
      ...Array.from({ length: 6 }, (_, i) => '第' + (i + 1) + '学生公寓'),
    ]
    for (const name of labels) await button(name).waitFor({ timeout: 2000 })
    await button('绍兴道门').click()
    const photo = map.getByRole('link', { name: '查看绍兴道门校方实景' })
    if (!(await photo.getAttribute('href')).includes('kszx.tjfsu.edu.cn'))
      throw Error('Missing gate photograph')
    await button('校车站').click()
    if (await map.locator('.photo').count()) throw Error('Stale photograph')
    await map.locator('polyline[stroke="#007e77"]').waitFor()
    await input.fill('三宿')
    await input.press('Enter')
    await button('落地').click()
    await page.locator('.map-caption strong', { hasText: '第3学生公寓' }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: '返回 2D' }).click()
    await page.locator('.guide-btn').waitFor()
    if (new URL(page.url()).searchParams.get('at') !== '第3学生公寓') throw Error('wrong landing')
    for (const [mapKey, q, expected] of [
      ['machangdao', '东南一门', '绍兴道门'],
      ['binhai', '十一宿', '第11学生公寓'],
    ]) {
      if (mapKey === 'binhai') await goto('/game?map=binhai')
      await page.locator('.guide-btn').click()
      const dialog = page.getByRole('dialog', { name: '校园导览图' })
      const search = dialog.getByRole('searchbox')
      await search.fill('不存在的建筑')
      await dialog.getByRole('status').waitFor()
      if (await dialog.locator('.actions button').count()) throw Error('stale destination')
      await search.fill('门')
      await search.press('ArrowDown')
      const second = dialog.locator('.stops button').nth(1)
      if ((await second.getAttribute('aria-pressed')) !== 'true') throw Error('keyboard selection')
      await search.fill(q)
      await search.press('Enter')
      await dialog.locator('.directions small b', { hasText: expected }).waitFor()
      const real = dialog.getByRole('link', { name: '对照校方实景 ↗' })
      if (!(await real.getAttribute('href')).startsWith('https://')) throw Error('No school photograph')
      const bounds = await dialog.getByRole('button', { name: '自动步行' }).boundingBox()
      if (!bounds || bounds.y + bounds.height > 844) throw Error('actions out of view')
      await dialog.getByRole('button', { name: '关闭导览图' }).click()
    }
    return { destinations: names.length, portrait: labels.length, pixel: true }
  } finally {
    await page.setViewportSize(size)
  }
}
