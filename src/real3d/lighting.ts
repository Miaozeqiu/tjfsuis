import { leafTag } from './treeShade'

// Penumbra width in shadow-map pixels, estimated from blocker-to-receiver
// distance in light space. Use the current orthographic span, including when
// crossing from the aerial shadow volume into the short walking frustum.
export const softSun = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec2 sunFootprint;
#ifdef CACHED_SUN
uniform bool sunBoundsReady;
#endif
#ifdef TREE_SHADE
uniform vec4 shadowWind;
${leafTag}
#endif
float campusDisc(sampler2D atlas,vec2 resolution,float intensity,float bias,float radius,vec4 coord){
  vec3 p=coord.xyz/coord.w;
  vec3 a=dFdx(p), b=dFdy(p);
  // Evaluate derivatives in every lane. Skip the search and filter
  // when this pixel only uses the immutable part of the sun field.
  #ifdef CROWN_PAGES
    if(campusWeight(coord)<=0.)return 1.;
  #endif
  float det=a.x*b.y-b.x*a.y;
  vec2 slope=vec2(a.z*b.y-b.z*a.y,a.x*b.z-b.x*a.z);
  slope*=sign(det)/max(1e-16,abs(det));
  if(p.z>1.||any(lessThan(p.xy,vec2(0.)))||any(greaterThan(p.xy,vec2(1.))))return 1.;
  vec2 texel=1./resolution;
  slope=clamp(slope,vec2(-.00046*sunFootprint.y),vec2(.00046*sunFootprint.y));
  p.z+=bias;
  #ifdef CACHED_SUN
    if(sunBoundsReady){
      // Reach is at most 7.6 texels, plus rounding to texel centres.
      // Include receiver slope, the blocker threshold and packing error.
      ivec2 tile=ivec2(min(p.xy*resolution,resolution-1.))/8;
      vec3 range=texelFetch(outerShade,tile,0).gba;
      float offset=dot(abs(slope),8.5*texel)+.00004;
      if(p.z+offset<dot(range.xy,vec2(256.,1.)/257.))return 1.;
      if(p.z-offset>range.z)return 1.-intensity;
    }
  #endif
  vec2 dir=vec2(.619,.785);
  mat2 spiral=mat2(-.737369,.67549,-.67549,-.737369);
  float blockers=0.,separation=0.;
  float foliage=0.,thin=0.;
  float scan=clamp( .31*sunFootprint.x, 2., 7.);
  #ifdef GRASS_SHADE
    const int searchCount=4, pairCount=5;
  #else
    const int searchCount=6, pairCount=8;
  #endif
  for(int k=0;k<searchCount;k++){
    vec2 tap=p.xy+dir*texel*scan*(float(k)/float(searchCount-1));
    vec2 centre=(floor(tap*resolution)+.5)*texel;
    vec4 record=texture2D(atlas,centre);
    float stored=unpackRGBAToDepth(record);
    float d=p.z+dot(centre-p.xy,slope)-stored;
    float blocked=step(.000035,d);
    blockers+=blocked;
    separation+=blocked*max(0.,d);
    #ifdef TREE_SHADE
      float leaf=blocked*isLeaf(record);
      foliage+=leaf;
      thin+=leaf*(92.-255.*record.a)/14.;
    #endif
    dir=spiral*dir;
  }
  // Nearby contacts retain a compact filtered edge. The receiver gradient
  // removes acne on the sloping road as taps move across the shadow map.
  float metres=separation*sunFootprint.y/max(1.,blockers);
  float reach=clamp(.94+.0063*metres*sunFootprint.x,1.05,7.6);
  float passLight=0.;
  #ifdef TREE_SHADE
    if(foliage>0.){
      // Foliage is a porous, distributed blocker. A nearby building or
      // fence must not sway or become translucent at the canopy edge.
      float leavesOnly=1.-step(.5,blockers-foliage);
      passLight=leavesOnly*(.036+.176*thin/foliage)*smoothstep(.07,1.1,metres);
      reach=mix(reach,clamp(.68+.0047*metres*sunFootprint.x,1.05,6.4),leavesOnly);
      vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
      float phase=dot(world.xz,vec2(.315,.239))+metres*.335+3.5;
      float delta=dot(shadowWind.xy,vec2(cos(phase),sin(phase)));
      float h=clamp(world.y+.51*metres,0.,14.);
      p.xy-=texel*sunFootprint.x*shadowWind.zw*(.68*h*delta*leavesOnly);
    }
  #endif
  #ifndef GRASS_SHADE
  if(reach<1.28 && foliage==0.)return getShadow(atlas,resolution,intensity,bias,radius,coord);
  #endif
  // Opposite taps cancel the bias at a straight edge. A small light-space
  // rotation breaks up distant bands without crawling as the viewer moves.
  float phase=.39*fract(dot(floor(p.xy*resolution),vec2(.754877,.56984)));
  dir=vec2(cos(phase),sin(phase));
  float v=0.;
  for(int k=0;k<pairCount;k++){
    vec2 delta=dir*texel*reach*sqrt((float(k)+.5)/float(pairCount));
    vec2 c0=(floor((p.xy+delta)*resolution)+.5)*texel;
    vec2 c1=(floor((p.xy-delta)*resolution)+.5)*texel;
    v+=step(p.z+dot(c0-p.xy,slope),unpackRGBAToDepth(texture2D(atlas,c0)));
    v+=step(p.z+dot(c1-p.xy,slope),unpackRGBAToDepth(texture2D(atlas,c1)));
    dir=spiral*dir;
  }
  return mix(1.,v/float(2*pairCount),intensity*(1.-passLight));
}
#endif
`

// Trace glossy secondary rays against the *current* colour/depth pair.
// Opaque stone, paving, paint and metal store perceptual roughness in the
// otherwise unused alpha channel. Other surfaces keep 1 (no local trace).
// The HDR material response remains in the original image for misses.
export const glossTrace = `
  vec2 projectHit(vec3 ray){
    return size*.5-ray.xy*(focal/ray.z);
  }
  vec3 localSpecular(vec3 p, vec3 n, vec4 material, float jitter) {
    float rough=material.a;
    if(rough>.74 || rough<.13 || p.z< -55.)return vec3(0.);
    vec3 v=normalize(-p);
    float nv=dot(v,n);
    if(nv<.07 || nv>.968)return vec3(0.);
    vec3 ray=reflect(-v,n);
    float px=-p.z/focal;
    float bias=max(.017,px*1.25);
    vec3 start=p+n*bias;
    float prev=0.;
    float maxReach=min(34.,8.+.94*(-p.z));
    for(int i=0;i<21;i++){
      float u=(float(i)+.66+.37*jitter)/21.;
      float t=maxReach*u*u+px*2.;
      vec3 hit=start+ray*t;
      if(hit.z>=-clipping.x)return vec3(0.);
      vec2 q=projectHit(hit);
      vec2 margin=min(q,size-q);
      if(min(margin.x,margin.y)<1.)return vec3(0.);
      float z=rangeAt(q);
      float gap=-hit.z-z;
      if(gap>0. && gap<(t-prev)*1.27+px*4.+.16){
        // Bracket the first depth crossing then reject unrelated foregrounds
        // and very thin silhouettes that were skipped in the coarse pass.
        float lo=prev,hi=t;
        for(int j=0;j<5;j++){
          float mid=(lo+hi)*.5;
          vec3 test=start+ray*mid;
          if(-test.z>rangeAt(projectHit(test)))hi=mid;
          else lo=mid;
        }
        hit=start+ray*hi;
        q=projectHit(hit);
        z=rangeAt(q);
        float mismatch=abs(z+hit.z);
        float rise=dot(viewPoint(floor(q)+.5,z)-p,n);
        if(mismatch<.16+px*4.+.017*hi && rise>bias*1.45){
          vec2 uv=q/size;
          float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
          float confidence=smoothstep(.012,.105,border)*(1.-smoothstep(.65,1.,hi/maxReach));
          float cone=rough*rough*hi*focal/max(z,.12);
          float lod=clamp(log2(1.+cone*.57),.25,6.8);
          vec3 incoming=textureLod(colour,uv,lod).rgb;
          // A broad lobe replaces a fraction of the neutral sky probe.
          // Preserve hue and limit bright edge hits on dark receivers.
          float fresnel=.047+.87*pow(1.-nv,4.);
          float gloss=1.-smoothstep(.22,.76,rough);
          float amount=confidence*gloss*(fresnel+.036)*smoothstep(.07,.23,nv);
          vec3 factor=(incoming-material.rgb*.61-.023)/(material.rgb+.059);
          return clamp(factor*amount,vec3(-.37),vec3(1.46));
        }
      }
      prev=t;
    }
    return vec3(0.);
  }
`
