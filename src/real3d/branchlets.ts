import * as T from 'three'
import { leafTag, markLeafDepth } from './treeShade'

// Padded envelopes of the four variants combined, measured at the tip,
// midrib and socket. The same cut is used for light and camera geometry.
export const shootOutline = [
  [0.63, 0.94, 0.81],
  [0.92, 1, 0.71],
  [0.83, 1, 0.89],
  [0.76, 1, 0.85],
]

// One quadrant row per species, four different growth patterns per tree.
// Both passes choose the same branch from its socket, never the camera.
export const branchUv = `
  float pattern=fract(twig.w*7. + dot(instanceMatrix[3].xz,vec2(.2137,.331)));
  vMapUv=(uv+vec2(floor(pattern*4.),floor(abs(span.w)-.5)))*.25;
`

const varyings = `
  varying vec4 leafAxis;
  varying vec4 shoot;
`

// One bilinear footprint for both occlusion and scattering through the
// foremost leaves. Filter transmittance, never depth: an adjacent patch of
// sky or a distant wall must not change the path length inside a crown.
export const canopyShadow = `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    #define LEAF_TRANSMISSION
    ${leafTag}
    float leafFlux=0.;
    float leafShadow(sampler2D atlas,vec2 size,float intensity,float bias,float radius,vec4 coord){
      vec3 p=coord.xyz/coord.w;
      vec2 edge=min(p.xy,1.-p.xy);
      float border=min(edge.x,edge.y);
      if(p.z>1. || border<0.)return 1.;
      #ifdef CROWN_PAGES
        float strength=campusWeight(coord);
        if(strength<=0.)return 1.;
      #else
        float strength=1.;
      #endif
      vec2 tap=p.xy*size-.5, f=fract(tap);
      vec2 px=1./size, base=(floor(tap)+.5)*px;
      vec4 a=texture2D(atlas,base), b=texture2D(atlas,base+vec2(px.x,0.));
      vec4 c=texture2D(atlas,base+vec2(0.,px.y)), d=texture2D(atlas,base+px);
      vec4 samples=vec4(unpackRGBAToDepth(a),unpackRGBAToDepth(b),unpackRGBAToDepth(c),unpackRGBAToDepth(d));
      vec4 foliage=vec4(isLeaf(a),isLeaf(b),isLeaf(c),isLeaf(d));
      vec4 weight=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
      vec4 path=(p.z+bias-samples)*canopySun.y;
      vec4 occluded=weight*smoothstep(-.008,.023,path);
      leafFlux=strength*dot(occluded*foliage,exp2(-1.63*max(path,vec4(0.))))*intensity*smoothstep(.01,.083,border);
      return 1.-dot(occluded,vec4(intensity));
    }
  #endif
`

// Translucent cuticle, backlighting and short-range shadow transmission
// shared by the folded outer leaves and the normal fields inside the crown.
export const bladeLighting = `
        #define LEAF_SURFACE
        #include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
          float nl=dot(blade,directLight.direction);
          float nv=dot(blade,geometryViewDir);
          float nearSide=smoothstep(-.19,.19,nv);
          float reflection=mix(max(0.,-nl),max(0.,nl),nearSide);
          float through=abs(nl)-reflection;
          float forward=pow(max(0.,-dot(geometryViewDir,directLight.direction)),5.);
          float thin=leaf*(.53+.89*pigment)*translucency;
          vec3 light=directLight.color*diffuseColor.rgb*RECIPROCAL_PI;
          vec3 filtered=mix(vec3(1.06,1.,.52),vec3(1.22,1.,.38),gold);
          float transmit=(.105+through*(.85+.96*forward)+.123*forward)*thin;
          reflectedLight.directDiffuse=light*(.074+.91*reflection+filtered*transmit);
          // Only short paths through the crown transmit sun. The depth
          // of a roof or a distant wall must not glow like a thin blade.
          #ifdef LEAF_TRANSMISSION
            reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*filtered*
               (.043+.055*through+.063*forward)*leafFlux*thin;
          #endif
          // GGX / Schlick cuticle. Only the face on the light's side can
          // reflect it. Widen the lobe as unresolved normals enter a mip.
          vec3 halfRay=geometryViewDir+directLight.direction;
          halfRay*=inversesqrt(max(1.e-4,dot(halfRay,halfRay)));
          float nh=saturate(abs(dot(blade,halfRay)));
          float vh=saturate(dot(geometryViewDir,halfRay));
          float rough=mix(cuticle,.81,distant);
          float a=rough*rough;
          float d=1.+(a*a-1.)*nh*nh;
          float distribution=RECIPROCAL_PI*a*a/(d*d);
          float visibility=.5/max(.075,2.*(1.-a)*abs(nl*nv)+a*(abs(nv)+abs(nl)));
          float fresnel=.032+.968*pow(1.-vh,5.);
          float gloss=distribution*visibility*fresnel*abs(nl)*smoothstep(.0,.09,nl*nv);
          reflectedLight.directDiffuse+=directLight.color*min(.12,gloss)*leaf*(.31+.48*shoot.w);
        #endif
        // Sky and reflected grass light also reach the reverse face.
        irradiance*=.58+.56*shoot.w;
        irradiance+=vec3(.46,.54,.64)*(.38+.74*shoot.w);
      `

