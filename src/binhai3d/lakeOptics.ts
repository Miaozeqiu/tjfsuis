// Included after the common campus water uniforms and Three's shadow chunks.
// World positions and distances are in metres. The opaque buffers are linear,
// before exposure, colour grading, the viewmodel, and all HTML overlays.
export const lakeOptics = /* glsl */ `
  uniform samplerCube lakeSky;
  uniform sampler2D windField, litterField;
  uniform float waterLevel;
  uniform bool hasLakeSky;
  uniform sampler2D reflectedDepth, opaqueColour, opaqueDepth;
  uniform sampler2D surfaceEffects;
  uniform bool disturbed;
  uniform vec4 depthRow, waterLens, waterScreen, waterRegion;
  uniform vec3 eyeShift;
  #ifdef TRACK_SHORE
  uniform bool trackShore;
  uniform vec4 mirrorGrid;
  // A wide capture can retain a normal-sized viewport after the turn.
  // Clamp to the viewport before converting to texture coordinates.
  vec2 probeUv(vec2 uv) { return min(uv,vec2(.9999))*mirrorGrid.xy; }
  #else
  vec2 probeUv(vec2 uv) { return uv; }
  #endif
  uniform mat4 textureMatrix;
  uniform int traceSteps;

  vec2 projectLake(vec3 q) {
    return .5+.5*(waterLens.xy*q.xy/max(.01,-q.z)-waterLens.zw);
  }
  float viewDepth(vec2 uv) {
    float z=textureLod(opaqueDepth,uv,0.).r;
    return waterScreen.w/(2.*z-1.+waterScreen.z);
  }
  float edgeFade(vec2 uv) {
    vec2 border=min(uv-waterRegion.xy,waterRegion.zw-uv);
    return smoothstep(.001,.052,min(border.x,border.y));
  }

  // SSR starts at the actual fragment, not the flat reflected horizon.
  // Require a front-to-back crossing. Refine it, then reject discontinuities
  // such as a near leaf in front of a distant building.
  vec4 screenReflection(vec3 origin,vec3 ray,float distanceToEye) {
    vec3 direction=mat3(viewMatrix)*ray;
    if(ray.y<=.005 || direction.z>.06) return vec4(0.);
    float stepSize=max(.074,.007*distanceToEye);
    float previous=.024, travel=stepSize;
    float growth=traceSteps<20?1.54:1.27;
    for(int i=0;i<24;i++){
      if(i>=traceSteps)break;
      vec3 q=origin+travel*direction;
      vec2 uv=projectLake(q);
      if(any(lessThan(min(uv-waterRegion.xy,waterRegion.zw-uv),vec2(.001))) || q.z>-.18) break;
      float z=viewDepth(uv);
      if(z < -q.z){
        float lo=previous, hi=travel;
        for(int j=0;j<4;j++){
          float mid=.5*(lo+hi);
          vec3 p=origin+mid*direction;
          vec2 xy=projectLake(p);
          float at=viewDepth(xy);
          if(at < -p.z){
            hi=mid;
            uv=xy;
            z=at;
          } else lo=mid;
        }
        float error=-origin.z-hi*direction.z-z;
        float tolerance=.06+.018*z+.067*stepSize;
        float trust=(1.-smoothstep(.25*tolerance,tolerance,error))*edgeFade(uv);
        trust*=smoothstep(.01,.075,hi)*(1.-smoothstep(27.,62.,hi));
        return vec4(textureLod(opaqueColour,uv,0.).rgb,trust);
      }
      previous=travel;
      stepSize*=growth;
      travel+=stepSize;
    }
    return vec4(0.);
  }

  vec3 environmentLight(vec3 ray,float lod) {
    return hasLakeSky ? textureLod(lakeSky,vec3(ray.x,max(.015,ray.y),ray.z),lod).rgb
                      : vec3(.68,.71,.72);
  }

  // The local planar probe recovers the off-screen part of the stone arch
  // and tree line. Project the *direction* change with the same mirror lens.
  // A post at the waterline has no displacement, distant sky has full warp.
  vec3 shoreReflection(vec3 ray,vec3 view,float dist){
    vec3 change=ray-vec3(-view.x,view.y,-view.z);
    vec3 offset=(textureMatrix*vec4(change.x,-change.z,change.y,0.)).xyw*dist;
    vec3 base=mirror.xyw;
    vec2 uv=base.xy/base.z;
    // With a translating eye the centre of the wave filter follows the
    // current ray in the old camera. Distant trees then stay on that ray
    // even when the nearest *water* is directly below the viewer.
    #ifdef TRACK_SHORE
    if(trackShore){
      vec3 anchor=base+eyeShift;
      uv=anchor.xy/max(.05,anchor.z);
    }
    #endif
    vec3 shifted=base+eyeShift+.72*offset;
    #ifdef TRACK_SHORE
      vec2 guard=mirrorGrid.zw;
    #else
      const vec2 guard=vec2(.029,.049);
    #endif
    vec2 at=clamp(uv+clamp(shifted.xy/max(.05,shifted.z)-uv,-guard,guard),.001,.999);
    float z=textureLod(reflectedDepth,probeUv(at),0.).x;
    // The mirror has an oblique near plane, so inverse W depends on UV.
    float iw=z>=1.?0.:max(0.,dot(depthRow,vec4(2.*vec3(at,z)-1.,1.)));
    float reach=clamp((1.-base.z*iw)/max(.1,1.+eyeShift.z*iw),0.,1.);
    // Only compress the wave displacement near the probe border.
    // Compressing the eye translation too makes nearby posts swim.
    #ifdef TRACK_SHORE
    if(trackShore){
      vec3 centre=base+eyeShift*reach;
      uv=centre.xy/max(.05,centre.z);
    }
    #endif
    vec3 hit=base+(eyeShift+offset)*reach;
    vec2 delta=hit.xy/max(.05,hit.z)-uv;
    vec2 warp=delta*inversesqrt(1.+delta*delta/(guard*guard));
    vec2 local=uv+warp;
    vec2 margin=min(local,1.-local);
    float border=smoothstep(-.013,.008,min(margin.x,margin.y));
    vec3 colour=textureLod(tDiffuse,probeUv(clamp(local,.001,.999)),0.).rgb;
    // Sky has infinite depth. Its lookup must follow the wave normal even
    // where the reflected ray has left the old camera's guard band.
    if(hasLakeSky){
      float geometry=1.-step(.9999999,textureLod(reflectedDepth,probeUv(local),0.).x);
      colour=mix(environmentLight(ray,.4),colour,geometry*border);
    }
    return colour;
  }

  // The same directional HDR environment as the buildings. Where there
  // is no live local probe, trace the distant shore in the low-cost atlas.
  vec3 distantReflection(vec3 ray,vec2 p,float gust){
    vec3 sky=environmentLight(ray,1.25);
    bool outer=p.x< -196.5;
    vec2 metres=outer?vec2(966.,760.):vec2(416.,576.);
    vec2 size=outer?vec2(1664.,2304.):metres;
    vec2 stepUV=ray.xz/size*(1.9+.72*gust)/max(.145,ray.y);
    float border=0.;
    for(int i=1;i<=4;i++){
      vec2 at=shoreUV+stepUV*float(i);
      vec2 margin=min(at,metres/size-at);
      float land=1.-smoothstep(.06,.47,textureLod(shore,at,0.).r);
      border+=land*step(0.,min(margin.x,margin.y))*(.42-.063*float(i));
    }
    return mix(sky,vec3(.039,.066,.049),clamp(border,0.,1.));
  }

  // Reconstruct the bed and submerged structures on the transmitted ray.
  // Constrain the offset near the frame edge or a foreground silhouette.
  // A bridge railing or lotus leaf above the interface must not leak below it.
  vec3 transmission(vec3 viewPosition,vec3 ray,vec2 uv,out vec3 bed,out float thickness) {
    float eyeHeight=cameraPosition.y-surface.y;
    float base=viewDepth(uv)/max(.01,-viewPosition.z);
    vec3 initial=cameraPosition+(surface-cameraPosition)*base;
    float depth=max(.002,eyeHeight*(base-1.));
    float vertical=max(.36,-ray.y);
    vec3 stepRay=mat3(viewMatrix)*ray;
    vec2 at=uv;
    bed=initial;
    float travel=min(3.6,depth)/vertical;
    for(int i=0;i<3;i++){
      vec3 candidate=viewPosition+stepRay*travel;
      vec2 offset=projectLake(candidate)-uv;
      // Compress toward the screen edge monotonically. Clamping the
      // endpoint to the last texel stretches one row across a moving band.
      vec2 available=mix(uv-waterRegion.xy,waterRegion.zw-uv,step(vec2(0.),offset));
      vec2 limit=max(vec2(.00001),.52*available);
      offset*=inversesqrt(1.+dot(offset,offset)/.0106+offset*offset/(limit*limit));
      vec2 next=uv+offset;
      float z=viewDepth(next);
      vec3 local=vec3((2.*next-1.+waterLens.zw)/waterLens.xy,-1.)*z;
      vec3 hit=cameraPosition+local*mat3(viewMatrix);
      float below=surface.y-hit.y;
      if(below<.002 || abs(below-depth)>max(.31,depth*2.8)) break;
      at=next;
      bed=hit;
      travel=mix(travel,min(3.6,below)/vertical,.81);
    }
    thickness=max(.012,(surface.y-bed.y)/vertical);
    vec2 halfPixel=.5*waterScreen.xy;
    return textureLod(opaqueColour,clamp(at,waterRegion.xy+halfPixel,waterRegion.zw-halfPixel),0.).rgb;
  }

  const mat2 primary=mat2(.853,-.522,.522,.853);
  const mat2 crossed=mat2(.342,.940,-.940,.342);
  const mat2 secondary=mat2(.988,.155,-.155,.988);
  // Different frequency bands travel and turn separately. Transform each
  // sampled gradient back to campus XZ before mixing the normals.
  vec2 windSlopes(vec2 p, float t, float gust, bool pool, bool sea, float nearDetail) {
    float scale=pool?1.44:(sea?.72:1.);
    vec2 q=scale*p;
    vec4 low=texture2D(windField,primary*q*vec2(.089,.071)+t*vec2(-.054,.002));
    vec4 mid=texture2D(windField,secondary*q*vec2(.229,.177)+t*vec2(-.073,-.008)+.044*low.b);
    vec4 high=texture2D(windField,crossed*q*.44+t*vec2(.088,.016)+.033*mid.b);
    vec2 wind=(low.rg-.5)*primary*.125 + (mid.rg-.5)*secondary*.226;
    wind+=(high.rg-.5)*crossed*.104*nearDetail;
    if(sea) wind+=(texture2D(windField,q*.042-t*vec2(.031,.009)).rg-.5)*.16;
    float strength=(pool?.59:(sea?1.26:.91))*(.57+.66*gust);
    return wind*strength;
  }

  void main(){
    vec2 p=surface.xz;
    vec3 eye=cameraPosition-surface;
    float dist=max(.01,length(eye));
    vec3 view=eye/dist;
    float footprint=length(fwidth(p));
    float detail=1.-smoothstep(.057,.57,footprint);
    float mask=texture2D(shore,shoreUV).r;
    if(mask<.20)discard;
    bool sea=p.x< -196.5, pool=p.x> -77.;
    float channel=clamp((mask-.25)/.75,0.,1.);
    float t=seconds;
    vec2 drift=primary*p*vec2(.012,.007)-vec2(t*.006,0.);
    float gust=smoothstep(.21,.78,texture2D(windField,drift).b);
    vec2 slope=windSlopes(p,t,gust,pool,sea,detail);
    slope+=vec2(-.0146,.0088)*cos(p.x*1.12-p.y*.68+1.21*t)
          +vec2(.0024,.0151)*cos(-p.y*1.68-p.x*.27-1.6*t);
    slope*=mix(.56,1.,smoothstep(0.,.18,channel));
    vec4 splash=vec4(0.);
    if(disturbed){
      vec3 flatPoint=vec3(p.x,waterLevel,p.y);
      vec2 fx=projectLake(mat3(viewMatrix)*(flatPoint-cameraPosition));
      splash=texture2D(surfaceEffects,fx);
      splash.rgb-=128./255.;
      slope+=splash.rg*.86;
    }
    vec3 normal=normalize(vec3(slope.x,1.,slope.y));
    float facing=clamp(dot(view,normal),.0,1.);
    vec3 ray=reflect(-view,normal);
    float shadow=getShadowMask();
    vec3 sun=normalize(vec3(.88,.94,.91));
    #if NUM_DIR_LIGHTS > 0
      sun=normalize(directionalLights[0].direction*mat3(viewMatrix));
    #endif
    vec3 viewPosition=mat3(viewMatrix)*(-eye);
    vec2 uv=gl_FragCoord.xy*waterScreen.xy;
    bool screen=traceSteps>0 && dist<88.;
    vec3 reflected=vec3(0.);
    if(clarity<1.)reflected=distantReflection(ray,p,gust);
    if(clarity>0.)reflected=mix(reflected,shoreReflection(ray,view,dist),clarity);
    if(screen && dist<55.){
      vec4 hit=screenReflection(viewPosition,ray,dist);
      reflected=mix(reflected,hit.rgb,hit.a*(1.-smoothstep(32.,55.,dist)));
    }
    float midDepth=pool?.43:(sea?.6+3.5*channel:.095+2.42*channel);
    vec3 through=refract(-view,normal,.7502);
    float thickness=midDepth/max(.38,-through.y);
    vec3 bed=surface+through*thickness;
    vec3 soil=vec3(.267,.223,.134)*mix(.44,1.,shadow);
    if(screen && !sea) {
      vec3 hitPoint;
      float path;
      vec3 hit=transmission(viewPosition,through,uv,hitPoint,path);
      float useHit=1.-smoothstep(52.,88.,dist);
      thickness=mix(thickness,path,useHit);
      bed=mix(bed,hitPoint,useHit);
      soil=mix(soil,hit,useHit);
    }
    float depth=max(.01,surface.y-bed.y);
    if(screen && depth<2.15 && shadow>.015){
      // Project focused light from the sun through the moving surface
      // onto the reconstructed floor, in the frame of the sun, not the eye.
      vec2 at=bed.xz+sun.xz*depth*.89+splash.rg*.24;
      vec2 bend=textureLod(windField,.148*at+vec2(.03*t,.0),1.).rg-.5;
      float lod=clamp(log2(max(1.,footprint*53.)),.0,4.);
      float a=textureLod(windField,primary*at*.248+vec2(-.061*t,.014*t)+bend*.044,lod).a;
      float b=textureLod(windField,crossed*at*.314+vec2(.042*t,.009*t)-bend*.031,lod).a;
      float effect=smoothstep(.18,.88,shadow)*smoothstep(.012,.16,depth)*(1.-smoothstep(.42,2.13,depth));
      float light=clamp((a+b-0.438)*.72+(a*b-.047)*1.04,-.33,1.42);
      soil*=1.+effect*light*vec3(1.,1.035,.89);
    }
    // Water colour comes from two paths. The bed loses light on the way
    // in and on the way out, while the medium scatters ambient skylight.
    vec3 decay=pool?vec3(.74,.39,.27):(sea?vec3(.92,.46,.32):vec3(1.08,.56,.50));
    vec3 transmissionRGB=exp(-decay*(thickness+.81*depth));
    vec3 fog=pool?vec3(.021,.16,.185):(sea?vec3(.014,.067,.089):vec3(.015,.089,.085));
    fog*=mix(vec3(.41,.51,.63),vec3(1.),shadow);
    vec3 water=mix(fog,soil,transmissionRGB);
    float silt=splash.a*smoothstep(.06,.28,depth)*(1.-smoothstep(.38,1.35,depth));
    if(silt>.001){
      vec3 mud=vec3(.286,.207,.101)*mix(.53,1.,shadow);
      water=mix(water,mud,silt*.67*(pool?.14:1.));
    }
    float edge=1.-facing;
    float fresnel=mix(pool?.12:.067,.985,pow(edge,pool?4.:5.3))+.102*edge*(1.-edge*edge);
    vec3 colour=mix(water,reflected,fresnel);

    #if NUM_DIR_LIGHTS > 0
      // Break up the sun's reflection with a finer normal than the one
      // used by the low-resolution offscreen probe. Broaden below a pixel.
      vec3 halfDir=normalize(sun+view);
      float resolved=1.-smoothstep(.008,.081,footprint);
      vec2 capillary=texture2D(windField,secondary*p*1.18+t*vec2(-.115,-.034)).rg-.5;
      vec2 fine=slope*1.92+capillary*(pool?.058:.108)*resolved;
      vec3 micro=normalize(vec3(fine.x,1.,fine.y));
      float power=mix(300.,1830.,resolved);
      float shine=pow(max(0.,dot(micro,halfDir)),power);
      float gleam=pow(max(0.,dot(normal,halfDir)),300.);
      colour+=directionalLights[0].color*shadow*(shine*(.065+.35*resolved)+.033*gleam);
    #endif
    // Light leaf litter follows the slow flow above the water, staying
    // independent of the faster phase velocity of the surface ripples.
    if(!pool && footprint<.081 && channel<.61) {
      vec2 drift=p-t*vec2(.016,-.004);
      vec2 motion=textureLod(windField,primary*drift*.063+vec2(-.013*t,.0),1.).rg-.5;
      vec2 at=(drift+.13*motion+.041*slope+.109*splash.rg)/6.;
      float lod=log2(max(1.,footprint*71.));
      vec4 fleck=textureLod(litterField,at,lod);
      if(fleck.a>.02){
        vec3 leaf=fleck.rgb/fleck.a;
        vec3 tint=mix(vec3(.044,.051,.014),vec3(.49,.23,.036),leaf.b*leaf.b);
        vec2 fold=(leaf.rg-.5)*1.5+slope;
        float light=max(.0,dot(normalize(vec3(fold.x,1.,fold.y)),sun));
        tint*=.38+1.02*shadow*light;
        float coverage=(1.-smoothstep(.038,.081,footprint))*(1.-smoothstep(.16,.61,channel));
        colour=mix(colour,tint+.025*reflected,coverage*fleck.a);
      }
    }
    float foam=log2(1.+max(.0,splash.b*2.));
    if(foam>.001){
      float noise=texture2D(windField,p*2.85+vec2(.05,-.23)*t).b;
      vec3 froth=mix(vec3(.27,.36,.41),vec3(.87,.95,.89),shadow);
      colour=mix(colour,froth,smoothstep(.09,.74,foam*(.37+noise*1.28)));
    }
    gl_FragColor=vec4(colour,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`
