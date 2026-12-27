// Actual input, rendered attachments, sound voices and HUD on the hosted
// build. Also exercise the keyboard fallback when pointer lock is unavailable.
async page => {
  const failures = []
  let bankRequests = 0, bankStartedBeforeRig = false
  page.on('request', r => {
    if (r.resourceType() === 'fetch' && r.url().includes('/kit-sounds')) bankRequests++
  })
  page.on('requestfinished', r => {
    if (r.resourceType() === 'fetch' && r.url().includes('/viewmodels')) bankStartedBeforeRig = bankRequests > 0
  })
  page.on('pageerror', e => failures.push(e.message))
  page.on('console', log => {
    if (log.type() === 'error' || /GL_INVALID|INVALID_OPERATION|framebuffer incomplete/i.test(log.text()))
      failures.push(log.text().slice(0, 180))
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const stats = (window.firingTest = {
      reports: 0,
      shells: 0,
      flashes: 0,
      movingFlashes: 0,
      surfaces: 0,
      error: 0,
      slide: 0,
      shots: [],
    })
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.numberOfChannels === 2 && this.buffer.duration > 1.9) {
        stats.reports++
        stats.shots.push(this.buffer.duration)
      }
      return start.apply(this, args)
    }
    const observer = (window.__THREE_DEVTOOLS__ = new EventTarget())
    observer.addEventListener('observe', ({ detail: r }) => {
      if (!r.isWebGLRenderer) return
      const draw = r.render
      r.render = function (scene, camera) {
        const target = r.getRenderTarget()
        if (target?.width === 4 && target?.height === 1 && camera.isOrthographicCamera) stats.surfaces++
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 185) {
          const fx = scene.getObjectByName('discharge')
          const flash = fx?.getObjectByName('muzzle-flash')
          if (flash?.visible) {
            stats.flashes++
            const mount = scene.getObjectByName('viewmodel-motion')
            if (mount?.position.length() > 0.08 && fx.parent === scene) stats.movingFlashes++
            const slot = scene.getObjectByName('AK-47').visible ? 0 : 1
            const tip = scene.getObjectByName('slot' + slot + '_muzzle')
            stats.error = Math.max(
              stats.error,
              flash.position.distanceTo(tip.getWorldPosition(flash.position.clone())),
            )
          }
          if (fx?.children.some(o => o.name === 'spent-casing' && o.visible)) stats.shells++
          stats.slide = scene.getObjectByName('slot1_slide')?.position.x
        }
        return draw.apply(this, arguments)
      }
    })
  })
  const check = (ok, why) => {
    if (!ok) throw Error(why)
  }
  const key = k => page.keyboard.press(k)
  const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 7500 })
  const stats = () => page.evaluate(() => window.firingTest)
  const seconds = ms => page.waitForTimeout(ms)
  const ammo = () => page.locator('.ammo strong').textContent().then(Number)
  const rounds = n => wait(k => document.querySelector('.ammo strong')?.textContent === String(k), n)
  await page.goto(new URL('/game/3d?scene=real&map=binhai&at=阅新广场&mode=cs2', page.url()).href)
  await page.locator('main.strafe:not(:has(.loading)) .match').waitFor({ timeout: 95000 })
  if (!(await page.locator('.ammo').count())) {
    check(!(await page.locator('.fire').count()), 'Unexpected firing without project data')
    return { available: false }
  }
  check(bankStartedBeforeRig && bankRequests === 1, 'Sound bank should download once alongside the model')
  await seconds(1300)
  const mouse = page.mouse
  await mouse.click(540, 385)
  await seconds(240)
  const locked = await page.evaluate(() => !!document.pointerLockElement)
  const click = () => (locked ? mouse.click(540, 385) : key('j'))
  const press = () => (locked ? mouse.down() : page.keyboard.down('j'))
  const release = () => (locked ? mouse.up() : page.keyboard.up('j'))
  check((await ammo()) === 30 && (await stats()).reports === 0, 'Pointer-lock click also fired')
  await key('f')
  await click()
  await rounds(29)
  await wait(() => window.firingTest.reports === 1)
  await page.keyboard.down('d')
  await wait(() => document.querySelector('.speed')?.textContent === '215')
  await press()
  await wait(() => Number(document.querySelector('.ammo strong').textContent) <= 24)
  await release()
  await page.keyboard.up('d')
  await seconds(230)
  const after = await ammo()
  await seconds(540)
  const before = await stats()
  check(after === (await ammo()) && after > 0, 'Trigger stuck after mouseup')
  check(
    before.reports === 30 - after && before.surfaces === before.reports,
    'Audio/shot/position counts disagree ' + JSON.stringify(before),
  )
  check(before.error < 0.001 && before.shells && before.movingFlashes, 'Missing or detached moving effect')
  check(
    before.shots.every((v, i) => v !== before.shots[i - 1]),
    'Same rifle sample repeated',
  )
  await key('n')
  await click()
  await rounds(after - 1)
  await seconds(160)
  check((await stats()).reports === before.reports, 'Muted shot audible')
  await key('n')
  await key('r')
  await page.locator('.belt .name').filter({ hasText: '换匣' }).waitFor({ state: 'attached', timeout: 4400 })
  await rounds(30)
  await page.locator('.belt .name').filter({ hasText: 'AK-47' }).waitFor({ state: 'attached', timeout: 5000 })
  await press()
  await wait(() => Number(document.querySelector('.ammo strong').textContent) < 30)
  await key('2')
  await rounds(7)
  await seconds(1300)
  await release()
  check((await ammo()) === 7, 'Held trigger transferred to sidearm')
  const closed = (await stats()).slide
  await press()
  await rounds(6)
  await seconds(630)
  await release()
  check((await ammo()) === 6, 'Pistol auto-repeated')
  for (let n = 5; n >= 0; n--) {
    await click()
    await rounds(n)
  }
  await seconds(930)
  const empty = await stats()
  check(closed - empty.slide > 0.04, 'Slide failed to lock open')
  await click()
  await seconds(270)
  check(
    (await stats()).reports === empty.reports && (await stats()).surfaces === empty.surfaces,
    'Dry trigger spawned live effects',
  )
  await key('l')
  const dock = page.getByRole('dialog', { name: /本地模型|装备与人物/ })
  await dock.waitFor({ timeout: 4500 })
  const preview = dock.getByRole('combobox', { name: '预览动作' })
  await preview.selectOption({ label: '开火 · 最后一发' })
  const timeline = dock.getByRole('slider', { name: '动作进度' })
  await timeline.fill('0.25')
  await timeline.fill('0')
  await seconds(150)
  check((await stats()).reports === empty.reports, 'Seeking a shot played sound')
  await dock.getByRole('button', { name: '播放', exact: true }).click()
  await wait(n => window.firingTest.reports === n + 1, empty.reports)
  await dock.getByRole('button', { name: '完成', exact: true }).click()
  await rounds(0)
  await key('r')
  await rounds(7)
  await seconds(1450)
  check(Math.abs((await stats()).slide - closed) < 0.002, 'Slide remained open after reload')
  await key('3')
  await page.locator('.ammo').waitFor({ state: 'detached' })
  const dry = await stats()
  await key('j')
  await seconds(230)
  check(
    !(await page.locator('.match .fire').count()) && (await stats()).surfaces === dry.surfaces,
    'Knife emitted live effects',
  )
  await key('1')
  await seconds(1400)
  await page.keyboard.down('j')
  await wait(n => window.firingTest.surfaces > n, dry.surfaces)
  await key('h')
  await page.getByRole('dialog').getByText('开火 / 连射', { exact: true }).waitFor({ timeout: 4500 })
  const paused = await stats()
  await page.keyboard.up('j')
  await key('Escape')
  await page.locator('.match .ammo').waitFor({ timeout: 5000 })
  await seconds(470)
  check((await stats()).surfaces === paused.surfaces, 'Firing resumed after closing help')
  check(!failures.length, failures.join(' | '))
  const result = await stats()
  return {
    locked,
    burst: 30 - after,
    effects: result.surfaces,
    reports: result.reports,
    muzzleError: result.error,
    emptySlide: closed - empty.slide,
  }
}
