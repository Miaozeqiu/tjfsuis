import * as T from 'three'
import { observeFall, reported } from '../online/deathTiming'
import { aerialPerspective } from './air'
import { exposureMeter } from './exposure'
import { campusGrade, displayTransform, streetGrade } from './colourGrade'
import { createBounce, resolveBounce } from './bounce'
import { nearField } from './nearField'
import { largeFrameScale, motionResolve, motionScale } from './reconstruct'
import type { RenderProfile } from './renderPolicy'
import { primeLighting } from './primeLighting'
import type { MobileBudget } from './mobile'
import { handheldMotion, landscapeShift } from './shift'
import { fieldLayer } from './fieldLayer'
import { smokeBank } from './smokeScreen'
import { playerShadows, playerOcclusion } from './playerShadows'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

type Foreground = {
  colour: T.Texture; depth: T.Texture; projection: T.Vector3; focus: number; detail: number
  half?: boolean
  aperture?: T.Vector4
}

// Use depth from the colour pass. Opposite samples cancel on a sloping
// pavement but occlude the recesses under sills, eaves and tree crowns.
const fragmentShader = `
  #include <packing>
  varying vec2 st;
  uniform vec2 size, clipping;
  uniform float focal, deathAge;
  uniform sampler2D shadowDepth;
  uniform mat4 eyeToShadow;
  uniform vec3 lightView;
  uniform float scatterStrength;
  ${playerOcclusion}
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

  uniform sampler2D colour, depth, smokeLayer;
  uniform bool smoking;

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
  // GTL CompositePS. A 1.5 texel tent suppresses the march jitter.
  // Fetch depth from the same attachment and pixel as the marcher.
  vec4 fogAt(vec2 uv) {
    vec4 plain=textureLod(smokeLayer,uv,0.);
    if(plain.a<=.0001)return plain;
    vec2 grid=vec2(textureSize(smokeLayer,0));
    vec2 p=uv*grid-.5, centre=floor(p+.5), f=p-centre;
    if(plain.a>=.9999){
      vec2 mid=.5*(1.5-abs(f));
      vec2 left=.5-f, right=.5+f;
      vec2 sum=1.+2.*mid;
      vec2 l=(centre+.5-left/(mid+left))/grid;
      vec2 r=(centre+.5+right/(mid+right))/grid;
      vec2 t=(right+mid)/sum;
      vec4 a=mix(textureLod(smokeLayer,l,0.),textureLod(smokeLayer,vec2(r.x,l.y),0.),t.x);
      vec4 b=mix(textureLod(smokeLayer,vec2(l.x,r.y),0.),textureLod(smokeLayer,r,0.),t.x);
      // Fold adjacent taps of the same tent into four filtered reads.
      // Never open an opaque ray or consult the surface behind it.
      vec4 wide=mix(a,b,t.y);
      return wide.a==1.?wide:plain;
    }
    float z=eyeDepth(uv);
    vec4 col=vec4(0.);
    float total=0.;
    float nearest=1.e5;
    // Only three columns and rows have non-zero weights in the 4x4
    // footprint. The fourth is always outside the tent.
    for(int k=0;k<9;k++){
      vec2 off=vec2(k%3,k/3)-1.;
      vec2 texel=clamp(centre+off,vec2(0.),grid-1.);
      vec2 w=1.5-abs(off-f);
      float zi=eyeDepth((texel+.5)/grid);
      float rel=abs(z-zi)/max(z,1.);
      float amount=w.x*w.y*exp2(-rel*57.7078);
      col+=texelFetch(smokeLayer,ivec2(texel),0)*amount;
      total+=amount;
      nearest=min(nearest,zi);
    }
    if(total<.0001)return z<nearest?vec4(0.):plain;
    return col/total;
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
      #ifdef DIRECT_MOTION
        // One-sample diagonal rails can have matching opposite neighbours.
        // Also compare the centre, only on the direct 1x motion path.
        vec3 edge=mix((l+r)*.5,(u+d)*.5,smoothstep(-.13,.13,grad.x-grad.y));
        float peak=abs(sqrt(max(0.,dot(raw,h)))-dot(lum,vec4(.25)));
        float line=smoothstep(.065,.43,peak);
        raw=mix(raw,edge,max(.54*smoothstep(.095,.42,contrast),.42*line));
      #else
        if(contrast>.095){
          vec3 edge=mix((l+r)*.5,(u+d)*.5,smoothstep(-.13,.13,grad.x-grad.y));
          raw=mix(raw,edge,(reconstructing?.13:.32)*smoothstep(.095,.42,contrast));
        }
      #endif
      raw=min(raw,vec3(12.));
    }
    if(detailFocus>.001){
      float radius=min(hdr?8.5:3.5,size.y*.007)*detailFocus;
      raw=mix(raw,defocus(radius),smoothstep(.0,.43,detailFocus));
    }
    if(rifleLens.w>0.){
      float edge=eyepiece(size);
      float surround=smoothstep(.98,1.16,edge)*rifleLens.w;
      if(hdr && surround>.01) raw=mix(raw,textureLod(colour,st,2.8).rgb,surround);
      raw*=1.-rifleLens.w*(.3*smoothstep(.74,1.,edge)+.39*smoothstep(1.,1.5,edge));
    }
    float air=smoothstep(clipping.y*.92,clipping.y,z);
    float ao=1.;
    if(air<.99) ao=mix(contact(z),1.,detailFocus*.72);
    vec3 c=max(raw*ao,vec3(0.));
    if(playerRange>0.)c=shadePlayer(c,z);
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
    float clearAir=1.;
    if(layer.a<1.){
      vec4 cloud=smoking?fogAt(st):vec4(0.);
      cloud.rgb*=2.;
      if(immersion>0.){
        vec3 core=mix(vec3(.186,.192,.202),vec3(.307,.302,.293),st.y);
        cloud=mix(cloud,vec4(core,1.),immersion);
      }
      clearAir=1.-cloud.a;
      vec3 back=cloud.rgb*gain;
      if(clearAir>0.)back+=daylight(gain)*clearAir;
      film+=back*(1.-layer.a);
    }
    vec2 v=st-.5;
    film=develop(film*(1.-(street?.079:.145)*dot(v,v)));
    if(street&&hdr&&layer.a<1.&&clearAir>0.){
      // Screen the exposed halo after tone mapping. Reuse the HDR pyramid
      // for the four radii so looking into a reflection needs no readback.
      vec3 glow=vec3(0.);
      for(int i=0;i<4;i++){
        vec3 c=textureLod(colour,st,2.+float(i)*1.12).rgb*gain;
        glow+=c*clamp((dot(c,lumaWeights)-.86)/1.46,0.,1.)*.25;
      }
      vec3 screen=.134*glow/(glow+.61);
      vec3 graded=sRGBTransferOETF(vec4(film,1.)).rgb;
      graded+=(1.-graded)*screen*(1.-layer.a)*clearAir;
      film=sRGBTransferEOTF(vec4(graded,1.)).rgb;
    }
    if(deathAge>=0.){
      // The 32^3 death_cam_phase1 LUT is separable to within one 8-bit
      // level. The second volume is black. Grade the scene in display
      // space here, without a second pass or touching the player HUD.
      vec3 display=sRGBTransferOETF(vec4(film,1.)).rgb;
      float rim=smoothstep(.0903,.0903+.4665,length(st-.5));
      vec3 first=display*vec3(1.,148./255.,148./255.);
      first*=mix(vec3(1.),vec3(.533276,.109462,.109462),.0964*rim);
      display=mix(display,first,smoothstep(0.,.085,deathAge));
      display*=1.-smoothstep(${observeFall},${reported},deathAge);
      film=sRGBTransferEOTF(vec4(display,1.)).rgb;
    }
    gl_FragColor=vec4(film,reconstructing?eyeDepth(st):1.);
    #include <colorspace_fragment>
  }
`

