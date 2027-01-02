<script setup lang="ts">
import { useRouter } from 'vue-router'
import { campusFor } from '../campus/access'
import { campusAsset, realVisit } from '../real3d/mobile'
import { assetUrl } from '../assetUrl'
import { computed, defineAsyncComponent, nextTick, watch, shallowRef, onMounted, onBeforeUnmount, reactive, ref, useTemplateRef } from 'vue'
import { mapLandmark, prepareLettering } from '../binhai3d/lettering'
import TourModes from '../binhai3d/TourModes.vue'
import TourMenu, { type MenuAction } from '../binhai3d/TourMenu.vue'
import { wheelPreference, type WheelJump } from '../binhai3d/wheelJump'
import { freeView, usePointerLock } from '../binhai3d/mouseLook'
import CampusGlyph from '../campus/CampusGlyph.vue'
import { Room, roomState, endpoint } from '../online/session'
import { roomPattern, skins } from '../online/protocol'
import { preparePlayers, primePlayers, type BindRoom } from '../online/play'
import RoomPanel from '../online/RoomPanel.vue'
import LiveHud from '../online/LiveHud.vue'
import MatchHud from '../real3d/MatchHud.vue'
import TacticalHud from '../real3d/TacticalHud.vue'
import campusClock from '../binhai3d/campusClock.svg?inline'
import type MapDialog from '../binhai3d/CampusMap.vue'
import { prepareCampus, start, type State, type CampusPlan } from '../binhai3d/tour'
import type { Friend } from '../binhai3d/plush'
import { renderProfile, type RenderProfile } from '../real3d/renderPolicy'
import { pixelName, resolvePlace } from '../campus/views'
import { places as binhaiPlaces, type View } from '../binhai3d/routes'

const router = useRouter()
const params = new URLSearchParams(location.search)
const real = params.get('scene') === 'real'
const entry = params.get('mode')
const initialKit = entry === 'cs2' || entry === 'cod' ? entry : undefined
const campusIcon = real ? assetUrl('/tower.svg') : campusClock
const mapKey = campusFor(params.get('map'))
const machang = mapKey === 'machangdao'
const campusName = machang ? '马场道校区' : '滨海校区'
const visit = real ? realVisit(mapKey, params.get('quality') === 'lite') : undefined
const photoCover = real ? campusAsset(machang ? 'M36.jpg' : 'B05.png', visit?.budget) : undefined
const interrupted = ref(!!visit?.blocked)
let places = binhaiPlaces
const tour = useTemplateRef('tour'),
  canvas = useTemplateRef('canvas'),
  mini = useTemplateRef('map')
const state = reactive<State>({
  pins: [],
  walking: false,
  driving: false,
  speed: 0,
  braking: false,
  paused: false,
  label: machang ? '钟楼' : '主楼',
  angle: 0,
  route: '',
  progress: 0,
  auto: false,
  overview: false,
})
const actor = computed(() => state.avatar ?? params.get('actor') ?? undefined)
// Keep jump preferences local to first-person practice. Private browsing
// can disable storage; the switches still work for the current visit.
if (real) {
  if (!machang && !visit?.budget) state.graphics = 'balanced'
  try {
    state.manualHop = localStorage.getItem('campus.cs2.manualHop') === '1'
    state.wheelJump = wheelPreference(localStorage.getItem('campus.cs2.wheelJump'))
    if (state.graphics) state.graphics = renderProfile(localStorage.getItem('campus.real.graphics'))
  } catch { /* Use defaults */ }
}
function changeWheelJump(mode: WheelJump) {
  state.wheelJump = mode
  try {
    localStorage.setItem('campus.cs2.wheelJump', mode)
  } catch { /* Session only */ }
}
function changeGraphics(profile: RenderProfile) {
  state.graphics = profile
  try {
    localStorage.setItem('campus.real.graphics', profile)
  } catch { /* Session only */ }
}
const destination = computed(() => ({
  path: '/game/3d',
  query: {
    map: machang ? 'binhai' : 'machangdao',
    at: '校车站',
    mode: state.cs2 ? 'cs2' : state.tactical ? 'cod' : machang && !real ? undefined : 'walk',
    actor: actor.value,
    scene: real ? 'real' : params.get('scene') === 'autumn' ? 'autumn' : undefined,
    quality: visit?.budget?.lite ? 'lite' : undefined,
  },
}))
const returnToMap = computed(() => ({
  path: '/game',
  query: {
    map: mapKey,
    at: state.overview ? undefined : machang ? state.label : pixelName(state.label),
  },
}))
const menuPage = ref<'menu' | 'help' | 'online' | null>(null)
const hud = reactive(roomState())
const multiplayer = !machang && !!endpoint()
const invite = ref(multiplayer ? (params.get('room') || '').toUpperCase() : '')
const joining = ref(false)
const online = ref(false)
const spectating = computed(() => online.value && real && (!hud.hp || hud.phase === 2))
let room: Room | undefined
let binding: BindRoom | undefined
let queue: { target: string; bots: number } | undefined
const ModelDock = defineAsyncComponent(() => import('../real3d/ModelDock.vue'))
const WeaponLibrary = defineAsyncComponent(() => import('../real3d/WeaponLibrary.vue'))
const browsing = ref<'held' | 'utility'>()
const desk = shallowRef<ReturnType<ReturnType<typeof start>['personalModels']>>()
const dropped = shallowRef<File>()
const choosing = ref(false)
const atGym = computed(() => real && !machang && !online.value && state.label === '网球馆' && !state.driving)
const showAction = computed(() => state.route || state.shuttle || state.grabbing || state.overview || atGym.value)
const CampusMap = shallowRef<typeof MapDialog>()
const mapFailed = ref(false)
const progress = ref(0)
const drawer = shallowRef<CampusPlan | null>(null),
  loading = ref(true),
  failed = ref(false)
