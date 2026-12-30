import * as T from 'three'
import { displayTransform } from './colourGrade'
import { nearField } from './nearField'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// Two complementary subpixel samples of the lit scene. Reproject the earlier
// sample with the measured depth of the current one. No previous geometry is
// drawn over the current silhouettes, and the page/HUD never enter history.
const reconstruct = `
  varying vec2 st;
  uniform sampler2D currentFrame, oldFrame, colour;
  uniform mat4 toOldClip;
  uniform vec2 jitter, size, clipping;
  uniform bool history;

  ${nearField}
  ${displayTransform}

  vec3 resolveCampus() {
    vec2 uv=st+jitter;
    vec2 stepX=vec2(1./size.x,0.), stepY=vec2(0.,1./size.y);
    vec3 c=texture2D(currentFrame,uv).rgb;
    vec3 l=texture2D(currentFrame,uv-stepX).rgb;
    vec3 r=texture2D(currentFrame,uv+stepX).rgb;
    vec3 b=texture2D(currentFrame,uv-stepY).rgb;
    vec3 t=texture2D(currentFrame,uv+stepY).rgb;
    vec3 lo=min(c,min(min(l,r),min(b,t)));
    vec3 hi=max(c,max(max(l,r),max(b,t)));
    vec3 colour=c;
    float sharpen=.64;
    if (history) {
      ivec2 px=ivec2(clamp(uv*size,vec2(0.),size-1.));
      float z=texelFetch(currentFrame,px,0).a;
      float clipZ=(1.-clipping.x/z)/(1.-clipping.x/clipping.y);
      vec4 old=toOldClip*vec4(st*2.-1.,clipZ*2.-1.,1.);
      vec2 src=.5+.5*old.xy/max(.001,old.w);
      if (old.w>0. && min(min(src.x,src.y),min(1.-src.x,1.-src.y))>.001) {
        // Bilinear depth deliberately marks mixed silhouettes unreliable.
        vec4 prev=texture2D(oldFrame,src);
        float expected=z*old.w;
        float gap=abs(prev.a-expected)/max(.1,expected);
        float same=1.-smoothstep(.002,.024,gap);
        vec3 diff=abs(prev.rgb-c);
        float delta=max(max(diff.r,diff.g),diff.b);
        same*=1.-smoothstep(.045,.31,delta);
        // The last projection has the opposite jitter. Remove it before
        // measuring apparent travel in scene pixels. On subpixel moves a
        // twig and the sky can alternate depth at the same silhouette.
        // Let those samples converge, still rejecting large colour changes.
        vec2 travel=(src-st+jitter)*size;
        float stable=1.-smoothstep(.04,1.44,dot(travel,travel));
        same=mix(same,1.-smoothstep(.23,.54,delta),stable);
        vec2 off0=fract(uv*size)-.5, off1=fract(src*size)-.5;
        float quality=.5+.53*(dot(off0,off0)-dot(off1,off1));
        vec3 prior=clamp(prev.rgb,lo-.16*stable,hi+.16*stable);
        colour=mix(c,prior,quality*same);
        sharpen-=.36*stable;
      }
    }
    // Sharpen the resolved colour, so neither phase gets a crisper edge.
    vec3 high=colour-.25*(l+r+b+t);
    return clamp(colour+sharpen*high,lo*.90,hi*1.07);
  }

  void main(){
    // History contains only the campus. Use the coverage of the full-size
    // foreground after grading, so moving fingers leave no trail on walls.
    vec4 layer=equipped?nearLayer(vec2(textureSize(gear,0))):vec4(0.);
    vec3 film=layer.a<1.?resolveCampus():vec3(0.);
    if(layer.a>0. || any(greaterThan(layer.rgb,vec3(0.)))){
      vec2 v=st-.5;
      float gain=meterGain()*(1.-(street?.079:.145)*dot(v,v));
      if(layer.a>=1.) film=develop(layer.rgb*gain);
      else {
        // The lens contains premultiplied coverage and additive glints.
        // Even a zero-alpha pixel can carry light. Estimate the change in
        // graded colour against the current HDR sample, retaining the
        // reconstructed detail on the uncovered part of the pixel.
        vec3 base=textureLod(colour,st+jitter,0.).rgb*gain;
        float through=1.-layer.a;
        film=develop(base*through+layer.rgb*gain)+(film-develop(base))*through;
      }
    }
    gl_FragColor=vec4(film,1.);
    #include <colorspace_fragment>
  }
`

// On dense screens keep at least one scene sample per CSS pixel.
export function motionScale(renderer: T.WebGLRenderer) {
  const { width, height } = renderer.domElement
  const ratio = Math.max(1 / renderer.getPixelRatio(), 0.62, Math.sqrt(1110000 / (width * height)))
  return ratio < 0.91 ? ratio : 1
}

