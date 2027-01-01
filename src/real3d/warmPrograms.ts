import type * as T from 'three'

// Submit with the right lights and render target, then release the renderer
// immediately. On some drivers the first uniforms lookup is still synchronous
// even after compile() returns. Only query programs that are done linking.
export async function warmPrograms(renderer: T.WebGLRenderer, signal: AbortSignal, submit: () => void) {
  const gl = renderer.getContext()
  if (signal.aborted || gl.isContextLost()) return
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const programs = renderer.info.programs
  const start = programs?.length ?? 0
  submit()
  if (!parallel || !programs) return
  const pending = programs.slice(start)
  const deadline = performance.now() + 3000
  while (pending.length) {
    if (signal.aborted || gl.isContextLost() || performance.now() >= deadline) return
    const program = pending[pending.length - 1]!
    if (program.program) {
      if (!gl.getProgramParameter(program.program, parallel.COMPLETION_STATUS_KHR)) {
        await new Promise<void>(resolve => setTimeout(resolve, 12))
        continue
      }
      program.getUniforms()
    }
    pending.pop()
  }
}
