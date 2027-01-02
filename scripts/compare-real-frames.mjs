// Compare two local frontend trees on the same GPU. Never use this clock
// for a performance measurement: it drives every render at a fixed time.
import { resolve } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const current = fileURLToPath(new URL('../', import.meta.url))
// For a comparison with a build predating player shadows, isolate the
// unchanged campus and viewmodel. The default includes the new silhouette.
const omitCaster = process.argv.includes('--no-player-shadow')
const sameProfile = process.argv.includes('--same-profile')
const turn = process.argv.includes('--turn')
const lens = process.argv[2] === '--lens'
if (!lens && (!process.argv[2] || resolve(process.argv[2]) === resolve(current)))
  throw Error('Pass the other frontend directory as the baseline')

const sites = {
  avenue: ['映清湖', 'avenue'],
  lake: ['映清湖'],
  south: ['学府路南门'],
  plaza: ['阅新广场'],
  court: ['篮球场'],
  library: ['图书馆', 'near'],
  lawn: ['学府路南门', 'grass'],
  side: ['一号教学楼', 'sideSeats'],
  desks: ['一号教学楼', 'blackboard'],
  school: ['一号教学楼'],
  wide: ['主楼', true], // true selects the landmark's default orbit.
  dorm: ['8 号宿舍', 'room'],
  street: ['学府路南门', 'avenue'],
  overlook: ['映清湖', true],
  hall: ['主楼'],
}
const standard = [
  { label: 'desktop', route: Object.keys(sites), frames: [0, 1, 4, 5] },
  {
    label: 'dense',
    route: ['avenue', 'lake', 'plaza', 'library', 'lawn', 'side', 'south', 'court'],
    frames: [5],
  },
  {
    label: 'mobile',
    route: ['avenue', 'lake', 'south', 'side', 'plaza', 'library', 'court'],
    frames: [0, 4, 5],
  },
]

// Use the authored camera names without exposing the preset table in the
// player or maintaining a second list. Resolve the same names on both builds.
async function presets() {
  const { default: ts } = await import('typescript')
  const file = resolve(current, 'src/real3d/viewpoints.ts')
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest)
  const bank = source.statements
    .flatMap(s => (ts.isVariableStatement(s) ? [...s.declarationList.declarations] : []))
    .find(decl => decl.name.getText(source) === 'binhai')?.initializer
  if (!bank || !ts.isObjectLiteralExpression(bank)) throw Error('Missing Binhai camera table')
  const route = []
  for (const place of bank.properties) {
    for (const shot of place.initializer.properties) {
      const id = place.name.text + '/' + shot.name.text
      sites[id] = [place.name.text, shot.name.text]
      route.push(id)
    }
  }
  if (!route.length) throw Error('No camera presets')
  return { label: 'presets', route, frames: [3] }
}
const extra = []
// Capture consecutive frames, not just a still, to check the stability of
// fine edges. Each new profile must reproduce the same reference images.
const sequence = process.argv.find(s => s.startsWith('--sequence='))?.slice('--sequence='.length)
if (sequence) {
  const frames = [8, 9, 10, 11]
  extra.push(
    { label: 'full-hd-gear', route: ['south', 'plaza', 'lake'], frames, sequence: true },
    { label: 'full-hd', route: ['street', 'avenue'], frames, sequence: true },
  )
}
if (process.argv.includes('--presets')) extra.push(await presets())
// A single depth tap at the glove edge can change between two neighbouring
// high-DPI poses. Check the entire step, including the transition frames.
if (process.argv.includes('--first-person'))
  extra.push({
    label: 'first-person',
    route: ['plaza', 'court', 'south', 'lake', 'hall'],
    frames: Array.from({ length: 12 }, (_, i) => i),
  })
