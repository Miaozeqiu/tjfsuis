// Local WebGL fixture. Keep Vite's normal texture and clip loaders, without
// needing to compile or render the entire campus for every attachment.
import * as T from 'three'
import { loadProjectRig, projectURL } from '../src/real3d/kit/projectRig'
import { projectAudio } from '../src/real3d/kit/projectAudio'
import { weapons } from '../src/real3d/arsenal'
import { gearSlots, Strafe } from '../src/real3d/strafe'

export async function start() {
  const view = await loadProjectRig(projectURL)
  const player = new Strafe(() => 0.2)
  const controller = new AbortController()
  const camera = new T.PerspectiveCamera(52, 1.6, 0.3, 180)
  const scene = new T.Scene()
  const env = new T.HemisphereLight(0xfff8ed, 0xa8beed, 2.6)
  const sun = new T.DirectionalLight(0xfff5de, 3.3)
  sun.position.set(-2, 4, 1)
  scene.background = new T.Color(0x596e86)
  scene.add(view.scene, sun, env)
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(800, 500)
  renderer.toneMapping = T.ACESFilmicToneMapping
  document.body.style.margin = 0
  document.body.append(renderer.domElement)
  let sounds = 0, lastSound, lastPan
  const audio = projectAudio((buffer, level, rate, pan) => {
    if (!buffer?.duration) throw Error('Silent bank')
    lastSound = buffer
    lastPan = pan
    sounds++
  })
  // An opponent can shoot before our local equipment has finished loading.
  // Check the standalone spatial reports, including the two standard guns.
  await audio.prepareReports()
  for (const w of weapons) {
    const before = sounds
    audio.report(w.id, -.7, .3)
    if (w.slot === 2) {
      if (sounds !== before) throw Error('Melee used a gunshot ' + w.key)
      continue
    }
    if (sounds !== before + 1 || lastPan !== -.7 || !lastSound.getChannelData(0).some(v => Math.abs(v) > .001))
      throw Error('Missing remote report ' + w.key)
    if (w.key.endsWith('_silencer')) {
      const muffled = lastSound
      audio.report(w.id, .7, .3, true)
      if (sounds !== before + 2 || lastPan !== .7 || lastSound === muffled)
        throw Error('Missing unsuppressed report ' + w.key)
    }
  }
  await audio.prepare()
  audio.bind(view.clipName)
  let item
  function render() {
    view.draw(player, camera, 1.6)
    renderer.render(scene, camera)
    if (renderer.getContext().getError()) throw Error('WebGL')
    view.scene.traverse((n) => {
      if (n.matrixWorld.elements.some((x) => !Number.isFinite(x))) throw Error(n.name + ' pose')
    })
    audio.update(player)
  }
  // These patches are wholly on the stock, scope housing and eyepiece
  // in the fixed idle frame. A reversed MRO swizzle used to give greens
  // of roughly 10, 34 and 0 respectively with these lights.
  function checkFinish() {
    const gl = renderer.getContext()
    const pixels = new Uint8Array(16 * 13 * 4)
    for (const [name, x, y, threshold] of [
      ['stock', 543, 398, 44], ['scope', 548, 257, 61], ['lens', 574, 267, 10],
    ]) {
      gl.readPixels(x, 500 - y - 13, 16, 13, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let green = 0
      for (let i = 1; i < pixels.length; i += 4) green += pixels[i]
      if (green / (16 * 13) < threshold) throw Error('Crushed AWP ' + name)
    }
  }
  function verifyActions(w) {
    const step = (n, dt = 0.01) => {
      const shots = []
      for (let i = 0; i < n; i++) {
        player.advance(dt)
        if (player.shot && !player.shot.dry)
          shots.push({ i, alternate: player.shot.alternate, variant: player.variant })
      }
      return shots
    }
    const tap = (alt = false) => {
      player.trigger(true, alt)
      player.trigger(false)
      return step(1)
    }
    if (w.charge) {
      if (!player.cooldownLeft || player.magazine.rounds !== 0) throw Error('Missing recharge')
      if (w.slot === 3) {
        step(300)
        if (player.throwable) throw Error('No automatic return')
        player.drawEquipped(gearSlots[3])
        step(200)
        if (tap().length || player.playing === 'prime') throw Error('Reused grenade')
        player.refillAll()
        player.trigger(true, true)
        if (step(300).length || player.playing !== 'prime') throw Error('Released early')
        player.trigger(false)
        const shots = step(300)
        if (shots.length !== 1 || !shots[0].alternate) throw Error('Bad underhand release')
        player.item = gearSlots[3]
      } else if (tap().length) throw Error('Reused stun gun')
      player.refillAll()
      return
    }
    if (w.slot === 2) {
      step(150)
      tap(true)
      if (!player.swing?.heavy) throw Error('No heavy attack')
      return
    }
    if (w.scope) {
      for (const angle of [...w.scope, 90]) {
        player.action('alternate')
        if (Math.abs(player.zoom * 90 - angle) > 0.001) throw Error('Optic magnification')
        for (const aspect of [1.6, 874 / 402, 390 / 844]) {
          const rifle = w.group === 'rifle' && !!player.scope
          view.draw(player, camera, aspect, +rifle)
          if (view.scene.visible !== (!player.scope || rifle)) throw Error('Wrong sight visibility')
          const a = view.aperture
          if (rifle) {
            const expected = new T.Vector4(.5, .5, .32 * Math.min(1, aspect), 1)
            if (!(a.clone().sub(expected).length() < .0001)) throw Error('Off-centre eyepiece')
          } else if (a.w) throw Error('Stale rifle aperture')
        }
      }
      player.action('alternate')
      player.action('inspect')
      if (player.scope !== 0) throw Error('Optics stuck')
      player.action('reload')
      step(50)
      if (w.bolt) {
        player.action('alternate')
        if (tap().length !== 1 || player.scope) throw Error('Missing unscoped firing pose')
        const fx = view.effects
        const shells = fx.scene.getObjectsByProperty('name', 'spent-casing')
        const depth = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
        depth.needsUpdate = true
        const sample = (time, count) => {
          if (time) player.advance(time - player.seconds)
          view.draw(player, camera, 1.6)
          fx.step(player, camera, time * 1000, !player.scope, renderer, depth)
          if (!view.scene.visible || shells.filter(s => s.visible).length !== count)
            throw Error('Wrong bolt or casing visibility at ' + time)
        }
        try {
          const ejectAt = w.key === 'awp' ? 21 / 30 : 24 / 30
          sample(0, 0)
          sample(ejectAt - 0.001, 0)
          sample(ejectAt, 1)
          sample(ejectAt + 0.15, 0)
          player.advance(w.interval - player.seconds)
          view.draw(player, camera, 1.6)
          if (player.scope !== 1 || view.scene.visible) throw Error('Missing restored sight')
        } finally {
          fx.clear()
          depth.dispose()
        }
      }
      if (w.group === 'rifle') {
        player.trigger(true)
        step(2)
        player.action('alternate')
        if (!player.scope) throw Error('Cannot raise rifle during automatic fire')
        step(12)
        player.action('alternate')
        if (player.scope) throw Error('Cannot lower rifle during automatic fire')
        player.trigger(false)
        step(30)
      }
    }
    if (w.burst) {
      player.action('alternate')
      player.trigger(true)
      const shots = step(120)
      player.trigger(false)
      if (
        shots.length !== 3 ||
        player.magazine.rounds !== w.capacity - 3 ||
        Math.abs(shots[2].i - shots[0].i - w.burst * 200) > 1
      )
        throw Error('Wrong three-round cadence ' + JSON.stringify(shots))
      player.action('alternate')
    }
    if (w.shell) {
      player.magazine.rounds = 0
      player.action('reload')
      step(Math.ceil(w.reloadAt[0] * 100) + 2)
      if (player.magazine.rounds !== 1 || tap().length !== 1 || player.magazine.rounds !== 0)
        throw Error('Shell interruption')
    }
    if (w.altInterval) {
      const shot = tap(true)[0]
      if (!shot?.alternate || shot.variant !== 1) throw Error('Incorrect fast shot')
    }
    if (w.key === 'elite') {
      const hand = []
      for (let i = 0; i < w.capacity; i++) {
        hand.push(tap()[0]?.variant)
        step(20)
      }
      if (!hand.every((v, i) => v === (i % 2) + (i >= w.capacity - 2 ? 2 : 0)))
        throw Error('Hand order ' + hand.join(','))
    }
    if (w.key.endsWith('_silencer')) {
      for (const bare of [true, false]) {
        player.action('alternate')
        if (player.playing !== 'silence') throw Error('No suppressor take')
        if (tap().length) throw Error('Fired while detaching')
        step(500)
        if (player.unsilenced.has(w.id) !== bare) throw Error('Silencer did not toggle')
      }
    }
  }
  async function check(id, pictures = false) {
    const w = weapons[id],
      key = gearSlots[w.slot]
    const layer = await view.prepareWeapon(id, controller.signal)
    const sound = await audio.prepareWeapon(id, controller.signal)
    item = layer.apply()
    sound()
    player.equip(id, item.profile)
    player.tracks.set(key, item.timing)
    player.variants.set(key, item.variants)
    player.refillAll()
    player.drawEquipped(key)
    const before = sounds
    render()
    for (let i = 0; i < 60; i++) player.advance(0.05)
    render()
    if (w.key === 'awp') checkFinish()
    if (w.slot === 2 ? !player.melee : !player.magazine) throw Error('No attack')
    if (!player.canInspect) throw Error('No inspection')
    const still = pictures ? renderer.domElement.toDataURL('image/jpeg', 0.94) : null
    player.holdInspect(true)
    if (player.playing !== 'inspect') throw Error('No inspect')
    for (let i = 0; i < 22; i++) {
      player.advance(0.05)
      if (!(i % 5)) render()
    }
    render()
    const inspect = pictures ? renderer.domElement.toDataURL('image/jpeg', 0.94) : null
    player.holdInspect(false)
    player.action('reload')
    player.holdInspect(true)
    player.advance(0.045)
    render()
    player.holdInspect(false)
    if (w.altInterval) {
      player.trigger(true)
      for (let i = 0; i < 7; i++) player.advance(0.02)
      if (player.playing !== 'cock' || player.magazine.rounds !== w.capacity) throw Error('Missing hammer')
      render()
      player.trigger(false)
      player.advance(0.02)
      if (player.shot || player.magazine.rounds !== w.capacity) throw Error('Early release fired')
    }
    player.trigger(true)
    if (!w.altInterval) player.trigger(false)
    let fired = false
    for (let i = 0; i < 55; i++) {
      player.advance(0.025)
      if (player.swing || (player.shot && !player.shot.dry)) {
        fired = true
        break
      }
    }
    render()
    if (!fired) throw Error('No shot')
    player.trigger(false)
    const action = pictures ? renderer.domElement.toDataURL('image/jpeg', 0.94) : null
    if (w.slot < 2 && !w.charge) {
      player.action('reload')
      for (let i = 0; i < 150; i++) player.advance(0.095)
      if (player.magazine?.rounds !== w.capacity) throw Error('No reload ' + player.magazine?.rounds)
    }
    verifyActions(w)
    for (const { motion, variant, duration } of item.choices) {
      player.item = key
      player.play(motion, variant)
      player.seconds = duration * 0.45
      if (!view.clipName(player)) throw Error('Unbound ' + motion + ' #' + variant)
      if (motion === 'silence' || motion === 'throw' || motion === 'reload') render()
    }
    return {
      item: w.key,
      clips: item.choices.length,
      sounds: sounds - before,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      still,
      inspect,
      action,
    }
  }
  return {
    check,
    player,
    view,
    render,
    renderer,
    dispose() {
      view.dispose()
      audio.dispose()
      renderer.dispose()
    },
  }
}
