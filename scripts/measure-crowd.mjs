// By default measure deterministic render cost. The simulation
// advances at 60 Hz. Two live pages take turns issuing 15 frames. Fence each batch
// before starting the other page, so neither can finish the other's work.
// --paced-idle instead runs one page at a time at real browser cadence.
// For real server timing and random spawns use measure-room.mjs instead.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const current = fileURLToPath(new URL('../', import.meta.url))
// Measure one source tree against its own full-resolution 4x reference.
// Keep the balanced lighting, geometry, actors and hand pass in both tabs.
const auditAA = process.argv.includes('--audit-aa')
const retina = process.argv.includes('--retina')
if (retina && !auditAA) throw Error('Use --retina with --audit-aa')
if (auditAA && process.argv.slice(3).some(arg => !['--audit-aa', '--retina'].includes(arg) && !arg.startsWith('--step-ms=')))
  throw Error('Use a single source directory with --audit-aa and optionally --step-ms or --retina')
// Compare the same source against itself with only the tree colour draws
// suppressed. Keep the canopy bake, shadow casters and CPU visibility work.
const isolateTrees = process.argv.includes('--isolate-trees')
if (!process.argv[2] || process.argv[2].startsWith('--') ||
    (!isolateTrees && !auditAA && resolve(process.argv[2]) === resolve(current))) throw Error('Pass a baseline source tree')
const mode = process.argv.find(s => s.startsWith('--profile='))?.slice(10) ?? 'balanced'
if (!['quality', 'balanced', 'speed'].includes(mode)) throw Error('Unknown profile')
const solo = process.argv.includes('--solo')
// Compare the exact submission timeline for 20 different input patterns.
// This separate audit always uses the lake, a balanced 24-player route and
// matching graphics. No change of target size or main-view timing is allowed.
const cadence = process.argv.includes('--audit-cadence')
const sameProfile = cadence || auditAA || process.argv.includes('--same-profile')
const reverse = process.argv.includes('--reverse-order')
// A baseline predating player shadows can only be compared like-for-like
// here in a solo scene. This flag does not turn off the sun or terrain.
const omitCaster = process.argv.includes('--no-player-shadow')
if (omitCaster && !solo) throw Error('Use --solo when isolating the scene without player shadows')
const moving = cadence || auditAA || solo || process.argv.includes('--walk')
const turning = cadence || auditAA || process.argv.includes('--turn')
const optic = process.argv.find(s => s.startsWith('--optic='))?.slice(8)
if (optic && !['awp', 'aug'].includes(optic)) throw Error('Select --optic=awp or --optic=aug')
const sequence = process.argv.find(s => s.startsWith('--sequence='))?.slice(11)
if (sequence && (moving || turning || optic)) throw Error('Capture a stationary 24-player scene')
// Feed the same frame intervals into each controller and verify the actual
// world targets. The GPU timer below always uses the real clock.
const stepArg = process.argv.find(s => s.startsWith('--step-ms=')) ?? (cadence || auditAA ? '--step-ms=16.667' : undefined)
const pacedIdle = process.argv.includes('--paced-idle')
const auditSun = process.argv.includes('--audit-sun')
// Collect separately from timing runs. Includes cached display frames in the
// denominator, but only counts geometry actually submitted for each view.
const auditTrees = process.argv.includes('--audit-trees')
const auditViews = cadence || process.argv.includes('--audit-views')
const auditMotion = auditAA || process.argv.includes('--audit-motion')
const turnBack = process.argv.includes('--turn-back')
if (auditMotion && (!moving || !stepArg || !sameProfile || isolateTrees || auditViews || auditTrees || auditSun || sequence || pacedIdle))
  throw Error('Use --audit-motion with --walk, --same-profile and --step-ms in a separate run')
if (turnBack && (!auditMotion || !turning)) throw Error('Use --turn-back with --audit-motion and --turn')
if (auditViews && (!stepArg || !sameProfile || isolateTrees || auditTrees || auditSun || sequence || pacedIdle))
  throw Error('Use --audit-views with --same-profile and --step-ms on a normal route')
if (isolateTrees && (!sameProfile || auditTrees || auditSun || sequence || pacedIdle || omitCaster))
  throw Error('Use --isolate-trees with one source path and --same-profile on a normal route')
