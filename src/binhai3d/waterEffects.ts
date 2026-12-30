import * as T from 'three'
import { waterContacts } from './waterContacts'

// A bounded pool covers overlapping taps and a sustained automatic burst.
// Store the acceptance of each hit once. An occluded point must not suddenly
// make waves if the camera moves away from the rail that blocked the tap.
const count = 24
const lifetime = 2.18
const drops = 32

const source = /* glsl */ `
  uniform sampler2D accepted;
  uniform vec4 hits[HITS];
  uniform float level;
  float random(float v){ return fract(sin(v*33.147)*352.63); }
  bool visibleHit(int i, float age) {
    return age>=0. && age<LIFETIME && texelFetch(accepted,ivec2(i,0),0).r>.5;
  }
`

// World-oriented quads write disturbances into a separate water-only pass.
// The red/green pair modulates the slope around neutral grey, blue carries
// aeration and alpha accumulates suspended particles. RGBA8 also works on
// devices without renderable float textures.
const impulseVertex =
  source +
  /* glsl */ `
  varying vec2 radial;
  varying vec4 event;
  varying float row;
  void main(){
    int i=gl_InstanceID;
    vec4 p=hits[i];
    if(!visibleHit(i,p.z)){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float reach=(.45+1.31*p.z)*p.w;
    radial=position.xy*2.*reach;
    event=p;
    row=(float(i)+.5)/float(HITS);
    vec3 point=vec3(p.x+radial.x,level,p.y+radial.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }
`
const impulseFragment = /* glsl */ `
  uniform sampler2D windField, limits;
  varying vec2 radial;
  varying vec4 event;
  varying float row;
  void main(){
    float age=event.z;
    vec2 q=radial/event.w;
    float r=length(q);
    float aa=max(.002,fwidth(r));
    vec2 n=q/max(.001,r);
    float front=.035+1.19*age;
    if(r>front+.32)discard;
    float angle=atan(n.y,n.x+.00001)*.159155;
    float shore=textureLod(limits,vec2(angle,row),0.).r*3.2;
    if(r>shore)discard;
    vec4 pattern=texture2D(windField,event.xy*.24+radial*.37-age*vec2(.07,.012));
    vec4 chop=texture2D(windField,event.xy*.48+radial*.91+age*vec2(.042,-.028));
    float drift=(.035+.059*age)*(pattern.b-.5)+.027*(chop.b-.5)+.018*dot(n,pattern.rg-.5);
    float phase=r-front+drift;
    float trail=phase/(.12+.174*age);
    float fade=(1.-smoothstep(.78,LIFETIME,age))*exp(-.82*age);
    float envelope=exp(-trail*trail)*fade*smoothstep(.0,.065,r);
    // Long waves lead, with shorter and slower ripples in the wake.
    float frequency=34.+8.*clamp(-trail,0.,2.);
    float wave=sin(phase*frequency)*envelope;
    float returnWave=r-.79*age-.021-drift*.71;
    wave+=.45*sin(58.*returnWave)*exp(-51.*returnWave*returnWave)*fade;
    // A soft, lossy return from the first contact. Do not carry the
    // original front through the islands or the stepping stones.
    float echo=2.*shore-r-front-.6*drift;
    float reflected=sin(34.*echo)*exp(-34.*echo*echo)*fade*smoothstep(.0,.12,front-shore);
    wave*=.63+.67*chop.b;
    vec2 slope=(n+.27*(pattern.rg-.5))*(wave-.52*reflected)*.222*(1.-smoothstep(.033,.111,aa));
    // The returning splash produces smaller rings at the fall-back points.
    for(int j=0;j<4;j++){
      float k=float(j);
      float t=age-.29-.074*k;
      vec2 d=q-vec2(cos(1.97*k+event.x),sin(1.97*k+event.x))*(.22+.072*k);
      float a=length(d);
      float crest=a-.89*t+.38*drift;
      float amp=smoothstep(.0,.042,t)*(1.-smoothstep(.08,.68,t));
      slope+=.078*d/max(.001,a)*sin(crest*71.)*exp(-218.*crest*crest)*amp;
    }
    float plume=length(q-vec2(.052*age,.012*age)+.11*(pattern.rg-.5));
    float mist=plume/(.105+.34*sqrt(age));
    float silt=exp(-2.43*mist*mist)*smoothstep(.01,.23,age)*(1.-smoothstep(.36,LIFETIME,age));
    float fizz=exp(-3.1*mist*mist)*exp(-2.74*age);
    float delayed=smoothstep(.13,.33,age)*(1.-smoothstep(.37,1.12,age));
    fizz+=.49*delayed*exp(-6.*(mist-.46)*(mist-.46))*chop.a;
    fizz+=.29*envelope*exp(-1350.*phase*phase);
    fizz+=.33*abs(reflected)*exp(-18.*max(0.,shore-r));
    float foam=smoothstep(.11,.92,fizz*(.16+pattern.a+1.02*chop.b));
    slope+=fizz*(pattern.rg-.5)*1.1;
    if(dot(slope,slope)+silt+foam<.000016)discard;
    // MOD2X combines gradients multiplicatively. Exponential encoding
    // lets foam add in blue while silt uses direct additive alpha.
    gl_FragColor=vec4(.5+clamp(slope,vec2(-.46),vec2(.46)),.5*exp2(foam),silt);
  }
`

