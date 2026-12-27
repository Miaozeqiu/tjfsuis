import * as T from 'three'

// Keep the sill and the arch in step, even on narrow residence bays.
export const reveal = (w: number, h: number) => Math.min(0.245, w * 0.067, h * 0.074)

// One indexed stone surround per profile, shared by every bay of that size.
// The path runs from the right jamb, across the lintel to the left jamb.
export function sash(w: number, h: number, arch: number) {
  const points: number[] = [],
    tri: number[] = [],
    colors: number[] = []
  const lip = reveal(w, h)
  const profile = [
    [0, -0.5, 0.39],
    [0, 0.77, 0.65],
    [0.13, 0.94, 0.96],
    [0.91, 0.94, 1],
    [1, 0.85, 0.9],
    [1, -0.52, 0.79],
  ]
  function section(x: number, y: number, dx: number, dy: number, join = true) {
    const base = points.length / 3
    profile.forEach(([width, z, l], j) => {
      points.push(x + lip * width * dx, y + lip * width * dy, z * lip)
      colors.push(l, l * 0.976, l * 0.94)
      if (!base || !j || !join) return
      const a = base + j,
        b = a - profile.length
      tri.push(b - 1, b, a - 1, b, a, a - 1)
    })
  }
  section(w / 2, -h / 2, 1, 0)
  if (arch > 0) {
    for (let i = 0; i <= 16; i++) {
      const a = (i * Math.PI) / 16
      const n = new T.Vector2(arch * Math.cos(a), w * 0.5 * Math.sin(a)).normalize()
      section(w * 0.5 * Math.cos(a), h * 0.5 - arch + arch * Math.sin(a), n.x, n.y)
    }
  } else {
    // Mitre the two top corners, splitting normals at the joint so that
    // light from the lintel cannot roll down the sides of the opening.
    for (const side of [1, -1]) {
      section((side * w) / 2, h / 2, side, 1)
      section((side * w) / 2, h / 2, side, 1, false)
    }
  }
  section(-w / 2, -h / 2, -1, 0)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}