if (auditTrees && (auditSun || sequence || pacedIdle)) throw Error('Use --audit-trees on a normal route')
if (auditSun && (stepArg || pacedIdle || moving || turning || optic || sequence || !sameProfile))
  throw Error('Use --audit-sun with --same-profile. This audit supplies its own route and frame intervals.')
if (pacedIdle && (stepArg || moving || turning || optic || sequence || !sameProfile))
  throw Error('Use --paced-idle with --same-profile and a stationary camera')
const step = stepArg ? Number(stepArg.slice(10)) : auditSun ? 1000 / 30 : pacedIdle ? 1000 / 60 : undefined
if (auditAA && !(step >= 15 && step <= 50)) throw Error('Use --step-ms=15..50 for the AA audit')
if (stepArg && ((mode !== 'quality' && !sameProfile) || optic || sequence || !(step >= 10 && step <= 50)))
  throw Error('Use --step-ms=10..50 with --profile=quality or --same-profile, without an optic or image sequence')

// Fixed steps miss transitions between a wide turn and a short update.
// Use the recorded intervals only during movement. Warmup and coast still
// use --step-ms, and the stopwatch always reads hardware time.
const replayArg = process.argv.find(s => s.startsWith('--intervals='))
if (cadence && (mode !== 'balanced' || solo || replayArg || step !== 16.667))
  throw Error('Use --audit-cadence alone or with --reverse-order')
const input = cadence ? new URL('./fixtures/lake-turn-ms.json', import.meta.url) : replayArg?.slice('--intervals='.length)
const intervals = input !== undefined ? JSON.parse(await readFile(input, 'utf8')) : undefined
const schedules = cadence ? (await import('./fixtures/lake-cadences.mjs')).lakeTurns(intervals) : undefined
const validSteps = a => Array.isArray(a) && a.length === 60 && a.every(n => Number.isFinite(n) && n > 0 && n <= 50)
if (input !== undefined && (!stepArg || !sameProfile || !moving || !turning || isolateTrees ||
    !(schedules ?? [intervals]).every(validSteps)))
  throw Error('Use --intervals=<JSON array file of 60 frame times in (0,50] ms> with --step-ms, --walk, --turn and --same-profile')

