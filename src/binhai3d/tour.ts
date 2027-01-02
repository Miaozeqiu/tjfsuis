import type { BindRoom, FieldPrograms, Play } from '../online/play'
import { reported } from '../online/deathTiming'
import { machangdaoOpen } from '../campus/access'
import { drawingRatio } from '../real3d/mobile'
import { idleLayers } from '../real3d/idleLayers'
import type { RenderProfile } from '../real3d/renderPolicy'
import { mapLandmark } from './lettering'
import type { campusVegetation } from './campusVegetation'
import { freeView } from './mouseLook'
import { matchMouse } from './matchMouse'
import { closeView } from './closeView'
import { avatarInput } from './stride'
import type { Attack, Strike } from './combat'
import { Chase, campusNear } from './chase'
import { companions, encounters, nemoView } from './companions'
import type { Friend } from './plush'
import { contains } from './footprint'
import { waymarks } from './waymarks'
import { routeGuide } from './navigation'
import { addWater } from './water'
import { terrainPatches } from './terrainPatches'
import { soften } from './softCampus'
import { campusSky, clockSun, shadowFilter, sunOffset } from './daylight'
import { miniature } from './portrait'
import { squareJets } from './squareJets'
import type { PhotoScene } from '../real3d'
import type { FootAction, Pace, Weapon, KitMode } from '../real3d/firstPerson'
import { hasArsenal, weapons } from '../real3d/arsenal'
import { he, smoke } from '../real3d/throwPhysics'
import { ordnance } from '../real3d/ordnance'
import { gearSlots, belt, unit, type Item, type Motion } from '../real3d/strafe'
import { atmosphere } from './scenery'
import { Driving, type DrivingArea, plaza, shortest, streetCameraBlocks } from './drive'
import { makeCart } from './cart'
import { surfaceHeight as binhaiHeight } from './lakeside'
import * as T from 'three'
import { Model, pi, type XZ } from './model'
import { buildAxis } from './axis'
import { buildings } from './campus'
import { ground, top, left } from './ground'
import { garden } from './park'
import { Paths, places as binhaiPlaces, type View } from './routes'
import { jumpsOnWheel, type WheelJump } from './wheelJump'
const rad = pi / 180
const clamp = T.MathUtils.clamp
export type CampusPlan = ReturnType<ReturnType<typeof start>['plan']>
export type Pin = { place: View; x: number; y: number; halfWidth: number }
export type State = {
  graphics?: RenderProfile
  nextTurn?: string
  street?: string
  avatar?: Friend
  grabbing?: boolean
  holding?: string
  anchored?: boolean
  charging?: boolean
  attack?: Strike
  airborne?: boolean
  sprinting?: boolean
  shuttle?: boolean
  inGym?: boolean
  pins: Pin[]
  walking: boolean
  tactical?: boolean
  gearFailed?: KitMode
  cs2?: boolean
  arsenal?: boolean
  loadout?: number[]
  weaponId?: number
  throwable?: boolean
  alternate?: string
  scoped?: number
  cyclingBolt?: boolean
  burst?: boolean
  cooldown?: number
  primed?: boolean
  flash?: number
  velocity?: number
  hops?: number
  manualHop?: boolean
  wheelJump?: WheelJump
  quiet?: boolean
  reloading?: boolean
  reloadable?: boolean
  rounds?: number
  capacity?: number
  automatic?: boolean
  recoil?: number
  melee?: boolean
  swinging?: 'slash' | 'stab'
  inspectable?: boolean
  wardrobe?: boolean
  localNames?: Partial<Record<Item, string>>
  muted?: boolean
  weapon?: Weapon | Item
  pace?: Pace
  aiming?: boolean
  inspecting?: boolean
  driving: boolean
  speed: number
  braking: boolean
  paused: boolean
  label: string
  angle: number
  route: string
  progress: number
  auto: boolean
  overview: boolean
}
export type TownScene = {
  campus: import('../campus/maps').Campus
  places: View[]
  build: (world: Model) => {
    nav: HTMLCanvasElement
    trees: XZ[]
    refresh?: (now?: number) => boolean
    animate?: (dt: number, camera: T.Camera) => boolean
  }
  height: typeof binhaiHeight
  driving: DrivingArea
}

// The map tools and desktop entry build synchronously. A handset can yield
// the same work between phases, before allocating its WebGL drawing buffer.
function* assemble(world: Model, city?: TownScene) {
  const town = city?.build(world)
  if (!town) {
    buildAxis(world)
    buildings(world)
    yield .74
  }
  const nav = town?.nav ?? ground(world)
  yield .76
  const trees = town?.trees ?? garden(world, nav)
  yield .78
  const paths = new Paths(world, nav, world.soft && !city)
  world.finish()
  yield .79
  return { world, nav, trees, paths, town }
}

export async function prepareCampus(
  city: TownScene | undefined,
  photo: PhotoScene,
  signal: AbortSignal,
  report: (progress: number) => void,
) {
  const world = new Model(true, photo.windows, false, photo.budget)
  const work = assemble(world, city)
  try {
    for (;;) {
      await new Promise(requestAnimationFrame)
      signal.throwIfAborted()
      const step = work.next()
      if (step.done) return step.value
      report(step.value)
    }
  } catch (error) {
    world.dispose()
    throw error
  }
}