if (process.argv.includes('--optics')) {
  // The empty layer can be skipped only when the weapon hides its rig.
  // Include the last frame before, both zoom levels and the return to hip.
  for (const key of ['awp', 'aug'])
    extra.push({ label: 'full-hd-optic-' + key, route: ['plaza', 'lake'], frames: [0, 2, 8, 10, 16, 19] })
}
if (lens) {
  // Compare the same profile twice. Only the first capture renders past
  // the edge of the opaque lens. Include open, both levels and release.
  extra.push({
    label: 'full-hd-optic-awp', route: ['plaza', 'south', 'lake'],
    frames: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 19],
  })
}
const moderate = process.argv.includes('--moderate')
const pressure = moderate || process.argv.includes('--pressure')
if (turn && (!pressure || extra.length)) throw Error('Use --turn with --pressure or --moderate alone')
if (['--pressure', '--moderate', '--full-hd'].filter(flag => process.argv.includes(flag)).length > 1)
  throw Error('Choose --full-hd, --moderate or --pressure')
if (turn) {
  // Enter a turn with a warm background, reverse, then stop. Include
  // both the saved-camera frame and the first frame seen from each side.
  extra.push({
    label: 'full-hd-turn', route: ['plaza', 'south', 'lake'],
    frames: [23, 24, 25, 28, 29, 30, 33, 34, 35], pressure,
  })
} else if (pressure || process.argv.includes('--full-hd')) {
  // Only the pressure report allows different sample counts. Keep the
  // original strict Full HD check for otherwise identical pipelines.
  // At 20 ms both builds use 89% of native width. Capture that common
  // movement case independently of the longer 33.333 ms stress run.
  const frames = moderate ? [5, 22, 24, 32] : pressure ? [5, 22, 23, 32, 52, 53] : [5, 22]
  extra.push(
    { label: 'full-hd', route: ['avenue', 'street', 'lake'], frames, pressure },
    { label: 'full-hd-gear', route: ['plaza', 'south', 'lake'], frames, pressure },
  )
}
if (process.argv.includes('--hands')) extra.push({
  label: 'full-hd-controls', route: ['plaza'],
  frames: [0, 1, 2, 5, 8, 14, 25, 28, 32, 33, 34, 35, 39, 45, 49, 53, 60, 68, 78, 89, 103, 115, 131, 145, 157, 165, 174, 183],
})
const tracks = extra.length ? extra : standard
const profile = process.argv.find(arg => arg.startsWith('--profile='))?.slice('--profile='.length) ?? 'quality'
if (!['quality', 'balanced', 'speed'].includes(profile)) throw Error('Unknown render profile')
if (lens && (profile === 'quality' || tracks.length !== 1))
  throw Error('Use --lens alone with --profile=balanced or --profile=speed')