const roaming = computed(() => (!real || !!state.tactical) && !loading.value && !failed.value && !state.paused && freeView(state))
// Passing the shuttle stop or following a route must not let the mouse escape.
const pointer = usePointerLock(canvas, roaming, () => { menuPage.value = 'menu' })
// A document-start gesture listener can run before any of our input handlers.
// Keep the entire playing surface, including its HUD, above ordinary page
// overlays. A manual popover doesn't trap focus, request fullscreen or consume Esc.
if (real) watch(() => !!state.cs2 && roaming.value &&
  (pointer.locked.value || window.matchMedia('(any-pointer: fine)').matches), (playing, _, onCleanup) => {
  const surface = tour.value
  if (!playing || !surface?.showPopover) return
  const restore = () => surface.removeAttribute('popover')
  surface.popover = 'manual'
  try {
    surface.showPopover()
    if (surface.matches(':popover-open')) onCleanup(restore)
    else restore()
  } catch {
    // Embedded browsers may deny the request. Never leave the game hidden.
    restore()
  }
}, { flush: 'post' })
if (real) watch(() => state.tactical, active => {
  if (!active) pointer.forget()
})
const joystick = ref([0, 0])
let game: ReturnType<typeof start> | undefined
let boot = 0
const sceneRequests = new AbortController()
if (real && !machang && !visit?.budget) {
  // The pause menu gives the driver a head start without competing with
  // active play. A room invitation can skip the pause menu altogether.
  watch(menuPage, page => {
    if (multiplayer && game && (page === 'online' || (page === 'menu' && state.cs2))) primePlayers(game.prepareMatch)
  })
}
if (visit?.budget) {
  watch([loading, failed, () => state.tactical && !state.weapon], ([busy, error, waiting]) => {
    if (error) visit.clear()
    else if (busy || waiting) visit.begin()
    else visit.stable()
  })
}
const pressed = reactive(new Map<number, string>())
let gripPointer: number | undefined, gripY = 0
function focusWalk() {
  // After choosing a mode the next spacebar press belongs to the
  // player. Let Tab move focus back to the toolbar in the usual way.
  if (real && state.walking && !state.paused) canvas.value?.focus({ preventScroll: true })
}
// A map opened from the pause menu returns there on cancel. Keep the
// simulation suspended across the transition between the two dialogs.
watch(() => !!menuPage.value || choosing.value || !!drawer.value || !!desk.value || !!browsing.value, (paused) => {
  state.paused = paused
  if (paused) {
    game?.release()
    pressed.clear()
    joystick.value = [0, 0]
    gripPointer = undefined
  } else nextTick(focusWalk)
})
const pedals = [
  { key: 'left', label: '左转', icon: 'M2 12 14 2v7h3a11 11 0 0 1 11 11v7h-6v-7a5 5 0 0 0-5-5h-3v7Z' },
  { key: 'right', label: '右转', icon: 'M28 12 16 2v7h-3A11 11 0 0 0 2 20v7h6v-7a5 5 0 0 1 5-5h3v7Z' },
  { key: 'brake', label: '刹车', icon: 'M10 2h10l8 8v10l-8 8H10l-8-8V10Zm3 5v11h4V7Zm0 13v4h4v-4Z' },
  { key: 'back', label: '倒车', icon: 'M3 14h7V4h10v10h7L15 28Zm9-7v3h6V7Z' },
  { key: 'go', label: '前进', icon: 'M15 2 3 16h8v7h8v-7h8ZM11 25h8v3h-8Z' },
]
function press(e: PointerEvent, action: string) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  pressed.set(e.pointerId, action)
  game?.pedal(action, true)
}
function lift(e: PointerEvent) {
  const action = pressed.get(e.pointerId)
  if (action) {
    pressed.delete(e.pointerId)
    if (![...pressed.values()].includes(action)) game?.pedal(action, false)
  }
}
async function open() {
  if (!game) return
  drawer.value = game.plan()
  if (CampusMap.value) return
  mapFailed.value = false
  try {
    CampusMap.value = (await import('../binhai3d/CampusMap.vue')).default
  } catch {
    mapFailed.value = true
  }
}
function go(p: View, action: 'see' | 'stand' | 'navigate' | 'drive') {
  if (online.value || joining.value) return
  drawer.value = null
  menuPage.value = null
  game?.[action](p)
}
function mode(target: 'drive' | 'walk' | 'cod' | 'cs2' | 'see') {
  if (!game || state.avatar || online.value) return
  if (target === 'drive' && state.driving) return
  pressed.clear()
  if (target === 'drive') {
    game.drive()
  } else if (target === 'walk' || target === 'cod' || target === 'cs2') {
    if (state.driving) game.dismount()
    else if (!state.walking) {
      // Aerial presets change the orbit target and its height. On foot,
      // restore the original arrival sight line for this destination.
      const current = game.current()
      game.stand(state.overview ? places[1] : (places.find((p) => p.name === current.name) ?? current))
    }
    game.tactical(target === 'walk' ? false : target)
    nextTick(focusWalk)
  } else if (state.driving || state.walking || state.overview) {
    game.see(places.find((p) => p.name === state.label) ?? game.current())
  }
}
function disconnect() {
  const current = room
  room = binding = queue = undefined
  current?.close()
  if (online.value) game?.setRoom()
  online.value = joining.value = false
}
function leaveRoom() {
  disconnect()
  invite.value = ''
  menuPage.value = null
  pointer.resumeWithMouse()
}
function connectionError(message: string) {
  disconnect()
  hud.error = message
  choosing.value = false
  drawer.value = null
  if (desk.value) closeModels()
  if (browsing.value) closeLibrary(false)
  menuPage.value = 'online'
}
function admit() {
  if (!room || !binding || queue === undefined || !joining.value) return
  if (real && (!state.cs2 || !state.weapon)) {
    if (state.gearFailed) connectionError('装备加载失败，请检查网络后重新加入。')
    return
  }
  const { target, bots } = queue
  queue = undefined
  room.open(target, skins.indexOf(state.avatar ?? 'nemo'), bots)
}
async function joinRoom(target: string, bots = 0) {
  if (!multiplayer || !game || online.value || joining.value) return
  hud.error = ''
  joining.value = true
  const current = room = new Room(real ? 'cs2' : 'party', hud)
  queue = { target, bots }
  if (real && !state.cs2) mode('cs2')
  try {
    const ready = await preparePlayers(current, game.prepareMatch)
    if (room !== current) return
    binding = ready
    admit()
  } catch {
    if (current === room) connectionError('联机资源加载失败，请检查网络后重试。')
  }
}
watch([() => state.weapon, () => state.gearFailed], admit)
watch(() => hud.status, status => {
  if (!room || !game) return
  if (status === 'error') return connectionError(hud.error)
  if (status !== 'connected' || online.value || !binding) return
  try {
    game.setRoom(binding)
    online.value = true
    joining.value = false
    menuPage.value = null
    pointer.resumeWithMouse()
  } catch (error) {
    console.error(error)
    connectionError('房间准备失败，请重新加入。')
  }
})
function roomMenu() {
  if (!multiplayer || joining.value || online.value) return
  hud.error = ''
  menuPage.value = 'online'
}
function switchScene() {
  const mode = state.overview ? 'overview' : state.walking ? 'walk' : state.driving ? 'drive' : 'orbit'
  router.push({
    path: '/game/3d',
    query: {
      map: mapKey,
      at: state.overview ? undefined : state.label,
      mode: real && !machang ? undefined : mode,
      actor: actor.value,
      scene: real ? undefined : 'real',
    },
  })
}
const retriedGear = ref<State['gearFailed']>()
if (real) watch(() => state.weapon, weapon => {
  if (weapon) retriedGear.value = undefined
})
function retryGear() {
  const failed = state.gearFailed
  if (!failed) return
  if (retriedGear.value !== failed) {
    // Retain the current camera, position and already loaded campus.
    retriedGear.value = failed
    mode(failed)
    return
  }
  // A failed module import can stay cached for the life of the document.
  const url = new URL(window.location.href)
  url.searchParams.set('at', state.label)
  url.searchParams.set('mode', failed)
  window.location.replace(url)
}
function stick(e: PointerEvent) {
  const t = e.currentTarget as HTMLElement
  if (e.type === 'pointerdown') t.setPointerCapture(e.pointerId)
  if (state.paused || !t.hasPointerCapture(e.pointerId)) return
  const b = t.getBoundingClientRect(),
    x = e.clientX - b.x - b.width / 2,
    y = e.clientY - b.y - b.height / 2
  const d = Math.max(state.avatar ? 43 : 29, Math.hypot(x, y))
  joystick.value = [(x * 28) / d, (y * 28) / d]
  game?.steer(x / d, y / d)
}
function stopStick() {
  joystick.value = [0, 0]
  game?.steer(0, 0)
}
watch(spectating, active => { if (active) stopStick() })
function startGrab(e: PointerEvent) {
  if (gripPointer !== undefined) return
  const button = e.currentTarget as HTMLButtonElement
  button.setPointerCapture(e.pointerId)
  gripPointer = e.pointerId
  gripY = e.clientY
  game?.grab(true)
}
function endGrab(e: PointerEvent) {
  if (e.pointerId !== gripPointer) return
  gripPointer = undefined
  const swipe = gripY - e.clientY
  if (e.type === 'pointerup' && swipe > 38) game?.toss(Math.min(1, .45 + swipe / 180))
  game?.grab(false)
}
function chooseFriend(kind: Friend) {
  game?.chooseFriend(kind)
  choosing.value = false
  menuPage.value = null
}
function openLibrary(category: 'held' | 'utility' = 'held') {
  if (!state.arsenal || drawer.value || desk.value || joining.value) return
  menuPage.value = null
  browsing.value = category
}
function closeLibrary(resume = true) {
  game?.cancelEquip()
  browsing.value = undefined
  if (resume) pointer.resumeWithMouse()
}
async function equip(id: number) {
  if (!game) throw Error('Unavailable')
  await game.equipWeapon(id)
  closeLibrary()
}
function openModels(file?: File) {
  if (drawer.value || desk.value || browsing.value) return
  const models = game?.personalModels()
  if (!models) return
  dropped.value = file
  desk.value = models
  menuPage.value = null
}
function closeModels() {
  desk.value?.finish()
  desk.value = dropped.value = undefined
}
function dropModel(e: DragEvent) {
  const file = e.dataTransfer?.files[0]
  if (file && state.cs2) openModels(file)
}
function menuAction(action: MenuAction) {
  if (!game) return
  if (action === 'online') return roomMenu()
  if (joining.value) {
    if (action !== 'menu' && action !== 'resume') return
    disconnect()
  }
  if (choosing.value) {
    choosing.value = false
    return
  }
  if (action === 'partners') {
    choosing.value = !!state.avatar
    return
  }
  if (action === 'menu' || action === 'help') {
    menuPage.value = action
    return
  }
  if (action === 'sound') return game.toggleSound()
  if (action === 'manualHop') {
    state.manualHop = !state.manualHop
    try {
      localStorage.setItem('campus.cs2.manualHop', state.manualHop ? '1' : '0')
    } catch { /* Session only */ }
    return
  }
  if (action === 'arsenal') return openLibrary()
  if (action === 'models') return openModels()
  if (action === 'map') return open()
  menuPage.value = null
  switch (action) {
    case 'resume':
      if (!real || state.tactical) pointer.resumeWithMouse()
      return
    case 'toggleRoute':
      state.auto = !state.auto
      return
    case 'endRoute': return game.stopRoute()
    case 'walk':
    case 'cod':
    case 'cs2':
    case 'see':
    case 'drive': return mode(action)
    case 'switch': return switchScene()
    case 'overview': return game.overview()
    case 'north': return game.faceNorth()
    case 'reset': return game.reset()
    case 'near': return game.zoom(0.78)
    case 'far': return game.zoom(1.28)
  }
}
function shortcut(e: KeyboardEvent) {
  if (e.isComposing || e.metaKey || e.altKey || e.ctrlKey || !game) return
  if (browsing.value) {
    if (!e.repeat && (e.key === 'Escape' || (e.code === 'KeyB' && !(e.target instanceof HTMLInputElement)))) {
      e.preventDefault()
      closeLibrary()
    }
    return
  }
  if (desk.value) {
    if (!e.repeat && (e.key === 'Escape' || e.code === 'KeyL')) {
      e.preventDefault()
      closeModels()
    }
    return
  }
  if (e.code === 'Escape' || e.key === 'Escape') {
    e.preventDefault()
    if (e.repeat) return
    if (choosing.value) choosing.value = false
    else if (drawer.value) drawer.value = null
    else if (menuPage.value === 'online') {
      if (joining.value) disconnect()
      menuPage.value = 'menu'
    } else menuPage.value = menuPage.value ? null : 'menu'
    return
  }
  if (e.repeat || e.target instanceof HTMLInputElement || menuPage.value === 'online') return
  if (multiplayer && e.code === 'KeyP' && !drawer.value && !choosing.value) {
    if (online.value) menuPage.value = 'menu'
    else roomMenu()
    return
  }
  if (state.avatar && !drawer.value && e.code === 'KeyB') return menuAction('partners')
  if (choosing.value) return
  if (e.code === 'KeyM') {
    if (drawer.value) drawer.value = null
    else open()
    return
  }
  if (drawer.value) return
  if (state.arsenal && e.code === 'KeyB') return openLibrary()
  if (state.arsenal && e.code === 'Digit4' && state.loadout?.[3] === undefined) return openLibrary('utility')
  if (state.cs2 && e.code === 'KeyL') return openModels()
  if ((state.avatar || real) && e.code === 'KeyH') {
    menuPage.value = menuPage.value === 'help' ? null : 'help'
    return
  }
  if (menuPage.value) return
  if (online.value && e.code !== 'KeyN') return
  if (e.code === 'KeyV') mode(state.walking ? 'see' : 'walk')
  if (state.tactical && e.code === 'KeyN') game.toggleSound()
  if (real && e.code === 'KeyT') mode(state.tactical ? 'walk' : 'cod')
  if (real && e.code === 'KeyY') mode(state.cs2 ? 'walk' : 'cs2')
  if (!state.tactical && e.code === 'KeyC') mode(state.driving ? 'walk' : 'drive')
  if (e.code === 'KeyE') {
    if (state.shuttle) router.push(destination.value)
    else if (atGym.value) game.visitGym()
  }
}
function stopScene() {
  disconnect()
  cancelAnimationFrame(boot)
  sceneRequests.abort()
  const running = game
  game = undefined
  running?.dispose()
}
function contextLost() {
  if (!real || failed.value || sceneRequests.signal.aborted) return
  interrupted.value = true
  failed.value = true
  loading.value = false
  stopScene()
}
function retryScene() {
  // Only an explicit tap navigates. Discard the old context and decoded
  // images before creating the new renderer, even if restoration failed.
  visit?.clear()
  const url = new URL(window.location.href)
  url.searchParams.set('quality', 'lite')
  if (state.walking) {
    url.searchParams.set('mode', state.cs2 ? 'cs2' : state.tactical ? 'cod' : 'walk')
    url.searchParams.set('at', state.label)
  }
  window.location.replace(url)
}
onMounted(() => {
  if (visit?.blocked) {
    failed.value = true
    loading.value = false
    return
  }
  visit?.begin()
  if (visit) window.addEventListener('pagehide', visit.clear)
  window.addEventListener('keydown', shortcut)
  boot = requestAnimationFrame(async () => {
    let prepared: Parameters<typeof start>[5]
    try {
      const [city, photo, vegetation] = await Promise.all([
        machang ? import('../machang3d').then((module) => module.city) : undefined,
        real
          ? import('../real3d').then((module) =>
              module.loadScene(machang, (value) => {
                progress.value = Math.max(progress.value, value)
              }, initialKit, sceneRequests, visit?.budget),
            )
          : undefined,
        !real
          ? import('../binhai3d/campusVegetation').then((module) => module.campusVegetation)
          : undefined,
        real ? undefined : prepareLettering(),
      ])
      if (!canvas.value || !mini.value || sceneRequests.signal.aborted) {
        photo?.dispose()
        return
      }
      prepared = photo
      const campus = photo?.budget
        ? await prepareCampus(city, photo, sceneRequests.signal, (value) => { progress.value = value })
        : undefined
      places = city?.places ?? photo?.places ?? binhaiPlaces
      game = start(canvas.value!, mini.value!, state, params.get('scene') !== 'autumn', city, photo, {
        place: resolvePlace(places, params.get('at'), mapKey),
        mode: params.get('mode'),
        preset: params.get('view'),
        actor: params.get('actor'),
      }, vegetation, campus)
      prepared = undefined
      if (game.ready) await game.ready
      if (roomPattern.test(invite.value) && !machang) roomMenu()
    } catch (err) {
      // A required asset failing also aborts its sibling requests. Only a
      // real unmount or the context-loss handler has already handled the UI.
      prepared?.dispose()
      if (!canvas.value || failed.value) return
      stopScene()
      failed.value = true
      console.error(err)
    }
    loading.value = false
  })
})
onBeforeUnmount(() => {
  if (visit) {
    window.removeEventListener('pagehide', visit.clear)
    visit.clear()
  }
  stopScene()
  window.removeEventListener('keydown', shortcut)
})
</script>

