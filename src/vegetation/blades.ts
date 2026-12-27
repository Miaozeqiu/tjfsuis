import * as T from 'three'
import type { Wind } from './wind'
import { grassWindGLSL } from './grassWind'

const vertexShader = `
#include <common>
#include <shadowmap_pars_vertex>
#include <fog_pars_vertex>
${grassWindGLSL}
uniform float uShine, uVariety, uReach, uDrawDistance, uWidth, uAutumn, uCampus;
uniform vec3 uFoot;
attribute vec4 root;
attribute vec4 form;
attribute vec4 habit;
varying vec3 vGrass;

// Kajiya–Kay: projected light and eye directions around the blade tangent.
// Two lobes represent direct sunlight and the broader response to the sky.
float fibre(vec3 T, vec3 V, vec3 L, float exponent){
  float l=dot(T,L),v=dot(T,V);
  float cosine=sqrt(max(0.,(1.-l*l)*(1.-v*v)))-l*v;
  return pow(clamp(cosine,0.,1.),exponent);
}
void main(){
  vec3 foot=root.xyz;
  float t=position.y, side=position.x;
  vec3 eye=cameraPosition-foot;
  float dist=length(eye);
  float level=dist/uReach*(1.+(habit.y-.5)*.088);
  float fade=1.-smoothstep(.72,1.,dist*(1.+.05*habit.y)/uDrawDistance);
  // The base population survives at long range. Additional strata taper
  // away before the CPU stops submitting them, so roots never reshuffle.
  float density=mix(1.,1.-smoothstep(.386,.596,level),step(.5,habit.w));
  density*=mix(1.,1.-smoothstep(.175,.293,level),step(1.5,habit.w));
  if (density*fade<.018) {gl_Position=vec4(2.,2.,2.,1.);return;}
  Meadow m=grassAt(foot.xz);
  // Relative length, width, flexibility and arc of five kinds of growth.
  float family=habit.x*uVariety;
  vec4 trait=vec4(1.,1.,1.,1.);
  float wild=0.,straw=0.;
  if (family>.973){trait=vec4(1.29,.542,.53,.67);straw=1.;}
  else if(family>.89){trait=vec4(.96,.81,1.05,1.15);wild=1.;}
  else if(family>.706){trait=vec4(1.22,.84,1.19,1.13);}
  else if(family>.543){trait=vec4(.685,1.18,.85,.8);}
  // Use the last interval for a short, tapered head on taller stalks.
  t+=straw*.126*t*t*t*abs(side);
  vec3 shape=mix(vec3(.5),form.xyz,uVariety);
  float soft=trait.z*(.88+.25*shape.z);
  float length0=root.w*trait.x*(.82+.4*shape.x)*m.growth;
  float width=uWidth*trait.y*(.81+.39*shape.y)*mix(1.,.56+.44*smoothstep(.04,.3,root.w),uCampus);
  // Preserve screen coverage as the two extra strata thin out. In the
  // distance a wider lower blade stands for several neighbouring shoots.
  width*=1.+.56*smoothstep(.175,.313,level)+1.26*smoothstep(.39,.619,level);

  // A gust loads the base, folds the middle, then releases the tip. Use
  // the integral of a quadratic tangent field for the curved centre line.
  float flutter=uWind*(.023+.04*m.bend)*sin(25.*habit.z+uClock*(3.4+2.2*shape.z)+.56*foot.x);
  vec2 offset=foot.xz-uFoot.xy;
  float push=(1.-smoothstep(.06,max(.09,uFoot.z),length(offset)))*step(.01,uFoot.z);
  float angle=m.lay+(form.w-.5)*mix(.63,4.56,wild)*uVariety;
  float lift=.09+.122*shape.x;
  float load=soft*m.bend;
  float follow=soft*m.lag;
  float t0=lift+.16*load+.76*push;
  float t1=clamp((.295+.39*shape.z)*trait.w+.79*load+1.02*push,.08,1.7);
  float t2=clamp((.57+.54*shape.z)*trait.w+1.238*follow+.62*straw+flutter+1.12*push,.18,2.15);
  vec2 dir=vec2(cos(angle),sin(angle));
  dir=normalize(dir*(1.-push)+push*1.84*offset/(length(offset)+.01)+.0001);
  vec2 crossDir=vec2(-dir.y,dir.x);
  vec2 baseDir=normalize(dir+crossDir*(shape.z-.5)*.28);
  vec2 tipDir=normalize(dir+crossDir*((habit.z-.5)*.56+m.drift*.95+flutter));
  vec3 start=vec3(baseDir.x*sin(t0),cos(t0),baseDir.y*sin(t0));
  vec3 middle=vec3(dir.x*sin(t1),cos(t1),dir.y*sin(t1));
  vec3 end=vec3(tipDir.x*sin(t2),cos(t2),tipDir.y*sin(t2));
  vec3 k1=middle-start, k2=end-2.*middle+start;
  vec3 tangent=normalize(start+t*(2.*k1+t*k2));
  vec3 spine=t*(start+t*(k1+t*k2/3.));
  vec3 view=normalize(eye);
  // A fine cross section perpendicular to the projected curve. This keeps
  // a stalk from flipping its broad side at grazing angles.
  vec3 rail=normalize(cross(tangent,view)+vec3(.0001));
  float taper=mix(.96-.31*t-.65*pow(t,4.),.56+1.48*smoothstep(.74,.91,t),straw);
  float size=fade*density;
  vec3 p=foot+spine*(length0*mix(.70,1.,density)*fade)+rail*(width*taper*side*size);
  p.y-=.009;

  vec4 worldPosition=vec4(p,1.);
  vec4 mvPosition=viewMatrix*worldPosition;
  gl_Position=projectionMatrix*mvPosition;
  vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);
  #include <shadowmap_vertex>
  #include <fog_vertex>

  float sunAlong=dot(tangent,uSun);
  float light=sqrt(max(0.,1.-sunAlong*sunAlong));
  float gloss=fibre(tangent,view,uSun,32.);
  float sheen=fibre(tangent,view,normalize(vec3(-.62,.59,-.46)),11.);
  float r=clamp(m.crest+.119*(light-.72)+.03*(shape.z-.5),0.,1.);
  vec3 base=meadowTint(r);
  base*=mix(.722,1.113,smoothstep(.04,.88,t))*(.955+.102*habit.y);
  float reflection=(.08+.92*t*t)*uShine;
  base+=reflection*(vec3(.087,.1,.044)*gloss+vec3(.031,.061,.064)*sheen)*(.18+.93*r);
  // Occasional tips catch a thin pale line in the moving highlights.
  float seed=straw*smoothstep(.858,.993,t)*(1.-smoothstep(.27,.62,level));
  base=mix(base,vec3(.632,.808,.33),seed*(.24+.411*habit.y));
  base=mix(base,vec3(.44,.347,.072)*(.64+.64*t+.29*r),uAutumn*.57);
  vGrass=mix(base,base*vec3(.87,.79,.9)+vec3(.046,.027,.029),uCampus);
}
`