async function prepare([label, interval, graphics, consecutive, fullLens, omitCaster]) {
  const sweep = label === 'presets'
  const optic = label.startsWith('full-hd-optic-') ? label.slice('full-hd-optic-'.length) : null
  const controls = label === 'full-hd-controls'
  const turning = label === 'full-hd-turn'
  const equipped = controls || turning || label === 'first-person' || label === 'full-hd-gear' || !!optic
  const { start } = await import('/src/binhai3d/tour.ts')
  const { loadScene } = await import('/src/real3d/index.ts')
  const { mobileBudget } = await import('/src/real3d/mobile.ts')
  let seed = 173
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const photo = await loadScene(false, undefined, undefined, undefined, mobileBudget(false))
  if (omitCaster && photo.caster) photo.caster.update = () => {}
  if (equipped) await photo.loadGear('cs2')
  const canvas = document.querySelector('canvas')
  const raf = requestAnimationFrame.bind(window)
  let now = 25000,
    tick,
    draws = 0
  Object.defineProperty(performance, 'now', { value: () => now })
  // Keep browser scheduling for incremental shader compilation on phones.
  window.requestAnimationFrame = fn => {
    if (fn.name !== 'tick') return raf(fn)
    tick = fn
    return -1
  }
  const render = photo.render
  let observing = false, camera
  window.sizes = { cropped: 0, normal: 0 }
  photo.render = (...args) => {
    if (turning) camera = args[2]
    if (controls && !observing) {
      observing = true
      const renderer = args[0]
      const pass = renderer.render
      renderer.render = function(scene, camera) {
        const target = this.getRenderTarget()
        // The two foreground heights have the same lens. Coverage varies
        // with the preset and hardware, so identify the rig by its camera.
        if (scene.isScene && camera.isPerspectiveCamera && camera.far === 185 &&
            target?.width === canvas.width && target.viewport.w === canvas.height) {
          window.sizes[target.height * 2 === canvas.height ? 'cropped' : 'normal']++
        }
        return pass.call(this, scene, camera)
      }
    }
    draws++
    if (fullLens) args[2].userData.scopeMask = undefined
    return render(...args)
  }
  const place = at => photo.places.find(p => p.name === at)
  const game = start(
    canvas,
    document.createElement('canvas'),
    { pins: [], paused: false, graphics },
    true,
    undefined,
    photo,
    { place: place('阅新广场'), mode: 'walk', preset: null },
  )
  await game.ready
  if (equipped) {
    game.tactical('cs2')
    for (let i = 0; i < 300 && !photo.lightingChanged(); i++)
      await new Promise(done => setTimeout(done, 50))
    if (!photo.gearReady() || !photo.lightingChanged()) throw Error('Gear or light atlas unavailable')
    if (optic) {
      const { weapons } = await import('/src/real3d/arsenal.ts')
      await photo.equipWeapon(weapons.findIndex(w => w.key === optic))
    }
    for (let i = 0; i < 42; i++) tick((now += consecutive ? interval : 33.333))
    if (!omitCaster && photo.caster) {
      for (let i = 0; i < 300 && !photo.caster.pending && !photo.caster.root; i++)
        await new Promise(done => setTimeout(done, 50))
      tick((now += consecutive ? interval : 33.333))
      if (!photo.caster.root) throw Error('Shadow caster unavailable')
    }
  }
  const gl = canvas.getContext('webgl2')
  const advance = () => tick((now += interval))
  canvas.setPointerCapture = canvas.releasePointerCapture = () => {}
  const drag = (type, x = 0, y = 0) =>
    canvas.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        buttons: type === 'pointerup' ? 0 : 1,
        bubbles: true,
        clientX: 512 + x,
        clientY: 380 + y,
      }),
    )
  const key = (type, code = 'KeyW') =>
    dispatchEvent(new KeyboardEvent(type, { key: code === 'KeyW' ? 'w' : code, code, bubbles: true, cancelable: true }))
  let moving = false
  window.captureRoute = async ([at, preset], frames) => {
    if (moving) {
      drag('pointerup')
      key('keyup')
    }
    // A few survey landmarks have camera coordinates but no walk shortcut.
    const p = place(at) ?? (sweep ? { name: at, at: [0, 0], stand: [0, 0] } : null)
    if (!p) throw Error('Unknown location ' + at)
    if (preset) {
      const view = preset === true ? p : photo.viewpoint(p, preset)
      if (!view || (preset !== true && view === p)) throw Error('Missing preset ' + at + '/' + preset)
      game.see(view)
    } else game.stand(p)
    advance()
    if (optic) {
      for (let t = 0; t < 64; t++) advance()
      const match = photo.walker.match
      if (match.spec.key !== optic || match.scope) throw Error('Invalid initial optic ' + optic)
    }
    if (preset) drag('pointerdown')
    else key('keydown')
    moving = true
    const images = []
    let ahead, side
    // Continue an extra four frames between high-density views so motion
    // reconstruction and exposure have a previous image to work with.
    const steps = Math.max(sweep ? 4 : equipped ? 12 : label === 'dense' ? 10 : 6, ...frames.map(i => i + 1))
    for (let i = 0; i < steps; i++) {
      if (turning) {
        if (i === 24) key('keydown', 'ArrowRight')
        if (i === 29) {
          key('keyup', 'ArrowRight')
          key('keydown', 'ArrowLeft')
        }
        if (i === 34) key('keyup', 'ArrowLeft')
      }
      if (controls) {
        // Feed identical input and effects noise independently of texture allocation.
        seed = 337 * (i + 1)
        const match = photo.walker.match
        if (i === 2) {
          match.action('inspect')
          if (match.playing !== 'inspect') throw Error('Inspect did not start')
        }
        if (i === 28 || i === 45) match.action('reload')
        if (i === 33 || i === 35) match.trigger(i === 33)
        if (i === 40 && !(match.magazine?.rounds < match.magazine?.capacity))
          throw Error('No shot fired by ' + match.spec.key + ' during ' + match.playing)
        // The reload queues behind the shot until the current clip unlocks.
        if (i === 68 && match.playing !== 'reload')
          throw Error('Reload did not start for ' + match.spec.key + ' during ' + match.playing)
        if (i === 156) match.action('next')
        if (i === 182 && match.slot === 0) throw Error('Slot did not change')
      }
      if (optic && (i === 1 || (i === 9 && optic === 'awp') || i === 15)) {
        const match = photo.walker.match
        match.action('alternate')
        if (match.scope !== (i === 1 ? 1 : i === 9 ? 2 : 0)) throw Error('Missed zoom ' + optic + ' at ' + i)
      }
      if (sweep) drag('pointermove', 6 * Math.sin((i + 1) * 0.34), 5)
      else if (preset) drag('pointermove', 28 * Math.sin((i + 1) * 0.077), 48)
      const previous = draws
      advance()
      if (turning) {
        if (i === 23) ahead = camera.quaternion.clone()
        if (i === 28) {
          side = camera.quaternion.angleTo(ahead)
          if (side < .08) throw Error('Camera did not turn at ' + at)
        }
        if (i === 33 && camera.quaternion.angleTo(ahead) > side / 2)
          throw Error('Camera did not reverse at ' + at)
      }
      if (frames.includes(i)) {
        if (draws === previous || gl.isContextLost()) throw Error('Missing frame at ' + at)
        images.push(canvas.toDataURL().split(',')[1])
      }
      if (i % 3 === 0) await new Promise(raf)
    }
    if (gl.getError()) throw Error('WebGL error at ' + at)
    return images
  }
}

