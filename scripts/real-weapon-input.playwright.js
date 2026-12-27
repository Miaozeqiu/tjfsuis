// Verify the real keyboard and pointer controls against the rendered view.
// The slower clock tests cover the exact timing of clips and recoil.
async page => {
  const failures = []
  page.on('pageerror', e => failures.push(e.message))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    localStorage.setItem('campus.kit.gloves', 'full')
    const stats = (window.weaponInput = { twist: 0, flash: 0, surface: 0, eyeY: 0, pitch: 0, yaw: 0 })
    const observer = (window.__THREE_DEVTOOLS__ = new EventTarget())
    observer.addEventListener('observe', ({ detail: r }) => {
      if (!r.isWebGLRenderer) return
      const draw = r.render
      r.render = function (scene, camera) {
        const target = r.getRenderTarget()
        if (camera.isOrthographicCamera && target?.width === 4 && target.height === 1) stats.surface++
        if (scene.isScene && camera.isPerspectiveCamera) {
          if (camera.far === 185) {
            const cuff = scene.getObjectByName('arm_lower_R_TWIST1')
            if (cuff) stats.twist = (cuff.rotation.x * 180) / Math.PI
            if (scene.getObjectByName('muzzle-flash')?.visible) stats.flash++
          } else if (camera.far === 620 && camera.near === 0.18) {
            stats.eyeY = camera.position.y
            stats.pitch = camera.rotation.x
            stats.yaw = camera.rotation.y
          }
        }
        return draw.apply(this, arguments)
      }
    })
  })
  const check = (ok, why) => {
    if (!ok) throw Error(why)
  }
  const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 12000 })
  const stats = () => page.evaluate(() => window.weaponInput)
  const key = k => page.keyboard.press(k)
  const swing = id => page.locator('.match[data-swing=' + id + ']').waitFor({ timeout: 4200 })
  const look = (dx, dy) =>
    page
      .locator('.viewport')
      .evaluate(
        (el, [movementX, movementY]) =>
          el.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY, bubbles: true })),
        [dx, dy],
      )
  await page.goto(new URL('/game/3d?scene=real&map=binhai&at=阅新广场&mode=cs2', page.url()).href)
  await page.locator('main.strafe:not(:has(.loading)) .match').waitFor({ timeout: 95000 })
  if (!(await page.locator('.ammo').count())) return { available: false }
  await page.mouse.click(535, 380)
  await page.waitForTimeout(260)
  const locked = await page.evaluate(() => !!document.pointerLockElement)
  await key('3')
  await page.locator('.match.melee').waitFor()
  const idle = () => wait(() => Math.abs(window.weaponInput.twist - 79.9) < 1.1)
  const inspecting = () => wait(() => document.querySelector('.belt .name')?.textContent.trim() === '检视')
  await idle()
  await page.keyboard.down('f')
  await inspecting()
  await wait(() => Math.abs(window.weaponInput.twist - 79.9) > 25)
  await page.keyboard.down('f') // OS repeat must not cancel the hold.
  await page.waitForTimeout(5050)
  check(
    await page
      .locator('.belt .name')
      .textContent()
      .then(v => v.trim() === '检视'),
    'Held F stopped after one take',
  )
  await key('r')
  await page.keyboard.up('f')
  await idle()
  await key('f')
  await inspecting()
  const gaps = [0, 8, 34, 76, 145]
  for (const gap of gaps) {
    await page.waitForTimeout(150)
    await key('r')
    if (gap) await page.waitForTimeout(gap)
    await key('f')
    await inspecting()
  }
  if (locked) await page.mouse.down()
  else await page.keyboard.down('j')
  await swing('slash')
  await page.waitForTimeout(590)
  if (locked) await page.mouse.up()
  else await page.keyboard.up('j')
  await page.locator('.match[data-swing]').waitFor({ state: 'detached', timeout: 6600 })
  check((await stats()).surface === 0, 'Open air registered a knife hit')
  if (locked) {
    const y = (await stats()).eyeY
    await key('c')
    await look(0, 560)
    await wait(y => window.weaponInput.pitch < -1.29 && window.weaponInput.eyeY < y - 0.555, y)
  }
  // The floor is within a crouched slash but outside a stab.
  if (locked) {
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
  } else await key('k')
  await swing('stab')
  await page.locator('.match[data-swing]').waitFor({ state: 'detached', timeout: 6600 })
  check((await stats()).surface === 0, 'Short stab hit a distant surface')
  await key('j')
  await swing('slash')
  if (locked) await wait(() => window.weaponInput.surface === 1)
  await page.locator('.match[data-swing]').waitFor({ state: 'detached', timeout: 6600 })
  const cuts = await stats()
  check(cuts.surface === Number(locked) && !cuts.flash, 'Blade impact count or effects mismatch')
  if (locked) {
    await look(0, -504)
    await key('c')
    await wait(() => Math.abs(window.weaponInput.pitch) < 0.01)
  }
  await key('1')
  await page.locator('.ammo strong').filter({ hasText: '30' }).waitFor()
  // A fresh hold during the draw survives until the rifle is ready.
  const before = await stats()
  await page.keyboard.down('j')
  await page.waitForTimeout(170)
  check(!(await stats()).flash, 'Fired before the rifle was ready')
  await wait(() => Number(document.querySelector('.ammo strong').textContent) <= 24)
  await page.keyboard.up('j')
  const during = await stats()
  check(during.pitch - before.pitch > 0.02 && during.flash, 'Missing camera kick')
  if (locked) await look(46, 18)
  const pitch = before.pitch - (locked ? 18 * 0.0026 : 0),
    yaw = before.yaw - (locked ? 46 * 0.0026 : 0)
  await wait(
    ([x, y]) =>
      Math.abs(window.weaponInput.pitch - x) < 0.00001 && Math.abs(window.weaponInput.yaw - y) < 0.00001,
    [pitch, yaw],
  )
  check(!failures.length, failures.join(' | '))
  return {
    locked,
    gaps,
    bladeContacts: cuts.surface,
    burstDegrees: ((during.pitch - before.pitch) * 180) / Math.PI,
    mousePreserved: locked,
  }
}
