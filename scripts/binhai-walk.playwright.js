// Run with Playwright CLI on the game page. Exercise the rendered roof and entrances.
;async (page) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.setViewportSize({ width: 1240, height: 820 })
  await page.goto(page.url().split('?')[0] + '?map=binhai', { waitUntil: 'domcontentloaded' })
  await page.locator('.guide-btn').waitFor()
  const bounds = await page.locator('.screen').boundingBox()
  await page.mouse.click(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.12)
  await page.locator('.road-info').filter({ hasText: '去滨海主楼' }).waitFor({ timeout: 3000 })
  const arrive = async (name) => page.locator('.action').filter({ hasText: name }).waitFor({ timeout: 28000 })
  await arrive('滨海主楼')
  await page.keyboard.press('e')
  await page.locator('.status').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.zoom-control').click()
  await page.locator('.guide-btn').click()
  await page.locator('.stops button[aria-label="一号教学楼"]').click()
  const real = await page.locator('.directions a').getAttribute('href')
  // The first teaching block now opens the University's photograph of
  // the entrance, while the second uses the college's street view.
  if (!real || new URL(real).origin !== 'https://www.tjfsu.edu.cn' || !real.endsWith('.jpg'))
    throw Error('缺少一教门廊实景')
  await page.locator('.actions button').filter({ hasText: '自动步行' }).click()
  await arrive('一号教学楼')
  await page.locator('.zoom-control').click()
  await page.locator('.guide-btn').click()
  await page.locator('nav button').filter({ hasText: '教学' }).click()
  await page.locator('.stops button[aria-label="二号教学楼"]').click()
  const street = await page.locator('.directions a').getAttribute('href')
  if (!street || new URL(street).origin !== 'https://bhws.tjfsu.edu.cn' || !street.endsWith('.png'))
    throw Error('缺少二教路口实景')
  await page.locator('.actions button').filter({ hasText: '自动步行' }).click()
  await arrive('二号教学楼')
  if (errors.length) throw Error(errors.join(','))
  return ['滨海主楼', '一号教学楼', '二号教学楼', real]
}
