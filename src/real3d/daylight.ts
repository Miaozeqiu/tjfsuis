import * as T from 'three'
import { aerialPerspective } from './air'
import { exposureMeter } from './exposure'
import { campusGrade, displayTransform, streetGrade } from './colourGrade'
import { createBounce, resolveBounce } from './bounce'
import { nearField } from './nearField'
import { largeFrameScale, motionResolve, motionScale } from './reconstruct'
import { primeLighting } from './primeLighting'
import type { MobileBudget } from './mobile'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

type Foreground = { colour: T.Texture; depth: T.Texture; projection: T.Vector3; focus: number; detail: number }

// Use depth from the colour pass. Opposite samples cancel on a sloping
// pavement but occlude the recesses under sills, eaves and tree crowns.
const fragmentShader = `
  #include <packing>
  varying vec2 st;
  uniform vec2 size, clipping;
  uniform float focal;
  uniform sampler2D shadowDepth;
  uniform mat4 eyeToShadow;
  uniform vec3 lightView;
  uniform float scatterStrength;
  #ifdef CAMPUS_LIGHT
    ${aerialPerspective}
  #endif
  // Integrate the lit fraction of the air between the eye and the
  // nearest surface using the same orthographic depth as the sun.
  vec3 sunScatter(float depthZ,float air){
    if(scatterStrength<=0.)return vec3(0.);
    vec3 ray=vec3((st-.5)*size/focal,-1.);
    float cosAngle=dot(normalize(ray),lightView);
    if(cosAngle<.69)return vec3(0.);
    float angle2=max(0.,2.-2.*cosAngle);
    vec3 start=eyeToShadow[3].xyz;
    vec3 dir=mat3(eyeToShadow)*normalize(ray);
    float reach=min(depthZ*length(ray),31.);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float through=0.;
    for(int i=0;i<14;i++){
      float t=(float(i)+jitter)/14.;
      vec3 samplePoint=start+dir*(reach*t);
      vec2 border=min(samplePoint.xy,1.-samplePoint.xy);
      float w=smoothstep(0.,.045,min(border.x,border.y));
      float stored=unpackRGBAToDepth(texture2D(shadowDepth,samplePoint.xy));
      through+=w*step(samplePoint.z-.00003,stored);
    }
    float phase=smoothstep(.69,.94,cosAngle)*.002/(.048+angle2);
    float beam=through*(reach/(14.*31.))*phase;
    // Apparent solar radius about .27 degrees. The depth attachment
    // masks the disc at roof edges and behind individual leaf clusters.
    float radius=sqrt(angle2);
    float sun=(1.-smoothstep(.0038,.0057,radius))*5. +.83*exp(-radius*69.)+.145*exp(-radius*10.);
    return vec3(1.,.823,.535)*scatterStrength*(beam+air*sun);
  }

  uniform sampler2D colour, depth;

  uniform bool reconstructing, singleSample;
  uniform float detailFocus;
  ${nearField}
  ${resolveBounce}
  const vec3 lumaWeights=vec3(.2126,.7152,.0722);
  vec3 highlights(vec3 colour){
    float y=dot(colour,lumaWeights);
    return colour*smoothstep(.9,1.48,y)/(1.+y*.85);
  }
  vec3 bloom(float gain) {
    // Threshold exposed luminance together, without clipping a separate
    // channel out of brick, coloured glass or a specular reflection.
    vec3 a=textureLod(colour,st,2.6).rgb*gain;
    vec3 b=textureLod(colour,st,4.3).rgb*gain;
    return .054*highlights(a)+.041*highlights(b);
  }

  float eyeDepth(vec2 uv) {
    float z=texture2D(depth,uv).x;
    return clipping.x/(1.-z*(1.-clipping.x/clipping.y));
  }
  float horizon(vec2 uv,float centre,float span) {
    float height=centre-eyeDepth(uv);
    float cutoff=1.-smoothstep(.8+span,3.5+span,abs(height));
    return cutoff*height*inversesqrt(height*height+span*span);
  }
  float contact(float z) {
    // Only resolve the first few pixels here when the larger, colour-aware
    // hemisphere is available. Keep the old full radius on mobile.
    float radius=hdr?clamp(focal*.045/z,1.5,4.):clamp(focal*.95/z,2.,28.);
    float angle=fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))*3.141593;
    vec2 dir=vec2(cos(angle),sin(angle));
    float total=0.;
    for(int i=0;i<7;i++){
      if(hdr && i==4)break;
      float scale=(float(i)+.5)/(hdr?4.:7.);
      float pixel=1.1+scale*scale*radius;
      vec2 delta=dir*pixel/size;
      float span=pixel*z/focal;
      float pair=horizon(st+delta,z,span)+horizon(st-delta,z,span);
      total+=max(0.,pair-.095);
      dir=mat2(.3624,.9320,-.9320,.3624)*dir;
    }
    return 1.-clamp(total*(hdr?.094:.083),0.,hdr?.38:.57)*(1.-smoothstep(125.,370.,z));
  }

  // During inspection only, rack focus from the campus to the hands.
  // Use the existing HDR pyramid. A regular walk, aim or sprint always
  // resolves the full scene at the original sample positions.
  vec3 defocus(float radius) {
    vec3 sum=vec3(0.);
    float lod=hdr ? max(0.,log2(max(1.,radius))-.98) : 0.;
    vec2 axis=vec2(.6,.8);
    for(int i=0;i<9;i++){
      float r=sqrt((float(i)+.24)/9.);
      sum+=textureLod(colour,st+axis*r*radius/size,lod).rgb;
      axis=mat2(-.737,.6755,-.6755,-.737)*axis;
    }
    return sum/9.;
  }
  vec3 daylight(float gain){
    float z=eyeDepth(st);
    // Adjacent pixels can belong to the opaque rig and skip this branch.
    // Implicit derivatives there can select a sky-coloured mip at the cuff.
    vec3 raw=textureLod(colour,st,0.).rgb;
    if(hdr || singleSample){
      // Directional edge resolve in compressed luminance. Preserve contrast on
      // isolated mortar seams and reduce stair steps on long oblique rails.
      vec2 texel=1./size;
      vec3 h=vec3(.2126,.7152,.0722);
      vec3 l=textureLod(colour,st-vec2(texel.x,0.),0.).rgb;
      vec3 r=textureLod(colour,st+vec2(texel.x,0.),0.).rgb;
      vec3 u=textureLod(colour,st+vec2(0.,texel.y),0.).rgb;
      vec3 d=textureLod(colour,st-vec2(0.,texel.y),0.).rgb;
      vec4 lum=sqrt(max(vec4(dot(l,h),dot(r,h),dot(u,h),dot(d,h)),0.));
      vec2 grad=abs(vec2(lum.r-lum.g,lum.b-lum.a));
      float contrast=max(grad.x,grad.y);
      if(contrast>.095){
        vec3 edge=mix((l+r)*.5,(u+d)*.5,smoothstep(-.13,.13,grad.x-grad.y));
        raw=mix(raw,edge,(reconstructing?.13:.32)*smoothstep(.095,.42,contrast));
      }
      raw=min(raw,vec3(12.));
    }
    if(detailFocus>.001){
      float radius=min(hdr?8.5:3.5,size.y*.007)*detailFocus;
      raw=mix(raw,defocus(radius),smoothstep(.0,.43,detailFocus));
    }
    float air=smoothstep(clipping.y*.92,clipping.y,z);
    float ao=1.;
    if(air<.99) ao=mix(contact(z),1.,detailFocus*.72);
    vec3 c=max(raw*ao,vec3(0.));
    if(hdr)c*=indirect(z);
    #ifdef CAMPUS_LIGHT
      c=atmosphere(c,z,air);
    #endif
    c+=sunScatter(z,air);
    return c*gain+(hdr&&!street?bloom(gain):vec3(0.));
  }
  ${displayTransform}
  void main(){
    vec4 layer=equipped&&!reconstructing?nearLayer(size):vec4(0.);
    float gain=meterGain();
    vec3 film=layer.rgb*gain;
    if(layer.a<1.) film+=daylight(gain)*(1.-layer.a);
    vec2 v=st-.5;
    film=develop(film*(1.-(street?.079:.145)*dot(v,v)));
    if(street&&hdr&&layer.a<1.){
      // Screen the exposed halo after tone mapping. Reuse the HDR pyramid
      // for the four radii so looking into a reflection needs no readback.
      vec3 glow=vec3(0.);
      for(int i=0;i<4;i++){
        vec3 c=textureLod(colour,st,2.+float(i)*1.12).rgb*gain;
        glow+=c*clamp((dot(c,lumaWeights)-.86)/1.46,0.,1.)*.25;
      }
      vec3 screen=.134*glow/(glow+.61);
      vec3 graded=sRGBTransferOETF(vec4(film,1.)).rgb;
      graded+=(1.-graded)*screen*(1.-layer.a);
      film=sRGBTransferEOTF(vec4(graded,1.)).rgb;
    }
    gl_FragColor=vec4(film,reconstructing?eyeDepth(st):1.);
    #include <colorspace_fragment>
  }
`

