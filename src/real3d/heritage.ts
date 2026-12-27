// M05, M07, M60. The ground storey has shallow rustication. At roughly
// thirteen courses per arch, simply tinting the running-bond brick scan
// produces very dark joints and much too coarse a pattern at eye level.
export const coursedStone = `
  // The museum plinth has a different bond and a mix of beige and
  // light grey blocks. Identify its masonry by the two surveyed tints.
  bool plinth=vColor.r>.875 && vColor.g>.785 && vColor.b>.69;
  vec2 moduleSize=plinth?vec2(.822,.351):vec2(.665,.216);
  vec2 p=planeUV/moduleSize;
  float row=floor(p.y);
  p.x+=mod(row,2.)*.5;
  vec2 cell=floor(p);
  vec2 local=(fract(p)-.5)*moduleSize;
  vec2 spacing=moduleSize*.5-abs(local);
  vec2 footprint=max(vec2(.0005),fwidth(planeUV));
  float grit=texture2D(mineral,planeUV*1.37).g;
  float block=fract(dot(fract(cell*vec2(.618034,.432531)),vec2(7.11,17.73)));
  vec2 dist=spacing+.006*clamp(grit-.24,-.2,.5);
  vec2 feather=clamp(footprint*.64,.0017,.058);
  vec2 mortar=1.-smoothstep(vec2(.004)-feather,vec2(.006)+feather,dist);
  vec2 bevel=1.-smoothstep(vec2(.003)-feather,vec2(.024)+feather,dist);
  float joint=max(mortar.x,mortar.y);
  vec2 visible=1.-smoothstep(vec2(.014),vec2(.083),footprint);
  vec2 cut=sign(local)*bevel*visible;
  float level=texture2D(mineral,planeUV/3.58).r;
  float grain=clamp(1.13*grit+.56*level+.38*diffuseColor.g,.22,.95);
  float course=.956+.139*(block-.5)*visible.y+.65*(grain-.52);
  float occlusion=1.-dot(vec2(.19,.26),mortar*visible)-.124*max(abs(cut.x),abs(cut.y));
  float splash=1.-smoothstep(.04,1.47,photoCoord.y+.42*(grit-.25));
  float runoff=texture2D(mineral,planeUV*vec2(1.83,.095)).g;
  float washing=clamp(.31-runoff,0.,.26)*(.46+.59*level);
  diffuseColor.rgb=vColor.rgb*vec3(.78,.715,.668)*course*occlusion;
  diffuseColor.rgb*=1.-splash*(.23+.24*runoff)-.62*washing;
  if(plinth){
    float vein=texture2D(mineral,planeUV*vec2(.82,1.33)+vec2(block,.69*block)).g;
    vec3 slab=mix(vec3(.737,.653,.596),vec3(1.157,1.118,1.102),smoothstep(.06,.91,block));
    diffuseColor.rgb*=mix(vec3(1.),slab*(.82+.83*vein),visible.y);
  }
`

export const limestoneRelief = `
  vec2 tooling=(texture2D(tooledN,planeUV/.91).xy-.54)*1.55;
  vec2 g=tooling+cut*vec2(.33,.44);
  vec3 relief=nPhoto.x>nPhoto.z?vec3(0.,g.y,g.x):vec3(g,0.);
  normal=normalize(normal+mat3(viewMatrix)*relief);
  roughnessFactor=clamp(.694+.27*grit+.14*joint-.076*splash,.59,.96);
`