// A little stage behind the glass. Parallax is clamped near the jambs;
// blinds, desk lamps and the panorama sit at different optical depths.
export const softGlass = `
  vec2 eyeShift=clamp(slope,vec2(-1.8),vec2(1.8));
  vec2 roomUV=panel+eyeShift*.33/size;
  vec2 clothUV=panel+eyeShift*.12/size;
  float warmRoom=step(.972,seed)*step(style,1.5);
  float paneHeight=clamp(panel.y,0.,1.);
  vec3 slate=mix(vec3(.029,.048,.082),vec3(.089,.147,.211),paneHeight);
  vec3 amber=mix(vec3(.23,.115,.081),vec3(.73,.446,.23),paneHeight);
  vec3 roomBase=mix(slate,amber,warmRoom);
  vec3 roomPaint=roomBase;
  float ledge=smoothstep(.20,.225,roomUV.y);
  roomPaint*=.69+.31*ledge;
  float sideShade=smoothstep(0.,.09,min(roomUV.x,1.-roomUV.x));
  roomPaint*=.62+.38*sideShade;
  float slatY=.89-.34*fract(seed*26.);
  float hasBlind=step(.36,fract(seed*7.));
  float lower=clothUV.y-slatY;
  float lamella=.75+.09*cos(lower*80.)*close;
  vec3 slatColor=mix(vec3(.165,.183,.267),vec3(.72,.53,.30),warmRoom)*lamella;
  roomPaint=mix(roomPaint,slatColor,hasBlind*smoothstep(-.009,.009,lower)*.67);
  float drape=abs(clothUV.x-.5)+.045*cos(4.*clothUV.y);
  roomPaint=mix(roomPaint,vec3(.65,.54,.45)*(.59+.085*cos(clothUV.x*68.)),(1.-hasBlind)*smoothstep(.35,.39,drape)*.41);
  vec2 lamp=(roomUV-vec2(.21+fract(seed*17.)*.57,.34))*vec2(size.x/size.y,1.);
  float shade=1.-smoothstep(0.,.011,max(abs(lamp.y)-.054,abs(lamp.x)+lamp.y*.36-.062));
  float stand=(1.-smoothstep(.004,.012,abs(lamp.x)))*step(-.16,lamp.y)*step(lamp.y,0.);
  float lamps=step(.88,fract(seed*31.))*step(size.y,7.)*step(style,1.5);
  float desk=1.-smoothstep(.176,.187,roomUV.y);
  vec3 oak=mix(vec3(.084,.035,.027),vec3(.49,.242,.12),smoothstep(.15,.167,roomUV.y));
  roomPaint=mix(roomPaint,oak,desk*lamps);
  stand=max(stand,(1.-smoothstep(.05,.064,abs(lamp.x)))*(1.-smoothstep(.008,.018,abs(lamp.y+.151))));
  roomPaint+=vec3(1.,.57,.16)*lamps*(shade+stand*.43+.52*exp(-64.*dot(lamp,lamp)));
  // Small books sit on the desk inside the jambs. Their parallax follows
  // the room, while the reflected sky remains on the surface of the glass.
  if(style<1.5&&size.y<7.&&close>.01){
    float books=step(.65,fract(seed*4.87));
    float bookX=(roomUV.x-(fract(seed*17.)>.5?.176:.575))*22.;
    float bookId=floor(bookX);
    float choice=fract(seed*36.+bookId*.632);
    float bookY=roomUV.y-.18;
    float spine=(1.-smoothstep(.37,.49,abs(fract(bookX)-.5)))*step(0.,bookId)*step(bookId,4.);
    spine*=smoothstep(-.004,.004,bookY)*(1.-smoothstep(.094,.105,bookY-choice*.091));
    vec3 cover=mix(vec3(.022,.213,.184),vec3(.936,.293,.106),choice);
    cover+=vec3(.45,.32,.19)*(1.-smoothstep(.003,.014,abs(bookY-.035)));
    roomPaint=mix(roomPaint,oak,(1.-lamps)*books*desk);
    roomPaint=mix(roomPaint,cover,spine*books);
  }
  // At street scale a row of windows should share a sky, with the
  // individual rooms gradually becoming legible on approach.
  roomPaint=mix(roomBase*(.935+.13*seed),roomPaint,close);
  // A low sky reflection preserves the warm interior. At oblique angles
  // let the blue sky and trees take over before the frame is composed.
  float coat=.18+.32*grazing+.046*paneHeight-.085*warmRoom;
  vec3 glass=mix(roomPaint,outside*vec3(.645,.696,.746),coat);
  if(style>1.5)glass=mix(glass,inside,entry?.66:.37);
  // One broad sliding reflection. Keep it on the glass, clear of the frame.
  float glint=abs(.73*panel.x+.37*panel.y+.28*eyeShift.x+.08*eyeShift.y+.11*sin(bearing)-.56);
  float reflectionBand=1.-smoothstep(.026,.19,glint);
  glass+=vec3(.036,.049,.063)*reflectionBand*(.41+.59*panel.y)*mix(.36,1.,close);
  glass*=.42+.58*smoothstep(.01,.31,edge);
  float span=size.y-cap;
  if(style<1.5){
    bool gallery=size.y>7. && cap>2.;
    float panes=gallery?count:(size.x>3.65?min(count,4.):2.);
    bar=abs(fract(panel.x*panes+.5)-.5)*size.x/panes;
    // Multi-storey windows have projecting rails at the actual landings.
    // Only draw the fanlight joint or a normal classroom transom here.
    crossbar=abs(q.y-(cap>size.x*.27 || size.y>7. ? span : size.y*.68));
    if(gallery){
      // The deep reveals on the two landmarks carry the actual rails.
      // A warm pendant hangs behind each bay, with a different parallax
      // from the sky reflection on the outside of the glass.
      vec2 lampPos=roomUV*size-vec2(.5*size.x,.50*span);
      float cord=(1.-smoothstep(.01,.052+aa.x,abs(lampPos.x)))*smoothstep(.15,.2,lampPos.y);
      float bulb=length(lampPos*vec2(1.,.87));
      glass*=1.-.48*cord;
      glass+=vec3(.93,.49,.153)*(.23*exp(-2.4*bulb*bulb)+1.-smoothstep(.36,.46+aa.x,bulb));
      if(q.y>span){
        vec2 fan=vec2(q.x-size.x*.5,q.y-span);
        float arc=atan(fan.y,fan.x);
        float petal=abs(sin(6.*arc));
        vec3 tint=mix(vec3(.058,.367,.411),vec3(.96,.44,.096),step(.5,cos(2.*arc)));
        tint=mix(tint,vec3(.94,.66,.233),1.-smoothstep(1.05,1.14,length(fan)));
        glass=mix(glass,tint,.58);
        bar=petal*length(fan)/6.;
      }
    }else if(q.y>span && cap>.34*size.x){
      vec2 fan=vec2(q.x-size.x*.5,q.y-span);
      bar=min(bar,abs(abs(fan.x)-fan.y)*.707);
    }
  }
  float rail=min(bar,crossbar);
  float jamb=min(.084,.046*size.x);
  float railWidth=clamp(.019*size.x,.036,.081);
  float pixel=max(aa.x,aa.y);
  // Integrate both edges of the strip over a pixel. Use separate
  // footprints so a receding side wall cannot thicken the horizontal rails.
  vec4 delta=vec4(bar,crossbar,min(q,size-q));
  vec4 halfWidth=vec4(railWidth,railWidth,jamb,jamb);
  vec4 footprint=aa.xyxy*mix(1.39,.77,close);
  vec4 coverage=smoothstep(-footprint,footprint,halfWidth-delta)
               -smoothstep(-footprint,footprint,-halfWidth-delta);
  vec2 strips=max(coverage.xy,coverage.zw);
  float trimMask=strips.x+strips.y-strips.x*strips.y;
  if(cap>0.) trimMask=max(trimMask,(1.-smoothstep(jamb,jamb+pixel,edge))*min(1.,jamb/pixel));
  vec3 enamel=style>1.5 || size.y>7.
    ? mix(vec3(.06,.091,.122),vec3(.22,.24,.26),smoothstep(.0,.1,edge))
    : mix(vec3(.235,.209,.196),vec3(.59,.52,.45),smoothstep(.0,.1,edge));
  enamel+=vec3(.10,.09,.075)*(1.-smoothstep(.005,.029+pixel,abs(rail-railWidth*.64)))*close;
  color=mix(glass,enamel,trimMask);
  color*=mix(.55,1.,sky);
`
