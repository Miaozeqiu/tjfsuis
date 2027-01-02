import * as T from 'three'
import { displayTransform } from './colourGrade'
import { nearField } from './nearField'
import { fullCoverageLimit, landscapeBudget, motionBudget, shortView, withinView, type RenderProfile } from './renderPolicy'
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
  uniform float edgeSoftening;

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
    // With fewer coverage samples avoid sharpening a stair step into a
    // bright halo. Reuse the neighbourhood without another texture read.
    float contrast=dot(hi-lo,vec3(.21,.72,.07));
    #ifdef EDGE_RECONSTRUCTION
      float sharpen=.66-.38*smoothstep(.056,.36,contrast);
    #else
      float sharpen=.64-edgeSoftening*smoothstep(.052,.35,contrast);
    #endif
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
        #ifdef EDGE_RECONSTRUCTION
          // Binary coverage can flip the depth from a leaf to the far
          // wall. Permit a small, colour-bounded history contribution on
          // those edges only. The neighbourhood clamp still applies.
          same*=1.-smoothstep(.088,.41,delta);
          float edge=smoothstep(.09,.34,contrast);
          same=max(same,.75*edge*(1.-smoothstep(.018,.32,delta)));
        #else
          same*=1.-smoothstep(.045,.31,delta);
        #endif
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
        #ifdef EDGE_RECONSTRUCTION
          sharpen=max(.035,sharpen-.27*stable);
        #else
          sharpen-=.36*stable;
        #endif
      }
    }
    // Sharpen the resolved colour, so neither phase gets a crisper edge.
    vec3 high=colour-.25*(l+r+b+t);
    return clamp(colour+sharpen*high,lo*.90,hi*1.07);
  }

  void main(){
    // History contains only the campus. Use the coverage of the full-size
    // foreground after grading, so moving fingers leave no trail on walls.
    vec4 layer=equipped?nearLayer(vec2(textureSize(gear,0))*vec2(1.,gearScaleY)):vec4(0.);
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

export function motionResolve(samples: number, movingSamples: number, optics: Record<string, T.IUniform>) {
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
  let steady = false
  let landscape = shortView
  let next = 0,
    active = false,
    last = -Infinity
  let intervals = 0, elapsed = 0, late = 0, adaptiveScale = 1
  let pressure = false, retried = false
  let coverage: 'normal' | 'direct' | 'reduced' = 'normal'
  let fullGrid = false
  let recovery = 0
  let profile: RenderProfile = 'quality'
  let boosted = false, reproject = false
  let lastPressure = -Infinity
  function measure(interval: number, ratio: number, nativeCoverage: boolean) {
    // Ignore a one-off shader stall. A steady 30 Hz display also reports
    // 33 ms when the GPU has time to spare. Count actual long frames
    // before clamping the interval so 16 / 60 ms bursts aren't hidden.
    if (coverage === 'reduced' && retried) return
    if (nativeCoverage && coverage !== 'reduced' && interval > 35) late++
    elapsed += Math.min(42, interval)
    const window = coverage === 'reduced' ? 120 : pressure && coverage === 'normal' ? 32 : 16
    intervals++
    if (coverage === 'normal' && intervals >= 8 && late >= 4) {
      // Retain the pixel grid and use the direct edge filter before
      // shrinking the picture. This avoids allocating a second live
      // multisample surface right in the middle of a slow turn.
      coverage = elapsed < 35 * intervals ? 'direct' : 'reduced'
      pressure = true
      recovery = intervals = elapsed = late = 0
      return
    }
    if (intervals < window) return
    const meanMs = elapsed / intervals
    const overloaded = coverage === 'direct' && late >= 6 && meanMs > 30
    intervals = elapsed = late = 0
    // A busy courtyard should not lower the resolution for the rest
    // of a walk. Retry once after three stable windows, even when the
    // profile was already using single coverage before the slowdown.
    if (boosted && pressure && !retried && coverage !== 'reduced') {
      recovery = meanMs < 17.2 ? recovery + 1 : 0
      if (recovery === 3) {
        coverage = 'normal'
        pressure = false
        retried = true
        return
      }
    }
    if (coverage === 'reduced') {
      // After leaving a heavy area, restore coverage without waiting for
      // a stop. Permit one retry per move so buffers never oscillate.
      if (meanMs < 17.2) {
        coverage = 'normal'
        if (boosted) pressure = false
        retried = true
      }
    } else if (!pressure) {
      // A small canvas may have reached its pixel floor already. It can
      // still shed MSAA under load without changing its dimensions.
      if (meanMs >= 19.5) {
        pressure = true
        adaptiveScale = meanMs >= 22 ? ratio : Math.max(0.89, ratio)
      }
    } else if (meanMs >= 20) {
      adaptiveScale = ratio
      // On the quality path a 4x-only driver has no 2x step.
      const limit = nativeCoverage ? 35 : movingSamples > 2 ? 21 : 23.5
      if (overloaded || meanMs >= limit) coverage = 'reduced'
    }
  }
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
    edgeSoftening: { value: 0 },
    jitter: { value: jitter },
    size: { value: size },
    clipping: { value: new T.Vector2() },
  }
  const film = (edges = false) => new T.ShaderMaterial({
    uniforms,
    defines: { ...(optics.exposure && { CAMPUS_LIGHT: 1 }), ...(edges && { EDGE_RECONSTRUCTION: 1 }) },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: reconstruct,
  })
  // Keep the original MSAA reconstruction free of per-pixel switches.
  // Even a uniform conditional can change how the GPU rounds the final
  // multiply-add. Both variants share the history and lens uniforms.
  const material = film()
  const edges = film(true)
  const quad = new FullScreenQuad(material)
  return {
    material,
    edges,
    target,
    jitter,
    invalidate() {
      last = lastPressure = -Infinity
    },
    get steady() {
      return active && steady && !target.samples
    },
    get useNativeTarget() {
      return active && fullGrid && coverage === 'normal'
    },
    get captureSamples() {
      if (!active || !fullGrid) return 0
      const large = size.x * size.y > fullCoverageLimit
      // At moderate load, keep the existing 2x backdrop through Full HD.
      if (coverage === 'direct') return !large && movingSamples === 2 ? 2 : 0
      // Some drivers only expose 4x. Above Full HD keep the live 4x
      // surface but avoid a second large set of 4x renderbuffers.
      return large && movingSamples > 2 ? 0 : movingSamples
    },
    get landscape() {
      return landscape
    },
    get sampleTime() {
      return last
    },
    get active() {
      return active
    },
    get reproject() {
      return reproject
    },
    get constrained() {
      return active && (boosted || pressure)
    },
    get output() {
      return frames[next]
    },
    // A live splash also changes the picture at display rate under a
    // stationary lens. Return to native immediately after the last ripple.
    prepare(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, ratio: number, rippling = false, adaptive = false,
      preference: RenderProfile = 'quality', density = 1) {
      const { width, height } = renderer.domElement
      const budget = motionBudget(width, height, density, preference, samples > 1)
      const nativeCoverage = !!budget?.native
      const usable = !!budget || ratio < 1
      if (profile !== preference) {
        profile = preference
        last = lastPressure = -Infinity
      }
      const now = performance.now()
      camera.updateMatrixWorld()
      offset.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      const p = camera.projectionMatrix.elements
      const continuous =
        usable &&
        now - last < 230 &&
        viewport.x === width &&
        viewport.y === height &&
        Math.abs(p[0] / lens.x - 1) < 0.12 &&
        Math.abs(p[5] / lens.y - 1) < 0.12 &&
        eye.distanceToSquared(camera.position) < 6.25 &&
        Math.abs(facing.dot(camera.quaternion)) > 0.99
      const moving = continuous && (rippling || !view.equals(offset))
      if (moving) {
        measure(now - last, ratio, nativeCoverage)
        if (pressure) lastPressure = now
      } else {
        intervals = elapsed = late = 0
        // A dense screen already uses the motion target from the first
        // moving frame. Don't rebuild it on every short pause during a pan.
        // Static frames, sights and previews still use the native target.
        if (adaptive || !continuous || now - lastPressure > 1200) {
          adaptiveScale = 1
          coverage = 'normal'
          pressure = retried = false
          recovery = 0
        }
      }
      fullGrid = nativeCoverage && coverage !== 'reduced'
      const scale = budget ? (pressure && !fullGrid ? budget.busy : budget.normal) : adaptive ? adaptiveScale : ratio
      const resolve = moving && (!!budget || scale < 1)
      const w = Math.round(width * scale),
        h = Math.round(height * scale)
      // A native-sized moving image can go straight to the normal film
      // pass. It writes no history, even if an earlier pair had this size.
      const resample = resolve && (w !== width || h !== height)
      uniforms.history.value = resample && reproject && w === size.x && h === size.y
      // A guard band can cover a short walking step. A fast swing
      // would pay for both passes and reveal pixels outside the cache.
      // Make the choice on the stable lens, before adding sample jitter.
      // A long step must also fit the actual interval at walking speed,
      // including head movement. A short frame cannot borrow the whole
      // 30 Hz allowance for a camera cut or a sudden lateral displacement.
      const stepMs = now - last
      landscape = landscapeBudget(preference === 'speed', pressure)
      // The speed preset permits more small steps from one capture,
      // not a larger single sideways jump between two camera poses.
      const stepLimit = landscapeBudget(false, pressure)
      steady =
        !!budget &&
        moving &&
        w * h <= 3800000 &&
        withinView(camera, eye, stepMs, stepLimit) &&
        p[0] === lens.x &&
        p[5] === lens.y &&
        eye.distanceToSquared(camera.position) < Math.max(shortView.distanceSq, (stepMs * 0.0066) ** 2) &&
        Math.abs(facing.dot(camera.quaternion)) > 0.99945
      active = resolve
      reproject = resample
      boosted = !!budget
      last = usable ? now : -Infinity
      eye.copy(camera.position)
      facing.copy(camera.quaternion)
      viewport.set(width, height)
      lens.set(p[0], p[5])
      view.copy(offset)
      if (!active) return
      // The layered path borrows the stationary MSAA target, leaving
      // this surface unallocated until a direct or reduced draw.
      const desired = coverage === 'reduced' || budget?.layered ? 0 : budget || pressure ? movingSamples : samples
      const resolveEdges = boosted && !desired
      quad.material = resolveEdges ? edges : material
      uniforms.edgeSoftening.value = !desired ? 0.52 : desired < samples ? 0.25 : 0
      // The normal HDR alpha also stores roughness. Only the speed
      // profile trades the screen-space specular ray for bandwidth.
      const compact = resolveEdges && profile === 'speed'
      const type = compact ? T.UnsignedInt101111Type : T.HalfFloatType
      if (target.samples !== desired || target.texture.type !== type) {
        if (w === target.width && h === target.height) target.dispose()
        target.texture.type = type
        target.texture.format = compact ? T.RGBFormat : T.RGBAFormat
        target.samples = desired
        uniforms.history.value = false
      }
      size.set(w, h)
      target.setSize(w, h)
      if (!reproject) {
        jitter.set(0, 0)
        return
      }
      uniforms.toOldClip.value.multiplyMatrices(previous, offset.invert())
      uniforms.clipping.value.set(camera.near, camera.far)
      next ^= 1
      // At one sample the entire silhouette moves with this offset.
      // Keep the two phases within a third of a pixel of each other.
      const amplitude = resolveEdges ? 0.14 : 0.25
      const phase = next ? amplitude : -amplitude
      jitter.set(phase / w, -phase / h)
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
      edges.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
