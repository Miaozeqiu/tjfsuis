// The lake needs a readable opaque image and matching depth on every
// frame. Alternate native, packed and padded surfaces, including resize
// and a change of format at fixed dimensions.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { lakeFrame } = await import('/src/binhai3d/lakeFrame.ts')
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    if (!gl.getExtension('EXT_color_buffer_float')) {
      renderer.dispose()
      return { hdr: false }
    }
    const w = 80,
      h = 48
    renderer.setSize(w, h)
    const camera = new T.PerspectiveCamera(62, w / h, 0.1, 80)
    const packed = T.UnsignedInt101111Type
    const half = T.HalfFloatType
    const create = (width, height, type) =>
      new T.WebGLRenderTarget(width, height, {
        depthTexture: new T.DepthTexture(width, height, T.UnsignedIntType),
        type,
        format: type === packed ? T.RGBFormat : T.RGBAFormat,
      })
    const native = create(w, h, half)
    const motion = create(w, h, packed)
    const pad = create(w + 8, h + 4, half)
    const check = new T.WebGLRenderTarget(1, 1)
    const scene = new T.Scene()
    const water = new T.ShaderMaterial()
    const lake = lakeFrame(water)
    const vertexShader = 'void main() { gl_Position=vec4(position.xy,0.,1.); }'
    const sample = new T.Vector3()
    const paint = new T.ShaderMaterial({
      uniforms: { value: { value: sample } },
      vertexShader,
      fragmentShader:
        'uniform vec3 value; void main(){ gl_FragColor=vec4(value.xy,0.,1.); gl_FragDepth=value.z; }',
    })
    const read = new T.ShaderMaterial({
      uniforms: { rgb: water.uniforms.opaqueColour, z: water.uniforms.opaqueDepth },
      vertexShader,
      fragmentShader:
        'uniform sampler2D rgb, z; void main(){gl_FragColor=vec4(texelFetch(rgb,ivec2(2),0).rg,texelFetch(z,ivec2(2),0).r,1.);}',
    })
    const plane = new T.Mesh(new T.PlaneGeometry(2, 2), paint)
    plane.frustumCulled = false
    scene.add(plane)
    const pixel = new Uint8Array(4)
    let count = 0
    function copy(source) {
      count++
      sample.set(count % 2 ? 0.375 : 0.875, ((count % 4) + 1) / 4, ((count % 7) + 1) / 8)
      plane.material = paint
      renderer.setRenderTarget(source)
      renderer.render(scene, camera)
      const image = lake.capture(renderer, camera, true)
      if (
        !image ||
        image === source ||
        image.width !== source.width ||
        image.height !== source.height ||
        image.texture.type !== source.texture.type ||
        image.texture.format !== source.texture.format ||
        renderer.getRenderTarget() !== source
      )
        throw Error('Wrong opaque attachments ' + count)
      plane.material = read
      renderer.setRenderTarget(check)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(check, 0, 0, 1, 1, pixel)
      if (
        gl.getError() ||
        gl.isContextLost() ||
        sample.toArray().some((q, i) => Math.abs(q * 255 - pixel[i]) > 1.1)
      )
        throw Error('Stale water colour or depth ' + count + ' got ' + pixel + ' expected ' + sample.toArray())
      return image
    }
    try {
      const first = copy(native)
      const second = copy(motion)
      if (first !== copy(native) || second !== copy(motion)) throw Error('Reallocated equal-width pair')
      const third = copy(pad)
      if (second !== copy(motion) || third !== copy(pad)) throw Error('Reallocated padded pair')
      motion.setSize(64, 40)
      copy(motion)
      motion.dispose()
      motion.texture.type = half
      motion.texture.format = T.RGBAFormat
      copy(motion)
      copy(native)
      return { count }
    } finally {
      renderer.setRenderTarget(null)
      lake.dispose()
      for (const o of [plane.geometry, read, paint, water, native, motion, pad, check, renderer]) o.dispose()
    }
  })
