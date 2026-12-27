// Playwright CLI run-code --filename=... in a fresh session on the game page.
async (page) => {
  const url = page.url().split('?')[0]
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const stops = [
    ['钟楼', '北疆博物院', '图书馆 A 区', '逸夫教学楼', '体育馆', '体育场', '滨海校区'],
    ['滨海主楼', '映清湖', '滨海图书馆', '一号教学楼', '一食堂', '体育场', '马场道校区'],
  ]
  const visited = []
  for (const [index, names] of stops.entries()) {
    await page.setViewportSize(index ? { width: 390, height: 844 } : { width: 1360, height: 900 })
    for (const [i, name] of names.entries()) {
      await page.locator('.guide-btn').click()
      await page
        .locator('nav button')
        .filter({ hasText: i === 6 ? '校门' : '打卡' })
        .click()
      await page
        .locator('.stops button')
        .filter({ hasText: i === 6 ? '校车站' : name })
        .click()
      await page.locator('.actions button').filter({ hasText: '自动步行' }).click()
      await page.locator('.action').filter({ hasText: name }).waitFor({ timeout: 50000 })
      if (i === 6) {
        await page.locator('.action').click()
        await page.waitForURL('**/game?map=' + (index ? 'machangdao' : 'binhai'), {
          waitUntil: 'domcontentloaded',
        })
      } else {
        if (index) await page.locator('.action').click()
        else await page.keyboard.press('e')
        await page.locator('.status').waitFor()
        await page
          .locator('.progress')
          .filter({ hasText: i + 1 + ' / 6' })
          .waitFor({ timeout: 2000 })
      }
      visited.push(name)
    }
  }
  await page.locator('.progress').filter({ hasText: '6 / 6' }).waitFor()
  if (errors.length) throw new Error(errors.join(', '))
  return visited
}
