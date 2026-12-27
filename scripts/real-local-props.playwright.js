// Small, independent GLB with a deliberately rotated, off-centre coordinate
// frame. All bytes are generated here. The test never needs a local art pack.
async page => {
  const assert = (v, msg) => {
    if (!v) throw Error(msg)
  }
  function fixture(name, mode = 'magazine') {
    const pos = new Float32Array([
      -1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1,
    ])
    const idx = new Uint16Array([
      2, 1, 0, 3, 2, 0, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 6, 2, 3, 3, 7, 6, 3, 0, 4, 3, 4, 7, 5, 1, 2, 5, 2, 6,
    ])
    const sidecar = mode === 'motion' || mode === 'mismatch'
    const labels =
      mode === 'static' ? ['envelope', 'grip'] : ['envelope', 'grip', mode === 'motion' ? 'magazine' : mode]
    const parts = [
      [0, 1, -9, 1.8, 2.6, 44],
      [0, -7, 4, 1.5, 6, 2.8],
      [0, -11, -9, 1, 9, 3],
    ]
    const timing = new Float32Array([0, 0.5, 1])
    const keys = new Float32Array([0, -11, -9, 0, -18, -9, 0, -11, -9])
    let length = 0
    const buffers = [pos, idx, timing, keys].map(v => Buffer.from(v.buffer))
    const bufferViews = buffers.map(b => {
      const v = { buffer: 0, byteOffset: length, byteLength: b.length }
      length += b.length
      return v
    })
    const root = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [
        {
          name: 'export',
          rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
          translation: [3, 4, -5],
          scale: [0.01, 0.01, 0.01],
          children: labels.map((_, i) => i + 1),
        },
        ...labels.map((name, i) => ({
          name,
          mesh: 0,
          translation: parts[i].slice(0, 3),
          scale: parts[i].slice(3),
        })),
      ],
      materials: [
        {
          pbrMetallicRoughness: {
            baseColorFactor: [0.9, 0.16, 0.024, 1],
            metallicFactor: 0.12,
            roughnessFactor: 0.56,
          },
        },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
      accessors: [
        { componentType: 5126, type: 'VEC3', count: 8, bufferView: 0, min: [-1, -1, -1], max: [1, 1, 1] },
        { componentType: 5123, type: 'SCALAR', count: 36, bufferView: 1 },
        { componentType: 5126, type: 'SCALAR', count: 3, bufferView: 2, min: [0], max: [1] },
        { componentType: 5126, type: 'VEC3', count: 3, bufferView: 3 },
      ],
      bufferViews,
      buffers: [{ byteLength: length }],
    }
    if (sidecar) {
      for (const node of root.nodes) delete node.mesh
      delete root.meshes
      delete root.materials
    }
    if (mode === 'clip' || sidecar) {
      root.animations = [
        {
          name: sidecar ? 'reload' : 'inspect',
          samplers: [{ input: 2, output: 3 }],
          channels: [{ sampler: 0, target: { node: 3, path: 'translation' } }],
        },
      ]
    }
    if (mode === 'external') root.images = [{ uri: 'https://example.invalid/no-image.png' }]
    const json = Buffer.from(JSON.stringify(root))
    const padding = Buffer.alloc(-json.length & 3, 32)
    const n = json.length + padding.length
    const header = new Uint32Array([0x46546c67, 2, 28 + n + length, n, 0x4e4f534a])
    const body = new Uint32Array([length, 0x004e4942])
    return {
      name,
      mimeType: 'model/gltf-binary',
      buffer: Buffer.concat([Buffer.from(header.buffer), json, padding, Buffer.from(body.buffer), ...buffers]),
    }
  }
  const errors = [],
    uploads = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 256))
  })
  page.on('request', r => {
    if (r.url().includes('example.invalid') || !['GET', 'OPTIONS', 'HEAD'].includes(r.method()))
      uploads.push(r.method() + ' ' + r.url().slice(0, 120))
  })
  await page.addInitScript(() => {
    const hooks = (window.__THREE_DEVTOOLS__ = new EventTarget())
    const test = (window.propsTest = { frames: 0, contacts: 0, height: 0, slide: 0, actors: 0, mixed: 0 })
    hooks.addEventListener('observe', ({ detail: r }) => {
      if (!r.isWebGLRenderer) return
      const draw = r.render
      r.render = function (scene, camera) {
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 185) {
          let active,
            arms,
            defaultLimb = false
          scene.traverseVisible(o => {
            if (['AK-47', '沙漠之鹰', '蝴蝶刀', 'HK416', 'MP9'].includes(o.name)) active = o
            if (o.name === 'local-arms') {
              if (arms) test.mixed++
              arms = o
            }
            if (o.name === 'view_hands' || o.name === 'support-glove' || o.name === 'rear-sleeve')
              defaultLimb = true
          })
          test.actor = !!arms
          test.armPose = arms?.getObjectByName('clip')?.position.y
          if (arms) {
            test.actors++
            if (defaultLimb) test.mixed++
          }
          const local = active?.getObjectByName('local-prop')
          test.item = active?.name
          test.local = !!local
          if (local) {
            const origin = local.getObjectByName('envelope')
            local.updateWorldMatrix(true, true)
            const v = local.position.clone()
            const a = local.parent.worldToLocal(origin.localToWorld(v.set(0, 0, -1))).clone()
            const b = local.parent.worldToLocal(origin.localToWorld(v.set(0, 0, 1))).clone()
            test.length = a.distanceTo(b)
            test.orientation = b.z - a.z
            test.height = a.y
            const mag = local.getObjectByName('magazine')
            test.mag = mag?.position.y
            if (mag) test.slide = Math.max(test.slide, -mag.position.y)
            const clip = local.getObjectByName('clip')
            test.pose = clip?.position.y
            test.inline = active.children.filter(o => o.visible).length
            if (!arms) test.frames++
            if (
              !arms &&
              ['rear', 'support'].every(id => {
                const mesh = scene.getObjectByName(id + '-glove').getObjectByProperty('isSkinnedMesh', true)
                return (
                  mesh.skeleton.bones.find(b => b.name === 'Cuff').parent ===
                  scene.getObjectByName(id + '-sleeve').skeleton.bones[0]
                )
              })
            )
              test.contacts++
          }
        }
        return draw.apply(this, arguments)
      }
    })
  })
  await page.setViewportSize({ width: 1076, height: 1023 })
  await page.goto(new URL('/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2', page.url()).href)
  const key = k => page.keyboard.press(k)
  const dock = page.getByRole('dialog', { name: /本地模型|装备与人物/ })
  const propFile = dock.getByLabel('选择模型文件')
  const motionFile = dock.getByLabel('选择动作文件')
  const scrub = () => dock.getByRole('slider', { name: '动作进度' }).fill('0.5')
  const wait = f => page.waitForFunction(f, undefined, { timeout: 12000 })
  const stats = () => page.evaluate(() => ({ ...window.propsTest }))
  const pick = async file => propFile.setInputFiles(file)
  async function dropFile(target, file) {
    const transfer = await page.evaluateHandle(
      ({ name, base64 }) => {
        const d = new DataTransfer()
        d.items.add(
          new File([Uint8Array.from(atob(base64), s => s.charCodeAt(0))], name, { type: 'model/gltf-binary' }),
        )
        return d
      },
      { name: file.name, base64: file.buffer.toString('base64') },
    )
    try {
      await target.dispatchEvent('drop', { dataTransfer: transfer })
    } finally {
      await transfer.dispose()
    }
  }
  const button = name => dock.getByRole('button', { name, exact: true })
  const current = label => page.locator('.belt').getByRole('button', { name: label, pressed: true, exact: true })
  await current('AK-47').waitFor({ timeout: 90000 })
  await key('Escape')
  await page.getByRole('button', { name: /本地模型|装备与人物/ }).click()
  await dock.waitFor()
  await pick(fixture('浪花.glb'))
  await wait(() => window.propsTest.local)
  const first = await stats()
  assert(Math.abs(first.length - 88) < 0.4 && first.inline === 1, 'Bad scale or overlap ' + JSON.stringify(first))
  await dock.getByText('调整握持位置', { exact: true }).click()
  await dock.getByRole('slider', { name: '大小' }).press('ArrowRight')
  await wait(() => window.propsTest.length > 88.7)
  await button('调转方向').click()
  await page.waitForFunction(prev => prev * window.propsTest.orientation < 0, first.orientation)
  await button('复位').click()
  await wait(() => window.propsTest.length < 88.4)
  await pick(fixture('错误.glb', 'external'))
  await dock.getByRole('alert').filter({ hasText: '外部' }).waitFor()
  await pick({ name: 'broken.glb', mimeType: 'model/gltf-binary', buffer: Buffer.alloc(8) })
  await dock.getByRole('alert').filter({ hasText: '完整' }).waitFor()
  assert(
    (await stats()).local && (await dock.getByText('浪花', { exact: true }).count()),
    'Broken file replaced valid prop',
  )
  await button('握持').click()
  await button('完成').click()
  await current('浪花').waitFor()
  await key('r')
  await key('f')
  await page.waitForTimeout(400)
  assert(
    (await stats()).slide === 11 && !(await page.locator('.moves .reload, .moves .inspect').count()),
    'Generated motion on a static mesh',
  )
  await key('l')
  await motionFile.setInputFiles(fixture('wrong.glb', 'mismatch'))
  await dock.getByRole('alert').filter({ hasText: '匹配' }).waitFor()
  await dropFile(dock.locator('.clips'), fixture('track.glb', 'motion'))
  await button('播放').waitFor()
  assert((await dock.getByLabel('动作类型').inputValue()) === 'reload', 'Unknown sidecar selection')
  await scrub()
  await wait(() => Math.abs(window.propsTest.mag + 18) < 0.001)
  const initialFrames = (await stats()).frames
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await propFile.dispatchEvent('cancel', { bubbles: true })
  await motionFile.dispatchEvent('cancel', { bubbles: true })
  await page.waitForFunction(n => window.propsTest.frames > n, initialFrames)
  assert((await dock.isVisible()) && (await stats()).mag === -18, 'Cancel or blur cleared the preview')
  await button('完成').click()
  await wait(() => window.propsTest.mag === -11)
  await key('r')
  await wait(() => window.propsTest.mag < -14)
  await wait(() => window.propsTest.mag === -11)
  await key('2')
  await current('沙漠之鹰').waitFor()
  await dropFile(page.locator('main.tour'), fixture('日出.glb', 'clip'))
  await dock.waitFor()
  await wait(() => window.propsTest.pose === -11)
  await button('握持').click()
  await scrub()
  await wait(() => Math.abs(window.propsTest.pose + 18) < 0.001)
  await button('播放').click()
  await wait(() => window.propsTest.pose > -12)
  await key('Escape')
  await current('日出').waitFor()
  await key('r')
  await page.waitForTimeout(260)
  assert(!(await page.locator('.belt .name', { hasText: '换匣' }).count()), 'A fixed prop pretended to reload')
  await key('f')
  await wait(() => window.propsTest.pose < -15)
  await key('l')
  await dock.getByLabel('动画片段').selectOption('')
  await button('播放').waitFor({ state: 'hidden' })
  await wait(() => window.propsTest.pose === -11)
  await button('刀具').click()
  await pick(fixture('风帆.glb', 'static'))
  await wait(() => window.propsTest.local && window.propsTest.item === '蝴蝶刀')
  await key('l')
  await current('风帆').waitFor()
  await page.locator('.mode').getByRole('button', { name: 'COD 模式' }).click()
  await wait(() => window.propsTest.item === 'HK416' && !window.propsTest.local)
  await page.locator('.mode').getByRole('button', { name: 'CS2 模式' }).click()
  await wait(() => window.propsTest.item === '蝴蝶刀' && window.propsTest.local)
  await key('l')
  await button('手臂').click()
  await pick(fixture('gloves.glb', 'clip'))
  await wait(() => window.propsTest.actor && window.propsTest.armPose === -11)
  await dock.getByLabel('装备挂点').selectOption('@integrated')
  await wait(() => !window.propsTest.item && window.propsTest.actor)
  await scrub()
  await wait(() => Math.abs(window.propsTest.armPose + 18) < 0.001)
  await dock.getByLabel('装备挂点').selectOption('@origin')
  await wait(() => window.propsTest.item === '蝴蝶刀' && window.propsTest.actor)
  await button('完成').click()
  await key('f')
  await wait(() => window.propsTest.armPose < -14)
  await key('1')
  await wait(() => window.propsTest.item === 'AK-47' && !window.propsTest.actor)
  assert(!(await page.locator('.moves .inspect').count()), 'Knife animation leaked into rifle')
  await key('3')
  await wait(() => window.propsTest.actor && window.propsTest.armPose === -11)
  const before = await stats()
  assert(before.actors > 2 && before.mixed === 0, 'Arm rigs overlapped')
  assert(before.frames === before.contacts && before.frames > 6, JSON.stringify(before))
  await page.reload()
  await current('浪花').waitFor({ timeout: 90000 })
  await wait(() => window.propsTest.local && !window.propsTest.actor)
  await key('r')
  await wait(() => window.propsTest.mag < -14)
  await key('2')
  await wait(() => window.propsTest.item === '沙漠之鹰' && window.propsTest.pose === -11)
  await key('f')
  assert(!(await page.locator('.moves .inspect').count()), 'Explicitly disabled clip was restored on reload')
  await key('3')
  await wait(
    () => window.propsTest.item === '蝴蝶刀' && window.propsTest.actor && window.propsTest.armPose === -11,
  )
  await key('l')
  await button('手臂').click()
  await button('恢复默认').click()
  await wait(() => !window.propsTest.actor)
  await button('主武器').click()
  await dock.locator('.clips summary').click()
  await button('移除 track.glb').click()
  await button('播放').waitFor({ state: 'hidden' })
  for (const label of ['主武器', '副武器', '刀具']) {
    await button(label).click()
    await button('恢复默认').click()
    await wait(() => !window.propsTest.local)
  }
  await key('Escape')
  await current('蝴蝶刀').waitFor()
  await page.reload()
  await current('AK-47').waitFor({ timeout: 90000 })
  assert((await stats()).local === false, 'Local prop survived reset')
  assert(!errors.length && !uploads.length, JSON.stringify({ errors, uploads }).slice(0, 470))
  return {
    restored: true,
    slots: 4,
    arms: before.actors,
    frames: before.frames,
    contacts: before.contacts,
    requests: uploads.length,
    rotation: first.orientation,
  }
}