// Light, rubbed brick above the cornice. Preserve the museum's contrasting
// grey piers. Streaks stay fixed to the building and cross the texture tiles.
export const heritageBrick = `
  float clayRed=smoothstep(.025,.093,diffuseColor.r-diffuseColor.b);
  float firing=texture2D(mineral,planeUV*vec2(.207,.296)).g;
  float verticalWear=texture2D(mineral,planeUV*vec2(1.38,.116)).g;
  float dust=clamp(.23+.41*(firing-.223)+.26*(verticalWear-.22),.081,.37);
  vec3 rubbed=mix(diffuseColor.rgb,vec3(.439,.205,.127),dust);
  rubbed=mix(rubbed,vec3(dot(rubbed,vec3(.24,.64,.12))),.094);
  diffuseColor.rgb=mix(diffuseColor.rgb,rubbed,clayRed);
  diffuseColor.rgb*=(.955+.21*firing)*(.96+.157*verticalWear);
`

// Stone surrounds, painted timber and dark steel share the same local
// exposure. Don't tile the broad brick bond across a narrow iron bar.
export const heritageTrim = `
  vec3 tint=diffuseColor.rgb;
  float iron=1.-smoothstep(.058,.211,tint.g);
  float plaster=smoothstep(.13,.43,tint.g);
  float dust=texture2D(renderTex,planeUV/3.5).g;
  float wear=texture2D(renderTex,planeUV*vec2(.25,.094)).r;
  float weather=.765+.61*dust+.32*wear;
  float kick=1.-smoothstep(.02,.94,photoCoord.y);
  diffuseColor.rgb*=mix(.89+.42*dust,weather,plaster)*(1.-.27*kick);
`
export const heritageTrimRelief = `
  vec2 grain=(texture2D(fineN,planeUV/2.3).rg-.5)*mix(.24,.61,plaster);
  vec3 lift=nPhoto.y>.66?vec3(grain.x,0.,grain.y):(nPhoto.x>nPhoto.z?vec3(0.,grain.y,grain.x):vec3(grain,0.));
  normal=normalize(normal+mat3(viewMatrix)*lift);
  roughnessFactor=clamp(.612-.257*iron+.087*plaster+.34*grain.g+.16*kick,.29,.91);
  metalnessFactor=.31*iron;
`

// The seams run diagonally on the clock mansard (M07/M56). Distances
// here are in developed metres along each curved sheet, including its laps.
export const clockSheet = `
  vec2 metres=vMapUv;
  vec2 p=metres/vec2(.224,.172);
  vec2 cut=vec2(p.x+p.y,p.y-p.x);
  vec2 halfTexel=max(fwidth(cut)*.49,.009);
  vec2 q=fract(cut)-.5;
  vec2 gap=.5-abs(q);
  vec2 seam=1.-smoothstep(vec2(.016)-halfTexel,vec2(.035)+halfTexel,gap);
  vec2 bevel=1.-smoothstep(vec2(.024)-halfTexel,vec2(.092)+halfTexel,gap);
  float clear=1.-smoothstep(.17,.63,max(halfTexel.x,halfTexel.y));
  float oxide=texture2D(mineral,metres/2.66).r;
  float wear=texture2D(mineral,metres*vec2(2.3,.33)).g;
  float piece=fract(52.982*fract(dot(floor(cut),vec2(.06711056,.00583715))));
  float stain=clamp(.41-.52*oxide-.65*wear,0.,.31);
  float lap=max(seam.x,seam.y)*clear;
  float zincTone=clear*(piece-.5);
  vec3 fired=vec3(1.246,1.185,1.085)*(.881+.46*oxide+.114*zincTone);
  fired*=1.-.28*lap-.54*stain-.16*exp(-metres.y*2.6);
  diffuseColor.rgb*=fired;
`
export const clockSheetRelief = `
  vec2 edges=(bevel*.245*sign(q)+seam*.135)*clear;
  vec2 pitchNormal=vec2(edges.x-edges.y,edges.y+edges.x+.017*clear);
  vec2 grain=(texture2D(normalMap,metres/.77).rg-.54)*.59;
  normal=normalize(tbn*vec3(pitchNormal+grain,1.));
  roughnessFactor=clamp(.483+.246*stain+.21*lap+.161*zincTone,.35,.79);
  metalnessFactor=.163;
`
