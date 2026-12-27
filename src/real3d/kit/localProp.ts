import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { belt, type ModelSlot } from '../strafe'
import { clipLibrary, type Choices, type ClipFile } from './clipLibrary'
import { profile, matchOutline, applyFit, neutralFit, type ModelFit } from './modelFit'

export type LocalProp = Awaited<ReturnType<typeof readProp>>
export type SavedProp = {
  file: Blob
  name: string
  fit: ModelFit
  anchor?: string
  origin?: boolean
  files?: ClipFile[]
  choices?: Choices
}

// Bound input before building Three objects. A prop must carry all its own
// textures and buffers. Selecting a file must never make external requests.
function checkContainer(bytes: ArrayBuffer, motion: boolean) {
  const invalid = '请选择完整的 GLB 2.0 模型'
  if (bytes.byteLength < 20) throw Error(invalid)
  const view = new DataView(bytes)
  const word = (at: number) => view.getUint32(at, true)
  if (
    word(0) !== 0x46546c67 ||
    word(4) !== 2 ||
    word(8) !== bytes.byteLength ||
    word(16) !== 0x4e4f534a ||
    word(12) > bytes.byteLength - 20
  )
    throw Error(invalid)
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, word(12))))
  if (motion && !manifest.animations?.length) throw Error('这个 GLB 不包含动画片段。')
  if (!motion && !manifest.meshes?.length) throw Error('文件里没有模型网格，请选择带外观的 GLB 文件')
  for (const v of [...(manifest.buffers ?? []), ...(manifest.images ?? [])]) {
    if (v.uri && !/^data:(image\/(png|jpeg|webp)|application\/octet-stream);base64,/i.test(v.uri))
      throw Error('这个模型依赖外部文件，请将贴图和网格一起嵌入 GLB')
  }
  if (
    manifest.extensionsRequired?.includes('KHR_draco_mesh_compression') ||
    manifest.extensionsRequired?.includes('KHR_texture_basisu')
  )
    throw Error('请使用普通 GLB 或 Meshopt 压缩的 GLB，贴图请使用 PNG、JPG 或 WebP')
  if (
    (manifest.nodes?.length ?? 0) > 4096 ||
    (manifest.images?.length ?? 0) > 96 ||
    (manifest.meshes?.length ?? 0) > 512
  )
    throw Error('文件内容过多，请只导出一件装备')
  let memory = 0
  for (const a of manifest.accessors ?? []) {
    if (!Number.isSafeInteger(a.count) || a.count < 0 || a.count > 4500000) throw Error(invalid)
    memory += a.count
  }
  if (memory > 24000000) throw Error('模型太大，请先减少网格数量')
  for (const b of manifest.bufferViews ?? []) {
    const c = b.extensions?.EXT_meshopt_compression
    if (c && !(c.count * c.byteStride <= 96 * 1024 * 1024)) throw Error(invalid)
  }
}

function resources(scenes: T.Group[]) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>()
  const textures = new Set<T.Texture>(),
    skeletons = new Set<T.Skeleton>()
  for (const scene of scenes)
    scene.traverse(o => {
      if (o instanceof T.SkinnedMesh) skeletons.add(o.skeleton)
      if (!(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points)) return
      geometries.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        materials.add(m)
        for (const t of Object.values(m)) if (t instanceof T.Texture) textures.add(t)
      }
    })
  // The campus lighting hook is specific to one view rig. Uninstall it
  // before using this same prop in a new rig after a mode change.
  const restore = [...materials].map(m => {
    const { onBeforeCompile, customProgramCacheKey } = m
    return () => {
      m.onBeforeCompile = onBeforeCompile
      m.customProgramCacheKey = customProgramCacheKey
      m.needsUpdate = true
    }
  })
  return {
    reset() {
      for (const f of restore) f()
    },
    dispose() {
      for (const v of [...geometries, ...materials, ...textures, ...skeletons]) v.dispose()
      for (const t of textures) t.image?.close?.()
    },
  }
}

async function parse(file: Blob, motion: boolean) {
  if (file.size > 64 * 1024 * 1024) throw Error('请选择小于 64 MB 的 GLB 文件')
  const bytes = await file.arrayBuffer()
  checkContainer(bytes, motion)
  const manager = new T.LoadingManager()
  let missing = false
  manager.onError = () => {
    missing = true
  }
  manager.setURLModifier(url => {
    if (!/^(blob:|data:)/.test(url)) throw Error('模型含有外部资源')
    return url
  })
  const glb = await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')
  const allocated = resources(glb.scenes)
  if (missing) {
    allocated.dispose()
    throw Error('贴图无法读取，请改用内嵌 PNG、JPG 或 WebP 的模型')
  }
  return { glb, allocated }
}

export async function readMotion(file: Blob) {
  const { glb, allocated } = await parse(file, true)
  allocated.dispose()
  return glb.animations
}

// Accumulate the transform up to the file boundary. No world-space camera
// smoothing or generated motion may override native joint/camera tracks.
function relativeTo(node: T.Object3D | undefined, root: T.Object3D, out: T.Matrix4) {
  out.identity()
  for (let it = node; it && it !== root; it = it.parent ?? undefined) {
    if (it.matrixAutoUpdate) it.updateMatrix()
    out.premultiply(it.matrix)
  }
  return out
}