// A 1x Full HD viewport can be just as expensive as a Retina window.
// Reserve this second path for sustained overload, never small windows.
export function largeFrameScale(renderer: T.WebGLRenderer) {
  const { width, height } = renderer.domElement
  const ratio = Math.max(0.82, Math.sqrt(1300000 / (width * height)))
  return ratio < 0.91 ? ratio : 1
}

export function motionResolve(samples: number, optics: Record<string, T.IUniform>) {
  const make = () =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: false,
      colorSpace: T.LinearSRGBColorSpace,
    })
  const frames = [make(), make()]
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    colorSpace: T.LinearSRGBColorSpace,
    samples,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  let next = 0,
    active = false,
    last = -Infinity
  let intervals = 0, elapsed = 0, adaptiveScale = 1
  const view = new T.Matrix4(),
    previous = new T.Matrix4(),
    offset = new T.Matrix4()
  const eye = new T.Vector3(),
    facing = new T.Quaternion(),
    viewport = new T.Vector2(),
    lens = new T.Vector2(),
    size = new T.Vector2(),
    jitter = new T.Vector2()
  const uniforms = {
    ...optics,
    currentFrame: { value: frames[0].texture },
    oldFrame: { value: frames[1].texture },
    toOldClip: { value: new T.Matrix4() },
    history: { value: false },
    jitter: { value: jitter },
    size: { value: size },
    clipping: { value: new T.Vector2() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    defines: optics.exposure ? { CAMPUS_LIGHT: 1 } : {},
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: reconstruct,
  })
  const quad = new FullScreenQuad(material)
  return {
    material,
    target,
    jitter,
    invalidate() { last = -Infinity },
    get active() {
      return active
    },
    get output() {
      return frames[next]
    },
    // A live splash also changes the picture at display rate under a
    // stationary lens. Return to native immediately after the last ripple.
    prepare(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, ratio: number, rippling = false, adaptive = false) {
      const { width, height } = renderer.domElement
      const now = performance.now()
      camera.updateMatrixWorld()
      offset.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      const p = camera.projectionMatrix.elements
      const continuous =
        ratio < 1 &&
        now - last < 230 &&
        viewport.x === width &&
        viewport.y === height &&
        Math.abs(p[0] / lens.x - 1) < 0.12 &&
        Math.abs(p[5] / lens.y - 1) < 0.12 &&
        eye.distanceToSquared(camera.position) < 6.25 &&
        Math.abs(facing.dot(camera.quaternion)) > 0.99
      const moving = continuous && (rippling || !view.equals(offset))
      // Exclude idle gaps and cap a one-off shader stall. Once engaged,
      // keep the same target through the move instead of oscillating at
      // the frame budget. Each new pan gets another chance at native.
      if (!moving || !adaptive) {
        intervals = elapsed = 0
        adaptiveScale = 1
      } else if (adaptiveScale === 1) {
        elapsed += Math.min(42, now - last)
        if (++intervals === 16) {
          const meanMs = elapsed / intervals
          // A small miss at 60 Hz only needs a light reduction. Reserve
          // the full budget for longer frames on the heaviest routes.
          if (meanMs >= 22) adaptiveScale = ratio
          else if (meanMs >= 19.5) adaptiveScale = Math.max(0.89, ratio)
          intervals = elapsed = 0
        }
      }
      const scale = adaptive ? adaptiveScale : ratio
      const resolve = moving && scale < 1
      const w = Math.round(width * scale),
        h = Math.round(height * scale)
      uniforms.history.value = resolve && active && w === size.x && h === size.y
      active = resolve
      last = ratio < 1 ? now : -Infinity
      eye.copy(camera.position)
      facing.copy(camera.quaternion)
      viewport.set(width, height)
      lens.set(p[0], p[5])
      view.copy(offset)
      if (!active) return
      uniforms.toOldClip.value.multiplyMatrices(previous, offset.invert())
      uniforms.clipping.value.set(camera.near, camera.far)
      size.set(w, h)
      next ^= 1
      jitter.set((next ? 0.25 : -0.25) / w, (next ? -0.25 : 0.25) / h)
      target.setSize(w, h)
      frames[next].setSize(w, h)
    },
    // Apply jitter to the colour draw only. Physics, culling, the cached
    // sun map and the stable projection used for UI all retain their lens.
    project(camera: T.PerspectiveCamera) {
      offset.copy(camera.projectionMatrix)
      camera.projectionMatrix.elements[8] -= 2 * jitter.x
      camera.projectionMatrix.elements[9] -= 2 * jitter.y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      previous.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    },
    restore(camera: T.PerspectiveCamera) {
      camera.projectionMatrix.copy(offset)
      camera.projectionMatrixInverse.copy(offset).invert()
    },
    present(renderer: T.WebGLRenderer) {
      uniforms.currentFrame.value = frames[next].texture
      uniforms.oldFrame.value = frames[next ^ 1].texture
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      for (const frame of frames) frame.dispose()
      target.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
