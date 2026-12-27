import * as T from 'three'

export type FabricMaps = { twill: T.Texture; hide: T.Texture }

// The first tailoring channel selects the textile or the molded pads. The second stores the baked
// accessibility of the vertex, including the shadow beneath each seam.
// Project the weave in bind space so curling a finger doesn't slide the grain.
export function textile({ twill, hide }: FabricMaps, glove: boolean, match = false) {
  for (const t of [twill, hide]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.8 })
  mat.customProgramCacheKey = () => (glove ? 'field-leather' : 'field-jacket') + (match ? '-tidal' : '')
  const io = `
  varying vec3 boundPoint;
  varying vec3 boundFace;
  varying vec2 tailoring;
  `
  mat.onBeforeCompile = shader => {
    shader.uniforms.twill = { value: twill }
    shader.uniforms.hide = { value: hide }
    shader.vertexShader =
      io +
      'attribute vec2 _tailor;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      boundPoint=position*${glove ? '11.81' : '1.'};
      boundFace=normal;
      tailoring=_tailor;
    `,
      )
    shader.fragmentShader =
      io +
      `
      uniform sampler2D twill;
      uniform sampler2D hide;
      // A pair of signed slopes and the reflectance variation are packed
      // into each scan. Reproject its slopes into the local surface frame.
      vec4 grain(sampler2D tex,vec3 p,vec3 w){
        vec3 x=texture2D(tex,p.yz).rgb-.5;
        vec3 y=texture2D(tex,p.zx).rgb-.5;
        vec3 z=texture2D(tex,p.xy).rgb-.5;
        return vec4(
          vec3(0.,x.rg)*w.x+vec3(y.g,0.,y.r)*w.y+vec3(z.rg,0.)*w.z,
          dot(w,vec3(x.b,y.b,z.b))
        );
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 axis=abs(normalize(boundFace));
        axis*=axis;axis*=axis;
        axis/=max(dot(axis,vec3(1.)),.001);
        float leather=smoothstep(.26,.49,tailoring.x);
        float rubber=smoothstep(.59,.8,tailoring.x);
        vec4 fiber=grain(twill,boundPoint*.061,axis);
        ${glove ? 'fiber=mix(fiber,grain(hide,boundPoint*.084,axis),leather);' : ''}
        float strand=1.-.55*rubber;
        ${
          glove
            ? ''
            : `// Warp and weft are reinforced at regular intervals on ripstop.
        vec2 grid=boundPoint.zx*vec2(1.977,1.894);
        vec2 pixel=fwidth(grid);
        vec2 stripe=(1.-smoothstep(vec2(.015),.089+pixel*.4,abs(fract(grid)-.5)))
                     *(1.-smoothstep(vec2(.17),vec2(.66),pixel));
        float rip=dot(stripe,vec2(.176))*(1.-rubber);
        diffuseColor.rgb*=1.-rip;`
        }
        ${
          match
            ? glove
              ? `
        // Split the oxhide, printed twill and padded panels by the original
        // dye. The diagonal weave follows the glove through all finger bends.
        vec3 tone=diffuseColor.rgb;
        float dye=smoothstep(.055,.17,tone.r-tone.b);
        float facing=smoothstep(.14,.34,tone.r);
        vec2 p=mat2(.87,.5,-.5,.87)*boundPoint.zy;
        float ripples=sin(2.9*p.x+1.21*sin(3.58*p.y))*.22+sin(1.1*p.y)*.22;
        float print=smoothstep(-.17,.19,sin(p.x*1.05+p.y*.3)+ripples);
        vec3 blue=mix(vec3(.034,.18,.224),vec3(.048,.338,.357),print);
        vec3 base=vec3(.7,1.08,1.69)*tone.g;
        diffuseColor.rgb=mix(base,blue*facing,dye);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.87,.83)*tone.r,smoothstep(.47,.57,tone.r));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.425,.058),smoothstep(.61,.79,tone.r-tone.b));
        `
              : `
        diffuseColor.rgb=diffuseColor.g*vec3(.428,.723,1.07);`
            : ''
        }
        float occlusion=mix(.105,1.,tailoring.y);
        diffuseColor.rgb*=max(.38,1.+fiber.w*strand*3.06);
        ${glove ? 'diffuseColor.rgb*=vec3(.68,.66,.625);' : ''}
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.86-leather*.24-rubber*.14+fiber.w*.42,.34,.98);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 bx=dFdx(boundPoint),by=dFdy(boundPoint);
        vec3 nx=dFdx(-vViewPosition),ny=dFdy(-vViewPosition);
        vec3 sx=cross(ny,normal),sy=cross(normal,nx);
        vec3 slope=(dot(fiber.xyz,bx)*sx+dot(fiber.xyz,by)*sy);
        float area=dot(nx,sx);
        normal=normalize(normal+sign(area)*slope*(strand*1.6/max(abs(area),.000001)));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=occlusion;
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}
