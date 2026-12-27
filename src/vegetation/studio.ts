import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createWind } from './wind'
import { grassField } from './field'
import { leafCards, leafPrint } from './crown'
import { bark, branchMotion, crownMaterial, swayDepth } from './trees'
import { treePortrait } from './distance'
import { hillside, horizon, terrain } from './land'
import { daisies, moonGarden, motes } from './details'

export type View = 'hill' | 'tree' | 'grass'
export const features = ['transfer', 'tone', 'transmission', 'flutter', 'variety', 'comb', 'shine'] as const
export type Feature = (typeof features)[number]

export function studio(canvas: HTMLCanvasElement) {
  const compact = Math.min(innerWidth, innerHeight) < 600 || window.matchMedia('(pointer: coarse)').matches
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const wind = createWind(),
    u = wind.uniforms
  const camera = new T.PerspectiveCamera(42, 1, 0.045, 180)
  const scene = new T.Scene()
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = false
  controls.rotateSpeed = 0.62
  controls.zoomSpeed = 0.81
  const sun = new T.DirectionalLight('#ffefbf', 2.17)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048)
  const box = sun.shadow.camera
  box.left = box.bottom = -9.3
  box.top = box.right = 9.3
  box.near = 0.2
  box.far = 61
  box.updateProjectionMatrix()
  sun.shadow.normalBias = 0.022
  sun.shadow.bias = -0.00015
  const dome = horizon(),
    fill = new T.HemisphereLight('#cfecff', '#f2c9c5', 1.64)
  const day = new T.Group(),
    night = new T.Group(),
    tree = new T.Group(),
    flower = new T.Group()
  const swarm = motes()
  const mist = new T.FogExp2('#b4eee7', 0.016)
  scene.add(day, night, tree, sun, fill, dome, swarm)
  const atlas = leafPrint()
  const portrait = treePortrait(renderer, atlas, wind)
  hillside(day, wind, portrait.texture, compact)
  moonGarden(night)
  daisies(flower)
  day.add(flower)
  let view: View = 'hill',
    dirty = true,
    paused = reduced.matches,
    frame = 0
  let windStrength = 0.96,
    sunAngle = -63,
    lastShadow = -10
  const leaves = new T.Mesh(leafCards('garden'), crownMaterial(atlas, wind))
  const trunk = new T.Mesh(bark(), new T.MeshLambertMaterial({ vertexColors: true }))
  branchMotion(trunk.material, wind)
  leaves.castShadow = trunk.castShadow = true
  leaves.customDepthMaterial = swayDepth(wind, atlas)
  trunk.customDepthMaterial = swayDepth(wind)
  tree.add(leaves, trunk)
  const field = grassField(day, wind, {
    compact,
    ground: terrain,
    height: (x, z) =>
      view === 'grass' ? 0.482 : 0.394 * T.MathUtils.smoothstep(Math.sqrt(x * x + z * z), 0.39, 1.6),
  })
  const palettes: Record<Feature, boolean> = {
    transfer: true,
    tone: true,
    transmission: true,
    flutter: true,
    variety: true,
    comb: true,
    shine: true,
  }
  let comparison = false
  function apply() {
    const active = (flag: Feature) => +(palettes[flag] && !comparison)
    u.uTransfer.value = active('transfer')
    u.uTone.value = +palettes.tone
    u.uTransmission.value = +palettes.transmission
    u.uFlutter.value = +palettes.flutter
    u.uVariety.value = active('variety')
    u.uComb.value = active('comb')
    u.uShine.value = active('shine')
    u.uWind.value = windStrength
    const a = (sunAngle * Math.PI) / 180
    sun.position.set(Math.sin(a), 0.79, Math.cos(a)).normalize().multiplyScalar(27)
    u.uSun.value.copy(sun.position).normalize()
    renderer.shadowMap.needsUpdate = true
    dirty = true
  }
  function frameView() {
    const portrait = camera.aspect < 0.88
    const widthFactor = Math.max(1, 0.96 / camera.aspect)
    camera.fov = 42
    camera.updateProjectionMatrix()
    controls.maxPolarAngle = 1.525
    controls.minPolarAngle = 0.185
    if (view === 'hill') {
      controls.target.set(portrait ? 0 : 1.32, 3.57, 0)
      camera.position.set(portrait ? 0 : 1.32, 3.09, 15.68 * Math.pow(widthFactor, 0.68))
      controls.minDistance = 4.3
      controls.maxDistance = 34
    } else if (view === 'tree') {
      const k = Math.max(1, 1.11 / camera.aspect)
      controls.target.set(0, 2.83, 0)
      camera.position.set(0.53, 2.83 + 3.25 * k, 17.88 * k)
      controls.minDistance = 4.3
      controls.maxDistance = Math.max(36, 19 * k)
    } else {
      controls.target.set(1.46, 0.46, 1.74)
      camera.position.set(1.46, 5.73, 7.77)
      controls.minDistance = 0.88
      controls.maxDistance = 23
      controls.maxPolarAngle = 1.458
    }
    controls.update()
    dirty = true
  }
  function select(next: View) {
    const isNight = next === 'tree'
    if ((view === 'grass') !== (next === 'grass')) field.invalidate()
    view = next
    tree.visible = next !== 'grass'
    day.visible = !isNight
    night.visible = isNight
    flower.visible = next === 'hill'
    scene.fog = isNight ? null : mist
    swarm.visible = next !== 'grass'
    dome.material.uniforms.uNight.value = Number(isNight)
    swarm.material.uniforms.uDusk.value = Number(isNight)
    fill.color.set(isNight ? '#81adff' : '#cceaff')
    fill.groundColor.set(isNight ? '#ab7da4' : '#f1d3a1')
    fill.intensity = isNight ? 1.52 : 1.8
    sun.intensity = isNight ? 3.54 : 2.32
    renderer.shadowMap.needsUpdate = true
    frameView()
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (w === 0 || h === 0) return
    const reframe = Math.abs(camera.aspect - w / h) > 0.105
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(compact ? 1.53 : 1.7, window.devicePixelRatio, 1950 / w, 1540 / h))
    renderer.setSize(w, h, false)
    if (reframe) frameView()
    dirty = true
  }
  function draw() {
    dome.position.copy(camera.position)
    camera.updateMatrixWorld()
    if (day.visible) field.update(camera)
    if (u.uClock.value - lastShadow > 0.071) {
      if (tree.visible) renderer.shadowMap.needsUpdate = true
      lastShadow = u.uClock.value
    }
    renderer.render(scene, camera)
    dirty = false
  }
  function change() {
    dirty = true
  }
  controls.addEventListener('change', change)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  let previous = performance.now(),
    last = 0
  function animate(t: number) {
    const dt = Math.max(0, Math.min(0.1, (t - previous) / 1000))
    previous = t
    if (!document.hidden) {
      if (!paused) {
        u.uClock.value += dt
        swarm.material.uniforms.uTime.value = u.uClock.value
        swarm.material.uniforms.uWind.value = u.uWind.value
      }
      if (dirty || (!paused && t - last >= 1000 / (compact ? 35 : 65))) {
        draw()
        last = t
      }
    }
    frame = requestAnimationFrame(animate)
  }
  function motionChange() {
    paused = reduced.matches
  }
  reduced.addEventListener('change', motionChange)
  u.uClock.value = 1.38
  resize()
  apply()
  select('hill')
  draw()
  frame = requestAnimationFrame(animate)
  return {
    select,
    reset: frameView,
    setFeature(key: Feature, on: boolean) {
      palettes[key] = on
      apply()
    },
    compare(on: boolean) {
      comparison = on
      apply()
    },
    light(degrees: number) {
      sunAngle = degrees
      apply()
    },
    wind(power: number) {
      windStrength = power
      apply()
    },
    pause(on: boolean) {
      paused = on
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change', motionChange)
      controls.removeEventListener('change', change)
      controls.dispose()
      field.dispose()
      scene.traverse((object) => {
        if (object instanceof T.Mesh || object instanceof T.Points || object instanceof T.Sprite) {
          if (object instanceof T.InstancedMesh) object.dispose()
          object.geometry.dispose()
          object.customDepthMaterial?.dispose()
          object.material.map?.dispose()
          object.material.dispose()
        }
      })
      sun.shadow.dispose()
      portrait.dispose()
      wind.dispose()
      renderer.dispose()
    },
  }
}