async function capture(browser, root, track) {
  const vite = await createServer({
    root,
    base: '/',
    // Snapshots may share node_modules. Keep both dependency caches
    // separate from each other and from the user's running dev server.
    cacheDir: 'node_modules/.vite-frames-' + (root === current ? 'current' : 'baseline'),
    server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null },
  })
  let page
  try {
    await vite.listen()
    const mobile = track.label === 'mobile'
    const sweep = track.label === 'presets'
    const fullHD = track.label.startsWith('full-hd')
    page = await browser.newPage({
      viewport: fullHD ? { width: 1920, height: 1080 }
        : mobile ? { width: 844, height: 390 }
        : sweep ? { width: 960, height: 640 }
        : { width: 1152, height: 768 },
      deviceScaleFactor: track.label === 'desktop' || sweep || fullHD ? 1 : 2,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: track.label === 'dense' ? 'reduce' : 'no-preference',
      locale: 'zh-CN',
      serviceWorkers: 'block',
    })
    await page.route('**/__graphics_check', route =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>',
      }),
    )
    await page.goto(new URL('/__graphics_check', vite.resolvedUrls.local[0]).href)
    const setting = (root === current || sameProfile) && !mobile ? profile : 'quality'
    const step = track.sequence || lens ? 16.667 : moderate && fullHD ? 20 : 33.333
    await page.evaluate(prepare, [track.label, step, setting, track.sequence, track.fullLens, omitCaster])
    const result = new Map()
    for (const id of track.route) {
      const images = await page.evaluate(
        ([site, frames]) => window.captureRoute(site, frames),
        [sites[id], track.frames],
      )
      images.forEach((data, i) => result.set(id + '-' + track.frames[i], Buffer.from(data, 'base64')))
    }
    if (track.label === 'full-hd-controls') {
      const row = await page.evaluate(() => window.sizes)
      console.log('Near viewport', root === current ? 'candidate' : 'baseline', row)
      if (!row.normal || (root === current && !row.cropped)) throw Error('Did not exercise both target heights')
    }
    return result
  } finally {
    await page?.close()
    await vite.close()
  }
}

