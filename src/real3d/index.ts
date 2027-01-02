import { campusPrint } from './campusPrint'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { warmPrograms } from './warmPrograms'
import { prepareView } from './mobileShaders'
import type { FieldPrograms } from '../online/play'
import { campusAsset, mobileBudget, sheets } from './mobile'
import { roomSheet } from './textureLimits'
import { campusTextures, fitSky, compactCampus } from './mobileTextures'
import { smokePrograms } from './smokeScreen'
import { daylightPass } from './daylight'
import type { RenderProfile } from './renderPolicy'
import type { addWater } from '../binhai3d/water'
import { alignSky, cloudField, skyDome } from './skylight'
import { glazing, skyReflection, closeups } from './photographs'
import { gardenPlants } from './shrubForm'
import { clippedHedges } from './hedges'
import { libraryGrove } from './libraryGrove'
import { photoTrees } from './trees'
import { facadeDetail } from './openings'
import { courtWindows } from './courtWindows'
import { elevations } from './elevations'
import { campusSky, readCampusSky, applySky, lobbyLighting } from './irradiance'
import { readLightAtlas, attachAtlas, unwrapPanels } from './lightAtlas'
import { readGroveLight } from './groveLight'
import { barkDetail, libraryDetail, treeStorage } from './treeMaps'
import { sunBounds } from './sunBounds'
import { librarySun } from './librarySun'
import { plantingPlan } from './plantingPlan'
import { canopyKey, canopyTexture, readCanopy } from './canopyAtlas'
import { shadowWind } from './treeShade'
import { shrubLeaves, vineLeaves } from './shrub'
import { plazaPaving } from './plaza'
import { westCourt } from './westCourt'
import { forecourt } from './forecourt'
import { gatehouses } from './gatehouse'
import { gateFinish } from './south'
import { hallFronts } from './hall'
import { lakeWalk } from './lakeWalk'
import { lawnCover } from './lawn'
import { surface } from './surfaces'
import { district } from './district'
import { residences } from './residences'
import { classrooms } from './classrooms'
import { retail } from './retail'
import { courtEquipment } from './basketball'
import { parkedCars } from './parkedCars'
import { stonePool } from './boyu'
import { diningFacades } from './dining'
import { gym } from './gym'
import { stadium } from './stadium'
import { realBinhaiPlaces, viewpoint, walkView } from './viewpoints'
import { walkVisibility } from './visibility'
import { projectedDetail } from '../binhai3d/projectedDetail'
import { FirstPerson, type KitMode } from './firstPerson'
import type { viewRig, fieldAudio } from './viewRig'
import type { CampusLight } from './kit/sunlight'
import type { Equipment } from './kit/equipment'
import type { LocalProp } from './kit/localProp'
import { readLoadout, saveLoadout, weapons } from './arsenal'
import { armSlot, belt, gearSlots, motionIds, type Item, type ModelSlot, type Timing } from './strafe'

const textures = {
  road: 'asphalt_02',
  paver: 'concrete_pavers_02',
  slab: 'concrete_pavement',
  grass: 'leafy_grass',
  soil: 'brown_mud_leaves_01_diff_1k',
  soilNormal: 'brown_mud_leaves_01_nor_gl_1k',
  brick: 'red_brick_03',
  stone: 'brick_wall_003',
  roof: 'clay_roof_tiles',
  render: 'grey_plaster_02',
  bark: 'bark_platanus',
  leaves: 'jacaranda_tree_leaves_diff',
  alpha: 'jacaranda_tree_leaves_alpha',
  brickNormal: 'red_brick_03_normal',
  trimNormal: 'trim-normal',
  tileNormal: 'clay_roof_tiles_normal',
  roadNormal: 'asphalt_02_nor_gl',
  pavingNormal: 'concrete_pavers_02_nor_gl',
  grassNormal: 'leafy_grass_nor_gl',
  barkNormal: 'bark_platanus_nor_gl',
  roadArm: 'asphalt_02_arm',
}

