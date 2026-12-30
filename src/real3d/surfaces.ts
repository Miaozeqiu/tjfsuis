import * as T from 'three'
import atlas from './atlas.json'
import { lawnUV } from './lawn'
import { innerShoots } from './branchlets'
import { courtFunctions, courtPaint, courtRelief } from './courtPaint'
import { cutTurf, turfField } from './sward'
import { roadSampling, vergeWear } from './verge'
import { dryStone, finishPavingBatch, mixedSpecular } from './groundFinish'
import { finishCoat } from './shopMaterials'
import { gardenFinish } from './boyu'
import { cladding } from './classrooms'
import {
  coursedStone,
  heritageBrick,
  heritageTrim,
  heritageTrimRelief,
  limestoneRelief,
  clockSheet,
  clockSheetRelief,
} from './heritage'

type Maps = Record<string, T.Texture>

function roofPatch([x, y, w, h]: number[]) {
  return `vec4(${x}.,${y}.,${w}.,${h}.)`
}
const sampleRoof = `
  vec3 roofPhotograph(sampler2D sheet,vec4 patchRect,vec2 q) {
    vec2 tap=patchRect.xy+clamp(q,0.,1.)*patchRect.zw;
    float spread=length(fwidth(tap));
    return textureLod(sheet,vec2(tap.x/1536.,1.-tap.y/1024.),clamp(log2(max(spread,1.)),0.,2.)).rgb;
  }
`

