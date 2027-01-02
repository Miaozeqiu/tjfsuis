// Optional probe for the first full-aspect colour pass, before the
// independent foreground and final presentation. Remember attachments,
// not just sizes: the scene and gloves can be 4x and 2x at the same size.
// Never synchronise the GPU with getParameter or a pixel read in the loop.
export function trackTargets() {
  const proto = WebGL2RenderingContext.prototype
  const buffers = new WeakMap(), framebuffers = new WeakMap()
  const state = new WeakMap()
  function record(gl) {
    let entry = state.get(gl)
    if (!entry) {
      entry = {}
      state.set(gl, entry)
    }
    return entry
  }
  const wrap = (name, inspect) => {
    const original = proto[name]
    proto[name] = function (...args) {
      inspect(this, record(this), ...args)
      return original.apply(this, args)
    }
  }
  wrap('bindRenderbuffer', (gl, s, target, buffer) => { s.buffer = buffer })
  wrap('renderbufferStorageMultisample', (gl, s, target, samples, format, width, height) => {
    if (s.buffer) buffers.set(s.buffer, { samples, height })
  })
  wrap('bindFramebuffer', (gl, s, target, framebuffer) => {
    if (target !== gl.READ_FRAMEBUFFER) s.framebuffer = framebuffer
  })
  wrap('framebufferRenderbuffer', (gl, s, target, attachment, type, buffer) => {
    if (s.framebuffer && target !== gl.READ_FRAMEBUFFER && attachment === gl.COLOR_ATTACHMENT0)
      framebuffers.set(s.framebuffer, buffers.get(buffer) || 0)
  })
  wrap('viewport', (gl, s, x, y, width, height) => {
    s.width = width
    s.height = height
  })
  // A half-height attachment can still have the full camera viewport.
  // Distinguish its storage from the pixel spacing of the projection.
  proto.campusOffscreenSize = function () {
    const { width, height, framebuffer } = record(this)
    if (framebuffer && width && height) return width + 'x' + height
  }
  proto.campusTrimmed = function () {
    const { height, width, framebuffer } = record(this)
    return width === this.canvas.width && height === this.canvas.height &&
      framebuffers.get(framebuffer)?.height * 2 === height
  }
  proto.campusTarget = function (native = false) {
    const { width, height, framebuffer } = record(this)
    const canvas = this.canvas
    if (native && (width !== canvas.width || height !== canvas.height)) return
    if (!framebuffer || !height || width < canvas.width * 0.6 || width > canvas.width ||
        Math.abs(width / height - canvas.width / canvas.height) > 0.005) return
    return width + 'x' + height + '@' + (framebuffers.get(framebuffer)?.samples || 1)
  }
}