<template>
  <main
    ref="tour"
    class="tour"
    @dragover.prevent
    @drop.prevent="dropModel"
    :class="{
      real,
      cartoon: !real,
      tactical: state.tactical,
      strafe: state.cs2,
      driving: state.driving,
      overview: state.overview,
      paused: state.paused,
      roaming,
      'mouse-locked': pointer.locked.value,
      'mouse-blocked': pointer.blocked.value,
    }"
  >
    <canvas ref="canvas" @webglcontextlost="contextLost" class="viewport" tabindex="-1" :aria-label="campusName + '三维漫游'"></canvas>
    <div v-if="!real && roaming && pointer.blocked.value" class="mouse-notice panel" role="status">
      <span>鼠标未锁定，建议在独立浏览器中打开</span>
      <button @click="pointer.request">重试</button>
    </div>
    <template v-if="!failed">
    <button
      v-for="pin in state.pins"
      :key="pin.place.name"
      :style="{ left: pin.x + 'px', top: pin.y + 'px' }"
      class="pin"
      :class="{ landmark: mapLandmark(pin.place.name), gate: pin.place.name.endsWith('门') }"
      @click="go(pin.place, 'see')"
    >
      {{ pin.place.name }}
    </button>
    <div v-if="real" class="brand" aria-label="天外实景">
      <svg viewBox="0 0 48 44" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
        <path d="M14 12 17 5h3a5 5 0 0 1 8 0h3l3 7zM24 5a2.4 2.4 0 1 0 0 4.8A2.4 2.4 0 0 0 24 5Z" />
        <path d="M15 14h18v24h13v3H2v-3h13Zm3 3v8h2.6v-8Zm4.7 0v8h2.6v-8Zm4.7 0v8H30v-8ZM17 28v2h14v-2Zm4 10h6v-6h-6Z" />
        <path d="m2 21 6-5 5 4v16H3V21Zm3 2v4h2.2v-4Zm4 0v4h2v-4Zm-4 6v4h2.2v-4Zm4 0v4h2v-4Zm37-8h-1v15H35V20l5-4Zm-3 2h-2.2v4H43Zm-4 0h-2v4h2Zm4 6h-2.2v4H43Zm-4 0h-2v4h2Z" />
      </svg>
      <div>
        <small>天津外国语大学</small>
        <h1>{{ campusName }}</h1>
      </div>
    </div>
    <div class="quick panel">
      <TourModes v-if="real && !online" :state="state" real compact @select="menuAction" />
      <!-- A second finger can pause while the first holds the stick or a pedal. -->
      <button
        class="menu-toggle"
        aria-label="漫游菜单"
        aria-haspopup="dialog"
        aria-keyshortcuts="Escape"
        title="漫游菜单 (Esc)"
        @pointerdown.left="!$event.isPrimary && (menuPage = 'menu')"
        @click="menuPage = 'menu'"
      >
        <CampusGlyph name="menu" /><kbd>Esc</kbd>
      </button>
    </div>
    <LiveHud v-if="online" :real="real" :hud="hud" @menu="menuPage = 'menu'" />
    <WeaponLibrary v-if="browsing" :loadout="state.loadout!" :initial="browsing==='utility'?undefined:state.weaponId"
      :equip="equip" :online="online" @close="closeLibrary()" />
    <ModelDock v-if="desk"  :desk="desk" :initial="dropped" @close="closeModels" />
    <TourMenu
      v-if="(menuPage || choosing) && !drawer"
      :key="choosing ? 'friends' : 'menu'"
      :state="state"
      :campus-name="campusName"
      :map-key="mapKey"
      :return-to="returnToMap"
      :photo="photoCover"
      :at-gym="atGym"
      :choosing="choosing"
      :help="menuPage === 'help'"
      :multiplayer="multiplayer"
      :lobby="menuPage === 'online'"
      :online="online"
      @choose="chooseFriend"
      @graphics="changeGraphics"
      @wheel-jump="changeWheelJump"
      @action="menuAction"
    >
      <RoomPanel v-if="multiplayer" :hud="hud" :real="real" :busy="joining" :invite="invite" :online="online"
        @join="joinRoom" @cancel="disconnect" @leave="leaveRoom" />
    </TourMenu>
    <button class="mini panel" @click="open" title="打开校园平面图 (M)" aria-keyshortcuts="M" aria-label="打开校园平面图" v-show="!state.overview">
      <canvas ref="map" width="336" height="204"></canvas>
      <svg v-if="real" class="compass" viewBox="0 0 32 32" aria-hidden="true">
        <g :transform="'rotate(' + -state.angle + ' 16 16)'">
          <path d="M16 3 22 17 16 15 10 17Z" fill="#ff775b" />
          <path d="M16 29 22 17 16 15 10 17Z" fill="white" />
        </g>
      </svg>
      <span class="map-caption">
        <strong :title="state.label">{{ state.label }}</strong><kbd>M</kbd>
      </span>
    </button>
    <div
      v-if="state.walking && !spectating"
      class="stick"
      @pointerdown.prevent="stick"
      @pointermove.prevent="stick"
      @lostpointercapture="stopStick"
    >
      <span :style="{ transform: 'translate(' + joystick[0] + 'px,' + joystick[1] + 'px)' }"></span>
    </div>
    <div v-if="real && state.walking && !state.paused && (state.gearFailed || (state.tactical && !state.weapon))"
      class="kit-notice panel" role="status">
      <button v-if="state.gearFailed" @click="retryGear">
        武器加载失败，{{ retriedGear === state.gearFailed ? '刷新重试' : '重新加载' }}
      </button>
      <span v-else>正在载入装备…</span>
    </div>
    <component
      :is="state.cs2 ? MatchHud : TacticalHud"
      v-if="state.tactical && state.weapon && !state.paused && !spectating"
      :state="state"
      v-bind="state.cs2 && online ? { room: hud } : {}"
      :locked="pointer.locked.value"
      :blocked="pointer.blocked.value"
      @action="game?.footAction($event)"
      @trigger="(down: boolean, heavy?: boolean) => game?.trigger(down, 'touch', heavy)"
      @inspect="game?.holdInspect($event)"
      @jump="game?.holdJump($event)"
      @sound="game?.toggleSound()"
      @help="menuPage = 'help'"
      @models="openModels()"
      @arsenal="openLibrary()"
      @lock="pointer.request"
    />
    <button
      v-else-if="real && state.walking && !state.tactical && !state.paused"
      class="walk-jump panel"
      aria-label="跳跃"
      title="跳跃"
      :class="{ lifted: state.pace === 'jump' }"
      aria-keyshortcuts="Space"
      @pointerdown.left.prevent="game?.footAction('jump')"
      @click="!$event.detail && game?.footAction('jump')"
    >
      <CampusGlyph name="jump" />
    </button>
    <div v-if="state.avatar" class="tricks">
      <!-- The joystick can own the primary touch. Secondary fingers
           receive pointerdown but no click. Keep keyboard activation. -->
      <button
        class="panel strike"
        :class="{ striking: state.attack === 'punch' || state.attack === 'heavy' || state.charging }"
        aria-keyshortcuts="J"
        :title="state.holding ? '抛出手里的伙伴或物品' : '左键轻点挥拳，奔跑中出重拳'"
        @pointerdown.left.prevent="game?.attack('punch')"
        @click="!$event.detail && game?.attack('punch')"
      >
        {{ state.holding ? '抛出' : state.attack === 'heavy' || (state.sprinting && !state.airborne) ? '重拳' : '挥拳' }}
      </button>
      <button
        class="panel strike"
        :class="{ striking: state.attack === 'kick' || state.attack === 'dropkick' }"
        aria-keyshortcuts="K"
        title="踢腿，跳起来再踢可飞踢"
        @pointerdown.left.prevent="game?.attack('kick')"
        @click="!$event.detail && game?.attack('kick')"
      >
        {{ state.airborne || state.attack === 'dropkick' ? '飞踢' : '踢腿' }}
      </button>
      <button
        class="panel strike"
        :class="{ striking: state.attack === 'headbutt' }"
        aria-keyshortcuts="L"
        title="头槌，奔跑时翻滚"
        @pointerdown.left.prevent="game?.attack('headbutt')"
        @click="!$event.detail && game?.attack('headbutt')"
      >
        {{ state.sprinting && !state.airborne ? '翻滚' : '头槌' }}
      </button>
      <button
        class="panel"
        aria-keyshortcuts="F"
        @pointerdown.left.prevent="game?.trick('roll')"
        @click="!$event.detail && game?.trick('roll')"
      >
        翻滚
      </button>
      <button
        class="panel"
        aria-keyshortcuts="Space"
        @pointerdown.left.prevent="game?.trick('jump')"
        @click="!$event.detail && game?.trick('jump')"
      >
        跳跃
      </button>
      <button
        class="panel"
        aria-keyshortcuts="Q"
        @pointerdown.left.prevent="game?.trick('drop')"
        @click="!$event.detail && game?.trick('drop')"
      >
        松劲
      </button>
      <button
        class="panel grab"
        :class="{ caught: state.holding || state.anchored }"
        :aria-pressed="!!state.grabbing"
        aria-keyshortcuts="I"
        :title="state.anchored ? '松手放开立柱' : '长按抓取，松开放下。抓住后按右键或 J 抛出'"
        @pointerdown.left.prevent="startGrab"
        @pointerup="endGrab"
        @pointercancel="endGrab"
        @lostpointercapture="endGrab"
        @keydown.space.stop.prevent="game?.grab(true)"
        @keydown.enter.stop.prevent="game?.grab(true)"
        @keyup.space.stop.prevent="game?.grab(false)"
        @keyup.enter.stop.prevent="game?.grab(false)"
        @blur="game?.grab(false)"
      >
        抓取
      </button>
    </div>
    <template v-if="state.driving">
      <div class="meter panel" :class="{ braking: state.braking }">
        <div>
          <b>{{ state.braking ? 'Ⅱ' : state.speed < 0 ? 'R' : 'D' }}</b
          ><strong>{{ String(Math.abs(state.speed)).padStart(2, '0') }}</strong
          ><small>km/h</small>
        </div>
        <div class="ticks">
          <i v-for="n in 16" :key="n" :class="{ on: Math.abs(state.speed) > (n - 1) * 3.85 }"></i>
        </div>
      </div>
      <div class="pedals">
        <button
          v-for="control in pedals"
          :key="control.key"
          :class="[control.key, { pushed: [...pressed.values()].includes(control.key) }]"
          :aria-label="control.label"
          @pointerdown.prevent="press($event, control.key)"
          @pointerup="lift"
          @pointercancel="lift"
          @lostpointercapture="lift"
        >
          <svg
            viewBox="0 0 30 30"
            width="28"
            height="28"
            fill="currentColor"
            fill-rule="evenodd"
            aria-hidden="true"
          >
            <path :d="control.icon" />
          </svg>
        </button>
      </div>
    </template>
    <div
      v-if="showAction"
      class="dock panel"
      :class="{ overview: state.overview, navigating: state.route }"
    >
      <template v-if="state.route">
        <span class="route-info">
          <b
            >前往 {{ state.route }} <small>{{ state.progress }}%</small></b
          >
          <span class="turn"
            ><em>{{ state.nextTurn }}</em
            ><span v-if="state.street"> · {{ state.street }}</span></span
          >
          <span class="route-track" aria-hidden="true">
            <i :style="{ width: state.progress + '%' }"></i>
          </span>
        </span>
        <button class="route-toggle" @click="state.auto = !state.auto">
          {{ state.auto ? '暂停' : '继续' }}
        </button>
        <button @click="game?.stopRoute()">结束</button>
      </template>
      <template v-else>
        <div class="place">
          <strong>
            <CampusGlyph name="pin" />{{ state.label }}
          </strong>
          <RouterLink class="shuttle" v-if="state.shuttle" :to="destination">
            乘车去{{ machang ? '滨海' : '马场道' }} <kbd aria-hidden="true">E</kbd>
          </RouterLink>
          <button
            v-else-if="atGym"
            class="shuttle"
            @click="game?.visitGym()"
          >{{ state.inGym ? '回到西门' : '进入球馆' }}<kbd aria-hidden="true">E</kbd></button>
          <small v-else-if="state.anchored" class="greeting" role="status">抓住立柱 · 松手放开</small>
          <small v-else-if="state.holding" class="greeting" role="status">
            抓住{{ state.holding }} · <span v-if="state.charging">松开抛出</span>
            <template v-else><span class="keys-run">右键或 <kbd>J</kbd> 抛出</span><span class="stick-run">上滑抛出</span></template>
          </small>
          <small v-else-if="state.grabbing" class="greeting">{{ online ? '靠近其他玩家' : '靠近伙伴或物品' }} · 松手放开</small>
          <small v-else-if="state.overview">点选地标查看近景</small>
        </div>
        <button v-if="state.overview" class="choose" @click="open">
          选地点 <kbd>M</kbd>
        </button>
      </template>
    </div>
    <CampusMap
      v-if="drawer && CampusMap"
      :plan="drawer"
      :read-only="online"
      :cartoon="!real"
      :initial="state.route || state.label"
      :driving="state.driving"
      @close="drawer = null"
      @go="go"
    />
    <div v-else-if="drawer" class="loading" role="status">
      <strong>{{ mapFailed ? '地图加载失败，请检查网络后重试' : '正在打开平面地图…' }}</strong>
      <button v-if="mapFailed" @click="open">重试</button>
      <button @click="drawer = null">{{ menuPage ? '返回菜单' : '返回漫游' }}</button>
    </div>
    </template>
    <div class="loading" role="status" v-if="loading || failed">
      <template v-if="real && loading">
        <div
          class="arrival"
          :style="{
            backgroundImage: 'url(' + photoCover + ')',
          }"
        ></div>
        <div class="arrival-progress">
          <small>天津外国语大学 · 实景漫游</small>
          <h2>{{ campusName }}</h2>
          <progress aria-label="实景加载进度" :value="progress" max="1"></progress>
        </div>
      </template>
      <template v-else>
        <img :src="campusIcon" width="65" alt="" />
        <strong>{{
          interrupted ? '实景加载中断了，可以用轻量模式重试' :
            failed ? '无法打开 3D 视图，请检查网络或浏览器图形加速' : '正在进入' + campusName + '…'
        }}</strong>
        <div v-if="!real && loading" class="loading-track" aria-hidden="true"></div>
        <button v-if="failed && real" class="lighter" @click="retryScene">轻量重试</button>
        <button v-if="failed && real" @click="switchScene">进入猛兽派对</button>
        <RouterLink v-if="failed" :to="{ path: '/game', query: { map: mapKey } }">返回 2D 地图</RouterLink>
      </template>
    </div>
  </main>