function canopy(mat: T.MeshBasicMaterial, maps: Record<string, T.Texture>) {
  mat.map?.dispose()
  mat.map = maps.leaves
  mat.alphaMap = maps.alpha
  mat.alphaTest = 0.34
  const prior = mat.onBeforeCompile
  mat.onBeforeCompile = (shader, renderer) => {
    prior.call(mat, shader, renderer)
    shader.vertexShader = shader.vertexShader.replace(
      'mvPosition.xy+=position.xy*extent;',
      `
      float angle = dot(instanceMatrix[3].xyz,vec3(12.75,6.33,4.93));
      float c=cos(angle),s=sin(angle);
      mvPosition.xy+=mat2(c,s,-s,c)*position.xy*extent*.76;
    `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      diffuseColor.rgb *= vec3(.94,.94,.84) * (.29+vColor.g*4.3);
    `,
    )
  }
}

export type PhotoScene = Awaited<ReturnType<typeof loadScene>>

export async function loadScene(
  machang: boolean,
  report?: (progress: number) => void,
  initialKit?: KitMode,
  sceneRequests = new AbortController(),
  budget = mobileBudget(),
) {
  sceneRequests.signal.throwIfAborted()
  // Morning on the Binhai avenue. Keep the sun in the sky, the glass,
  // the probe bake and the shadow camera on the same side of the street.
  const sunOffset = machang ? new T.Vector3(-282, 358, -128) : new T.Vector3(322, 269, 320)
  const manager = new T.LoadingManager()
  manager.onProgress = (_, done, total) => report?.((done / total) * (budget ? 0.72 : 1))
  const loader = budget ? campusTextures(budget, sceneRequests.signal, manager) : new T.TextureLoader(manager)
  // A reset on a single CDN stream shouldn't cancel the entire campus.
  // Retry just that asset once, retaining the other completed downloads.
  async function loadRequired<Asset>(source: T.Loader<Asset>, name: string) {
    const path = campusAsset(name, budget)
    try {
      return await source.loadAsync(path)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      await new Promise(resolve => setTimeout(resolve, 250))
      sceneRequests.signal.throwIfAborted()
      return source.loadAsync(path)
    }
  }
  const texture = (name: string) => loadRequired(loader, name)
  const maps: Record<string, T.Texture> = {}
  let models: T.Group | undefined, jacaranda: T.Group | undefined
  let released = false
  const equipment: Partial<Record<KitMode, Equipment>> = {}
  const walker = new FirstPerson()
  function syncMotions() {
    const kit = equipment.cs2
    if (!kit) return
    const labels: typeof kit.labels = {}
    for (const [slot, id] of walker.match.equipped.entries()) {
      const item = gearSlots[slot]!
      const original = kit.builtIn(item)
      if (original) {
        if (id !== slot) labels[item] = weapons[id]!.name
        walker.match.variants.set(item, original.variants)
        walker.match.tracks.set(item, original.timing)
        if (original.profile && !walker.match.magazines.has(item))
          walker.match.magazines.set(item, { ...original.profile, rounds: original.profile.capacity })
        continue
      }
      walker.match.variants.delete(item)
      const actor = kit.personal.get(armSlot(item))
      const prop = kit.personal.get(item)
      if (actor?.rig.anchor === '@integrated') labels[item] = actor.name
      else if (prop) labels[item] = prop.name
      const timing: Timing = {}
      const arms = actor?.library.resolve(item)
      const model = prop?.library.resolve(item)
      for (const kind of motionIds) {
        const seconds = Math.max(arms?.[kind] ?? 0, actor?.rig.anchor === '@integrated' ? 0 : model?.[kind] ?? 0)
        if (seconds) timing[kind] = seconds
      }
      walker.match.tracks.set(item, timing)
    }
    kit.labels = labels
  }
  let audio: ReturnType<typeof fieldAudio> | undefined
  let requested = false
  let atlasData: Uint8Array | undefined
  let skyData: Uint8Array | undefined
  let outer: T.DataTexture | undefined
  let canopyData: Awaited<ReturnType<typeof readCanopy>>
  let crowns: ReturnType<typeof canopyTexture> | undefined
  let detailed: T.Data3DTexture | undefined
  let grove: T.Data3DTexture | undefined
  const dispose = () => {
    released = true
    sceneRequests.abort()
    atlasData = undefined
    skyData = undefined
    canopyData = undefined
    detailed?.dispose()
    grove?.dispose()
    for (const kit of Object.values(equipment)) kit.dispose()
    audio?.dispose()
    Object.values(maps).forEach((t) => t.dispose())
    releaseSources()
  }
  function releaseSources() {
    for (const source of [models, jacaranda]) {
      if (!source) continue
      source.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      // The planting callbacks still reference the container. All live
      // batches now own their attributes, including the shared UV stream.
      source.clear()
    }
    models = jacaranda = undefined
  }
  const files = Object.entries(textures).map(([key, name]) => [key, name + '.jpg'] as const)
  if (!machang) {
    files.push(
      ...Object.entries({
        ...barkDetail,
        ...libraryDetail,
        faceBrick: 'brick-color',
        faceNormal: 'brick-normal',
        faceArm: 'brick-arm',
        faceHeight: 'brick-height',
        north: 'court-north',
        south: 'court-south',
        west: 'court-west',
        east: 'court-east',
      }).map(([key, name]) => [key, name + '.jpg'] as const),
    )
  }
  // A direct link can fetch the kit alongside the city. Other visitors
  // don't request the models or animation code until they switch modes.
  let makeRig: typeof viewRig | undefined
  // equipWeapon can run before the scene's first await has completed. Keep
  // the rig state initialized even when every saved model is already cached.
  let rig: ReturnType<typeof viewRig> | undefined
  let active: KitMode | undefined
  const pending: Partial<Record<KitMode, Promise<void>>> = {}
  // The lightmaps are optional, independent of the equipment request. A late
  // response may populate the cache, but never change the active mode.
  function loadLighting() {
    if (budget || requested || typeof DecompressionStream === 'undefined') return
    requested = true
    readLightAtlas(machang, sceneRequests.signal).then(bytes => {
      if (!released) atlasData = bytes
    }).catch(error => {
      requested = false
      if (!released && import.meta.env.DEV) console.warn('Using sky lighting for this visit', error)
    })
  }
  let spawnsQueued = false
  // Never overlap campus construction with a second set of model images
  // on mobile. The mode selected by the first frame joins the same promise.
  let preparing: Promise<void> | undefined
  let prefetched = !budget && initialKit === 'cs2'
  if (prefetched) loadLighting()
  let changing: AbortController | undefined
  function cancelEquip() {
    changing?.abort()
  }
  async function equipWeapon(id: number, kit = equipment.cs2, remember = true) {
    const w = weapons[id],
      project = kit?.project
    if (!w || !project || !audio || !kit || released) throw Error('Equipment not ready')
    const item = gearSlots[w.slot]!
    if (kit.personal.has(item) || kit.personal.has(armSlot(item))) throw Error('Custom equipment')
    cancelEquip()
    const pending = (changing = new AbortController())
    const signal = pending.signal
    const abort = () => pending.abort()
    sceneRequests.signal.addEventListener('abort', abort, { once: true })
    try {
      if (walker.match.equipped[w.slot] !== id) {
        const [model, sound] = await Promise.allSettled([
          project.prepareWeapon(id, signal),
          audio.prepareWeapon(id, signal),
        ])
        if (model.status === 'rejected') throw model.reason
        let installed = false
        try {
          signal.throwIfAborted()
          if (sound.status === 'rejected') throw sound.reason
          if (active === 'cs2') {
            rig?.dispose()
            rig = undefined
          }
          const data = model.value.apply()
          installed = true
          sound.value()
          walker.match.equip(id, data.profile)
        } finally {
          if (!installed) model.value.dispose()
        }
      }
      if (remember) {
        syncMotions()
        walker.match.drawEquipped(item)
        saveLoadout(walker.match.equipped)
      }
    } finally {
      sceneRequests.signal.removeEventListener('abort', abort)
      if (pending === changing) changing = undefined
    }
  }
  function loadGear(mode: KitMode) {
    return pending[mode] ??= import('./viewRig').then(async module => {
      if (released || sceneRequests.signal.aborted) return
      if (budget) {
        await preparing
        await new Promise(requestAnimationFrame)
        sceneRequests.signal.throwIfAborted()
      }
      // Only desktop overlaps the sound bank with model decoding. A tap
      // during a mobile download must not unlock the wrong bank early.
      const sound = () => audio ??= module.fieldAudio(sceneRequests.signal)
      if (!budget) {
        if (walker.kit === mode) sound().select(mode)
        else void sound().prepare(mode)
      }
      const kit = await module.loadEquipment(mode, sceneRequests.signal, budget)
      if (released) {
        kit.dispose()
        return
      }
      const bank = sound()
      if (budget && walker.kit === mode) bank.select(mode)
      if (kit.project) bank.bind(
        w => kit.builtIn(w.item) ? kit.project?.clipName(w) : undefined,
        belt.map(item => kit.project?.forItem(item).clips.shoot[0]?.name),
      )
      if (mode === 'cs2' && kit.project) {
        // Restore sequentially to bound transient memory on phones. No
        // extra download for players using the standard three slots.
        for (const id of readLoadout()) {
          if (id < 3 || released) continue
          try {
            await equipWeapon(id, kit, false)
          } catch (error) {
            // Keep this slot's default and continue restoring the others.
            if (import.meta.env.DEV && !released) console.warn('Failed to restore equipment', id, error)
          }
        }
        if (released) {
          kit.dispose()
          return
        }
      }
      equipment[mode] = kit
      if (mode === 'cs2') syncMotions()
      makeRig = module.viewRig
    }).catch(error => {
      delete pending[mode]
      throw error
    })
  }
  // Don't hold the campus loading screen at 100% while gear is in flight.
  // On entry tactical() joins this request and owns the loading/error HUD.
  if (initialKit && !budget) void loadGear(initialKit).catch(() => undefined)
  // Start alongside the existing textures. A slow or missing optional
  // download must never hold scene creation or block the first frame.
  let preparingSky = !budget && !machang
  if (!machang) {
    readCanopy(sceneRequests.signal, !!budget).then(data => {
      if (!released) canopyData = data
    }).catch(() => {}) // The original horizon remains available offline.
  }
  if (preparingSky) {
    readCampusSky(sceneRequests.signal).then(data => {
      if (preparingSky && !released) skyData = data
    }).catch(() => {}) // campusSky builds identical fields locally on a miss
  }
  const results = await Promise.allSettled([
    ...files.map(async ([key, file]) => {
      const map = await texture(file)
      // Mortar depth is scalar. Paving roughness and occlusion use RG
      // only, and the ground shaders read only the two normal slopes.
      // Maps bound to Three's standard normalMap keep all three axes.
      if (key === 'faceHeight') map.format = T.RedFormat
      else if (key === 'faceArm' || key === 'roadArm' || key === 'roadNormal' || key === 'grassNormal')
        map.format = T.RGFormat
      else treeStorage(key, map)
      if (key !== 'alpha' && !key.endsWith('Normal') && !key.endsWith('Arm') && !key.endsWith('Height'))
        map.colorSpace = T.SRGBColorSpace
      map.wrapS = map.wrapT = file.startsWith('court-') ? T.ClampToEdgeWrapping : T.RepeatWrapping
      map.anisotropy = key.startsWith('leaves') || key === 'alpha' ? 1 : key.startsWith('face') ? 8 : 4
      maps[key] = map
    }),
    loadRequired(new GLTFLoader(manager), 'campus-trees.glb').then((gltf) => {
      models = gltf.scene
    }),
    ...['ash', 'branches', machang ? 'oak' : 'facades'].map(async (id) => {
      const tex = await texture(id === 'ash' || id === 'oak' ? id + '.png' : 'binhai-' + id + '.webp')
      tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = id === 'facades' ? 8 : 2
      maps[id] = tex
    }),
    ...(machang
      ? []
      : [
          texture(roomSheet).then((map) => {
            map.colorSpace = T.SRGBColorSpace
            maps.interiors = map
          }).catch((error) => {
            // A missing optional sheet must not lock a visitor out of the campus.
            if (import.meta.env.DEV && !sceneRequests.signal.aborted)
              console.warn('Using procedural window interiors', error)
          }),
          ...(import.meta.env.VITE_CAMPUS_PRINTS === '1' ? ['P36', 'P41', 'G05', 'G06'] : []).map(async (key) => {
            const tex = await texture(key + '.jpg')
            tex.colorSpace = T.SRGBColorSpace
            tex.anisotropy = 8
            maps[key] = tex
          }),
          texture('branchlets-v1.png').then((map) => {
            // Linear packed directions, pigment and coverage, not sRGB.
            map.anisotropy = 2
            maps.branchlets = map
          }),
          texture('leaf-veins-v1.png').then((map) => {
            map.anisotropy = 4
            maps.veins = map
          }),
          texture('leaf-frames-v1.png').then((map) => {
            // Frames are lookups, not colours. Averaging across a branch
            // would rotate the veins of unrelated leaves into one another.
            map.generateMipmaps = false
            map.minFilter = T.LinearFilter
            maps.frames = map
          }),
          readGroveLight(sceneRequests.signal)
            .then((field) => {
              grove = field
            })
            .catch((error) => {
              if (import.meta.env.DEV && !sceneRequests.signal.aborted)
                console.warn('Using the campus sky for vegetation', error)
            }),
          loadRequired(new GLTFLoader(manager), 'jacaranda.glb').then((gltf) => {
            jacaranda = gltf.scene
          }),
          texture('B08.png').then((map) => {
            map.colorSpace = T.SRGBColorSpace
            maps.pitch = map
          }),
          texture('A18.png').then((map) => {
            map.colorSpace = T.SRGBColorSpace
            maps.main = map
          }),
        ]),
    texture('B06.png').then((map) => {
      map.colorSpace = T.SRGBColorSpace
      maps.crown = map
    }),
    texture(machang ? 'M36.jpg' : 'B05.png').then((map) => {
      map.colorSpace = T.SRGBColorSpace
      if (budget) map.userData.originalSize = sheets?.[machang ? 'M36.jpg' : 'B05.png'] ?? map.userData.originalSize
      maps.photo = map
    }),
    loadRequired(new HDRLoader(manager), 'kloppenheim_06.hdr').then((map) => {
      map.wrapS = T.RepeatWrapping
      map.mapping = T.EquirectangularReflectionMapping
      alignSky(map, sunOffset)
      if (budget) fitSky(map, budget.sky)
      maps.sky = map
    }),
  ])
  if (sceneRequests.signal.aborted) {
    dispose()
    sceneRequests.signal.throwIfAborted()
  }
  for (const result of results)
    if (result.status === 'rejected') {
      dispose()
      throw result.reason
    }
  if (!machang && !maps.P41) {
    for (const key of ['P41', 'G05', 'G06'] as const) maps[key] = campusPrint(key)
  }
  // The brick, court, room and grove maps can first enter the camera together
  // in a turn from the lake. Phones keep the staged, first-view-only path.
  const preload = machang || budget ? undefined : [
    'interiors', 'faceBrick', 'faceNormal', 'faceArm', 'faceHeight',
    ...Object.keys(libraryDetail), 'leaves', 'alpha',
    'north', 'south', 'west', 'east', 'veins',
  ].flatMap(key => maps[key] ?? [])
  const pass = daylightPass(true, preload, budget)
  let warmed: Promise<void> | undefined
  let preparedSmoke = false
  async function warmField(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, build: FieldPrograms | typeof smokePrograms) {
    const signal = sceneRequests.signal
    if (signal.aborted || budget?.lite) return
    const batch: { group?: T.Group; screen: T.Scene; dispose(): void } = build(!!budget)
    signal.addEventListener('abort', batch.dispose, { once: true })
    return warmPrograms(renderer, signal, () => {
      const previous = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(pass.target)
        if (batch.group) renderer.compile(batch.group, camera, scene)
        renderer.compile(batch.screen, camera)
      } finally {
        renderer.setRenderTarget(previous)
      }
    })
  }
  const facades = facadeDetail(maps)
  const court = machang ? courtWindows(maps, facades.mirror) : undefined
  const south = machang ? undefined : gatehouses(maps, facades.mirror)
  const shops = machang ? undefined : retail(maps, facades.mirror)
  const tennis = machang ? undefined : gym(maps)
  const basketball = machang ? undefined : courtEquipment()
  const cars = machang ? undefined : parkedCars(maps)
  const dining = machang ? undefined : diningFacades(maps, facades.mirror)
  const school = machang ? undefined : classrooms(maps, facades.mirror)
  const housing = machang ? undefined : residences(maps, facades.mirror)
  const footprint = { value: new T.Vector2() }
  const dapple = machang ? undefined : shadowWind(sunOffset)
  const cardEye = new T.Vector4(0, 0, 0, 1)
  const trees = photoTrees(models!, maps, !machang, footprint, budget)
  // The light has a different culling volume and sampling grid to the eye.
  // An empty ArrayCamera runs Three's shadow phase without a colour eye.
  // Keep its own frustum clear of the campus to avoid building a second
  // colour queue. The sun still has its original orthographic camera.
  let libraryDepth: ReturnType<typeof librarySun> | undefined
  let shadowOnly: T.ArrayCamera | undefined
  let scratch: T.WebGLRenderTarget | undefined
  function drawSun(renderer: T.WebGLRenderer, scene: T.Scene, view: T.PerspectiveCamera, time: number) {
    if (machang || !renderer.shadowMap.enabled || !renderer.shadowMap.needsUpdate) return
    if (!shadowOnly) {
      shadowOnly = new T.ArrayCamera([])
      shadowOnly.position.y = view.far + 5000
    }
    shadowOnly.layers.mask = view.layers.mask
    const previous = renderer.getRenderTarget()
    const sorted = renderer.sortObjects
    try {
      if (!libraryDepth?.project(sunlight)) libraryTrees?.full(time)
      trees.cast(sunlight, time)
      facades.sun(true)
      detail?.sun(true)
      renderer.sortObjects = false
      renderer.setRenderTarget(scratch ??= new T.WebGLRenderTarget(1, 1, { depthBuffer: false }))
      renderer.render(scene, shadowOnly)
    } finally {
      libraryDepth?.restore()
      trees.restore()
      facades.sun(false)
      detail?.sun(false)
      renderer.sortObjects = sorted
      renderer.setRenderTarget(previous)
    }
  }
  const garden = machang ? undefined : gardenPlants(maps, trees.wind, footprint, budget)
  let gardenVisible = false,
    distant = false
  const hedges = clippedHedges(maps.ash, garden, budget)
  let bounds: ReturnType<typeof sunBounds> | undefined
  let sunlight: T.DirectionalLight
  const usualSun = new T.Color()
  let usualPower = 0
  let street = false
  let light: CampusLight
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  let shrubs: ReturnType<typeof shrubLeaves>
  let groundCover: ReturnType<typeof lawnCover>
  let libraryTrees: ReturnType<typeof libraryGrove> | undefined
  let skyVolume: T.Data3DTexture | undefined
  let lobby: ReturnType<typeof lobbyLighting>
  let visibility: ReturnType<typeof walkVisibility> | undefined
  let detail: ReturnType<typeof projectedDetail> | undefined
  // A pose-only update also needs the last full draw's coverage.
  let nativeView = false
  function hands(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, now: number) {
    if (!makeRig || !walker.kit) return
    const kit = equipment[walker.kit]
    if (!kit) return
    if (active !== walker.kit) {
      rig?.dispose()
      rig = undefined
      active = walker.kit
    }
    rig ??= makeRig(kit, light, pass.target)
    return rig.draw(renderer, camera, walker, now, still.matches, pass.sceneDepth, pass.sampleShift, nativeView)
  }

  return {
    sunOffset,
    budget,
    clouds: pass.clouds,
    matchLayer: pass.people.layer,
    caster: pass.people.local,
    casters: pass.people.casters,
    walker,
    prepareSmoke(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
      if (preparedSmoke || warmed || budget?.lite) return
      preparedSmoke = true
      // In practice mode selection precedes the fuse by at least 1.5 s.
      void warmField(renderer, scene, camera, smokePrograms).catch(error => {
        if (import.meta.env.DEV) console.warn('Using on-demand smoke shaders', error)
      })
    },
    prepareMatch(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, build: FieldPrograms) {
      void pass.clouds.prepare()
      return warmed ??= warmField(renderer, scene, camera, build).catch(error => {
        if (import.meta.env.DEV) console.warn('Using on-demand player shaders', error)
      })
    },
    prepareRespawns(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
      // Desktop already primes the whole campus. Leave the recovery
      // profile on its first-view-only memory budget.
      if (!budget || budget.lite || spawnsQueued || released) return
      spawnsQueued = true
      void prepareView(renderer, pass.target, scene, camera, sceneRequests.signal, 'respawn').catch(error => {
        if (import.meta.env.DEV) console.warn('Using on-demand shaders', error)
      })
    },
    setKit(mode: KitMode | false) {
      walker.kit = mode
      // Two mode changes can fall between renders. Retry a failed atlas
      // on entry even when the last rendered frame was also in this mode.
      if (mode === 'cs2') {
        void pass.clouds.prepare()
        if (!prefetched) loadLighting()
        prefetched = false
      }
    },
    loadGear,
    equipWeapon: (id: number) => equipWeapon(id),
    cancelEquip,
    get audio() { return audio },
    get labels() { return equipment.cs2?.labels },
    get uniforms() { return equipment.cs2?.project?.uniforms },
    syncMotions,
    getProp(item: ModelSlot) { return equipment.cs2?.personal.get(item) },
    prepareProp() { return equipment.cs2?.prepare() },
    presetClips(item: Item) { return equipment.cs2?.builtIn(item)?.choices },
    snapPose() { rig?.snap() },
    setProp(item: ModelSlot, prop?: LocalProp) {
      const kit = equipment.cs2
      if (!kit || released) { prop?.dispose(); return }
      if (active === 'cs2') {
        rig?.dispose()
        rig = undefined
      }
      const previous = kit.personal.get(item)
      if (prop) kit.personal.set(item, prop)
      else kit.personal.delete(item)
      syncMotions()
      previous?.dispose()
    },
    gearReady: () => !!(walker.kit && equipment[walker.kit]),
    settling: () => rig?.settling,
    resetExposure: pass.resetExposure,
    adapt: pass.adapt,
    lightingChanged: () => walker.kit === 'cs2' && !!atlasData,
    // A delayed shadow page must also reach a stationary or reduced-motion
    // camera. Consume it once in render, even if its survey key is stale.
    pending: () => !!canopyData || pass.pending(),
    releaseRoom: pass.releaseRoom,
    constrained: pass.constrained,
    recompose: pass.recompose,
    get sceneDepth() { return pass.sceneDepth },
    get sampleShift() { return pass.sampleShift },
    refreshSmoke(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
      // Only used with a settled lens and valid opaque depth. A cloud
      // behind the camera does not even need a new film composite.
      const { smoking, immersion } = pass.clouds.uniforms
      const wasVisible = smoking.value || immersion.value > 0
      const depth = pass.sceneDepth
      pass.clouds.draw(renderer, camera, sunlight, depth, depth.image.width, depth.image.height)
      return wasVisible || smoking.value || immersion.value > 0
    },
    redrawHands(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
      // Reuse campus colour, depth, bounce and static sun. The lightweight
      // body silhouette can still change when firing or reloading.
      if (walker.kit === 'cs2' && !pass.clouds.opaque) pass.people.draw(renderer, camera, sunlight)
      // Ambient updates and any changes to the lens take the full path.
      pass.compose(renderer, hands(renderer, camera, performance.now()))
    },
    animate: () => trees.near() || !!groundCover?.visible() || gardenVisible,
    render(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera,
      walking = false, reflection?: T.Frustum | null, trim = walking, rippling = false, deathAge?: number,
      preference?: RenderProfile, actors?: T.Group, lake?: ReturnType<typeof addWater>) {
      // An explicit desktop quality selection fixes coverage in every
      // camera. Calls without a selection retain the adaptive default.
      const profile = preference ?? 'quality'
      nativeView = !budget && !machang && preference === 'quality'
      const animatedWater = lake?.nearby
      const match = walking && walker.kit === 'cs2'
      const useBounds = match && profile !== 'quality'
      if (canopyData) {
        if (crowns?.install(canopyData)) {
          // Drop captures made while the streaming page was unavailable.
          // The sharp depth map is unchanged and need not be redrawn.
          bounds?.reset()
          pass.invalidateLighting()
        }
        canopyData = undefined
      }
      crowns?.track(sunlight, camera.position)
      if (!useBounds) bounds?.release()
      if (match) pass.clouds.quality(profile)
      if (match !== street || (match && atlasData)) {
        if (match && atlasData) {
          detailed = attachAtlas(atlasData, skyVolume!)
          atlasData = undefined
        }
        pass.street(match)
        light.volume.value = match && detailed ? detailed : skyVolume!
        lobby?.enable(match && !!detailed)
      }
      if (match !== street) {
        street = match
        if (match) {
          usualSun.copy(sunlight.color)
          usualPower = sunlight.intensity
          // The bake stores irradiance divided by pi. Three applies the
          // Lambert factor in the direct pass, including on the viewmodel.
          sunlight.color.setRGB(1, 1.39 / 1.78, .98 / 1.78)
          sunlight.intensity = Math.PI * 1.78
        } else {
          sunlight.color.copy(usualSun)
          sunlight.intensity = usualPower
        }
      }
      // Keep the shadow, glazing and wind clocks on the campus pass.
      // The live layer still receives fresh poses on every display frame.
      const now = performance.now()
      // Impact particles need the current world depth at the trigger
      // edge. Other frames in fully opaque smoke only need the near lens.
      if (
        match &&
        !renderer.shadowMap.needsUpdate &&
        !walker.preview &&
        !walker.match.contact &&
        walker.match.playing !== 'shoot' &&
        deathAge === undefined &&
        pass.clouds.surrounded(camera)
      ) {
        camera.updateMatrixWorld()
        pass.cover(renderer, camera, () => hands(renderer, camera, now))
        return
      }
      const quiet = distant && !animatedWater && !rippling && reflection === undefined
      if (actors && pass.cached(renderer, camera, now, profile, quiet)) {
        pass.draw(renderer, scene, camera, sunlight, () => hands(renderer, camera, now), deathAge, actors, true)
        return
      }
      const shadow = sunlight.shadow
      footprint.value.set(
        shadow.mapSize.x / (shadow.camera.right - shadow.camera.left),
        shadow.camera.far - shadow.camera.near,
      )
      const screenHeight = renderer.domElement.height
      cardEye.set(camera.position.x, camera.position.y, camera.position.z,
        T.MathUtils.clamp(screenHeight * camera.projectionMatrix.elements[5] / 1440, 0.58, 2.8))
      facades.update(camera, screenHeight)
      tennis?.update(camera.position)
      housing?.update(camera, screenHeight)
      school?.update(camera, screenHeight)
      dining?.update(camera, screenHeight)
      cars?.update(camera)
      basketball?.update(camera)
      shops?.update(camera, screenHeight)
      south?.update(camera, screenHeight)
      hedges.update(camera)
      detail?.(camera, screenHeight)
      shrubs?.(camera.position)
      if (useBounds && renderer.shadowMap.needsUpdate) bounds?.reset()
      dapple?.update(still.matches ? 0 : now / 1000, renderer.shadowMap.needsUpdate)
      const windTime = still.matches ? 0 : now / 1000
      groundCover?.update(camera, still.matches ? 0 : now / 1000)
      if (budget && !preparing) {
        trees.update(camera, windTime, renderer.domElement.height)
        pass.frameHeight(renderer, camera, false)
        report?.(0.8)
        preparing = prepareView(renderer, pass.target, scene, camera, sceneRequests.signal, 'initial',
          fraction => report?.(0.8 + 0.18 * fraction))
        return preparing
      }
      // Finish the shared map outside the mirror's state save/restore.
      // Otherwise a window and the main lens refresh the same sun twice.
      const newSun = renderer.shadowMap.needsUpdate
      drawSun(renderer, scene, camera, windTime)
      libraryTrees?.update(windTime, cardEye)
      // A glass probe looks away from the facade. Compute its own draw
      // list and restore it before the lake and main camera are prepared.
      facades.mirror.update(renderer, scene, camera, now, (view, height, aperture) => {
        const pixels = Math.min(renderer.domElement.height, height)
        const probe = trim && !renderer.shadowMap.needsUpdate ? visibility : undefined
        try {
          probe?.hide(view, undefined, 'window', aperture)
          trees.update(view, windTime, pixels, { skipTree: probe?.skipTree, sort: false, aperture })
          renderer.render(scene, view)
        } finally {
          probe?.restore()
        }
      }, !!budget, newSun)
      const foreground = walking && walker.tactical && deathAge === undefined ? () => hands(renderer, camera, now) : undefined
      // Even adaptive presets return to native coverage for the sight
      // and equipment preview. Handhelds keep their own memory budget.
      const inspect = profile !== 'quality' && walker.inspecting
      const resolve = !machang && trim && !nativeView &&
        (!foreground || (!walker.preview && !inspect && walker.zoom === 1))
      const height = pass.frameHeight(renderer, camera, resolve, rippling, profile, newSun)
      const rings = resolve && !budget ? profile : 'quality'
      const trimView = trim && reflection !== null ? visibility : undefined
      const clip = !renderer.shadowMap.needsUpdate ? trimView : undefined
      try {
        const turn = !!(clip && reflection && lake?.canCaptureTurn)
        // A padded capture sees more trees, at the same screen density.
        // Use the real lens for growth and the expanded one for culling.
        const lens = camera.projectionMatrix.elements[5]
        const padded = pass.widen(
          renderer,
          scene,
          camera,
          !!foreground &&
            reflection !== null &&
            (!budget || reflection === undefined) &&
            !walker.preview &&
            !walker.match.contact &&
            walker.match.playing !== 'shoot' &&
            !clip?.nearWall(camera.position),
          reflection !== undefined && !turn,
        )
        let drawMirror: ReturnType<typeof addWater>['renderPlanned'] | undefined
        try {
          const preview = padded === 'capture' && turn
            ? lake?.planMirror(camera, 'turn')
            : padded === 'reuse' && pass.lastShift && clip ? lake?.planMirror(camera, 'advance') : undefined
          const detail = padded === 'reuse' && !preview
          const mirror = preview ?? (turn ? lake?.reflection() : reflection)
          const reflected = clip ? clip.hide(camera, detail ? undefined : mirror, detail ? 'detail' : 'main') : reflection
          trees.update(camera, windTime, height, { skipTree: clip?.skipTree, mirror: reflected, profile: rings, lens })
          if (preview && reflected) drawMirror = lake?.renderPlanned
        } finally {
          if (padded) pass.narrow(camera)
        }
        gardenVisible = !!garden && !trees.near() && !groundCover?.visible() && garden.inView(camera)
        // Only slow the distant wind while the camera stays fixed. A
        // nearby canopy, hedge, grass patch or active lake keeps its rate.
        if (actors)
          distant =
            !animatedWater &&
            reflection === undefined &&
            !rippling &&
            !trees.close() &&
            !groundCover?.near() &&
            !gardenVisible &&
            !garden?.inView(camera)
        if (!foreground) rig?.park()
        pass.draw(renderer, scene, camera, sunlight, foreground, deathAge, actors, false, drawMirror)
        if (useBounds) bounds?.update(renderer, sunlight)
      } finally {
        clip?.restore()
      }
    },
    places: machang ? undefined : realBinhaiPlaces,
    viewpoint: viewpoint.bind(null, machang),
    walkView: walkView.bind(null, machang),
    arrival: machang
      ? { angle: 164, tilt: 2.5, elevation: 9.4, distance: 57 }
      : { angle: -12, tilt: 5, elevation: 17, distance: 117 },
    vehicle: cars?.drive,
    windows: {
      court,
      photo: maps.photo,
      main: maps.main,
      elevations: maps.facades ? elevations(maps.facades, facades) : undefined,
      residence: housing,
      south: south ? { lodge: south.lodge, finish: (scene: T.Scene) => gateFinish(scene, maps) } : undefined,
      plaza: machang ? undefined : (m: import('../binhai3d/model').Model) => plazaPaving(m, maps),
      plantingPlan: machang ? undefined : plantingPlan,
      westCourt: machang ? undefined : westCourt(),
      vines: machang
        ? undefined
        : (scene: T.Scene, clusters: Parameters<typeof vineLeaves>[2]) =>
            vineLeaves(scene, maps.ash, clusters, cardEye),
      forecourt: machang ? undefined : (m: import('../binhai3d/model').Model) => forecourt(m, maps),
      auditorium: machang ? undefined : (scene: T.Scene) => hallFronts(scene, maps, facades.mirror),
      school,
      dining,
      retail: shops,
      car: cars?.add,
      basketball,
      boyu: machang ? undefined : stonePool,
      gym: tennis,
      stadium: machang ? undefined : stadium(maps),
      branches: trees.plant,
      flower: hedges.flower,
      hedge: hedges.add,
      topiary: hedges.topiary,
      sky: maps.sky,
      fragment: glazing(machang),
      reflection: skyReflection,
      detail: closeups(maps.photo),
    },
    apply(
      scene: T.Scene,
      sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>,
      sun: T.DirectionalLight,
      fill: T.HemisphereLight,
      blocks: import('../binhai3d/model').Footprint[],
    ) {
      sunlight = sun
      tennis?.finish(scene)
      housing?.finish(scene)
      school?.finish(scene)
      dining?.finish(scene)
      cars?.finish(scene)
      basketball?.finish(scene)
      shops?.finish(scene)
      south?.finish(scene)
      court?.finish(scene)
      facades.finish(scene)
      hedges.finish(scene)
      shrubs = shrubLeaves(scene, maps.ash, garden)
      trees.outerBelt(scene, cardEye)
      if (!machang) lakeWalk(scene, maps)

      scene.environment = maps.sky
      scene.environmentIntensity = machang ? 0.36 : 0.38
      sky.material.uniforms = {
        panorama: { value: maps.sky },
        solar: { value: sunOffset.clone().normalize() },
      }
      if (!machang) {
        maps.clouds ??= cloudField()
        sky.material.uniforms.cloudNoise = { value: maps.clouds }
      }
      sky.material.fragmentShader = machang ? skyDome : '#define MORNING_SKY\n' + skyDome
      sun.color.set(machang ? '#fff1e0' : '#ffebcc')
      sun.intensity = machang ? 3.95 : 4.21
      fill.color.set(machang ? '#dceaff' : '#cbe2ff')
      fill.groundColor.set(machang ? '#d8cfc1' : '#dbcebb')
      fill.intensity = machang ? 1.58 : 1.42
      const spray = scene.getObjectByName('clock-court-spray') as
        | T.Mesh<T.BufferGeometry, T.ShaderMaterial>
        | undefined
      const sites = trees.sites()
      if (!machang) {
        libraryTrees = libraryGrove(scene, maps, jacaranda!, footprint, budget)
        sites.push(...libraryTrees.sites)
      }
      releaseSources()
      groundCover = lawnCover(scene, maps, sites, blocks, machang, garden)
      if (garden) garden.beds.length = 0
      preparingSky = false
      const lighting = campusSky(blocks, sites, this.sunOffset, !machang, skyData)
      skyData = undefined
      const forest = machang ? 0 : canopyKey(lighting.key, sites)
      crowns = machang ? undefined : canopyTexture(lighting.horizon, forest, this.sunOffset)
      crowns?.install(canopyData)
      outer = crowns?.map ?? lighting.horizon
      canopyData = undefined
      skyVolume = lighting.volume
      light = {
        sun,
        fill,
        sky: maps.sky,
        environmentIntensity: scene.environmentIntensity,
        volume: { value: skyVolume },
        hall: tennis?.light,
      }
      if (!machang && !budget) bounds = sunBounds(outer)
      const visited = new Set<T.Material>()
      const vegetation = dapple && { field: grove, wind: dapple.uniform }
      scene.traverse((mesh) => {
        if (!(mesh instanceof T.Mesh) || visited.has(mesh.material)) return
        visited.add(mesh.material)
        if (mesh.userData.sprays) canopy(mesh.material, maps)
        else surface(mesh, maps, spray?.material.uniforms.time)
        const panels = !budget && !machang && mesh.userData.surface === 'veined-marble' && unwrapPanels(mesh.geometry)
        if (skyVolume)
          applySky(mesh.material, skyVolume, !machang, outer, footprint, budget ? undefined : light.volume, panels, vegetation, bounds)
      })
      if (!machang && !budget) lobby = lobbyLighting(scene, light.volume, outer, footprint)
      facades.bind()
      if (!machang) district(scene, maps.roof, maps.road, this.sunOffset, maps.branches, budget?.atlasEdge)
      if (budget) compactCampus(scene, budget)
      if (!machang) {
        libraryDepth = librarySun(scene, outer, sunOffset)
        visibility = walkVisibility(scene, blocks, !!budget)
        detail = projectedDetail(scene)
      }
      return { ...lighting, forest }
    },
    dispose() {
      rig?.dispose()
      lobby?.dispose()
      facades.mirror.dispose()
      tennis?.dispose()
      cars?.dispose()
      bounds?.dispose()
      outer?.dispose()
      skyVolume?.dispose()
      scratch?.dispose()
      pass.dispose()
      dispose()
    },
  }
}
