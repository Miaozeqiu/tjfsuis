import * as T from 'three'
import { glossTrace } from './lighting'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// Short-range diffuse transfer. Both the scene colour and the returned
// multiplier are linear. The sky probes carry the low frequency light from
// buildings outside the view; here we only resolve the nearest few metres.
const gather = `
  uniform sampler2D colour, depth;
  uniform vec2 size,clipping;
  uniform float focal;
  varying vec2 st;

  float rangeAt(vec2 p) {
    float d=texelFetch(depth,ivec2(clamp(p,vec2(0.),size-1.)),0).r;
    return clipping.x/(1.-d*(1.-clipping.x/clipping.y));
  }
  vec3 viewPoint(vec2 p,float z) {return vec3((p-.5*size)*(z/focal),-z);}
  // Use the shorter of the two half derivatives. A depth break behind a
  // baluster should never tilt its reconstructed normal towards the sky.
  vec3 tangentAt(vec2 p,vec2 axis,vec3 point){
    float a=rangeAt(p+axis), b=rangeAt(p-axis);
    if(abs(a+point.z)<abs(b+point.z))return viewPoint(p+axis,a)-point;
    return point-viewPoint(p-axis,b);
  }

  #ifdef TRACE_SUN
  ${glossTrace}
  uniform vec3 lightView;
  // Ray in view metres. Resolve contacts smaller than one shadow-map texel.
  // Reproject the sampled pixel centre onto the receiver plane so a shallow
  // angle to a continuous sloping wall cannot occlude the wall itself.
  float sunBlock(vec3 centre, vec3 n, float px, float jitter) {
    float facing=dot(n,lightView);
    if(facing<.032 || centre.z< -48. || dot(n,normalize(-centre))<.14)return 0.;
    float reach=min(.68,66.*px+.14);
    float coverage=0.;
    for(int i=0;i<12;i++){
      float u=(float(i)+.45+.56*jitter)/12.;
      float t=px*1.3+reach*u*(.26+.74*u);
      vec3 ray=centre+lightView*t;
      if(ray.z>=-clipping.x)break;
      vec2 at=.5*size-ray.xy*(focal/ray.z);
      vec2 margin=min(at,size-at);
      float edge=min(margin.x,margin.y);
      if(edge<1.)break;
      vec2 q=floor(at)+.5;
      float z=rangeAt(q);
      float gap=-ray.z-z;
      float dist=dot(n,viewPoint(q,z)-centre);
      float eps=.0015+.62*px;
      float solid=smoothstep(eps,eps*2.8,min(gap,dist));
      // Reject disconnected silhouettes in front of the receiver.
      float limit=.105+min(.145,px*4.+t*.27);
      solid*=1.-smoothstep(limit,limit*1.8,gap);
      coverage=max(coverage,solid*smoothstep(1.,8.,edge)*(1.-smoothstep(.68,1.,u)));
    }
    return coverage*smoothstep(.032,.24,facing)*(1.-smoothstep(24.,48.,-centre.z));
  }
  #endif

  void main(){
    vec2 p=floor(st*size)+.5;
    float z=rangeAt(p);
    gl_FragColor=vec4(1.,1.,1.,z);
    if(z>=min(clipping.y*.92,176.))return;
    vec3 centre=viewPoint(p,z);
    vec3 dx=tangentAt(p,vec2(1.,0.),centre);
    vec3 dy=tangentAt(p,vec2(0.,1.),centre);
    vec3 n=normalize(cross(dx,dy));
    float pixel=z/focal;
    float reach=min(2.7/pixel,124.);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float angle=1.04719755*jitter;
    vec2 dir=vec2(cos(angle),sin(angle));
    vec3 reflected=vec3(0.);
    float blocked=0.;
    for(int k=0;k<6;k++){
      // A horizon is counted once per slice, even if the wall fills it.
      float highest=0.;
      vec2 source=p;
      float seed=fract(jitter+float(k)*.618034);
      for(int j=0;j<6;j++){
        float t=(float(j)+.29+.66*seed)/6.;
        vec2 s=p+floor(dir*(1.6+reach*t*t*t)+.5);
        if(any(lessThan(s,vec2(0.)))||any(greaterThanEqual(s,size)))break;
        float sz=rangeAt(s);
        vec3 delta=viewPoint(s,sz)-centre;
        float r2=dot(delta,delta);
        float elevation=max(0.,(dot(n,delta)-.12*pixel-.001)*inversesqrt(max(1e-8,r2))-.035);
        // Smooth finite support prevents silhouettes kilometres behind a
        // railing and the opposing wall of a street from becoming occluders.
        float fill=elevation*elevation*(1.-smoothstep(.16,8.41,r2));
        #ifdef TRACE_SUN
          fill*=1.+.42*(1.-elevation);
        #endif
        if(fill>highest){
          highest=fill;
          source=s;
        }
      }
      vec3 incoming=texelFetch(colour,ivec2(source),0).rgb;
      // Limit very bright specular highlights. Their radiance is directional.
      reflected+=highest*incoming/(1.+max(max(incoming.r,incoming.g),incoming.b)*.74);
      blocked+=highest;
      dir=mat2(.5,.8660254,-.8660254,.5)*dir;
    }
    // Approximate diffuse reflectance from the receiver's shaded radiance.
    // Allow more secondary light in shade and avoid tinting lit white stone.
    float light=dot(texelFetch(colour,ivec2(p),0).rgb,vec3(.2126,.7152,.0722));
    float shade=1.-smoothstep(.14,.86,light);
    vec3 change=(reflected*(.72+1.04*shade)-blocked*(.64+.47*shade))/6.;
    float trust=(1.-smoothstep(5.,13.,max(length(dx),length(dy))/pixel))*(1.-smoothstep(88.,176.,z));
    #ifdef TRACE_SUN
      change-=blocked*(.145+.06*shade)/6.;
    #endif
    gl_FragColor.rgb=1.+clamp(change,vec3(-.66),vec3(.31))*trust;
    #ifdef TRACE_SUN
      // Occlude the warm direct term preferentially. Keep dark diffuse
      // returns and existing cast shadows intact.
      float lit=smoothstep(.047,.36,light)*trust;
      if(lit>.01)gl_FragColor.rgb*=1.-vec3(.41,.35,.27)*lit*sunBlock(centre,n,pixel,jitter);
      if(trust>.01)gl_FragColor.rgb+=trust*localSpecular(centre,n,texelFetch(colour,ivec2(p),0),jitter);
    #endif
  }
`

