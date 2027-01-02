import * as T from 'three'

// Preserve the lit opaque colour and its matching depth before drawing the
// lake. One WebGL2 blit resolves both attachments, even with MSAA. Sampling
// the active destination instead would give feedback and stale silhouettes.
export function lakeFrame(material: T.ShaderMaterial, sky?: T.Mesh, mobile = false) {
  const frames: T.WebGLRenderTarget[] = []
  let recent = 0
  // A resize disposes Three's old attachment even though the render target
  // object survives it. Invalidate then, without polling GL on every draw.
  const bindings = new Map<T.WebGLRenderTarget, WebGLFramebuffer>()
  function invalidate({ target }: { target: T.WebGLRenderTarget }) {
    bindings.delete(target)
    target.removeEventListener('dispose', invalidate)
  }
  const lens = new T.Vector4()
  const screen = new T.Vector4()
  const region = new T.Vector4(0, 0, 1, 1)
  const uniforms = material.uniforms
  let environment: T.WebGLCubeRenderTarget | undefined
  uniforms.lakeSky = { value: null }
  uniforms.hasLakeSky = { value: false }
  uniforms.opaqueColour = { value: null }
  uniforms.opaqueDepth = { value: null }
  uniforms.waterLens = { value: lens }
  uniforms.waterScreen = { value: screen }
  uniforms.waterRegion = { value: region }
  uniforms.traceSteps = { value: 0 }

  return {
    capture(renderer: T.WebGLRenderer, camera: T.Camera, enabled: boolean) {
      const source = renderer.getRenderTarget()
      uniforms.traceSteps.value = 0
      // The campus dome already includes the atmospheric horizon and the
      // procedural cloud layer absent from the source HDR. Capture those
      // once, without rendering the entire campus in six more directions.
      if (sky && !environment) {
        const dome = new T.Scene()
        dome.add(new T.Mesh(sky.geometry, sky.material))
        const small = mobile || renderer.domElement.clientWidth < 700
        environment = new T.WebGLCubeRenderTarget(small ? 128 : 256, {
          type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
          depthBuffer: false,
          minFilter: T.LinearMipmapLinearFilter,
          generateMipmaps: true,
        })
        new T.CubeCamera(0.1, 3800, environment).update(renderer, dome)
        uniforms.lakeSky.value = environment.texture
        uniforms.hasLakeSky.value = true
      }
      if (!enabled || !source?.depthTexture || source.depthTexture.type !== T.UnsignedIntType) return
      const gl = renderer.getContext() as WebGL2RenderingContext
      const { width, height, texture } = source
      // A padded background, a moving view and a stopped view can all
      // alternate at the bank. Keep only the two most recent compatible
      // attachments. A moving image can be exactly as wide as the canvas.
      let slot = frames.findIndex(t => t.width === width && t.height === height && t.texture.type === texture.type)
      if (slot < 0) slot = frames.length < 2 ? frames.length : 1 - recent
      recent = slot
      let target = frames[slot]
      // A colour blit requires matching internal formats.
      if (!target || target.texture.type !== texture.type) {
        target?.dispose()
        target = new T.WebGLRenderTarget(width, height, {
          depthTexture: new T.DepthTexture(width, height, T.UnsignedIntType),
          type: texture.type,
          format: texture.type === T.UnsignedInt101111Type ? T.RGBFormat : T.RGBAFormat,
        })
        frames[slot] = target
      }
      target.texture.colorSpace = texture.colorSpace
      target.setSize(width, height)
      let read = bindings.get(source)
      if (!read) {
        read = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer
        if (!read) return
        bindings.set(source, read)
        source.addEventListener('dispose', invalidate)
      }
      try {
        renderer.setRenderTarget(target)
        renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
        // Straight travel and a cropped scope can leave the guard band
        // from another frame. Bound both the copy and the optical rays.
        const clip = source.scissorTest && source.scissor
        const x = clip ? clip.x : 0, y = clip ? clip.y : 0
        const endX = clip ? x + clip.z : width, endY = clip ? y + clip.w : height
        region.set(x / width, y / height, endX / width, endY / height)
        gl.blitFramebuffer(
          x, y, endX, endY,
          x, y, endX, endY,
          gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
          gl.NEAREST,
        )
      } finally {
        renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
        renderer.setRenderTarget(source)
      }
      // The projection includes the current reconstruction jitter. Keep the
      // unmodified CPU camera out of both screen-space ray tests.
      const m = camera.projectionMatrix.elements
      lens.set(m[0], m[5], m[8], m[9])
      screen.set(1 / width, 1 / height, m[10], m[14])
      uniforms.opaqueColour.value = target.texture
      uniforms.opaqueDepth.value = target.depthTexture
      uniforms.traceSteps.value = mobile || renderer.domElement.clientWidth < 700 ? 13 : 24
      return target
    },
    dispose() {
      for (const target of bindings.keys()) invalidate({ target })
      environment?.dispose()
      for (const frame of frames) frame?.dispose()
    },
  }
}
