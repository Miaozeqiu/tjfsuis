import * as T from 'three'

// Submit only the first view, in small batches. Calling render() straight
// away waits for each newly linked program on the main thread in turn.
// Yield between batches so the loader can paint and the browser can collect
// the temporary geometry and image data before the first full upload.
export async function prepareView(
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  signal: AbortSignal,
  progress: (fraction: number) => void,
) {
  const gl = renderer.getContext()
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  if (!parallel) return
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  const view = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  )
  const meshes: T.Mesh[] = []
  const materials = new Set<string>()
  scene.traverseVisible((mesh) => {
    if (
      !(mesh instanceof T.Mesh) ||
      Array.isArray(mesh.material) ||
      (mesh.frustumCulled && !view.intersectsObject(mesh))
    )
      return
    const layout = mesh instanceof T.InstancedMesh ? (mesh.instanceColor ? 'color' : 'instances') : 'mesh'
    const key = mesh.material.id + layout
    if (materials.has(key)) return
    materials.add(key)
    meshes.push(mesh)
  })
  const batch = new T.Group()
  const programs = renderer.info.programs
  if (!programs) return
  const count = 48
  const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  for (let i = 0; i < meshes.length; i += count) {
    await nextFrame()
    if (signal.aborted || gl.isContextLost()) return
    const start = programs.length
    const previous = renderer.getRenderTarget()
    // Read-only traversal for compile. Do not reparent any live meshes.
    batch.children = meshes.slice(i, i + count)
    try {
      renderer.setRenderTarget(target)
      renderer.compile(batch, camera, scene)
    } finally {
      renderer.setRenderTarget(previous)
    }
    const pending = programs.slice(start)
    // A stalled completion query must not leave the loading UI up forever.
    // Fall back to normal renderer synchronization when the driver is slow.
    const deadline = performance.now() + 8000
    while (pending.length) {
      if (signal.aborted || gl.isContextLost() || performance.now() > deadline) return
      const last = pending[pending.length - 1]!
      if (gl.getProgramParameter(last.program, parallel.COMPLETION_STATUS_KHR)) pending.pop()
      else await nextFrame()
    }
    progress(Math.min(1, (i + count) / meshes.length))
  }
}
