import { windGLSL } from './wind'

// World-space pressure and lay are sampled by both the curved strands and
// the shorter blades represented by the ground material in the distance.
export const grassWindGLSL =
  windGLSL +
  `
uniform sampler2D uFlowMap;
uniform float uComb;
struct Meadow {
  float lay;
  float crest;
  float bend;
  float lag;
  float drift;
  float growth;
};
Meadow grassAt(vec2 xz){
  // Following the prevailing wind, stretch eddies along a curl of the
  // underlying grass. A separate slow cross current breaks parallel lines.
  vec2 along=mat2(.933,.36,-.36,.933)*xz;
  vec4 tuft=textureLod(uFlowMap,along*vec2(.049,.089)+vec2(.37,.23),0.);
  vec4 broad=textureLod(uFlowMap,xz*.031+vec2(.13,.27),0.);
  vec2 turn=((tuft.rg-.5)*.68+(broad.rg-.5)*1.02)*uComb;
  vec2 offset=vec2(.26*turn.y,.22*turn.x+.31*turn.y);
  vec2 v=along+offset;
  // Small tufts remain rooted in the field as pressure changes.
  vec2 tuftUV=(along+.33*offset)*vec2(.365,.691)+vec2(.0,.31);
  vec2 tuftShape=(textureLod(uFlowMap,tuftUV,0.).rg-.5)*uComb;
  vec3 gust=gustAt(xz);
  // Two pressure samples separated along the path of the wind. The tips
  // stay bent a little longer when the gust has left the roots.
  vec3 q=vec3((v.x-1.26*uClock)*.123,(v.y+.23*sin(v.x*.78-uClock*.86))*.217,uClock*.048);
  vec4 front=texture(uAirMap,q);
  vec4 tail=texture(uAirMap,q+vec3(.033,.003,-.006));
  float push=(gust.x-.46)*.55+(front.x-.5)*.59+(front.z-.3)*.17;
  float settle=push+(tail.x-front.x)*.84+(tail.y-front.y)*.24;
  float curl=turn.x*1.34+turn.y*.79+tuftShape.x*.828;
  float sweep=uWind*(.5*gust.y+.58*(front.y-.5)+.16*(front.w+tail.w-1.));
  float pressure=clamp(.55+push,.03,1.06);
  float after=clamp(.55+settle,.03,1.06);
  float ridge=(.30*(tuft.a-.5)+.28*(broad.b-.5)-.11*curl+.152*tuftShape.y)*uComb;
  float roll=.63*push+.25*settle-.136*gust.y+.105*(front.y-.5)+.067*(front.w+tail.w-1.);
  float glow=clamp(.5+ridge+uWind*roll,0.,1.);
  Meadow m;
  m.crest=smoothstep(0.,1.,glow);
  m.lay=-.55+1.13*curl+.84*sweep+.88*(m.crest-.5);
  m.bend=uWind*pressure*(1.+.39*tuftShape.x);
  m.lag=uWind*after*(1.-.28*tuftShape.y);
  m.drift=uWind*((tail.y-.5)*.53+gust.z*.18);
  m.growth=clamp(1.+.56*tuftShape.y+uComb*((tuft.z-.5)*.47+(broad.w-.5)*.26-.10*curl),.54,1.54);
  return m;
}
vec3 meadowTint(float r){
  // Most of the value change belongs to the moving canopy. Preserve blue
  // in the shade and use the warmest yellow only on a folding crest.
  vec3 shade=vec3(.002,.098,.064);
  vec3 green=vec3(.011,.253,.068);
  vec3 lime=vec3(.219,.594,.071);
  vec3 a=mix(shade,green,smoothstep(.015,.64,r));
  return mix(a,lime,pow(smoothstep(.481,1.114,r),1.4));
}
`
