import * as T from 'three'
import { windGLSL, type Wind } from '../vegetation/wind'
import type { Model } from './model'

// Keep the small leaves and the opaque texel used by the hedge lining.
// Broader pairs of leaves on the outer shoots share the tree silhouettes.
// One atlas keeps the same cutout in the sun, the lake and the main view.
function shrubSheet(underneath: T.Texture, shoots: T.Texture) {
  const canvas = document.createElement('canvas')
  const base = underneath.image as HTMLCanvasElement
  const tips = shoots.image as HTMLCanvasElement
  const w = base.width,
    half = base.height / 2
  canvas.width = w
  canvas.height = base.height
  const c = canvas.getContext('2d')!
  c.drawImage(base, 0, half, w, half, 0, half, w, half)
  c.drawImage(tips, 0, 0, tips.width, tips.height / 2, 0, 0, w, half)
  const sheet = new T.CanvasTexture(canvas)
  sheet.wrapS = T.RepeatWrapping
  sheet.anisotropy = 4
  return sheet
}

const varyings = `
  varying vec4 vShoot;
  varying vec3 vShrubSun;
`

const bend = `
  #include <begin_vertex>
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  mat3 axes=mat3(instanceMatrix);
  vec3 scale2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
  float height=smoothstep(-.86,1.07,position.y);
  float sprig=step(.5,uv.y);
  float tip=sprig*clamp((uv.y-.506)/.49,0.,1.);
  vec2 site=p.xz+vec2(.13,-.29)*p.y;
  vec4 patchColour=textureLod(uFlowMap,site*.175,0.);
  float age=.82*patchColour.g+.38*patchColour.a-.10;
  float phase=dot(p,vec3(4.31,3.17,2.4))+6.0*patchColour.r;
  float close=1.-smoothstep(24.,55.,distance(cameraPosition,p));
  // Vary the resting pose in world space, even in a long planted row.
  transformed+=tip*.18*vec3(patchColour.g-.5,patchColour.a-.5,patchColour.r-.5);
  float crest=0.;
  // The lining has constant UVs at the solid centre of the atlas.
  // Keep it fixed at the seams when two neighbouring shoots bend apart.
  bool lining=all(equal(uv,vec2(.5,.25)));
  if(lining){
    // Keep the solid UV for depth and shadow passes. Where wind parts
    // the sprigs, the colour pass still sees a layer of shaded leaves.
    vMapUv=vec2(dot(p,vec3(.23,.09,-.17)),.25+dot(position,vec3(.047,.098,.061)));
  }else if(close>0.&&height>.001){
    vec3 gust=gustAt(p.xz);
    float pulse=sin(phase*.33+uClock*2.71);
    float flutter=sin(phase+uClock*5.4+2.7*gust.z);
    float wave=.035*pulse+.154*(gust.x-.26);
    float spring=(.26+.74*height)*height;
    float tremor=uFlutter*tip*(.31+.69*gust.x);
    vec3 drift=vec3(wave,-abs(wave)*.24,wave*(gust.y-.28));
    drift+=tremor*vec3(.085*flutter,.074*cos(phase+uClock*4.6),.077*pulse);
    vec2 offset=p.xz-uFoot.xy;
    float touch=(1.-smoothstep(.09,uFoot.z+.16,length(offset)))*(1.-smoothstep(1.12,1.84,p.y));
    drift.xz+=offset*touch*(.42+.31*tip);
    drift.y-=.29*touch;
    vec3 worldShift=drift*(uWind*close*spring*min(.61,sqrt(scale2.y)));
    transformed+=(worldShift*axes)/max(scale2,vec3(.0001));
    crest=close*(gust.x-.35)*(.7+.3*flutter);
  }
  vShoot=vec4(height,age,lining?-1.:tip,.7*crest+.55*(patchColour.b-.5)+.11*sprig);
  vShrubSun=mat3(viewMatrix)*uSun;
`

const colour = `
  float height=vShoot.x, tip=max(0.,vShoot.z);
  float warmth=vShoot.y-.5;
  float nl=dot(normal,vShrubSun);
  float key=min(1.,reflectedLight.directDiffuse.g/max(.01,diffuseColor.g));
  float brush=sampledDiffuseColor.g-.783;
  if(vShoot.z<0.)brush-=.21*(1.-sampledDiffuseColor.a);
  float level=.156+.29*height+.17*nl+.18*key+.23*warmth+.122*tip+.10*vShoot.w+.26*brush;
  level+=.126*(vColor.g-.61);
  vec3 dark=vec3(.014,.066,.039), mid=vec3(.065,.248,.073);
  vec3 fresh=vec3(.188,.389,.09), lime=vec3(.423,.59,.135);
  vec3 tint=mix(dark,mid,smoothstep(.09,.49,level));
  tint=mix(tint,fresh,smoothstep(.43,.714,level));
  tint=mix(tint,lime,smoothstep(.653,.96,level));
  tint*=vec3(1.+warmth*.70,1.,1.-warmth*.63);
  tint*=(.71+.30*height+.84*brush+.15*tip)*(.64+.58*vColor.g);
  vec3 eye=normalize(vViewPosition);
  float glow=pow(max(0.,dot(-eye,vShrubSun)),2.)*pow(1.-abs(clamp(dot(eye,normal),-1.,1.)),1.6);
  tint+=vec3(.72,.55,.108)*glow*(.05+.39*height+.19*tip);
  tint=mix(tint,vec3(.83,.366,.043)*(.24+.92*level)*(.9+.54*brush),uAutumn*smoothstep(.28,.89,vShoot.y)*(.25+.62*height));
  outgoingLight=tint;
  #include <opaque_fragment>
`

export function windShrubs(world: Model, wind: Wind, shoots: T.Texture) {
  const atlas = shrubSheet(world.grove!.atlas, shoots)
  const autumn = { value: world.daylight ? 0 : 1 }
  const seen = new Set<T.Material>()
  for (const mesh of world.scene.children) {
    if (!(mesh instanceof T.InstancedMesh) || !/^grove-(shrub|hedge|vine)-leaves$/.test(mesh.name)) continue
    const material = mesh.material as T.MeshLambertMaterial
    if (seen.has(material)) continue
    seen.add(material)
    const hedge = mesh.name === 'grove-hedge-leaves'
    material.map = atlas
    const patch = material.onBeforeCompile
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + ':wind-shrub:' + hedge
    material.onBeforeCompile = (shader, renderer) => {
      patch.call(material, shader, renderer)
      Object.assign(shader.uniforms, wind.uniforms)
      if (!hedge) {
        // Transfer the dome normal, leaving just enough of each shoulder
        // to read as a separate tuft. Both faces share that light field.
        shader.vertexShader = shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `
          #include <beginnormal_vertex>
          vec3 dome=vec3(position.x,.86*(position.y+.26),position.z);
          objectNormal=normalize(objectNormal+.94*dome);
        `,
        )
      }
      shader.vertexShader =
        windGLSL +
        varyings +
        'uniform sampler2D uFlowMap;uniform vec3 uFoot;uniform float uFlutter;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', bend)
      shader.uniforms.uAutumn = autumn
      shader.fragmentShader =
        varyings +
        'uniform float uAutumn;\n' +
        shader.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\nif(vShoot.z<0.)diffuseColor.a=1.;')
          .replace('#include <opaque_fragment>', colour)
    }
  }
}
