// Real touch events, including a second finger during joystick movement.
async page => {
  const phone = await page
    .context()
    .browser()
    .newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
  const errors = []
  phone.on('pageerror', e => errors.push(e.message))
  const sizes = [
    [320, 568],
    [360, 640],
    [375, 667],
    [393, 852],
    [412, 915],
    [568, 320],
    [667, 375],
    [844, 390],
    [1024, 768],
    [390, 844],
  ]
  let layouts = 0
  const check = async label => {
    for (const [width, height] of sizes) {
      await phone.setViewportSize({ width, height })
      layouts++
      const problems = await phone.evaluate(async () => {
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        const elems = document.querySelectorAll(
          'main > .brand, .quick, .mini, .dock, .stick, .actions, .kit, .walk-jump, .moves, .velocity, .belt, .ammo',
        )
        const visible = [],
          failures = []
        for (const el of elems) {
          const b = el.getBoundingClientRect()
          if (!b.height || !b.width) continue
          const name = el.classList[0]
          if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1)
            failures.push(name + ' clipped')
          if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
            failures.push(name + ' overflow')
          for (const [other, r] of visible)
            if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)
              failures.push(name + ' overlaps ' + other)
          visible.push([name, b])
        }
        for (const button of document.querySelectorAll('.actions button, .moves button, .belt button')) {
          const rect = button.getBoundingClientRect()
          if (rect.width < 44 || rect.height < 44) failures.push('Small target ' + button.innerText)
        }
        return failures
      })
      if (problems.length) errors.push([label, width, height, ...problems].join(' '))
    }
  }
  const tap = name => phone.getByRole('button', { name, exact: true }).tap({ timeout: 4500 })
  const status = text => phone.locator('.kit .status').filter({ hasText: text }).waitFor({ timeout: 3600 })
  try {
    await phone.goto(new URL('/game/3d?map=binhai&at=阅新广场&mode=cod&scene=real', page.url()).href)
    await phone.locator('.tour.tactical:not(:has(.loading)) .stick').waitFor({ timeout: 90000 })
    await check('plaza')
    await tap('开镜')
    await status('开镜')
    await tap('开镜')
    await tap('检视')
    await status('检视')
    await tap('换枪')
    await phone.locator('.loadout strong', { hasText: 'MP9' }).waitFor({ timeout: 3000 })
    await tap('蹲下')
    await status('蹲下')
    await tap('起身')
    await tap('跳跃')
    await status('跳跃')
    await phone.waitForTimeout(850)
    if (phone.context().browser().browserType().name() === 'chromium') {
      const cdp = await phone.context().newCDPSession(phone)
      const point = async (el, id) => {
        const box = await el.boundingBox({ timeout: 2200 })
        return { id, x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }
      }
      const stick = await point(phone.locator('.stick'), 1)
      const dispatch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const press = async name => {
        const pt = await point(phone.getByRole('button', { name, exact: true }), 2)
        await dispatch('touchStart', stick, pt)
        await dispatch('touchEnd', pt)
      }
      await dispatch('touchStart', stick)
      stick.y -= 38
      await dispatch('touchMove', stick)
      await status('疾跑')
      await press('冲刺')
      await status('冲刺')
      await phone.waitForTimeout(220)
      await press('滑铲')
      await status('滑铲')
      await dispatch('touchEnd')
      await phone.locator('.field[data-pace=still]').waitFor({ timeout: 3500 })
      await cdp.detach()
    }
    await phone.locator('.menu-toggle').tap()
    await tap('操作说明')
    await phone.getByText(/再点「冲刺」/).waitFor()
    await tap('返回菜单')
    await tap('平面地图')
    await phone.getByRole('searchbox').fill('校车站')
    await phone.locator('.matches button').filter({ hasText: '校车站' }).first().tap()
    await tap('落地')
    await phone.locator('main.tactical .map-caption strong', { hasText: '校车站' }).waitFor({ state: 'attached', timeout: 4500 })
    if (await phone.locator('.dock a.shuttle').count()) throw Error('Closed campus transfer')
    await check('shuttle')
    await phone.locator('.mode').getByRole('button', { name: '步行' }).tap()
    await phone.locator('.field').waitFor({ state: 'hidden' })
    await check('walk')
    await tap('跳跃')
    await phone.locator('.walk-jump.lifted').waitFor({ timeout: 3000 })
    await tap('CS2 模式')
    await phone.locator('.match .belt').waitFor({ timeout: 15000 })
    await check('strafe')
    const ammo = phone.locator('.ammo strong')
    if (await ammo.count()) {
      await phone.waitForTimeout(1100)
      await tap('开火')
      await phone.locator('.ammo strong', { hasText: /^29$/ }).waitFor({ timeout: 3200 })
      if (phone.context().browser().browserType().name() === 'chromium') {
        const cdp = await phone.context().newCDPSession(phone)
        const point = async (selector, id) => {
          const box = await phone.locator(selector).boundingBox()
          return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
        }
        const move = await point('.stick', 1)
        const fire = await point('.moves .fire', 2)
        const jump = await point('.moves .jump', 3)
        const dispatch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
        await dispatch('touchStart', move)
        move.y -= 36
        await dispatch('touchMove', move)
        await dispatch('touchStart', move, fire)
        await phone.waitForFunction(
          () =>
            Number(document.querySelector('.ammo strong').textContent) <= 26 &&
            document.querySelector('.match').dataset.pace === 'run',
          undefined,
          { timeout: 4800 },
        )
        await dispatch('touchStart', move, fire, jump)
        await phone.locator('.velocity[data-hops="2"]').waitFor({ timeout: 4700 })
        if (Number(await ammo.textContent()) >= 26) throw Error('Jump stole the fire button')
        await dispatch('touchCancel')
        await phone.locator('.match[data-pace=still]').waitFor({ timeout: 4800 })
        if (!(await phone.locator('.velocity[data-hops="0"]').count()))
          throw Error('Touch cancel left jump down')
        const after = await ammo.textContent()
        await phone.waitForTimeout(360)
        if (after === '0' || (await ammo.textContent()) !== after)
          throw Error('Touch cancel left trigger down')
        await cdp.detach()
      }
    }
    const equipped = name =>
      phone
        .locator('.match .belt [aria-pressed=true]')
        .filter({ hasText: name })
        .waitFor({ state: 'attached', timeout: 4000 })
    await tap('沙漠之鹰')
    await equipped('沙漠之鹰')
    const canPreview = await phone.locator('.moves .inspect').count()
    if (canPreview) {
      if (await ammo.count()) {
        await phone.waitForTimeout(1150)
        await tap('开火')
        await phone.locator('.ammo strong', { hasText: /^6$/ }).waitFor({ timeout: 4000 })
      }
      await tap('换匣')
      await phone.locator('.moves .reload[aria-pressed=true]').waitFor({ timeout: 4000 })
      await phone.locator('.menu-toggle').tap()
      await phone.getByRole('button', { name: /本地模型|装备与人物/ }).tap()
    } else {
      if (await phone.locator('.moves .reload').count()) throw Error('No clip, action enabled')
      await tap('模型')
    }
    const dock = phone.getByRole('dialog', { name: /本地模型|装备与人物/ })
    await dock.getByRole('button', { name: '副武器', pressed: true }).waitFor({ timeout: 4500 })
    if (canPreview) {
      const preview = dock.getByRole('combobox', { name: '预览动作' })
      await preview.selectOption({ label: '检视 2' })
      await tap('播放')
      await tap('暂停')
      if (await dock.getByRole('button', { name: '人物', exact: true }).count()) {
        await tap('沙漠之狐')
        await dock.getByRole('button', { name: '沙漠之狐', pressed: true }).waitFor({ timeout: 7500 })
        await tap('人物')
        await dock.locator('.agents button').nth(2).tap()
        await dock.locator('.studio footer').waitFor({ timeout: 12000 })
        await tap('查看细节')
        await tap('查看全身')
        for (const [width, height] of [
          [320, 568],
          [844, 390],
          [390, 844],
        ]) {
          await phone.setViewportSize({ width, height })
          const ok = await dock.evaluate(async el => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            return [...el.querySelectorAll('.agents button,.studio canvas,footer button')].every(child => {
              const r = child.getBoundingClientRect()
              return (
                r.width > 30 &&
                r.height > 30 &&
                r.left >= 0 &&
                r.top >= 0 &&
                r.right <= innerWidth &&
                r.bottom <= innerHeight
              )
            })
          })
          if (!ok) errors.push('Character controls outside viewport ' + width + 'x' + height)
        }
        await tap('手臂')
        await tap('全指手套')
        await tap('人物配套')
        await tap('装备')
        await dock.getByRole('button', { name: '沙漠之狐', pressed: true }).waitFor({ timeout: 3000 })
      }
    }
    await tap('完成')
    await tap('蝴蝶刀')
    await equipped('蝴蝶刀')
    if (canPreview) {
      if (await phone.locator('.moves .reload, .moves .fire, .match .ammo').count())
        throw Error('Knife has no magazine')
      await tap('检视')
      await phone.locator('.moves .inspect[aria-pressed=true]').waitFor({ timeout: 4000 })
    }
    if (await phone.locator('.moves .light').count()) {
      await tap('轻击')
      await phone.locator('.match[data-swing=slash]').waitFor({ timeout: 3000 })
      await phone.waitForTimeout(512)
      await tap('重击')
      await phone.locator('.match[data-swing=stab]').waitFor({ timeout: 3000 })
      await check('melee')
      await tap('沙漠之鹰')
    } else await tap('切回')
    await equipped('沙漠之鹰')
    await tap('静步')
    await phone.locator('.match .quiet[aria-pressed=true]').waitFor({ timeout: 3000 })
    await tap('蹲下')
    await phone.locator('.match[data-pace=crouch]').waitFor({ timeout: 3000 })
    await tap('起身')
    await tap('跳跃')
    await phone.locator('.match[data-pace=jump]').waitFor({ timeout: 3000 })
    await phone.locator('.menu-toggle').tap()
    await tap('关闭音效')
    await tap('开启音效')
    await tap('操作说明')
    await phone.getByText(/向反方向轻推可以急停/).waitFor({ timeout: 3000 })
    const hold = phone.getByRole('switch', { name: '长按连跳' })
    if (!(await hold.isChecked()) || (await phone.getByRole('switch', { name: '滚轮下跳' }).count()))
      throw Error('Touch jump settings')
    await hold.tap()
    await phone.getByText(/落地时再点「跳跃」/).waitFor({ timeout: 3000 })
    if (errors.length) throw Error(errors.join(' | '))
    return { layouts, errors }
  } finally {
    await phone.close()
  }
}
