// WebGL2 port of SmokeLab.usf. GTL-Render-VolumetricSmoke, (c) 2026 RudAns.
// See LICENSE.txt. World positions use metres with Y up. The lookup atlas is
// stored in X,Z,Y order, one 32 or 40 cell floor per 2D tile of the light cache.
const field = `
  uniform highp sampler3D arrival;
  uniform vec3 origin, base, extent;
  uniform vec4 reach, densityScale;
  uniform vec4 targets[5], targetHi[5];
  uniform vec4 reachHi,scaleHi;
  uniform vec2 grid;
  #ifdef SECOND_LAYER
    const bool paired=true;
  #else
    const bool paired=false;
  #endif
  uniform int numTraces, numBlasts;
  uniform vec4 rayStart[16], rayDelta[16], burst[5], refill[5];

  vec4 envelope(vec3 p, out float inner,out vec4 high){
    vec3 uv=(p-origin).xzy*vec3(vec2(2.*grid.y),1./16.);
    high=vec4(0.);
    inner=0.;
    if(any(lessThan(uv,vec3(0.))) || any(greaterThan(uv,vec3(1.))))return vec4(0.);
    if(paired)uv.z=clamp(uv.z,.5/32.,31.5/32.)*.5;
    vec4 a=textureLod(arrival,uv,0.)*(255./8.);
    // An untouched cell is 255. Even a long path winding through a
    // passage must leave a solid wall (and any unused channels) empty.
    vec4 strength=max(reach-a,vec4(0.))*step(a,vec4(254.5/8.));
    vec4 envelopeStrength=strength;
    if(paired){
      a=textureLod(arrival,uv+vec3(0.,0.,.5),0.)*(255./8.);
      vec4 extra=max(reachHi-a,vec4(0.))*step(a,vec4(254.5/8.));
      envelopeStrength=max(strength,extra);
      high=min(extra*.5,vec4(1.))*scaleHi;
    }
    inner=clamp(max(max(envelopeStrength.x,envelopeStrength.y),max(envelopeStrength.z,envelopeStrength.w))/3.,0.,1.);
    return min(strength*.5,vec4(1.))*densityScale;
  }
#ifdef CULL_TRACES
  // A bounding cylinder rejects entire camera rays before integrating the
  // density. The final test is still the original finite segment distance.
  // Keep the indices packed in registers, not a dynamically indexed array.
  int candidates;
  uvec2 indices;
  float entry, exitTime;
  void cullTraces(vec3 dir,float from,float to) {
    indices=uvec2(0u);
    candidates=0;
    entry=to;
    exitTime=from;
    for(int i=0;i<numTraces;i++){
      vec3 d=rayDelta[i].xyz;
      vec3 q=cameraPosition-rayStart[i].xyz;
      float inv=1./max(dot(d,d),.0001);
      vec3 h=q-d*(dot(q,d)*inv);
      vec3 slope=dir-d*(dot(dir,d)*inv);
      float speed=dot(slope,slope);
      float centre=-dot(h,slope)/max(speed,1.e-10);
      float t=clamp(centre,from,to);
      vec3 gap=h+slope*t;
      float r=(1.-rayStart[i].w)/rayDelta[i].w+.005;
      if(dot(gap,gap)>r*r)continue;
      if(candidates<8)indices.x|=uint(i)<<(4*candidates);
      else indices.y|=uint(i)<<(4*(candidates-8));
      candidates++;
      float width=r*inversesqrt(max(speed,1.e-10));
      entry=min(entry,t-width);
      exitTime=max(exitTime,t+width);
    }
  }
#endif
  float tunnel(vec3 p,out vec3 pushed){
    float cover=0.;
    pushed=vec3(0.);
    #ifdef CULL_TRACES
    for (int j=0;j<candidates;j++){
      uint word=j<8?indices.x:indices.y;
      int i=int((word>>(4*(j&7)))&15u);
    #else
    for(int i=0;i<numTraces;i++){
    #endif
      vec3 d=rayDelta[i].xyz;
      vec3 q=p-rayStart[i].xyz;
      float t=clamp(dot(q,d)/max(dot(d,d),.0001),0.,1.);
      float r=length(q-t*d)*rayDelta[i].w;
      if(r>=1.)continue;
      float nearEnd=max(0.,1.-length(q-d)*(1./2.54));
      float k=smoothstep(0.,.5,1.-rayStart[i].w-r-nearEnd);
      if(k>cover){cover=k;pushed=d*inversesqrt(max(dot(d,d),.0001));}
    }
    return cover;
  }
  float disturbed(vec3 p,vec4 layers,vec4 high){
    vec4 alt=vec4(1.);
    vec4 f=vec4(1.);
    for(int i=0;i<numBlasts;i++){
      float d=distance(p,burst[i].xyz);
      if(d>6.35)continue;
      float k=min(1.,smoothstep(5.08,6.096,d+burst[i].w)+refill[i].x);
      f=min(f,1.-.98*(1.-k)*targets[i]);
      if(paired)alt=min(alt,1.-.98*(1.-k)*targetHi[i]);
    }
    return dot(layers,f)+dot(high,alt);
  }
`

