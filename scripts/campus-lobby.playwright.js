// Walk the same entrance in both renderers on a portrait viewport.
;async (page) => {
  const base = page.url(),
    size = page.viewportSize()
  const errors = []
  const collect = (e) => errors.push(e.message)
  page.on('pageerror', collect)
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(new URL('/game?map=binhai&at=滨海主楼', base).href, { waitUntil: 'domcontentloaded' })
    const pixel = async (name) => page.locator('.action', { hasText: name }).waitFor({ timeout: 11000 })
    await pixel('滨海主楼')
    await page.locator('.guide-btn').click()
    const stops = page.locator('.stops')
    await page.getByRole('searchbox').fill('门厅')
    await stops.getByRole('button', { name: '主楼大厅' }).click()
    await page.locator('.actions button').filter({ hasText: '自动步行' }).click()
    await page.waitForFunction(() => {
      const state = window.__tjfsu.getState()
      return !state.route.steps && state.player.y / state.tile < 157
    })
    await pixel('主楼大厅')
    await page.locator('.zoom-control').click()
    await page.locator('.scenes-btn').click()
    await page.locator('.visit-3d').click()
    await page.locator('.tour:not(:has(.loading))').waitFor()
    const inside = page.locator('.tour:not(:has(.route-info)) .map-caption strong', { hasText: '主楼大厅' })
    await inside.waitFor({ timeout: 16000 })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: '切换伙伴' }).waitFor()
    await page.keyboard.press('Escape')
    // Back out of the open door, then let the navigator find it again.
    await page.keyboard.down('s')
    try {
      await inside.waitFor({ state: 'hidden', timeout: 23000 })
    } finally {
      await page.keyboard.up('s')
    }
    await page.getByRole('button', { name: '打开校园平面图' }).click()
    const map = page.getByRole('dialog')
    await map.getByRole('searchbox').fill('主楼大厅')
    await map.getByRole('searchbox').press('Enter')
    await map.getByRole('button', { name: '带路' }).click()
    await inside.waitFor({ timeout: 28000 })
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: '返回 2D' }).click()
    await pixel('主楼大厅')
    await page.keyboard.down('s')
    try {
      await pixel('滨海主楼')
    } finally {
      await page.keyboard.up('s')
    }
    if (errors.length) throw Error(errors.join(', '))
    return { door: true, map: true, roundtrip: true }
  } finally {
    page.off('pageerror', collect)
    await page.setViewportSize(size)
  }
}
