import * as T from 'three'
import { warmPrograms } from './warmPrograms'
import { lowerLens } from './lowerLens'
import type { FirstPerson } from './firstPerson'
import type { FieldKit } from './kit/rack'
import type { Equipment } from './kit/equipment'
import { weapon } from './kit/weapon'
import { exteriorLight, type CampusLight } from './kit/sunlight'
import { arms } from './kit/arms'
import { choreography } from './kit/motion'
import { competition } from './kit/competition'
export { loadEquipment } from './kit/equipment'
export { fieldAudio } from './kit/foley'

function field(
  scene: T.Scene,
  rig: T.Group,
  camera: T.PerspectiveCamera,
  data: FieldKit,
  sky: T.Texture,
  eyeToWorld: T.Matrix3,
) {
  const guns = { HK416: weapon(data, 'HK416', sky, eyeToWorld), MP9: weapon(data, 'MP9', sky, eyeToWorld) }
  rig.add(guns.HK416.group, guns.MP9.group)
  const pose = arms(scene, data, guns.HK416.magazine!)
  const animate = choreography(rig, camera)
  return (w: FirstPerson, aspect: number, reduced: boolean, now: number, last: number) => {
    const model = guns[w.weapon]
    guns.HK416.group.visible = w.weapon === 'HK416'
    guns.MP9.group.visible = !guns.HK416.group.visible
    const { moving, blend, narrow } = animate(w, aspect, reduced, now, last)
    model.lens.material.uniforms.alignment.value = T.MathUtils.smoothstep(w.aim, 0.57, 0.95)
    return pose(rig, w.weapon, w.inspect, w.burst, reduced ? 0 : w.phase, blend, narrow) || moving
  }
}

