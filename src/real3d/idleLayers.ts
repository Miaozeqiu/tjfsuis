// Keep room for the latest input. On a fast desktop the browser can submit
// dozens of frames before displaying the first one. A sync covers all
// passes including the foreground. Never wait on the CPU or call finish().
export function idleLayers(gl: WebGL2RenderingContext) {
  const queued: WebGLSync[] = []
  let last = -Infinity
  let cadence = 0
  return {
    fast(interval: number) {
      // Some browsers deliver multiple animation callbacks with the
      // same timestamp. Count them all. Isolated short intervals at
      // 60 Hz should not affect the next submission.
      cadence =
        interval >= 0 && interval < 100 ? Math.min(21, Math.max(0, cadence + (interval < 14.5 ? 2 : -1))) : 0
      return cadence >= 3
    },
    ready(now: number, active = false) {
      if (queued.length < (active ? 4 : 3)) return true
      // Allow a fresh submission even on a stalled context.
      if (now - last < (active ? 22 : 32) && gl.clientWaitSync(queued[0], 0, 0) === gl.TIMEOUT_EXPIRED)
        return false
      gl.deleteSync(queued.shift()!)
      return true
    },
    submitted(now: number) {
      // A direct action bypasses ready(). Bound outstanding syncs too.
      if (queued.length >= 4) gl.deleteSync(queued.shift()!)
      last = now
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (fence) queued.push(fence)
    },
    dispose() {
      for (const fence of queued) gl.deleteSync(fence)
      queued.length = 0
      cadence = 0
      last = -Infinity
    },
  }
}
