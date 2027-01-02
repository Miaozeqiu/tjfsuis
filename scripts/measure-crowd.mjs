// Deterministic render cost, not display FPS. By default the simulation
// advances at 60 Hz. Two live pages take turns issuing 15 frames. Fence each batch
// before starting the other page, so neither can finish the other's work.
// For real server timing and random spawns use measure-room.mjs instead.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const current = fileURLToPath(new URL('../', import.meta.url))
if (!process.argv[2] || resolve(process.argv[2]) === resolve(current)) throw Error('Pass a baseline source tree')
const mode = process.argv.find(s => s.startsWith('--profile='))?.slice(10) ?? 'balanced'
if (!['quality', 'balanced', 'speed'].includes(mode)) throw Error('Unknown profile')
const solo = process.argv.includes('--solo')
const sameProfile = process.argv.includes('--same-profile')
// A baseline predating player shadows can only be compared like-for-like
// here in a solo scene. This flag does not turn off the sun or terrain.
const omitCaster = process.argv.includes('--no-player-shadow')
if (omitCaster && !solo) throw Error('Use --solo when isolating the scene without player shadows')
const moving = solo || process.argv.includes('--walk')
const turning = process.argv.includes('--turn')
const optic = process.argv.find(s => s.startsWith('--optic='))?.slice(8)
if (optic && !['awp', 'aug'].includes(optic)) throw Error('Select --optic=awp or --optic=aug')
const sequence = process.argv.find(s => s.startsWith('--sequence='))?.slice(11)
if (sequence && (moving || turning || optic)) throw Error('Capture a stationary 24-player scene')
// Feed the same frame intervals into each controller and verify the actual
// world targets. The GPU timer below always uses the real clock.
const stepArg = process.argv.find(s => s.startsWith('--step-ms='))
const step = stepArg ? Number(stepArg.slice(10)) : undefined
if (stepArg && (!solo || (mode !== 'quality' && !sameProfile) || turning || optic || !(step >= 10 && step <= 35)))
  throw Error('Use --step-ms=10..35 with --solo and either --profile=quality or --same-profile')

