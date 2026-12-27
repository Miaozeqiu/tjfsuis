// Run on the dev server or a production preview. Exercise real shader
// programs and pixels without adding test hooks to either page.
;async (page) => {
  const tour = await page
    .context()
    .browser()
    .newPage({
      viewport: { width: 960, height: 640 },
      reducedMotion: 'reduce',
      locale: 'zh-CN',
    })
  const errors = []
  tour.on('pageerror', (error) => errors.push(error.message))
  tour.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const check = (ok, reason) => {
    if (!ok) throw Error(reason)
  }
  const visit = async (path) => tour.goto(new URL(path, page.url()).href)
  const button = (name) => tour.getByRole('button', { name, exact: true })
  const frame = () =>
    tour.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  try {
    await tour.addInitScript(() => {
      const canvas = HTMLCanvasElement.prototype
      const context = canvas.getContext
      canvas.getContext = function (kind, options, ...other) {
        if (kind === 'webgl2' && location.pathname === '/game/foliage')
          options = { ...options, preserveDrawingBuffer: true }
        return context.call(this, kind, options, ...other)
      }
      const api = WebGL2RenderingContext.prototype
      const active = api.getActiveUniform
      const names = (window.seenUniforms = new Set())
      api.getActiveUniform = function (...args) {
        const uniform = active.apply(this, args)
        if (uniform) names.add(uniform.name)
        return uniform
      }
    })
    const sample = async () => {
      await frame()
      return tour.locator('.wind-study canvas').evaluate((canvas) => {
        const copy = document.createElement('canvas')
        copy.width = 224
        copy.height = 144
        const ctx = copy.getContext('2d')
        ctx.drawImage(canvas, 0, 0, copy.width, copy.height)
        const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data
        let total = 0
        for (let i = 0; i < pixels.length; i += 4)
          total += pixels[i] + pixels[i + 1] * (1 + (i % 173)) + pixels[i + 2]
        return total
      })
    }
    await visit('/game/foliage')
    await button('播放').waitFor()
    const still = await sample()
    check(still > 1e6 && (await sample()) === still, 'Reduced motion must start with a still, nonempty scene')
    await button('效果调节').click()
    // Compare refreshed shadow maps against a refreshed baseline. The
    // initial antialiased resolve can round an edge differently in Firefox.
    await button('恢复默认').click()
    const start = await sample()
    const toggles = tour.getByRole('switch')
    const n = await toggles.count()
    check(n === 7, 'Missing study controls')
    for (let i = 0; i < n; i++) {
      const toggle = toggles.nth(i)
      const label = await toggle.textContent()
      await toggle.click()
      check((await sample()) !== start, 'No visual change from ' + label)
      await toggle.click()
      check((await sample()) === start, 'Could not restore ' + label)
    }
    const range = async (label, value) => {
      await tour.getByRole('slider', { name: label }).evaluate((el, value) => {
        el.value = String(value)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    }
    await range('光向', 172)
    check((await sample()) !== start, 'Sun angle has no effect')
    await button('恢复默认').click()
    check((await sample()) === start, 'Default controls did not reset')
    await button('树冠').click()
    const tree = await sample()
    await button('对比').click()
    check((await sample()) !== tree, 'Per-card lighting comparison failed')
    await button('返回').click()
    check((await sample()) === tree, 'Comparison changed tree layout')
    await tour.keyboard.press('3')
    const meadow = await sample()
    check(meadow !== tree && meadow !== start, 'Cannot enter grass view')
    await range('风力', 0)
    await button('播放').click()
    const calm = await sample()
    for (let i = 0; i < 4; i++) await frame()
    check((await sample()) === calm, 'Windless blades still moved')
    await range('风力', 132)
    const gust = await sample()
    for (let i = 0; i < 4; i++) await frame()
    check((await sample()) !== gust, 'Gust did not advance')
    await button('暂停').click()
    await tour.keyboard.press('h')
    await button('显示控件').waitFor()
    await tour.keyboard.press('Escape')
    await tour.setViewportSize({ width: 360, height: 740 })
    await button('合景').click()
    await button('效果调节').click()
    const fitted = await tour.evaluate(() =>
      [...document.querySelectorAll('nav,.view-tools,.bar,.switches')].every((el) => {
        const box = el.getBoundingClientRect()
        return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight
      }),
    )
    check(fitted, 'Controls escaped mobile viewport')
    const url = await tour.getByRole('link', { name: '进入校园' }).getAttribute('href')
    await tour.setViewportSize({ width: 960, height: 640 })
    const newUniforms = ['uLawnArea', 'uFlowMap', 'uAirMap', 'uFoot', 'uTransfer', 'uAutumn']
    check(url === '/game/3d?map=binhai&view=meadow', 'Study should open the regular lakeside walk')
    for (const path of [
      url,
      '/game/3d?map=binhai',
      '/game/3d?map=binhai&scene=autumn&view=garden',
      '/game/3d?map=binhai&vegetation=wind&view=meadow',
      '/game/3d?map=machangdao',
      '/game/3d?map=machangdao&vegetation=wind',
      '/game/3d?map=machangdao&scene=real&vegetation=wind',
      '/game/3d?map=binhai&scene=real',
    ]) {
      await visit(path)
      // Both cartoon campuses use the wind shaders. A legacy query must
      // neither enable them in real scenes nor disable them in the city.
      const cartoon = new URL(path, page.url()).searchParams.get('scene') !== 'real'
      const scene = cartoon ? '.tour.cartoon' : '.tour.real'
      await tour.locator(scene + ':not(:has(.loading)) .menu-toggle').waitFor()
      await frame()
      const seen = await tour.evaluate(() => Array.from(window.seenUniforms))
      check(seen.includes('projectionMatrix'), 'No campus frame rendered')
      const unexpected = newUniforms.filter((id) => seen.includes(id) !== cartoon)
      check(
        !unexpected.length,
        'Incorrect vegetation on ' + path + ' (' + unexpected.join(', ') + ')',
      )
      if (cartoon) {
        check(
          !seen.some((name) => ['fogNear', 'fogDensity', 'softMap'].includes(name)),
          'Campus enabled blur or fog',
        )
        await tour.keyboard.press('Escape')
        await tour.getByRole('dialog', { name: '漫游菜单' }).waitFor()
        await tour.keyboard.press('Escape')
        await tour.getByRole('dialog', { name: '漫游菜单' }).waitFor({ state: 'hidden' })
      }
    }
    check(!errors.length, errors.join(' | ').slice(0, 800))
    return { switches: n, calm: true, animation: true, mobile: true, campuses: 2, isolated: true }
  } finally {
    await tour.close()
  }
}
