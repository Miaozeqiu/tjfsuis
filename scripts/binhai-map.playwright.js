// Run against the Vite server on /game. Check that even the stops hidden
// by label collision at the initial scale are reachable via search.
;async (page) => {
  await page.goto(new URL('/game/3d?at=网球馆', page.url()).href, { waitUntil: 'domcontentloaded' })
  await page.locator('.tour:not(:has(.loading))').waitFor()
  await page.getByRole('button', { name: '打开校园平面图' }).click()
  const map = page.getByRole('dialog', { name: '滨海校区平面地图' })
  const button = (name) => map.getByRole('button', { name, exact: true })
  const search = map.getByRole('searchbox')
  await button('快递站').click()
  await map.locator('polyline[stroke="#007e77"]').waitFor()
  const stops = await page.evaluate(async () =>
    (await import('/src/binhai3d/routes.ts')).places.map((p) => p.name),
  )
  for (const name of stops) {
    await search.fill(name)
    await map.locator('.matches').getByRole('button', { name, exact: true }).click()
    await button(name).and(map.locator('[aria-pressed="true"]')).waitFor()
  }
  await button('全校地图').click()
  await search.fill('菜鸟')
  await search.press('Enter')
  if (await map.getByRole('button', { name: /^(俯瞰|驾驶|落地)$/ }).count())
    throw Error('Legacy mode on companion map')
  await button('直达').click()
  await page.locator('.tricks').waitFor({ state: 'attached' })
  await page.locator('.map-caption strong').filter({ hasText: '快递站' }).waitFor()
  await page.keyboard.press('m')
  await map.locator('.here').waitFor()
  // In portrait the stands share the stadium label's footprint at the
  // overview scale. Exercise the same search shortcut a player can use.
  if (await button('看台商铺').isVisible()) await button('看台商铺').click()
  else {
    await search.fill('看台商铺')
    await search.press('Enter')
    await button('看台商铺').and(map.locator('[aria-pressed="true"]')).waitFor()
  }
  await button('带路').click()
  await page.locator('.dock').filter({ hasText: '前往 看台商铺' }).waitFor()
  return { destinations: stops.length, navigation: true }
}
