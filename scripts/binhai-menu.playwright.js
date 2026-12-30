// Check pause and resume through real keyboard, mouse and map interactions.
;async (page) => {
  const visit = async (query) => {
    await page.goto(new URL('/game/3d?' + query, page.url()).href)
    await page.locator('.tour.cartoon:not(:has(.loading)) .menu-toggle').waitFor()
  }
  const menu = page.getByRole('dialog', { name: '漫游菜单' })
  const map = page.getByRole('dialog', { name: /校区平面地图$/ })
  const partners = page.getByRole('dialog', { name: '切换伙伴' })
  const help = page.getByRole('dialog', { name: '键位说明' })
  const oldModes = /驾驶|步行|俯瞰|全景/
  const escape = () => page.keyboard.press('Escape')
  const checkPlay = async () => {
    await page.locator('.tour.roaming').waitFor()
    await page.locator('.viewport').evaluate((el) => {
      const failed = !!document.querySelector('.mouse-notice')
      if (getComputedStyle(el).cursor !== (failed ? 'default' : 'none'))
        throw Error('Cursor does not reflect lock availability')
      if (failed && document.pointerLockElement) throw Error('Stale lock warning')
    })
    if (await page.locator('dialog[open], .tour :is(.tools, .brand, .scenes, .mode, .tricks):visible').count())
      throw Error('Unexpected desktop controls')
  }
  const checkMenu = async () => {
    await menu.waitFor()
    await menu.evaluate(async (dialog) => {
      if (document.pointerLockElement) throw Error('Pointer not released in menu')
      await document.fonts.ready
      const resume = dialog.querySelector('.main-action')
      if (document.activeElement !== resume) throw Error('Resume lost keyboard focus')
      const style = getComputedStyle(resume)
      if (!style.fontFamily.includes('Campus Display SC') || style.textShadow !== 'none')
        throw Error('Incorrect menu typography')
      const faces = await document.fonts.load('400 22px "Campus Display SC"', '继续漫游')
      if (!faces.length || faces.some((face) => face.status !== 'loaded')) throw Error('Missing menu font')
      if (style.outlineStyle !== 'none' || parseFloat(style.borderWidth)) throw Error('Unexpected resume frame')
      if (getComputedStyle(dialog).cursor === 'none') throw Error('No menu cursor')
      const backdrop = getComputedStyle(dialog, '::backdrop')
      if ((backdrop.backdropFilter || backdrop.webkitBackdropFilter || 'none') !== 'none')
        throw Error('Pause should dim the campus without blurring it')
    })
  }
  const checkPaused = async (selector) => {
    await checkMenu()
    const text = () => page.locator(selector).textContent()
    const before = await text()
    await page.keyboard.press('r')
    await page.keyboard.press('c')
    await page.keyboard.press('v')
    await page.waitForTimeout(550)
    if (await text() !== before) throw Error('Moved behind menu: ' + selector)
  }
  await visit('map=machangdao&at=钟楼&mode=drive')
  await checkPlay()
  await escape()
  await checkMenu()
  const legacy = new URL(page.url()).searchParams
  if (legacy.get('map') !== 'binhai' || legacy.has('at') || oldModes.test(await menu.innerText()))
    throw Error('Old cartoon bookmark should start in Binhai companion mode')
  await menu.getByRole('button', { name: '平面地图' }).click()
  await map.getByRole('searchbox').fill('图书馆')
  await escape()
  // Map styles are loaded on demand. They must not restyle the pause menu.
  await checkMenu()
  await page.keyboard.press('Enter')
  await checkPlay()

  await visit('map=binhai&at=图书馆&mode=walk')
  // Confirm a direct page change has released the previous view's lock.
  await page.waitForFunction(() => !document.pointerLockElement)
  // Before the first gameplay gesture the pointer can still click the HUD.
  await page.getByRole('button', { name: '漫游菜单' }).click()
  await checkMenu()
  if (oldModes.test(await menu.innerText())) throw Error('Legacy mode in companion menu')
  if (await menu.getByRole('button', { name: /朝北|拉远|拉近/ }).count())
    throw Error('Unexpected camera controls in companion menu')
  const shortcuts = await menu.locator('.shortcuts button').evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute('aria-keyshortcuts')))
  if (shortcuts.join() !== 'M,B,H') throw Error('Unexpected shortcut order: ' + shortcuts)
  await page.keyboard.press('h')
  await help.getByText('抓取', { exact: true }).waitFor()
  await help.getByRole('button', { name: '返回菜单' }).click()
  await checkMenu()
  await menu.getByRole('button', { name: '切换伙伴' }).click()
  await partners.getByRole('button', { name: '尼莫', pressed: true }).waitFor()
  await escape()
  await checkMenu()
  await menu.getByRole('button', { name: '继续漫游' }).click()
  await checkPlay()
  await page.keyboard.press('h')
  await help.waitFor()
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.keyboard.press('h')
  await checkPlay()
  for (const key of ['c', 'v']) {
    await page.keyboard.press(key)
    await page.locator('.tour:not(.driving) .tricks').waitFor({ state: 'attached' })
  }
  await page.keyboard.press('m')
  await map.waitFor()
  await map.getByRole('searchbox').press('h')
  if (!await map.isVisible()) throw Error('Help stole map input')
  await escape()
  await checkPlay()
  await escape()
  await page.keyboard.press('m')
  await map.getByRole('searchbox').fill('体育场主席台')
  await map.getByRole('searchbox').press('Enter')
  await map.getByRole('button', { name: '带路' }).click()
  const percent = '.route-info b small'
  const waitForProgress = (prev) => page.waitForFunction(
    ([selector, value]) => parseInt(document.querySelector(selector)?.textContent) > value, [percent, prev],
  )
  await waitForProgress(0)
  await escape()
  await checkPaused(percent)
  const before = parseInt(await page.locator(percent).textContent())
  await menu.getByRole('button', { name: '继续漫游' }).click()
  await waitForProgress(before)
  await escape()
  await page.keyboard.press('b')
  await partners.getByRole('button', { name: '尼莫', pressed: true }).waitFor()
  const atSwap = parseInt(await page.locator(percent).textContent())
  await partners.getByRole('button', { name: '小熊猫' }).click()
  await page.locator('.tricks').waitFor({ state: 'attached' })
  await checkPlay()
  await waitForProgress(atSwap)
  if (await page.locator('.map-caption strong').textContent() === '主楼') throw Error('Switch reset the route')
  // The initial click enters play. Only a subsequent press may grab.
  if (!await page.evaluate(() => document.pointerLockElement || document.querySelector('.mouse-notice') ? true : false)) {
    await page.mouse.click(300, 320)
    await page.waitForFunction(() => !!document.pointerLockElement || !!document.querySelector('.mouse-notice'))
  }
  await page.mouse.move(300, 320)
  await page.mouse.down()
  await page.locator('.grab[aria-pressed="true"]').waitFor({ state: 'attached' })
  await escape()
  await page.mouse.up()
  await menu.getByRole('button', { name: '键位说明' }).click()
  await help.getByText('跳跃').waitFor()
  await help.getByText('切换伙伴').waitFor()
  if (oldModes.test(await help.innerText())) throw Error('Legacy shortcuts in companion controls')
  await help.getByText('移动鼠标', { exact: true }).waitFor()
  await escape()
  await page.locator('.grab[aria-pressed="false"]').waitFor({ state: 'attached' })
  // Pointer Lock directs all mouse clicks to the game canvas until Escape.
  await escape()
  await checkMenu()
  await menu.getByRole('button', { name: '继续漫游' }).click()
  await page.keyboard.press('Space')
  await checkPlay()
  return { cursor: true, legacyBookmark: true, navigation: true, mapReturn: true, avatar: true }
}