export function daylightPass(campus = false, preload?: readonly T.Texture[], mobile?: MobileBudget) {
  let releasePrograms: (() => void) | undefined
  const size = new T.Vector2()
  const clipping = new T.Vector2()
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 2,
    colorSpace: T.SRGBColorSpace,
  })
  const meter = campus ? exposureMeter(target.texture, target.depthTexture!) : undefined
  const normalGrade = campusGrade()
  let matchGrade: T.Data3DTexture | undefined
  const optics = {
    ...meter?.uniforms,
    hdr: { value: false },
    colour: { value: target.texture },
    colourGrade: { value: normalGrade },
    street: { value: false },
    equipped: { value: false },
    gear: { value: null as T.Texture | null },
    gearDepth: { value: null as T.Texture | null },
    gearLens: { value: new T.Vector3() },
    sightFocus: { value: 0 },
  }
  const uniforms = {
    ...optics,
    detailFocus: { value: 0 },
    depth: { value: target.depthTexture },
    shadowDepth: { value: null as T.Texture | null },
    eyeToShadow: { value: new T.Matrix4() },
    upView: { value: new T.Vector3() },
    eyeHeight: { value: 0 },
    lightView: { value: new T.Vector3() },
    scatterStrength: { value: 0 },
    size: { value: size },
    clipping: { value: clipping },
    focal: { value: 1 },
    singleSample: { value: !!mobile },
    reconstructing: { value: false },
    bounceLight: { value: null as T.Texture | null },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    defines: campus ? { CAMPUS_LIGHT: 1 } : {},
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader,
  })
  const quad = new FullScreenQuad(material)
  let motion: ReturnType<typeof motionResolve> | undefined
  function present(renderer: T.WebGLRenderer) {
    if (motion?.active) renderer.setRenderTarget(motion.output)
    quad.render(renderer)
    if (motion?.active) motion.present(renderer)
  }
  function compose(renderer: T.WebGLRenderer, layer?: Foreground) {
    uniforms.gear.value = layer?.colour ?? null
    uniforms.gearDepth.value = layer?.depth ?? null
    if (layer) uniforms.gearLens.value.copy(layer.projection)
    uniforms.sightFocus.value = layer?.focus ?? 0
    uniforms.detailFocus.value = layer?.detail ?? 0
    uniforms.equipped.value = !!layer
    present(renderer)
  }
  let bounce: ReturnType<typeof createBounce> | undefined
  let movingBounce: ReturnType<typeof createBounce> | undefined
  let configured = false
  function configure(renderer: T.WebGLRenderer) {
    if (configured) return
    const gl = renderer.getContext() as WebGL2RenderingContext
    const small = renderer.domElement.clientWidth < 700
    // A single linear colour surface preserves highlights on capable phones.
    // Only desktop allocates the extra HDR pyramid, temporal and bounce buffers.
    const linear = (mobile ? !mobile.lite : !small) && renderer.extensions.has('EXT_color_buffer_float')
    if (mobile) target.samples = 0
    else {
      const supported = gl.getInternalformatParameter(
        gl.RENDERBUFFER,
        linear ? gl.RGBA16F : gl.RGBA8,
        gl.SAMPLES,
      ) as Int32Array
      target.samples = Math.min(small ? 2 : 4, supported[0] ?? 0)
    }
    if (linear) {
      target.texture.type = T.HalfFloatType
      target.texture.colorSpace = T.LinearSRGBColorSpace
    }
    if (linear && !mobile) {
      target.texture.generateMipmaps = true
      target.texture.minFilter = T.LinearMipmapLinearFilter
      uniforms.hdr.value = true
      bounce = createBounce(uniforms)
      uniforms.bounceLight.value = bounce.texture
    }
    configured = true
  }
  return {
    target,
    compose,
    get sceneDepth() { return uniforms.depth.value! },
    get sampleShift() { return motion?.active ? motion.jitter : undefined },
    street(enabled: boolean) {
      motion?.invalidate()
      uniforms.street.value = enabled
      uniforms.colourGrade.value = enabled ? (matchGrade ??= streetGrade()) : normalGrade
      meter?.invalidate(enabled)
    },
    resetExposure: () => meter?.invalidate(uniforms.street.value),
    adapt: (dt: number) => meter?.advance(dt) ?? false,
    recompose: present,
    pending: () => motion?.active ?? false,
    frameHeight(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, enabled: boolean, rippling = false) {
      configure(renderer)
      const allowed = enabled && uniforms.hdr.value
      const density = allowed ? motionScale(renderer) : 1
      const adaptive = allowed && density === 1
      const scale = adaptive ? largeFrameScale(renderer) : density
      if (scale < 1) motion ??= motionResolve(target.samples, optics)
      motion?.prepare(renderer, camera, scale, rippling, adaptive)
      // Choose the same physical detail for both frames of a pair and
      // the first stationary frame. A stop must not grow new branches.
      return Math.round(renderer.domElement.height * density)
    },
    draw(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera,
      sun: T.DirectionalLight, foreground?: () => Foreground | undefined) {
      configure(renderer)
      const temporal = motion?.active ? motion : undefined
      const sceneTarget = temporal?.target ?? target
      if (!temporal) {
        renderer.getDrawingBufferSize(size)
        target.setSize(size.x, size.y)
      } else size.set(sceneTarget.width, sceneTarget.height)
      uniforms.reconstructing.value = !!temporal
      uniforms.colour.value = sceneTarget.texture
      uniforms.depth.value = sceneTarget.depthTexture
      clipping.set(camera.near, camera.far)
      uniforms.focal.value = 0.5 * size.y * camera.projectionMatrix.elements[5]
      renderer.setRenderTarget(sceneTarget)
      if (preload && !releasePrograms) {
        const stages = motion && { compose: material, resolve: motion.material }
        releasePrograms = primeLighting(renderer, scene, camera, stages, preload)
      }
      // Only the main pass resolves optical depth. Keep Three's fog
      // for off-screen reflections, which use their own virtual eye.
      const fog = campus && scene.fog instanceof T.FogExp2 ? scene.fog : null
      const density = fog?.density ?? 0
      if (fog) fog.density = 0
      try {
        temporal?.project(camera)
        renderer.render(scene, camera)
      } finally {
        temporal?.restore(camera)
        if (fog) fog.density = density
      }
      uniforms.upView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
      uniforms.eyeHeight.value = camera.matrixWorld.elements[13]
      const viewSun = uniforms.lightView.value
        .subVectors(sun.position, sun.target.position)
        .transformDirection(camera.matrixWorldInverse)
      if (bounce) {
        meter?.measure(renderer, camera, size, sceneTarget)
        const transfer = temporal ? (movingBounce ??= createBounce(uniforms)) : bounce
        uniforms.bounceLight.value = transfer.texture
        transfer.draw(renderer)
      }
      const shadow = sun.shadow
      uniforms.shadowDepth.value = shadow.map?.texture ?? null
      const nearGround = 1 - T.MathUtils.smoothstep(camera.position.y, 12, 37)
      uniforms.scatterStrength.value =
        shadow.map && viewSun.z < 0.1 ? (campus ? 1 : nearGround) * sun.intensity * 0.255 : 0
      uniforms.eyeToShadow.value.multiplyMatrices(shadow.matrix, camera.matrixWorld)
      renderer.setRenderTarget(null)
      compose(renderer, foreground?.())
    },
    dispose() {
      releasePrograms?.()
      meter?.dispose()
      normalGrade.dispose()
      matchGrade?.dispose()
      bounce?.dispose()
      movingBounce?.dispose()
      motion?.dispose()
      target.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
