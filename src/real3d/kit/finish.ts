import * as T from 'three'
import type { FieldKit } from './rack'
import { enamel } from './regatta'

// Custom finish for both the indexed chassis and the optic hardware. The
// upper and lower receivers have different metal response. Abrasion only
// picks up the highlight on exposed edges, never in an occluded cavity.
export function fieldFinish(
  kit: FieldKit,
  kind: 'rifle' | 'compact' | 'hood' | 'rubber' | 'walnut' | 'eagle' | 'blued',
) {
  const smg = kind === 'compact'
  const walnut = kind === 'walnut' || kind === 'blued'
  const eagle = kind === 'eagle'
  const detail = kind === 'hood' || kind === 'rubber'
  const material = new T.MeshStandardMaterial({ vertexColors: true })
  const ink = eagle ? enamel() : undefined
  if (ink) material.addEventListener('dispose', () => ink.dispose())
  material.customProgramCacheKey = () => 'phosphate-' + kind
  material.onBeforeCompile = shader => {
    if (ink) shader.uniforms.engraving = { value: ink }
    shader.uniforms.patina = { value: kit.patina }
    shader.uniforms.compact = { value: kit.compact }
    shader.uniforms.surface = { value: kit.surface }
    const varying = `
      varying vec3 localP;
      varying vec3 localN;
      varying vec4 coat;
      varying vec2 decal;
    `
    shader.vertexShader =
      varying +
      (detail ? '' : 'attribute vec4 finish;\n') +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        localP=position; localN=normal; decal=uv;
        coat=${detail ? (kind === 'hood' ? 'vec4(.587,.492,.97,.19)' : 'vec4(.06,.68,.91,.10)') : 'finish'};
      `,
      )
    shader.fragmentShader =
      varying +
      `
      ${eagle ? 'uniform sampler2D engraving;' : ''}
      uniform sampler2D patina;
      uniform sampler2D compact;
      uniform sampler2D surface;
      vec4 grain(vec3 p,vec3 w,out float scratches){
        vec4 a=texture2D(patina,p.yz)-.5;
        vec4 b=texture2D(patina,p.zx)-.5;
        vec4 c=texture2D(patina,p.xy)-.5;
        scratches=.5-dot(vec3(a.a,b.a,c.a),w);
        return vec4(vec3(0.,a.rg)*w.x+vec3(b.g,0.,b.r)*w.y+vec3(c.rg,0.)*w.z,dot(w,vec3(a.b,b.b,c.b)));
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 w=abs(normalize(localN));w*=w;w*=w;
        w/=max(dot(w,vec3(1.)),.001);
        float nicks, hairline;
        vec4 metal=grain(localP*.0332+.067,w,nicks);
        vec4 scuff=grain(localP*.114+.31,w,hairline);
        float bevel=coat.a;
        ${
          detail
            ? `vec3 normalEdge=abs(normalize(localN));
        bevel+=.58*smoothstep(.03,.31,1.-max(normalEdge.x,max(normalEdge.y,normalEdge.z)));`
            : ''
        }
        float exposed=bevel*smoothstep(.21,.77,coat.b);
        float trail=clamp(nicks+.34*hairline,0.,1.);
        float wear=smoothstep(-.012,.232,scuff.w+.89*metal.w+.051+trail*.52);
        float worn=min(1.,exposed*wear+.922*trail);
        float alloy=coat.r;
        float matte=coat.g;
        ${
          walnut
            ? `
          vec3 base=texture2D(compact,decal).rgb;
          vec3 relief=texture2D(surface,decal).rgb;
          diffuseColor.rgb=sRGBTransferEOTF(vec4(base,1.)).rgb;
          matte=relief.b;
          worn*=.55+.18*alloy;
        `
            : smg
              ? `
          vec3 layers=texture2D(compact,decal).rgb;
          vec3 relief=texture2D(surface,decal).rgb;
          vec3 base=layers.rrr+vec3(.26,-.24,-.24)*(relief.b-.502);
          diffuseColor.rgb=sRGBTransferEOTF(vec4(max(base*vec3(.88,.947,1.)-.015,vec3(.04)),1.)).rgb;
          alloy=layers.b*.76;
          matte=layers.g;
        `
              : ''
        }
        ${
          kind === 'blued'
            ? `
          float ribZ=localP.z+6.93-.19*localP.y+.014*localP.y*localP.y;
          float stamp=smoothstep(.73,.96,abs(localN.x))*smoothstep(-19.46,-18.81,localP.y-.54*ribZ)*
            (1.-smoothstep(-6.08,-4.87,localP.y-.28*ribZ))*(1.-smoothstep(2.36,2.59,abs(ribZ)));
          float rib=smoothstep(-.92,.24,cos(6.019*ribZ))*stamp;
          float steel=dot(diffuseColor.rgb,vec3(.22,.71,.07));
          diffuseColor.rgb=vec3(.68,.8,.94)*(.009+steel*.375)*(.84+rib*.28);
          alloy=.72;
          matte=.42;
        `
            : ''
        }
        ${
          eagle
            ? `
          vec4 ink=texture2D(engraving,vec2((localP.z+18.)/24.,.5-localP.y/4.5));
          float side=smoothstep(.6,.95,abs(normalize(localN).x));
          float foil=smoothstep(.27,.63,diffuseColor.r);
          float fill=ink.a*side*foil;
          diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.84,.81,.69),ink.rgb,fill);
          alloy=mix(alloy,.34,fill);
          matte=mix(matte,.26,fill);
          float rubber=1.-smoothstep(.1,.27,alloy);
          vec2 tile=mat2(.707,.707,-.707,.707)*localP.yz*6.13;
          vec2 diamonds=abs(fract(tile)-.5);
          vec2 blur=min(vec2(.38),fwidth(tile));
          vec2 ridge=smoothstep(vec2(.108)-blur,vec2(.212)+blur,diamonds);
          float point=ridge.x*ridge.y;
          diffuseColor.rgb+=vec3(.058,.066,.081)*rubber*point;
          worn*=.34+.52*side;
        `
            : ''
        }
        float mottling=clamp(1.+metal.w*1.439+scuff.w*.91,.38,1.73);
        diffuseColor.rgb*=mottling;
        ${!detail && !smg && !walnut && !eagle ? 'diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.5,.2))*vec3(1.08,1.01,.94),.39*alloy);' : ''}
        diffuseColor.rgb+=vec3(.923,.895,.843)*worn*mix(.03,.215,alloy);
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
        #include <metalnessmap_fragment>
        metalnessFactor=clamp(alloy*.864+.27*worn,.015,.93);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(matte+.059+.29*metal.w-.19*worn,.277,.84);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 sx=cross(dFdy(-vViewPosition),normal),sy=cross(normal,dFdx(-vViewPosition));
        vec3 bump=metal.xyz*.69+scuff.xyz*.39;
        float area=dot(dFdx(-vViewPosition),sx);
        vec3 delta=dot(bump,dFdx(localP))*sx+dot(bump,dFdy(localP))*sy;
        normal=normalize(normal+sign(area)*delta/max(abs(area),.000001));
        ${
          kind === 'blued'
            ? `
          normal=normalize(normal-sign(area)*(dFdx(rib)*sx+dFdy(rib)*sy)*.109/max(abs(area),.000001));
        `
            : ''
        }
        ${
          eagle
            ? `
          float hatch=.0081*fill-.018*point*rubber;
          normal=normalize(normal+sign(area)*(dFdx(hatch)*sx+dFdy(hatch)*sy)/max(abs(area),.000001));
        `
            : ''
        }
        ${
          smg || walnut
            ? `
          vec2 slope=(relief.rg-.5)*1.86;
          vec3 tangent=sx*dFdx(decal.x)+sy*dFdy(decal.x);
          vec3 bitangent=sx*dFdx(decal.y)+sy*dFdy(decal.y);
          float scale=inversesqrt(max(max(dot(tangent,tangent),dot(bitangent,bitangent)),1.e-16));
          mat3 frame=mat3(tangent*scale,bitangent*scale,normal);
          normal=normalize(frame*vec3(slope,sqrt(max(.001,1.-dot(slope,slope)))));
        `
            : ''
        }
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=mix(.082,1.,coat.b);
        #include <opaque_fragment>
      `,
        )
  }
  return material
}