export function start(
  canvas: HTMLCanvasElement,
  mini: HTMLCanvasElement,
  state: State,
  daylight = true,
  city?: TownScene,
  photo?: PhotoScene,
  arrival?: { place?: View | null; mode: string | null; preset: string | null; actor?: string | null },
  vegetation?: typeof campusVegetation,
  prepared?: Awaited<ReturnType<typeof prepareCampus>>,
) {
  const places = city?.places ?? photo?.places ?? binhaiPlaces
  const pinOrder = city
    ? [...places.keys()]
    : [0, 4, 11, 8, 43, 44, 12, 13, 5, 6, 7, 10, 1, 17, 29, 30, 15, 16, 31]
  if (!city && photo) {
    for (let i = binhaiPlaces.length; i < places.length; i++) pinOrder.push(i)
  }
  // Don't let a long parking label displace the name of its building.
  if (city && !photo) {
    const parking = (i: number) => Number(places[i].name.includes('停车'))
    pinOrder.sort((a, b) => parking(a) - parking(b))
  }
  // Keep the footprint in sync with the overview labels in campusHud.css.
  const pinWidths = places.map(({ name }) =>
    photo ? 48 : Math.ceil(name.length * (mapLandmark(name) ? 9 : 8) + 11),
  )
  const surfaceHeight = city?.height ?? binhaiHeight
  const soft = !photo
  const keyLight = city && soft ? clockSun : sunOffset
  const walker = photo?.walker
  const floor = (x: number, z: number) => surfaceHeight(x, z, !!photo)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    // Daylight and miniature both own their offscreen depth textures.
    // The canvas only receives the final, depth-free fullscreen pass.
    depth: false,
    powerPreference: 'high-performance',
  })
  const gym = photo?.windows.gym
  const court = gym ? places.find((p) => p.name === '网球馆') : undefined
  const stopPoint = machangdaoOpen ? places.find((p) => p.name === '校车站')?.stand : undefined
  const world = prepared?.world ?? new Model(daylight, photo?.windows, soft, photo?.budget)
  const scene = world.scene
  // The normal scene owns the fighters and projectiles, even in mirrors.
  // Static room views can additionally render their common group alone.
  const matchLayer = photo?.matchLayer ?? new T.Group()
  if (photo) scene.add(matchLayer)
  const camera = new T.PerspectiveCamera(48, 1, 0.18, 3800)
  const sun = new T.DirectionalLight(daylight ? '#fff3df' : '#ffdda2', daylight ? 2.76 : 3.24)
  sun.position.copy(photo?.sunOffset ?? keyLight)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize, photo?.budget?.shadow ?? 3072))
  const shadow = sun.shadow.camera
  shadow.left = -145
  shadow.right = 145
  shadow.top = 145
  shadow.bottom = -145
  shadow.near = 40
  shadow.far = 950
  sun.shadow.bias = photo ? -0.000035 : -0.000065
  sun.shadow.normalBias = photo ? 0.024 : 0.054
  sun.shadow.radius = 2
  const lightRight = new T.Vector3().crossVectors(sun.up, sun.position).normalize()
  const lightUp = new T.Vector3().crossVectors(sun.position, lightRight).normalize()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = soft ? shadowFilter : T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const fill = daylight
    ? new T.HemisphereLight('#e3efff', '#c9c1ae', 1.66)
    : new T.HemisphereLight('#ffdcff', '#ff9caa', 1.46)
  scene.add(fill, sun, sun.target)
  scene.background = new T.Color('#eaf1e9')
  // Only the photographic renderer uses atmospheric scattering.
  const fog = photo ? new T.FogExp2('#d3e5ec', 0.00189) : null
  scene.fog = fog
  const sky = new T.Mesh(
    new T.SphereGeometry(2600, 36, 22),
    new T.ShaderMaterial({
      uniforms: { daytime: { value: daylight }, solar: { value: keyLight } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: soft
        ? campusSky
        : `varying vec3 pos;
    uniform bool daytime;
    float hash(vec2 p){return fract(sin(dot(p,vec2(45.5,113.1)))*44357.034);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec3 dir=normalize(pos);float y=max(0.,dir.y);
      vec2 p=dir.xz/(.05+y)*2.;
      float n=.53*noise(p)+.27*noise(p*2.1)+.13*noise(p*4.3)+.07*noise(p*9.);
      vec3 col=mix(vec3(1.,.793,.66),vec3(.235,.63,.93),pow(min(1.,y*1.35),.54));
      col=mix(col,vec3(.997,.984,.969),smoothstep(.55,.82,n)*.85*smoothstep(0.,.15,y));
      if(daytime){
        float f=pow(clamp(y*1.4,0.,1.),.58);
        col=mix(vec3(.862,.904,.935),vec3(.245,.525,.812),f);
        float vapor=.52*noise(p*.45)+.26*noise(p*.91)+.14*noise(p*2.1)+.08*noise(p*4.8);
        col=mix(col,vec3(.985,.988,1.),smoothstep(.52,.79,vapor)*.86*smoothstep(.01,.19,y));
        float halo=pow(max(0.,dot(dir,normalize(vec3(-325.,310.,158.)))),86.);
        col=mix(col,vec3(1.,.98,.9),halo*.6);
      }
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  sky.renderOrder = 1
  scene.add(sky)
  if (!prepared) {
    const work = assemble(world, city)
    let step = work.next()
    while (!step.done) step = work.next()
    prepared = step.value
  }
  const { nav, trees, paths, town } = prepared
  const sight = atmosphere(scene)
  const meadow = soft ? soften(scene, sun, fill, daylight) : undefined
  const plants = soft ? vegetation?.(world, nav, renderer, city?.height) : undefined
  const paving = world.groundPlan?.bind(scene, renderer)
  if (soft) terrainPatches(scene)
  const detail = soft ? closeView(scene, renderer) : undefined
  const students = soft && !city ? companions(scene, paths) : undefined
  const jets = students ? squareJets(scene) : undefined
  const chase = students ? new Chase() : undefined
  photo?.apply(scene, sky, sun, fill, world.blocks)
  const water = city ? undefined : addWater(scene, !!photo, sky, !!photo?.budget)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const centre = new T.Vector2()
  let lastDischarge: object | undefined
  let lastWater = 0
  const sprays = scene.children.filter((obj): obj is T.InstancedMesh => obj.userData.sprays)
  // Follow the actual lobby walls and columns through the doorway. Its
  // entire roof footprint is still solid for cars and the campus map.
  const cameraBlocks = students
    ? world.obstacles.filter(o => o.h >= 2.5 && o.w >= 1 && o.d >= 1).concat(world.lowRoofs)
    : city && soft
      ? streetCameraBlocks(world.obstacles)
      : world.blocks
  const car = new Driving(paths, cameraBlocks, city?.driving, !!photo)
  const cart = students ? undefined : makeCart(scene, city?.height, !!photo, world.reflection, photo?.vehicle)
  const finish = soft ? miniature(renderer, scene) : undefined
  let orbit = 0,
    arm = 14.6,
    followAngle = 0,
    camPitch = 0.495,
    lastLook = 0,
    coast = 0
  const pedals = new Set<string>()
  type GrabInput = 'mouse' | 'keyboard' | 'button'
  let play: Play | undefined
  let heldReport: Play['death']
  let grenades: ReturnType<typeof ordnance> | undefined
  function clearThrows() {
    grenades?.clear()
    state.flash = 0
  }
  const holding = () => play ? play.holding : students?.holding
  const grabs = new Set<GrabInput>()
  let mouseDownAt: number | undefined, chargeAt: number | undefined
  let chargeSource: 'keyboard' | 'mouse' | undefined
  function stopGrabbing() {
    grabs.clear()
    mouseDownAt = chargeAt = undefined
    chargeSource = undefined
    students?.grab(false)
    state.grabbing = state.charging = state.anchored = false
    state.holding = undefined
  }
  function grab(down: boolean, source: GrabInput = 'button') {
    if (!down) {
      if (grabs.delete(source) && !grabs.size) stopGrabbing()
    } else if (state.avatar && students && !state.paused && !play?.frozen) {
      if (path.length) stopRoute()
      students.grab(true)
      if (students.grabbing) {
        grabs.add(source)
        state.grabbing = true
        dirty = true
      }
    }
  }
  function charge(source: 'keyboard' | 'mouse') {
    if (!students || !holding() || state.paused || chargeAt !== undefined) return
    chargeAt = performance.now()
    chargeSource = source
    students.charge()
    state.charging = true
  }
  function toss(power?: number) {
    if (!students || !holding() || state.paused) return
    if (power === undefined && chargeAt === undefined) return
    play?.action('toss')
    students.toss(power ?? .6 + .4 * clamp((performance.now() - chargeAt!) / 480, 0, 1))
    stopGrabbing()
    dirty = true
  }
  function showPace() {
    if (!walker) return
    state.tactical = walker.tactical
    state.pace = walker.pace
    state.muted = photo?.audio?.muted
    state.cs2 = walker.kit === 'cs2'
    state.weapon = photo?.gearReady() ? walker.selected : undefined
    state.arsenal = state.cs2 && !!state.weapon && hasArsenal
    state.loadout = state.cs2 ? walker.match.equipped : undefined
    state.weaponId = walker.match.weaponId
    state.scoped = state.cs2 ? walker.match.scope : 0
    state.cyclingBolt = state.cs2 && walker.match.cyclingBolt
    state.alternate = state.cs2 ? walker.match.alternate : undefined
    state.burst = walker.match.bursts.has(walker.match.weaponId)
    state.cooldown = walker.match.cooldownLeft
    state.throwable = state.cs2 && walker.match.throwable
    state.primed = walker.match.playing === 'prime'
    state.velocity = state.cs2 ? Math.round(walker.speed / unit) : 0
    state.hops = state.cs2 && walker.motion.airborne ? walker.motion.hops : 0
    state.quiet = walker.match.quiet || (state.cs2 && walker.pace === 'walk')
    state.reloading = walker.match.playing === 'reload'
    state.inspectable = walker.match.canInspect
    state.melee = state.cs2 && !!state.weapon && walker.match.melee
    const action = walker.match.playing
    state.swinging = action === 'slash' || action === 'stab' ? action : undefined
    state.wardrobe = state.cs2 && !!photo?.uniforms
    state.reloadable = walker.match.canReload
    const mag = state.cs2 && state.weapon ? walker.match.magazine : undefined
    state.rounds = mag?.rounds
    state.capacity = mag?.capacity
    state.automatic = mag?.automatic
    state.recoil = mag && !reduced.matches ? Math.round(Math.min(13, walker.match.punch.pitch * 108)) : 0
    state.localNames = state.cs2 ? photo?.labels : undefined
    state.aiming = walker.aiming
    state.inspecting = walker.inspecting
  }
  // Only the button/key that began an attack can release it.
  let firing: 0 | 1 | 2 | 'KeyJ' | 'KeyK' | 'KeyX' | 'touch' | undefined
  function trigger(down: boolean, source: NonNullable<typeof firing> = 'touch', heavy = false) {
    if (!walker || (firing !== undefined && firing !== source)) return
    if (down) {
      if (play?.blocked || !state.cs2 || state.paused || !state.walking || !state.weapon || document.hidden) return
      if (!walker.match.melee && ((heavy&&!walker.match.canAltFire) || !walker.match.magazine)) return
      firing = source
    } else firing = undefined
    walker.match.trigger(down, heavy)
  }
  function holdInspect(down: boolean, stamp = performance.now()) {
    if (!walker || !state.cs2 || (down && (state.paused || play?.blocked || document.hidden))) return
    if (!state.paused) walker.match.sampleInspectInput((Math.min(stamp, performance.now()) - lastTime) / 1000)
    walker.match.holdInspect(down)
    if (down) showPace()
  }
  // Test only at the start of a swing. Use the same world bounds as the
  // campus and a small swept radius. Empty sky has no contact effect.
  const bladeRay = new T.Vector3()
  function bladeContact(reach: number) {
    const p = camera.position
    const v = camera.getWorldDirection(bladeRay)
    const steps = 9
    for (let i = 1; i <= steps; i++) {
      const distance = (i / steps) * reach
      const x = p.x + v.x * distance, y = p.y + v.y * distance, z = p.z + v.z * distance
      if (y < floor(x, z) + 0.09) return true
      for (const b of world.obstacles) {
        if (b.h + 0.08 < y || Math.abs(b.x - x) > (b.w + b.d) / 2 + 0.1) continue
        if (contains(b, x, z, 0.09) && !contains(b, p.x, p.z)) return true
      }
    }
    return false
  }
  // Keyboard repeat rates vary with the OS. Keep the original press and
  // release times, including taps that both arrive in one display frame.
  const jumpSources = new Set<'keyboard' | 'touch'>()
  function holdJump(down: boolean, stamp = performance.now(), source: 'keyboard' | 'touch' = 'touch') {
    if (!walker || !state.cs2 || !state.walking || state.paused || play?.blocked || document.hidden) return
    if (down && (path.length || state.auto)) stopRoute()
    const wasHeld = jumpSources.size > 0
    if (down) jumpSources.add(source)
    else jumpSources.delete(source)
    if (wasHeld !== !!jumpSources.size)
      walker.motion.jump(down ? 'press' : 'release', Math.max(0, stamp - lastTime) / 1000)
  }
  function release() {
    play?.stop()
    jumpSources.clear()
    firing = undefined
    walker?.match.cancelTrigger()
    // A captured pointer can otherwise keep steering behind a modal.
    mouse = tap = undefined
    for (const id of touches.keys()) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    }
    touches.clear()
    stopGrabbing()
    keys.clear()
    pedals.clear()
    stick = [0, 0]
    students?.stride.stop()
    if (walker && state.walking) {
      photo?.audio?.stop()
      // A native file chooser can blur the window without closing the
      // paused preview. Preserve the selected item and exact scrub time.
      if (!state.paused || !walker.preview) walker.reset()
      showPace()
      dirty = true
    }
  }
  function tactical(active: KitMode | false) {
    if (!photo || !walker || !state.walking || walker.kit === active) return
    release()
    state.gearFailed = undefined
    clearThrows()
    photo.setKit(active)
    if (active === 'cs2' && photo.gearReady()) walker.match.play('draw')
    showPace()
    if (active) {
      photo.audio?.select(active)
      photo.audio?.unlock()
    }
    if (active && !photo.gearReady()) {
      photo.loadGear(active).then(() => {
        if (ac.signal.aborted || walker.kit !== active) return
        if (active === 'cs2' && !walker.match.playing && !walker.preview) walker.match.play('draw')
        showPace()
        dirty = true
      }).catch(error => {
        if (ac.signal.aborted || walker.kit !== active) return
        console.error(error)
        tactical(false)
        state.gearFailed = active
      })
    }
  }
  async function equipWeapon(id: number) {
    if (!photo || !walker || !state.arsenal || !weapons[id]) throw Error('Unavailable')
    await photo.equipWeapon(id)
    if (ac.signal.aborted) return
    photo.snapPose()
    showPace()
    dirty = true
  }
  let previewChanged = false
  function personalModels() {
    if (!photo || !walker || !state.cs2 || !photo.gearReady()) return
    const owner = photo
    const player = walker
    const previous = player.match.item
    let listening = false
    return {
      current: previous === gearSlots[3] ? belt[0] : previous,
      equipped: player.match.equipped,
      get: owner.getProp,
      prepare: owner.prepareProp,
      clips: owner.presetClips,
      uniforms: owner.uniforms,
      previewSound(playing: boolean) {
        if (!playing) owner.audio?.stopPreview()
        else {
          if (!listening) owner.audio?.unlock()
          owner.audio?.preview(player.match)
        }
        listening = playing
      },
      set: owner.setProp,
      sync: owner.syncMotions,
      preview(item: Item, side: boolean, left: number, top: number, motion?: Motion, seconds = 0, variant = 0) {
        if (ac.signal.aborted || !state.cs2) return
        if (!player.preview || player.match.item !== item) player.reset()
        player.match.item = item
        player.preview = { left, top, side }
        player.match.play(motion, variant)
        player.match.seconds = seconds
        owner.snapPose()
        showPace()
        previewChanged = true
      },
      finish() {
        if (ac.signal.aborted || !state.cs2) return
        previewChanged = false
        owner.audio?.stopPreview()
        player.reset()
        if (player.match.item !== previous) player.match.last = previous
        owner.snapPose()
        showPace()
        dirty = true
      },
    }
  }
  function toggleSound() {
    if (state.tactical && photo?.audio) state.muted = photo.audio.toggle()
  }
  function footAction(action: FootAction, stamp = performance.now()) {
    if (!walker || !state.walking || state.paused || play?.blocked) return
    if (state.cs2 && (action === 'inspect' || action === 'reload'))
      walker.match.sampleInspectInput((Math.min(stamp, performance.now()) - lastTime) / 1000)
    walker.action(action, performance.now())
    showPace()
    dirty = true
  }
  function park() {
    release()
    if (cart) {
      car.stop()
      cart.root.visible = false
      cart.clear()
    }
    state.driving = false
    state.speed = 0
    state.braking = false
  }
  function drivingView(angle: number) {
    if (!cart) return
    cart.clear()
    orbit = 0
    followAngle = angle
    camPitch = 0.495
    arm = 14.6
    coast = 0
    lastLook = 0
    cart.pose(car, 0)
    state.speed = 0
    state.braking = false
    dirty = true
  }
  let walkDistance = 5.6
  // A tall sign and the avatar's feet need to fit together in the
  // arrival shot. Release the offset as the player moves or looks away.
  let opening: { x: number; z: number; pitch: number; yaw: number; range: number; lift: number; minAspect: number } | undefined
  function placeFriend(kind: Friend, facing: number, resetView: boolean) {
    if (!students || !chase) return
    // Move the rig first. A jump across campus has no intervening trajectory.
    students.stride.reset(facing, kind)
    students.follow(eye, 0)
    const framing = chase.begin(camera, true, students.belly)
    if (resetView) {
      const arrival = view.companion
      pitch = arrival?.tilt === undefined ? framing.pitch : arrival.tilt * rad
      walkDistance = arrival?.distance ?? framing.distance
      opening = arrival?.lift || arrival?.minAspect
        ? {
            x: eye[0], z: eye[1], pitch, yaw, range: walkDistance,
            lift: (arrival.lift ?? 0) * rad,
            minAspect: arrival.minAspect ?? 0,
          }
        : undefined
    }
  }
  function chooseFriend(kind: Friend) {
    if (!students || !chase || state.avatar === kind) return
    // Keep the player's position, heading and route. Only the old rig,
    // its contacts and the momentum of the follow camera need resetting.
    const facing = state.avatar ? students.stride.facing : -yaw
    release()
    if (state.avatar) students.leave()
    students.select(kind, true)
    students.take()
    placeFriend(kind, facing, !state.avatar)
    state.avatar = kind
    state.attack = undefined
    state.airborne = state.sprinting = false
    dirty = true
  }
  function drive(p?: View) {
    if (!cart) return
    tactical(false)
    stopRoute()
    release()
    let parking: View['parking']
    if (!p && state.walking) {
      if (court && gym?.contains(...eye)) {
        view = court
        car.place(court.stand, pi / 2)
      } else car.place(eye, yaw)
    } else if (p || !state.overview) {
      const stop = p ?? view
      view = stop
      parking = stop.parking
      car.place(
        stop.stand,
        parking?.heading ??
          Math.atan2((stop.lookAt ?? stop.at)[0] - stop.stand[0], stop.stand[1] - (stop.lookAt ?? stop.at)[1]),
      )
    } else {
      view = places[city ? 1 : 2]
      car.place(city?.driving.origin ?? plaza, city ? 0 : 0.47)
    }
    state.walking = false
    state.overview = false
    state.driving = true
    cart.root.visible = true
    drivingView(car.heading)
    if (parking) {
      orbit = parking.orbit
      arm = parking.distance
      camPitch = parking.pitch
    }
  }
  function reset() {
    if (!state.driving) return
    release()
    car.reset()
    drivingView(car.heading)
  }
  function dismount() {
    if (!state.driving) return
    eye = [...car.pos]
    yaw = car.heading
    pitch = -0.045
    view = nearest(eye)
    park()
    state.walking = true
    dirty = true
  }
  function destination(p: View) {
    if (soft && p.animatedWalk) {
      if (camera.aspect < 0.84 && p.animatedWalk.portraitStand) return p.animatedWalk.portraitStand
      return p.animatedWalk.stand ?? p.stand
    }
    return students && p.companion?.stand ? p.companion.stand : p.stand
  }
  function nearest([x, z]: XZ) {
    if (court && gym?.contains(x, z)) return court
    // The main-building and plaza viewpoints share the same forecourt.
    const [a, b] = destination(view)
    if (Math.hypot(x - a, z - b) < 4) return view
    if (walkOrigin?.place === view && Math.hypot(x - walkOrigin.x, z - walkOrigin.z) < 4) return view
    if (!city && Math.abs(x) <= 33 && z >= 36 && z <= 89) return places[2]
    return places.reduce((best, p) =>
      p.indoor && (z > 10 || Math.abs(x) > 10 || z < -8)
        ? best
        : Math.hypot(x - p.stand[0], z - p.stand[1]) < Math.hypot(x - best.stand[0], z - best.stand[1])
          ? p
          : best,
    )
  }
  const { mesh: trail, draw: drawTrail } = waymarks((x, z) => surfaceHeight(x, z, !!photo))
  scene.add(trail)
  let eye: XZ = [0, 183],
    focus: XZ = [0, 0],
    yaw = 0,
    pitch = 0.39,
    dist = 140,
    aim = 15
  let view = places[0],
    path: XZ[] = [],
    dirty = true,
    refocusLight = false,
    settleLight = false,
    lastTime = 0,
    raf = 0,
    oldShadow: XZ = [9999, 9999]
  let stick: XZ = [0, 0]
  let walkOrigin: { place: View; x: number; z: number } | undefined
  let guidance: ReturnType<typeof routeGuide>
  function updateGuidance() {
    if (!guidance) return
    const { arrow, text, street, progress } = guidance.next(eye, path.length)
    state.progress = progress
    state.nextTurn = arrow + ' ' + text
    state.street = street
  }
  const keys = new Set<string>(),
    touches = new Map<number, XZ>()
  const map = mini.getContext('2d')!
  function drawMap() {
    const point = state.driving ? car.pos : state.walking ? eye : focus
    const [x, z] = point
    const zoom = 1.8
    map.setTransform(1, 0, 0, 1, 0, 0)
    map.fillStyle = '#a2b77b'
    map.fillRect(0, 0, mini.width, mini.height)
    map.translate(mini.width / 2, mini.height / 2)
    map.scale(zoom, zoom)
    map.translate(-x, -z)
    map.drawImage(paths.map, left, top)
    if (path.length) {
      map.beginPath()
      map.moveTo(...eye)
      for (const p of path) map.lineTo(...p)
      map.strokeStyle = '#07565a'
      map.lineWidth = 4
      map.stroke()
      map.strokeStyle = '#42fbe6'
      map.lineWidth = 2
      map.stroke()
    }
    map.translate(x, z)
    map.rotate(state.driving ? car.heading : yaw)
    map.beginPath()
    map.moveTo(0, -10)
    map.lineTo(7, 8)
    map.lineTo(0, 5)
    map.lineTo(-7, 8)
    map.closePath()
    map.strokeStyle = 'white'
    map.lineWidth = 2.5
    map.stroke()
    map.fillStyle = state.driving ? '#f05825' : '#024c54'
    map.fill()
  }
  function updateCaster() {
    if (!photo || !walker) return
    if (!state.cs2 || !state.walking || play?.death || walker.preview) {
      photo.caster.hide()
      return
    }
    const [x, z] = eye
    const skin = photo.uniforms?.agents.indexOf(photo.uniforms.agent) ?? 0
    photo.caster.update(
      walker,
      x,
      walker.ground(floor(x, z)) + walker.motion.lift,
      z,
      yaw,
      Math.max(0, skin),
      lastTime / 1000,
      play?.roster,
    )
  }
  // A shot lives for one simulation frame. A still lens can skip the
  // campus render on exactly that frame, including with reduced motion.
  function traceDischarge() {
    const shot = photo && state.cs2 && !walker?.preview ? walker?.match.shot : undefined
    const fresh = shot && shot !== lastDischarge && !shot.dry && !walker?.match.throwable && !state.paused
    lastDischarge = shot
    if (fresh && !play && walker && !walker.match.melee) grenades?.pierce(camera, walker.match.spec)
    return fresh
  }
  function draw(actors?: T.Group) {
    const [x, z] = state.driving ? car.pos : state.walking ? eye : focus
    let avatarFov: number | undefined
    if (state.driving && cart) {
      const elevation = cart.root.position.y
      const angle = followAngle + orbit
      const length = arm + Math.min(3, Math.abs(car.speed) * 0.16)
      const reach = length * Math.cos(camPitch)
      const dx = -Math.sin(angle) * reach,
        dz = Math.cos(angle) * reach
      const dy = length * Math.sin(camPitch)
      const t = car.cameraSpace(dx, dy, dz)
      // Rise towards a top-down view when backing into a building.
      camera.position.set(x + dx * t, elevation + 1 + dy + length * (1 - t) * 0.18, z + dz * t)
      const look = Math.min(reach * 0.32, 1.45 + Math.abs(car.speed) * 0.132) * t
      camera.lookAt(x + Math.sin(angle) * look, elevation + 1.04, z - Math.cos(angle) * look)
    } else if (state.avatar) {
      const ground = students?.ground ?? surfaceHeight(x, z, false)
      const height = 1.06 + ground
      world.grove?.subject.set(x, ground + 1.18, z)
      avatarFov = chase?.set(camera, car, eye, height, yaw, pitch, walkDistance, reduced.matches)
      if (opening) {
        const amount = Math.max(
          Math.hypot(x - opening.x, z - opening.z) / 4,
          Math.abs(yaw - opening.yaw) / 0.87,
          Math.abs(pitch - opening.pitch) / 0.46,
          Math.abs(walkDistance - opening.range) / 4,
        )
        if (amount >= 1) opening = undefined
        else {
          const weight = 1 - T.MathUtils.smoothstep(amount, 0.04, 1)
          camera.rotation.x += opening.lift * weight
          const span = Math.max(1, opening.minAspect / camera.aspect)
          if (avatarFov && span > 1) {
            const fit = 2 * Math.atan(Math.tan(avatarFov * rad * 0.5) * span) / rad
            avatarFov = T.MathUtils.lerp(avatarFov, Math.min(96, fit), weight)
          }
        }
      }
      students?.follow(eye, 0)
    } else {
      const radius = state.walking ? 0 : dist
      const offset = radius * Math.cos(pitch)
      const cx = x - Math.sin(yaw) * offset,
        cz = z + Math.cos(yaw) * offset
      const eyeLevel = state.cs2 ? 1.62 : 1.77
      let y = state.walking
        ? eyeLevel + (walker ? walker.ground(floor(x, z)) + walker.height : floor(x, z))
        : aim + dist * Math.sin(pitch)
      if (!state.walking && !state.overview && view.portraitLift)
        y += view.portraitLift * (1 - T.MathUtils.smoothstep(camera.aspect, 0.55, 1.32))
      const inCourt =
        !!court &&
        view.name === court.name &&
        gym?.contains(x, z) &&
        cx > 42.75 &&
        cx < 107.25 &&
        Math.abs(cz + 126) < 22 &&
        y < 9
      if (!state.walking && !inCourt) {
        for (const block of world.blocks) {
          if (contains(block, cx, cz, 1.6)) y = Math.max(y, block.h + 5)
        }
      }
      camera.position.set(cx, soft ? Math.max(0.4, y) : y, cz)
      const kick = state.cs2 && !reduced.matches && !walker?.preview ? walker?.match.punch : undefined
      camera.rotation.set(
        kick?.active ? clamp(-pitch + kick.pitch, -1.56, 1.56) : -pitch,
        -yaw - (kick?.yaw ?? 0),
        state.walking && walker ? walker.roll : 0,
        'YXZ',
      )
    }
    const y = camera.position.y
    // Calibrated drone lenses only apply in orbit. Restore the campus-wide
    // framing gradually as the viewer zooms out beyond the flight position.
    const lens = view.fov ?? 44
    const widen = clamp((dist / view.distance - 1) * 1.6, 0, 1)
    // The match camera has a fixed vertical angle outdoors and indoors.
    // The equipment is drawn through a separate, narrower lens.
    const walkingLens = state.cs2 ? 74 : photo && !view.indoor && (!city || view.name === '钟楼') ? 61 : 67
    const vertical = state.driving ? 41 : state.walking ? walkingLens : state.overview ? 44 : lens + (44 - lens) * widen
    const lookingAround = !state.walking && !state.driving && !state.overview
    const fitWidth = (lookingAround ? view.framingAspect ?? 1.32 : 1.32) / camera.aspect
    // Keep the single portrait between the top switch and the play
    // button on short screens. The chase and aerial lenses stay independent.
    const fitHeight = lookingAround && view.framingAspect
      ? .74 * lastHeight / Math.max(120, lastHeight - 194)
      : 1
    const halfHeight = Math.tan(rad * vertical / 2) * Math.max(1, fitWidth, fitHeight)
    camera.fov = avatarFov ?? Math.min(soft && lookingAround ? 103 : 91, 2 * Math.atan(halfHeight) / rad)
    if (walker && state.walking) {
      const widen = reduced.matches ? 0 : walker.widen
      camera.fov = (camera.fov + widen) * walker.zoom
    }
    if (play?.death) play.death.frame(camera, lastTime, play.roster.focus, reduced.matches)
    // Increase depth precision for the nearly coplanar lake and roads from above.
    const near = soft && (state.avatar || (!state.walking && !state.driving))
      ? campusNear(camera, state.avatar ? chase!.depth : dist, floor(camera.position.x, camera.position.z))
      : 0.18
    camera.near = Math.max(near, (y - 50) * 0.05)
    camera.far = state.driving ? 285 : state.walking ? 620 : 3800
    sky.scale.setScalar(camera.far / 3000)
    camera.updateProjectionMatrix()
    sky.position.copy(camera.position)
    const shadowSpan =
      state.walking || state.driving || dist < 57
        ? dist < 20 && !state.driving && !state.walking
          ? 48
          : 64
        : 145
    const changed = shadow.right !== shadowSpan
    if (changed) {
      shadow.left = shadow.bottom = -shadowSpan
      shadow.right = shadow.top = shadowSpan
      shadow.updateProjectionMatrix()
    }
    const updateShadow =
      refocusLight || changed || Math.hypot(x - oldShadow[0], z - oldShadow[1]) > 19
    if (updateShadow) {
      // Meter the final shadows on arrival and after an orbit settles.
      // Keep eye adaptation continuous while walking or driving.
      if (refocusLight && !state.walking && !state.driving) photo?.resetExposure()
      refocusLight = settleLight = false
      oldShadow = [x, z]
      sun.target.position.set(x, 0, z)
      // Shift the cached sun map by whole texels in light space. A refresh
      // after walking or stopping must keep the same samples on the ground.
      const texel = (shadow.right - shadow.left) / sun.shadow.mapSize.x
      for (const axis of [lightRight, lightUp]) {
        const offset = sun.target.position.dot(axis)
        sun.target.position.addScaledVector(axis, Math.round(offset / texel) * texel - offset)
      }
      sun.position.copy(sun.target.position).add(photo?.sunOffset ?? keyLight)
      renderer.shadowMap.needsUpdate = true
    }
    if (fog) {
      const aerial = T.MathUtils.smoothstep(Math.max(y * 2.5, dist), 48, 570)
      if (state.driving) fog.density = 0.0088 * 0.86
      else if (state.walking) fog.density = 0.0043 * 0.59
      else if (city) fog.density = T.MathUtils.lerp(daylight ? 0.00181 : 0.00214, 0.00029, aerial) * 0.59
      else fog.density = T.MathUtils.lerp(0.00069, 0.00051, aerial)
      fog.color.set(
        !city ? '#c4d7e7' : daylight ? '#dbe7ee' : state.driving || state.walking ? '#ffbea0' : '#ffd9bb',
      )
    }
    if (state.driving) sight.set(x, 1, z)
    else sight.set(0, -100, 0)
    for (const batch of sprays) {
      const sphere = batch.boundingSphere!
      batch.visible = camera.position.distanceTo(sphere.center) < sphere.radius + 156
    }
    if (world.grove) {
      if (state.driving && cart) world.grove.subject.set(x, cart.root.position.y + 1, z)
      else if (!state.avatar) world.grove.subject.copy(sight)
      world.grove.breeze.y = state.walking ? x : -2000
      world.grove.breeze.z = state.walking ? z : -2000
    }
    if (students) {
      camera.updateMatrixWorld()
      students.animate(0, camera, reduced.matches)
      play?.localPose(students)
      students.reaction(camera, reduced.matches)
    }
    paving?.update(x, z, camera.position.y)
    plants?.update(camera, state.driving)
    const movingBudget = photo?.constrained() && !walker?.preview && walker?.zoom === 1
    const discharge = traceDischarge()
    // Restore the full optics before the same frame's splash ray is traced.
    const shoreMotion = state.graphics === 'balanced' || state.graphics === 'speed'
    const probeLake = shoreMotion && !discharge && !walker?.inspecting
    water?.update(camera, updateShadow, movingBudget, probeLake, state.graphics)
    if (photo) {
      // Sample the same lens (including view kick) as the impact pass.
      // Only a new discharge can disturb the water, never an empty click
      // or an animation preview.
      camera.userData.waterDistance = undefined
      if (discharge && water?.nearby) {
        const range = water.effects?.impact(camera, centre, reduced.matches ? 0.44 : 1.16)
        if (range) camera.userData.waterDistance = range * (1 - 0.025 / camera.position.y)
      }
      // Only the survey camera crosses the upper crown on a long orbit.
      camera.userData.orbitDistance = lookingAround && !city ? dist : 0
      const rippling = !!water?.effects?.active && water.nearby && !state.paused && !document.hidden && !reduced.matches
      const deathAge = play?.death
        ? play.death.hit.witnessed && !reduced.matches ? Math.max(0, lastTime - play.death.hit.time) / 1000 : reported
        : undefined
      // MatchHud covers the sides only for a full sniper lens. Keep the
      // whole canvas for rifle sights, menus, previews and spectators.
      const masked = state.cs2 && state.scoped && state.weapon && !state.paused && !play?.blocked &&
        deathAge === undefined && !walker?.preview && walker?.match.scope && walker.match.spec.group === 'sniper'
      camera.userData.scopeMask = masked ? state.graphics : undefined
      updateCaster()
      const preparing = photo.render(
        renderer,
        scene,
        camera,
        state.walking,
        water?.reflection(),
        true,
        rippling,
        deathAge,
        state.graphics,
        !rippling && !updateShadow && !water?.pending ? actors : undefined,
        water,
      )
      if (preparing) return preparing
      if (!photo.clouds.opaque) water?.observe(renderer, camera, photo.sceneDepth, photo.sampleShift)
    } else if (finish) {
      const shadowDistance = state.avatar
        ? chase!.depth
        : state.driving
          ? arm
          : state.walking
            ? 19
            : Math.max(3.1, dist)

      try {
        // Eye-level views see only one side of a street. In the high
        // overview the whole block is visible, including its shadows.
        detail?.cull(
          camera,
          renderer.shadowMap.needsUpdate ? sun : undefined,
          state.overview ? 'plants' : 'all',
        )
        finish.render(scene, camera, shadowDistance, sun)
      } finally {
        detail?.restore()
      }
    } else renderer.render(scene, camera)
    if (state.overview) {
      const pins: Pin[] = [],
        w = canvas.clientWidth,
        h = canvas.clientHeight
      for (const i of pinOrder) {
        const place = places[i],
          v = new T.Vector3(place.at[0], place.elevation, place.at[1]).project(camera)
        const x = ((v.x + 1) * w) / 2,
          y = ((1 - v.y) * h) / 2
        if (
          v.z > 1 ||
          v.z < -1 ||
          x < pinWidths[i] ||
          x > w - pinWidths[i] ||
          y < 76 ||
          y > h - 103 ||
          pins.some((p) => Math.abs(p.x - x) < p.halfWidth + pinWidths[i] && Math.abs(p.y - y) < 38)
        )
          continue
        pins.push({ place, x, y, halfWidth: pinWidths[i] })
      }
      state.pins = pins
    } else if (state.pins.length) state.pins = []

    drawMap()
    state.angle = Math.round((state.driving ? followAngle + orbit : yaw) / rad)
    state.label = state.overview
      ? '全校鸟瞰'
      : state.walking || state.driving
        ? nearest([x, z]).name
        : view.name
    state.inGym = state.walking && !!gym?.contains(x, z)
    state.shuttle =
      !!stopPoint &&
      state.label === '校车站' &&
      !state.driving &&
      (!state.walking || Math.hypot(x - stopPoint[0], z - stopPoint[1]) < 9)
    dirty = false
  }
  function stopRoute() {
    state.route = ''
    state.auto = false
    state.progress = 0
    state.nextTurn = state.street = ''
    guidance = undefined
    path = []
    trail.count = 0
    dirty = true
  }
  function see(p: View) {
    if (students) return stand(p)
    tactical(false)
    if (photo) refocusLight = true
    park()
    stopRoute()
    view = p
    state.walking = false
    state.overview = false
    focus = [...p.at]
    const frame = photo ? (p === places[0] ? photo.arrival : p) : p.animatedOrbit ?? p
    yaw = -frame.angle * rad
    pitch = frame.tilt * rad
    aim = frame.elevation
    dist = frame.distance
    dirty = true
  }
  function overview() {
    if (students) return
    tactical(false)
    if (photo) refocusLight = true
    park()
    stopRoute()
    state.walking = false
    state.overview = true
    focus = city ? [10, -240] : [0, -212]
    aim = 0
    yaw = 0
    pitch = 85 * rad
    dist = city ? Math.max(520, 515 / camera.aspect) : canvas.clientWidth < 700 ? 850 : 1510
    dirty = true
  }
  function stand(place: View, arrived = false) {
    if (photo) refocusLight = true
    const p = photo?.walkView(place, arrived) ?? place
    const start = destination(p)
    const frame = soft ? p.animatedWalk : undefined
    walkOrigin = start === place.stand ? undefined : { place, x: start[0], z: start[1] }
    park()
    stopRoute()
    view = place
    state.walking = true
    state.overview = false
    eye = paths.nearest(start)
    const target = (students ? p.companion?.lookAt : frame?.lookAt) ?? p.lookAt ?? p.at
    yaw = Math.atan2(target[0] - eye[0], eye[1] - target[1])
    if (students) {
      if (state.avatar) placeFriend(state.avatar, -yaw, true)
      dirty = true
      return
    }
    pitch = p.indoor
      ? 0.185
      : -Math.atan2(
          Math.max(0, (frame?.lookHeight ?? p.lookHeight ?? p.elevation) - 2),
          Math.hypot(target[0] - eye[0], target[1] - eye[1]),
        )
    dirty = true
  }
  function navigate(p: View) {
    if (state.driving) dismount()
    if (!state.walking) stand(places[1])
    if (walker) release()
    stopRoute()
    path = paths.route(eye, paths.nearest(destination(p))).slice(1)
    if (!path.length) return
    view = p
    lastLook = -Infinity
    state.route = p.name
    guidance = routeGuide([eye, ...path], city?.campus)
    updateGuidance()
    state.auto = true
    if (state.avatar) release()
    else pitch = 0.025
    drawTrail(path)
    dirty = true
  }
  function walk(dx: number, dz: number) {
    // Sample between frames as well, so running cannot skip narrow obstructions.
    const n = Math.ceil(Math.hypot(dx, dz) * 3)
    for (let j = 0; j < n; j++) {
      if (paths.free(eye[0] + dx / n, eye[1])) eye[0] += dx / n
      if (paths.free(eye[0], eye[1] + dz / n)) eye[1] += dz / n
    }
  }
  function move(dx: number, dz: number) {
    if (state.walking) {
      if (path.length) stopRoute()
      walk(dx, dz)
    } else {
      focus[0] = clamp(focus[0] + dx, -203, 225)
      focus[1] = clamp(focus[1] + dz, city ? -412 : -713, city ? -65 : 198)
    }
    dirty = true
  }
  function autoMove(dt: number, time: number) {
    let step = dt * (state.avatar ? 4.45 : 10)
    while (path.length && step > 0) {
      const dx = path[0][0] - eye[0],
        dz = path[0][1] - eye[1]
      const l = Math.hypot(dx, dz)
      if (l > step) {
        eye[0] += (step * dx) / l
        eye[1] += (step * dz) / l
        break
      }
      eye = path.shift()!
      step -= l
    }
    if (path.length) {
      trail.count = Math.min(trail.count, Math.ceil(path.length / 3))
      const [x, z] = path[Math.min(path.length - 1, 6)]
      const diff = Math.atan2(x - eye[0], eye[1] - z) - yaw
      // Looking around during guidance must not cancel the route.
      if (time - lastLook > 880)
        yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 5.2)
      updateGuidance()
    } else if (state.avatar) {
      stopRoute()
      students?.stride.stop()
    } else stand(view, true)
    dirty = true
  }
  let restoreSolo: (() => void) | undefined
  function setRoom(bind?: BindRoom) {
    release()
    if (play) photo?.releaseRoom()
    play?.dispose(students)
    play = undefined
    clearThrows()
    restoreSolo?.()
    restoreSolo = undefined
    if (bind) {
      const previous: XZ = [...eye]
      const angle = yaw, tilt = pitch, range = walkDistance, start = opening
      const facing = students?.stride.facing
      const item = walker?.match.item, lastItem = walker?.match.last
      const mags = new Map(Array.from(walker?.match.reserves??[],([id,mag])=>[id,mag.rounds]))
      const recharge=new Map(walker?.match.recharge)
      if(walker)for(const [key,mag] of walker.match.magazines)mags.set(walker.match.equipped[gearSlots.indexOf(key)]!,mag.rounds)
      restoreSolo = () => {
        eye = previous
        yaw = angle
        pitch = tilt
        walkDistance = range
        opening = start
        if (students && state.avatar) placeFriend(state.avatar, facing ?? Math.PI - yaw, false)
        if (walker && item && lastItem) {
          walker.match.item = item
          walker.match.last = lastItem
          walker.match.recharge = recharge
          for (const [id, mag] of walker.match.reserves) mag.rounds = mags.get(id) ?? mag.capacity
          for (const [key, mag] of walker.match.magazines)
            mag.rounds = mags.get(walker.match.equipped[gearSlots.indexOf(key)]!) ?? mag.capacity
          showPace()
        }
      }
      stopRoute()
      if (state.cs2) photo?.prepareRespawns(renderer, scene, camera)
      play = bind(photo ? matchLayer : scene, floor, students, world.obstacles)
      if (state.cs2) void photo?.audio?.prepareReports()
      students?.network(true)
    }
    refocusLight = dirty = true
  }
  function spawn(angle: number, weapon: number, fresh: boolean) {
    yaw = angle
    pitch = students ? .34 : 0
    opening = undefined
    if (students && state.avatar) {
      walkDistance = 7.2
      placeFriend(state.avatar, Math.PI - yaw, false)
    }
    if (walker) {
      const slot = weapons[weapon]?.slot ?? 0
      walker.match.item = walker.match.equipped[slot] === undefined ? belt[0] : gearSlots[slot]!
      if (fresh) {
        walker.match.refillAll()
        walker.match.last = belt[2]
      }
      walker.match.play('draw')
      photo?.snapPose()
      showPace()
    }
    refocusLight = true
  }
  let graphics = state.graphics
  const layers = photo && !photo.budget ? idleLayers(renderer.getContext() as WebGL2RenderingContext) : undefined
  let deferred: 'hands' | 'exposure' | 'clients' | undefined
  let deferredMist = false
  function tick(t: number) {
    const dt = Math.min((t - lastTime) * 0.001, 0.1)
    let hands = false,
      clients = deferred === 'clients',
      mist = deferredMist
    lastTime = t
    if (graphics !== state.graphics) {
      graphics = state.graphics
      if (graphics === 'quality') photo?.releaseRoom()
      refocusLight = dirty = true
    }
    if (play?.sync(eye, dt, release, spawn)) dirty = true
    if (play && students) students.network(true, !!play.holding)
    const held = (code: string) => (keys.has(code) ? 1 : 0)
    const horizontal = held('KeyD') - held('KeyA')
    const forward = held('KeyW') - held('KeyS') + held('ArrowUp') - held('ArrowDown')
    const u = horizontal + stick[0],
      v = forward - stick[1]
    const rotate = held('ArrowRight') - held('ArrowLeft')
    if (state.driving && cart) {
      const turn = clamp(u + rotate + Number(pedals.has('right')) - Number(pedals.has('left')), -1, 1)
      const gas = clamp(v + Number(pedals.has('go')) - Number(pedals.has('back')), -1, 1)
      const brake = !!held('Space') || pedals.has('brake')
      const boost = !!held('ShiftLeft') || !!held('ShiftRight')
      if (
        !state.paused &&
        (gas ||
          turn ||
          brake ||
          car.steer ||
          car.speed ||
          car.bump > 0.001 ||
          cart.moving ||
          coast > 0 ||
          state.braking)
      ) {
        car.update(dt, { gas, turn, brake, boost })
        if (car.speed || turn || gas) coast = 0.85
        else coast = Math.max(0, coast - dt)
        followAngle += shortest(car.heading - followAngle) * (1 - Math.exp(-dt * 4.3))
        if (Math.abs(car.speed) > 0.2 && touches.size === 0 && t - lastLook > 880) orbit *= Math.exp(-dt * 3.7)
        state.speed = Math.round(car.speed * 3.6)
        state.braking = car.braking
        cart.pose(car, dt)
        dirty = true
      }
    } else if (!state.paused && !play?.blocked && !(play && document.hidden)) {
      if (rotate) {
        yaw += rotate * dt * 1.64
        state.auto = false
        dirty = true
      }
      if (state.avatar && students && chase) {
        if (mouseDownAt !== undefined && t - mouseDownAt > 145) {
          mouseDownAt = tap = undefined
          grab(true, 'mouse')
        }
        const input = avatarInput(
          horizontal,
          forward,
          stick,
          yaw,
          keys.has('ShiftLeft') || keys.has('ShiftRight'),
          students.stride.walkSpeed,
        )
        if (play?.frozen) input[0] = input[1] = 0
        if (input[0] || input[1]) {
          if (path.length) stopRoute()
          state.auto = false
        }
        if (state.auto) {
          autoMove(dt, t)
          students.follow(eye, dt)
        } else if (students.walk(eye, input, dt)) dirty = true
        if (state.grabbing && !students.grabbing) stopGrabbing()
        play?.party(eye, students, input, grabs.size > 0)
        state.holding = holding()
        state.anchored = students.anchored
        const motion = students.motion()
        state.attack = motion?.attack
        state.airborne = motion?.air
        state.sprinting = students.sprinting
        if (!state.holding && chargeAt !== undefined) {
          chargeAt = undefined
          chargeSource = undefined
          state.charging = false
        }
        if (chase.advance(students.stride, dt, reduced.matches, motion?.elevation)) dirty = true
      } else if (walker && state.walking) {
        if (path.length && (horizontal || forward || Math.hypot(...stick) > .08)) stopRoute()
        if (state.auto) autoMove(dt, t)
        play?.sight(walker, yaw, pitch, reduced.matches)
        const changed = walker.update(dt, {
          side: u, forward: v, yaw, guided: state.auto, reduced: reduced.matches,
          run: keys.has('ShiftLeft') || keys.has('ShiftRight') || (!state.cs2 && Math.hypot(...stick) > .94),
          crouching: keys.has('ControlLeft') || keys.has('ControlRight'),
          manualHop: state.manualHop,
          touches: bladeContact,
        }, eye, canWalk, floor)
        if (photo && !play && state.cs2 && walker.match.throwable && walker.match.shot && !walker.match.shot.dry) {
          grenades ??= ordnance(matchLayer, floor, world.obstacles, !!photo.budget, photo.clouds)
          grenades.launch(walker, eye, yaw, pitch)
        }
        if (play?.shooter(eye, walker, yaw, u, v, !!(held('ShiftLeft') || held('ShiftRight')),
          !!(held('ControlLeft') || held('ControlRight')), photo?.uniforms?.agents.indexOf(photo.uniforms.agent))) showPace()
        if (changed) {
          // The paved main square in ground.ts, including the fountain court.
          const tile = !city && Math.abs(eye[0]) <= 33 && eye[1] >= 10 && eye[1] <= 91
          photo?.audio?.update(walker, tile)
          showPace()
          if (state.cs2 && walker.match.shot !== lastDischarge && water?.nearby) dirty = true
          if (changed === 'hands') hands = true
          else dirty = true
        }
      } else if (u || v) {
        const step =
          ((state.walking ? 5 : dist * 0.46) *
            dt *
            (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.3 : 1)) /
          Math.max(1, Math.hypot(u, v))
        move((Math.cos(yaw) * u + Math.sin(yaw) * v) * step, (Math.sin(yaw) * u - Math.cos(yaw) * v) * step)
      } else if (state.auto) autoMove(dt, t)
    }
    if (play) {
      if (state.paused || document.hidden) play.idle(eye)
      if (state.cs2 && play.updateDeath(camera, world.obstacles, t,
        state.paused || document.hidden ? undefined : photo?.audio?.defeat)) dirty = true
      if (play.death && !state.paused && t - play.death.hit.time < reported * 1000 + 80) dirty = true
    }
    if (state.cs2 && state.walking && !state.paused && !document.hidden) {
      if (photo && (state.throwable || play?.room.projectiles?.length)) {
        grenades ??= ordnance(matchLayer, floor, world.obstacles, !!photo.budget, photo.clouds)
        if (state.weaponId === smoke) photo.prepareSmoke(renderer, scene, camera)
        void grenades.prepare()
      }
      const updated = grenades?.update(dt, camera, yaw, play?.room.projectiles, photo?.audio?.report)
      if (updated === 'smoke' && !photo?.clouds.opaque && !play?.death) mist = true
      else if (updated) clients = true
      if (grenades) state.flash = grenades.flash
    } else if (!state.cs2 && grenades) {
      grenades.dispose()
      grenades = undefined
      state.flash = 0
      dirty = true
    }
    // Number plates also need the local fallback grid when connected to a
    // room that still sends just the smoke canister.
    if (play && !state.paused && !document.hidden &&
        play.roster.update(play.room, t, dt, camera, photo?.audio?.report, photo?.audio?.fall,
          photo?.casters(camera, sun))) clients = true
    // Once the fade reaches solid black the report itself is a DOM layer.
    // Keep the simulation, network input and audio ticking above, but
    // hold the finished frame until respawn, a new report or a resize.
    const report = photo && state.cs2 && play?.death && t - play.death.hit.time >= reported * 1000
      ? play.death : undefined
    if (report) {
      if (report !== heldReport) {
        // Do not spend a full scene pass (or reuse temporal history)
        // to display an opaque black frame.
        const colour = renderer.getClearColor(new T.Color())
        const alpha = renderer.getClearAlpha()
        renderer.setRenderTarget(null)
        renderer.setClearColor(0, 1)
        renderer.clear(true, false, false)
        renderer.setClearColor(colour, alpha)
        heldReport = report
      }
      raf = requestAnimationFrame(tick)
      return
    }
    if (heldReport) dirty = true
    heldReport = undefined
    // Only live poses or ordnance changed. A spawn, a hit or any
    // independent world change still requests a new environment.
    // Handsets have no desktop graphics selector. Their standard
    // budget can share a stationary camera, the recovery budget cannot.
    const cacheRoom = photo?.budget ? !photo.budget.lite : state.graphics === 'balanced' || state.graphics === 'speed'
    const players = clients && !dirty && play && !play.death && state.cs2 && !state.paused && cacheRoom &&
      !walker?.preview && !walker?.inspecting &&
      walker?.zoom === 1 ? matchLayer : undefined
    if (clients) dirty = true
    // Culling changes the set of shadow casters as the lens moves.
    // Refresh once with the final framing, before ambient animation can
    // mark a stationary view dirty. Preset jumps already refresh in draw.
    if (photo) {
      if (state.walking && (photo.lightingChanged() || photo.caster.pending)) dirty = true
      if (settleLight && !dirty) {
        refocusLight = true
        dirty = true
      }
      settleLight = dirty && !refocusLight
    }
    if (!document.hidden && town?.refresh?.()) dirty = true
    if (!state.paused && !document.hidden && water?.effects?.advance(dt)) dirty = true
    if (!state.paused && !reduced.matches && !document.hidden) {
      const visible = water?.animate(dt) ?? town?.animate?.(dt, camera)
      if (world.grove) world.grove.breeze.x += dt
      const fountain = jets?.(dt, camera)
      const playing = students?.animate(dt, camera)
      const ambience = photo?.animate()
      const interval = visible && photo ? 1000 / 30 - 0.7 : 1000 / 24
      if ((playing || visible || fountain || ambience || plants) && t - lastWater >= interval) dirty = true
    }
    if (!state.paused && students?.reaction(camera, reduced.matches)) dirty = true
    const adapting = photo && !state.paused && !document.hidden && photo.adapt(dt)
    // Only pace fast foreground play. Input, physics, the room and the
    // sound system all advance above even when a newer pose may replace
    // this one. A new discharge can exist for just one simulation step.
    const pace = state.cs2 && !play?.death && !state.paused && !document.hidden && !walker?.preview &&
      layers?.fast(dt * 1000) ? layers : undefined
    const shot = walker?.match.shot
    const direct = previewChanged || (shot && shot !== lastDischarge && !shot.dry)
    if (dirty || water?.pending || photo?.pending()) {
      if (pace && !direct && !pace.ready(t, true)) {
        deferredMist = mist
        // Preserve invalidation, including the last pose of a player
        // who stopped moving while the GPU was busy.
        if (players) {
          deferred = 'clients'
          dirty = false
        } else dirty = true
      } else {
        lastWater = t
        draw(players)
        previewChanged = false
        deferredMist = false
        deferred = undefined
        pace?.submitted(t)
      }
    } else if (photo && !document.hidden) {
      const discharge = mist && !play && traceDischarge()
      const pose = state.tactical && !play?.death &&
        (previewChanged || (!state.paused && (hands || deferred === 'hands' || photo.settling())))
      const adapt = adapting || (deferred === 'exposure' && !state.paused)
      if (mist || pose || adapt) {
        const action = walker?.match.playing
        const active = !!(state.inspecting || state.aiming || firing !== undefined ||
          (action && action !== 'draw') || (mist && play))
        const queue = active || direct ? pace : layers
        if (queue && !direct && !discharge && !queue.ready(t, active)) {
          // Disposal can be the last smoke update. Keep it until the
          // cached composite has actually cleared the old density.
          deferredMist = mist
          deferred = pose ? 'hands' : 'exposure'
        } else {
          const veil = mist && photo.refreshSmoke(renderer, camera)
          deferredMist = false
          if (pose) {
            updateCaster()
            photo.redrawHands(renderer, camera)
            previewChanged = false
          } else if (veil || adapt) photo.recompose(renderer)
          deferred = undefined
          if (pose || veil || adapt) queue?.submitted(t)
        }
      }
    }
    raf = requestAnimationFrame(tick)
  }
  let lastWidth = 0,
    lastHeight = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio = drawingRatio(w, h, photo?.budget)
    // The observer also fires after the initial explicit resize.
    if (w === lastWidth && h === lastHeight && ratio === renderer.getPixelRatio()) return
    lastWidth = w
    lastHeight = h
    camera.aspect = w / h
    renderer.setDrawingBufferSize(w, h, ratio)
    heldReport = undefined
    dirty = true
  }
  // Several eye-level photographs look up into the trees. Keep dragging
  // from that elevation instead of snapping to the aerial orbit on first
  // contact. A longer arm must still stay clear of the ground.
  function orbitFloor() {
    if (!photo || city || state.overview) return .075
    return Math.min(.075, Math.asin(clamp((1.05 - aim) / Math.max(.1, dist), -.6, 1)))
  }
  function zoom(scale: number) {
    if (state.driving) {
      arm = clamp(arm * scale, 7.4, 38)
      dirty = true
      return
    }
    if (state.avatar && chase) {
      walkDistance = chase.clampDistance(walkDistance * scale)
      dirty = true
      return
    }
    if (state.walking) {
      move(Math.sin(yaw) * (1 - scale) * 6, -Math.cos(yaw) * (1 - scale) * 6)
      return
    }
    dist = clamp(dist * scale, Math.min(view.distance * 0.45, 22), 1650)
    state.overview = dist > (city ? 390 : 550)
    if (photo && !city) pitch = Math.max(pitch, orbitFloor())
    dirty = true
  }
  let tap: XZ | undefined
  let mouse: XZ | undefined
  const canWalk = (x: number, z: number) => paths.free(x, z)
  const directLook = () => !state.paused && freeView(state) &&
    (!photo || (state.tactical && document.pointerLockElement === canvas))
  function down(e: PointerEvent) {
    if (state.paused) return
    const selecting = !touches.size && e.button === 0 && (
      (students && e.pointerType !== 'mouse') ||
      (water?.effects && water.nearby && !state.tactical && !state.driving)
    )
    tap = selecting ? [e.clientX, e.clientY] : undefined
    if (e.pointerType === 'mouse' && directLook()) {
      if (state.avatar && e.button === 0) mouseDownAt = performance.now()
      // Pointer Lock owns the mouse. Capturing it as a drag as well would
      // cancel a held grab when the browser grants the lock.
      mouse = [e.clientX, e.clientY]
      return
    }
    touches.set(e.pointerId, [e.clientX, e.clientY])
    canvas.setPointerCapture(e.pointerId)
  }
  function turn(dx: number, dy: number, pan: boolean, direct: boolean) {
    if (!dx && !dy) return
    if (state.driving) {
      orbit = shortest(orbit + dx * 0.006)
      camPitch = clamp(camPitch + dy * 0.005, 0.12, 1.44)
      lastLook = performance.now()
    } else if (!state.walking && pan) {
      move(
        (-dx * Math.cos(yaw) + dy * Math.sin(yaw)) * dist * 0.001,
        (-dx * Math.sin(yaw) - dy * Math.cos(yaw)) * dist * 0.001,
      )
    } else if (state.walking) {
      // Looking right turns the view right. Touch still drags the scenery.
      const fps = state.tactical && walker
      const rate = fps ? (direct ? .0026 : .0041) * fps.zoom : .005
      yaw += (direct || fps ? dx : -dx) * rate
      pitch = clamp(pitch + dy * (fps ? rate : .004), state.avatar ? -0.08 : -1.38, 1.31)
      walker?.look(dx, dy)
      if (direct) lastLook = performance.now()
      else state.auto = false
    } else {
      yaw += dx * 0.005
      pitch = clamp(pitch + dy * 0.004, orbitFloor(), 1.55)
    }
    dirty = true
  }
  function look(e: MouseEvent, dx: number, dy: number) {
    turn(dx, dy, e.buttons === 2 || (e.shiftKey && !!e.buttons), true)
  }
  function pointerMove(e: PointerEvent) {
    if (state.paused) return
    if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 6) tap = undefined
    if (e.pointerType === 'mouse' && directLook()) {
      if (document.pointerLockElement === canvas) return
      // Use absolute deltas before the first gesture and in embedded
      // browsers without pointer lock. Re-entering starts a fresh sample.
      if (mouse) {
        look(e, e.clientX - mouse[0], e.clientY - mouse[1])
        mouse[0] = e.clientX
        mouse[1] = e.clientY
      } else mouse = [e.clientX, e.clientY]
      return
    }
    mouse = undefined
    const pos = touches.get(e.pointerId)
    if (!pos) return
    if (touches.size === 2 && !state.tactical) {
      const other = Array.from(touches.values()).find((p) => p !== pos)!
      zoom(
        Math.hypot(pos[0] - other[0], pos[1] - other[1]) /
          Math.max(2, Math.hypot(e.clientX - other[0], e.clientY - other[1])),
      )
    } else {
      turn(e.clientX - pos[0], e.clientY - pos[1], e.buttons === 2 || e.shiftKey, false)
    }
    touches.set(e.pointerId, [e.clientX, e.clientY])
  }
  const ac = new AbortController(),
    opts = { signal: ac.signal }
  if (photo) {
    const unlock = () => {
      if (state.tactical && !state.paused) photo.audio?.unlock()
    }
    for (const event of ['pointerdown', 'pointerup', 'keydown']) {
      window.addEventListener(event, unlock, { ...opts, capture: true })
    }
  }
  const inputOn = matchMouse(canvas, () => !!state.cs2 && !state.paused, ac.signal)
  inputOn('pointerdown', down)
  inputOn('pointermove', pointerMove)
  canvas.addEventListener('pointerleave', () => { mouse = undefined }, opts)
  document.addEventListener('pointerlockchange', () => {
    mouse = undefined
    if (typeof firing === 'number' && document.pointerLockElement !== canvas) {
      firing = undefined
      walker?.match.cancelTrigger()
    }
  }, opts)
  inputOn('mousemove', (e) => {
    if (document.pointerLockElement !== canvas || !directLook()) return
    look(e, e.movementX, e.movementY)
  })
  inputOn(
    'pointerup',
    (e) => {
      const start = tap
      tap = undefined
      if (!start || state.paused || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) return
      const rect = canvas.getBoundingClientRect()
      const point = new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      )
      if (students?.greet(point, camera)) dirty = true
      else if (!state.tactical && !state.driving &&
        water?.effects?.impact(camera, point, reduced.matches ? 0.44 : 0.88)) dirty = true
    },
  )
  // Pointer events only report the first button down and the last up.
  // The right button must also work while the left one is still held.
  inputOn('mousedown', (e) => {
    // The unlocked first click belongs to pointer lock, not to the trigger.
    if (state.cs2 && e.button === 0 && document.pointerLockElement === canvas) {
      e.preventDefault()
      trigger(true, 0)
      return
    }
    if (state.tactical && !state.paused && (e.button === 2 || (state.cs2 && e.button === 1))) {
      e.preventDefault()
      if (state.cs2 && walker?.match.canAltFire) trigger(true, e.button, true)
      else if (state.cs2 && walker?.match.alternate) footAction('alternate')
      else if (state.cs2) footAction('inspect')
      else walker?.focus(true)
      return
    }
    if (!state.avatar || state.paused) return
    // Some browsers send only mouse events under lock. A compatibility
    // mousedown generated after a touchscreen tap must not start an attack.
    if (e.button === 0 && document.pointerLockElement === canvas) mouseDownAt ??= performance.now()
    if (e.button === 1 || e.button === 2) {
      tap = mouseDownAt = undefined
      e.preventDefault()
      if (e.button === 1) attack('headbutt')
      else if (holding()) charge('mouse')
      else attack('kick')
    }
  })
  inputOn('mouseup', (e) => {
    if (typeof firing === 'number' && e.button === firing) trigger(false, firing)
    if (state.tactical && e.button === 2) walker?.focus(false)
    if (e.button === 2 && chargeSource === 'mouse') toss()
    if (e.button === 0) {
      if (mouseDownAt !== undefined && !students?.grabbing && performance.now() - mouseDownAt <= 145) attack('punch')
      mouseDownAt = undefined
      grab(false, 'mouse')
    }
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    touches.delete(e.pointerId)
    if (e.pointerType === 'mouse') {
      mouseDownAt = undefined
      grab(false, 'mouse')
    }
  }, opts)
  canvas.addEventListener('pointercancel', e => {
    tap = undefined
    if (e.pointerType === 'mouse' && typeof firing === 'number') {
      firing = undefined
      walker?.match.cancelTrigger()
    }
    stopGrabbing()
  }, opts)
  inputOn('auxclick', (e) => {
    if (state.avatar) e.preventDefault()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  }, opts)
  inputOn('contextmenu', (e) => e.preventDefault())
  let lastWheel = -Infinity
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state.paused || e.defaultPrevented) return
      e.preventDefault()
      if (state.tactical) {
        if (!walker || !state.walking || play?.blocked || document.hidden) return
        if (e.metaKey || !e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
        const direction = e.deltaY > 0 ? 'down' : 'up'
        // Each notch is a separate tap. The swap cooldown would discard
        // inputs near touchdown, and a tap must not release a held Space.
        if (state.cs2 && jumpsOnWheel(state.wheelJump, direction)) {
          // Pinch gestures set ctrlKey without pressing the crouch key.
          if (e.ctrlKey && !keys.has('ControlLeft') && !keys.has('ControlRight')) return
          if (path.length || state.auto) stopRoute()
          walker.motion.jump('tap', Math.max(0, e.timeStamp - lastTime) / 1000)
          return
        }
        if (e.ctrlKey) return
        // A trackpad flick can send inertial ticks for longer than a swap.
        if (e.timeStamp - lastWheel > 150) footAction(state.cs2 ? (direction === 'down' ? 'next' : 'previous') : 'swap')
        lastWheel = e.timeStamp
        return
      }
      zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0018))
    },
    { ...opts, passive: false },
  )
  function trick(action: 'jump' | 'roll' | 'drop') {
    if (!state.avatar || state.paused) return
    if (action === 'drop') state.auto = false
    if (play?.frozen) return
    if (students?.trick(action) && action !== 'drop') play?.action(action)
    if (!students?.grabbing) stopGrabbing()
  }
  function attack(action: Attack) {
    if (!state.avatar || state.paused || !students || chargeAt !== undefined) return
    if (path.length || state.auto) stopRoute()
    if (play?.frozen) return
    if ((play || action === 'punch') && holding()) toss(.9)
    else if (students.attack(action)) {
      play?.action(action === 'headbutt' && students.sprinting ? 'roll' : action)
      dirty = true
    }
  }
  const matchKeys: Record<string, FootAction> = {
    KeyC: 'crouch', KeyQ: 'swap', KeyR: 'reload',
    Digit1: belt[0], Digit2: belt[1], Digit3: belt[2], Digit4: gearSlots[3], KeyX:'alternate',
  }
  const footKeys: Record<string, FootAction> = {
    ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'slide', KeyF: 'inspect', KeyI: 'inspect',
    KeyQ: 'swap', Digit1: 'HK416', Digit2: 'MP9',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      const attackKey =
        state.cs2 &&
        (e.code === 'KeyJ' || (walker?.match.canAltFire && (e.code === 'KeyX' || e.code === 'KeyK')))
      if (
        state.paused ||
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        (e.ctrlKey &&
          !attackKey &&
          !(state.cs2 && /^(Control(Left|Right)|Key[WASDFIRKQX]|Digit[1-4]|Space)$/.test(e.code))) ||
        e.target instanceof HTMLInputElement ||
        document.querySelector('.tour [role=dialog]')
      )
        return
      if (walker && state.walking) {
        if (!play && !hasArsenal && photo && state.cs2 && !walker.preview && (e.code === 'Digit4' || e.code === 'Digit5')) {
          e.preventDefault()
          if (!e.repeat) {
            if (e.code === 'Digit4') photo.prepareSmoke(renderer, scene, camera)
            grenades ??= ordnance(matchLayer, floor, world.obstacles, !!photo.budget, photo.clouds)
            grenades.toss(walker, eye, yaw, pitch, e.code === 'Digit4' ? smoke : he)
            dirty = true
          }
          return
        }
        if (e.code === 'Space') {
          if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
          e.preventDefault()
          if (!e.repeat) {
            if (state.cs2) holdJump(true, e.timeStamp, 'keyboard')
            else footAction('jump')
          }
          return
        }
        if (state.cs2 && (e.code === 'KeyF' || e.code === 'KeyI')) {
          e.preventDefault()
          if (!e.repeat) holdInspect(true, e.timeStamp)
          return
        }
        if (attackKey) {
          e.preventDefault()
          if (!e.repeat) {
            // In the sample kit the practice ray works without firing tracks.
            if (!play && !hasArsenal && e.code === 'KeyJ' && !walker.preview && !walker.match.magazine &&
                !walker.match.melee && walker.match.item !== belt[2]) grenades?.pierce(camera, walker.match.spec)
            else trigger(true, e.code, e.code !== 'KeyJ')
          }
          return
        }
        if (state.cs2 && e.ctrlKey) e.preventDefault()
        const action = state.tactical && (state.cs2 ? matchKeys : footKeys)[e.code]
        if (action && !e.repeat) footAction(action, e.timeStamp)
      }
      if (state.avatar && ['KeyI', 'KeyJ', 'KeyK', 'KeyL'].includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) {
          if (e.code === 'KeyI') grab(true, 'keyboard')
          else if (e.code === 'KeyJ' && holding()) charge('keyboard')
          else attack(e.code === 'KeyJ' ? 'punch' : e.code === 'KeyK' ? 'kick' : 'headbutt')
        }
        return
      }
      if (
        state.avatar &&
        (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyQ') &&
        !(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible') && e.code === 'Space')
      ) {
        e.preventDefault()
        if (!e.repeat) trick(e.code === 'Space' ? 'jump' : e.code === 'KeyQ' ? 'drop' : 'roll')
        return
      }
      if (state.driving && e.code === 'KeyR' && !e.repeat) reset()
      if (e.code.startsWith('Arrow') || (state.driving && e.code === 'Space')) e.preventDefault()
      keys.add(e.code)
    },
    opts,
  )
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
    if (e.code === 'Space') holdJump(false, e.timeStamp, 'keyboard')
    if (e.code === firing) trigger(false, firing)
    if (e.code === 'KeyF' || e.code === 'KeyI') holdInspect(false, e.timeStamp)
    if (e.code === 'KeyI') grab(false, 'keyboard')
    if (e.code === 'KeyJ' && chargeSource === 'keyboard') toss()
  }, opts)
  window.addEventListener(
    'blur',
    () => {
      release()
      if (state.driving && cart) {
        car.stop()
        cart.pose(car, 0)
        state.speed = 0
        state.braking = false
        dirty = true
      }
      state.auto = false
    },
    opts,
  )
  const resizer = new ResizeObserver(resize)
  resizer.observe(canvas)
  resize()
  // Apply a shuttle transfer or deep link before the first reflection,
  // sun shadow and colour passes. Overview needs the measured aspect.
  const { place, mode, preset, actor } = arrival ?? {}
  if (students && chase) {
    // Old mode links still identify the right landmark. An explicit
    // character or a former portrait link also selects its partner.
    const landscape = place ? undefined : plants?.arrival(preset)
    stand(landscape ?? place ?? places[0])
    const partner = encounters.find(e => e.solo && e.solo === (actor ?? preset))
    chooseFriend(partner?.solo ?? 'nemo')
    if (landscape) {
      pitch = landscape.tilt * rad
      walkDistance = landscape.distance
    }
    if (mode === 'orbit' && place?.name === nemoView.name &&
      (preset === 'grab-head' || preset === 'grab-feet' ||
        preset === 'attack' || preset === 'attack-run' || preset === 'attack-ball')) {
      const head = preset === 'grab-head'
      const combat = preset !== 'grab-head' && preset !== 'grab-feet'
      students.practice(eye, combat ? preset : head ? 'head' : 'feet')
      chase.begin(camera, true, students.belly)
      // Hold both players in view for the lift or recoil. Start the
      // longer approach behind the player so W runs straight at the mark.
      const portrait = camera.aspect < .83
      if (preset === 'attack-ball') {
        yaw = portrait ? .32 : .79
        pitch = .39
        walkDistance = portrait ? 13 : 10.85
      } else if (combat) {
        yaw = preset === 'attack-run' ? 0 : portrait ? .65 : 1.18
        pitch = preset === 'attack-run' ? .39 : portrait ? .35 : .26
        walkDistance = portrait ? 11.9 : canvas.clientHeight <= 420 ? 10.6 : 8.55
      } else {
        yaw = (portrait ? .69 : 1.23) - (head ? 0 : pi)
        pitch = portrait ? .38 : .28
        walkDistance = portrait ? 12.4 : head ? 9 : 10.4
      }
    }
  } else {
    if (mode === 'overview') overview()
    else if (mode === 'drive') drive(place ?? places[0])
    else if ((mode === 'cod' || mode === 'cs2') && walker) {
      stand(place ? gym?.arrival(place, preset ?? null) ?? place : places[0])
      tactical(mode)
    } else if (mode === 'walk' || (place?.indoor && mode === null)) {
      const entryView = place ?? places[0]
      stand(gym?.arrival(entryView, preset ?? null) ?? entryView)
    } else if (place) see(photo?.viewpoint(place, preset ?? null) ?? place)
    else see(places[0])
  }
  const preparing = draw()
  const ready = preparing?.then(() => {
    if (ac.signal.aborted) return
    draw()
    raf = requestAnimationFrame(tick)
  })
  if (!preparing) raf = requestAnimationFrame(tick)
  return {
    ready,
    setRoom,
    prepareMatch: (build: FieldPrograms) => photo?.prepareMatch(renderer, scene, camera, build),
    see,
    tactical,
    footAction,
    holdJump,
    holdInspect,
    trigger,
    personalModels,
    equipWeapon,
    cancelEquip: () => photo?.cancelEquip(),
    toggleSound,
    chooseFriend,
    grab,
    toss,
    attack,
    trick,
    stand,
    navigate,
    overview,
    zoom,
    stopRoute,
    drive,
    dismount,
    reset,
    release,
    visitGym() {
      if (court && gym) stand(state.inGym ? court : gym.arrival(court, 'inside'))
    },
    pedal(action: string, down: boolean) {
      if (down) pedals.add(action)
      else pedals.delete(action)
    },
    plan() {
      const position = state.driving ? car.pos : state.walking ? eye : null
      const origin = position ?? paths.nearest(places[1].stand)
      return {
        blocks: world.blocks,
        companion: !!students,
        places,
        campus: city?.campus,
        trees,
        position,
        heading: state.driving ? car.heading : yaw,
        preview: (p: View) => paths.route(origin, paths.nearest(destination(p))),
      }
    },
    current: () => (state.driving ? nearest(car.pos) : view),
    faceNorth() {
      if (state.driving) {
        orbit = shortest(-followAngle)
        lastLook = performance.now()
      }
      yaw = 0
      dirty = true
    },
    steer(x: number, y: number) {
      stick = [x, y]
    },
    dispose() {
      cancelAnimationFrame(raf)
      play?.room.close()
      play?.dispose(students)
      grenades?.dispose()
      ac.abort()
      resizer.disconnect()
      layers?.dispose()
      water?.dispose()
      photo?.dispose()
      finish?.dispose()
      plants?.dispose()
      paving?.dispose()
      meadow?.dispose()
      world.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      // This canvas is leaving the page. Release the mobile context before
      // another campus allocates its own drawing buffer.
      if (photo?.budget && !renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}
