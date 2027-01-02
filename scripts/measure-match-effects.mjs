// Same plaza, poses, throw IDs, camera path and simulation times in both
// builds. "--shots=folder" saves unedited canvas frames. "--compare=tree"
// alternates batches between two Vite roots and fences each batch on the GPU.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const arg = key =>
  process.argv
    .find(s => s.startsWith('--' + key + '='))
    ?.split('=')
    .slice(1)
    .join('=')
const shots = arg('shots'),
  other = arg('compare'),
  phone = process.argv.includes('--mobile')
const lite = process.argv.includes('--lite')
const browserName = arg('browser') || 'chromium'
const profile = arg('profile') || 'balanced'
if ((!shots && !other) || !['balanced', 'quality', 'speed'].includes(profile))
  throw Error('Pass --shots=folder or --compare=tree')
const warmup = Number(arg('warmup') ?? 40),
  length = Number(arg('frames') ?? 15)
async function setup({ profile, lite }) {
  const { start } = await import('/src/binhai3d/tour.ts')
  const { loadScene } = await import('/src/real3d/index.ts')
  const { smoke } = await import('/src/real3d/throwPhysics.ts')
  const { prepareField } = await import('/src/online/fieldActors.ts')
  const { weapons } = await import('/src/real3d/arsenal.ts')
  let seed = 106
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  if (lite) Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 2 })
  const photo = await loadScene(false)
  await photo.loadGear('cs2')
  const canvas = document.querySelector('canvas')
  const original = photo.render
  let tick,
    camera,
    draws = 0,
    t = 25000,
    shade = 0,
    clouds = 0,
    rendered = 0,
    programs = [],
    campus = 0,
    composites = 0
  let clock = 0,
    participants = 0,
    row = false,
    hideCentre = false,
    direction = -Math.PI / 4
  const hardware = performance.now.bind(performance)
  const raf = requestAnimationFrame.bind(window)
  Object.defineProperty(performance, 'now', { value: () => t })
  window.requestAnimationFrame = fn => {
    if (fn.name !== 'tick') return raf(fn)
    tick = fn
    return -1
  }
  photo.render = (...args) => {
    if (!camera) {
      const renderer = args[0]
      const paint = renderer.render,
        level = args[1]
      renderer.render = function (scene, lens) {
        if (lens === camera && scene === level) campus++
        return paint.call(renderer, scene, lens)
      }
      const draw = renderer.renderBufferDirect
      programs = renderer.info.programs
      renderer.renderBufferDirect = function (lens, world, geo, material, obj, group) {
        if (material.uniforms?.gearScaleY) composites++
        if (lens.layers.mask === 4096) shade++
        if (material.uniforms?.turbulence && material.side === 1) clouds++
        return draw.call(renderer, lens, world, geo, material, obj, group)
      }
    }
    camera = args[2]
    draws++
    return original(...args)
  }
  const state = { pins: [], paused: false, graphics: photo.budget ? undefined : profile }
  const site = photo.places.find(p => p.name === '阅新广场')
  const game = start(canvas, document.createElement('canvas'), state, true, undefined, photo, {
    place: site,
    mode: 'walk',
    preset: null,
  })
  await game.ready
  const gl = canvas.getContext('webgl2')
  let advancing = false
  const frame = () => {
    if (advancing) {
      for (const p of room.projectiles) {
        p.age += 1 / 60
        p.remaining -= 1 / 60
      }
      const cuts = room.projectiles[0]?.cuts
      if (cuts) {
        for (const b of cuts.traces) b.age = (b.age + 1 / 60) % 1.4
        for (const b of cuts.blasts) b.age += 1 / 60
      }
    }
    clock += 1 / 60
    tick((t += 1000 / 60))
    rendered++
  }
  const block = n => {
    for (let i = 0; i < n; i++) frame()
  }
  const scratch = new Uint8Array(4)
  function drain() {
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch)
    if (gl.getError() || gl.isContextLost()) throw Error('WebGL failed')
  }
  game.tactical('cs2')
  await photo.clouds?.prepare?.()
  for (let i = 0; i < 600 && !photo.budget && !photo.lightingChanged(); i++)
    await new Promise(done => setTimeout(done, 25))
  if (!photo.gearReady() || (!photo.budget && !photo.lightingChanged()))
    throw Error('Missing equipment or match light atlas')
  block(45)
  if (photo.caster) {
    for (let i = 0; i < 500 && !photo.caster.root; i++) {
      await new Promise(done => setTimeout(done, 25))
      block(3)
    }
    if (!photo.caster.root) throw Error('Missing solo rig')
  }
  block(Math.max(0, 90 - rendered))
  const create = await prepareField()
  const peers = Array.from({ length: 23 }, (_, i) => ({
    id: i + 2,
    hp: 100,
    skin: i % 2,
    anim: 0,
    weapon: i % 3,
    ammo: 25,
    flags: i % 5 === 1 ? 1 : 0,
    life: 1,
    serial: 0,
    vx: 0,
    vz: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI,
    holding: 0,
    by: 0,
    fatal: 0,
    hit: 0,
    kills: 0,
    deaths: 0,
    ack: 0,
  }))
  const room = {
    self: { id: 1, hp: 100 },
    projectiles: [],
    visit(_, emit) {
      for (let i = 0; i < participants; i++) {
        const p = peers[i]
        if (hideCentre && i === 1) continue
        const distance = row ? ([4, 10, 11.5, 6.5][i] ?? 8) : 5 + (i % 4) * 5
        const phase = clock * 1.8 + i * 0.79
        const side = row
          ? ([2.1, 0, -2.6, 4.3][i] ?? 1)
          : (Math.floor(i / 4) - 2.55) * distance * 0.21 + Math.sin(phase) * 1.28
        const speed = row ? 0 : Math.cos(phase) * 1.8 * 1.28
        const c = Math.cos(direction),
          s = Math.sin(direction)
        Object.assign(p, {
          x: originX + distance * s + side * c,
          z: originZ - distance * c + side * s,
          vx: speed * c,
          vz: speed * s,
          yaw: Math.PI + direction,
          y: ground(originX + distance * s + side * c, originZ - distance * c + side * s),
        })
        emit(p)
      }
    },
  }
  const key = (type, code) =>
    dispatchEvent(
      new KeyboardEvent(type, { code, key: code === 'KeyW' ? 'w' : code, cancelable: true, bubbles: true }),
    )
  let originX,
    originZ,
    ground = () => 0,
    inRoom = false,
    walking = false
  canvas.setPointerCapture = canvas.releasePointerCapture = () => {}
  function join() {
    if (inRoom) return
    game.setRoom((scene, floor, _, walls) => {
      ground = floor
      const roster = create(scene, floor, walls)
      return {
        room,
        roster,
        sync: () => false,
        sight() {},
        shooter: () => false,
        updateDeath: () => false,
        stop() {},
        idle() {},
        dispose: () => roster.dispose(),
      }
    })
    inRoom = true
  }
  function orient(angle, tilt) {
    direction = angle
    game.stand({
      ...site,
      stand: [0, 71],
      lookAt: [Math.sin(angle) * 12, 71 - Math.cos(angle) * 12],
      lookHeight: 1.7,
    })
    const drag = (type, dy = 0) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerType: 'touch',
          pointerId: 9,
          clientX: 20,
          clientY: 20 + dy,
          bubbles: true,
        }),
      )
    if (tilt) {
      drag('pointerdown')
      drag('pointermove', tilt / 0.0041)
      drag('lostpointercapture')
    }
    originX = 0
    originZ = 71
    frame()
    if (tilt > 0.25 && Math.abs(camera.rotation.x) < 0.15) throw Error('Camera tilt not applied')
    originX = camera.position.x
    originZ = camera.position.z
  }
  function deploy(n, age = 4, depth = 7.8) {
    room.projectiles = []
    const c = Math.cos(direction),
      s = Math.sin(direction)
    for (let i = 0; i < n; i++) {
      const side = [0, 2.9, -3.5, -0.6, 4.1, -1][i % 6]
      const range = depth + [0, 1.5, 0.25, 2.4, 3.4, 4.7][i % 6]
      const x = originX + range * s + side * c,
        z = originZ - range * c + side * s
      room.projectiles.push({
        id: 76 + i,
        owner: 2,
        active: true,
        weapon: smoke,
        x,
        z,
        y: ground(x, z) + 0.084,
        age,
        remaining: 18 - age,
      })
    }
  }
  function disturb(events) {
    const center = room.projectiles[0]
    const c = Math.cos(direction),
      s = Math.sin(direction)
    const traces = [],
      blasts = []
    if (events === 'rays' || events === 'storm') {
      const start = { x: originX, y: camera.position.y, z: originZ }
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? i * 0.49 : -i * 0.49
        const end = {
          x: originX + 19 * s + side * c,
          z: originZ - 19 * c + side * s,
          y: camera.position.y - 1.7 + i * 0.18,
        }
        traces.push({ start, end, age: i * 0.055, shooter: 1, scale: 1 })
      }
    }
    if (events === 'blast' || events === 'storm')
      blasts.push({
        center: { x: center.x, y: center.y, z: center.z },
        age: 0,
        targets: [center.id],
      })
    const cuts = { traces, blasts }
    for (const p of room.projectiles) p.cuts = cuts
  }
  const info = () => ({
    camera: camera.position.toArray(),
    direction: camera.rotation.toArray().slice(0, 2),
    budget: photo.budget?.lite ? 'lite' : photo.budget ? 'mobile' : 'desktop',
    size: [canvas.width, canvas.height],
    programs: programs.length,
    draws,
    rendered,
    shade,
    clouds,
    campus,
    composites,
    immersion: photo.clouds?.uniforms.immersion.value,
    active: photo.clouds?.uniforms.smoking.value,
    casters: photo.matchLayer?.children?.filter(r => r.userData.fieldCaster).length,
  })
  function zero() {
    rendered = draws = shade = clouds = campus = composites = 0
  }
  window.sample = async name => {
    zero()
    if (!inRoom && /^\d+_|^(ray|he|under|shotgun|wall|burst|behind)_|^hidden$|^empty$/.test(name)) {
      join()
      participants = 4
      row = true
      orient(0, 0.092)
      block(42)
    }
    if (name === 'self') {
      orient(-Math.PI / 4, 0.55)
      block(32)
    } else if (name === 'low') {
      key('keydown', 'ControlLeft')
      block(30)
    } else if (name === 'jump') {
      key('keyup', 'ControlLeft')
      block(30)
      game.holdJump(true)
      block(16)
      game.holdJump(false)
    } else if (name === 'squad') {
      block(50)
      join()
      participants = 4
      row = true
      orient(-Math.PI / 4, 0.31)
      block(42)
    } else if (name === 'lateral') {
      join()
      participants = 4
      row = true
      orient(0.37, 0.38)
      block(42)
    } else if (name === 'sun') {
      participants = 0
      orient(-0.21, 0.83)
      block(26)
    } else if (name === 'squad-off') {
      const edited = []
      const disable = r =>
        r?.traverse(p => {
          if (p.layers.mask & 4096) {
            p.layers.disable(12)
            edited.push(p)
          }
        })
      disable(photo.caster?.root)
      disable(photo.matchLayer)
      block(6)
      const png = canvas.toDataURL()
      for (const mesh of edited) mesh.layers.enable(12)
      return { png, ...info() }
    } else if (name === 'fallen') {
      join()
      participants = 4
      row = true
      orient(-Math.PI / 4, 0.31)
      block(10)
      const player = peers[0]
      Object.assign(player, { hp: 0, by: 1, deaths: 1, fatal: 1 })
      block(66)
    } else if (name === 'respawn') {
      Object.assign(peers[0], { hp: 100, life: 2, by: 0, fatal: 0 })
      block(6)
    } else if (name === 'before') {
      join()
      participants = 4
      row = true
      orient(0, 0.092)
      block(42)
    } else if (/^(ray|he|under|shotgun|wall|burst|behind)_/.test(name)) {
      const [kind, age] = name.split('_')
      deploy(0)
      block(4)
      const inside = kind === 'under',
        hit = kind === 'he' || inside || kind === 'wall'
      deploy(1, 6, inside ? 0 : 7.8)
      const p = room.projectiles[0]
      const center = { x: p.x, y: p.y, z: p.z }
      const traces = [],
        blasts = []
      if (hit) {
        blasts.push({ center, age: Number(age), targets: kind === 'wall' ? [] : [p.id] })
      } else {
        const count = kind === 'burst' ? 16 : 1
        for (let i = 0; i < count; i++) {
          const start = { x: originX, y: camera.position.y, z: originZ }
          const end = {
            x: originX + i * 0.46,
            y: camera.position.y - 1.82 + i * 0.19,
            z: originZ - (kind === 'behind' ? 5 : 21),
          }
          traces.push({
            start,
            end,
            age: Number(age) + i * 0.055,
            shooter: 1,
            scale: kind === 'shotgun' ? 0.5 : 1,
          })
        }
      }
      p.cuts = { traces, blasts }
      frame()
    } else if (name === 'clear') {
      deploy(0)
      block(6)
    } else if (name === 'hidden' || name === 'empty') {
      deploy(0)
      hideCentre = name === 'empty'
      block(5)
      deploy(1, 9)
      frame()
      hideCentre = false
    } else if (name === 'exit') {
      deploy(0)
      frame()
      if (photo.clouds?.opaque || photo.clouds?.uniforms.smoking.value) throw Error('Smoke leaked after exit')
    } else if (name === 'awp' || name === 'aug') {
      deploy(1)
      await photo.equipWeapon(weapons.find(w => w.key === name).id)
      block(95)
      if (!photo.walker.match.scope) photo.walker.match.action('alternate')
      block(35)
      if (!photo.walker.match.scope) throw Error('Missing sight ' + name)
    } else if (name === 'crowd') {
      deploy(0)
      participants = 23
      row = false
      orient(-Math.PI / 4, 0.17)
      block(40)
    } else {
      const [count, age, depth] = name.split('_').map(Number)
      deploy(0)
      block(3)
      deploy(count, age, depth)
      frame()
    }
    drain()
    return { png: canvas.toDataURL(), ...info() }
  }
  window.begin = ({ count, at, move, n, size, name }) => {
    if (walking) key('keyup', 'KeyW')
    walking = move
    join()
    participants = size
    row = false
    clock = 0
    room.projectiles = []
    orient(-Math.PI / 4, 0.2)
    deploy(count, 4, at)
    if (name === 'rays' || name === 'blast' || name === 'storm') disturb(name)
    advancing = true
    block(n)
    clock = 0
    if (move) key('keydown', 'KeyW')
    drain()
    zero()
  }
  window.batch = length => {
    zero()
    const now = hardware()
    block(length)
    drain()
    const ms = hardware() - now
    return { ms, ...info() }
  }
  window.release = () => game.dispose()
  return info()
}
const browser = await (browserName === 'webkit'
  ? webkit.launch({
      executablePath: process.env.WEBKIT_EXECUTABLE_PATH || undefined,
    })
  : chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
      args:
        process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
    }))