const fragmentShader = `
#include <common>
#include <packing>
// A strand is typically narrower than the shadow filter. Keep one depth
// comparison per sample and let adjacent blades soften the penumbra.
#undef SHADOWMAP_TYPE_PCF
#undef SHADOWMAP_TYPE_PCF_SOFT
#include <shadowmap_pars_fragment>
#include <fog_pars_fragment>
uniform bool receiveShadow;
uniform float uCampus;
#include <shadowmask_pars_fragment>
varying vec3 vGrass;
void main(){
  // The campus post pass reads .2 as leaf coverage, softening
  // contact shadows between very thin, overlapping blades.
  gl_FragColor=vec4(vGrass * mix(vec3(.29,.43,.64),vec3(1.),getShadowMask()),mix(1.,.2,uCampus));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

// Seven intervals. The last two rails meet at one point, so a blade
// takes 15 vertices and 13 triangles rather than a stack of planes.
export function bladeStrip(segments: number) {
  const g = new T.InstancedBufferGeometry()
  const rail: number[] = [],
    tri: number[] = []
  for (let i = 0; i < segments; i++) {
    rail.push(-1, i / segments, 0, 1, i / segments, 0)
    const k = 2 * i
    tri.push(k, k + 1, k + 2)
    if (i + 1 < segments) tri.push(k + 1, k + 3, k + 2)
  }
  rail.push(0, 1, 0)
  g.setAttribute('position', new T.Float32BufferAttribute(rail, 3))
  g.setIndex(tri)
  return g
}

export function bladeMaterial(
  wind: Wind,
  reach: number,
  drawDistance: number,
  width: number,
  campus: boolean,
  autumn: boolean,
) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    lights: true,
    fog: true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ...wind.uniforms,
      uReach: { value: reach },
      uDrawDistance: { value: drawDistance },
      uWidth: { value: width },
      uAutumn: { value: +autumn },
      uCampus: { value: +campus },
    },
    vertexShader,
    fragmentShader,
  })
}
