// Exercise scene links, the shared 3D menu and the responsive controls on a touch device.
;async (page) => {
  const phone = await page.context().browser().newPage({
    hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
  })
  const sizes = [[320, 568], [375, 667], [568, 320], [667, 375], [844, 390], [1024, 768], [390, 844]]
  const errors = []
  phone.on('pageerror', (error) => errors.push(error.message))
  const layout = async (scene, selector) => {
    for (const [width, height] of sizes) {
      await phone.setViewportSize({ width, height })
      const problems = await phone.evaluate(async (selector) => {
        await document.fonts.ready
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        const failures = []
        const visible = []
        for (const el of document.querySelectorAll(selector)) {
          const box = el.getBoundingClientRect()
          if (!box.width || !box.height || getComputedStyle(el).visibility === 'hidden') continue
          const name = el.classList[0] || el.tagName
          if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
            failures.push(name + ' off screen')
          if (el.classList.contains('mini') && box.height > box.width + 4)
            failures.push('stretched mini map')
          const modal = el.parentElement.closest('dialog')?.getBoundingClientRect()
          if (modal && (box.top < modal.top || box.bottom > modal.bottom || box.left < modal.left || box.right > modal.right))
            failures.push(name + ' outside dialog')
          if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
            failures.push(name + ' clipped')
          for (const [label, b] of visible) {
            if (box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
              failures.push(name + ' covers ' + label)
          }
          visible.push([name, box])
        }
        return failures
      }, selector)
      if (problems.length) errors.push(scene + ' ' + width + '×' + height + ' ' + problems.join(', '))
    }
  }
  const pixel = '.road-info, .calendar, .minimap, .action-hint, .toolbelt'
  const hud = '.tour > :is(.brand, .panel, .stick, .tricks), .pedals button'
  const menu = phone.getByRole('dialog', { name: '漫游菜单' })
  const checkSwitch = async (active) => {
    const nav = phone.getByRole('navigation', { name: '切换场景' })
    await nav.locator('[aria-current="page"]').filter({ hasText: active }).waitFor()
    const labels = await nav.locator(':scope > *').allTextContents()
    if (labels.map(s => s.trim()).join('/') !== '星露谷物语/猛兽派对/天外实景') throw Error('Scene order')
    const pictures = await nav.locator('img').evaluateAll(async (images) => {
      await Promise.all(images.map((image) => image.decode()))
      return images.map((image) => image.naturalWidth && image.currentSrc)
    })
    if (pictures.length !== 3 || !pictures.every(Boolean) || new Set(pictures).size !== 3)
      throw Error('Missing scene preview')
    await layout(active, '.scene-links > *')
  }
  const ready = (scene) => phone.locator('.tour.' + scene + ':not(:has(.loading)) .mini').waitFor({timeout: 90000})
  try {
    await phone.goto(new URL('/game?map=binhai&at=校车站', page.url()).href)
    await phone.locator('.action').waitFor()
    if (await phone.locator('.minimap').isVisible()) throw Error('Minimap must start collapsed')
    await layout('pixel', pixel)
    await phone.locator('.menu-toggle').tap()
    await checkSwitch('星露谷物语')
    if (await phone.locator('.map-pick').count()) throw Error('Unexpected map picker')
    await layout('pixel menu', '.walk-menu header, .map-pick, .walk-menu nav, .options, .help, .resume')
    await menu.getByRole('button', { name: '继续漫游' }).tap()
    await phone.locator('.guide-btn').tap()
    await phone.getByRole('dialog', { name: '校园导览图' }).waitFor()
    await layout('pixel guide', '.guide-body .actions, .guide-body header, .guide-body input')
    await phone.keyboard.press('Escape')
    await phone.locator('.scenes-btn').tap()
    await checkSwitch('星露谷物语')
    await phone.getByRole('link', { name: '猛兽派对' }).tap()
    await ready('cartoon')
    await phone.locator('.map-caption strong', { hasText: '校车站' }).waitFor({ state: 'attached' })
    if (await phone.locator('.dock a.shuttle').count()) throw Error('Closed campus transfer')
    await phone.locator('.tricks').waitFor()
    await layout('cartoon', hud)
    await phone.locator('.menu-toggle').tap()
    await checkSwitch('猛兽派对')
    await layout('cartoon menu', '.tour-menu')
    await layout('companion actions', '.tour-menu .main-action, .shortcuts button, .scene-links > *')
    await menu.getByRole('button', { name: '键位说明' }).tap()
    const controls = phone.getByRole('dialog', { name: '键位说明' })
    await controls.getByText(/双指开合缩放/).waitFor()
    await controls.getByRole('button', { name: '返回菜单' }).tap()
    await menu.getByRole('button', { name: '切换伙伴' }).tap()
    const roster = phone.getByRole('dialog', { name: '切换伙伴' })
    await roster.getByRole('button', { name: '尼莫', pressed: true }).waitFor()
    await layout('partners', '.roster button')
    await roster.getByRole('button', { name: '小熊猫' }).tap()
    await phone.locator('.menu-toggle').tap()
    await menu.getByRole('button', { name: '天外实景' }).tap()
    await ready('real')
    await phone.locator('.mode button').filter({ hasText: '步行' }).tap()
    await phone.locator('.map-caption strong', { hasText: '校车站' }).waitFor({ state: 'attached' })
    if (await phone.locator('.dock a.shuttle').count()) throw Error('Closed campus transfer')
    await layout('photo walk', hud)
    await phone.keyboard.press('Escape')
    await checkSwitch('天外实景')
    await layout('photo menu', '.tour-menu')
    await menu.getByRole('button', { name: '朝北' }).waitFor()
    await menu.getByRole('button', { name: '操作说明' }).tap()
    await phone.getByRole('link', { name: '影像来源' }).waitFor()
    await phone.getByRole('button', { name: '返回菜单' }).tap()
    await menu.getByRole('button', { name: '平面地图' }).tap()
    await layout('photo map', '.sheet header, .sheet footer, .sheet .frame')
    await phone.getByRole('searchbox').fill('图书馆')
    await phone.keyboard.press('Escape')
    await menu.getByRole('button', { name: '驾驶' }).tap()
    await phone.locator('.meter').waitFor()
    await layout('photo drive', hud)
    await phone.locator('.menu-toggle').tap()
    await layout('driving menu', '.tour-menu')
    await menu.getByRole('button', { name: '猛兽派对' }).tap()
    await ready('cartoon')
    await phone.locator('.tricks').waitFor()
    await phone.locator('.menu-toggle').tap()
    await menu.getByTitle('当前伙伴 · 小熊猫').waitFor()
    await menu.getByRole('link', { name: '返回 2D' }).tap()
    await phone.locator('.guide-btn').waitFor()
    await phone.keyboard.press('v')
    await checkSwitch('星露谷物语')
    if (new URL(phone.url()).searchParams.get('map') !== 'binhai') throw Error('Campus changed')
    if (errors.length) throw Error(errors.join('\n'))
    return { sizes: sizes.length, sceneRoundTrip: true, mapReturn: true, photoControls: true }
  } finally {
    await phone.close()
  }
}
