import * as T from 'three'
import { primeShadows } from './primeLighting'

// Submit the first view in small batches. Calling render() straight
// away waits for each newly linked program on the main thread in turn.
// Yield between batches so the loader can paint and the browser can collect
// the temporary geometry and image data before the first full upload.
export async function prepareView(
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  signal: AbortSignal,
  stage: 'initial' | 'respawn',
  progress?: (fraction: number) => void,
) {
  if (signal.aborted) return
  const gl = renderer.getContext()
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  if (!parallel) return
  // A random respawn can expose the whole opposite side of the plaza
  // at once. Queue only unseen materials in the currently active meshes.
  // No extra textures, draw calls or geometry uploads are needed.
  let view: T.Frustum | undefined
  if (stage === 'initial') {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    view = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
  }
  const meshes: T.Mesh[] = []
  const materials = new Set<string>()
  function collect(mesh: T.Object3D) {
    if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) return
    if (view && mesh.frustumCulled && !view.intersectsObject(mesh)) return
    if (!view && (!mesh.material.visible || renderer.properties.has(mesh.material))) return
    const layout = mesh instanceof T.InstancedMesh ? (mesh.instanceColor ? 'color' : 'instances') : 'mesh'
    const key = mesh.material.id + layout
    if (materials.has(key)) return
    materials.add(key)
    meshes.push(mesh)
  }
  scene.traverseVisible(collect)
  if (!view) {
    // These top-level batches toggle with camera range. Hidden rooms and
    // props are intentionally excluded from the mobile queue.
    for (const mesh of scene.children)
      if (!mesh.visible && (mesh.userData.plant || mesh.userData.surface?.startsWith('surveyed-walls-')))
        collect(mesh)
  }
  const programs = renderer.info.programs
  if (!programs) return
  const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  // Stagger background work while playing, with at most one pending batch.
  const submit = async (compile: () => void) => {
    await nextFrame()
    if (signal.aborted || gl.isContextLost()) return false
    const start = programs.length
    const previous = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      compile()
    } finally {
      renderer.setRenderTarget(previous)
    }
    const pending = programs.slice(start)
    // A stalled completion query must not leave the loading UI up forever.
    // Fall back to normal renderer synchronization when the driver is slow.
    const deadline = performance.now() + 8000
    while (pending.length) {
      if (signal.aborted || gl.isContextLost() || performance.now() > deadline) return false
      const last = pending[pending.length - 1]!
      if (!last.program || gl.getProgramParameter(last.program, parallel.COMPLETION_STATUS_KHR)) pending.pop()
      else await nextFrame()
    }
    return true
  }
  if (stage === 'respawn') {
    const ready = await submit(() => {
      const dispose = primeShadows(renderer, scene, camera, 'respawn')
      signal.addEventListener('abort', dispose, { once: true })
    })
    if (!ready) return
  }
  const batch = new T.Group()
  const count = stage === 'initial' ? 48 : 4
  for (let i = 0; i < meshes.length; i += count) {
    const ready = await submit(() => {
      // The camera may have reached this material while we waited.
      // Read-only traversal for compile. Do not reparent live meshes.
      const slice = meshes.slice(i, i + count)
      batch.children = stage === 'initial' ? slice : slice.filter(mesh => !renderer.properties.has(mesh.material))
      if (batch.children.length) renderer.compile(batch, camera, scene)
    })
    if (!ready) return
    progress?.(Math.min(1, (i + count) / meshes.length))
  }
}
