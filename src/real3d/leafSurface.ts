// All vertices of a blade share one growth value. Pick a stable quadrant
// and leave a guard band so far mips do not pick up a neighbouring midrib.
export const veinUv = `
  #ifdef USE_NORMALMAP
    float variant=floor(4.*fract(rib.z*17.379));
    vec2 veinOrigin=vec2(mod(variant,2.),floor(variant*.5));
    vNormalMapUv=.5*(veinOrigin+vec2(.5+.477*rib.x,.018+.964*max(0.,rib.y)));
  #endif
`

export const veinField = `
  float leaf=step(0.,bladeUv.y);
  float distant=smoothstep(.12,.85,fwidth(bladeUv.x));
  #ifdef USE_NORMALMAP
    vec4 veins=texture2D(normalMap,vNormalMapUv);
  #else
    vec4 veins=vec4(.5,.5,.11,.49);
  #endif
  float cuticle=clamp(veins.w,.36,.79);
  float translucency=1.08-.46*veins.b;
`

// Use Three's tangent frame built from the *deformed* positions. Across
// the fold, the rib and the reverse face must still agree with the blade.
export const veinNormal = `
  #ifdef USE_NORMALMAP
    vec2 slope=(veins.rg*2.-1.)*normalScale*leaf*(1.-distant);
    normal=normalize(tbn*vec3(slope,sqrt(max(.06,1.-dot(slope,slope)))));
  #endif
  vec3 blade=normal;
`