export const resolveBounce = `
  uniform sampler2D bounceLight;
  vec3 indirect(float z){
    if(z>=176.)return vec3(1.);
    // Depth-guided resampling in full-resolution pixel coordinates. The
    // alpha channel carries positive view depth in metres, including sky.
    vec2 extent=vec2(textureSize(bounceLight,0));
    vec2 pixel=st*extent;
    vec3 sum=vec3(.045);
    float weight=.045;
    float width=.017+z*(2.85/focal+.0007);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 q=clamp(floor(pixel)+vec2(i,j),vec2(0.),extent-1.);
      vec4 hit=texelFetch(bounceLight,ivec2(q),0);
      vec2 distancePx=q+.5-pixel;
      float dz=(hit.a-z)/width;
      float w=max(0.,1.-.32*dot(distancePx,distancePx))/(1.+dz*dz);
      sum+=hit.rgb*w;
      weight+=w;
    }
    return sum/weight;
  }
`

export function createBounce(uniforms: {
  colour: T.IUniform<T.Texture>
  depth: T.IUniform<T.DepthTexture | null>
  focal: T.IUniform<number>
  size: T.IUniform<T.Vector2>
  clipping: T.IUniform<T.Vector2>
  lightView?: T.IUniform<T.Vector3>
}) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: T.HalfFloatType,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const material = new T.ShaderMaterial({
    uniforms: {
      colour: uniforms.colour,
      depth: uniforms.depth,
      focal: uniforms.focal,
      size: uniforms.size,
      clipping: uniforms.clipping,
      lightView: uniforms.lightView ?? { value: new T.Vector3() },
    },
    defines: uniforms.lightView ? { TRACE_SUN: 1 } : {},
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 st;void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: gather,
  })
  const quad = new FullScreenQuad(material)
  return {
    texture: target.texture,
    draw(renderer: T.WebGLRenderer, divisor = 2) {
      const size = uniforms.size.value
      target.setSize(Math.ceil(size.x / divisor), Math.ceil(size.y / divisor))
      renderer.setRenderTarget(target)
      quad.render(renderer)
    },
    dispose() {
      quad.dispose()
      material.dispose()
      target.dispose()
    },
  }
}
