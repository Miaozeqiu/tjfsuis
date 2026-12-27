// Check the actual WebGL view matrix, not just the CSS cursor or the minimap.
// With Pointer Lock the browser freezes clientX/Y. Without it, the same
// movement must work before the first click and after a rejected request.
;async (page) => {
  const tour = await page.context().browser().newPage({
    viewport: { width: 880, height: 620 }, reducedMotion: 'reduce',
  })
  try {
    await tour.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype
      const find = gl.getUniformLocation
      const write = gl.uniformMatrix4fv
      const views = new WeakSet()
      gl.getUniformLocation = function (program, name) {
        const location = find.apply(this, arguments)
        if (location && name === 'viewMatrix' && this.canvas.matches?.('.viewport')) views.add(location)
        return location
      }
      gl.uniformMatrix4fv = function (location, transpose, matrix) {
        if (views.has(location)) window.viewAngles = [Math.atan2(-matrix[2], matrix[10]), Math.asin(matrix[6])]
        return write.apply(this, arguments)
      }
    })
    const angles = () => tour.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return window.viewAngles
    })
    const locked = () => tour.evaluate(() => document.pointerLockElement?.matches('.viewport') ?? false)
    const ready = () => tour.locator('.tour.roaming:not(:has(.loading))').waitFor()
    const pause = tour.getByRole('dialog', { name: '漫游菜单' })
    const check = (ok, message) => { if (!ok) throw Error(message) }
    const turn = async (mode, held = false) => {
      await ready()
      await tour.mouse.move(440, 310)
      const [yaw, pitch] = await angles()
      // Move to the right and down. The first input has no buttons pressed.
      await tour.mouse.move(520, 335)
      const [next, tilt] = await angles()
      const diff = Math.atan2(Math.sin(next - yaw), Math.cos(next - yaw))
      const expected = mode === 'drive' ? 0.48 : 0.4
      check(Math.abs(diff - expected) < 0.02, mode + ' yaw delta ' + diff)
      check(tilt - pitch > 0.04, mode + ' pitch did not follow the mouse')
      if (held) check(await tour.locator('.grab[aria-pressed="true"]').count(), 'Turning cancelled a grab')
    }
    const visit = async (query) => {
      await tour.goto(new URL('/game/3d?' + query, page.url()).href)
      await ready()
    }
    await visit('map=machangdao&at=钟楼&mode=drive')
    await turn('drive')
    await tour.mouse.click(440, 310)
    await tour.waitForFunction(() => !!document.pointerLockElement || !!document.querySelector('.mouse-notice'))
    const hasLock = await locked()
    if (!hasLock) {
      await tour.locator('.mouse-notice').getByRole('button', { name: '重试' }).waitFor()
      check(await tour.locator('.viewport').evaluate(el => getComputedStyle(el).cursor !== 'none'),
        'The cursor must not be invisible after a refused lock')
    }
    await turn('drive')
    await tour.keyboard.press('Escape')
    await pause.waitFor()
    check(!await locked(), 'Mouse still locked in menu')
    const frozen = await angles()
    await tour.mouse.move(355, 310)
    check((await angles()).every((v, i) => v === frozen[i]), 'Menu mouse changed view')
    await pause.getByRole('button', { name: '步行' }).click()
    await turn('walk')
    await tour.keyboard.press('m')
    await tour.getByRole('dialog', { name: '马场道校区平面地图' }).waitFor()
    check(!await locked(), 'Mouse still locked on map')
    await tour.keyboard.press('Escape')
    await turn('walk')
    // An old driving bookmark must keep the place and enter the companion view.
    await visit('map=binhai&at=三号教学楼&mode=drive')
    await tour.locator('.map-caption strong').filter({ hasText: '三号教学楼' }).waitFor()
    await turn('avatar')
    await tour.keyboard.press('b')
    const partners = tour.getByRole('dialog', { name: '切换伙伴' })
    await partners.waitFor()
    const preview = await angles()
    await tour.mouse.move(440, 310)
    await tour.mouse.move(520, 335)
    check(!await locked() && (await angles()).every((v, i) => v === preview[i]), 'Partner selection moved')
    await partners.getByRole('button', { name: '水獭' }).click()
    await tour.locator('.tricks').waitFor({ state: 'attached' })
    check((await angles()).every((v, i) => Math.abs(v - preview[i]) < 0.001), 'Partner switch moved camera')
    await tour.mouse.click(440, 310)
    await tour.waitForFunction(() => !!document.pointerLockElement || !!document.querySelector('.mouse-notice'))
    await turn('avatar')
    await tour.mouse.down()
    await tour.locator('.grab[aria-pressed="true"]').waitFor({ state: 'attached' })
    await turn('avatar', true)
    await tour.mouse.up()
    await tour.locator('.grab[aria-pressed="false"]').waitFor({ state: 'attached' })
    if (await locked()) {
      // Equivalent to an Escape consumed by browser chrome, without a keydown.
      await tour.evaluate(() => document.exitPointerLock())
      await pause.waitFor()
    }
    await visit('map=machangdao&at=钟楼&mode=walk')
    await turn('walk')
    await tour.keyboard.press('v')
    await tour.locator('.tour:not(:has(.stick))').waitFor()
    await turn('orbit')
    return { hasLock, drive: true, walk: true, avatar: true, orbit: true }
  } finally {
    await tour.close()
  }
}