export async function readProp(file: Blob, item: ModelSlot, name: string, saved?: SavedProp) {
  const { glb, allocated } = await parse(file, false)
  const blade = item === belt[2]
  const actor = item.startsWith('手臂/')
  try {
    if (!glb.scene) throw Error('模型缺少可显示的场景。')
    const root = new T.Group()
    root.name = actor ? 'local-arms' : 'local-prop'
    root.add(glb.scene)
    const nodes = new Map<string, T.Object3D>()
    let lens: T.PerspectiveCamera | undefined
    let vertices = 0,
      meshes = 0
    glb.scene.traverse(o => {
      if (o instanceof T.Camera || o instanceof T.Light || o instanceof T.Line || o instanceof T.Points)
        o.visible = false
      if (o instanceof T.PerspectiveCamera) lens ??= o
      if (o.name && !(o instanceof T.Mesh || o instanceof T.Light || o instanceof T.Camera)) nodes.set(o.name, o)
      if (o instanceof T.Mesh) {
        if (o instanceof T.InstancedMesh) throw Error('请选择单件模型。')
        vertices += o.geometry.attributes.position?.count ?? 0
        meshes++
        o.castShadow = o.receiveShadow = true
        o.frustumCulled = false
      }
    })
    if (!vertices) throw Error('模型没有可显示的网格')
    if (vertices > 1600000 || meshes > 512) throw Error('模型过于复杂，请先减少网格数量')
    const outline = profile(root)
    const library = clipLibrary(glb.scene, glb.animations, saved?.choices)
    for (const extra of saved?.files ?? []) {
      try {
        library.add(await readMotion(extra.file), extra)
      } catch {
        /* An unreadable sidecar never hides the working model. */
      }
    }
    const handles = [...nodes.keys()]
    const rig = {
      anchor:
        saved?.anchor ??
        handles.find(s => /^(weapon|socket|prop|item|grip)([_. -]?(root|socket|attach|mount))?$/i.test(s)) ??
        '@origin',
      origin: saved?.origin ?? !!lens,
    }
    const fit = { ...neutralFit(), ...saved?.fit }
    let base: ReturnType<typeof matchOutline> | undefined
    const angles = new T.Euler()
    const frame = new T.Matrix4(),
      link = new T.Matrix4()
    const delta = new T.Vector3(),
      rot = new T.Quaternion(),
      scale = new T.Vector3()
    const adjust = (v: ModelFit) => {
      Object.assign(fit, v)
      if (base) applyFit(root, base, fit, blade)
    }
    function detach() {
      root.removeFromParent()
      library.stop()
      allocated.reset()
    }
    return {
      name,
      file,
      fit,
      adjust,
      detach,
      root,
      library,
      rig,
      handles,
      mount(reference: T.Group, attached: boolean) {
        // A matching rig and prop share the file's own metre units. Only
        // an unrigged prop is normalised to the display grip.
        base = attached
          ? { matrix: new T.Matrix4(), centre: new T.Vector3() }
          : matchOutline(outline, reference, blade)
        if (attached) base.matrix.makeScale(100, 100, 100)
        adjust(fit)
        return root
      },
      pose: library.play,
      frame(camera: T.PerspectiveCamera, aspect: number, current: T.Group, external: boolean) {
        const pivot = rig.anchor
        const at = nodes.get(pivot)
        const s = fit.size / 100
        const centre = outline.centre
        rot.setFromEuler(angles.set(Math.PI * fit.turn * 0.5, fit.flip ? Math.PI : 0, 0))
        delta.set(fit.x, fit.y, fit.z)
        frame.compose(delta, rot, scale.setScalar(s))
        const k = rig.origin ? 100 : 64 / outline.length
        if (rig.origin) {
          frame.multiply(link.makeScale(k, k, k))
          if (lens) {
            // A scaled export parent changes the lens translation but
            // must not change perspective or the physical camera units.
            relativeTo(lens, root, link).decompose(delta, rot, scale)
            frame.multiply(link.compose(delta, rot, scale.setScalar(1)).invert())
          }
        } else {
          frame.multiply(link.makeTranslation(0, -8, -62))
          frame.multiply(link.makeScale(k, k, k))
          frame.multiply(link.makeTranslation(-centre[0], -centre[1], -centre[2]))
        }
        root.matrix.copy(frame)
        root.matrixAutoUpdate = false
        root.matrixWorldNeedsUpdate = true
        current.visible = pivot !== '@integrated' && (!!at || external)
        if (current.visible) {
          const matrix = current.matrix.copy(frame)
          if (at) matrix.multiply(relativeTo(at, root, link))
          if (at) {
            matrix.decompose(delta, rot, scale)
            matrix.compose(delta, rot, scale.setScalar((s * k) / 100))
          } else matrix.multiply(link.makeScale(0.01, 0.01, 0.01))
          current.matrixAutoUpdate = false
          current.matrixWorldNeedsUpdate = true
        }
        camera.aspect = aspect
        camera.fov = lens && rig.origin ? T.MathUtils.clamp(lens.fov, 24, 115) : 64
        camera.updateProjectionMatrix()
      },
      dispose() {
        detach()
        library.dispose()
        allocated.dispose()
      },
    }
  } catch (e) {
    allocated.dispose()
    throw e
  }
}