export function daylightPass(campus = false, preload?: readonly T.Texture[], mobile?: MobileBudget) {
  let releasePrograms: (() => void) | undefined
  const travelling = campus && !mobile?.lite ? landscapeShift(!!mobile) : undefined
  const portable = travelling && mobile ? handheldMotion() : undefined
  let travel = false,
    fast = false
  const baseLens = new T.Matrix4(),
    baseInverse = new T.Matrix4()
  let field: ReturnType<typeof fieldLayer> | undefined
  const clouds = smokeBank(!!mobile)
  const people = playerShadows(mobile)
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
    ...clouds.uniforms,
    hdr: { value: false },
    colour: { value: target.texture },
    colourGrade: { value: normalGrade },
    street: { value: false },
    equipped: { value: false },
    gear: { value: null as T.Texture | null },
    gearScaleY: { value: 1 },
    gearDepth: { value: null as T.Texture | null },
    gearLens: { value: new T.Vector3() },
    rifleLens: { value: new T.Vector4(0,0,0,0) },
    sightFocus: { value: 0 },
  }
  const uniforms = {
    ...optics,
    ...people.uniforms,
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
    deathAge: { value: -1 },
    singleSample: { value: !!mobile },
    reconstructing: { value: false },
    bounceLight: { value: null as T.Texture | null },
  }
  const makeFilm = (direct = false) => new T.ShaderMaterial({
    uniforms,
    defines: { ...(campus && { CAMPUS_LIGHT: 1 }), ...(direct && { DIRECT_MOTION: 1 }) },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader,
  })
  const material = makeFilm()
  const direct = campus && !mobile ? makeFilm(true) : undefined
  const quad = new FullScreenQuad(material)
  const savedScissor = new T.Vector4()
  const meteredLens = new T.Matrix4()
  const meteredEye = new T.Vector3()
  const meteredAim = new T.Quaternion()
  let lastMeter = -Infinity
  let motion: ReturnType<typeof motionResolve> | undefined
  function present(renderer: T.WebGLRenderer) {
    if (motion?.reproject) renderer.setRenderTarget(motion.output)
    quad.render(renderer)
    if (motion?.reproject) motion.present(renderer)
  }
  function compose(renderer: T.WebGLRenderer, layer?: Foreground) {
    uniforms.gearScaleY.value = layer?.half ? 2 : 1
    uniforms.gear.value = layer?.colour ?? null
    uniforms.gearDepth.value = layer?.depth ?? null
    if (layer) uniforms.gearLens.value.copy(layer.projection)
    if (layer?.aperture) uniforms.rifleLens.value.copy(layer.aperture)
    else uniforms.rifleLens.value.w = 0
    uniforms.sightFocus.value = layer?.focus ?? 0
    uniforms.detailFocus.value = layer?.detail ?? 0
    uniforms.equipped.value = !!layer
    present(renderer)
  }
  let bounce: ReturnType<typeof createBounce> | undefined
  let movingBounce: ReturnType<typeof createBounce> | undefined
  let configured = false
  let movingSamples = 0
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
      // The driver can round a 2x request up to 4x. The foliage shader
      // quantises coverage using the actual colour/depth sample count.
      movingSamples = target.samples
      if (linear && target.samples > 2 && supported.includes(2)) {
        const depths = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES) as Int32Array
        if (depths.includes(2)) movingSamples = 2
      }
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
    clouds,
    people,
    compose,
    get sceneDepth() { return uniforms.depth.value! },
    get lastShift() { return travelling?.lastShift },
    get sampleShift() { return motion?.active ? motion.jitter : undefined },
    invalidateLighting() {
      travelling?.invalidate()
      motion?.invalidate()
      field?.invalidate()
    },
    street(enabled: boolean) {
      if (enabled) travelling?.invalidate()
      else travelling?.release()
      motion?.invalidate()
      field?.invalidate()
      uniforms.street.value = enabled
      uniforms.colourGrade.value = enabled ? (matchGrade ??= streetGrade()) : normalGrade
      meter?.invalidate(enabled)
    },
    resetExposure: () => meter?.invalidate(uniforms.street.value),
    adapt: (dt: number) => meter?.advance(dt) ?? false,
    recompose: present,
    pending: () => motion?.active ?? false,
    releaseRoom() {
      if (portable) travelling?.release()
      else travelling?.invalidate()
      if (!field) return
      uniforms.colour.value = target.texture
      uniforms.depth.value = target.depthTexture
      field.dispose()
      field = undefined
    },
    cached(
      renderer: T.WebGLRenderer,
      camera: T.PerspectiveCamera,
      time: number,
      profile: RenderProfile,
      distant = false,
    ) {
      if (!field || motion?.active) return false
      camera.updateMatrixWorld()
      return field.reusable(
        renderer,
        camera,
        time,
        distant ? (profile === 'speed' ? 125 : 106) : profile === 'speed' ? 65 : 41,
      )
    },
    constrained: () => motion?.constrained ?? false,
    // The inside of a smoke screen is resolved by the very same film
    // shader. No old scene depth, bloom or temporal history may bleed in.
    cover(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, foreground: () => Foreground | undefined) {
      motion?.invalidate()
      motion?.prepare(renderer, camera, 1)
      field?.invalidate()
      travelling?.invalidate()
      clouds.cover()
      renderer.getDrawingBufferSize(size)
      uniforms.reconstructing.value = false
      uniforms.deathAge.value = -1
      uniforms.playerRange.value = 0
      quad.material = material
      renderer.setRenderTarget(null)
      compose(renderer, foreground())
    },
    widen(
      renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, permitted: boolean, mirror = false,
    ) {
      travel &&= permitted
      if (travel && travelling && (motion?.active || portable)) {
        baseLens.copy(camera.projectionMatrix)
        baseInverse.copy(camera.projectionMatrixInverse)
        const output = motion?.active ? motion.target : target
        const reused = travelling.plan(
          renderer, scene, camera, output, motion?.landscape, motion?.sampleTime, motion?.captureSamples,
        )
        // The lake may draw its mirror separately on a reused frame.
        // Never update its texture matrix from a padded or shifted frustum.
        if (mirror && !reused) {
          travel = false
          return false
        }
        if (!reused) travelling.widenLens(camera.projectionMatrix, output.width, output.height, true)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        return reused ? 'reuse' : 'capture'
      }
      return false
    },
    narrow(camera: T.PerspectiveCamera) {
      camera.projectionMatrix.copy(baseLens)
      camera.projectionMatrixInverse.copy(baseInverse)
    },
    frameHeight(
      renderer: T.WebGLRenderer,
      camera: T.PerspectiveCamera,
      enabled: boolean,
      rippling = false,
      profile: RenderProfile = 'quality',
      newSun = false,
    ) {
      configure(renderer)
      const allowed = enabled && uniforms.hdr.value
      const density = allowed ? motionScale(renderer) : 1
      const adaptive = allowed && density === 1
      const scale = adaptive ? largeFrameScale(renderer) : density
      const preference = allowed ? profile : 'quality'
      if (scale < 1 || preference !== 'quality') motion ??= motionResolve(target.samples, movingSamples, optics)
      motion?.prepare(renderer, camera, scale, rippling, adaptive, preference, density)
      fast = preference === 'speed'
      if (!portable && profile === 'quality') travelling?.release()
      travel = !!(
        travelling &&
        preference !== 'quality' &&
        motion?.steady &&
        !rippling &&
        uniforms.street.value &&
        !newSun && !renderer.shadowMap.needsUpdate
      )
      if (portable) {
        travel = portable(
          camera,
          renderer.domElement,
          target,
          enabled && uniforms.street.value && !rippling && !newSun && !renderer.shadowMap.needsUpdate,
        )
      }
      // Choose the same physical detail for both frames of a pair and
      // the first stationary frame. A stop must not grow new branches.
      return Math.round(renderer.domElement.height * density)
    },
    draw(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera,
      sun: T.DirectionalLight, foreground?: () => Foreground | undefined, deathAge = -1,
      actors?: T.Group, cached = false, mirror?: (renderer: T.WebGLRenderer, scene: T.Scene) => void) {
      configure(renderer)
      uniforms.deathAge.value = deathAge
      const temporal = motion?.active ? motion : undefined
      // A 1:1 moving frame can borrow the stationary MSAA target for
      // live branches, people and windows. The padded backdrop keeps
      // its own sample spacing and never includes the live roster.
      let sceneTarget = temporal && !temporal.useNativeTarget ? temporal.target : target
      if (sceneTarget === target) {
        renderer.getDrawingBufferSize(size)
        target.setSize(size.x, size.y)
      } else size.set(sceneTarget.width, sceneTarget.height)
      uniforms.reconstructing.value = !!temporal?.reproject
      quad.material = direct && temporal && !temporal.reproject && !sceneTarget.samples ? direct : material
      uniforms.colour.value = sceneTarget.texture
      uniforms.depth.value = sceneTarget.depthTexture
      clipping.set(camera.near, camera.far)
      uniforms.focal.value = 0.5 * size.y * camera.projectionMatrix.elements[5]
      const mask = camera.userData.scopeMask
      const masked = !mobile && !temporal && !actors && size.x > size.y + 24 &&
        (mask === 'balanced' || mask === 'speed')
      // A full-width exposure reading still needs the hidden sides. On
      // fast settings keep that reading for at most 70 ms, and refresh
      // it immediately on changing zoom, a sharp turn or a camera cut.
      const side = masked ? Math.floor((size.x - size.y) / 2) : 0
      const now = masked ? performance.now() : 0
      const cropped = side > 160 && mask === 'speed' && now >= lastMeter &&
        now - lastMeter < 70 && meteredLens.equals(camera.projectionMatrix) &&
        meteredEye.distanceToSquared(camera.position) < 0.25 &&
        Math.abs(meteredAim.dot(camera.quaternion)) > 0.9997
      if (!masked) lastMeter = -Infinity
      else if (!cropped) {
        lastMeter = now
        meteredLens.copy(camera.projectionMatrix)
        meteredEye.copy(camera.position)
        meteredAim.copy(camera.quaternion)
      }
      // Keep a guard region for the longest bounce ray (124 px), the
      // bloom pyramid and bilinear taps. The projection never changes.
      sceneTarget.scissorTest = cropped
      if (cropped) sceneTarget.scissor.set(side - 152, 0, size.x - 2 * (side - 152), size.y)
      cached = !!(cached && field && actors && !temporal)
      if (!cached) renderer.setRenderTarget(sceneTarget)
      if (preload && !releasePrograms) {
        const stages = {
          compose: material,
          direct,
          backdrop: travelling?.material,
          resolve: motion?.material,
          edges: motion?.edges,
        }
        releasePrograms = primeLighting(renderer, scene, camera, stages, preload)
      }
      // Only the main pass resolves optical depth. Keep Three's fog
      // for off-screen reflections, which use their own virtual eye.
      const fog = campus && scene.fog instanceof T.FogExp2 ? scene.fog : null
      const density = fog?.density ?? 0
      if (fog) fog.density = 0
      try {
        if (temporal?.reproject) temporal.project(camera)
        // Same fog and scene state as a nested reflection, without
        // touching the moving colour/depth or the physical camera.
        mirror?.(renderer, scene)
        const transfer = travel && foreground && deathAge < 0
        if (!transfer) travelling?.invalidate()
        if (transfer && travelling) {
          field?.invalidate()
          travelling.draw(renderer, scene, camera, actors ?? people.layer, sceneTarget, fast)
        } else if (
          actors &&
          !temporal &&
          (uniforms.hdr.value || (mobile && !mobile.lite && target.texture.type === T.HalfFloatType))
        ) {
          // Reuse the same two targets on a handset, whether walking
          // or observing. Store the fixed background in the spare surface
          // and recover the final live depth in the native canvas target.
          field ??= fieldLayer(!mobile, portable ? target : undefined)
          if (!cached) {
            const buffer = portable ? travelling!.still(size.x, size.y) : target
            if (portable) renderer.setRenderTarget(buffer)
            field.capture(renderer, scene, camera, actors, buffer, performance.now())
          }
          sceneTarget = field.draw(renderer, scene, camera, actors)
          uniforms.colour.value = sceneTarget.texture
          uniforms.depth.value = sceneTarget.depthTexture
        } else {
          field?.invalidate()
          renderer.render(scene, camera)
        }
        people.draw(renderer, camera, sun)
        clouds.draw(renderer, camera, sun, sceneTarget.depthTexture!, size.x, size.y)
      } finally {
        if (temporal?.reproject) temporal.restore(camera)
        if (fog) fog.density = density
      }
      uniforms.upView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
      uniforms.eyeHeight.value = camera.matrixWorld.elements[13]
      const viewSun = uniforms.lightView.value
        .subVectors(sun.position, sun.target.position)
        .transformDirection(camera.matrixWorldInverse)
      if (bounce) {
        if (!cropped) meter?.measure(renderer, camera, size, sceneTarget)
        const transfer = temporal ? (movingBounce ??= createBounce(uniforms)) : bounce
        uniforms.bounceLight.value = transfer.texture
        transfer.draw(renderer, temporal?.constrained ? 3 : 2)
      }
      const shadow = sun.shadow
      uniforms.shadowDepth.value = shadow.map?.texture ?? null
      const nearGround = 1 - T.MathUtils.smoothstep(camera.position.y, 12, 37)
      uniforms.scatterStrength.value =
        shadow.map && viewSun.z < 0.1 ? (campus ? 1 : nearGround) * sun.intensity * 0.255 : 0
      uniforms.eyeToShadow.value.multiplyMatrices(shadow.matrix, camera.matrixWorld)
      renderer.setRenderTarget(null)
      const layer = foreground?.()
      if (!masked || renderer.getScissorTest()) return compose(renderer, layer)
      // The visible circle spans 94vmin. Allow the full short dimension
      // plus a few pixels for rounding when the device scale is fractional.
      const dpr = renderer.getPixelRatio()
      const x = Math.floor((side - 4) / dpr)
      renderer.getScissor(savedScissor)
      renderer.setScissor(x, 0, Math.ceil(size.x / dpr) - 2 * x, Math.ceil(size.y / dpr))
      renderer.setScissorTest(true)
      try {
        compose(renderer, layer)
      } finally {
        renderer.setScissorTest(false)
        renderer.setScissor(savedScissor)
      }
    },
    dispose() {
      releasePrograms?.()
      meter?.dispose()
      normalGrade.dispose()
      matchGrade?.dispose()
      bounce?.dispose()
      movingBounce?.dispose()
      field?.dispose()
      clouds.dispose()
      people.dispose()
      travelling?.dispose()
      motion?.dispose()
      target.dispose()
      material.dispose()
      direct?.dispose()
      quad.dispose()
    },
  }
}
