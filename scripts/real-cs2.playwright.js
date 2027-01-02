// Validate the real camera, two independent loadouts and moving parts. Also
// runs on the hashed preview, without importing anything from the source tree.
async page => {
  const errors = [],
    files = []
  const check = (ok, why) => {
    if (!ok) throw Error(why)
  }
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', log => {
    if (log.type() === 'error' || /GL_INVALID|INVALID_OPERATION|incomplete framebuffer/i.test(log.text()))
      errors.push(log.text().slice(0, 200))
  })
  page.on('request', r => {
    if (r.resourceType() === 'fetch' && /\/(?:(field|strafe)(-.+)?\.bin|viewmodels(-.+)?\.glb)/.test(r.url()))
      files.push(r.url())
  })
  await page.setViewportSize({ width: 1100, height: 760 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
    const s = (window.testKit = {
      frames: 0,
      contacts: 0,
      sound: 0,
      turn: 0,
      mag: 0,
      slide: 0,
      steps: 0,
      empty: 0,
    })
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context.state === 'running') {
        if (args[1] >= 7.754 || (args[1] === 0 && this.buffer?.duration === args[2])) s.sound++
        if (args[1] < 1.88) s.steps++
      }
      return play.apply(this, args)
    }
    events.addEventListener('observe', ({ detail: r }) => {
      if (!r.isWebGLRenderer) return
      const render = r.render
      let skyVolume, lobbyFloor
      r.render = function (scene, camera) {
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 620 && camera.near === 0.18) {
          s.eye = camera.position.toArray()
          s.zoom = camera.fov
          s.angle = camera.rotation.y
          s.orientation = camera.quaternion.toArray()
        }
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 185) {
          const target = r.getRenderTarget()
          s.rigSamples = target?.samples
          s.rigWidth = target?.width
          const visible = []
          scene.traverseVisible(o => {
            if (['AK-47', '沙漠之鹰', '蝴蝶刀', 'HK416', 'MP9'].includes(o.name)) visible.push(o)
          })
          if (visible.length !== 1) s.empty++
          const weapon = visible[0]
          if (weapon) {
            const mount = scene.getObjectByName('viewmodel-motion')
            s.offset = mount?.position.length()
            s.tilt = mount?.rotation.z
            s.mounted = mount?.getObjectByName(weapon.name) === weapon
            s.active = weapon.name
            s.frames++
            s.spin = Math.abs(weapon.parent.rotation.y)
            s.y = weapon.parent.position.y
            s.turn = Math.max(s.turn, Math.abs(weapon.getObjectByName('free-handle')?.rotation.x || 0))
            s.mag = Math.max(s.mag, -(weapon.getObjectByName('rifle-magazine')?.position.y || 0))
            s.slide = Math.max(s.slide, weapon.getObjectByName('slide')?.position.z || 0)
            const rig = scene.getObjectByName('project-viewmodel')
            s.native = !!rig?.visible
            if (s.native) {
              const arms = ['view_hands', 'hands_bureau', 'hands_field', 'hands_diver', 'hands_full']
                .map(n => rig.getObjectByName(n))
                .filter(a => a?.visible)
              const mesh = arms[0]?.getObjectByProperty('isSkinnedMesh', true)
              if (
                arms.length === 1 &&
                mesh &&
                weapon.parent.name === 'wpn' &&
                ['L', 'R'].every(
                  side => mesh.skeleton.getBoneByName('hand_' + side)?.parent.name === 'arm_lower_' + side,
                )
              )
                s.contacts++
              s.hand = rig.getObjectByName('hand_L').matrixWorld.elements[12]
              const slot = visible[0].name === 'AK-47' ? 'slot0_' : 'slot1_'
              s.localMag = rig.getObjectByName(slot + 'clip').position.toArray()
              s.turn = Math.max(s.turn, Math.abs(rig.getObjectByName('slot2_blade').quaternion.y))
            } else if (
              ['support', 'rear'].every(
                id =>
                  scene
                    .getObjectByName(id + '-glove')
                    .getObjectByProperty('isSkinnedMesh', true)
                    ?.skeleton.bones.find(b => b.name === 'Cuff')?.parent ===
                  scene.getObjectByName(id + '-sleeve').skeleton.bones[0],
              )
            )
              s.contacts++
          }
        }
        const result = render.apply(this, arguments)
        if (scene.isScene && camera.far === 620 && camera.near === .18) {
          if (!skyVolume) scene.traverseVisible(o => {
            if (o.isMesh && !skyVolume) skyVolume = r.properties.get(o.material).uniforms?.skyVolume
          })
          s.lightDepth = skyVolume?.value?.image?.depth
          s.sun = scene.children.find(o => o.isDirectionalLight)?.intensity
          lobbyFloor ??= scene.getObjectByName('main-lobby-floor')
          s.bakedFloor = !!lobbyFloor?.material.isMeshStandardMaterial && lobbyFloor.receiveShadow
        }
        return result
      }
    })
  })
  const base = page.url()
  await page.goto(new URL('/game/3d?scene=real&map=binhai&at=阅新广场&mode=cs2', base).href)
  const mode = name => page.locator('.mode').getByRole('button', { name, exact: true })
  const key = k => page.keyboard.press(k)
  const wait = (test, arg) => page.waitForFunction(test, arg, { timeout: 12000 })
  const state = () => page.evaluate(() => ({ ...window.testKit }))
  const ready = async name => {
    await wait(n => window.testKit.active === n && (window.testKit.native || window.testKit.y > -17), name)
    await page.waitForTimeout(480)
  }
  const pace = name => page.locator('.match[data-pace="' + name + '"]').waitFor({ timeout: 5000 })
  await page.locator('.tour.strafe .match').waitFor({ timeout: 90000 })
  await ready('AK-47')
  await wait(() => window.testKit.lightDepth > 19)
  const start = await state()
  check(Math.abs(start.zoom - 74) < .01 && Math.abs(start.eye[1] - 1.715) < .01, 'Plaza lens or eye height')
  check(start.bakedFloor, 'Lobby did not switch to the baked floor')
  check(Math.abs(start.sun - Math.PI * 1.78) < .01, 'Scene key does not match the baked radiance')
  check(
    files.length === 1 && files[0].includes(start.native ? '/viewmodels' : '/strafe'),
    'Unexpected requests ' + JSON.stringify(files),
  )
  await page.keyboard.down('d')
  await pace('run')
  await wait(() => document.querySelector('.speed').textContent === '215')
  await wait(() => window.testKit.offset > 0.2 && Math.abs(window.testKit.tilt) > 0.002)
  const strafe = await state()
  check(start.offset === 0 && strafe.mounted, 'The held item must move from a neutral mount')
  check(
    Math.abs(strafe.eye[1] - start.eye[1]) < 1e-6 &&
      strafe.orientation.every((v, i) => Math.abs(v - start.orientation[i]) < 1e-6) &&
      strafe.zoom === start.zoom,
    'Viewmodel motion leaked into the campus camera',
  )
  await page.keyboard.down('Shift')
  await pace('walk')
  await wait(() => document.querySelector('.speed').textContent === '99')
  const quiet = (await state()).steps
  await page.waitForTimeout(710)
  check((await state()).steps === quiet, 'Footsteps during quiet walk')
  await page.keyboard.up('d')
  await pace('still')
  await page.keyboard.up('Shift')
  await wait(() => window.testKit.offset === 0 && window.testKit.tilt === 0)
  await page.keyboard.down('Control')
  await pace('crouch')
  await page.keyboard.up('Control')
  await pace('still')
  await key('c')
  await pace('crouch')
  await key('c')
  await key('Space')
  await pace('jump')
  await pace('still')
  check(Math.abs((await state()).zoom - start.zoom) < 0.01, 'An unintended FOV change')
  if (start.native) {
    const performing = name =>
      page.locator('.belt .name').filter({ hasText: name }).waitFor({ state: 'attached', timeout: 5500 })
    const before = await state()
    await key('f')
    await performing('检视')
    await wait(x => Math.abs(window.testKit.hand - x) > 2, before.hand)
    await key('f')
    await performing('AK-47')
    for (const [slot, name] of [
      ['1', 'AK-47'],
      ['2', '沙漠之鹰'],
    ]) {
      if (slot !== '1') {
        await key(slot)
        await ready(name)
        await page.waitForTimeout(740) // Wait for the one-second draw before shooting.
      }
      await key('j')
      await page
        .locator('.ammo strong', { hasText: slot === '1' ? /^29$/ : /^6$/ })
        .waitFor({ timeout: 4500 })
      const initial = (await state()).localMag
      await key('r')
      await performing('换匣')
      await wait(pos => window.testKit.localMag.some((n, i) => Math.abs(n - pos[i]) > 0.06), initial)
    }
    await key('3')
    await ready('蝴蝶刀')
    await key('f')
    await performing('检视')
    await wait(() => window.testKit.turn > 0.55)
  } else {
    // Optional equipment actions cannot run without a native clip, even
    // when those keys, or the secondary mouse button, are pressed repeatedly.
    for (const [slot, name] of [
      ['1', 'AK-47'],
      ['2', '沙漠之鹰'],
      ['3', '蝴蝶刀'],
    ]) {
      await key(slot)
      await ready(name)
      const before = await state()
      await key('f')
      await key('r')
      await page.mouse.click(560, 460, { button: 'right' })
      await page.waitForTimeout(330)
      const after = await state()
      check(
        after.active === name && after.spin === before.spin && after.y === before.y,
        'Missing clip moved the rig',
      )
      check(
        after.mag === 0 && after.slide === 0 && after.turn === 0 && after.sound === 0,
        'Fallback animation or equipment cue ' + JSON.stringify(after),
      )
      check(
        (await page.locator('.belt .name').textContent()).trim() === name,
        'Missing action shown as active',
      )
      check(!(await page.locator('.moves .reload, .moves .inspect').count()), 'Unavailable touch action')
    }
  }
  await key('q')
  await ready('沙漠之鹰')
  await key('h')
  await page.getByRole('group', { name: '滚轮跳' }).getByRole('button', { name: '关闭', exact: true }).click()
  await key('Escape')
  await page.mouse.move(510, 300)
  await page.mouse.wheel(0, -120)
  await ready('AK-47')
  await page.mouse.wheel(0, 120)
  await ready('沙漠之鹰')
  await key('h')
  const dialog = page.getByRole('dialog')
  await dialog.getByText('急停', { exact: true }).waitFor()
  check(!(await dialog.getByText('滑铲', { exact: true }).count()), 'Other mode bindings visible')
  check(
    (await dialog.getByText(/^(检视|换匣)$/).count()) === (start.native ? 2 : 0),
    'Action guide does not match clips',
  )
  await key('Escape')
  await pace('still')
  const here = (await state()).eye
  await mode('COD 模式').click()
  await ready('HK416')
  const field = await state()
  check(Math.abs(field.zoom - 61) < .01 && field.lightDepth === 19 && !field.bakedFloor && Math.abs(field.sun - 4.21) < .01,
    'Match lens or lighting leaked into another kit')
  await key('2')
  await ready('MP9')
  await mode('CS2 模式').click()
  await ready('沙漠之鹰')
  check((await state()).lightDepth === start.lightDepth, 'Cached atlas not rebound')
  const eye = (await state()).eye
  check(Math.hypot(eye[0] - here[0], eye[2] - here[2]) < 0.01, 'Teleport on mode switch')
  await key('t')
  await page.locator('.match').waitFor({ state: 'detached' })
  await key('y')
  await ready('沙漠之鹰')
  await page.locator('.viewport').click({ position: { x: 526, y: 320 } })
  await wait(() => document.pointerLockElement || document.querySelector('.mouse-blocked'))
  const locked = await page.evaluate(() => !!document.pointerLockElement)
  const angle = (await state()).angle
  if (locked) {
    await page.mouse.move(680, 322)
  } else {
    await page.mouse.move(412, 320)
    await page.mouse.down()
    await page.mouse.move(568, 320, { steps: 4 })
    await page.mouse.up()
  }
  await wait(previous => Math.abs(window.testKit.angle - previous) > 0.15, angle)
  await key('Escape')
  await page.getByRole('dialog', { name: '漫游菜单' }).waitFor()
  await wait(() => !document.pointerLockElement)
  const end = await state()
  check(
    !end.empty && end.frames === end.contacts,
    'Hand attachments ' + end.contacts + ' / ' + end.frames + ' , empty frames ' + end.empty,
  )
  // The first viewport is below the foreground sampling threshold.
  // Cross it once, then switch both ways at the same canvas size.
  if (start.rigSamples > 2) {
    await page.setViewportSize({ width: 1680, height: 1000 })
    for (const [label, samples] of [['画质优先', start.rigSamples], ['均衡', 2]]) {
      await page.getByRole('button', { name: label, exact: true }).click()
      await key('Escape')
      await wait(n => window.testKit.rigWidth === 1680 && window.testKit.rigSamples === n, samples)
      await key('Escape')
      await page.getByRole('dialog', { name: '漫游菜单' }).waitFor()
    }
  }
  check(files.length === 2, 'Unexpected kit reload ' + JSON.stringify(files))
  check(!errors.length, errors.join(' | '))
  return {
    locked,
    project: start.native,
    lightDepth: start.lightDepth,
    frames: end.frames,
    contacts: end.contacts,
    sounds: end.sound,
    blade: end.turn,
    travel: end.mag,
    slide: end.slide,
  }
}