async function compare(label, baseline, candidate, reportPressure = false) {
  const measureMotion = profile !== 'quality' && label !== 'mobile' && !label.endsWith('-startup')
  let pixels = 0,
    changed = 0,
    peak = 0,
    strictChanges = 0
  const decode = bytes => sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const [name, image] of baseline) {
    if (!candidate.has(name)) throw Error('Missing frame ' + name)
    const [a, b] = await Promise.all([decode(image), decode(candidate.get(name))])
    if (a.info.width !== b.info.width || a.info.height !== b.info.height)
      throw Error('Resolution changed at ' + name)
    const measure = measureMotion || reportPressure && !name.endsWith('-5')
    if (a.data.equals(b.data) && !measure) {
      pixels += a.info.width * a.info.height
      continue
    }
    const frame = Number(name.split('-').at(-1))
    const masked = lens && frame >= 1 && frame <= 14
    const { width, height } = a.info
    const radius = 0.47 * Math.min(width, height) + 2
    const start = changed
    let total = 0, over10 = 0, over30 = 0, visible = 0, maximum = 0, omittedChanges = 0
    for (let i = 0; i < a.data.length; i += 3) {
      const dr = Math.abs(a.data[i] - b.data[i])
      const dg = Math.abs(a.data[i + 1] - b.data[i + 1])
      const db = Math.abs(a.data[i + 2] - b.data[i + 2])
      const diff = Math.max(dr, dg, db)
      if (masked) {
        const x = (i / 3) % width + 0.5 - width / 2
        const y = Math.floor(i / 3 / width) + 0.5 - height / 2
        if (x * x + y * y > radius * radius) {
          if (diff) omittedChanges++
          continue
        }
      }
      visible++
      total += dr + dg + db
      if (diff) changed++
      if (diff > 10) over10++
      if (diff > 30) over30++
      maximum = Math.max(maximum, diff)
    }
    pixels += visible
    peak = Math.max(peak, maximum)
    if (measure) {
      // Count pixels, not channels. A change on any one channel counts.
      console.log(JSON.stringify({ label, name, pixels: visible, over10, over30,
        mae: Number((total / (3 * visible)).toFixed(6)),
        ...(lens && { masked, maximum, omittedChanges }) }))
      if (lens && (over10 || (masked && !omittedChanges)))
        throw Error('Scope crop failed or changed visible detail at ' + name)
    } else {
      strictChanges += changed - start
      console.error(label, name, changed - start, 'different pixels, mean |RGB| change', (total / a.data.length).toFixed(4))
    }
  }
  console.log(label, { profile, frames: baseline.size, pixels, changed, peak, ...((reportPressure || measureMotion) && { strictChanges }) })
  return strictChanges
}

// On WebKit the first page can differ by one colour step from subsequent
// pages even on the same build. Start a fresh browser for each version,
// and check cold vs cold and repeat vs repeat independently without a
// tolerance. Report same-build variation separately from regressions.
const useWebKit = process.argv.includes('--webkit')
const prewarm = process.argv.includes('--warm')
if (prewarm) console.log('Prewarming each route group on a separate page before comparison')
const shared = useWebKit
  ? undefined
  : await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
      args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
    })
async function sample(root, track) {
  const browser =
    shared ?? (await webkit.launch({ executablePath: process.env.WEBKIT_EXECUTABLE_PATH || undefined }))
  try {
    // An optional unmeasured page initializes browser image scaling and
    // shaders. Nothing from its scene is reused by either measured page.
    if (prewarm) {
      await capture(browser, root, { ...track, route: track.route.slice(0, 1) })
    }
    const first = await capture(browser, root, track)
    const repeat = useWebKit && track.label === 'desktop' ? await capture(browser, root, track) : undefined
    const expected = track.route.length * track.frames.length
    if (first.size !== expected || (repeat && repeat.size !== expected))
      throw Error('Missing frames in ' + track.label)
    return { first, repeat }
  } finally {
    if (!shared) await browser.close()
  }
}
try {
  for (const track of tracks) {
    const baseline = lens
      ? await sample(current, { ...track, fullLens: true })
      : await sample(resolve(process.argv[2]), track)
    const candidate = await sample(current, track)
    if (track.sequence) {
      for (const [name, frames] of [['baseline', baseline.first], [profile, candidate.first]]) {
        const dir = resolve(sequence, name)
        mkdirSync(dir, { recursive: true })
        for (const [key, bytes] of frames) writeFileSync(resolve(dir, key + '.png'), bytes)
      }
    }
    if (await compare(track.label, baseline.first, candidate.first, track.pressure)) process.exitCode = 1
    if (baseline.repeat && candidate.repeat) {
      if (await compare('desktop-repeat', baseline.repeat, candidate.repeat)) process.exitCode = 1
      await compare('baseline-startup', baseline.first, baseline.repeat)
      await compare('candidate-startup', candidate.first, candidate.repeat)
    }
  }
} finally {
  await shared?.close()
}
