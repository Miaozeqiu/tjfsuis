// Standalone practice supports the bundled arsenal and the model-only fallback.
// Inspect WebGL submissions instead of introducing a game-only testing API.
async page => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|INVALID_OPERATION|incomplete framebuffer/i.test(m.text()))
      errors.push(m.text().slice(0, 180))
  })
  await page.setViewportSize({ width: 1100, height: 730 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const locate = gl.getUniformLocation
    const write = gl.uniform1i
    const names = new WeakMap()
    const sample = (window.practice = { body: 0, plume: false, trace: 0, blast: 0, filled: false, clear: false })
    gl.getUniformLocation = function (program, name) {
      const loc = locate.call(this, program, name)
      if (loc && ['numTraces', 'numBlasts', 'smoking'].includes(name)) names.set(loc, name)
      return loc
    }
    gl.uniform1i = function (loc, n) {
      switch (names.get(loc)) {
        case 'smoking':
          if (n) sample.plume = true
          else if (sample.blast) sample.clear = true
          break
        case 'numTraces':
          sample.trace = Math.max(sample.trace, n)
          if (sample.trace && !n) sample.filled = true
          break
        case 'numBlasts':
          sample.blast = Math.max(sample.blast, n)
          break
      }
      return write.call(this, loc, n)
    }
    const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
    events.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer.isWebGLRenderer) return
      const draw = renderer.render
      renderer.render = function (scene, camera) {
        // The standalone actor and a connected player's body now share a rig.
        if (camera.isOrthographicCamera && camera.layers.isEnabled(12) && renderer.getRenderTarget()?.depthTexture) {
          scene.traverseVisible(o => {
            if (o.isSkinnedMesh && o.layers.test(camera.layers)) sample.body++
          })
        }
        return draw.apply(this, arguments)
      }
    })
  })
  await page.goto(new URL('/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2', page.url()).href)
  await page.locator('.tour.strafe:not(:has(.loading)) .match .belt').waitFor({ timeout: 90000 })
  const wait = (test, timeout = 8000) => page.waitForFunction(test, undefined, { timeout })
  try {
    await wait(() => window.practice.body)
    await page.keyboard.press('Escape')
    const options = page.getByRole('group', { name: '实景画面偏好' })
    for (const name of ['画质优先', '帧率优先', '均衡']) {
      const option = options.getByRole('button', { name })
      await option.click()
      if ((await option.getAttribute('aria-pressed')) !== 'true') throw Error('Graphics control ' + name)
    }
    await page.getByRole('button', { name: /继续漫游/ }).click()
    const arsenal = await page.locator('.match .open-library').count()
    let readyAt = 0
    async function toss(id) {
      if (!arsenal) return page.keyboard.press(id === 59 ? '4' : '5')
      await page.keyboard.press('b')
      const library = page.getByRole('dialog', { name: '武器库' })
      await library.locator('nav button').filter({ hasText: '投掷物' }).click()
      await library.locator('.entry[data-id="' + id + '"]').click()
      // In solo play the library pauses the smoke simulation while the
      // shared utility slot continues to recharge in wall-clock time.
      const seconds = parseInt(await library.locator('aside dd').first().innerText(), 10)
      if (!Number.isFinite(seconds)) throw Error('Missing utility cooldown')
      if (Date.now() < readyAt) await page.waitForTimeout(readyAt - Date.now())
      await library.locator('.apply').click()
      await page.locator('.match[data-weapon="' + id + '"]').waitFor({ timeout: 12000 })
      await page.locator('.match .ammo strong').filter({ hasText: /^1$/ }).waitFor({ timeout: 4000 })
      await page.keyboard.down('x')
      await page.locator('.match .empty').filter({ hasText: '松开投掷' }).waitFor({ timeout: 3000 })
      await page.keyboard.up('x')
      await page.locator('.match[data-weapon="0"]').waitFor({ timeout: 5000 })
      readyAt = Date.now() + seconds * 1000
    }
    await toss(59)
    await wait(() => window.practice.plume, 20000)
    await page.waitForTimeout(950)
    await page.keyboard.press('j')
    await wait(() => window.practice.trace)
    await wait(() => window.practice.filled)
    await toss(57)
    await wait(() => window.practice.blast, 14000)
    await page.keyboard.press('t')
    await wait(() => window.practice.clear && !document.querySelector('.tour.strafe'))
    const health = await page.locator('canvas.viewport').evaluate(node => {
      const gl = node.getContext('webgl2')
      return !gl.isContextLost() && !gl.getError()
    })
    if (!health || errors.length) throw Error('WebGL error ' + errors.join(', '))
    return await page.evaluate(() => window.practice)
  } catch (error) {
    throw Error(error + ' ' + JSON.stringify(await page.evaluate(() => window.practice)) + ' ' + errors.join(', '))
  }
}
