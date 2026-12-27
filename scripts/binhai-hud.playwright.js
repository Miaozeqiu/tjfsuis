// Playwright CLI with Chromium. Exercise real multi-touch, including the
// second pointer, which doesn't generate a click on the action buttons.
;async (page) => {
  const phone = await page.context().browser().newPage({
    hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  })
  try {
    const cdp = await phone.context().newCDPSession(phone)
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const centre = async (selector, id) => {
      const b = await phone.locator(selector).boundingBox()
      if (!b) throw Error('Missing ' + selector)
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }
    const visit = async (query) => {
      await phone.goto(new URL('/game/3d?' + query, page.url()).href)
      await phone.locator('.tour.cartoon:not(:has(.loading)) .menu-toggle').waitFor()
    }
    const sizes = [[320, 568], [375, 667], [568, 320], [844, 390], [1024, 768], [390, 844]]
    const verifyLayout = async () => {
      for (const [width, height] of sizes) {
        await phone.setViewportSize({ width, height })
        await phone.evaluate(() => {
          const controls = document.querySelectorAll('.tour > :is(.panel, .tricks, .stick), .pedals button')
          const seen = []
          for (const el of controls) {
            const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
            if (!width || !height || getComputedStyle(el).visibility === 'hidden') continue
            const name = el.classList[0] + ' at ' + innerWidth + 'x' + innerHeight
            if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight)
              throw Error(name + ' is off screen')
            for (const other of seen) {
              if (left < other.right && right > other.left && top < other.bottom && bottom > other.top)
                throw Error(name + ' overlaps ' + other.name)
            }
            seen.push({ name, left, right, top, bottom })
          }
        })
      }
    }
    await visit('map=machangdao&at=钟楼&mode=walk')
    await verifyLayout()

    await visit('map=binhai&at=主楼&mode=orbit&view=nemo')
    await phone.locator('.tricks').waitFor()
    await verifyLayout()
    const stick = await centre('.stick', 1)
    await touch('touchStart', stick)
    const forward = { ...stick, y: stick.y - 30 }
    await touch('touchMove', forward)
    await touch('touchStart', forward, await centre('.grab', 2))
    await phone.locator('.grab[aria-pressed="true"]').waitFor()
    await touch('touchEnd')
    await phone.locator('.grab[aria-pressed="false"]').waitFor()

    const toggle = phone.getByRole('button', { name: '漫游菜单' })
    const menu = phone.getByRole('dialog', { name: '漫游菜单' })
    await touch('touchStart', stick)
    await touch('touchMove', forward)
    await touch('touchStart', forward, await centre('.menu-toggle', 2))
    await menu.waitFor()
    await touch('touchEnd')
    if (await phone.locator('.stick span').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42 !== 0))
      throw Error('Joystick remained tilted after pausing')
    for (const [width, height] of sizes) {
      await phone.setViewportSize({ width, height })
      if (await menu.evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1))
        throw Error('Menu clipped at ' + width + 'x' + height)
    }
    if (await menu.getByRole('group', { name: '漫游方式' }).count()) throw Error('Legacy mode selector')
    await menu.getByRole('button', { name: '切换伙伴' }).tap()
    const roster = phone.getByRole('dialog', { name: '切换伙伴' })
    await roster.getByRole('button', { name: '尼莫', pressed: true }).waitFor()
    if (await roster.locator('.roster button').count() !== 5) throw Error('Missing partners')
    for (const [width, height] of sizes) {
      await phone.setViewportSize({ width, height })
      await roster.evaluate(async (dialog) => {
        const buttons = dialog.querySelectorAll('.roster button')
        for (const button of buttons) {
          await button.querySelector('img').decode()
          const box = button.getBoundingClientRect()
          if (box.width < 44 || box.height < 44 || box.left < 0 || box.top < 0 ||
            box.right > innerWidth || box.bottom > innerHeight || button.scrollWidth > button.clientWidth + 1)
            throw Error('Unusable partner control at ' + innerWidth + 'x' + innerHeight)
        }
      })
    }
    await roster.getByRole('button', { name: '垂耳兔' }).tap()
    await phone.locator('.tour:not(.paused) .tricks').waitFor()
    await toggle.tap()
    await menu.getByTitle('当前伙伴 · 垂耳兔').waitFor()

    await visit('map=machangdao&at=钟楼&mode=walk')
    await toggle.tap()
    await menu.getByRole('button', { name: '驾驶', exact: true }).tap()
    await phone.locator('.pedals').waitFor()
    await verifyLayout()
    const steer = await centre('.pedals .left', 1)
    await touch('touchStart', steer)
    await touch('touchStart', steer, await centre('.pedals .go', 2))
    await phone.locator('.pedals:has(.left.pushed):has(.go.pushed)').waitFor()
    await touch('touchCancel')
    await phone.locator('.pedals:not(:has(.pushed))').waitFor()
    await toggle.tap()
    await menu.getByRole('button', { name: '平面地图' }).tap()
    await phone.getByRole('button', { name: '关闭地图' }).tap()
    await menu.getByRole('button', { name: '继续漫游' }).tap()
    await phone.getByRole('button', { name: '打开校园平面图' }).tap()
    await phone.getByRole('button', { name: '关闭地图' }).tap()
    await phone.locator('dialog[open]').waitFor({ state: 'hidden' })
    return { sizes: sizes.length, joystickAndGrab: true, steeringAndThrottle: true, menu: true }
  } finally {
    await phone.close()
  }
}
