// Exercise the real toolbar, mode links, weapon camera and gestures in a built preview.
async page => {
  const errors = []
  const gear = []
  page.on('request', req => {
    if (/\/viewRig[.\-]/.test(req.url())) gear.push(req.url())
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', log => {
    if (log.type() === 'error' || /GL_INVALID|INVALID_OPERATION|incomplete framebuffer/i.test(log.text()))
      errors.push(log.text().slice(0, 300))
  })
  await page.addInitScript(() => {
    const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
    const seen = (window.shots = { world: 0, arms: 0, sounds: 0 })
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 0 && this.context.state === 'running') seen.sounds++
      return start.apply(this, args)
    }
    events.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer.isWebGLRenderer) return
      const render = renderer.render
      renderer.render = function (scene, camera) {
        if (scene.isScene && camera.isPerspectiveCamera) {
          // The lake reflector inherits the far plane and projection
          // matrix, but has its own near plane and nominal FOV.
          if (camera.far === 620 && camera.near === 0.18) {
            seen.world++
            seen.eye = camera.position.toArray()
            seen.angle = camera.rotation.y
            seen.fov = camera.fov
          } else if (camera.far === 185) {
            seen.arms++
            const gun = ['HK416', 'MP9'].find(name => scene.getObjectByName(name)?.visible)
            if (!gun) throw Error('No visible weapon')
            const active = scene.getObjectByName(gun)
            const pose = active.parent
            if (!seen.armsChecked) {
              seen.armsChecked = ['support-glove', 'rear-glove'].every(
                name =>
                  scene.getObjectByName(name)?.getObjectByProperty('isSkinnedMesh', true)?.skeleton.bones.length >=
                  16,
              )
            }
            const lens = active.children.find(part => part.material?.uniforms?.alignment)
            if (!lens) throw Error('No sight on ' + gun)
            const center = lens.getWorldPosition(lens.position.clone()).project(camera)
            seen.aimError = Math.hypot(center.x, center.y)
            seen.reticle = lens.material.uniforms.alignment.value
            if (gun === 'HK416') {
              seen.magazine = active.getObjectByName('magazine').position.y
              seen.lowest = Math.min(seen.lowest ?? 0, seen.magazine)
            }
            seen.gun = gun
            seen.position = pose.position.toArray()
            seen.yaw = pose.rotation.clone().reorder('YXZ').y
          }
        }
        return render.apply(this, arguments)
      }
    })
  })
  const base = page.url()
  const wait = async (f, arg) => page.waitForFunction(f, arg, { timeout: 5200 })
  const key = k => page.keyboard.press(k)
  const mode = name => page.locator('.mode').getByRole('button', { name, exact: true })
  const pace = name => page.locator('.field[data-pace="' + name + '"]').waitFor({ timeout: 4000 })
  const shots = () => page.evaluate(() => ({ ...window.shots }))
  const ready = async () => page.locator('.tour.real:not(:has(.loading)) .menu-toggle').waitFor({ timeout: 90000 })
  const check = (value, msg) => {
    if (!value) throw Error(msg)
  }
  await page.setViewportSize({ width: 1076, height: 1023 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(new URL('/game/3d?map=binhai&at=阅新广场&mode=walk&scene=real', base).href)
  await ready()
  const start = await shots()
  check(start.world > 0 && !start.arms, 'Normal walk drew the rig')
  check(!gear.length, 'Normal walk fetched tactical models')
  await page.keyboard.down('w')
  await wait(z => window.shots.eye[2] < z - 1, start.eye[2])
  await page.keyboard.up('w')
  await page.waitForTimeout(680)
  const before = await shots()
  await mode('COD 模式').click()
  await wait(() => window.shots.gun === 'HK416')
  const after = await shots()
  check(gear.length === 1, 'Expected a single on-demand kit request')
  check(after.armsChecked, 'Expected two gloves with articulated fingers')
  check(!after.reticle, 'Sight lit outside ADS')
  check(
    Math.abs(after.eye[2] - before.eye[2]) < 0.005 && before.angle === after.angle,
    'Switched at a different position',
  )
  await key('Space')
  await pace('jump')
  await wait(y => window.shots.eye[1] > y + 0.32, after.eye[1])
  await pace('still')
  await key('f')
  await page.locator('.kit .status').filter({ hasText: '检视' }).waitFor({ timeout: 4000 })
  await wait(() => Math.abs(window.shots.yaw) > 0.85)
  await wait(() => window.shots.sounds > 0)
  await page.mouse.move(520, 510)
  await page.mouse.down({ button: 'right' })
  await wait(f => window.shots.fov < f * 0.67 && Math.abs(window.shots.position[0]) < 0.01, start.fov)
  await wait(() => window.shots.reticle === 1 && window.shots.aimError < 0.001)
  const aim = await shots()
  await page.mouse.up({ button: 'right' })
  await wait(f => Math.abs(window.shots.fov - f) < 0.1, start.fov)
  await key('n')
  await page.getByRole('button', { name: '开启音效', exact: true }).waitFor()
  const quiet = (await shots()).sounds
  await key('2')
  await wait(() => window.shots.gun === 'MP9' && window.shots.position[1] > -14)
  await page.mouse.down({ button: 'right' })
  await wait(() => Math.abs(window.shots.position[1] + 6.584) < 0.02)
  await wait(() => window.shots.reticle === 1 && window.shots.aimError < 0.001)
  check((await shots()).sounds === quiet, 'Muted switch or aim still played a sound')
  await key('n')
  await page.getByRole('button', { name: '关闭音效', exact: true }).waitFor()
  await key('m')
  await page.getByRole('searchbox').waitFor()
  await page.mouse.up({ button: 'right' })
  await key('Escape')
  await wait(f => window.shots.fov > f * 0.975, start.fov)
  await key('q')
  await wait(() => window.shots.gun === 'HK416' && window.shots.position[1] > -16)
  await wait(n => window.shots.sounds > n, quiet)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const previous = await shots()
  await key('i')
  await wait(() => Math.abs(window.shots.yaw) > 1.29)
  await wait(() => window.shots.lowest < -0.45 && window.shots.magazine === 0)
  const checking = await shots()
  const reused = checking.arms - previous.arms - (checking.world - previous.world)
  check(reused > 0, 'Inspection redrew the entire static campus every frame')
  await key('i')
  await wait(() => Math.abs(window.shots.yaw) < 0.24)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.mouse.wheel(0, 80)
  await wait(() => window.shots.gun === 'MP9' && window.shots.position[1] > -14)
  await key('1')
  await wait(() => window.shots.gun === 'HK416' && window.shots.position[1] > -16)
  await page.keyboard.down('w')
  await page.keyboard.down('Shift')
  await pace('run')
  await page.keyboard.up('Shift')
  await key('Shift')
  await page.keyboard.down('Shift')
  await pace('sprint')
  await key('c')
  await pace('slide')
  await wait(y => window.shots.eye[1] < y - 0.6, start.eye[1])
  await key('Space')
  await pace('jump')
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await key('h')
  await page.getByRole('dialog', { name: '操作说明' }).waitFor()
  await page.getByText('双击 Shift', { exact: true }).waitFor()
  await key('h')
  await pace('still')
  await key('c')
  await pace('crouch')
  await key('c')
  await pace('still')
  await page.keyboard.down('w')
  await pace('walk')
  await page.mouse.down({ button: 'right' })
  await wait(f => window.shots.fov < f * 0.8, start.fov)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await pace('still')
  await wait(f => Math.abs(window.shots.fov - f) < 0.1, start.fov)
  const stopped = await shots()
  await page.waitForTimeout(250)
  check((await shots()).eye[2] === stopped.eye[2], 'Kept moving after blur')
  await page.keyboard.up('w')
  await page.mouse.up({ button: 'right' })
  await page.locator('.viewport').click({ position: { x: 520, y: 300 } })
  await wait(() => document.pointerLockElement || document.querySelector('.mouse-blocked'))
  const locked = await page.evaluate(() => !!document.pointerLockElement)
  const angle = (await shots()).angle
  if (locked) {
    await page.mouse.move(653, 306)
  } else {
    await page.mouse.move(440, 410)
    await page.mouse.down()
    await page.mouse.move(549, 410, { steps: 4 })
    await page.mouse.up()
  }
  await wait(a => Math.abs(window.shots.angle - a) > 0.15, angle)
  await key('Escape')
  await page.getByRole('dialog', { name: '漫游菜单' }).waitFor()
  await wait(() => !document.pointerLockElement)
  await page.getByRole('dialog').getByRole('button', { name: '步行', exact: true }).click()
  await page.locator('.mode .active', { hasText: '步行' }).waitFor()
  check((await page.locator('.field').count()) === 0, 'Rig HUD did not leave')
  const normal = await shots()
  await page.keyboard.down('w')
  await wait(n => window.shots.world > n + 3, normal.world)
  await page.keyboard.up('w')
  check((await shots()).arms === normal.arms, 'Rig rendered after exit')
  await key('t')
  await pace('still')
  await key('c')
  await pace('crouch')
  await key('t')
  await key('c')
  await page.locator('main.driving').waitFor()
  await mode('COD 模式').click()
  await pace('still')
  await mode('全景').click()
  await page.locator('main.overview').waitFor()
  check(!(await page.locator('.field').count()), 'Aerial view still has a rig')
  await page.goto(new URL('/game/3d?scene=real&map=machangdao&mode=cod&at=钟楼', base).href)
  await ready()
  await pace('still')
  check((await shots()).gun === 'HK416', 'Deep link did not equip')
  await key('t')
  await page.locator('.mode .active', { hasText: '步行' }).waitFor()
  check(!errors.length, errors.join(' • '))
  return {
    locked,
    normalLens: start.fov,
    aimingLens: aim.fov,
    aimError: aim.aimError,
    sounds: normal.sounds,
    frames: normal.arms,
    reused,
  }
}