async function setup({ graphics, solo, turning, optic, step, omitCaster, auditTrees, auditViews, treeColour, intervals }) {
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
  let offset
  Object.defineProperty(performance, 'now', { value: () => offset === undefined ? clock : hardwareTime() + offset })
  window.requestAnimationFrame = fn => {
    if (fn.name !== 'tick') return raf(fn)
    tick = fn
    return -1
  }
  const original = photo.render
  const targets = new Map()
  function addDraw(counters, geometry, mesh, group) {
    const { start, count } = geometry.drawRange
    const lo = Math.max(start, group?.start ?? 0)
    const hi = Math.min(start + count, group ? group.start + group.count : Infinity,
      geometry.index?.count ?? geometry.attributes.position.count)
    if (hi <= lo || (mesh.isInstancedMesh && !mesh.count)) return
    counters.calls++
    counters.triangles += Math.floor((hi - lo) / 3) * (mesh.isInstancedMesh ? mesh.count : 1)
  }
  // Identify the reflector by its actual camera, also on old builds. A
  // window is the other perspective view of the campus, with a mip chain.
  // Count scissor area separately from submitted geometry and actual time.
  const counts = () => ({ calls: 0, triangles: 0 })
  const view = () => ({ captures: 0, pixels: 0, ...counts() })
  let views, lakeCamera, glassCamera
  function recordView(lens, target) {
    if (!lens.isPerspectiveCamera) return
    if (lens !== camera && lens !== lakeCamera) {
      if (!target?.texture.generateMipmaps || (glassCamera && glassCamera !== lens))
        throw Error('Unidentified secondary camera')
      glassCamera = lens
    }
    const counter = lens === camera ? views.main : lens === lakeCamera ? views.lake : views.window
    if (counter.timeline) {
      const i = replayIndex - 1
      if (i < 0 || counter.timeline[i]) throw Error('Duplicate or out-of-order render in cadence audit')
      const { x, y, z, w } = target.viewport
      counter.timeline[i] = [target.width, target.height, target.samples || 1, x, y, z, w]
    }
    const rect = target.scissorTest ? target.scissor : target.viewport
    counter.captures++
    counter.pixels += rect.z * rect.w
  }
  function treeAudit(world) {
    const members = new WeakSet()
    const buffers = new Set()
    let bytes = 0
    world.traverse(mesh => {
      if (!mesh.isMesh || !/^(shoot-tips-|foliage-|willow-strands|blossom-shoots-|bark-|distant-(trees|trunks)|library-(tree|limbs|leaves|sun)$)/.test(mesh.name)) return
      members.add(mesh)
      // The inner and outer rows, four trunk UV sets and shadow batches
      // share backing stores. Count each ArrayBuffer once, excluding textures.
      const { attributes, index } = mesh.geometry
      for (const attr of [...Object.values(attributes), index, mesh.instanceMatrix, mesh.instanceColor]) {
        const buffer = attr?.array.buffer
        if (!buffer || buffers.has(buffer)) continue
        buffers.add(buffer)
        bytes += buffer.byteLength
      }
    })
    if (!bytes) throw Error('No tree geometry in campus')
    let stats, attempts = 0
    return {
      begin() {
        attempts = 0
        if (auditTrees) stats = { bytes, main: counts(), sun: counts(), reflection: counts() }
      },
      draw(lens, geometry, mesh, group) {
        if (!members.has(mesh)) return
        if (treeColour !== undefined) {
          if (lens.isOrthographicCamera) return
          attempts++
          return !treeColour
        }
        if (!stats) return
        const counters = lens === camera ? stats.main : lens.isOrthographicCamera ? stats.sun : stats.reflection
        addDraw(counters, geometry, mesh, group)
      },
      end() {
        if (treeColour !== undefined) {
          if (!attempts) throw Error('No tree colour passes were requested')
          return { treeColour, attempts }
        }
        const result = stats
        stats = undefined
        return result
      },
    }
  }
  let trees
  let target, renderer, campusScene
  photo.render = (...args) => {
    if (!camera) {
      renderer = args[0]
      campusScene = args[1]
      if (auditTrees || treeColour !== undefined) trees = treeAudit(campusScene)
      if (step) {
        // Count actual main-eye submissions, not shadow maps, lake or
        // window views. A hidden terrain mesh need not submit any triangles.
        const campus = args[1], paint = renderer.render
        renderer.render = function (scene, lens) {
          if (views && scene === campus) recordView(lens, renderer.getRenderTarget())
          if (scene === campus && lens === camera) {
            if (target) throw Error('Duplicate campus view')
            target = renderer.getRenderTarget()
          }
          return paint.call(this, scene, lens)
        }
      }
      const draw = renderer.renderBufferDirect
      renderer.renderBufferDirect = function (lens, scene, geometry, material, mesh, group) {
        if (trees?.draw(lens, geometry, mesh, group)) return
        if (views && mesh.isMesh) {
          const counter = lens === camera ? views.main : lens === lakeCamera ? views.lake :
            lens === glassCamera ? views.window : views.other
          addDraw(counter, geometry, mesh, group)
        }
        if (mesh.name === 'campus-terrain' && !material.isMeshDepthMaterial) {
          seen = true
        }
        return draw.call(renderer, lens, scene, geometry, material, mesh, group)
      }
    }
    camera = args[2]
    draws++
    return original(...args)
  }
  let replayIndex = 60
  function frame(interval = step ?? 1000 / 60) {
    if (replayIndex < 60) interval = intervals[replayIndex++]
    seen = false
    target = null
    phase += interval / 1000
    tick((clock += interval))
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
  // The renderer can coalesce queued inputs above ~69 Hz. For a fixed
  // route count every pose, even on drivers with a short in-flight queue.
  // Fence the shorter groups identically on both builds.
  const groupSize = intervals || (step && step < 14.5) ? 3 : 15
  async function advance(length) {
    if (groupSize === 15) {
      const begin = hardwareTime()
      for (let i = 0; i < length; i++) frame()
      drain()
      return hardwareTime() - begin
    }
    // A sync submitted by the game cannot become observable in the
    // same JS task, even after a readback. Let the browser publish it
    // between groups. Exclude task scheduling from the GPU batch time.
    let elapsed = 0
    for (let offset = 0; offset < length; offset += groupSize) {
      const begin = hardwareTime()
      for (let i = offset; i < Math.min(length, offset + groupSize); i++) frame()
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!fence) throw Error('Could not fence the fast route')
      try {
        drain()
        elapsed += hardwareTime() - begin
        let status
        do {
          await new Promise(done => setTimeout(done, 0))
          status = gl.clientWaitSync(fence, 0, 0)
          if (status === gl.WAIT_FAILED || hardwareTime() - begin > 10000) throw Error('Fast route stalled')
        } while (status === gl.TIMEOUT_EXPIRED)
      } finally {
        gl.deleteSync(fence)
      }
    }
    return elapsed
  }
  const key = (type, code = 'KeyW') => dispatchEvent(new KeyboardEvent(type, {
    key: code === 'KeyW' ? 'w' : code, code, bubbles: true, cancelable: true,
  }))
  function positionPeers() {
    const m = camera.matrixWorld.elements
    x = m[12]
    z = m[14]
    const norm = Math.hypot(m[8], m[10])
    dx = -m[8] / norm
    dz = -m[10] / norm
    phase = 0
  }
  // Audit the directional light directly. A player shadow or mirror
  // does not count, even when it is drawn in the same simulation tick.
  window.auditSun = at => {
    const sun = campusScene.children.find(o => o.isDirectionalLight && o.castShadow)
    if (!sun) throw Error('No campus sun')
    const draw = renderer.renderBufferDirect
    let wroteSun = false
    renderer.renderBufferDirect = function (lens, ...args) {
      if (lens === sun.shadow.camera && renderer.getRenderTarget() === sun.shadow.map) wroteSun = true
      return draw.call(this, lens, ...args)
    }
    function section(count) {
      const start = camera.position.clone()
      const previous = start.clone()
      let metres = 0, movingFrames = 0
      const updates = []
      draws = 0
      targets.clear()
      for (let i = 1; i <= count; i++) {
        wroteSun = false
        frame()
        const distance = Math.hypot(camera.position.x - previous.x, camera.position.z - previous.z)
        if (distance > .01) movingFrames++
        metres += distance
        previous.copy(camera.position)
        if (wroteSun) updates.push(i)
        if (i % 15 === 0) drain()
      }
      drain()
      // After walking away from the crowd an idle tick can draw only
      // hands. Count simulation ticks and actual scene draws separately.
      const main = [...targets.values()].reduce((a, b) => a + b, 0)
      const error = gl.getError()
      if (draws > count || main > draws || updates.length > draws || error || gl.isContextLost())
        throw Error('Invalid sun audit at ' + at + ' ' + JSON.stringify({ count, draws, main, updates, error }))
      return { ticks: count, frames: draws, updates, main, metres, movingFrames, net: start.distanceTo(camera.position) }
    }
    try {
      game.stand(site(at))
      const arrival = section(1)
      if (!arrival.updates.length) throw Error('Missing sun map on arrival at ' + at)
      positionPeers()
      const still = section(60)
      key('keydown')
      const walk = section(300)
      key('keyup')
      const stop = section(30)
      key('keydown', 'ArrowRight')
      const turn = section(60)
      if (walk.metres < 1) throw Error('Blocked sun audit route at ' + at)
      return { at, peers: peers.length, step, arrival, still, walk, stop, turn }
    } finally {
      key('keyup')
      key('keyup', 'ArrowRight')
      renderer.renderBufferDirect = draw
    }
  }
  // Keep the same camera and peer trajectories on both builds while letting
  // the application pace submissions. Count draws, not empty RAF callbacks.
  window.pacedIdle = async at => {
    await window.beginRoute([at, false])
    const position = camera.position.clone()
    const origin = hardwareTime()
    offset = clock - origin
    let previous = origin, callbacks = 0
    const times = []
    try {
      do {
        const now = await new Promise(done => raf(() => done(hardwareTime())))
        const before = draws
        frame(now - previous)
        previous = now
        if (now - origin < 1400) {
          targets.clear()
          continue
        }
        if (document.hidden || gl.isContextLost() || draws - before > 1) throw Error('Invalid frame at ' + at)
        if (before !== draws) times.push(now)
        callbacks++
      } while (previous - origin < 5750)
      drain()
      const elapsed = times.at(-1) - times[0]
      const main = [...targets.values()].reduce((a, b) => a + b, 0)
      const travel = position.distanceTo(camera.position)
      if (elapsed < 4000 || times.length < 10 || !main || travel > 1e-5 || gl.getError())
        throw Error('Invalid paced sample at ' + at)
      const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
      const quantile = p => intervals[Math.ceil(p * intervals.length) - 1]
      return {
        at, travel, peers: peers.length, elapsed, frames: times.length, callbacks,
        fps: 1000 * intervals.length / elapsed, p95Ms: quantile(.95), p99Ms: quantile(.99),
        slowFrames: intervals.filter(dt => dt > 34).length, main, mainHz: 1000 * main / elapsed,
        targets: Object.fromEntries(targets),
      }
    } finally {
      offset = undefined
    }
  }
  window.beginRoute = async ([at, walk, schedule]) => {
    if (schedule) intervals = schedule
    game.stand(site(at))
    frame()
    if (optic) {
      const match = photo.walker.match
      for (let i = 0; i < 80; i++) frame()
      if (!match.scope) match.action('alternate')
      if (match.spec.key !== optic || match.scope !== 1) throw Error('Optic not engaged')
    }
    positionPeers()
    if (walk) key('keydown')
    // Quality comparisons require one stable sample count, including
    // after the 16 + 32 frame MSAA decision. The balanced room test
    // includes the transition and starts closer to the spawn.
    const warmup = !step ? 36 : solo || graphics === 'quality' ? 64 : 24
    await advance(warmup)
    targets.clear()
    trees?.begin()
    if (auditViews) {
      lakeCamera = campusScene.getObjectByName('campus-water')?.camera
      if (!lakeCamera) throw Error('Missing lake reflector')
      views = { main: view(), lake: view(), window: view(), other: counts() }
      if (schedule) {
        views.main.timeline = Array(60).fill(null)
        views.lake.timeline = Array(60).fill(null)
      }
    }
    const start = camera.position.clone()
    const facing = camera.quaternion.clone()
    // Drive the same full-speed turn in both tabs without depending on
    // the host cursor or permission to acquire the browser pointer lock.
    if (turning) key('keydown', 'ArrowRight')
    const samples = []
    if (intervals) replayIndex = 0
    // Read back only on a separate verification run. A capture includes
    // the final compose, even when the environment itself was reused.
    window.captureLayer = action => {
      if (action === 8) for (let i = 0; i < action; i++) frame()
      if (action === 'reverse') {
        key('keyup', 'ArrowRight')
        key('keydown', 'ArrowLeft')
      }
      if (action === 'release') {
        key('keyup')
        key('keyup', 'ArrowRight')
        key('keyup', 'ArrowLeft')
      }
      draws = ground = 0
      frame()
      if (draws !== 1 || gl.isContextLost() || gl.getError()) throw Error('No field frame at ' + at)
      return { ground, png: canvas.toDataURL(), pose: [...camera.position.toArray(), ...camera.quaternion.toArray()],
        target: target && [target.width, target.height, target.samples || 1],
        targets: Object.fromEntries(targets) }
    }
    window.batch = async () => {
      if (omitCaster && photo.caster?.root) throw Error('Unexpected player caster')
      draws = ground = 0
      const elapsed = await advance(15)
      if (gl.isContextLost() || gl.getError() || draws !== 15) throw Error('Expected 15 draws at ' + at + ', got ' + draws)
      samples.push({ elapsed, ground, draws })
    }
    window.finishRoute = () => {
      if (walk) key('keyup')
      if (turning) key('keyup', 'ArrowRight')
      const angle = facing.angleTo(camera.quaternion)
      const travelled = start.distanceTo(camera.position)
      if (turning && angle < (step ? 0.8 : 1.5)) throw Error('Camera did not turn at ' + at)
      if (walk ? travelled < .1 : travelled > 1e-5) throw Error('Invalid camera at ' + at)
      const total = key => samples.reduce((sum, s) => sum + s[key], 0)
      if (optic && photo.walker.match.scope !== 1) throw Error('Optic dropped')
      const measured = views
      views = undefined
      return { at, walk, turning, angle, optic, peers: peers.length, draws: total('draws'), ground: total('ground'),
        ...(trees && { trees: trees.end() }),
        ...(measured && { views: measured }),
        ...(step && { step, groupSize, intervals, targets: Object.fromEntries(targets) }),
        travelled, elapsed: total('elapsed'), frameMs: total('elapsed') / total('draws'), samples }
    }
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    ...(process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : []),
    ...(pacedIdle ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  ],
})
const entries = []
try {
  for (const build of ['baseline', 'candidate']) {
    const root = build === 'candidate' && !isolateTrees && !auditAA ? current : resolve(process.argv[2])
    const server = await createServer({ root, base: '/', cacheDir: 'node_modules/.vite-crowd-' + build,
      // Only the reference server disables the moving target. Do not
      // change the game, the loaded scene or any files on disk.
      plugins: auditAA && build === 'baseline' ? [{
        name: 'native-campus-reference', enforce: 'pre',
        transform(source, id) {
          if (!id.endsWith('/src/real3d/daylight.ts')) return
          const gate = 'const allowed = enabled && uniforms.hdr.value'
          if (source.split(gate).length !== 2) throw Error('Cannot isolate the motion pass')
          return source.replace(gate, gate + ' && !uniforms.street.value')
        },
      }] : [],
      server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null } })
    const viewport = retina ? { width: 1512, height: 920 } : { width: 1920, height: 1080 }
    const page = await browser.newPage({ viewport, deviceScaleFactor: retina ? 2 : 1, locale: 'zh-CN', serviceWorkers: 'block' })
    const profile = build === 'candidate' || sameProfile ? mode : 'quality'
    entries.push({ build, profile, server, page })
    await server.listen()
    await page.route('**/__crowd', route => route.fulfill({ contentType: 'text/html',
      body: '<!doctype html><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>' }))
    await page.goto(new URL('/__crowd', server.resolvedUrls.local[0]).href)
    await page.evaluate(setup, { graphics: profile, solo, turning, optic, step, omitCaster, auditTrees, auditViews, intervals,
      treeColour: isolateTrees ? build === 'baseline' : undefined })
  }
  const names = cadence ? ['映清湖'] : ['阅新广场', '学府路南门', '映清湖']
  if (step && !solo && !cadence) names.push('一号教学楼')
  if (auditSun) {
    for (const at of names) {
      let reference
      for (const { build, profile, page } of entries) {
        const result = await page.evaluate(name => window.auditSun(name), at)
        if (reference && Math.abs(reference.walk.metres - result.walk.metres) > .0001)
          throw Error('Unequal sun audit routes at ' + at)
        reference = result
        console.log(JSON.stringify({ build, profile, ...result }))
      }
    }
  }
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
  if (auditMotion) {
    const { compareMotion, edgeAverages } = await import('./audit-motion.mjs')
    const frames = []
    for (const at of names) {
      const result = await compareMotion(entries.map(e => e.page), at, turnBack, auditAA)
      if (auditAA) frames.push(...result.frames)
      console.log(JSON.stringify({ at, profile: mode, step, intervals, turning, turnBack, solo, ...result }))
    }
    if (auditAA) console.log(JSON.stringify({ profile: mode, step, retina, total: edgeAverages(frames) }))
  }
  const rounds = schedules?.length ?? (pacedIdle ? 4 : 2)
  for (let round = 0; !sequence && !auditSun && !auditMotion && round < rounds; round++) {
    const order = (round + Number(reverse)) % 2 ? entries.slice().reverse() : entries
    if (pacedIdle) {
      for (const at of round % 2 ? names.slice().reverse() : names) {
        for (const { build, profile, page } of order) {
          await page.bringToFront()
          const result = await page.evaluate(name => window.pacedIdle(name), at)
          console.log(JSON.stringify({ build, profile, round, pacedIdle, ...result }))
        }
      }
      continue
    }
    for (const name of names) {
      for (const { page } of order) await page.evaluate(input => window.beginRoute(input), [name, moving, schedules?.[round]])
      for (let k = 0; k < 4; k++)
        for (const { page } of k % 2 ? order.slice().reverse() : order)
          await page.evaluate(() => window.batch())
      let distance, angle, sampling, treeRoute, timeline
      for (const { build, profile, page } of order) {
        const result = await page.evaluate(() => window.finishRoute())
        if (cadence) {
          const { main, lake } = result.views
          for (const v of [main,lake]) {
            if (v.timeline.filter(Boolean).length !== v.captures) throw Error('Missing camera submissions')
          }
          if (timeline) {
            const frame = main.timeline.findIndex((v,i) => JSON.stringify(v) !== JSON.stringify(timeline[i]))
            if (frame >= 0) throw Error('Main draw changed in cadence ' + (round+1) + ', frame ' + (frame+1))
          }
          timeline = main.timeline
        }
        if (isolateTrees) {
          const signature = JSON.stringify([result.trees.attempts, result.ground, result.targets])
          treeRoute ??= signature
          if (signature !== treeRoute) throw Error('Unequal tree or campus passes at ' + name)
        }
        // A speed or balanced route can contain both native and padded
        // captures. Count only the main eye, even with a mirror on a reused frame.
        if (step && (!moving || profile !== 'quality')) {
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