// Retain the road distance field, lane paint, footprints and athletic surfaces.
// Both atlas shaders expose p in metres and their signed distance to the curb.
function paving(machang: boolean) {
  return `
    vec3 baseTone=diffuseColor.rgb;
    float vergeDist=${machang ? 'r-3.205' : 'd'};
    ${
      machang
        ? `
    // The clock-court lawn runs up to the grey curb stones. Recover the
    // painted bed beneath the standard brick walk at this one frontage.
    bool gardenVerge=abs(p.x+45.25)<25.93 && p.y>-376.2 && p.y< -360.4;
    if(gardenVerge && r>3.77 && base.g>1.04*base.r && base.g>1.22*base.b){
      baseTone=base;
      vergeDist=max(1.55,vergeDist);
    }
    `
        : ''
    }
    float kerbWidth=${machang ? '.565' : '.38'};
    ${roadSampling}
    vec3 walkTex=texture2D(paverTex,p/2.6).rgb;
    vec3 plazaTex=texture2D(slabTex,p/4.4).rgb;
    vec3 lawnTex=texture2D(grassTex,p/4.2).rgb;
    ${machang ? '' : `
    vec2 cutUV=cutCoord(p);
    float cutMix=.26+.48*course;
    `}
    float lawnPatch=texture2D(grassTex,vec2(p.x+p.y,p.x-p.y)/38.).g;
    vec2 apronSlope=vec2(0.);
    float apronIron=0.;
    float customJoint=0.;
    vec4 fieldData=texture2D(lawnMask,${lawnUV});
    vec2 meadow=fieldData.rg;
    vec2 soilCoord=p/1.3;
    vec3 loam=texture2D(soilTex,soilCoord).rgb;
    float soilWeight=0.;
    ${
      machang
        ? ''
        : `
    // G05, pink and grey stretcher bond and a slotted kerb inlet. Keep
    // the existing street camber and breaks where crossings meet the curb.
    bool storeWalk=p.x>3.25 && p.x<9.16 && p.y>-360. && p.y< -232.;
    bool parcelWalk=abs(p.x-142.)<17. && p.y> -499. && p.y < -488.;
    // A08/A09. The warm paved court runs from the end wall up to the
    // street. Reuse the seven access-cover centres on the navigation map.
    bool hallWalk=abs(p.x)>26.9 && abs(p.x)<54.7 && abs(p.y+28.5)<19.5;
    // S23. Carry the pink and grey courses across the full passage.
    bool gateWalk=abs(p.x)>5.18 && abs(p.x)<(p.y<180.?10.4:10.7) && p.y>174. && p.y<198.;
    bool westCourt=p.x< -65.2 && p.x> -104. && p.y>15. && p.y<63.5;
    bool westRed=westCourt && baseTone.r>1.68*baseTone.g && baseTone.g>.065;
    bool eastRed=(p.x>65.38 && p.x<74. && p.y>-51. && p.y<55.)
      || (p.x>44. && p.x<54.7 && p.y>-9. && p.y<28.)
      || (p.x>72. && p.x<93. && p.y>28. && p.y<55.);
    bool westSlab=westCourt && baseTone.b>baseTone.r*1.07 && baseTone.g>.26;
    ${courtPaint} if(westSlab){
      customJoint=1.;
      vec2 q=p/vec2(.91,.61);
      vec2 offset=fract(q)-.5;
      vec2 joint=(.5-abs(offset))*vec2(.91,.61);
      float fp=length(fwidth(p));
      float seam=(1.-smoothstep(.002,.006+fp*.4,min(joint.x,joint.y)))/(1.+23.*fp);
      float key=fract(52.982*fract(dot(floor(q),vec2(.06711,.00584))));
      vec3 tone=vec3(.399,.415,.411)*(.85+.18*key+.16*lawnPatch);
      diffuseColor.rgb=tone*(.64+1.32*plazaTex.g)*(1.-.59*seam);
      apronSlope=.41*sign(offset)*vec2(step(joint.x,joint.y),step(joint.y,joint.x))*seam;
    }else if((storeWalk||parcelWalk||hallWalk||gateWalk||westRed||eastRed)&&vergeDist>.38){
      customJoint=1.;
      vec2 at=storeWalk?p.yx:p;
      vec2 size=vec2(.246,.124);
      vec2 block=at/size;
      block.x+=.5*mod(floor(block.y),2.);
      vec2 delta=fract(block)-.5;
      vec2 gap=(.5-abs(delta))*size;
      float fp=length(fwidth(p));
      float seam=(1.-smoothstep(.001,.005+fp*.4,min(gap.x,gap.y)))/(1.+27.*fp);
      float variation=fract(52.982*fract(dot(floor(block),vec2(.06711056,.00583715))));
      float red=step(2.5,mod(floor(block.y)+floor(block.x/5.)*3.,7.));
      // Keep the grouped grey courses from G05 but break up their perfectly
      // repeated ends with occasional replacement bricks.
      float laid=mix(red,1.-red,smoothstep(.89,.98,variation));
      vec3 brick=mix(vec3(.249,.226,.218),vec3(.317,.149,.109),laid);
      float amount=1.-smoothstep(.061,.178,fp);
      vec3 tone=mix(vec3(.288,.186,.146),brick*(.85+.3*variation),amount);
      if(gateWalk){
        float group=mod(floor(block.y),16.);
        float band=step(12.,group);
        float pigment=clamp(.19+.55*band+.16*red+.29*(variation-.5),0.,1.);
        vec3 worn=mix(vec3(.264,.224,.191),vec3(.307,.116,.072),pigment);
        tone=mix(vec3(.282,.185,.151),worn*(.84+.32*variation),amount);
      }
      float threshold=storeWalk?p.x-7.68:-497.2-p.y;
      vec3 pavers=tone*(.57+plazaTex.r*1.44+.54*lawnPatch);
      vec3 porch=plazaTex*vec3(1.22,1.18,1.17);
      diffuseColor.rgb=mix(pavers*(1.-.47*seam),porch,smoothstep(-.02,.02,threshold));
      // Dust settles into the joints and collects at the shop thresholds.
      float dirt=clamp(.37*seam+.6*smoothstep(7.,9.05,p.x)*float(storeWalk),0.,1.);
      diffuseColor.rgb*=1.-dirt*(.08+.39*patchiness);
      vec2 bevel=sign(delta)*vec2(step(gap.x,gap.y),step(gap.y,gap.x));
      apronSlope=.37*(storeWalk?bevel.yx:bevel)*seam*step(threshold,0.);
      if(westRed||eastRed){
        diffuseColor.rgb=vec3(.344,.109,.084)*(.69+plazaTex.r*1.24+.43*lawnPatch);
        diffuseColor.rgb*=mix(.986,.86+.26*variation,amount)*(1.-.46*seam);
        if(eastRed)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.64,.56),smoothstep(.35,.77,baseTone.g));
      }else if(hallWalk){
        float k=clamp(floor((p.y+45.19)/5.17+.5),0.,6.);
        vec2 rel=vec2(abs(p.x)-39.03-mod(k,3.)*5.88,p.y+45.19-5.17*k);
        vec2 rect=abs(rel)-vec2(.41,.52);
        float border=1.-smoothstep(-.005,.005+fp,max(rect.x,rect.y));
        float radius=length(rel);
        float lid=1.-smoothstep(.302,.313+fp,radius);
        float rim=1.-smoothstep(.003,.012+fp,abs(radius-.274));
        float grid=smoothstep(.31,.46,abs(fract((rel.x+rel.y)*23.)-.5))*(1.-smoothstep(.01,.031,fp));
        vec3 iron=vec3(.13,.103,.088)*(.63+1.65*asphaltTex.g)*(1.-.64*rim+.22*grid);
        vec3 cover=mix(vec3(.413,.343,.278)*(.63+1.58*plazaTex.g),iron,lid);
        vec3 clay=vec3(.262,.098,.075)*mix(1.,.78+.44*variation,amount);
        clay*=(.61+plazaTex.r*1.17+.41*lawnPatch)*(1.-.49*seam);
        diffuseColor.rgb=mix(clay,cover,border);
        apronIron=lid;
        apronSlope=.39*bevel*seam*(1.-border);
      }
    }else if((storeWalk||parcelWalk)&&vergeDist<-.06&&vergeDist>-.56){
      vec2 apron=vec2((storeWalk?p.y+290.:p.x-130.),vergeDist+.296);
      float aaSlot=length(fwidth(p));
      apron.x=mod(apron.x+9.,18.)-9.;
      vec2 edge=abs(apron);
      float plate=1.-smoothstep(.0,.008+aaSlot,max(edge.x-.385,edge.y-.196));
      float slot=abs(fract(apron.x*18.)-.5);
      float cut=(1.-smoothstep(.135,.225+aaSlot*5.,slot))*(1.-smoothstep(.03,.086,aaSlot));
      float vent=step(.023,edge.y)*step(edge.y,.156)*step(edge.x,.34)*cut;
      vec3 metal=vec3(.136,.122,.103)*(.68+plazaTex.g*1.15)*(1.-.958*vent);
      vec3 gutter=asphaltTex*(.88+lawnPatch)*vec3(.85,.99,1.12)*(.67+.33*smoothstep(.04,.51,-vergeDist));
      diffuseColor.rgb=mix(mix(gutter,baseTone,smoothstep(.23,.52,baseTone.r)),metal,plate);
      apronIron=plate;
    }else`
    }
    if(${machang ? 'false' : 'abs(p.x)>10.7 && abs(p.x)<33. && p.y>189.8 && p.y<198.'}){
      vec2 bay=vec2(abs(p.x)-12.,p.y-192.);
      float edge=min(min(abs(bay.y),abs(bay.y-5.8)),abs(mod(bay.x+.5*3.5,3.5)-.5*3.5));
      float stripe=(1.-smoothstep(.048,.088+length(fwidth(p))*.41,edge))
        *step(0.,bay.x)*step(bay.x,14.)*step(0.,bay.y)*step(bay.y,5.8);
      diffuseColor.rgb=mix(walkTex*vec3(1.51,1.15,1.12),vec3(.7,.69,.59),stripe);
    } else if(${machang ? 'false' : 'abs(p.x)<55. && p.y>27. && p.y<38. && (abs(p.x)>24. || p.y>33.15) && vergeDist>.45'}) {
      // A17–18. Terracotta paving and two short rows of painted bays
      // between the transverse walk and the outside of each staircase.
      vec2 bay=vec2(abs(p.x)-28.6,p.y-32.95);
      float edge=min(min(abs(bay.y),abs(bay.y-4.76)),abs(mod(bay.x+1.35,2.7)-1.35));
      float paint=(1.-smoothstep(.035,.07+length(fwidth(p))*.26,edge))
        *step(-.05,bay.x)*step(bay.x,24.35)*step(-.05,bay.y)*step(bay.y,4.81);
      vec3 redPaver=walkTex*vec3(1.52,.547,.495)*(.88+.76*lawnPatch);
      diffuseColor.rgb=mix(redPaver,vec3(.65,.62,.52),paint*.82);
    } else if(${machang ? 'false' : 'abs(p.x)<48. && p.y>=-85.8 && p.y<=-66. && vergeDist>.38'}) {
      // Alternating brick courses and flush access covers in the apron.
      float edge=min(abs(p.y+84.94),abs(abs(p.x)-46.5));
      vec2 q=vec2(mod(p.x+4.25,8.5)-4.25,p.y+76.6);
      float r=length(q), aa=length(fwidth(p));
      float cover=1.-smoothstep(.26,.28+.65*aa,r);
      vec3 brick=walkTex*vec3(1.24,.82,.83)*(.93+.64*lawnPatch);
      float border=1.-smoothstep(.08,.12+aa,edge);
      vec3 iron=vec3(.143,.154,.154)*(.56+plazaTex.r*1.53);
      iron*=1.-.74*(1.-smoothstep(.013,.026+aa,abs(r-.226)));
      // Cast iron has a recessed lip with a raised diamond tread. Fade
      // the relief with its pixel footprint to protect the distant apron.
      float groove=(1.-smoothstep(.005,.013+aa*.47,abs(r-.228)))/(1.+11.*aa);
      vec2 ridges=vec2(q.x+q.y,q.x-q.y)*22.;
      vec2 rib=abs(fract(ridges)-.5);
      float tread=(1.-smoothstep(.04,.18,min(rib.x,rib.y)))
        *(1.-smoothstep(.19,.21,r))*(1.-smoothstep(.011,.049,aa));
      apronIron=cover;
      vec2 bevel=q/max(.001,r)*sign(.228-r)*groove*.42;
      apronSlope=cover*(bevel+.125*tread*sign(fract(ridges)-.5));
      iron*=1.+.41*tread-.52*groove;
      float borderDust=exp(-max(0.,edge-.11)*4.)*(.4+1.4*loam.g);
      brick*=1.-.28*borderDust;
      diffuseColor.rgb=mix(mix(brick,plazaTex*1.18,border),iron,cover);
    } else if(vergeDist<-.044) {
      float paint=smoothstep(.23,.52,baseTone.r);
      ${machang ? 'if(abs(p.x+45.25)<26. && p.y> -381. && p.y< -374.) paint=0.;' : ''}
      vec3 tar=asphaltTex*(.88+lawnPatch)*vec3(.85,.99,1.12);
      tar*=.67+.33*smoothstep(.04,.51,-vergeDist);
      ${
        machang
          ? ''
          : `
      // Cast concrete drainage strip. Dark fines collect in the low
      // point of the same channel that is cut into the road mesh.
      float trough=1.-smoothstep(.146,.177+aa,abs(vergeDist+.21));
      float fines=1.-smoothstep(.04,.157,abs(vergeDist+.19));
      vec3 channel=plazaTex*vec3(.58,.54,.49)*(.91-.39*fines);
      tar=mix(tar,channel,trough);
      float lip=1.-smoothstep(.003,.018+aa,abs(vergeDist+.374));
      tar*=1.-.38*lip;
      float rut=1.-smoothstep(.036,.32,abs(abs(vergeDist+1.66)-.83));
      tar*=1.-rut*clamp(.15-.29*asphaltTex.g,0.,.17);
      `
      }

      // Exposed aggregate interrupts the paint in worn patches.
      float erosion=clamp((.117-asphaltTex.g)*4.2+.19*patchiness,.025,.41);
      ${
        machang
          ? ''
          : `
      // Fine chips share the asphalt coordinates. Fade that octave once
      // the aggregate is smaller than a pixel to prevent shimmer in motion.
      float detail=1.-smoothstep(.013,.06,aa);
      float pit=1.-smoothstep(.032,.086,asphaltTex.r+.026*course);
      erosion=clamp(.75*erosion+.37*detail*pit+.049*patchiness,.022,.57);
      `
      }
      diffuseColor.rgb=mix(tar,baseTone,paint*(1.-erosion));
    } else if(vergeDist<kerbWidth) {
      diffuseColor.rgb=baseTone*(.44+plazaTex.g*2.4);
    } else if(vergeDist<${machang ? '1.525' : '3.'}) {
      diffuseColor.rgb=mix(walkTex*vec3(1.32,1.19,1.15),baseTone,.14);
      diffuseColor.rgb*=.885+.218*patchiness;
    } else if(baseTone.g>baseTone.r*1.04 && baseTone.g>baseTone.b*1.22) {
      ${machang ? `
      vec3 grass=lawnTex*vec3(.46,.82,.48)*(.45+lawnPatch*1.8);
      float irregular=(lawnTex.g-lawnTex.r)*.9 + (loam.r-.13)*.76;
      float tree=smoothstep(.16,.83,meadow.g+irregular)*meadow.r;
      float edge=1.-smoothstep(.52,1.,meadow.r);
      soilWeight=max(tree,.14*edge*meadow.r);
      vec3 patchTone=mix(grass,baseTone,.19);
      if(gardenVerge) patchTone*=vec3(.98,1.04,.944);
      ` : cutTurf}
      vec3 bed=loam*vec3(1.43,1.38,1.19)*(.61+.42*(1.-meadow.g));
      diffuseColor.rgb=mix(patchTone,bed,soilWeight);
    } else if(baseTone.r>.18 && baseTone.g>.14 && baseTone.b>.09) {
      float whiteLine=smoothstep(.63,.86,baseTone.r)*smoothstep(.46,.69,baseTone.g);
      diffuseColor.rgb=mix(plazaTex*vec3(1.46,1.64,1.87),baseTone,.23+.76*whiteLine);
    }
    ${vergeWear}
    ${machang ? '' : `
    if(photoCoord.y<-.012 && vergeDist>1.3){
      if(p.x< -77. && p.x> -196. && p.y> -194. && p.y<9.){
        // Opaque submerged gravel and pockets of organic sediment. Use the
        // same colour/normal pair as the banks so it can be refracted.
        vec3 sand=vec3(.42,.34,.21)*(.54+1.38*plazaTex.g);
        float moss=smoothstep(.23,.55,.62*loam.g+.34*walkTex.g+.22*lawnTex.g);
        vec3 alluvium=mix(sand,vec3(.11,.14,.048),moss);
        diffuseColor.rgb=alluvium*(.43+3.42*loam.g+.68*asphaltTex.r);
        soilWeight=1.;
      } else if(length(p-vec2(-41.,-322.)) < 8.55) {
        vec2 seam=abs(fract(p*2.)-.5);
        float joint=smoothstep(.005,.015+min(.22,aa),min(seam.x,seam.y));
        diffuseColor.rgb=vec3(.29,.35,.315)*(.61+1.17*plazaTex.g)*(.56+.44*joint);
      }
    }`}
  `
}

