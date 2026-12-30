import { bayX, hardcourt as lot, sports } from '../campus/sports'

const court = sports.basketball
const n = (v: number) => v.toFixed(4)
const area = (x: number, z: number, w: number, d: number) =>
  `(p.x>=${n(x)} && p.x<${n(x + w)} && p.y>=${n(z)} && p.y<${n(z + d)})`

// Distances in metres, in the same local frame as the basket. Use
// screen-space derivatives of the *unwrapped* coordinates. A stripe can
// be much narrower than a pixel at the other end of the court.
export const courtFunctions = `
  float lineCoverage(float distanceM, float halfWidth, float aa) {
    // Integrate both edges. The two footprints overlap in the distance,
    // where the stripe should contribute a fraction of a pixel.
    return smoothstep(-aa,aa,halfWidth-distanceM)-smoothstep(-aa,aa,-halfWidth-distanceM);
  }
  float radialWidth(vec2 p, vec2 footprint) {
    return dot(abs(p),footprint)/max(.001,length(p));
  }
  float paintedCourt(vec2 xy, vec2 pixel, float w) {
    vec2 c=abs(xy);
    vec2 outer=c-vec2(7.5,14.);
    float boundary=max(outer.x,outer.y);
    float coverage=lineCoverage(abs(boundary),w,outer.x>outer.y?pixel.x:pixel.y);
    if(boundary<=max(pixel.x,pixel.y)){
      coverage=max(coverage,lineCoverage(c.y,w,pixel.y));
      coverage=max(coverage,lineCoverage(abs(length(c)-1.8),w,max(.001,radialWidth(c,pixel))));
      float end=14.-c.y;
      vec2 centre=vec2(c.x,12.49-c.y);
      vec2 key=vec2(c.x-2.45,end-5.8);
      coverage=max(coverage,lineCoverage(abs(max(key.x,key.y)),w,key.x>key.y?pixel.x:pixel.y));
      float rad=length(centre);
      float arcWidth=max(.001,radialWidth(centre,pixel));
      coverage=max(coverage,lineCoverage(abs(centre.y<.819?c.x-6.70:rad-6.75),w,centre.y<.819?pixel.x:arcWidth));
      float restricted=centre.y<0.?max(c.x-1.25,-centre.y-.39):rad-1.25;
      coverage=max(coverage,lineCoverage(abs(restricted),w,centre.y<0.?pixel.x:arcWidth));
      vec2 freeThrow=vec2(c.x,end-5.8);
      float arc=abs(length(freeThrow)-1.8);
      if(freeThrow.y>=0.||fract(atan(freeThrow.y,freeThrow.x)*3.82)<.55)
        coverage=max(coverage,lineCoverage(arc,w,max(.001,radialWidth(freeThrow,pixel))));
      float hash=min(abs(end-1.75),min(abs(end-2.65),min(abs(end-3.55),abs(end-4.45))));
      if(c.x>=2.45 && c.x<2.57) coverage=max(coverage,lineCoverage(hash,w,pixel.y));
      if(c.x>=7.32 && end>8.) coverage=max(coverage,lineCoverage(abs(end-8.325),w,pixel.y));
    }
    return coverage;
  }
`

