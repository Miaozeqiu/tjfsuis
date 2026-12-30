// Compare two local frontend trees on the same GPU. Never use this clock
// for a performance measurement: it drives every render at a fixed time.
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const current = fileURLToPath(new URL('../', import.meta.url))
if (!process.argv[2] || resolve(process.argv[2]) === resolve(current))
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
if (process.argv.includes('--presets')) extra.push(await presets())
if (process.argv.includes('--first-person'))
  extra.push({ label: 'first-person', route: ['plaza', 'court', 'south', 'lake', 'hall'], frames: [0, 2, 7, 11] })
if (process.argv.includes('--full-hd'))
  extra.push(
    { label: 'full-hd', route: ['avenue', 'street', 'lake'], frames: [5, 22] },
    { label: 'full-hd-gear', route: ['plaza', 'south', 'lake'], frames: [5, 22] },
  )
const tracks = extra.length ? extra : standard

async function prepare(label) {
  const sweep = label === 'presets'
  const equipped = label === 'first-person' || label === 'full-hd-gear'
  const { start } = await import('/src/binhai3d/tour.ts')
  const { loadScene } = await import('/src/real3d/index.ts')
  const { mobileBudget } = await import('/src/real3d/mobile.ts')
  let seed = 173
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const photo = await loadScene(false, undefined, undefined, undefined, mobileBudget(false))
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
  photo.render = (...args) => {
    draws++
    return render(...args)
  }
  const place = at => photo.places.find(p => p.name === at)
  const game = start(
    canvas,
    document.createElement('canvas'),
    { pins: [], paused: false },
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
    for (let i = 0; i < 42; i++) tick((now += 33.333))
  }
  const gl = canvas.getContext('webgl2')
  const advance = () => tick((now += 33.333))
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
  const key = type =>
    dispatchEvent(new KeyboardEvent(type, { key: 'w', code: 'KeyW', bubbles: true, cancelable: true }))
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
    if (preset) drag('pointerdown')
    else key('keydown')
    moving = true
    const images = []
    // Continue an extra four frames between high-density views so motion
    // reconstruction and exposure have a previous image to work with.
    const steps = Math.max(sweep ? 4 : equipped ? 12 : label === 'dense' ? 10 : 6, ...frames.map(i => i + 1))
    for (let i = 0; i < steps; i++) {
      if (sweep) drag('pointermove', 6 * Math.sin((i + 1) * 0.34), 5)
      else if (preset) drag('pointermove', 28 * Math.sin((i + 1) * 0.077), 48)
      const previous = draws
      advance()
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
    await page.evaluate(prepare, track.label)
    const result = new Map()
    for (const id of track.route) {
      const images = await page.evaluate(
        ([site, frames]) => window.captureRoute(site, frames),
        [sites[id], track.frames],
      )
      images.forEach((data, i) => result.set(id + '-' + track.frames[i], Buffer.from(data, 'base64')))
    }
    return result
  } finally {
    await page?.close()
    await vite.close()
  }
}

async function compare(label, baseline, candidate) {
  let pixels = 0,
    changed = 0,
    peak = 0
  const decode = bytes => sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const [name, image] of baseline) {
    if (!candidate.has(name)) throw Error('Missing frame ' + name)
    const [a, b] = await Promise.all([decode(image), decode(candidate.get(name))])
    if (a.info.width !== b.info.width || a.info.height !== b.info.height)
      throw Error('Resolution changed at ' + name)
    pixels += a.info.width * a.info.height
    if (a.data.equals(b.data)) continue
    const start = changed
    let total = 0
    for (let i = 0; i < a.data.length; i += 3) {
      const dr = Math.abs(a.data[i] - b.data[i])
      const dg = Math.abs(a.data[i + 1] - b.data[i + 1])
      const db = Math.abs(a.data[i + 2] - b.data[i + 2])
      total += dr + dg + db
      const diff = Math.max(dr, dg, db)
      if (diff) changed++
      peak = Math.max(peak, diff)
    }
    console.error(label, name, changed - start, 'different pixels, mean |RGB| change', (total / a.data.length).toFixed(4))
  }
  console.log(label, { frames: baseline.size, pixels, changed, peak })
  return changed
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
    const baseline = await sample(resolve(process.argv[2]), track)
    const candidate = await sample(current, track)
    if (await compare(track.label, baseline.first, candidate.first)) process.exitCode = 1
    if (baseline.repeat && candidate.repeat) {
      if (await compare('desktop-repeat', baseline.repeat, candidate.repeat)) process.exitCode = 1
      await compare('baseline-startup', baseline.first, baseline.repeat)
      await compare('candidate-startup', candidate.first, candidate.repeat)
    }
  }
} finally {
  await shared?.close()
}
