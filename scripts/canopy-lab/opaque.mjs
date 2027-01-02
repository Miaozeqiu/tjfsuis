import { DepthTexture, Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, WebGLRenderTarget } from 'three'
import { size } from './pyramid.mjs'

// Isolate one opaque pass, using the game's actual culling, shaders and lens.
// No MSAA or moving-camera history. Keep a window, mirror or shadow view from
// ever supplying occlusion for the eye. Readbacks happen before any timing.
export function opaquePass(renderer, scene, camera) {
  const [width,height] = size
  const target = new WebGLRenderTarget(width, height, { depthTexture: new DepthTexture(width, height) })
  const packed = new WebGLRenderTarget(width, height, { depthBuffer: false })
  const original = renderer.render
  let seen = false
  renderer.render = (world, lens) => {
    if (world !== scene || lens !== camera) return original.call(renderer, world, lens)
    if (seen) throw Error('Expected one main view per pose')
    seen = true
    const restore = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      renderer.clear()
      original.call(renderer, scene, camera)
    } finally {
      renderer.setRenderTarget(restore)
    }
  }
  const reader = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const quad = new Mesh(new PlaneGeometry(2,2), new ShaderMaterial({
    uniforms: { sceneZ: { value: target.depthTexture } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    // Preserve every bit through a portable RGBA8 readback. WebGPU
    // framebuffers use a top-left origin, WebGL readPixels starts below.
    fragmentShader: `
      uniform highp sampler2D sceneZ;
      void main(){
        ivec2 at = ivec2(gl_FragCoord.xy);
        at.y = textureSize(sceneZ,0).y - 1 - at.y;
        uint z = floatBitsToUint(texelFetch(sceneZ, at, 0).r);
        gl_FragColor = vec4(uvec4(z, z >> 8u, z >> 16u, z >> 24u) & 255u) / 255.;
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  }))
  quad.frustumCulled = false
  return {
    reader,
    read() {
      if (!seen) throw Error('No main depth pass')
      seen = false
      const restore = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(packed)
        original.call(renderer, quad, reader)
        const depth = new Float32Array(width * height)
        renderer.readRenderTargetPixels(packed, 0, 0, width, height, new Uint8Array(depth.buffer))
        if (depth.some(z => !(z > 0 && z <= 1)) || !depth.some(z => z < 1))
          throw Error('Missing or invalid opaque campus depth')
        return depth
      } finally {
        renderer.setRenderTarget(restore)
      }
    },
    dispose() {
      renderer.render = original
      quad.geometry.dispose()
      quad.material.dispose()
      packed.dispose()
      target.dispose()
    },
  }
}