</template>

<style scoped>
:global(html:has(.tour.strafe.roaming)) {
  overscroll-behavior-x: none;
}
.tour {
  --inset: 20px;
  --top: max(var(--inset), env(safe-area-inset-top));
  --bottom: max(var(--inset), env(safe-area-inset-bottom));
  --left: max(var(--inset), env(safe-area-inset-left));
  --right: max(var(--inset), env(safe-area-inset-right));
  position: fixed;
  inset: 0;
  isolation: isolate;
  font: 15px/1.5 var(--font-sans);
  user-select: none;
}
.tour[popover] {
  margin: 0;
  border: 0;
  padding: 0;
  width: auto;
  height: auto;
  overflow: visible;
}
.viewport {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}
.viewport:active {
  cursor: grabbing;
}
.panel {
  position: absolute;
  border: 0;
}
button, a {
  border: 0;
  background: none;
  text-decoration: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  -webkit-tap-highlight-color: transparent;
}
.quick {
  display: flex;
  align-items: center;
  top: var(--top);
  right: var(--right);
}
.menu-toggle {
  min-height: 42px;
  padding: 7px 10px;
  border-radius: inherit;
  gap: 6px;
}
.menu-toggle svg { width: 19px; }
.paused > :is(.panel, .brand, .tricks, .stick, .pedals, .pin, .live) { visibility: hidden; }
.pin {
  position: absolute;
  transform: translate(-50%, -92%);
  font-size: 12px;
  border-radius: 8px;
  padding: 4px 10px;
  white-space: nowrap;
}
.pin:after {
  content: '';
  width: 7px;
  height: 7px;
  background: inherit;
  position: absolute;
  bottom: -4px;
  transform: rotate(45deg);
}

