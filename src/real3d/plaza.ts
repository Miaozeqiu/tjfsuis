import * as T from 'three'
import { jetsPlan } from '../campus/binhaiPlan'
import type { Model } from '../binhai3d/model'
import { floorHeight, squareLevel } from '../binhai3d/roads'
import { dryStone } from './groundFinish'

// A13/A17 and the side view in 5831-2 show continuous paving between the
// nozzle field and the coloured borders. One skin includes the perimeter
// transition to the street. No hidden raised plate below the sprinkler rims.
function pavingGeometry() {
  const p: number[] = [],
    index: number[] = []
  function axis(a: number, b: number) {
    const n = Math.ceil((b - a) / 0.45)
    return [a, ...Array.from({ length: n + 1 }, (_, i) => a + 0.7 + ((b - a - 1.4) * i) / n), b]
  }
  const xs = axis(-33, 33),
    zs = axis(35.5, 87.6)
  for (const z of zs)
    for (const x of xs) {
      const v = p.length / 3
      p.push(x, floorHeight(x, z, true), z)
      if (x !== xs[0] && z !== zs[0]) {
        const a = v - xs.length
        index.push(a - 1, v - 1, a, v - 1, v, a)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// In the ground plane recovered from A15–A18 the two wings span 88.
// The dark outer frame spans 30.8 by 24 on that scale. Keep the illustrated
// fountain independent, and share one grid between steel rims and panel cuts.
const rows = jetsPlan.rows
const centreZ = 52.5
const pitchX = 1.52
const pitchZ = 1.03
export const squareInlays = { centreZ, pitchX, pitchZ, rows, outerX: 15.4, outerZ: 12, motifZ: 75.9 }

function fountainCollars(m: Model) {
  // One instanced draw for the recessed stainless collars and raised lips.
  const rim = new T.LatheGeometry(
    [
      new T.Vector2(0.115, 0),
      new T.Vector2(0.103, 0.008),
      new T.Vector2(0.065, 0.009),
      new T.Vector2(0.054, 0.021),
      new T.Vector2(0.036, 0.018),
      new T.Vector2(0.03, 0),
    ],
    16,
  )
  const jetsMetal = new T.InstancedMesh(
    rim,
    new T.MeshStandardMaterial({
      color: 0xb4b6b2,
      metalness: 0.78,
      roughness: 0.32,
    }),
    rows * rows,
  )
  const middle = (rows - 1) / 2
  const tr = new T.Matrix4()
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < rows; j++)
      jetsMetal.setMatrixAt(
        i * rows + j,
        tr.makeTranslation((i - middle) * pitchX, squareLevel, centreZ + (j - middle) * pitchZ),
      )
  jetsMetal.name = 'fountain-collars'
  jetsMetal.receiveShadow = true
  m.scene.add(jetsMetal)
}

const paving = `
  vec2 pitch=vec2(${pitchX},${pitchZ});
  vec2 p=photoCoord.xz-vec2(0.,${centreZ});
  vec2 footprint=max(fwidth(p),vec2(.0001));
  vec2 a=abs(p);
  float feather=clamp(.48*max(footprint.x,footprint.y),.001,.29);
  vec2 edges=a-pitch*${(rows / 2).toFixed(1)};
  float field=1.-smoothstep(-feather,feather,max(edges.x,edges.y));
  vec2 panel=mod(p+pitch*.5,pitch)-pitch*.5;
  float distNozzle=length(panel);
  vec2 drain=abs(panel)-pitch*.5+.054;
  // Centre lines from the charcoal and rose inlays, not from their outer margins.
  float edge1=abs(max(a.x-10.26,a.y-7.12))-.155;
  float edge2=abs(max(a.x-12.64,a.y-9.16))-.388;
  float inlayBorder=max(a.x-${squareInlays.outerX},a.y-${squareInlays.outerZ.toFixed(1)});
  float edge3=abs(inlayBorder)-.44;
  float edge4=abs(max(a.x-24.96,a.y-16.0))-.465;
  float charcoal=1.-smoothstep(-feather,feather,min(edge1,edge3));
  float rose=1.-smoothstep(-feather,feather,min(edge2,edge4));
  vec3 grey=mix(vec3(.397,.444,.445),vec3(.485,.463,.418),
    1.-smoothstep(-feather,feather,inlayBorder));
  vec3 pink=vec3(.289,.162,.159);
  vec3 graphite=vec3(.053,.065,.072);
  vec3 colour=mix(mix(grey,graphite,charcoal),pink,rose);
  // The red walkway between the wing doors meets the north inlay.
  float northWalk=smoothstep(15.91-feather,15.91+feather,-p.y);
  colour=mix(colour,vec3(.307,.121,.105),northWalk*(1.-rose));
  // A17. Seven interlocking diamonds in three staggered rows, with small
  // dark keys at the points. The cross stripe meets the two side diamonds.
  vec2 south=photoCoord.xz-vec2(0.,${squareInlays.motifZ});
  vec2 turn=vec2(south.x+south.y,south.y-south.x)*.70710678;
  vec2 inset=abs(turn);
  float diamond=max(max(inset.x,inset.y)-3.18,abs(south.y)-1.5-abs(south.x));
  float motif=1.-smoothstep(-feather,feather,diamond);
  vec2 jointAt=abs(mod(turn,2.12)-1.06);
  float lineEdge=min(abs(diamond),min(jointAt.x,jointAt.y))-.135;
  float stripe=abs(south.y+.96)-.47;
  colour=mix(colour,pink,1.-smoothstep(-feather,feather,stripe));
  vec3 insert=mix(vec3(.441,.432,.401),pink,1.-smoothstep(-feather,feather,lineEdge));
  insert=mix(insert,graphite,1.-smoothstep(.173-feather,.173+feather,max(jointAt.x,jointAt.y)));
  colour=mix(colour,insert,motif);
  float crossing=abs(south.y+4.98);
  colour=mix(colour,vec3(.64,.654,.589),1.-smoothstep(.17-feather,.17+feather,crossing));
  colour=mix(colour,graphite,1.-smoothstep(.047-feather,.047+feather,abs(crossing-.222)));
  // Cut slabs, with smaller infill pieces at the diagonal.
  vec2 q=mix(p,turn,step(.5,motif));
  float size=mix(.8,.66,step(.5,motif));
  vec2 cell=floor(q/size);
  vec2 offset=mod(q,size)-size*.5;
  vec2 joint=size*.5-abs(offset);
  vec2 aa=mix(footprint,(footprint.xx+footprint.yy)*.7071,motif);
  float frame=abs(max(drain.x,drain.y));
  float frameCut=1.-smoothstep(.006,.011+feather,frame);
  vec2 bevel=(1.-smoothstep(vec2(.001),.009+.55*aa,joint))/(1.+aa*72.);
  vec2 line=(1.-smoothstep(vec2(.0016),.003+aa*.52,joint))/(1.+aa*115.);
  float grout=max(line.x,line.y);
  float mineral=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
  float seed=fract(dot(cell,vec2(.4163,.7129)));
  vec2 uvStone=photoCoord.xz*.49+vec2(mineral,seed);
  vec3 cutStone=textureGrad(granite,uvStone,dFdx(p)*.49,dFdy(p)*.49).rgb;
  float grit=texture2D(granite,p*2.51).g;
  // Fresh replacement pieces interrupt the worn runs between the entrance
  // and the paths beside the jets. Keep deposition in world space across slabs.
  float washed=texture2D(granite,mat2(.77,.64,-.64,.77)*p*.067).g;
  float wash=clamp(.47+1.87*(washed-.275)+.64*(grit-.27),0.,1.);
  float path=1.-smoothstep(.38,3.35,min(abs(a.x-14.),abs(a.y-10.5)));
  float gritBand=1.-smoothstep(.0,.026+feather,min(joint.x,joint.y));
  float dust=gritBand/(1.+feather*31.)*(.083+.296*wash);
  float variation=.854+.167*mineral+.061*seed+.04*smoothstep(.95,1.,mineral);
  variation*=.88+.184*wash+.05*path;
  float stone=clamp(.68+.79*cutStone.g+.38*grit,.68,1.42);
  float micro=(fract(52.982*fract(dot(floor(p*492.),vec2(.06711,.00584))))-.5);
  stone+=.19*micro*(1.-smoothstep(.001,.005,feather));
  vec3 panelColour=vec3(.437,.439,.403)*(1.-.46*frameCut/(1.+feather*26.));
  float nozzle=1.-smoothstep(.084,.117+feather,distNozzle);
  panelColour*=1.-.85*nozzle/(1.+feather*2.);
  colour=mix(colour,panelColour,field);
  // Runoff follows the drain frame. The dark joint, mineral rim
  // and damp footprint have distinct scales and disappear below a pixel.
  float runoff=field*(1.-smoothstep(.014,.145+.09*wash,frame))*(.19+.81*wash);
  float ring=field*(1.-smoothstep(.008,.036+feather,abs(distNozzle-.136-.022*wash)));
  float wet=field*(1.-smoothstep(.088,.18+.28*wash,distNozzle))*(.3+.7*wash);
  float damp=(runoff*.19+wet*.33)/(1.+feather*3.);
  colour*=mix(vec3(.805,.893,.91),vec3(.968,.982,.963),wash);
  colour=mix(colour,vec3(.29,.239,.177),.26*dust);
  colour+=vec3(.067,.059,.048)*ring/(1.+feather*22.);
  diffuseColor.rgb=colour*variation*stone*(1.-.57*grout)*(1.-dust)*(1.-damp);
  vec2 slope=sign(offset)*bevel;
  slope=mix(slope,vec2(slope.x-slope.y,slope.x+slope.y)*.70710678,motif);
`

// The permanent arbours at x = ±31.25 have open sides. Account for the
// overhead vines only where the offline light atlas doesn't cover them.
const arbourShade = `
  #include <aomap_fragment>
  float across=abs(abs(photoCoord.x)-31.25);
  if(across<5.7){
    float arbor=(1.-smoothstep(.35,5.7,across))*(1.-smoothstep(18.,22.8,abs(photoCoord.z-61.)));
    float post=42.+4.22*clamp(floor((photoCoord.z-42.)/4.22+.5),0.,9.);
    float column=length(max(abs(vec2(across-1.41,photoCoord.z-post))-.16,0.));
    float contact=1.-.72*exp(-column*6.5);
    float shade=1.-.57*arbor;
    #ifdef CAMPUS_SURFACE_ATLAS
      shade=mix(shade,1.,surfaceLight.a);
    #endif
    reflectedLight.indirectDiffuse*=shade*contact;
    reflectedLight.indirectSpecular*=shade*shade*contact;
    reflectedLight.directDiffuse*=contact;
    reflectedLight.directSpecular*=contact;
  }
`

export function plazaPaving(m: Model, maps: Record<string, T.Texture>) {
  // A flamed finish scatters low sunlight. Control the grazing Fresnel
  // reflection separately from the diffuse sky lighting on the stone.
  const stone = new T.MeshPhysicalMaterial({
    ...dryStone,
    envMapIntensity: 0.64,
  })
  stone.customProgramCacheKey = () => 'yuexin-granite'
  stone.onBeforeCompile = (shader) => {
    shader.uniforms.granite = { value: maps.render }
    shader.uniforms.stoneNormal = { value: maps.trimNormal }
    shader.vertexShader =
      'varying vec3 photoCoord;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n photoCoord=position;')
    shader.fragmentShader =
      'uniform sampler2D granite,stoneNormal; varying vec3 photoCoord;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', paving)
        .replace('#include <aomap_fragment>', arbourShade)
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec2 chips=textureGrad(stoneNormal,uvStone,dFdx(p)*.49,dFdy(p)*.49).xy*2.-1.;
        vec2 delta=chips*.29+slope*.44;
        normal=normalize(normal+mat3(viewMatrix)*vec3(delta.x,0.,delta.y));
        // All inlays have the same finish. Keep even the smoothest slab
        // above the glossy reflection pass cutoff.
        roughnessFactor=clamp(roughnessFactor+.045*grout+.035*(seed-.5)+.085*(grit-.27)-.21*damp-.03*path,.805,.98);
      `,
        )
  }
  const plane = new T.Mesh(pavingGeometry(), stone)
  plane.name = 'yuexin-paving'
  plane.userData.surface = 'squarePavers'
  plane.receiveShadow = true
  m.scene.add(plane)
  fountainCollars(m)
}
