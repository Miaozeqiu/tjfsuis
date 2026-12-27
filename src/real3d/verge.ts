// The scan contains a full-length fissure. Crossfade two differently oriented
// samples in irregular, metre-sized patches, keeping their normals and finish
// registered. The same field breaks up sediment at the edge of the road.
export const roadSampling = `
  mat2 turnA=mat2(.99027,-.13917,.13917,.99027);
  mat2 turnB=mat2(.88295,.46947,-.46947,.88295);
  vec2 lot=turnB*p*.41;
  vec2 cellID=floor(lot);
  vec2 fracLot=fract(lot);
  fracLot*=fracLot*(3.-2.*fracLot);
  vec4 blocks=fract((cellID.x+vec4(0.,1.,0.,1.))*.1031+
                    (cellID.y+vec4(0.,0.,1.,1.))*.11369);
  blocks=fract(blocks*(blocks+33.33)*(blocks+17.17));
  vec2 runs=mix(blocks.xz,blocks.yw,fracLot.x);
  float patchiness=mix(runs.x,runs.y,fracLot.y);
  float course=smoothstep(.28,.73,patchiness);
  vec2 roadA=turnA*p/5.7+vec2(.22*patchiness,0.);
  vec2 roadB=turnB*p/7.3+vec2(.34-.18*patchiness,.16);
  vec3 asphaltTex=mix(texture2D(roadTex,roadA).rgb,texture2D(roadTex,roadB).rgb,course);
  // Tar darkens in repaired areas. Compress the scan's brightest aggregate
  // before adding fine detail so that it doesn't read as white gravel.
  float binder=smoothstep(.48,.92,patchiness);
  asphaltTex=mix(vec3(.094,.093,.091),asphaltTex,.68-.16*binder);
  asphaltTex*=mix(vec3(1.16,1.075,.984),vec3(.95,.933,.917),binder);
  // Keep the fine aggregate in the unbroken strip between the two cracks.
  vec2 chipsUV=turnB*p/1.84;
  float mirrorChips=fract(chipsUV.x/.70)-.5;
  chipsUV.x=.19+.70*abs(mirrorChips);
`

// Grime washes into the channel and lodges against the back of the kerb.
// Use the existing tree field so a swept path is much clearer than a tree pit.
// Dry leaves are part of the receiving material, following slopes and shadows.
export const vergeWear = `
  float litterMask=0.;
  float spanM=length(fwidth(p));
  float nearDetail=1.-smoothstep(.018,.067,spanM);
  if(vergeDist>-.95 && (vergeDist<1.47 || meadow.g>.01) && spanM<.33){
    float wash=1.-smoothstep(.05,.44,abs(vergeDist+.15));
    float ledge=1.-smoothstep(.02,.43,abs(vergeDist-kerbWidth));
    float pits=smoothstep(.005,.4,meadow.g);
    float trap=max(max(wash,ledge*.73),pits);
    float sediment=clamp(.53+.94*(patchiness-.5)+1.88*(loam.r-.12),.04,1.);
    float crust=trap*sediment*(1.-smoothstep(.08,.33,spanM))*(1.-apronIron);
    diffuseColor.rgb*=1.-vec3(.25,.36,.46)*crust;
    diffuseColor.rgb+=vec3(.076,.047,.024)*wash*crust;
    // Keep steep granite returns clear of horizontal decals.
    float settle=1.-smoothstep(-.14,-.045,vergeDist)+smoothstep(kerbWidth-.13,kerbWidth,vergeDist);

    // Vary the centre, orientation and size independently inside a 22 cm cell.
    // Bound the blade and its contact shadow inside that cell at native scale.
    if(nearDetail*settle>0. && trap>.015 && apronIron<.5) {
      vec2 litterGrid=turnB*p/.22;
      vec3 jitter=fract(floor(litterGrid).xyx*vec3(.1031,.103,.0973));
      jitter+=dot(jitter,jitter.yzx+33.33);
      vec3 seed=fract((jitter.xxy+jitter.yzz)*jitter.zyx);
      float odds=trap*(.2+.69*smoothstep(.27,.79,patchiness));
      float chance=smoothstep(seed.z,seed.z+.12,odds);
      vec2 delta=(fract(litterGrid)-.5)*.22-(seed.xy-.5)*.081;
      vec2 axis=normalize(fract(seed.yx*vec2(19.13,13.71))-.4999);
      vec2 local=mat2(axis.x,-axis.y,axis.y,axis.x)*delta;
      float halfLength=.029+.026*seed.x;
      float u=local.x/halfLength;
      float midrib=local.y-.004*(u*u-.33);
      float halfWidth=halfLength*(.32+.22*seed.y)*(1.-u*u)*clamp(1.-u*.33,.6,1.4);
      float margin=abs(midrib)-halfWidth;
      float feather=max(.0007,spanM*.35);
      float coverage=chance*nearDetail*settle;
      litterMask=coverage*(1.-smoothstep(-feather,feather,margin));
      float contact=coverage*(1.-smoothstep(-.004,.012+feather,margin));
      diffuseColor.rgb*=1.-.45*contact;
      vec3 husk=mix(vec3(.105,.054,.021),vec3(.50,.278,.061),fract(seed.x*8.7));
      husk*=.75+.39*smoothstep(-feather,feather,midrib);
      diffuseColor.rgb=mix(diffuseColor.rgb,husk,litterMask);
    }
  }
`
