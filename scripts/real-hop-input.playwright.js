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
  check(!(await setting('滚轮下跳').isChecked()), 'Wheel binding should be opt-in')
  await key('Escape')
  await grounded()
  await page.waitForTimeout(330)
  check(await page.locator('.velocity[data-hops="0"]').count(), 'Pause resumed held jump')
  await up('Space')
  await key('h')
  await setting('长按连跳').click()
  await setting('滚轮下跳').click()
  await key('Escape')
  await down('Space')
  await count(1)
  await grounded()
  await page.waitForTimeout(290)
  check(await page.locator('.velocity[data-hops="0"]').count(), 'Manual mode repeated')
  await up('Space')
  await page.mouse.move(522, 310)
  await page.mouse.wheel(0, 120)
  await count(1)
  check(await page.locator('.belt button:first-child[aria-pressed=true]').count(), 'Wheel jump changed equipment')
  await page.mouse.wheel(0, -120)
  await page.locator('.belt button:last-child[aria-pressed=true]').waitFor({ timeout: 5400 })
  await grounded()
  await page.reload()
  await ready()
  await key('h')
  await setting('滚轮下跳').waitFor()
  check(
    (await setting('滚轮下跳').isChecked()) && !(await setting('长按连跳').isChecked()),
    'Bindings not restored',
  )
  check(!errors.length, errors.join(' | '))
  return { gain, cues, restored: true }
}
