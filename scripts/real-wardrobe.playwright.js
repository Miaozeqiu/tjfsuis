// Runs against either Vite or a hashed build. Observe real draw calls and
// Web Audio sources, without adding game internals or test flags to the UI.
async page => {
  const errors = [],
    requests = []
  const check = (value, message) => {
    if (!value) throw Error(message)
  }
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => {
    if (r.resourceType() === 'fetch') requests.push(r.url().split('/').at(-1))
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(5000)
    const t = (window.loadoutTest = { played: [], live: 0, actorFrames: 0 })
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const out = start.apply(this, args)
      if (this.context.state === 'running') {
        t.played.push([this.buffer.length, args[1], args[2]])
        t.live++
        this.addEventListener('ended', () => t.live--, { once: true })
      }
      return out
    }
    const bus = (window.__THREE_DEVTOOLS__ = new EventTarget())
    bus.addEventListener('observe', ({ detail: r }) => {
      if (!r.isWebGLRenderer) return
      const draw = r.render
      r.render = function (scene, cam) {
        const result = draw.apply(this, arguments)
        if (cam.far === 185) {
          const g = scene.getObjectByName('project-viewmodel')
          if (!g?.visible) return result
          const v = n => g.getObjectByName(n)?.visible
          t.hands = ['view_hands', 'hands_bureau', 'hands_field', 'hands_diver', 'hands_full'].filter(v)
          t.sleeve = ['sleeve_bureau', 'sleeve_field', 'sleeve_diver'].filter(v)
          t.body = [0, 1, 2].map(n => ['legacy', 'body'].filter(s => v('slot' + n + '_' + s)).join())
        } else if (cam.far === 50 && r.domElement.closest('.studio')) {
          t.actorFrames++
          const model = scene.getObjectByName('uniform')
          if (model) {
            t.paint = !!scene.getObjectByName('painted_rifle')?.visible
            t.angle = model.parent.parent.rotation.y
          }
        }
        return result
      }
    })
  })
  const url = new URL('/game/3d?map=binhai&scene=real&at=阅新广场&mode=cs2', page.url()).href
  const key = k => page.keyboard.press(k)
  const state = () => page.evaluate(() => window.loadoutTest)
  const count = async () => (await state()).played.length
  const wait = (fn, value) => page.waitForFunction(fn, value, { timeout: 9000 })
  const ready = () => page.locator('.belt button[aria-pressed=true]').waitFor({ timeout: 90000 })
  const menu = page.getByRole('dialog', { name: '装备与人物' })
  const click = name => menu.getByRole('button', { name, exact: true }).click()
  const select = async name => {
    await click(name)
    await menu.getByRole('button', { name, exact: true, pressed: true }).waitFor()
  }
  const active = async (name, index) => wait(([n, i]) => window.loadoutTest.body?.[i] === n, [name, index])
  await page.goto(url)
  await ready()
  if (!(await page.getByRole('button', { name: /换装/ }).count())) return { available: false }
  await wait(() => window.loadoutTest.sleeve?.[0] === 'sleeve_bureau')
  check(!requests.some(q => /^(bureau|diver|field|rescue).*\.glb/.test(q)), 'Eager character load')
  await wait(() =>
    performance
      .getEntriesByType('resource')
      .some(e => e.name.includes('kit-sounds') && e.name.includes('.bin') && e.initiatorType === 'fetch'),
  )
  await page.waitForTimeout(350)
  await key('f')
  await wait(() => window.loadoutTest.played.length > 0)
  await key('f')
  await wait(() => window.loadoutTest.live === 0)
  await key('j')
  await page.locator('.ammo strong', { hasText: /^29$/ }).waitFor({ timeout: 5000 })
  const before = await count()
  await key('r')
  await wait(n => window.loadoutTest.played.length >= n + 6, before)
  await key('l')
  await menu.waitFor()
  const preview = menu.getByRole('combobox', { name: '预览动作' })
  const timeline = menu.getByRole('slider', { name: '动作进度' })
  await wait(() => !window.loadoutTest.live)
  const prior = await count()
  await preview.selectOption({ label: '换匣' })
  await timeline.fill('1.5')
  await timeline.fill('0')
  await page.waitForTimeout(200)
  check((await count()) === prior, 'Scrubbing played events')
  await click('播放')
  await wait(n => window.loadoutTest.played.length > n, prior)
  await click('暂停')
  await wait(() => !window.loadoutTest.live)
  const frozen = await count()
  await page.waitForTimeout(430)
  check((await count()) === frozen, 'Paused event played')
  let paints = 0
  for (const [index, name] of ['主武器', '副武器', '刀具'].entries()) {
    await click(name)
    const cards = menu.locator('.finishes button')
    for (const card of (await cards.all()).slice(1)) {
      await card.click()
      await page.waitForFunction(
        el => el.getAttribute('aria-pressed') === 'true',
        await card.elementHandle(),
        {
          timeout: 8000,
        },
      )
      const label = await card.innerText()
      await active(index < 2 && label !== '蓝色谜题' ? 'legacy' : 'body', index)
      paints++
    }
    await select('原版')
    await active('body', index)
    await select(['血腥运动', '沙漠之狐', '传说'][index])
  }
  check(paints === 13, 'Missing appearances')
  await click('人物')
  const agents = menu.locator('.agents button')
  for (const button of await agents.all()) {
    await button.click()
    await menu.locator('.studio footer').waitFor()
    await wait(() => window.loadoutTest.paint)
  }
  const canvas = menu.locator('.studio canvas')
  const initial = (await state()).angle
  await canvas.press('ArrowRight')
  await wait(y => window.loadoutTest.angle !== y, initial)
  await click('查看细节')
  await click('查看全身')
  await click('手臂')
  await wait(() => window.loadoutTest.sleeve.join() === 'sleeve_diver')
  await select('露指手套')
  await wait(() => window.loadoutTest.hands.join() === 'view_hands' && !window.loadoutTest.sleeve.length)
  await select('全指手套')
  await wait(() => window.loadoutTest.hands.join() === 'hands_full' && !window.loadoutTest.sleeve.length)
  await select('人物配套')
  await click('装备')
  await click('主武器')
  await page.setViewportSize({ width: 320, height: 568 })
  await select('混沌点阵')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => {
    const active = document.querySelector('.finishes [aria-pressed=true]'),
      cell = active.getBoundingClientRect(),
      strip = active.parentElement.getBoundingClientRect()
    return cell.left >= strip.left - 1 && cell.right <= strip.right + 1
  })
  await click('完成')
  await wait(
    () =>
      window.loadoutTest.hands.join() === 'hands_diver' &&
      window.loadoutTest.sleeve.join() === 'sleeve_diver',
  )
  await key('n')
  const muted = await count()
  await key('3')
  await page.waitForTimeout(750)
  check(muted === (await count()), 'Muted cue')
  await key('n')
  await key('f')
  await wait(n => window.loadoutTest.played.length >= n + 3, muted)
  const log = await state()
  check(
    log.played.every(([n, offset, duration]) => n > 0 && offset === 0 && duration > 0),
    'Non-native recording',
  )
  await page.reload()
  await ready()
  await wait(
    () =>
      window.loadoutTest.sleeve?.join() === 'sleeve_diver' &&
      window.loadoutTest.body.join() === 'legacy,legacy,body',
  )
  await key('l')
  for (const [index, name] of ['主武器', '副武器', '刀具'].entries()) {
    await click(name)
    await menu.getByRole('button', { name: ['混沌点阵', '沙漠之狐', '传说'][index], pressed: true }).waitFor()
  }
  await click('人物')
  check((await agents.last().getAttribute('aria-pressed')) === 'true', 'Agent was not restored')
  await click('完成')
  check(!errors.length, errors.join(','))
  return {
    paints,
    agents: 4,
    actorFrames: log.actorFrames,
    played: log.played.length,
    mute: true,
    restore: true,
  }
}
