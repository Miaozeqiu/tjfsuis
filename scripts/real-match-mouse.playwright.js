// Test real mouse events and a page-level gesture recognizer in isolation.
// Only the test page creates history entries.
async page => {
  const check = (ok, message) => {
    if (!ok) throw Error(message)
  }
  const guardBack = await page.evaluate(async () => {
    const { matchMouse } = await import('/src/binhai3d/matchMouse.ts')
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.width = 800
    canvas.height = 500
    const ac = new AbortController()
    const probe = (window.probe = { active: true, outside: [], motion: 0, buttons: [], traversals: [] })
    const types = ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'auxclick', 'contextmenu']
    for (const type of types) {
      document.addEventListener(type, e => {
        if (e.buttons & 6 || e.button === 1 || e.button === 2) probe.outside.push(type)
      }, true)
    }
    const listen = matchMouse(canvas, () => probe.active, ac.signal)
    let lastX
    for (const type of types) {
      listen(type, e => {
        if (type === 'mousedown' && e.button === 2) lastX = e.clientX
        if (type === 'mousemove' && e.buttons & 2) {
          probe.motion += e.clientX - lastX
          lastX = e.clientX
        }
        if (type === 'mousedown' || type === 'mouseup') probe.buttons.push([e.button, e.defaultPrevented])
      })
    }
    window.stopGame = () => ac.abort()
    window.navigation?.addEventListener('navigate', event => {
      if (event.navigationType === 'traverse') probe.traversals.push(event.defaultPrevented)
    })
    return !!window.navigation && !navigator.vendor.startsWith('Apple')
  })
  const read = () => page.evaluate(() => window.probe)
  const drag = async (x = 270, y = 185) => {
    await page.mouse.move(675, 185)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(x, y, { steps: 8 })
    await page.mouse.up({ button: 'right' })
  }
  await page.mouse.click(300, 220)
  await page.mouse.click(300, 220, { button: 'middle' })
  await page.evaluate(() => history.pushState(null, '', '#match'))
  await drag()
  await page.evaluate(() => history.back())
  if (guardBack) {
    await page.waitForFunction(() => window.probe.traversals.length === 1)
    check((await read()).traversals[0] && page.url().endsWith('#match'), 'Matching back escaped the game')
    await page.evaluate(() => history.back())
  }
  await page.waitForFunction(() => !location.hash, null, { timeout: 1500 })
  const result = await read()
  check(!result.traversals.at(-1), 'Ordinary back was blocked')
  check(result.motion === -405 && result.outside.length === 0, 'Lost camera motion or leaked a gesture')
  check(result.buttons.length === 6 && result.buttons.every(([button, canceled]) => !!button === canceled),
    'Left, middle or right press was suppressed, duplicated or left to the browser')
  if (guardBack) {
    // The forward gesture uses the history entry left by the preceding Back.
    await page.mouse.move(270, 185)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(675, 185, { steps: 8 })
    await page.mouse.up({ button: 'right' })
    await page.evaluate(() => history.forward())
    await page.waitForFunction(n => window.probe.traversals.length > n, result.traversals.length)
    check((await read()).traversals.at(-1) && !page.url().endsWith('#match'), 'Matching forward escaped the game')
    // Exercise the browser Forward control after the gesture. Chromium can
    // ignore a second scripted history.forward() at the last history entry.
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForFunction(() => location.hash === '#match', null, { timeout: 1500 })
    await page.goBack({ waitUntil: 'commit' })
    await page.waitForFunction(() => !location.hash, null, { timeout: 1500 })
    // Vertical, opposite, tiny, keyboard and delayed exits are intentional.
    for (const [x, y, action] of [[640, 410], [740, 185], [670, 185], [270, 185, 'Alt'], [270, 185, 'wait']]) {
      await page.evaluate(() => history.pushState(null, '', '#match'))
      await drag(x, y)
      if (action === 'Alt') await page.keyboard.press('Alt')
      if (action === 'wait') await page.waitForTimeout(320)
      await page.evaluate(() => history.back())
      await page.waitForFunction(() => !location.hash, null, { timeout: 1500 })
    }
  }
  await page.evaluate(() => { window.probe.active = false })
  await drag()
  check((await read()).outside.includes('mousedown'), 'Paused game swallowed the mouse')
  const beforeUnmount = await read()
  await page.evaluate(() => {
    window.probe.active = true
    window.probe.outside = []
    window.stopGame()
  })
  await drag()
  const released = await read()
  check(released.outside.includes('mouseup') && released.motion === beforeUnmount.motion, 'Unmount leaked input listeners')
  return { guardBack, rightDrag: result.motion, leakedEvents: result.outside.length }
}