// Retain the parent shader's lighting pass. All batches use the
// same metre scale, including rotated and differently sized instances.
function detail(
  mat: T.MeshLambertMaterial | T.MeshStandardMaterial,
  id: string,
  maps: Maps,
  code: string,
  world = true,
) {
  const previous = mat.onBeforeCompile
  const key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + ':photo:' + id
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer)
    let header = maps.roofSheet ? sampleRoof : id === 'campus-terrain' ? turfField + courtFunctions : ''
    for (const [name, value] of Object.entries(maps)) {
      shader.uniforms[name] = { value }
      header += 'uniform sampler2D ' + name + ';\n'
    }
    if (world) {
      header += 'varying vec3 photoCoord;\n'
      shader.vertexShader =
        'varying vec3 photoCoord;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec4 surfacePoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          surfacePoint=instanceMatrix*surfacePoint;
        #endif
        photoCoord=(modelMatrix*surfacePoint).xyz;
      `,
        )
    }
    shader.fragmentShader =
      header +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + code)
  }
}

const faceUV = `
  vec3 nPhoto=abs(normalize(cross(dFdx(photoCoord),dFdy(photoCoord))));
  vec2 planeUV=nPhoto.y>.66 ? photoCoord.xz :
    vec2(nPhoto.x>nPhoto.z ? photoCoord.z : photoCoord.x,photoCoord.y);
`
const facade =
  faceUV +
  `
  vec3 tint=diffuseColor.rgb;
  vec3 brickColor=texture2D(brickTex,planeUV/1.54).rgb;
  vec3 stoneColor=texture2D(renderTex,planeUV/3.5).rgb;
  float redWall=smoothstep(.055,.17,tint.r-tint.g*1.38);
  float shadow=.73+.27*smoothstep(.02,.94,photoCoord.y);
  vec3 plaster=tint*(.49+stoneColor.g*1.62);
  vec3 masonry=brickColor*vec3(1.65,.75,1.12)*(.67+1.25*tint.r);
  diffuseColor.rgb=mix(plaster,masonry,redWall*.93)*shadow;
  // Shop counters, awnings and merchandise are painted, even when red.
  if(photoCoord.x>6.8 && photoCoord.x<11.08 && photoCoord.z < -235. &&
      photoCoord.z > -357. && photoCoord.y<4.05) {
    float cloth=1.-smoothstep(2.93,3.04,photoCoord.y);
    vec3 fabric=mix(tint,vec3(dot(tint,vec3(.25,.63,.12))),.19*cloth);
    diffuseColor.rgb=fabric*(.73+.69*stoneColor.g)*shadow;
  }
  // P09 / P39: painted piers and pale balcony returns in the dormitory courts.
  if(photoCoord.z < -199. && photoCoord.z > -583. && photoCoord.x < -18. && photoCoord.x > -186.
    && tint.r > tint.g*.92 && tint.g > tint.b*.72) {
    float patina=texture2D(renderTex,planeUV*vec2(.25,.094)).r;
    diffuseColor.rgb=tint*(.765+.61*stoneColor.g+.32*patina)*shadow;
  }
  // The island and its bridges use painted timber and fired clay.
  if (redWall>.01 && photoCoord.x < -147. && photoCoord.x > -172. &&
      photoCoord.z > -48. && photoCoord.z < 3.) {
    float wear=texture2D(renderTex,planeUV*vec2(1.4,8.)).g;
    diffuseColor.rgb=tint*vec3(1.15,1.21,.87)*(.76+1.05*wear)*shadow;
  }
  if(tint.g>tint.r*1.35 && tint.g>tint.b*1.45) {
    vec2 hedgeUV=abs(fract(planeUV/3.)*2.-1.);
    vec3 hedge=texture2D(crownTex,vec2(825.+155.*hedgeUV.x,655.-165.*hedgeUV.y)/vec2(1280.,720.)).rgb;
    float fleck=texture2D(renderTex,planeUV/.48).g;
    diffuseColor.rgb=hedge*vec3(.98,.82,.77)*(.49+.85*smoothstep(.01,1.,photoCoord.y))*(.58+1.3*fleck);
  }
`

// Project in the plane of each slope so the tiles stay parallel to the
// eaves, including the triangular ends of a hipped roof.
function roofUV(g: T.BufferGeometry) {
  const { position, normal, uv } = g.attributes
  const up = new T.Vector3(0, 1, 0)
  const n = new T.Vector3(),
    p = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(normal, i)
    p.fromBufferAttribute(position, i)
    u.crossVectors(up, n).normalize()
    if (!u.lengthSq()) u.set(1, 0, 0)
    v.crossVectors(n, u)
    uv.setXY(i, p.dot(u) / 3.8, p.dot(v) / 3.8)
  }
}

export function surface(mesh: T.Mesh, maps: Maps, time?: T.IUniform<number>) {
  const old = mesh.material
  if (!(old instanceof T.MeshLambertMaterial)) return
  const clay = mesh.userData.surface === 'library-clay'
  const key: string = clay ? 'roof' : (mesh.userData.surface ?? '')
  if (key === 'lobby-door-glass') {
    // Dark, backed observation panes. The passages beyond aren't open.
    mesh.material = new T.MeshStandardMaterial({
      vertexColors: old.vertexColors,
      roughness: 0.22,
      envMapIntensity: 0.28,
    })
    old.dispose()
    return
  }
  const steel = key === 'fitting:entrance-bollard' || key === 'lobby-hardware'
  if (steel || key === 'lobby-lacquer' || key === 'fitting:lobby-skirting') {
    mesh.material = new T.MeshStandardMaterial({
      color: key === 'fitting:lobby-skirting' ? '#59463b' : '#ffffff',
      vertexColors: old.vertexColors,
      normalMap: steel ? maps.trimNormal : null,
      normalScale: new T.Vector2(0.035, 0.11),
      metalness: steel ? 0.76 : 0.05,
      roughness: steel ? 0.32 : 0.51,
      envMapIntensity: steel ? 0.87 : 0.24,
    })
    old.dispose()
    return
  }
  if (key === 'clock-columns') {
    const stone = new T.MeshStandardMaterial({
      vertexColors: true,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.256, 0.256),
      roughness: 0.603,
      envMapIntensity: 0.44,
    })
    detail(
      stone,
      'turned-stone',
      { mineral: maps.render },
      `
        // Wrap the stone around the shaft. The broad mottling and thin
        // vertical deposits share a seamless circumferential coordinate.
        vec2 q=vNormalMapUv;
        float pore=texture2D(mineral,q*vec2(2.,1.78)).g;
        float streak=texture2D(mineral,q*vec2(3.,.23)).r;
        float broad=texture2D(mineral,q*vec2(1.,.61)).g;
        float run=clamp(.24-streak,.0,.23);
        float grain=clamp(.446+.796*pore+.964*broad+.31*streak,.54,1.28);
        float damp=1.-smoothstep(.14,.89,q.y+.69*(broad-.25));
        diffuseColor.rgb*=grain*(1.-.194*damp-.64*run);
      `,
      false,
    )
    mesh.material = stone
    old.dispose()
    return
  }
  if (key === 'clock-zinc') {
    // Keep the metric UV even along the decreasing number of courses
    // near the ridge. The previous canvas is only a material registration.
    const sheet = new T.MeshStandardMaterial({
      map: old.map,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.12, 0.12),
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.51,
      metalness: 0.16,
      envMapIntensity: 0.54,
    })
    detail(sheet, 'clock-sheets', { mineral: maps.render }, clockSheet, false)
    reliefPass(sheet, {}, clockSheetRelief)
    mesh.material = sheet
    old.dispose()
    return
  }
  if (key === 'dial') {
    const face = new T.MeshStandardMaterial({
      map: old.map,
      side: old.side,
      roughness: 0.265,
      metalness: 0.068,
      envMapIntensity: 0.79,
    })
    detail(
      face,
      'clock-crystal',
      { panorama: maps.sky },
      `
      vec3 v=normalize(cameraPosition-photoCoord);
      vec2 pos=vMapUv-.5;
      float side=sign(v.z);
      vec3 reflected=reflect(-v,normalize(vec3(pos*vec2(side,1.)*.027,side)));
      vec2 sphere=vec2(.5+atan(reflected.z,reflected.x)*.159155,.5+asin(clamp(reflected.y,-1.,1.))*.31831);
      vec3 sky=texture2D(panorama,sphere).rgb;
      float light=.079+.24*pow(1.-abs(v.z),3.);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.826,.858,.914),sky/(sky+.46),light);
      diffuseColor.rgb*=.562+.438*(1.-smoothstep(.35,.504,length(pos)));
    `,
    )
    mesh.material = face
    old.dispose()
    return
  }
  if (key === 'street-stone') {
    const stone = new T.MeshPhysicalMaterial({
      vertexColors: true,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.74, 0.74),
      ...dryStone,
      envMapIntensity: 0.45,
    })
    detail(
      stone,
      'street-stone',
      { grit: maps.slab, sand: maps.road },
      `
      vec2 face=photoCoord.xz+photoCoord.y*vec2(.46,.93);
      float speck=texture2D(grit,face/1.67).g;
      float spots=texture2D(sand,face/2.13).g;
      diffuseColor.rgb*=clamp(.51+.96*speck+.95*spots,.48,1.38);
      // Splash marks rise from the road channel. The cap stays lighter;
      // the inset pavers only pick up the broad natural stone variation.
      float weather=texture2D(grit,(face+vec2(face.y,-face.x)*.36)/6.89).r;
      float runoff=smoothstep(.15,.36,weather+.48*(speck-.24));
      float splash=1.-smoothstep(-.156,.054,photoCoord.y+.15*(spots-.111));
      float stain=(.45+.55*runoff)*splash;
      diffuseColor.rgb*=mix(vec3(.82+.29*runoff),vec3(.59,.53,.46),stain);
    `,
    )
    old.dispose()
    mesh.material = stone
    return
  }
  if (key === 'pergola' || key === 'pool-stone') {
    old.map?.dispose()
    old.dispose()
    mesh.material = gardenFinish(maps, key === 'pergola')
    return
  }
  if (key === 'teaching-deck') {
    // B01/B10: weathered flat roofing behind a narrow curved clay eave.
    const finish = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: old.vertexColors,
      roughness: 0.9,
      envMapIntensity: 0.41,
    })
    detail(
      finish,
      key,
      { grain: maps.render, gravel: maps.road },
      faceUV +
        `
      float stain=texture2D(grain,planeUV/5.1).r;
      float aggregate=texture2D(gravel,planeUV/2.3).r;
      vec2 delta=vec2(103.-abs(photoCoord.x),photoCoord.z-126.);
      float azimuth=atan(delta.y*26.,delta.x*21.)*142.;
      float rib=abs(fract(azimuth)-.5);
      float footprint=fwidth(azimuth);
      float clay=step(.4,nPhoto.y)*step(.28,diffuseColor.r-diffuseColor.g);
      float seam=(1.-smoothstep(.024,.092+footprint,rib))*(1.-smoothstep(.12,.56,footprint));
      diffuseColor.rgb*=.68+.72*stain+.74*aggregate-.28*clay*seam;
    `,
    )
    old.dispose()
    mesh.material = finish
    return
  }
  if (key === 'third-hall-coat') {
    // Uniform, weathered red finish across the upper storey and deck. Keep
    // the instance colours of the flush patches visible in low sunlight.
    const coat = new T.MeshPhysicalMaterial({
      roughness: 0.86,
      specularIntensity: 0.24,
      envMapIntensity: 0.56,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.09, 0.09),
    })
    detail(
      coat,
      key,
      { grain: maps.render },
      faceUV +
        `
      float fleck=texture2D(grain,planeUV/2.34).g;
      float streak=texture2D(grain,planeUV*vec2(.31,.069)).r;
      float u=planeUV.x;
      float joint=abs(fract(u/1.18)-.5);
      float width=fwidth(u);
      float seam=(1.-smoothstep(.003,.019+width,joint))*(1.-smoothstep(.06,.34,width));
      diffuseColor.rgb*=.81+.36*fleck+.26*streak-.12*seam;
    `,
    )
    old.dispose()
    mesh.material = coat
    return
  }
  if (key === 'main-deck' || key === 'roof-apron') {
    const apron = key === 'roof-apron'
    old.map?.dispose()
    old.dispose()
    const finish = new T.MeshStandardMaterial({
      side: old.side,
      vertexColors: apron,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.09, 0.09),
      roughness: apron ? 0.55 : 0.77,
      metalness: apron ? 0.17 : 0.04,
      envMapIntensity: 0.53,
    })
    detail(
      finish,
      key,
      { aerial: maps.main, grain: maps.render },
      faceUV +
        (apron
          ? `
      // A18. A thin folded red apron between coping and rail, not a clay pitch.
      float s=abs(photoCoord.x), v=clamp((photoCoord.y-38.08)/1.26,0.,1.);
      float u=abs(photoCoord.z)>7.76?s:abs(photoCoord.z)+16.;
      vec2 pixel=vec2(832.+148.*clamp((u-12.4)/23.,0.,1.),197.-11.*v);
      vec3 paint=textureLod(aerial,vec2(pixel.x/1280.,1.-pixel.y/720.),0.).rgb;
      float joint=(1.-smoothstep(.001,.022+fwidth(u),abs(fract(u/1.2)-.5)))/(1.+15.*fwidth(u));
      float run=texture2D(grain,vec2(u*.54,v*.13)).g;
      diffuseColor.rgb=mix(vec3(.258,.034,.04),paint,.57)*(.87+.49*run-.23*joint);
    `
          : `
      float speck=texture2D(grain,planeUV/1.47).r;
      float streak=texture2D(grain,planeUV*vec2(.94,.087)).g;
      float base=1.-smoothstep(.39,1.38,photoCoord.y-37.85);
      diffuseColor.rgb*=.85+.49*speck+.31*streak-.19*base;
    `),
    )
    mesh.material = finish
    return
  }
  if (key === 'bridge-granite' || key === 'bridge-boards') {
    const stone = key === 'bridge-granite'
    old.map?.dispose()
    old.dispose()
    const finish = new T.MeshStandardMaterial({
      side: old.side,
      vertexColors: !stone,
      roughness: stone ? 0.74 : 0.69,
      envMapIntensity: 0.39,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(stone ? 0.19 : 0.25, stone ? 0.19 : 0.078),
    })
    // B06. Sample the interior of each deck, excluding the water,
    // railings and their shadows. Reintroduce close-range grain in metres.
    detail(
      finish,
      key,
      { plan: maps.crown, grain: maps.render },
      stone
        ? faceUV +
            `
      vec2 pixel=vec2(520.,282.)+abs(fract(planeUV/6.)*2.-1.)*vec2(80.,18.);
      vec3 rock=textureLod(plan,vec2(pixel.x/1280.,1.-pixel.y/720.),0.).rgb;
      float speckle=texture2D(grain,planeUV/.67).r;
      float wet=1.-smoothstep(.04,.41,photoCoord.y);
      diffuseColor.rgb*=mix(vec3(.68,.72,.77),rock,.51)*(.81+speckle*.79)*(1.-wet*.26);
      if(nPhoto.y>.68 && abs(photoCoord.z+40.)<1.57){
        vec2 d=abs(fract((photoCoord.xz+vec2(147.,40.))/vec2(.6875,.81))-.5);
        vec2 edge=(.5-d)*vec2(.6875,.81);
        float line=1.-smoothstep(.003,.011+.6*length(fwidth(planeUV)),min(edge.x,edge.y));
        diffuseColor.rgb*=1.-.58*line/(1.+14.*length(fwidth(planeUV)));
      }
    `
        : `
      vec2 board=vNormalMapUv;
      vec2 pixel=vec2(336.+board.y*17.+board.x*3.,504.+board.x*12.-board.y*4.);
      vec3 paint=textureLod(plan,vec2(pixel.x/1280.,1.-pixel.y/720.),0.).rgb;
      float fleck=texture2D(grain,board*vec2(3.7,1.4)+photoCoord.xz*.27).g;
      float trail=texture2D(grain,board*vec2(8.1,.21)+photoCoord.z*.052).g;
      vec2 fastener=vec2((board.x-.5)*.34,(abs(board.y-.5)-.411)*3.42);
      float pin=(1.-smoothstep(.007,.014+length(fwidth(fastener)),length(fastener)))/(1.+81.*length(fwidth(fastener)));
      diffuseColor.rgb=mix(diffuseColor.rgb,paint,.49)*(.71+.72*fleck+.42*trail)*(1.-.88*pin);
    `,
    )
    // The arch shares a batch with the parapets and the landing. Retain
    // the damp response close to the waterline and on the vertical faces.
    if (stone) {
      reliefPass(
        finish,
        {},
        `
        float dryDeck=step(.68,(normalize(vNormal)*mat3(viewMatrix)).y)*(1.-wet);
        roughnessFactor=mix(roughnessFactor,${dryStone.roughness},dryDeck);
        `,
        `mix(1.,${dryStone.specularIntensity},dryDeck)`,
      )
    }
    mesh.material = finish
    return
  }
  if (key === 'hall-roof') {
    old.map?.dispose()
    old.dispose()
    const sheet = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      roughness: 0.51,
      metalness: 0.175,
      envMapIntensity: 0.48,
    })
    // B08, two different roof finishes in the same exposure. Project the
    // unobscured inner quadrilaterals, staying off the ridge and tree crowns.
    detail(
      sheet,
      'dining-sheets',
      { aerial: maps.pitch, wearTex: maps.render },
      `
      bool south=photoCoord.z>-320.;
      float u=clamp((photoCoord.x+61.)/46.,.0,1.);
      float rise=clamp((photoCoord.y-(south?8.74:8.97))/4.9,.0,1.);
      vec2 bottom=south?mix(vec2(136.,107.),vec2(204.,130.),u):mix(vec2(588.,59.),vec2(640.,66.),u);
      vec2 top=south?mix(vec2(165.,84.),vec2(239.,105.),u):mix(vec2(603.,46.),vec2(659.,54.),u);
      vec2 pixel=mix(bottom,top,rise);
      vec3 coat=textureLod(aerial,vec2(pixel.x/1280.,1.-pixel.y/720.),0.).rgb;
      float tower=step(10.,abs(photoCoord.z-(south?-251.5:-386.)));
      float rib=fract(photoCoord.x/.647)-.5;
      float seam=(1.-smoothstep(.004,.034+fwidth(photoCoord.x),abs(rib)))*(1.-smoothstep(.025,.15,fwidth(photoCoord.x)));
      float rain=texture2D(wearTex,photoCoord.xz*vec2(.475,.063)).r;
      vec3 base=mix(coat*(south?vec3(.83,.62,.55):vec3(.82,.46,.54)),vec3(.47,.041,.047),tower);
      diffuseColor.rgb=base*(.938+.26*rain-.31*seam);
    `,
    )
    const apply = sheet.onBeforeCompile
    sheet.onBeforeCompile = (shader, renderer) => {
      apply.call(sheet, shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        normal=normalize(normal+mat3(viewMatrix)*vec3(.63*seam*sign(rib),0.,0.));
        roughnessFactor=.45+.27*rain+.09*seam;
      `,
      )
    }
    mesh.material = sheet
    return
  }
  if (key === 'station-coat') {
    old.dispose()
    mesh.material = finishCoat(maps)
    return
  }
  if (key === 'dining-trim') {
    old.dispose()
    mesh.material = cladding(maps)
    return
  }
  if (key === 'classroom-tile') {
    old.map?.dispose()
    old.dispose()
    mesh.material = cladding(maps, true)
    return
  }
  const terrain = mesh.name === 'campus-terrain' || mesh.name === 'machang-ground'
  const pavingSlab = !!maps.main && (key === 'forecourt' || key === 'class-pavers')
  const photo = key.startsWith('surveyed-walls-')
  const stone =
    key === 'forecourt' || key === 'squarePavers' || key === 'fountain' || mesh.name === 'main-lobby-floor'
  const courtTrim = key === 'box:clock' || key === 'box:museum'
  const clad =
    (courtTrim ||
      /^(solid$|arch|ring)/.test(key) ||
      (!!maps.main && /^(bay:|balcony:|residence:|box:|panelRoof$|globe:|post:)/.test(key))) &&
    !old.map?.userData.openings
  const physical =
    clad ||
    terrain ||
    stone ||
    photo ||
    ['roof', 'brick', 'stone', 'stand-paint', 'class-pavers', 'academic-stone', 'rolled-roof'].includes(
      key,
    ) ||
    !!old.map?.userData.openings
  let mat: T.MeshStandardMaterial | T.MeshLambertMaterial = old
  if (physical) {
    const params = {
      side: old.side,
      color: old.color,
      map: old.map,
      vertexColors: old.vertexColors,
      roughness: stone ? 0.68 : key === 'roof' ? 0.63 : 0.82,
      metalness: 0,
      envMapIntensity: maps.main ? (terrain || stone ? 0.86 : 0.62) : 0.45,
      alphaTest: old.alphaTest,
    }
    mat = pavingSlab
      ? new T.MeshPhysicalMaterial({ ...params, ...dryStone })
      : new T.MeshStandardMaterial(params)
    mat.onBeforeCompile = old.onBeforeCompile
    mesh.material = mat
    old.dispose()
  }
  if (mesh.name === 'clock-court-water' && time) {
    detail(
      mat,
      'basin',
      { skyWater: maps.sky, rippleTex: maps.roadNormal },
      `
      // Match the fall radii of the two centre sprays and the smaller
      // side jets. The fine surface normal only breaks up the wave crests.
      vec2 pond=photoCoord.xz-basinCentre;
      vec2 side=pond-vec2(pond.x<0.?-6.42:6.42,0.);
      float centreR=length(pond), sideR=length(side);
      vec2 hits=vec2(centreR-2.34,sideR-1.16);
      vec2 wake=exp(-1.48*abs(hits));
      vec2 fine=texture2D(rippleTex,pond/6.3+vec2(.017,-.026)*clockTime).xy-.5;
      vec2 waves=sin(22.*abs(hits)-clockTime*7.4+1.2*fine);
      vec2 aaWaves=1.-smoothstep(vec2(.046),vec2(.19),fwidth(hits));
      vec2 radial=waves*wake*aaWaves;
      vec2 slope=.165*fine+.089*(radial.x*pond/max(.01,centreR)+radial.y*side/max(.01,sideR));
      slope+=.018*sin(pond.yx*vec2(6.,9.)+clockTime*vec2(2.,-3.));
      vec3 viewRay=normalize(photoCoord-cameraPosition);
      vec3 reflection=reflect(viewRay,normalize(vec3(slope.x,1.,slope.y)));
      vec2 coords=vec2(.5+atan(reflection.z,reflection.x)*.159155,.5+asin(clamp(reflection.y,-1.,1.))*.31831);
      vec3 cloud=texture2D(skyWater,coords).rgb;
      float f=.071+.68*pow(1.-clamp(reflection.y,0.,1.),4.);
      float contact=smoothstep(.12,1.21,min(centreR,.55+sideR));
      float foam=(1.-smoothstep(.045,.41,min(abs(hits.x),abs(hits.y))))*clamp(.23+2.8*fine.g,.035,.61);
      vec3 pool=mix(vec3(.048,.122,.103)*(.57+.43*contact),cloud/(cloud+.75),f);
      diffuseColor.rgb=mix(pool,vec3(.53,.61,.58),foam);
    `,
    )
    const prior = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, renderer) => {
      prior.call(mat, shader, renderer)
      shader.uniforms.clockTime = time
      shader.uniforms.basinCentre = { value: new T.Vector2(mesh.position.x, mesh.position.z) }
      shader.fragmentShader = 'uniform float clockTime; uniform vec2 basinCentre;\n' + shader.fragmentShader
    }
  } else if (key === 'rolled-roof' && maps.main && mat instanceof T.MeshStandardMaterial) {
    mat.map?.dispose()
    mat.map = maps.render
    mat.roughness = 0.59
    mat.metalness = 0.14
    detail(
      mat,
      'mansard',
      { roofSheet: maps.facades, libraryPhoto: maps.photo, grainTex: maps.render },
      `
      // Surveyed south curve. The dormer and the white ridge trim
      // are modelled separately. Only sample exposed sections of paint.
      float u=vMapUv.x, v=vMapUv.y;
      float angle=v*1.5707963;
      vec2 axis=vec2(u*24.,angle*3.29);
      // A08: continuous coating, without the dormer or its shadow.
      vec3 photo=roofPhotograph(roofSheet,${roofPatch(atlas.crownMetal)},vec2(u,1.-v));
      vec3 paint=mix(vec3(.219,.031,.036),photo*vec3(.39,.423,.5),.67);
      if(photoCoord.z < -43.){
        // B05, exposed metal left of the central medallion. Keep the
        // white parapet, stays and balustrade out of the paint sample.
        float arc=sin(angle);
        float across=abs(2.*u-1.);
        vec2 start=mix(vec2(532.,323.),vec2(557.,207.),arc);
        vec2 end=mix(vec2(600.,307.),vec2(640.,198.),arc);
        vec2 at=mix(start,end,across);
        vec3 sampleColor=textureLod(libraryPhoto,vec2(at.x/1280.,1.-at.y/720.),0.).rgb;
        vec3 red=mix(vec3(.18,.021,.028),sampleColor*vec3(1.52,1.31,1.23),.73);
        paint=mix(red,vec3(.38,.23,.19),smoothstep(.108,.31,sampleColor.g));
      }
      float grain=texture2D(grainTex,axis/2.31).g;
      float folds=abs(normalize(cross(dFdx(photoCoord),dFdy(photoCoord))).x)>.35?28.:40.;
      float seam=abs(fract(u*folds+.5)-.5);
      float joint=(1.-smoothstep(.01,.045+fwidth(u)*12.,seam))*(1.-smoothstep(.009,.03,fwidth(u)));
      float rain=texture2D(grainTex,axis*vec2(.55,.078)).g;
      joint*=photoCoord.z< -43.?.34:.21;
      diffuseColor.rgb=paint*(.74+.38*grain+.45*rain-.28*joint);
    `,
    )
  } else if (photo) {
    detail(
      mat,
      'campus-photo',
      { grain: maps.render, skyMap: maps.sky },
      faceUV +
        `
      vec3 picture=diffuseColor.rgb;
      float shade=dot(picture,vec3(.21,.72,.07));
      // Recover some of the light lost on the shaded returns, without
      // baking a fixed specular highlight into glazing.
      vec3 eye=normalize(photoCoord-cameraPosition);
      vec3 reflected=reflect(eye,nPhoto);
      vec2 uvSky=vec2(.5+atan(reflected.z,reflected.x)*.159155,.5+asin(clamp(reflected.y,-1.,1.))*.31831);
      vec3 sky=texture2D(skyMap,uvSky).rgb;
      float window=(1.-smoothstep(.035,.22,shade))*(1.-smoothstep(.01,.055,picture.r-picture.g));
      float rough=texture2D(grain,planeUV/2.8).r;
      vec3 paint=picture*(.93+.39*rough)*vec3(1.06,1.01,.97);
      paint*=1.+.72*(1.-smoothstep(.0,.28,shade));
      // A16/A18. The distant tower atlas already contains the bright
      // court return. Recover a less exposed albedo before relighting it.
      float tower=(1.-smoothstep(43.,45.,abs(photoCoord.x)))*smoothstep(-9.,8.,photoCoord.z);
      // Corner bays in the reference have baked shade. The live sky
      // probes still shade those bays after the distant wall takes over.
      float ax=abs(photoCoord.x);
      float corner=smoothstep(11.,13.,ax)*(1.-smoothstep(22.9,24.2,ax))*
        (1.-smoothstep(10.,12.,photoCoord.z))*(1.-smoothstep(15.,31.,photoCoord.y));
      vec3 clay=mix(vec3(.729,.68,.738),vec3(.627,.538,.578),smoothstep(18.,28.,photoCoord.z));
      paint*=mix(vec3(1.),clay*(1.+1.23*corner),tower);
      diffuseColor.rgb=paint+window*(sky/(sky+.55))*(.031+.14*pow(1.-abs(dot(eye,nPhoto)),3.));
    `,
    )
  } else if (key === 'academic-stone') {
    detail(
      mat,
      'academic-stone',
      { limestone: maps.render },
      faceUV +
        `
      // Dressed stone blocks in P19 and P33. Half-bond on the lintel,
      // single blocks on the four taller piers and narrow walkway posts.
      vec2 course=planeUV/vec2(.94,.462);
      if(nPhoto.y<.5)course.y-=.36;
      course.x+=.5*mod(floor(course.y),2.);
      vec2 local=fract(course)-.5;
      vec2 spacing=(.5-abs(local))*vec2(.94,.462);
      float gap=photoCoord.y<3.36?spacing.y:min(spacing.x,spacing.y);
      float joint=(1.-smoothstep(.002,.012+.5*length(fwidth(planeUV)),gap))/(1.+8.*length(fwidth(planeUV)));
      float block=fract(dot(floor(course),vec2(.117,.429)));
      float fleck=texture2D(limestone,planeUV/1.56).r;
      float stain=texture2D(limestone,planeUV*vec2(.36,.075)).g;
      vec3 rock=mix(diffuseColor.rgb,vec3(.70,.655,.548),.59*step(.38,diffuseColor.r));
      diffuseColor.rgb=rock*(.735+.49*fleck+.27*stain+.074*block)*(1.-.58*joint);
      diffuseColor.rgb*=.69+.31*smoothstep(.0,.68,photoCoord.y);
    `,
    )
  } else if (key === 'class-pavers') {
    detail(
      mat,
      'class-pavers',
      { walkTex: maps.paver, slabs: maps.slab, aggregate: maps.road },
      `
      vec2 p=photoCoord.xz;
      vec3 paver=texture2D(walkTex,p/2.67).rgb;
      vec3 stoneTile=texture2D(slabs,p/5.32).rgb;
      float dirt=texture2D(aggregate,p/8.1).r;
      float inner=step(90.1,abs(p.x))*step(75.,p.y)*step(p.y,110.);
      float driveway=step(66.,abs(p.x))*step(abs(p.x),85.8)*step(95.8,p.y)*step(p.y,103.15);
      vec3 redTile=paver*vec3(1.2,.647,.597);
      vec3 tiles=mix(stoneTile*diffuseColor.rgb*2.46,redTile,step(.06,diffuseColor.r-diffuseColor.g)*.8);
      tiles=mix(tiles,mix(redTile,stoneTile,.42),inner);
      diffuseColor.rgb=mix(tiles*(.72+1.4*dirt),texture2D(aggregate,p/5.7).rgb*.94,driveway);
    `,
    )
  } else if (key === 'stand-paint') {
    detail(
      mat,
      'stand-paint',
      { plaster: maps.render },
      faceUV +
        `
      vec3 paint=diffuseColor.rgb;
      float patina=texture2D(plaster,planeUV/2.6).g;
      float chalk=texture2D(plaster,planeUV*vec2(.44,.129)).g;
      float stain=.82+.18*smoothstep(.01,.53,photoCoord.y);
      diffuseColor.rgb=paint*(.78+.59*patina+.24*chalk)*stain;
      // The backlit west terraces catch light from the pale apron.
      if(photoCoord.x<33.)diffuseColor.rgb*=vec3(1.28,1.22,1.16);
    `,
    )
  } else if (stone) {
    detail(
      mat,
      'granite',
      { slabTex: maps.slab, grainTex: maps.render },
      `
      vec3 grain=texture2D(grainTex,photoCoord.xz/3.6).rgb;
      vec3 slab=texture2D(slabTex,photoCoord.xz/4.5).rgb;
      diffuseColor.rgb*=vec3(.79,.865,.87)*(.18+1.68*grain.g+slab.g);
    `,
    )
  } else if (terrain) {
    detail(
      mat,
      mesh.name,
      {
        roadTex: maps.road,
        paverTex: maps.paver,
        slabTex: maps.slab,
        grassTex: maps.grass,
        lawnMask: maps.lawn,
        soilTex: maps.soil,
      },
      paving(mesh.name === 'machang-ground'),
      mesh.name === 'campus-terrain',
    )
  } else if (key === 'roof' || key === 'brick' || key === 'stone') {
    mat.map?.dispose()
    mat.map = maps[key]
    const g = mesh.geometry
    if (key === 'roof') {
      if (!clay) roofUV(g)
      if (maps.main) mat.color.setRGB(2.28, 1.04, 1.94)
      else mat.color.setRGB(1.84, 1.32, 1.12)
      mat.normalMap = maps.tileNormal
      if (maps.main)
        detail(
          mat,
          'south-tiles',
          { roofSheet: maps.facades, libraryPhoto: maps.photo },
          `
        // Four separate slopes on A18. Stay clear of the white flashing
        // and retain physical tiles and their normals at close range.
        float u=abs(photoCoord.x), v=photoCoord.z;
        if(u>11.75 && u<41.1 && v>=-78.1 && v<=-51.9 && photoCoord.y>20.65 && photoCoord.y<24.7){
          // B05. Reproject the two tile pitches onto the corresponding
          // slopes. The near edge of the east slope falls outside the frame.
          bool outerSlope=u>29.;
          float s=clamp(abs(u-29.)/11.95,.055,.89);
          vec2 back=mix(vec2(85.,265.),outerSlope?vec2(10.,306.):vec2(244.,315.),s);
          vec2 front=mix(vec2(219.,410.),outerSlope?vec2(22.,516.):vec2(494.,439.),s);
          vec2 source=mix(back,front,clamp((-52.-v)/26.,.035,.965));
          vec3 dye=texture2D(libraryPhoto,vec2(source.x/1280.,1.-source.y/720.)).rgb;
          // Broad colour comes from the photograph. Fine-scale fluting,
          // contact shadows and the overlapping noses follow the mesh.
          float glaze=mix(.38,.67,smoothstep(12.,78.,length(vViewPosition)));
          vec3 terracotta=mix(vec3(.28,.058,.031),dye*vec3(.79,.56,.47),.57);
          diffuseColor.rgb=mix(diffuseColor.rgb,terracotta*vColor.rgb,glaze);
        } else if(u>23.45 && u<44.55 && photoCoord.y>23.3 && photoCoord.y<27.1 && v>-.1 && v<29.1){
          // A08. Project the photograph across the full west pitch.
          // Reuse its clay samples on the other three pitches. Reverse
          // alternate faces so the worn patches do not form a tiled grid.
          float s=clamp(abs(u-34.)/10.45,0.,1.);
          float along=photoCoord.x<0.?v/29.:1.-v/29.;
          vec3 tile=roofPhotograph(roofSheet,${roofPatch(atlas.wingClay)},vec2(along,s));
          float distanceMix=smoothstep(14.,65.,length(vViewPosition));
          vec3 dye=tile*vec3(.61,.62,.57);
          // Seat the contact line at the start of each physical course.
          float pitch=(10.45-abs(u-34.))*32./10.45;
          float row=fract(pitch);
          float line=1.-smoothstep(.015,.23+.39*fwidth(pitch),row);
          float resolvable=1.-smoothstep(.34,1.3,fwidth(pitch));
          float corrugation=cos(6.283185*v*3.9)*(1.-smoothstep(.11,.74,fwidth(v)*3.9));
          float kiln=fract(sin(floor(pitch)*17.4+floor(v*3.9)*3.113)*1534.68);
          float flute=(.96+.033*corrugation+.083*(kiln-.5)*resolvable)*(1.-.23*resolvable*line);
          flute*=.56+.44*abs(normalize(cross(dFdx(photoCoord),dFdy(photoCoord))).y);
          diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.81,.76,.63),dye,.63+.23*distanceMix)*flute;
        }
      `,
        )
    } else {
      const { position, normal, uv } = g.attributes
      const size = key === 'stone' ? (maps.main ? 4.4 : 0.86) : maps.main ? 1.54 : 1.17
      for (let i = 0; i < position.count; i++) {
        const x = Math.abs(normal.getX(i)) > 0.7 ? position.getZ(i) : position.getX(i)
        const y = !maps.main && Math.abs(normal.getY(i)) > 0.7 ? position.getZ(i) : position.getY(i)
        uv.setXY(i, x / size, y / size)
      }
      if (maps.main) mat.color.setRGB(1.38, 1.49, 1.64)
      else if (key === 'stone') detail(mat, 'ashlar', { mineral: maps.render }, faceUV + coursedStone)
      if (key === 'brick') {
        // Keep the local brick hue without multiplying two dark reds.
        if (maps.main) mat.color.setRGB(1.52, 0.93, 1.29)
        else mat.color.setRGB(1.68, 1.54, 1.143)
        const colors = g.attributes.color
        const c = new T.Color(),
          white = new T.Color(1, 1, 1)
        for (let i = 0; i < colors.count; i++) {
          c.fromBufferAttribute(colors, i)
          // The museum has light fired clay and grey brick piers, beside
          // the deeper red masonry in the clock court (M12/M13).
          if (!maps.main && c.b > 0.74 * c.r) c.setRGB(0.552, 0.73, 0.83)
          else if (!maps.main && c.r > 0.79) c.setRGB(1.637, 0.893, 0.899)
          else c.lerp(white, 0.71)
          colors.setXYZ(i, c.r, c.g, c.b)
        }
        mat.normalMap = maps.brickNormal
        if (!maps.main) detail(mat, 'heritage-brick', { mineral: maps.render }, faceUV + heritageBrick)
      }
    }
    mat.normalScale.setScalar(
      clay ? 0.255 : key === 'roof' && maps.main ? 0.74 : key === 'brick' && !maps.main ? 0.36 : 0.55,
    )
  } else if (key.startsWith('leaves:')) {
    mat.flatShading = false
    const normal = mesh.geometry.attributes.normal
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) normal.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i))
    detail(
      mat,
      maps.branchlets ? 'garden-canopy' : 'canopy',
      { crownTex: maps.crown, branchTex: maps.alpha, sprigTex: maps.branchlets ?? maps.ash },
      faceUV +
        `
      // B06, the strip of mature crowns between the two ponds. Mirrored
      // sampling stays inside the treetops, away from paths and lake water.
      vec2 coords=abs(fract(planeUV/6.65)*2.-1.);
      vec2 photoUV=vec2(831.+151.*coords.x,656.-168.*coords.y)/vec2(1280.,720.);
      vec3 cluster=texture2D(crownTex,photoUV,-.7).rgb;
      float leaflets=texture2D(branchTex,planeUV/1.1,-.65).g;
      float blossom=max(smoothstep(.12,.32,diffuseColor.r-diffuseColor.g),smoothstep(.24,.55,diffuseColor.r));
      float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      float openings=cluster.g*1.9+leaflets*.34;
      if(openings+rim*.67<.51 && blossom<.3) discard;
      vec3 species=vec3(.59,.53,1.1)+diffuseColor.rgb*vec3(5.1,2.1,4.);
      vec3 leaf=cluster*species*vec3(1.44,1.20,1.48)*(.59+leaflets*.56);
      float closeBush=(1.-smoothstep(19.,31.,length(vViewPosition)))*(1.-smoothstep(1.4,2.6,photoCoord.y));
      // Soft interior occlusion under the new shoots. Avoid highlighting
      // the former low-poly silhouette through small gaps in the canopy.
      ${maps.branchlets ? innerShoots('sprigTex', 'photoCoord') + 'vec3 bush=leaves+leaf*.095;' : `
      vec4 sprig=texture2D(sprigTex,fract(planeUV/.39),-.5);
      vec3 bush=mix(vec3(.015,.029,.008)+leaf*.21,sprig.rgb*.77,sprig.a);`}
      leaf=mix(leaf,bush,closeBush);
      diffuseColor.rgb=mix(leaf,diffuseColor.rgb*.83,blossom);
    `,
    )
  } else if (key.startsWith('post:')) {
    detail(
      mat,
      'bark',
      { barkTex: maps.bark, renderTex: maps.render },
      faceUV +
        `
      vec3 bark=texture2D(barkTex,planeUV/1.37).rgb;
      vec3 finishColor=texture2D(renderTex,planeUV/2.7).rgb;
      vec3 tint=diffuseColor.rgb;
      float wood=(1.-smoothstep(.15,.29,tint.g))*smoothstep(.013,.067,tint.r-tint.b);
      if(photoCoord.x < -147. && photoCoord.x > -172. && photoCoord.z > -48. && photoCoord.z < 3.) wood=0.;
      diffuseColor.rgb=mix(tint*(.5+finishColor.g*1.7),bark,wood);
    `,
    )
  } else if (courtTrim && mat instanceof T.MeshStandardMaterial) {
    detail(mat, 'heritage-trim', { renderTex: maps.render }, faceUV + heritageTrim)
    reliefPass(mat, { fineN: maps.trimNormal }, heritageTrimRelief)
    return
  } else if (
    mat.map?.userData.openings ||
    /^(bay:|balcony:|residence:|box:|solid$|panelRoof$|arch|ring|globe:)/.test(key)
  ) {
    // Window atlases sample brickN, while solid cladding uses fineN and
    // coarseN. Sharing a program can leave brickN on the 3D sky volume unit.
    const variant = mat.map?.userData.openings ? 'facade-openings' : 'facade'
    detail(mat, variant, { brickTex: maps.brick, renderTex: maps.render, crownTex: maps.crown }, facade)
  }
  if (!(mat instanceof T.MeshStandardMaterial)) return
  if (!maps.main && key === 'stone') {
    reliefPass(mat, { tooledN: maps.trimNormal }, limestoneRelief)
  } else if (clad) {
    const pole = key.startsWith('post:')
    const globe = key.startsWith('globe:')
    if (globe) mat.customProgramCacheKey = () => 'opal-globe'
    reliefPass(
      mat,
      { fineN: maps.trimNormal, coarseN: pole ? maps.barkNormal : maps.brickNormal },
      `
      if(abs(photoCoord.x)<41.2 && photoCoord.z < -47.7 && photoCoord.z> -78.5 && abs(photoCoord.y-5.)<.15){
        float bleed=texture2D(renderTex,planeUV*vec2(1.28,.16)).g;
        float dust=texture2D(renderTex,planeUV/.48).r;
        float cut=abs(fract(planeUV.x/1.28)-.5)*1.28;
        float joinery=(1.-smoothstep(.002,.008+fwidth(planeUV.x),cut))/(1.+16.*fwidth(planeUV.x));
        diffuseColor.rgb*=vec3(.88,.81,.76)*(.57+.79*bleed+.46*dust)*(1.-.42*joinery);
      }
      float coarse=${globe ? '0.' : pole ? 'wood' : 'redWall'};
      vec2 grainN=texture2D(fineN,planeUV/2.3).xy*2.-1.;
      vec2 reliefN=texture2D(coarseN,planeUV/${pole ? '1.37' : '1.54'}).xy*2.-1.;
      vec2 slopeN=mix(grainN*.26,reliefN*.71,coarse);
      vec3 lift=nPhoto.y>.66?vec3(slopeN.x,0.,slopeN.y):(nPhoto.x>nPhoto.z?vec3(0.,slopeN.y,slopeN.x):vec3(slopeN,0.));
      normal=normalize(normal+mat3(viewMatrix)*lift);
      float glossPaint=1.-smoothstep(.06,.26,tint.g);
      roughnessFactor=clamp(mix(.64-.27*glossPaint,.82,coarse)+.25*grainN.g,.31,.95);
      metalnessFactor=.29*glossPaint*(1.-coarse);
      ${
        globe
          ? `
        float opal=smoothstep(.49,.79,tint.g);
        diffuseColor.rgb=mix(tint,vec3(.68,.641,.525),opal);
        roughnessFactor=mix(.39,.26,opal)+grainN.g*.068;
        metalnessFactor=.68*(1.-opal);
        totalEmissiveRadiance+=vec3(.093,.069,.031)*opal;
      `
          : ''
      }
    `,
    )
    if (mesh.geometry.hasAttribute('dryPaving')) finishPavingBatch(mat)
  } else if (key === 'academic-stone') {
    reliefPass(
      mat,
      { coatN: maps.trimNormal },
      `
      vec2 d=(texture2D(coatN,planeUV/1.56).xy*2.-1.)*.21;
      d.y+=sign(local.y)*joint*.36*step(spacing.y,gap);
      if(photoCoord.y>3.36)d.x+=sign(local.x)*joint*.36*step(spacing.x,gap);
      vec3 relief=nPhoto.y>.66?vec3(d.x,0.,d.y):(nPhoto.x>nPhoto.z?vec3(0.,d.y,d.x):vec3(d,0.));
      normal=normalize(normal+mat3(viewMatrix)*relief);
      roughnessFactor=clamp(.54+.41*fleck+.17*joint,.55,.91);
    `,
    )
  } else if (key === 'class-pavers') {
    reliefPass(
      mat,
      { walkN: maps.pavingNormal, tarN: maps.roadNormal },
      `
      vec2 bump=mix(texture2D(walkN,p/2.67).xy,texture2D(tarN,p/5.7).xy,driveway)*2.-1.;
      normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*.52);
    `,
    )
  } else if (key === 'stand-paint') {
    reliefPass(
      mat,
      { paintN: maps.trimNormal },
      `
      vec2 bump=texture2D(paintN,planeUV/1.27).xy*2.-1.;
      vec3 delta=nPhoto.y>.66 ? vec3(bump.x,0.,bump.y) :
        (nPhoto.x>nPhoto.z ? vec3(0.,bump.y,bump.x) : vec3(bump,0.));
      normal=normalize(normal+.19*mat3(viewMatrix)*delta);
      roughnessFactor=clamp(.7+patina*.32,.71,.93);
    `,
    )
  } else if (key === 'rolled-roof') {
    reliefPass(
      mat,
      { paintN: maps.trimNormal },
      `
      // Recover the smooth normal of the elliptical section. The mesh
      // still provides a true silhouette and the ridges vary at tile scale.
      {
        bool libraryArc=photoCoord.z< -43.;
        vec3 worldN=normal*mat3(viewMatrix);
        vec3 outward=abs(worldN.x)>abs(worldN.z)?vec3(sign(photoCoord.x),0.,0.):vec3(0.,0.,sign(photoCoord.z-(libraryArc?-57.:.68)));
        vec3 arc=normalize(outward*((libraryArc?5.27:5.6)*cos(angle))+vec3(0.,2.6*sin(angle),0.));
        normal=normalize(mat3(viewMatrix)*arc);
      }
      vec2 emboss=texture2D(paintN,axis/3.).xy*2.-1.;
      float rib=fract(u*folds+.5)-.5;
      float edge=sign(rib)*joint*.42+.012*sin(u*251.327);
      vec3 tangent=normalize(dFdx(-vViewPosition)*dFdy(vMapUv.y)-dFdy(-vViewPosition)*dFdx(vMapUv.y));
      normal=normalize(normal+tangent*(edge+.095*emboss.x)+.035*emboss.y*cross(normal,tangent));
      roughnessFactor=clamp(.37+.45*grain,.35,.71);
    `,
    )
  } else if (terrain) {
    // UVs use metres in the XZ plane. The green channel of an OpenGL
    // normal map points in the direction of increasing V.
    reliefPass(
      mat,
      {
        asphaltN: maps.roadNormal,
        walkN: maps.pavingNormal,
        lawnN: maps.grassNormal,
        soilN: maps.soilNormal,
        asphaltArm: maps.roadArm,
      },
      `
      float grassArea=step(1.04*baseTone.r,baseTone.g)*step(1.22*baseTone.b,baseTone.g);
      float lane=1.-smoothstep(-.056,-.025,vergeDist);
      vec3 arm=mix(texture2D(asphaltArm,roadA).rgb,texture2D(asphaltArm,roadB).rgb,course);
      float paintWeight=smoothstep(.21,.65,baseTone.r);
      diffuseColor.rgb*=mix(1.,.55+.45*arm.r,lane);
      vec2 mineral=mix(texture2D(walkN,p/2.6).xy,texture2D(lawnN,p/4.2).xy,grassArea);
      ${maps.main ? `
      vec2 second=(texture2D(lawnN,cutUV).xy-.5)*turnB+.5;
      mineral=mix(mineral,second,cutMix*grassArea);
      ` : ''}
      vec2 normalA=(texture2D(asphaltN,roadA).xy*2.-1.)*turnA;
      vec2 normalB=(texture2D(asphaltN,roadB).xy*2.-1.)*turnB;
      // Stretcher-bond walks have their own bevels, independent of the tiled scan.
      vec2 bump=mix((mineral*2.-1.)*(1.-customJoint),mix(normalA,normalB,course),lane);
      bump*=mix(.56,.82,lane)*(1.-.78*paintWeight*lane);
      bump=bump*(1.-.82*apronIron)+apronSlope;
      bump=mix(bump,(texture2D(soilN,soilCoord).xy*2.-1.)*.73,soilWeight);
      ${
        maps.main
          ? `
        // Wear changes the colour and the spread of a broad highlight.
        // Neither a wheel track nor road paint is a film of water.
        vec2 shift=vec2(p.x+.38*p.y,p.y-.38*p.x);
        float grainW=texture2D(slabTex,shift/13.9).g;
        float mottle=texture2D(roadTex,shift/21.7).r;
        float worn=smoothstep(.08,.32,grainW*.72+mottle*.95);
        float contact=max(fieldData.b,fieldData.a);
        float tyre=1.-smoothstep(.24,.62,abs(abs(vergeDist+1.66)-.83));
        float jointW=clamp(length(apronSlope)*2.48,0.,1.);
        float path=.94-.055*worn+.04*jointW;
        float asphalt=.92+.12*(arm.g-.6)-.035*tyre-.025*paintWeight;
        float dry=clamp(mix(path,asphalt,lane)+.025*contact,.81,.98);
        float organic=max(grassArea,soilWeight);
        roughnessFactor=mix(dry,mix(.79,.89,soilWeight),organic);
        float groundSpecular=mix(mix(${dryStone.specularIntensity},.19,lane),1.,organic);
        // Mirror only the U component of the aggregate normal, then rotate back to XZ.
        vec2 chips=texture2D(asphaltN,chipsUV).xy*2.-1.;
        chips.x*=sign(mirrorChips);
        chips=chips*turnB;
        float closeGrain=1.-smoothstep(.012,.055,length(fwidth(p)));
        float asphaltMask=lane*(1.-apronIron)*(1.-paintWeight*.84);
        bump+=asphaltMask*(.64*chips*closeGrain);
        float fineTar=texture2D(roadTex,chipsUV).g;
        diffuseColor.rgb*=1.+asphaltMask*closeGrain*clamp((fineTar-.096)*1.09,-.1,.15);
        ${courtRelief}
        groundSpecular=mix(groundSpecular,1.,max(apronIron,litterMask));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.59,.55,.51),contact);
        diffuseColor.rgb*=1.-(.11+.09*lane)*(worn-.28)*(1.-grassArea);
      `
          : `
        roughnessFactor=mix(.79,mix(clamp(arm.g,.45,.94),.55,paintWeight),lane);
        roughnessFactor=mix(roughnessFactor,.89,soilWeight);
      `
      }
      // Cast iron lids and slotted gutters share the terrain draw.
      roughnessFactor=mix(roughnessFactor,.43,apronIron);
      roughnessFactor=mix(roughnessFactor,.87,litterMask);
      normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*(1.-.8*litterMask));
    `,
      maps.main ? 'groundSpecular' : undefined,
    )
  } else if (stone) {
    const roughness = pavingSlab
      ? 'clamp(roughnessFactor+.14*(grain.g-.3),.84,.97)'
      : maps.main
        ? 'clamp(.58-grain.g*.48,.27,.66)'
        : 'clamp(.72-grain.g*.28,.52,.76)'
    reliefPass(
      mat,
      { walkN: maps.pavingNormal },
      `
      vec2 bump=texture2D(walkN,photoCoord.xz/4.5).xy*2.-1.;
      normal=normalize(normal+.35*mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
      roughnessFactor=${roughness};
    `,
    )
  } else if (photo || old.map?.userData.openings) {
    reliefPass(
      mat,
      { brickN: maps.brickNormal },
      `
      float glazing=${photo ? 'window' : '0.'};
      float wall=smoothstep(.012,.12,diffuseColor.r-diffuseColor.g);
      vec2 bump=(texture2D(brickN,planeUV/1.54).xy*2.-1.)*(.13+.52*wall)*(1.-glazing);
      vec3 tangent=nPhoto.x>nPhoto.z?vec3(0.,0.,1.):vec3(1.,0.,0.);
      normal=normalize(normal+mat3(viewMatrix)*(tangent*bump.x+vec3(0.,bump.y,0.)));
      roughnessFactor=mix(.83,.23,glazing);
    `,
    )
  }
}

function reliefPass(mat: T.MeshStandardMaterial, maps: Maps, code: string, specular?: string) {
  const prior = mat.onBeforeCompile
  mat.onBeforeCompile = (shader, renderer) => {
    prior.call(mat, shader, renderer)
    for (const [key, texture] of Object.entries(maps)) {
      shader.uniforms[key] = { value: texture }
      shader.fragmentShader = 'uniform sampler2D ' + key + ';\n' + shader.fragmentShader
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n' + code,
    )
    if (specular) shader.fragmentShader = mixedSpecular(shader.fragmentShader, specular)
  }
}
