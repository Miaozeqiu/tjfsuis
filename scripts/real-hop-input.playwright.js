// Exercise the actual keyboard, wheel, HUD, audio and pause handling.
// The same fixture can run on the player-facing hashed preview.
async page => {
  const errors = []
  const check = (ok, note) => {
    if (!ok) throw Error(note)
  }
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: 1076, height: 740 })
  await page.addInitScript(() => {
    const state = (window.hopTest = { jumps: 0, lands: 0 })
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context.state === 'running' && this.buffer) {
        const n = this.buffer.length
        if (n === 23776) state.jumps++
        if ([39391, 41459].includes(n)) state.lands++
      }
      return start.apply(this, args)
    }
  })
  const key = k => page.keyboard.press(k)
  const down = k => page.keyboard.down(k)
  const up = k => page.keyboard.up(k)
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 6000 })
  const count = n => until(n => Number(document.querySelector('.velocity')?.dataset.hops) >= n, n)
  const grounded = () => page.locator('.match[data-pace=still]').waitFor({ timeout: 6000 })
  const energy = () => page.locator('.velocity .speed').textContent().then(Number)
  const setting = name => page.getByRole('switch', { name })
  const wheel = page.getByRole('group', { name: '滚轮跳' })
  const mode = name => wheel.getByRole('button', { name, exact: true })
  const binding = label => page.locator('.key-list div').filter({ has: page.getByText(label, { exact: true }) }).locator('kbd').textContent()
  const primary = () => page.locator('.belt button:first-child[aria-pressed=true]').count()
  const scroll = async dy => {
    await page.mouse.move(522, 310)
    await page.mouse.wheel(0, dy)
  }
  const resume = async () => {
    await key('Escape')
    // WebKit can finish a key press before the modal leaves the top layer.
    await until(() => document.elementFromPoint(522, 310)?.matches('canvas.viewport') &&
      document.querySelector('.tour:not(.paused) .match'))
  }
  const ready = () => page.locator('.tour.strafe:not(:has(.loading)) .match .belt').waitFor({ timeout: 90000 })
  await page.goto(new URL('/game/3d?map=binhai&scene=real&mode=cs2&at=阅新广场', page.url()).href)
  await ready()
  await down('w')
  await until(() => document.querySelector('.velocity .speed')?.textContent === '215')
  await down('Space')
  await count(1)
  await up('w')
  await count(2)
  check((await energy()) === 215, 'Straight re-jump did not conserve momentum')
  check((await page.locator('.stance').textContent()).includes('连跳'), 'Missing hop count')
  await down('d')
  await down('ArrowRight')
  await count(4)
  await up('ArrowRight')
  await up('d')
  const gain = await energy()
  check(gain > 245, 'Key strafe failed ' + gain)
  await up('Space')
  await grounded()
  const cues = await page.evaluate(() => window.hopTest)
  if (cues.jumps) check(cues.jumps === 4 && cues.lands === 4, 'Duplicate or dropped sound ' + JSON.stringify(cues))

  await down('Space')
  await count(2)
  await key('h')
  await setting('长按连跳').waitFor()
  check(await setting('长按连跳').isChecked(), 'Hold should be enabled initially')
  check(await mode('双向').getAttribute('aria-pressed') === 'true', 'Expected both wheel directions by default')
  check((await binding('跳跃')).includes('滚轮') && !(await binding('切换装备')).includes('滚轮'), 'Incorrect default guide')
  await scroll(120)
  await resume()
  await grounded()
  await page.waitForTimeout(330)
  check(await page.locator('.velocity[data-hops="0"]').count(), 'Pause resumed held jump')
  await up('Space')
  for (const dy of [-120, 120]) {
    await scroll(dy)
    await count(1)
    await grounded()
    check(await primary(), 'Default wheel jump changed equipment')
  }
  await page.mouse.click(522, 310)
  await until(() => document.pointerLockElement || document.querySelector('.mouse-blocked'))
  const locked = await page.evaluate(() => !!document.pointerLockElement)
  await down('Control')
  await page.locator('.match[data-pace=crouch]').waitFor({ timeout: 6000 })
  await scroll(-120)
  await count(1)
  await up('Control')
  await grounded()
  await down('Space')
  await count(1)
  await scroll(120)
  await count(2)
  await up('Space')
  await grounded()
  // Repeat notches through a landing, then stop. Wheel taps must neither
  // inherit the swap rate limit nor latch the held-jump source.
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas.viewport')
    let pulses = 0
    const timer = setInterval(() => {
      if (++pulses > 150 || Number(document.querySelector('.velocity')?.dataset.hops) >= 2) {
        clearInterval(timer)
        return
      }
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: pulses % 2 ? 1 : -1, deltaMode: 1, cancelable: true }))
    }, 12)
  })
  await count(2)
  await grounded()
  check(await primary(), 'Repeated taps changed equipment')
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas.viewport')
    for (const input of [{deltaX:120,deltaY:1}, {deltaY:20,ctrlKey:true}, {deltaY:-10,metaKey:true}, {deltaY:0}])
      canvas.dispatchEvent(new WheelEvent('wheel', { ...input, cancelable: true }))
  })
  await page.waitForTimeout(160)
  check(await page.locator('.velocity[data-hops="0"]').count() && await primary(), 'Pinch or horizontal scroll reached gameplay')
  await key('h')
  await setting('长按连跳').click()
  await mode('下滚').click()
  check((await binding('跳跃')).includes('下滚') && (await binding('切换装备')).includes('上滚'), 'Down-only guide')
  await resume()
  await down('Space')
  await count(1)
  await grounded()
  await page.waitForTimeout(290)
  check(await page.locator('.velocity[data-hops="0"]').count(), 'Manual mode repeated')
  await up('Space')
  await scroll(120)
  await count(1)
  check(await primary(), 'Wheel jump changed equipment')
  await scroll(-120)
  await page.locator('.belt button:last-child[aria-pressed=true]').waitFor({ timeout: 5400 })
  await grounded()
  await key('h')
  await mode('上滚').click()
  check((await binding('跳跃')).includes('上滚') && (await binding('切换装备')).includes('下滚'), 'Up-only guide')
  await resume()
  await scroll(-120)
  await count(1)
  await scroll(120)
  await page.locator('.belt button:first-child[aria-pressed=true]').waitFor({ timeout: 5400 })
  await grounded()
  await page.reload()
  await ready()
  await key('h')
  await wheel.waitFor()
  check(
    await mode('上滚').getAttribute('aria-pressed') === 'true' && !(await setting('长按连跳').isChecked()),
    'Bindings not restored',
  )
  check(!errors.length, errors.join(' | '))
  return { gain, cues, locked, restored: true }
}