// A thin sheet first moves out from the point of entry. A short central
// upwelling follows as the cavity closes. Angular modes are periodic so
// the join in the sheet has neither a gap nor a doubled highlight.
const sheetVertex =
  source +
  /* glsl */ `
  varying vec3 sheet;
  varying vec3 localEye;
  varying vec2 streak;
  void main(){
    int i=gl_InstanceID/2;
    float jet=float(gl_InstanceID-i*2);
    vec4 h=hits[i];
    float t=h.z/sqrt(max(.001,h.w))-.046*jet;
    float life=mix(.29,.353,jet);
    if(!visibleHit(i,h.z)||t<=.0||t>=life){gl_Position=vec4(2.,2.,2.,1.);return;}
    float u=position.x+.5;
    float v=position.y+.5;
    float a=u*6.283185+2.14*h.x+jet;
    float w=t/life;
    float tear=.52*sin(6.*a+1.56*w)+.28*sin(9.*a+h.y)+.2*sin(14.*a-h.y+1.52*w);
    float ridge=.51*sin(3.*a+h.x)+.49*sin(5.*a+h.y);
    float height=4.905*t*(life-t)*v*(.99+.41*tear+.16*ridge)*mix(1.14,1.59,jet);
    float radius=mix(.038+.115*w+(.071+.013*ridge)*v*v,.067-.041*v+.018*v*v*v,jet);
    radius*=1.+.17*tear+.12*ridge+.155*sin(9.*v-19.*t+2.*ridge);
    vec2 n=vec2(cos(a),sin(a));
    vec2 p=h.xy+h.w*(radius*n+height*jet*vec2(.14+.08*sin(9.*v),-.09));
    vec3 at=vec3(p.x,level+h.w*height-.012,p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
    sheet=vec3(v,tear,1.-smoothstep(.41,1.,w));
    streak=n*.63+vec2(v*.34-w*.242,h.x+v*.47-w*.12);
    localEye=at-cameraPosition;
  }
`
const sheetFragment = /* glsl */ `
  uniform sampler2D windField;
  varying vec3 sheet;
  varying vec3 localEye;
  varying vec2 streak;
  void main(){
    vec4 noise=texture2D(windField,streak);
    vec3 normal=normalize(cross(dFdx(localEye),dFdy(localEye)));
    float edge=1.-abs(dot(normalize(localEye),normal));
    float air=clamp(.19+.49*noise.a+.43*noise.g+.59*edge*edge,.0,1.);
    float breakup=1.-smoothstep(.42,.94,sheet.x-.24*sheet.y-.85*(noise.b-.5));
    breakup*=1.-smoothstep(.74,1.,sheet.x);
    float opacity=sheet.z*breakup*(.18+.56*air)*smoothstep(.0,.19,sheet.x);
    vec3 tint=mix(vec3(.13,.22,.24),vec3(1.16,1.37,1.45),air*air);
    gl_FragColor=vec4(tint,opacity);
    #include <colorspace_fragment>
  }
`
// A separate world pass carries droplets above the interface. The first
// drops land at the origins of the secondary rings, under campus gravity.
const sprayVertex =
  source +
  /* glsl */ `
  varying vec2 drop;
  varying float shine;
  void main(){
    int i=gl_InstanceID/DROPS;
    float k=float(gl_InstanceID-i*DROPS);
    vec4 h=hits[i];
    float t=h.z;
    float seed=float(gl_InstanceID)+h.y;
    float power=h.w;
    float end=k<4.?.29+.074*k:(.18+.48*random(seed))*sqrt(power);
    if(!visibleHit(i,t)||t>=end){gl_Position=vec4(2.,2.,2.,1.);return;}
    float a=k<4.?1.97*k+h.x:k*2.39996+random(seed+6.);
    float range=k<4.?.22+.072*k:.062+.43*random(seed+3.);
    vec2 point=h.xy+power*vec2(cos(a),sin(a))*range*(.08+.92*t/end);
    float height=4.905*t*(end-t);
    vec4 centre=viewMatrix*vec4(point.x,level+.013+height,point.y,1.);
    float radius=(.0028+.008*pow(random(seed+1.),2.))*power;
    radius=max(radius,-centre.z*.00067);
    vec2 drift=power*vec2(cos(a),sin(a))*range*.92/end;
    vec3 velocity3=mat3(viewMatrix)*vec3(drift.x,4.905*(end-2.*t),drift.y);
    vec2 velocity=velocity3.xy-centre.xy*velocity3.z/min(-.04,centre.z);
    vec2 axis=normalize(velocity+vec2(.0001,0.));
    vec2 side=vec2(axis.y,-axis.x);
    drop=2.*position.xy;
    centre.xy+=radius*(side*drop.x+axis*drop.y*(1.+length(velocity)*.85));
    gl_Position=projectionMatrix*centre;
    shine=(.62+.38*random(seed-1.))*smoothstep(0.,.034,end-t);
  }
`
const sprayFragment = /* glsl */ `
  varying vec2 drop;
  varying float shine;
  void main(){
    float radius=dot(drop,drop);
    if(radius>1.)discard;
    float spec=exp(-6.*dot(drop-vec2(.17,.38),drop-vec2(.17,.38)));
    vec3 tint=mix(vec3(.15,.29,.31),vec3(.96,1.09,1.22),.47+.49*drop.y);
    gl_FragColor=vec4(tint+spec*1.75,(.58+.38*spec)*shine*(1.-smoothstep(.38,1.,radius)));
    #include <colorspace_fragment>
  }
`

