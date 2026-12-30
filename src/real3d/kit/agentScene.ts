import { modelTextures } from '../mobileTextures'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Agent, Wardrobe } from './wardrobe'

function release(model: T.Group) {
  const maps = new Set<T.Texture>()
  const materials = new Set<T.Material>()
  const skeletons = new Set<T.Skeleton>()
  model.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    if (node instanceof T.SkinnedMesh) skeletons.add(node.skeleton)
    node.geometry.dispose()
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material)
  })
  for (const m of materials) {
    for (const v of Object.values(m)) if (v instanceof T.Texture) maps.add(v)
    m.dispose()
  }
  for (const tex of maps) {
    tex.dispose()
    tex.image?.close?.()
  }
  for (const skin of skeletons) skin.dispose()
  model.removeFromParent()
}

// Only mounted inside the character tab. The campus stays paused behind it.
export function agentScene(canvas: HTMLCanvasElement, wardrobe: Wardrobe) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !wardrobe.budget, alpha: true })
  renderer.setPixelRatio(Math.min(wardrobe.budget?.ratio ?? 2, window.devicePixelRatio))
  const view = new T.PerspectiveCamera(27, 1, 0.05, 50)
  const scene = new T.Scene()
  const hemi = new T.HemisphereLight(0xdff2ff, 0xd4c6b3, 1.65)
  const sun = new T.DirectionalLight(0xffeed8, 2.85)
  sun.position.set(2.4, 3.7, 3)
  const cool = new T.DirectionalLight(0xa1dcff, 2.1)
  cool.position.set(-3, 1.6, -2)
  const bounce = new T.DirectionalLight(0xbcfff6, 0.92)
  bounce.position.set(-2, 0.8, 2)
  const pivot = new T.Group()
  pivot.rotation.y = 0.14
  scene.add(hemi, sun, cool, bounce, pivot)
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  let mixer: T.AnimationMixer | undefined, root: T.Group | undefined, request: AbortController | undefined
  let height = 2,
    close = false,
    frame = 0,
    last = 0
  const draw = () => renderer.render(scene, view)
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!h || !w) return
    renderer.setSize(w, h, false)
    view.aspect = w / h
    const y = close ? height * 0.245 : 0
    const distance = close ? 1.4 : 2.41
    view.position.set(0, y + 0.055, height * Math.max(distance, 1.25 / view.aspect))
    view.lookAt(0, y, 0)
    view.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(size)
  observer.observe(canvas)
  function tick(now: number) {
    if (!mixer || document.hidden || media.matches) return
    if (now - last >= 1000 / 30 - 1) {
      mixer.update(Math.min(0.1, (now - last) / 1000))
      last = now
      draw()
    }
    frame = requestAnimationFrame(tick)
  }
  function animate() {
    cancelAnimationFrame(frame)
    last = performance.now()
    if (mixer && !document.hidden && !media.matches) frame = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', animate)
  media.addEventListener('change', animate)
  function clear() {
    request?.abort()
    cancelAnimationFrame(frame)
    if (root) {
      mixer?.stopAllAction()
      mixer?.uncacheRoot(root)
      release(root)
    }
    mixer = undefined
    root = undefined
    renderer.clear()
  }
  return {
    async load(agent: Agent) {
      clear()
      request = new AbortController()
      const { signal } = request
      const response = await fetch(agent.url, { signal })
      if (!response.ok) throw Error('Model unavailable')
      const model = await modelTextures(new GLTFLoader(), wardrobe.budget, signal).parseAsync(
        await response.arrayBuffer(), '',
      )
      if (signal.aborted) {
        release(model.scene)
        return false
      }
      root = model.scene
      wardrobe.dressRifle(root)
      mixer = new T.AnimationMixer(root)
      mixer.clipAction(model.animations[0]!).play()
      mixer.update(0.12)
      root.updateMatrixWorld(true)
      const bounds = new T.Box3().setFromObject(root, true)
      height = bounds.max.y - bounds.min.y
      root.position.sub(bounds.getCenter(new T.Vector3()))
      pivot.add(root)
      size()
      animate()
      return true
    },
    rotate(radians: number) {
      pivot.rotation.y += radians
      draw()
    },
    zoom(value: boolean) {
      close = value
      size()
    },
    dispose() {
      observer.disconnect()
      document.removeEventListener('visibilitychange', animate)
      media.removeEventListener('change', animate)
      clear()
      renderer.dispose()
      if (wardrobe.budget && !renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}