async function setup({ graphics, solo, turning, optic, step, omitCaster }) {
  const { start } = await import('/src/binhai3d/tour.ts')
  const { loadScene } = await import('/src/real3d/index.ts')
  let seed = 173
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const photo = await loadScene(false)
  if (omitCaster && photo.caster) photo.caster.update = () => {}
  await photo.loadGear('cs2')
  const canvas = document.querySelector('canvas')
  let tick, camera, clock = 25000, phase = 0, draws = 0, ground = 0, seen = false
  const hardwareTime = performance.now.bind(performance)
  const raf = window.requestAnimationFrame
  Object.defineProperty(performance, 'now', { value: () => clock })
  window.requestAnimationFrame = fn => {
    if (fn.name !== 'tick') return raf(fn)
    tick = fn
    return -1
  }
  const original = photo.render
  const targets = new Map()
  let target
  photo.render = (...args) => {
    if (!camera) {
      const renderer = args[0]
      const draw = renderer.renderBufferDirect
      renderer.renderBufferDirect = function (lens, scene, geometry, material, mesh, group) {
        if (mesh.name === 'campus-terrain' && !material.isMeshDepthMaterial) {
          seen = true
          if (step && lens === camera) target = renderer.getRenderTarget()
        }
        return draw.call(renderer, lens, scene, geometry, material, mesh, group)
      }
    }
    camera = args[2]
    draws++
    return original(...args)
  }
  function frame() {
    seen = false
    target = null
    phase += step ? step / 1000 : 1 / 60
    tick((clock += step ?? 1000 / 60))
    if (seen) ground++
    if (target) {
      const key = `${target.width}x${target.height}@${target.samples || 1}`
      targets.set(key, (targets.get(key) || 0) + 1)
    }
  }
  const site = name => photo.places.find(p => p.name === name)
  const game = start(canvas, document.createElement('canvas'), { pins: [], paused: false, graphics },
    true, undefined, photo, { place: site('阅新广场'), mode: 'walk', preset: null })
  await game.ready
  const gl = canvas.getContext('webgl2')
  game.tactical('cs2')
  for (let n = 0; n < 300 && !photo.lightingChanged(); n++) await new Promise(r => setTimeout(r, 50))
  if (!photo.gearReady() || !photo.lightingChanged()) throw Error('Equipment or atlas unavailable')
  if (optic) {
    const { weapons } = await import('/src/real3d/arsenal.ts')
    await photo.equipWeapon(weapons.findIndex(w => w.key === optic))
  }
  for (let i = 0; i < 42; i++) frame()
  // Let the next simulation tick bind the local caster. Waiting for the
  // asset must not give one build an extra tick or an earlier start.
  if (!omitCaster && photo.caster) {
    for (let n = 0; n < 300 && !photo.caster.root && !photo.caster.pending; n++)
      await new Promise(r => setTimeout(r, 50))
    if (!photo.caster.root && !photo.caster.pending) throw Error('Player shadow rig unavailable')
  }
  const create = solo ? null : await (await import('/src/online/fieldActors.ts')).prepareField()
  const peers = Array.from({ length: solo ? 0 : 23 }, (_, i) => ({
    id: i + 2, life: 1, serial: 1, hp: 100, skin: i % 2, anim: 0, flags: 0, pitch: 0, y: 0, weapon: 0, ammo: 30,
  }))
  let x = 0, z = 0, dx = 0, dz = -1
  const room = {
    self: { id: 1, hp: 100 }, projectiles: [],
    visit(_, emit) {
      for (const [i, p] of peers.entries()) {
        const depth = 5 + i % 4 * 6
        const angle = phase * 1.7 + i * .58
        const side = (Math.floor(i / 4) - 2.5) * depth * .21 + Math.sin(angle) * 1.44
        const v = Math.cos(angle) * 2.45
        Object.assign(p, { x: x + depth * dx - side * dz, z: z + depth * dz + side * dx,
          vx: -v * dz, vz: v * dx, yaw: Math.atan2(dx, dz) })
        emit(p)
      }
    },
  }
  if (create) game.setRoom((scene, floor, _, walls) => {
    const roster = create(scene, floor, walls)
    return { room, roster, sync: () => false, sight() {}, shooter: () => false, updateDeath: () => false,
      stop() {}, idle() {}, dispose: () => roster.dispose() }
  })
  const scratch = new Uint8Array(4)
  const drain = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch)
  const key = (type, code = 'KeyW') => dispatchEvent(new KeyboardEvent(type, {
    key: code === 'KeyW' ? 'w' : code, code, bubbles: true, cancelable: true,
  }))
  window.beginRoute = ([at, walk]) => {
    game.stand(site(at))
    frame()
    if (optic) {
      const match = photo.walker.match
      for (let i = 0; i < 80; i++) frame()
      if (!match.scope) match.action('alternate')
      if (match.spec.key !== optic || match.scope !== 1) throw Error('Optic not engaged')
    }
    const m = camera.matrixWorld.elements
    x = m[12]
    z = m[14]
    const norm = Math.hypot(m[8], m[10])
    dx = -m[8] / norm
    dz = -m[10] / norm
    phase = 0
    if (walk) key('keydown')
    // Cross both hysteresis windows before measuring a fixed pacing case.
    for (let i = 0; i < (step ? 64 : 36); i++) frame()
    drain()
    targets.clear()
    const start = camera.position.clone()
    const facing = camera.quaternion.clone()
    // Drive the same full-speed turn in both tabs without depending on
    // the host cursor or permission to acquire the browser pointer lock.
    if (turning) key('keydown', 'ArrowRight')
    const samples = []
    // Read back only on a separate verification run. A capture includes
    // the final compose, even when the environment itself was reused.
    window.captureLayer = step => {
      if (step === 8) for (let i = 0; i < step; i++) frame()
      draws = ground = 0
      frame()
      if (draws !== 1 || gl.isContextLost() || gl.getError()) throw Error('No field frame at ' + at)
      return { ground, png: canvas.toDataURL() }
    }
    window.batch = () => {
      if (omitCaster && photo.caster?.root) throw Error('Unexpected player caster')
      draws = ground = 0
      const begin = hardwareTime()
      for (let i = 0; i < 15; i++) frame()
      drain()
      const elapsed = hardwareTime() - begin
      if (gl.isContextLost() || gl.getError() || draws !== 15) throw Error('Missing frames at ' + at)
      samples.push({ elapsed, ground, draws })
    }
    window.finishRoute = () => {
      if (walk) key('keyup')
      if (turning) key('keyup', 'ArrowRight')
      const angle = facing.angleTo(camera.quaternion)
      const travelled = start.distanceTo(camera.position)
      if (turning && angle < 1.5) throw Error('Camera did not turn at ' + at)
      if (walk ? travelled < .1 : travelled > 1e-5) throw Error('Invalid camera at ' + at)
      const total = key => samples.reduce((sum, s) => sum + s[key], 0)
      if (optic && photo.walker.match.scope !== 1) throw Error('Optic dropped')
      return { at, walk, turning, angle, optic, peers: peers.length, draws: total('draws'), ground: total('ground'),
        ...(step && { step, targets: Object.fromEntries(targets) }),
        travelled, elapsed: total('elapsed'), frameMs: total('elapsed') / total('draws'), samples }
    }
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
})
const entries = []
try {
  for (const build of ['baseline', 'candidate']) {
    const root = build === 'candidate' ? current : resolve(process.argv[2])
    const server = await createServer({ root, base: '/', cacheDir: 'node_modules/.vite-crowd-' + build,
      server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null } })
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'zh-CN', serviceWorkers: 'block' })
    const profile = build === 'candidate' || sameProfile ? mode : 'quality'
    entries.push({ build, profile, server, page })
    await server.listen()
    await page.route('**/__crowd', route => route.fulfill({ contentType: 'text/html',
      body: '<!doctype html><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>' }))
    await page.goto(new URL('/__crowd', server.resolvedUrls.local[0]).href)
    await page.evaluate(setup, { graphics: profile, solo, turning, optic, step, omitCaster })
  }
  const names = ['阅新广场', '学府路南门', '映清湖']
  if (sequence) {
    for (const [index, at] of names.entries()) {
      const label = ['square', 'gate', 'water'][index]
      for (const { build, profile, page } of entries) {
        const folder = resolve(sequence, build === 'baseline' ? build : profile)
        await mkdir(folder, { recursive: true })
        await page.evaluate(name => window.beginRoute([name, false]), at)
        const environment = []
        for (let step = 8; step < 12; step++) {
          const { ground, png } = await page.evaluate(i => window.captureLayer(i), step)
          environment.push(ground)
          await writeFile(resolve(folder, `crowd-${label}-${step}.png`), Buffer.from(png.split(',')[1], 'base64'))
        }
        console.log(JSON.stringify({ build, profile, at, environment }))
      }
    }
  }
  for (let round = 0; !sequence && round < 2; round++) {
    const order = round ? entries.slice().reverse() : entries
    for (const name of names) {
      for (const { page } of order) await page.evaluate(input => window.beginRoute(input), [name, moving])
      for (let k = 0; k < 4; k++)
        for (const { page } of k % 2 ? order.slice().reverse() : order)
          await page.evaluate(() => window.batch())
      let distance, angle, sampling
      for (const { build, profile, page } of order) {
        const result = await page.evaluate(() => window.finishRoute())
        // A speed or balanced route can contain both native and padded
        // captures. Reprojected frames do not submit the terrain at all.
        if (step && profile !== 'quality') {
          const captures = Object.values(result.targets).reduce((n, count) => n + count, 0)
          if (!captures || captures > result.draws) throw Error('Invalid capture count at ' + name)
        } else if (step) {
          const targets = Object.keys(result.targets)
          sampling ??= targets[0]
          if (targets.length !== 1 || result.targets[sampling] !== result.draws)
            throw Error('World sampling changed at ' + name + ' ' + JSON.stringify(result.targets))
        }
        distance ??= result.travelled
        angle ??= result.angle
        if (Math.abs(angle - result.angle) > .0001) throw Error('Unequal turns at ' + name)
        if (Math.abs(distance - result.travelled) > .0001) throw Error('Unequal routes at ' + name)
        console.log(JSON.stringify({ build, profile, round, ...(omitCaster && { omitCaster }), ...result }))
      }
    }
  }
} finally {
  await browser.close()
  await Promise.all(entries.map(({ server }) => server.close()))
}