const crownColour = `
        vec3 rel=(twig.xyz-vec3(0.,.65,0.))*vec3(2.24,2.73,2.24);
        float shell=smoothstep(.16,1.02,dot(rel,rel));
        float high=smoothstep(.28,.94,twig.y);
        float open=.24*shell+.16*high+.60*skyAccess;
        // The lower, sheltered blades retain more chlorophyll. A branch
        // keeps the same seasonal pigment as it passes between LODs.
        float warm=smoothstep(1.15,2.49,instanceColor.r/max(.01,instanceColor.g));
        float patchiness=.5+.5*sin(13.*twig.x+9.*twig.z+5.*twig.y);
        float flush=clamp(.61*open+.24*patchiness+.15*pattern,0.,1.);
        vColor*=mix(vec3(.69,.91,1.1),vec3(1.27,1.16,.8),flush);
        vColor*=mix(vec3(1.),mix(vec3(.51,.76,.95),vec3(1.37,1.22,.79),flush),warm);
        shoot=vec4(treeMask.rgb,open);
`
// In the gaps between three-dimensional shoots, project two more layers
// of the same foliage in metres. The linear atlas stores pigment times
// coverage in B. Never sample it as if it were a colour photograph.
export function innerShoots(map: string, point: string) {
  return `
    vec3 pLeaf=${point};
    vec2 stA=vec2(pLeaf.x+.59*pLeaf.z,pLeaf.y-.71*pLeaf.z)*.79;
    vec2 stB=vec2(pLeaf.z-.73*pLeaf.x,pLeaf.y+.91*pLeaf.x)*.91;
    vec4 sprigA=textureGrad(${map},fract(stA),dFdx(stA),dFdy(stA));
    vec4 sprigB=textureGrad(${map},fract(stB),dFdx(stB),dFdy(stB));
    vec2 field=sprigA.ba*(1.-sprigB.a)+sprigB.ba;
    vec3 leaves=vec3(.020,.037,.012)*(1.-field.y)+vec3(.115,.193,.047)*field.x;
  `
}

// Evaluate the same gust as the grass at the world-space socket. Convert
// displacement back through the *scaled* instance axes. Adjacent cuttings
// can have opposite yaws and different widths along the very same hedge.
const gardenWind = `
  mat3 axes=mat3(instanceMatrix);
  vec3 bud=axes*twig.xyz+instanceMatrix[3].xyz;
  float phase=dot(bud.xz,vec2(.315,.239))+leafTime*1.78;
  float flush=sin(dot(bud,vec3(3.71,5.24,2.67))+.73*sin(bud.z*5.21));
  float reach=growth*growth;
  float rustle=sin(phase*2.9+twig.w*19.+dot(bud.xz,vec2(7.1,4.3)));
  float tip=uv.y*uv.y;
  float gust=(.014*reach+.007*tip)*sin(phase);
  vec3 shift=vec3(gust,.031*flush*reach,.46*gust);
  // A shoot keeps its own set angle as the shared prototype repeats.
  vec2 lean=sin(vec2(dot(bud,vec3(7.,4.,2.)),dot(bud,vec3(-2.1,5.8,9.))));
  shift.xz+=lean*(.035*growth+.046*tip);
  shift+=vec3(-.002,.005,.004)*rustle*tip*(.43+.57*growth);
  vec3 squared=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
  transformed+=(shift*axes)/max(squared,vec3(.00001));
`
const gardenColour = `
  ${gardenWind}
  float top=smoothstep(.07,.95,growth);
  float young=clamp(.15*pattern+.23*top+.24*uv.y+.19*skyAccess+.19*(.5+.5*flush),0.,1.);
  float open=clamp(.09+.28*top+.2*uv.y+.47*skyAccess+.053*flush,0.,1.);
  if(span.w!=0.){
    vColor*=mix(vec3(.43,.69,.92),vec3(1.44,1.38,.79),young);
    // A flush of new growth remains continuous across adjacent plants.
    vColor*=mix(vec3(.78,.88,1.02),vec3(1.22,1.07,.88),.5+.5*flush);
  }
  shoot=vec4(0.,0.,0.,open);
`