const entries = [],
  failures = []
try {
  for (const build of other ? ['baseline', 'candidate'] : ['candidate']) {
    const folder = build === 'candidate' ? root : resolve(other)
    const vite = await createServer({
      root: folder,
      base: '/',
      cacheDir: 'node_modules/.vite-fx-' + build,
      server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, open: false, watch: null },
    })
    const page = await browser.newPage({
      viewport: phone ? { width: 874, height: 402 } : { width: 1920, height: 1080 },
      locale: 'zh-CN',
      serviceWorkers: 'block',
      ...(phone && { deviceScaleFactor: 3, hasTouch: true, isMobile: true }),
    })
    entries.push({ build, page, vite })
    page.on('pageerror', err => {
      console.error(err)
      failures.push(String(err))
    })
    page.on('console', m => {
      if (
        m.type() === 'error' ||
        /GL_INVALID|INVALID_FRAMEBUFFER|GL_OUT_OF_MEMORY|validation failed/i.test(m.text())
      ) {
        console.error(m.text().slice(0, 2300))
        failures.push(m.text().slice(0, 160))
      }
    })
    await vite.listen()
    await page.route('**/__fx', request =>
      request.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>',
      }),
    )
    await page.goto(new URL('/__fx', vite.resolvedUrls.local[0]).href)
    const stats = await page.evaluate(setup, { profile, lite })
    console.log(JSON.stringify({ build, profile, setup: stats }))
  }
  if (shots) {
    const list = arg('list')?.split(',') || [
      'self',
      'low',
      'jump',
      'squad',
      'squad-off',
      'fallen',
      'respawn',
      'crowd',
      'before',
      '1_0.04',
      '1_0.13',
      '1_0.32',
      '1_0.68',
      '1_2.2',
      '1_9',
      '1_15.5',
      '1_16.5',
      '1_17.5',
      '1_17.9',
      '1_7_4.2',
      '1_7_2.6',
      '1_7_0',
      'exit',
      '4_6',
      'clear',
      'aug',
      'awp',
    ]
    for (const { build, page } of entries) {
      const dir = resolve(shots, build)
      await mkdir(dir, { recursive: true })
      for (const name of list) {
        const { png, ...detail } = await page.evaluate(label => window.sample(label), name)
        if (png.length < 4000) throw Error('Blank capture at ' + name)
        await writeFile(resolve(dir, name + '.png'), Buffer.from(png.split(',')[1], 'base64'))
        console.log(JSON.stringify({ build, name, ...detail }))
      }
    }
  } else {
    const cases = [
      ['shadows', 0, 8, false, 23],
      ['one', 1, 8, false, 23],
      ['four', 4, 8, false, 23],
      ['inside', 1, 0, false, 23],
      ['running', 1, 10, true, 23],
      ['solo', 0, 0, true, 0],
      ['stationary', 1, 8, false, 0],
      ['behind', 1, -10, false, 0],
      ['eight', 8, 8, false, 23],
      ['close', 1, 4, false, 23],
      ['crowded', 0, 8, true, 23],
      ['rays', 1, 8, false, 23],
      ['blast', 1, 8, false, 23],
      ['storm', 8, 8, false, 23],
    ].filter(([name]) => !arg('only') || arg('only').split(',').includes(name))
    for (let round = 0; round < 2; round++)
      for (const [name, count, at, move, size] of cases) {
        const order = round ? [...entries].reverse() : entries
        for (const { page } of order)
          await page.evaluate(data => window.begin(data), { count, at, move, size, name, n: warmup })
        for (let b = 0; b < 4; b++) {
          let camera
          for (const { build, page } of b % 2 ? [...order].reverse() : order) {
            const item = await page.evaluate(n => window.batch(n), length)
            if (camera && item.camera.some((v, i) => Math.abs(v - camera[i]) > 0.001))
              throw Error('Unequal camera movement')
            camera = item.camera
            const still = !size && !move
            if (item.rendered !== length || (!still && item.draws !== length))
              throw Error('Unexpected world sample count ' + JSON.stringify(item))
            if (item.active !== undefined && name === 'inside' && (item.immersion !== 1 || item.campus !== 0))
              throw Error('Hidden campus still submitted ' + JSON.stringify(item))
            console.log(JSON.stringify({ name, build, profile, round, b, ...item }))
          }
        }
      }
  }
  if (failures.length) throw Error('Browser errors ' + JSON.stringify(failures.slice(0, 3)))
} finally {
  for (const { page, vite } of entries) {
    await page.evaluate(() => window.release?.()).catch(() => {})
    await page.close()
    await vite.close()
  }
  await browser.close()
}
