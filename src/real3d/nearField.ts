// Both presentation paths resolve the near lens in display pixels. Never
// reproject these colours with the depth or motion of the campus behind it.
export const nearField = `
  uniform bool hdr, street;
  uniform sampler2D gear;
  uniform sampler2D gearDepth;
  uniform float gearScaleY, immersion;
  uniform vec3 gearLens;
  uniform vec4 rifleLens;
  uniform float sightFocus;
  uniform bool equipped;

  #ifdef CAMPUS_LIGHT
    uniform sampler2D exposure;
    uniform float elapsed;
  #endif
  float meterGain(){
    #ifdef CAMPUS_LIGHT
      if(hdr){
        vec2 stops=texelFetch(exposure,ivec2(0),0).rg;
        return exp2(mix(stops.x,stops.y,elapsed));
      }
    #endif
    return 1.;
  }

  // The near-field lens is independent of the campus camera. Resolve
  // short-range contact at the gloves and controls in its own units.
  float nearZ(vec2 uv) {
    return gearLens.x/(1.-texture2D(gearDepth,uv*vec2(1.,gearScaleY)).x*gearLens.y);
  }
  float nearHorizon(vec2 uv,float centre,float span){
    float d=centre-nearZ(uv);
    return d*inversesqrt(d*d+span*span)*(1.-smoothstep(1.1,5.8,abs(d)));
  }
  float nearContact(vec2 frameSize){
    float z=nearZ(st);
    float total=0.;
    vec2 dir=vec2(.8,.6);
    for(int i=0;i<5;i++){
      float r=1.4+float(i*i)*.87;
      vec2 delta=dir*r/frameSize;
      float span=r*z/gearLens.z;
      float pair=nearHorizon(st+delta,z,span)+nearHorizon(st-delta,z,span);
      total+=max(0.,pair-.06);
      dir=mat2(.309,.951,-.951,.309)*dir;
    }
    return 1.-min(.55,total*.134);
  }

  float eyepiece(vec2 frameSize){
    return length((st-rifleLens.xy)*frameSize)/(frameSize.y*rifleLens.z);
  }
  vec4 nearLayer(vec2 frameSize){
    // Resolve the sight from the current world frame. There is no second
    // scene render, and the glass cannot hide the camera's centre ray.
    float coverage=1.;
    if(rifleLens.w>0.){
      coverage-=rifleLens.w*(1.-smoothstep(.978,1.012,eyepiece(frameSize)));
      if(coverage<=0.)return vec4(0.);
    }
    // The transparent multisample resolve already contains coverage.
    // Fully covered pixels never need the campus lighting resolve.
    // Sampling twice the vertical UV in a half-height buffer leaves
    // every covered texel at its original pixel centre. lowerLens keeps
    // the last rows clear, so clamp-to-edge also returns transparent
    // pixels above the buffer. Keep this texture lookup unconditional:
    // an early exit here can change the neighbouring depth taps on Metal.
    vec2 nearUV=st*vec2(1.,gearScaleY);
    vec4 layer=texture2D(gear,nearUV);
    vec3 film=layer.rgb;
    if(layer.a>.95){
      film*=nearContact(frameSize);
      if(sightFocus>.05){
        // Close bolts fall out of focus as the eye centres on the reticle.
        // Never filter the glass, aiming point or distant scene.
        float r=(1.-smoothstep(7.,20.,nearZ(st)))*sightFocus;
        if(r>.025){
          vec2 axis=vec2(.866,.5);
          vec4 nearBlur=layer;
          for(int i=0;i<8;i++){
            float t=sqrt((float(i)+1.)/8.);
            nearBlur+=texture2D(gear,st+t*axis*r*frameSize.y*.0036/frameSize);
            axis=mat2(-.737,.6755,-.6755,-.737)*axis;
          }
          film=mix(film,nearBlur.rgb/nearBlur.a,min(r*1.66,.87));
        }
      }
    }
    // With the eye at the ocular rim, the rubber hood blocks most of
    // the skylight on the rear of the sight. Keep its specular bevels.
    if(rifleLens.w>0.) film*=1.-.46*rifleLens.w;
    if(immersion>0.) film=mix(film,vec3(.232,.231,.228)*layer.a,.64*immersion);
    return vec4(film,layer.a)*coverage;
  }
`