export const lightVertex = `void main(){gl_Position=vec4(position.xy,0.,1.);}`
export const lightFragment = `
  #include <packing>
  ${field}
  uniform sampler2D sunDepth;
  uniform mat4 toSun;
  uniform bool hasSun;
  uniform vec3 sun, sunLux, skyLux;
  uniform float bottom;
  float coarse(vec3 p){
    float inner;
    vec4 high;
    vec4 layers=envelope(p,inner,high);
    float d=dot(layers+high,vec4(1.));
    if(d<=0.)return 0.;
    if(numBlasts>0)d=disturbed(p,layers,high);
    if(numTraces>0){
      vec3 push;
      d=mix(d,-.05,tunnel(p,push));
    }
    return clamp(d,0.,1.);
  }
  float visibility(vec3 p){
    if(!hasSun)return 1.;
    vec3 q=(toSun*vec4(p,1.)).xyz;
    vec2 edge=min(q.xy,1.-q.xy);
    float limit=smoothstep(0.,.036,min(edge.x,edge.y));
    if(limit==0.)return 1.;
    float z=unpackRGBAToDepth(textureLod(sunDepth,q.xy,0.));
    return 1.-limit*smoothstep(.00008,.0005,q.z-z);
  }
  void main(){
    vec2 tile=floor(gl_FragCoord.xy*grid.y);
    vec3 p=origin+.5*vec3(mod(gl_FragCoord.xy,grid.x),tile.x+8.*tile.y+.5).xzy;
    if(any(greaterThan(abs(p-base),extent+.6))){gl_FragColor=vec4(0.);return;}
    float thickness=0.;
    for(int k=1;k<=6;k++)thickness+=coarse(p+sun*(float(k)*.5));
    float t=exp(-1.1*thickness);
    float scatter=t+.3*pow(max(1e-6,t),.2);
    float local=coarse(p);
    vec3 ambient=skyLux*(1.-.45*local);
    float direct=visibility(p);
    float contact=smoothstep(.0,2.86,p.y-bottom);
    vec3 radiance=ambient*mix(.53,1.,contact)+sunLux*(scatter*direct)*mix(.26,1.12,contact);
    // Store half radiance to retain highlights in an RGBA8 cache.
    gl_FragColor=vec4(radiance*(.34/3.14159265),p.y<bottom?(1.-t)*direct:local);
  }
`
export const boxVertex = `
  varying vec3 ray;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    ray=p.xyz-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
export const marchFragment = `
  #define CULL_TRACES
  ${field}
  uniform highp sampler3D turbulence;
  uniform sampler2D lighting, sceneDepth;
  uniform vec2 clip, invSize;
  uniform float clock, bottom, strideMetres;
  uniform vec3 skyLux;
  varying vec3 ray;

  uniform vec4 diagMin,diagMax,sidesMin,sidesMax;
  void narrow(inout float a,inout float b,vec4 axis,vec4 eye,vec4 low,vec4 high,float pad){
    vec4 inv=(2.*step(0.,axis)-1.)/max(abs(axis),vec4(.0000001));
    vec4 front=(low-pad-eye)*inv;
    vec4 back=(high+pad-eye)*inv;
    vec4 lo=min(front,back),hi=max(front,back);
    a=max(a,max(max(lo.x,lo.y),max(lo.z,lo.w)));
    b=min(b,min(min(hi.x,hi.y),min(hi.z,hi.w)));
  }
  vec4 diagonals(vec3 p){return vec4(p.x+p.y+p.z,p.x+p.y-p.z,p.x-p.y+p.z,-p.x+p.y+p.z);}
  vec4 sides(vec3 p){return vec4(p.x+p.z,p.x-p.z,p.y+p.x,p.y-p.x);}
  vec4 lightAt(vec3 p){
    vec3 g=clamp((p-origin).xzy*2.,vec3(.5),vec3(grid.x-.5,grid.x-.5,31.5));
    float y=g.z-.5;
    float row=floor(y);
    vec2 a=vec2(mod(row,8.),floor(row/8.))*grid.x;
    row=min(31.,row+1.);
    vec2 b=vec2(mod(row,8.),floor(row/8.))*grid.x;
    vec2 cell=vec2(.125,.25)*grid.y;
    return mix(textureLod(lighting,(a+g.xy)*cell,0.),textureLod(lighting,(b+g.xy)*cell,0.),fract(y));
  }
  vec3 warp(vec3 p){
    vec3 q=p.xzy*.32-vec3(0.,0.,clock*.05);
    vec3 w=textureLod(turbulence,q,0.).xyz;
    return (w.xzy-.5)*.9;
  }
  float detail(vec3 p){
    vec3 q=p.xzy-vec3(0.,0.,clock*.08);
    float lo=textureLod(turbulence,q*(.55/4.),0.).x;
    float hi=textureLod(turbulence,q*(1.6/4.),0.).w;
    return clamp((lo*.6+hi*.28+.12)*1.8-.35,0.,1.);
  }
  float density(vec3 p,float t,out vec3 wind){
    vec3 push=vec3(0.);
    float cleared=0.;
    if(t>=entry&&t<=exitTime)cleared=tunnel(p,push);
    vec3 q=p+push*(cleared*cleared*cleared*.5);
    float inner;
    wind=warp(q);
    vec3 lookup=q+wind;
    vec4 high;
    vec4 layers=envelope(lookup,inner,high);
    float d=dot(layers+high,vec4(1.));
    if(d<=0.)return 0.;
    if(numBlasts>0)d=disturbed(p,layers,high);
    if(inner<1.)d*=mix(detail(q),1.,smoothstep(.3,1.,inner));
    return clamp(mix(d,-.05,cleared),0.,1.);
  }
  void main(){
    vec3 dir=normalize(ray);
    vec3 inv=(step(vec3(0.),dir)*2.-1.)/max(abs(dir),vec3(1e-6));
    vec3 c=(base-cameraPosition)*inv;
    vec3 halfRay=extent*abs(inv);
    vec3 lo=c-halfRay,hi=c+halfRay;
    float start=max(0.,max(lo.x,max(lo.y,lo.z)));
    float end=min(hi.x,min(hi.y,hi.z));
    float raw=textureLod(sceneDepth,gl_FragCoord.xy*invSize,0.).x;
    float z=clip.x/(1.-raw*clip.y);
    float cosine=max(.001,-(mat3(viewMatrix)*dir).z);
    end=min(end,z/cosine-.02);
    if(dir.y<-.001)end=min(end,(bottom-cameraPosition.y)/dir.y);
    if(end<=start)discard;
    // The step is independent of the depth cutoff. A hidden actor never
    // changes the integration phase of the volume in front of it.
    float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float stride=strideMetres;
    // Filter footprint (0.5 m) plus wind (0.45 m) on each axis.
    // A trace can displace a sample by another 0.5 m along a unit
    // direction. Project that margin as a sphere, with 1 cm slack.
    float from=start;
    float push=numTraces>0?.5:0.;
    narrow(from,end,diagonals(dir),diagonals(cameraPosition),diagMin,diagMax,2.86+push*1.733);
    narrow(from,end,sides(dir),sides(cameraPosition),sidesMin,sidesMax,1.91+push*1.415);
    // Advance the integer index, never the original phase or stride.
    // Rays missing the hull can still land in the shadow on the floor.
    int first=MAX_STEPS;
    if(from<end){
      first=int(clamp(floor((from-start)/stride),0.,float(MAX_STEPS)));
      cullTraces(dir,from,end);
    }
    vec3 col=vec3(0.);
    float a=0.;
    for(int i=first;i<MAX_STEPS;i++){
      float t=start+(float(i)+jitter)*stride;
      if(t>=end)break;
      vec3 p=cameraPosition+dir*t;
      vec3 wind;
      float d=density(p,t,wind);
      if(d<=.001)continue;
      float alpha=(1.-a)*(1.-exp(-d*(3.5*stride)));
      vec4 lit=lightAt(p-.37*wind);
      col+=alpha*mix(skyLux*(.34/3.14159265),lit.rgb,.4+.6*smoothstep(0.,.62,lit.a));
      a+=alpha;
      if(a>=.995){col/=a;a=1.;break;}
    }
    // Reuse the sun transmittance of the lowest slice on nearby receivers.
    if(a<1. && raw<1.){
      vec3 hit=cameraPosition+dir*(z/cosine);
      float h=hit.y-bottom;
      if(h>-.1 && h<.65){
        float shade=lightAt(vec3(hit.x,bottom-.18,hit.z)).a;
        a+=(1.-a)*.54*shade*(1.-smoothstep(.27,.65,h));
      }
    }
    if(a<.001)discard;
    gl_FragColor=vec4(col,a);
  }
`