export function gardenMaterials(maps: Record<string, T.Texture>, wind: T.IUniform<number>, sun: T.IUniform<T.Vector2>) {
  const leaves = branchMaterial(maps, wind, sun)
  // Use the existing cached sun. The atlas tile, bend and silhouette are
  // identical in both passes. Only translucent leaves get the depth tag.
  const depth = new T.MeshDepthMaterial({ map: maps.branchlets, depthPacking: T.RGBADepthPacking, alphaTest: 0.43 })
  depth.customProgramCacheKey = () => 'garden-depth'
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.vertexShader =
      'attribute vec4 twig,span; attribute float growth; uniform float leafTime; varying float leafRow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        ${branchUv}
        ${gardenWind}
        leafRow=abs(span.w);
      `,
      )
    shader.fragmentShader =
      'varying float leafRow;\n' +
      markLeafDepth(
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          `
        if (leafRow>0. && diffuseColor.a<.43) discard;
      `,
        ),
        'leafRow>0.',
      )
  }
  return { leaves, depth }
}

// The surface has two sides. Light reaching the observer can be reflected
// on the near face or transmitted through the blade from the other face.
// Sample a linear normal/thickness field, not the lighting of a photograph.
export function branchMaterial(
  maps: Record<string, T.Texture>,
  wind: T.IUniform<number>,
  sun: T.IUniform<T.Vector2>,
  motion?: string,
) {
  const material = new T.MeshLambertMaterial({
    map: maps.branchlets,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.37,
    alphaToCoverage: true,
  })
  material.userData.grove = true
  // A mirror, the HDR buffer and the mobile fallback can have different
  // sample counts even in the same frame. Without MSAA fractional alpha
  // writes opaque depth, hiding the branches immediately behind the edge.
  const samples = { value: 0 }
  material.onBeforeRender = (renderer) => {
    samples.value = renderer.getRenderTarget()?.samples ?? 0
  }
  const veins = !!maps.frames && !!maps.veins
  material.customProgramCacheKey = () => (motion ? 'binhai-branchlets' : 'garden-shoots') + ':veins-' + veins
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.uniforms.leafSamples = samples
    shader.uniforms.canopySun = sun
    if (veins) {
      shader.uniforms.leafFrames = { value: maps.frames }
      shader.uniforms.leafVeins = { value: maps.veins }
    }
    shader.vertexShader =
      varyings +
      (motion ? 'attribute vec4 treeMask;\n' : 'attribute float growth;\n') +
      'attribute vec4 twig,span; attribute float skyAccess; uniform float leafTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        ${motion ?? ''}
        ${branchUv}
        vec3 axis=normalMatrix*mat3(instanceMatrix)*span.xyz;
        leafAxis=vec4(normalize(axis),sign(span.w));

        ${motion ? crownColour : gardenColour}
      `,
      )
    shader.fragmentShader =
      (veins ? '#define LEAF_VEINS\nuniform sampler2D leafFrames,leafVeins;\n' : '') +
      'uniform vec2 canopySun; uniform float leafSamples;\n' +
      varyings +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec4 field=texture2D(map,vMapUv);
        ${motion ? '' : 'if(leafAxis.w==0.)field=vec4(.5,.5,.055,1.);'}
        vec2 footprint=fwidth(vMapUv)*vec2(textureSize(map,0));
        float texels=length(footprint);
        float distant=smoothstep(7.,75.,texels);
        float coverage=field.a;
        float cut=alphaTest-.194*distant;
        float feather=.161+.09*smoothstep(1.,16.,texels);
        // At eye level a grazing card would project a row of needle-thin
        // pixels. Its folded neighbours and actual blade edges take over.
        vec3 patchNormal=cross(dFdx(vViewPosition),dFdy(vViewPosition));
        // Take derivatives first. The grazing-angle fade can only remove
        // coverage. Reject guaranteed holes before normalising the frame.
        if(coverage<=cut-feather || (leafSamples<=1. && coverage<cut-.00001))discard;
        float eye2=dot(vViewPosition,vViewPosition);
        if(eye2<196.){
          float angle=abs(dot(normalize(patchNormal),normalize(vViewPosition)));
          float facing=smoothstep(.012,.154,angle);
          coverage*=mix(facing,1.,smoothstep(4.,14.,sqrt(eye2)));
        }
        ${motion ? '' : 'if(leafAxis.w==0.)coverage=1.;'}
        // Integrated mip alpha keeps the outer line of a crown fine when a
        // single leaf becomes narrower than a pixel. No screen-space noise.
        diffuseColor.a=smoothstep(cut-feather,cut+feather,coverage);
        if (leafSamples > 1.) {
          float stepped=floor(leafSamples*diffuseColor.a+.5)/leafSamples;
          diffuseColor.a=mix(stepped,diffuseColor.a,.15);
        } else {
          diffuseColor.a=step(.5,diffuseColor.a);
        }
        if(diffuseColor.a<.016)discard;
        vec3 data=field.rgb/max(.01,field.a);
        vec2 relief=data.xy*2.-1.;
        float pigment=data.z;
        float leaf=smoothstep(.109,.245,pigment);
        float cuticle=clamp(.55-.21*pigment+.09*dot(relief,relief),.406,.64);
        float translucency=mix(.75,1.07,smoothstep(.29,.67,pigment));
        #ifdef LEAF_VEINS
          // Reuse the geometry leaves' fine relief when a spray fills the
          // frame. Footprint comes from the continuous shoot UVs, never
          // from a derivative across two overlapping leaves.
          if(texels<2.1){
            vec4 frame=textureLod(leafFrames,vMapUv,0.);
            vec2 axis=(255.*frame.ba-vec2(128.,158.))/vec2(126.,94.);
            float detail=leaf*(1.-smoothstep(.42,2.1,texels))*smoothstep(.7,.99,field.a);
            detail*=1.-smoothstep(.035,.23,abs(dot(axis,axis)-1.));
            vec4 veins=textureLod(leafVeins,frame.rg,log2(max(1.,5.1*texels)));
            vec2 bump=veins.rg*2.-1.;
            relief+=(axis*bump.y+vec2(-axis.y,axis.x)*bump.x)*detail*.76;
            cuticle=mix(cuticle,veins.a,detail);
            pigment+=detail*(veins.b-.15)*.34;
            translucency*=1.+detail*(.056-.54*veins.b);
          }
        #endif
        float gold=smoothstep(1.16,2.18,vColor.r/max(.023,vColor.g));
        float value=clamp(.05+1.87*pigment,.36,1.79);
        vec3 green=mix(vec3(.085,.158,.047),vec3(.136,.228,.041),gold);
        green*=value*mix(vec3(.81,.94,1.08),vec3(1.22,1.07,.77),smoothstep(.31,.73,pigment));
        diffuseColor.rgb=mix(vec3(.07,.053,.029),green,leaf);
        ${motion ? '' : 'if(leafAxis.w==0.)diffuseColor.rgb=vec3(.132,.072,.04);'}
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float y=dot(diffuseColor.rgb,vec3(.25,.63,.12));
        diffuseColor.rgb=mix(vec3(y),diffuseColor.rgb,mix(.79,.907,gold));
        diffuseColor.rgb+=shoot.rgb*(.43+.57*shoot.w);
      `,
        )
        .replace(
          '#include <alphatest_fragment>',
          `
        // Preserve the vehicle's line-of-sight hook at this include.
        #undef USE_ALPHATEST
        #include <alphatest_fragment>
        #define USE_ALPHATEST
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 centre=normalize(vNormal+mat3(viewMatrix)*vec3(0.,.23,0.));
        vec3 side=leafAxis.xyz-centre*dot(centre,leafAxis.xyz);
        side*=inversesqrt(max(dot(side,side),1.e-6));
        vec3 along=cross(centre,side)*leafAxis.w;
        // A mip already contains the mean projected normal. Only fade its
        // unresolved variance, without switching the BRDF at an LOD seam.
        vec2 n=relief*(1.-.42*distant);
        vec3 blade=normalize(centre*sqrt(max(.025,1.-dot(n,n)))+side*n.x+along*n.y);
        normal=normalize(mix(centre,blade,.64));
      `,
        )
        .replace('#include <lights_fragment_begin>', bladeLighting)
  }
  return material
}