// Independent projection + depth keep nearby walls from slicing the hands.
// The key and image lighting rotate with the campus, including during ADS.
export function viewRig(
  kit: Equipment,
  light: CampusLight,
  background: T.WebGLRenderTarget,
) {
  const { sun, sky } = light
  const match = kit.mode === 'cs2'
  const data = kit.stock
  const project = kit.project
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52, 1, 0.35, 185)
  const full = new T.WebGLRenderTarget(1, 1, {
    type: background.texture.type,
    samples: background.samples,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  full.texture.colorSpace = background.texture.colorSpace
  const fits = match && !kit.budget ? lowerLens() : undefined
  let cropped: T.WebGLRenderTarget | undefined
  const projection = new T.Vector3()
  const size = new T.Vector2()
  const key = new T.DirectionalLight(sun.color, sun.intensity)
  key.castShadow = true
  key.shadow.mapSize.setScalar(kit.budget ? 384 : 768)
  key.shadow.normalBias = 0.037
  key.shadow.bias = -0.00016
  key.shadow.radius = 1.36
  const box = key.shadow.camera
  box.near = 0.5
  box.far = 181
  box.left = box.bottom = -42.7
  box.right = box.top = 42.7
  box.updateProjectionMatrix()
  const fill = light.fill.clone()
  scene.add(key, key.target, fill)
  scene.environment = sky
  scene.environmentIntensity = light.environmentIntensity
  const eyeToWorld = new T.Matrix3()
  const rig = new T.Group()
  const manual = new T.Group()
  // Move arms and weapon as one, outside the clip/IK hierarchy. Detached
  // effects stay in eye space after they leave their moving sockets.
  const mount = match ? new T.Group() : scene
  if (match) {
    mount.name = 'viewmodel-motion'
    scene.add(mount)
  }
  mount.add(manual)
  manual.add(rig)
  if (project) mount.add(project.scene)
  if (project?.effects) scene.add(project.effects.scene)
  const animate = !data
    ? undefined
    : match
      ? competition(manual, rig, camera, data)
      : field(scene, rig, camera, data, sky, eyeToWorld)
  const updateLight = exteriorLight(scene, light, eyeToWorld)
  const attached = [...kit.personal.values()]
  const inverse = new T.Quaternion(),
    lightDirection = new T.Vector3()
  let priming: AbortController | undefined
  let last = 0,
    settling = false
  return {
    get settling() {
      return settling
    },
    snap() {
      last = 0
    },
    park() {
      if (!last) return
      full.setSize(1, 1)
      cropped?.setSize(1, 1)
      settling = false
      last = 0
    },
    draw(
      renderer: T.WebGLRenderer, world: T.PerspectiveCamera, w: FirstPerson, now: number, reduced: boolean,
      depth: T.Texture = background.depthTexture!, sampleShift?: T.Vector2, nativeView = false,
    ) {
      const previousWidth = size.x, previousHeight = size.y
      renderer.getDrawingBufferSize(size)
      const samples = !nativeView && size.x * size.y >= 1_600_000 ? Math.min(2, background.samples) : background.samples
      if (previousWidth !== size.x || previousHeight !== size.y || full.samples !== samples) {
        // Release both heights on a preset change, even when the canvas
        // size is unchanged. The next action can switch from half to full.
        full.setSize(1, 1)
        cropped?.setSize(1, 1)
        full.samples = samples
        if (cropped) cropped.samples = samples
      }
      // Reframe only the viewmodel when the fitting panel takes up space.
      // The campus keeps the same lens and stays still behind it.
      let aspect = world.aspect
      if (w.preview) {
        const left = w.preview.left * size.x,
          top = w.preview.top * size.y
        const width = size.x - left,
          height = size.y - top
        camera.setViewOffset(width, height, -left, -top, size.x, size.y)
        aspect = width / height
      } else if (camera.view?.enabled) camera.clearViewOffset()
      const fromFile = !!kit.builtIn(w.match.item)
      manual.visible = !fromFile
      if (project) project.scene.visible = fromFile
      settling = fromFile ? project!.draw(w.match, camera, aspect, w.aim) : animate!(w, aspect, reduced, now, last)
      if (match) {
        const bob = reduced || w.preview ? undefined : w.viewBob
        mount.position.set(bob?.x ?? 0, bob?.y ?? 0, bob?.z ?? 0)
        const motion = 1 - T.MathUtils.smoothstep(w.aim, 0, .23)
        mount.position.multiplyScalar(motion)
        mount.rotation.set((bob?.pitch ?? 0) * motion, 0, (bob?.roll ?? 0) * motion)
      }
      project?.effects?.step(
        w.match,
        world,
        now,
        fromFile && !w.preview && !w.match.scope && !reduced,
        renderer,
        depth,
        sampleShift,
      )
      // A full scope hides the rig and clears its effects. Keep the pose
      // and shot clocks continuous, but don't render and resolve a blank
      // MSAA layer. A rifle with an in-world optic keeps its rig visible.
      if (fromFile && w.match.scope && !project!.scene.visible) {
        last = now
        return
      }
      updateLight(world)
      inverse.copy(world.quaternion).invert()
      lightDirection.subVectors(sun.position, sun.target.position).normalize().applyQuaternion(inverse)
      fill.position.copy(light.fill.position).applyQuaternion(inverse)
      if (fromFile) key.target.position.set(0, -12, -40)
      else key.target.position.copy(rig.position)
      key.position.copy(key.target.position).addScaledVector(lightDirection, 90)
      scene.environmentRotation.setFromQuaternion(inverse)
      last = now
      const previous = renderer.getRenderTarget()
      const alpha = renderer.getClearAlpha()
      // The lower half uses the exact original pixel grid. Keep the
      // other target available for actions without reallocation.
      const half = fits && fromFile && !w.preview && !w.aim && !w.match.scope &&
        size.x * size.y >= 960000 && size.x * size.y <= 3700000 && fits(scene, camera, size.y)
      const target = half ? (cropped ??= full.clone()) : full
      const height = half ? size.y / 2 : size.y
      if (size.x !== target.width || height !== target.height) {
        target.setSize(size.x, height)
        target.viewport.set(0, 0, size.x, size.y)
      }
      const pending = renderer.shadowMap.needsUpdate
      try {
        // The small dynamic shadow map must not dirty the static campus.
        renderer.shadowMap.needsUpdate = true
        renderer.setRenderTarget(target)
        renderer.setClearAlpha(0)
        renderer.render(scene, camera)
        if (!priming && project?.effects && !reduced && !kit.budget?.lite) {
          priming = new AbortController()
          const effects = project.effects
          void warmPrograms(renderer, priming.signal, () => effects.compile(renderer, camera, scene)).catch(error => {
            if (import.meta.env.DEV) console.warn('Weapon effects precompile skipped', error)
          })
        }
      } finally {
        renderer.shadowMap.needsUpdate = pending
        renderer.setClearAlpha(alpha)
        renderer.setRenderTarget(previous)
      }
      projection.set(camera.near, 1 - camera.near / camera.far, 0.5 * size.y * camera.projectionMatrix.elements[5])
      return {
        colour: target.texture,
        half,
        depth: target.depthTexture!,
        projection,
        aperture: fromFile ? project!.aperture : undefined,
        focus: w.aim,
        detail:
          match || reduced
            ? 0
            : T.MathUtils.smoothstep(w.inspect, 0.036, 0.18) *
              (1 - T.MathUtils.smoothstep(w.inspect, 0.808, 0.965)),
      }
    },
    dispose() {
      priming?.abort()
      project?.detach()
      for (const model of attached) model.detach()
      full.dispose()
      cropped?.dispose()
      key.shadow.dispose()
      const materials = new Set<T.Material>(),
        geos = new Set<T.BufferGeometry>()
      scene.traverse(o => {
        if (!(o instanceof T.Mesh)) return
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
        geos.add(o.geometry)
        materials.add(o.material)
      })
      if (!data) return
      geos.delete(data.long)
      geos.delete(data.magazine)
      geos.delete(data.short)
      if (data.parts) for (const geometry of Object.values(data.parts)) geos.delete(geometry)
      data.hand.traverse(o => {
        if (o instanceof T.Mesh) geos.delete(o.geometry)
      })
      for (const geometry of geos) geometry.dispose()
      for (const material of materials) {
        if (material instanceof T.MeshStandardMaterial) material.map?.dispose()
        material.dispose()
      }
    },
  }
}
