import * as T from 'three'

// Project a physical offset onto the surface UVs. Bark stretches around
// a branch fork and along the flared roots, so a fixed offset in texture
// coordinates would make those surfaces look like different materials.
const relief = `
  vec2 barkUV=vMapUv;
  vec2 du=dFdx(vMapUv), dv=dFdy(vMapUv);
  vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
  float barkShade=1.;
  float range=length(vViewPosition);
  if(range<8.){
    vec3 N=normalize(vNormal);
    #ifdef DOUBLE_SIDED
      N*=gl_FrontFacing?1.:-1.;
    #endif
    vec3 eye=normalize(vViewPosition);
    vec3 a=cross(dy,N), b=cross(N,dx);
    float det=dot(dx,a);
    // The scan's ridges lie near 171/255. Limit relief to 7 mm and
    // avoid tracing at silhouette edges or on very narrow twigs.
    float scale=.007*(1.-smoothstep(3.,8.,range))*sign(det)/max(1e-10,abs(det));
    mat3 projection=mat3((du.x*a+dv.x*b)*scale,(du.y*a+dv.y*b)*scale,N);
    vec3 view=eye*projection;
    vec2 stepUV=view.xy/max(.33,view.z);
    stepUV*=min(1.,.009/max(1.e-6,length(stepUV)));
    float depth=0., gap=0.;
    for(int i=0;i<7;i++){
      float h=textureGrad(barkHeight,barkUV,du,dv).r;
      float dist=clamp((171.-255.*h)/14.,0.,1.)-depth;
      if(dist<=0.){
        float rewind=-dist/max(1.e-6,gap-dist);
        barkUV+=stepUV*(rewind/6.);
        depth-=rewind/6.;
        break;
      }
      gap=dist;
      barkUV-=stepUV/6.;
      depth+=1./6.;
    }
    #if NUM_DIR_LIGHTS>0
      vec3 sun=directionalLights[0].direction*projection;
      if(sun.z>.03 && depth>.02){
        vec2 toLight=sun.xy*depth/max(.18,sun.z);
        toLight*=min(1.,.012/max(1.e-6,length(toLight)));
        float obstruction=0.;
        for(int j=1;j<=3;j++){
          float t=float(j)*.25;
          float h=textureGrad(barkHeight,barkUV+toLight*t,du,dv).r;
          float block=depth*(1.-t)-clamp((171.-255.*h)/14.,0.,1.);
          obstruction=max(obstruction,block);
        }
        barkShade-=.61*smoothstep(.048,.32,obstruction)*(1.-smoothstep(3.,8.,range));
      }
    #endif
  }
  diffuseColor*=textureGrad(map,barkUV,du,dv);
  vec2 barkArm=textureGrad(roughnessMap,barkUV,du,dv).rg;
`

export function barkRelief(material: T.MeshStandardMaterial, height?: T.Texture) {
  if (!height || !material.normalMap || !material.roughnessMap) return
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':bark-relief'
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer)
    shader.uniforms.barkHeight = { value: height }
    shader.fragmentShader =
      'uniform sampler2D barkHeight;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', relief)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*barkArm.g;')
        .replace(
          '#include <normal_fragment_maps>',
          `
          vec3 bump=textureGrad(normalMap,barkUV,du,dv).xyz*2.-1.;
          bump.xy*=normalScale;
          normal=normalize(tbn*bump);
        `,
        )
        .replace(
          '#include <aomap_fragment>',
          `
          reflectedLight.directDiffuse*=barkShade;
          reflectedLight.directSpecular*=barkShade;
          ${T.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'barkArm.r')}
        `,
        )
  }
}