small { display: block; font-size: 12px; }
.mini {
  left: var(--left);
  bottom: var(--bottom);
  width: 153px;
  display: block;
  overflow: hidden;
  padding: 5px;
}
.mini canvas {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 10px;
}
.map-caption {
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 4px 2px;
}
.map-caption strong {
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.map-caption kbd { margin-left: auto; }
.dock {
  display: flex;
  align-items: center;
  left: 50%;
  bottom: var(--bottom);
  transform: translateX(-50%);
  padding: 10px 12px 11px 15px;
  gap: 15px;
  white-space: nowrap;
  max-width: calc(100% - 2 * var(--inset));
}
.dock :is(button, .shuttle), .place strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  vertical-align: middle;
}
.dock :is(button, .shuttle) {
  padding: 10px 14px;
  border-radius: 10px;
}
.place { min-width: 0; }
.place strong { font-size: 17px; }
.place .shuttle { margin-left: 10px; }
.place small { margin-top: 2px; }
.route-info {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;
  line-height: 1.32;
}
.route-info b, .turn { overflow: hidden; text-overflow: ellipsis; }
.route-info b small { display: inline; font-variant-numeric: tabular-nums; }
.turn { font-size: 14px; }
.turn em { font-weight: 700; font-style: normal; }
.route-track { border-radius: 6px; overflow: hidden; }
.route-track i { display: block; height: 100%; border-radius: inherit; }
.loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  align-content: center;
  text-align: center;
  padding: 16px;
  z-index: 2;
  gap: 14px;
}
.tricks {
  position: absolute;
  display: grid;
  grid-template-columns: repeat(3, 1fr) auto;
  grid-template-rows: repeat(2, 1fr);
  gap: 5px;
  bottom: var(--bottom);
  left: 14px;
}
.tricks button {
  position: static;
  gap: 7px;
  min-height: 44px;
  padding: 10px;
  touch-action: none;
  font-weight: 800;
  user-select: none;
  -webkit-touch-callout: none;
}
.tricks .grab {
  grid-area: 1 / 4 / 3;
  flex-direction: column;
}
@media (max-width: 400px) {
  .tricks button { padding-inline: 8px; }
}
@media (max-width: 365px) {
  .tricks { left: 9px; gap: 4px; }
  .tricks button { padding-inline: 4px; min-width: 44px; }
  .tour:has(.tricks) .stick { right: 10px; width: 88px; height: 88px; }
}
@media (pointer: coarse) and (max-height: 530px) {
  .tricks { bottom: 18px; }
  .tricks button { padding-inline: 6px; min-width: 44px; }
  /* In landscape the hands occupy both lower corners. */
  .tour:has(.tricks) .dock { inset: 12px 78px auto auto; max-width: calc(100% - 90px); transform: none; }
}
.stick-run { display: none; }
@media (pointer: coarse) {
  .keys-run { display: none; }
  .stick-run { display: inline; }
}
.stick {
  position: absolute;
  right: 5vw;
  bottom: var(--bottom);
  touch-action: none;
  background: #182d3555;
  border: 2px solid #fff9;
  width: 100px;
  height: 100px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.stick span {
  background: #fffdf2e0;
  border-radius: 50%;
  width: 39px;
  height: 39px;
}
@media (pointer: fine) {
  .stick {
    display: none;
  }
}

.meter {
  right: var(--right);
  bottom: var(--bottom);
  padding: 10px 16px 13px;
  min-width: 140px;
  pointer-events: none;
}
.meter div { display: flex; align-items: center; justify-content: space-between; gap: 9px; }
.meter b {
  border-radius: 7px;
  padding: 3px 7px;
  min-width: 25px;
  text-align: center;
  font: bold 17px monospace;
}
.meter strong { font-variant-numeric: tabular-nums; }
.meter small { font-weight: 600; }
.meter .ticks { gap: 2px; margin-top: 5px; }
.ticks i { border-radius: 1.5px; flex: 1; height: 7px; }
.pedals { display: none; }
@media (max-width: 900px), (max-height: 530px) {
  .tour { --inset: 12px; }
  .mini { width: 116px; }
  .map-caption { padding: 6px 3px 1px; font-size: 12px; gap: 3px; }
  .meter { min-width: 110px; padding: 7px 11px; }
  .meter div { gap: 5px; }
  .meter .ticks { gap: 1.5px; }
  .meter b { font-size: 13px; padding: 3px 4px; min-width: 18px; }
  .dock { padding: 8px 10px; gap: 8px; }
  .dock strong { font-size: 15px; }
  .dock :is(button, .shuttle) { padding: 10px; font-size: 14px; gap: 4px; }
  .dock svg { width: 17px; height: 17px; }
  .route-info b { font-size: 14px; }
  .turn { font-size: 12px; }
}
@media (max-width: 820px) and (min-height: 531px) {
  .tour:has(.dock) :is(.mini, .meter) { bottom: calc(var(--bottom) + 84px); }
  .dock.navigating { width: calc(100% - var(--left) - var(--right)); }
}
@media (max-height: 530px) {
  .mini { display: none; }
  .dock { padding: 6px 8px; }
  .stick { bottom: var(--bottom); }
}
@media (max-width: 820px) {
  .dock kbd { display: none; }
}
@media (pointer: coarse) {
  .menu-toggle { padding: 0; width: 45px; height: 45px; }
  .tour :is(.menu-toggle, .map-caption, .shuttle) kbd { display: none; }
  .driving .pedals {
    display: flex;
    position: absolute;
    align-items: center;
    inset: auto var(--right) var(--bottom) var(--left);
    gap: 10px;
    pointer-events: none;
  }
  .pedals button {
    border-radius: 16px;
    width: 60px;
    height: 62px;
    touch-action: none;
    pointer-events: auto;
  }
  .pedals .go { height: 77px; }
  .pedals .brake { margin-left: auto; }
  .driving :is(.mini, .meter) { bottom: calc(var(--bottom) + 94px); }
}
@media (pointer: coarse) and (max-width: 820px) {
  .driving .pedals { gap: 6px; }
  .pedals button { width: min(15vw, 58px); }
}
@media (pointer: coarse) and (max-height: 530px) {
  .pedals button { height: clamp(46px, 14vh, 59px); width: clamp(40px, 6.9vw, 60px); }
  .pedals .go { height: clamp(57px, 17vh, 70px); }
  .driving .meter { top: var(--top); left: var(--left); right: auto; bottom: auto; }
}
.arrival {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
}
.arrival-progress {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: flex-start;
  padding: clamp(24px, 7vw, 110px);
  background: linear-gradient(0deg, rgba(4, 23, 28, 0.91), transparent 74%);
  color: white;
}
.arrival-progress small {
  color: white;
  letter-spacing: 0.16em;
}
.arrival-progress h2 {
  margin: 4px 0 19px;
  font:
    700 clamp(24px, 5vw, 49px) 'Songti SC',
    serif;
  letter-spacing: 0.12em;
}
.arrival-progress progress {
  width: min(320px, 100%);
  height: 4px;
  border: 0;
  background: #ffffff45;
  accent-color: white;
}
.arrival-progress progress::-webkit-progress-bar {
  background: #ffffff45;
}
.arrival-progress progress::-webkit-progress-value {
  background: white;
  transition: width 180ms;
}

</style>

<style src="../binhai3d/campusHud.css"></style>
<style src="../real3d/tourHud.css"></style>