// A20 & B04. The two surfaces share the road's aggregate and its
// normals. Do not infer their material from the coarse map's paint colour.
export const courtPaint = `
    bool hardCourt=${area(court.x, court.z, court.w * court.cols, court.h)};
    bool converted=${area(lot.x, lot.z, lot.w, lot.h)};
    if(hardCourt || converted){
      customJoint=1.;
      vec2 dd=abs(dFdx(p))+abs(dFdy(p));
      vec2 pixel=clamp(.52*dd,vec2(.001),vec2(1.2));
      float pen=max(pixel.x,pixel.y);
      // Millimetre wear is anchored to the aggregate, never screen noise.
      float scale=1.-smoothstep(.012,.052,pen);
      float paintWidth=.026+scale*clamp((asphaltTex.r-.112)*.048,-.005,.004);
      float aggregate=clamp(.53+4.36*asphaltTex.g,.75,1.41);
      float flake=clamp(.89+(asphaltTex.g-.1)*3.6+.13*patchiness,.58,.99);
      flake*=1.-.41*scale*(1.-smoothstep(.036,.079,asphaltTex.g+.024*course));
      vec3 white=vec3(.846,.834,.775);
      if(hardCourt){
        vec2 xy=p-vec2(${n(court.x)},${n(court.z)});
        float roll=floor(xy.x/${n(court.w)});
        xy.x-=(roll+.5)*${n(court.w)};
        xy.y-=${n(court.h / 2)};
        float outer=max(abs(xy.x)-7.53,abs(xy.y)-14.03);
        float circle=length(xy)-1.78;
        float lane=max(abs(xy.x)-2.42,8.23-abs(xy.y));
        float edgeWidth=outer>-min(circle,lane)
          ?(abs(xy.x)-7.53>abs(xy.y)-14.03?pixel.x:pixel.y)
          :(circle<lane?max(.001,radialWidth(xy,pixel)):(abs(xy.x)-2.42>8.23-abs(xy.y)?pixel.x:pixel.y));
        float border=smoothstep(-edgeWidth,edgeWidth,max(outer,-min(circle,lane)));
        vec3 blue=mix(vec3(.082,.275,.253),vec3(.061,.233,.248),.31*roll);
        vec3 red=vec3(.388,.104,.081);
        vec3 coat=mix(blue,red,border);
        // Worn matte acrylic, slightly paler under the baskets.
        float key=length(vec2(xy.x,abs(xy.y)-11.4));
        float scuff=(1.-smoothstep(.4,4.7,key))*(.05+.16*patchiness);
        coat=mix(coat,vec3(.368,.356,.315),scuff+.08*course+.036);
        coat*=.89+1.08*lawnPatch;
        diffuseColor.rgb=mix(coat,white,paintedCourt(xy,pixel,paintWidth)*flake)*aggregate;
      }else{
        vec2 xy=p-vec2(${n(lot.x)},${n(lot.z)});
        vec2 span=vec2(${n(lot.w / lot.cols)},${n(lot.h / lot.rows)});
        vec2 old=(mod(xy,span)-.5*span).yx;
        float lines=paintedCourt(old,pixel.yx,paintWidth);
        float u=p.x-(${n(bayX(0))});
        float bay=abs(mod(u+.5*${n(lot.bayWidth)},${n(lot.bayWidth)})-.5*${n(lot.bayWidth)});
        float across=max(-u,u-${n(lot.bayWidth * lot.slots)});
        float paintMark=0.;
        float rubber=0.;
        ${lot.stripes
          .map(
            (z, i) => `{
          float along=(xy.y-${n(z)})*${i % 2 ? '-1.' : '1.'};
          float dashed=lineCoverage(bay,.047,pixel.x)*smoothstep(-pixel.y,pixel.y,min(along,5.-along));
          paintMark=max(paintMark,max(dashed,lineCoverage(abs(along),.047,pixel.y)));
          rubber=max(rubber,(1.-smoothstep(.03,.24,abs(bay-.56)))*smoothstep(.35,1.2,along)*(1.-smoothstep(4.2,6.6,along)));
        }`,
          )
          .join('\n        ')}
        paintMark*=1.-smoothstep(.047-pixel.x,.047+pixel.x,across);
        vec3 asphalt=vec3(.154,.161,.162)*(.84+patchiness*.17+lawnPatch*.68);
        asphalt*=1.-rubber*step(across,0.)*(.13+.14*course);
        asphalt=mix(asphalt,vec3(.53,.49,.404),lines*(.32+.48*course));
        diffuseColor.rgb=mix(asphalt,white,flake*paintMark) * aggregate;
      }
    }else`

export const courtRelief = `
      if(hardCourt || converted) {
        vec2 granular=mix(normalA,normalB,course);
        bump=mix(granular,chips,closeGrain*.65)*(converted?.62:.39);
        float paint=smoothstep(.4,.69,diffuseColor.g);
        roughnessFactor=clamp((converted?.92:.9)+.1*(arm.g-.6)-.025*paint,.815,.97);
        groundSpecular=converted?.19:.13;
        diffuseColor.rgb*=1.+closeGrain*clamp((fineTar-.10)*1.42,-.15,.185);
      }
`