export function waterEffects(
  scene: T.Scene,
  lakeMaterial: T.ShaderMaterial,
  level: number,
  waves: T.Texture,
) {
  const contacts = waterContacts(count)
  const pointer = new T.Raycaster()
  const hitPoint = new T.Vector3()
  const hits = Array.from({ length: count }, () => new T.Vector4(0, 0, -1, 0))
  const pending = new Set<number>()
  let next = 0,
    remaining = 0
  const mask = new T.WebGLRenderTarget(count, 1, {
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  mask.scissorTest = true
  const map = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const plane = new T.PlaneGeometry(1, 1)
  const checkPoint = new T.Vector3()
  const depth = { value: null as T.Texture | null }
  const pick = new T.ShaderMaterial({
    uniforms: { opaqueDepth: depth, at: { value: checkPoint } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(2.*position.xy,0.,1.);}',
    fragmentShader: `
      uniform sampler2D opaqueDepth;
      uniform vec3 at;
      void main(){
        float solid=texture2D(opaqueDepth,at.xy).x;
        bool inside=max(abs(at.x-.5),abs(at.y-.5))<.5;
        gl_FragColor=vec4(inside && solid>=at.z ? 1. : 0.);
      }
    `,
  })
  const verify = new T.Mesh(plane, pick)
  verify.name = 'water-hit-test'
  verify.frustumCulled = false
  const settings = {
    uniforms: {
      hits: { value: hits },
      level: { value: level },
      accepted: { value: mask.texture },
      limits: { value: contacts.limits },
      windField: { value: waves },
    },
    defines: { HITS: count, DROPS: drops, LIFETIME: lifetime },
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  }
  const write = new T.ShaderMaterial({
    ...settings,
    vertexShader: impulseVertex,
    fragmentShader: impulseFragment,
    depthTest: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.DstColorFactor,
    blendDst: T.SrcColorFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneFactor,
  })
  const splash = new T.ShaderMaterial({
    ...settings,
    vertexShader: sprayVertex,
    fragmentShader: sprayFragment,
  })
  const field = new T.InstancedMesh(plane, write, count)
  const spray = new T.InstancedMesh(plane, splash, count * drops)
  const film = new T.ShaderMaterial({
    ...settings,
    vertexShader: sheetVertex,
    fragmentShader: sheetFragment,
    side: T.DoubleSide,
  })
  const sheets = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 84, 8), film, count * 2)
  sheets.name = 'water-sheets'
  sheets.frustumCulled = false
  sheets.renderOrder = -91
  spray.add(sheets)
  field.frustumCulled = spray.frustumCulled = false
  field.name = 'water-disturbance'
  spray.name = 'water-spray'
  spray.renderOrder = -90
  spray.visible = false
  scene.add(spray)
  const uniforms = lakeMaterial.uniforms
  uniforms.surfaceEffects = { value: map.texture }
  uniforms.disturbed = { value: false }
  const neutral = new Float32Array([0.5, 0.5, 0.5, 0])

  return {
    spray,
    get active() {
      return remaining > 0
    },
    impact(camera: T.PerspectiveCamera, point: T.Vector2, strength = 1) {
      pointer.setFromCamera(point, camera)
      const { origin, direction } = pointer.ray
      if (direction.y >= -0.001 || origin.y <= level) return
      const range = (level - origin.y) / direction.y
      if (range > 80) return
      pointer.ray.at(range, hitPoint)
      const { x, z } = hitPoint
      if (!contacts.trace(next, x, z, strength)) return
      hits[next].set(x, z, 0, strength)
      pending.add(next)
      next = (next + 1) % count
      remaining = lifetime
      spray.visible = sheets.visible = true
      return range
    },
    advance(dt: number) {
      if (remaining <= 0) return
      remaining = Math.max(0, remaining - dt)
      spray.visible = sheets.visible = false
      for (const p of hits) {
        if (p.z < 0) continue
        p.z += dt
        if (p.z >= lifetime) p.z = -1
        else if (p.z < 0.84) spray.visible = true
        if (p.z > 0 && p.z < 0.51) sheets.visible = true
      }
      return true
    },
    draw(renderer: T.WebGLRenderer, camera: T.Camera, opaque?: T.WebGLRenderTarget) {
      uniforms.disturbed.value = false
      if (!remaining || !opaque) return
      const factor = Math.min(0.8, 960 / opaque.width)
      map.setSize(Math.ceil(opaque.width * factor), Math.ceil(opaque.height * factor))
      const target = renderer.getRenderTarget()
      const autoClear = renderer.autoClear
      const refresh = renderer.shadowMap.needsUpdate
      renderer.shadowMap.needsUpdate = false
      try {
        if (pending.size) {
          depth.value = opaque.depthTexture
          for (const index of pending) {
            const p = hits[index]
            checkPoint
              .set(p.x, level, p.y)
              .applyMatrix4(camera.matrixWorldInverse)
              .applyMatrix4(camera.projectionMatrix)
              .multiplyScalar(0.5)
              .addScalar(0.5)
            mask.viewport.set(index, 0, 1, 1)
            mask.scissor.copy(mask.viewport)
            renderer.setRenderTarget(mask)
            renderer.render(verify, camera)
          }
          pending.clear()
        }
        renderer.setRenderTarget(map)
        // Preserve a neutral slope with zero silt even in a premultiplied
        // canvas. A regular clear colour would multiply RGB by zero alpha.
        renderer.autoClear = false
        const gl = renderer.getContext() as WebGL2RenderingContext
        gl.clearBufferfv(gl.COLOR, 0, neutral)
        renderer.render(field, camera)
        uniforms.disturbed.value = true
      } finally {
        renderer.autoClear = autoClear
        renderer.setRenderTarget(target)
        renderer.shadowMap.needsUpdate = refresh
      }
    },
    dispose() {
      scene.remove(spray)
      sheets.geometry.dispose()
      sheets.dispose()
      film.dispose()
      field.dispose()
      spray.dispose()
      plane.dispose()
      write.dispose()
      splash.dispose()
      pick.dispose()
      contacts.limits.dispose()
      mask.dispose()
      map.dispose()
    },
  }
}
