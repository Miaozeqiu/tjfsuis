import * as T from 'three'

// Keep the large-scale plaza colours and curved paths from the atlas.
// Tile joints, asphalt aggregate and the granite verge are in world units
// so that they remain distinct at walking height. M49, M50.
export function pavingMaterial(atlas: T.Texture, detailed = false) {
  const material = new T.MeshLambertMaterial({ map: atlas })
  material.customProgramCacheKey = () => 'machang-paving:' + detailed
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 pavement;\n'
    shader.vertexShader =
      varying +
      'attribute float laneDistance;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    pavement=vec3(position.xz,laneDistance);
  `,
      )
    shader.fragmentShader =
      varying +
      `
   float salt(vec2 u){
     vec3 a=fract(vec3(u.xyx)*vec3(.1031,.103,.0973));
     a+=dot(a,a.yzx+33.33);
     return fract((a.x+a.y)*a.z)-.5;
   }
   float tileFinish(vec2 p,vec2 size,float stagger,vec2 pixel,float depth){
     vec2 u=p/size;
     u.x+=stagger*mod(floor(u.y),2.);
     vec2 q=fract(u);
     vec2 e=min(q,1.-q)*size;
     vec2 joint=1.-smoothstep(vec2(.002),vec2(.005)+pixel*.62,e);
     float grout=max(joint.x,joint.y);
     vec2 rim=smoothstep(vec2(.002),vec2(.012)+pixel,q*size);
     float bevel=1.-min(rim.x,rim.y);
     float quality=1.-smoothstep(.05,.29,max(pixel.x,pixel.y));
     return 1.+depth*(.087*salt(floor(u))+quality*(.109*bevel-.327*grout));
   }
  ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
   #include <map_fragment>
   vec2 p=pavement.xy;
   float r=pavement.z;
   vec2 pixel=max(fwidth(p),vec2(.001));
   float aa=max(.003,.6*fwidth(r));
   float closeUp=1.-smoothstep(36.,94.,length(vViewPosition));
   float grain=salt(floor(p*97.))*(1.-smoothstep(.01,.052,max(pixel.x,pixel.y)));
   grain+=salt(floor(p*25.))*.43*closeUp;
   vec3 base=diffuseColor.rgb;
   if(r<3.77){
     float edge=smoothstep(2.84,3.17,r);
     vec3 asphalt=mix(vec3(.137,.154,.174),vec3(.093,.109,.126),edge);
     asphalt*=1.+.28*grain+.043*sin(r*6.1)*closeUp;
     float stripe=1.-smoothstep(.04,.041+aa,abs(r-2.987));
     asphalt=mix(asphalt,vec3(.83,.57,.195),stripe*.84);
     vec3 granite=mix(vec3(.131,.117,.117),vec3(.52,.509,.464),smoothstep(3.32,3.56,r));
     granite*=tileFinish(p,vec2(1.26),0.,pixel,closeUp)+.11*grain;
     diffuseColor.rgb=mix(asphalt,granite,smoothstep(3.205-aa,3.205+aa,r));
   }else if(r<4.73){
     vec3 path=vec3(.446,.285,.219);
     path*=tileFinish(p,vec2(.316,.158),.5,pixel,closeUp)+.113*grain;
     diffuseColor.rgb=mix(path,base,smoothstep(4.66-aa,4.66+aa,r));
   }else if(base.r>base.g && base.g>base.b && base.g>.22){
     // Warm white paint is laid over the joints. At the edge of a stripe
     // keep the coverage recovered from the antialiased ground sample.
     float ink=${detailed ? 'smoothstep(.59,.76,base.g)' : '0.'};
     bool warm=base.r-base.b>.24;
     vec2 size=warm?vec2(.4,.202):vec2(.87,.57);
     vec3 stone=mix(base,vec3(.49,.503,.47),warm?.085:.34);
     stone*=tileFinish(p,size,warm?.5:0.,pixel,closeUp)+grain*.082;
     diffuseColor.rgb=mix(stone,base,ink);
   }else if(base.g>base.r&&base.g>base.b){
     diffuseColor.rgb=base*vec3(.89,.88,.99);
   }
  `,
      )
  }
  return material
}
