import * as T from 'three'
import atlas from './atlas.json'
import { frontLights, stackedSash } from './mainStonework'
import { interiorShader, type RoomUse } from './interiors'

import type { WindowMirror } from './windowMirror'
type Maps = Record<string, T.Texture>

// Local reflection probes are views from just outside each elevation, at
// 90 degrees vertical FOV. At grazing angles continue into the HDR sky.
export function glass(maps: Maps, mirror: WindowMirror, use: RoomUse | 'clear' | 'plain' = 'plain') {
  const housing = use === 'residence', clear = use === 'clear'
  const rooms = !!maps.interiors && !clear && use !== 'plain'
  return new T.ShaderMaterial({
    transparent: clear,
    uniforms: {
      ...mirror.uniforms,
      ...(rooms ? { roomAtlas: { value: maps.interiors } } : {}),
      filmGrain: { value: maps.render },
      ...Object.fromEntries(['south', 'north', 'east', 'west', 'sky'].map((k) => [k, { value: maps[k] }])),
    },
    vertexShader: `
    attribute vec4 room;
    ${rooms ? 'attribute vec4 paneRoom; flat varying vec4 chamber;' : ''}
    flat varying vec4 bay;
    varying vec3 world, outward;
    varying vec2 pane;
    void main(){
      bay=room; pane=uv;
      ${rooms ? 'chamber=paneRoom;' : ''}
      world=position;
      outward=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    ${rooms ? 'flat varying vec4 chamber;\n' + interiorShader : ''}
    uniform sampler2D south,north,east,west,sky,reflectedCourt,filmGrain;
    uniform float mirrorMix;
    uniform mat4 mirrorMatrix;
    uniform vec4 mirrorPlane;
    flat varying vec4 bay;
    varying vec3 world,outward;
    varying vec2 pane;
    void main(){
      vec2 size=bay.xy;
      float seed=bay.z, cap=bay.w;
      vec2 xy=(pane-.5)*size;
      // Keep the per-pane type flat across oblique triangles. Negative
      // codes select an entry (-1), clear door (-2), oculus (-3) or
      // upper gallery (-4), draped porch (-5), clear clerestory (-6)
      // or a landing at the end of the teaching wing (-7).
      // Positive values are arch heights.
      // Round lights share the four-corner mirror probe of the other bays.
      if(abs(cap+3.)<.5 && length(pane-.5)>.5)discard;
      if(cap>0. && xy.y>size.y*.5-cap && length(vec2(2.*xy.x/size.x,(xy.y-size.y*.5+cap)/cap))>1.)discard;
      bool readingRoom=abs(world.x)<41.1 && world.z< -47. && world.z> -79. && cap>=0.;
      vec3 N=normalize(outward), V=normalize(cameraPosition-world);
      vec3 X=vec3(N.z,0.,-N.x);
      float normalEye=max(.025,dot(N,V));
      vec2 ray=-vec2(dot(X,V),V.y)/normalEye;
      // Ray-box intersection in window-local metres. Side walls, ceiling
      // lights and blinds occupy three distinct planes behind the sash.
      vec2 radius=.5*size+vec2(.73,.36);
      vec2 dst=(radius-sign(ray)*xy)/max(abs(ray),vec2(.0001));
      float back=3.4+1.9*seed;
      float t=min(min(dst.x,dst.y),back);
      vec2 hit=xy+t*ray;
      float lit=step(.88,fract(seed*13.3));
      vec3 inside=mix(vec3(.040,.057,.066),vec3(.20,.155,.097),lit)*(.42+.78*seed);
      if(t==back){
        inside*=.67+.33*step(.12,fract(hit.x*.66+seed));
        inside*=1.-.39*step(hit.y,-.72);
      }else if(dst.y<dst.x){
        inside*=ray.y<0.?.39:1.2;
        float lamp=step(abs(hit.x),.61)*step(abs(t-2.35),.115)*step(0.,ray.y);
        inside+=lamp*vec3(.84,.82,.75)*(.18+.73*lit);
      }else inside*=.4+.53*exp(-.7*t);
      float furnished=0.;
      ${rooms ? `
      // Fade on the actual projected footprint, so zooming in restores
      // the same room without an extra pass or any new scene objects.
      vec2 footprint=vec2(length(fwidth(xy)),length(fwidth(ray)));
      furnished=step(1.,chamber.z)*(1.-smoothstep(.064,.19,footprint.x))
                 *smoothstep(.12,.34,normalEye);
      if (furnished>0.) {
        inside=mix(inside,roomView(chamber,xy,ray,size.y,footprint),furnished);
      }
      ` : ''}
      vec2 shade=pane+ray*.16/size;
      float fold=.67+.23*sin(shade.x*87.+seed*52.)+.09*sin(shade.x*179.);
      float curtain=step(.53,seed)*step(min(shade.x,1.-shade.x),.24*fract(7.*seed));
      float blind=step(.65,fract(5.3*seed))*step(.46+.44*seed,shade.y);
      vec3 clothTint=vec3(.26,.24,.195);
      ${rooms && use === 'classroom' ? `
      // P43. Muted blue drapes run along the courtyard windows.
      clothTint=mix(clothTint,vec3(.098,.176,.213),furnished);
      ` : ''}
      inside=mix(inside,clothTint*fold,curtain);
      float slat=.78+.17*sin(132.*shade.y)*(1.-smoothstep(.006,.027,fwidth(shade.y)));
      inside=mix(inside,vec3(.28,.29,.27)*slat,blind*(1.-.74*furnished));
      ${
        housing
          ? `
      // The light, full-height fabric visible behind the balcony doors in P47.
      float drape=1.-smoothstep(-.025,.025,shade.x-(.08+.59*fract(seed*7.33)));
      float gauze=step(.63,seed);
      vec3 cloth=mix(vec3(.38,.348,.29),vec3(.29,.335,.36),step(.55,fract(seed*42.)));
      inside=mix(inside,cloth*fold*.71,max(drape*.82,gauze*.38)*(1.-.41*furnished));
      `
          : ''
      }
      if(readingRoom){
        // Slats sit about a handspan behind the glass. Their cords and
        // metal fittings belong to the blinds, so both move with parallax.
        vec2 behind=xy+ray*.123;
        float extent=.81-.51*fract(seed*51.);
        float shadeHeight=(.5-extent)*size.y;
        float open=step(.16,fract(seed*23.));
        float rail=smoothstep(-.01,.015,behind.y-shadeHeight)*open;
        float slatCoord=behind.y/.039+seed*32.;
        float stripe=.5+.5*cos(6.283*slatCoord);
        float visibility=1.-smoothstep(.27,.92,fwidth(slatCoord));
        float strings=1.-smoothstep(.003,.012+fwidth(behind.x),abs(abs(behind.x)-size.x*.31));
        vec3 fabric=mix(vec3(.066,.077,.059),vec3(.106,.116,.091),seed);
        fabric*=.81+.74*(stripe-.5)*visibility-.24*strings;
        fabric*=.72+.31*smoothstep(-.5,.8,-behind.y);
        inside=mix(mix(vec3(.022,.025,.021)+.21*inside,inside,furnished),fabric,rail*(1.-.13*furnished));
        float tube=(1.-smoothstep(.16,.20,abs(mod(hit.x+1.5,3.)-1.5)))*
          (1.-smoothstep(.08,.124,abs(t-1.46)))*step(0.,ray.y)*step(dst.y,dst.x);
        inside+=vec3(.78,.73,.54)*tube*(1.-rail)*step(.25,seed)*(1.-furnished);
      }
      if(cap< -2.5 && cap> -4.5){
        // The upper gallery behind the hall lights is continuous across
        // mullions. Keep its shadows fixed in world space across panes.
        float screen=world.z+ray.x*t*X.z;
        float fold=.77+.15*sin(screen*19.)+.08*sin(screen*43.);
        float fabric=smoothstep(.18,.43,sin(screen*.98+.15));
        inside=mix(vec3(.032,.034,.036),vec3(.135,.125,.11)*fold,fabric*.64);
      }else if(cap<0.){
        float rear=step(back,t);
        float panel=abs(fract(hit.x/1.34+.5)-.5);
        float mullion=(1.-smoothstep(.019,.035,panel))+(1.-smoothstep(.03,.056,abs(hit.y-.83)));
        vec3 transom=mix(vec3(.033,.051,.057),vec3(.163,.173,.157),step(.83,hit.y));
        vec3 rearDoor=mix(transom,vec3(.28,.27,.245),min(1.,mullion));
        float floorView=step(dst.y,dst.x)*step(ray.y,0.);
        vec3 lobby=mix(vec3(.082,.079,.063),vec3(.113,.104,.083),floorView);
        float stripLight=step(abs(hit.x),.74)*step(abs(t-2.62),.085)*step(0.,ray.y)*step(dst.y,dst.x);
        inside=mix(lobby+vec3(.52,.498,.438)*stripLight,rearDoor,rear);
      }
      // On the south-facing main building a single run of classrooms
      // shares a blind fabric, but the drop and the pull vary by room.
      // Evaluate on a second plane, so a side view can see behind the edge.
      vec3 bayCentre=world-X*xy.x-vec3(0.,xy.y,0.);
      bool mainBuilding=cap>=0. && abs(bayCentre.x)<44.7 && abs(bayCentre.z-10.)<20.;
      bool teachingBay=mainBuilding && bayCentre.y>4.72;
      bool groundArch=mainBuilding && cap>0. && !teachingBay;
      bool southStack=teachingBay && N.z>.98 && bayCentre.z>9.2 && size.x>2.75;
      if(teachingBay){
        vec2 behind=xy+ray*.235;
        float floorId=floor((world.y-xy.y)*.32);
        float useBlind=step(.44,fract(seed*31.73));
        float drop=(.5-.86*fract(seed*18.21))*size.y;
        float slat=behind.y/.042;
        float filterWidth=length(fwidth(behind));
        float shadeEdge=.005+.49*filterWidth;
        float cover=smoothstep(-shadeEdge,shadeEdge,behind.y-drop)*useBlind;
        float openEdge=abs(behind.x)-(.5*size.x+.036);
        cover*=1.-smoothstep(-shadeEdge,shadeEdge,openEdge);
        float pleat=cos(6.283185*slat)*(1.-smoothstep(.25,1.,fwidth(slat)));
        float bottom=(1.-smoothstep(.008,.016+shadeEdge,abs(behind.y-drop)))*min(1.,.019/shadeEdge);
        vec3 fabric=mix(vec3(.222,.231,.209),vec3(.31,.254,.189),fract(floorId*.618));
        fabric*=(.69+.41*fract(seed*6.73))*(.92+.14*pleat-.58*bottom);
        inside=mix(inside,fabric,cover);
        // The wall across the room opens to an indoor corridor.
        inside*=mix(mix(.52,1.11,smoothstep(.105,.83,fract(seed*87.3))),1.,furnished);
      }else if(groundArch){
        // P37–38. Dark lower lights, with a pale band behind the middle
        // row of the wing windows. Fix its height to the springing, not
        // the ground, as the portico has its own sill and a taller arch.
        float wing=step(23.5,abs(bayCentre.x));
        float bandY=size.y*.5-cap-xy.y;
        float filterW=.009+min(.15,.63*fwidth(bandY));
        float band=1.-smoothstep(.155-filterW,.155+filterW,abs(bandY-.611));
        float fall=1.-smoothstep(.05,1.52,bandY);
        vec2 cloth=xy+ray*.138;
        float wave=cloth.x*84.+seed*11.;
        float pleat=sin(wave)*(1.-smoothstep(1.,3.1,fwidth(wave)));
        float cover=mix(.21+.32*seed,.94,wing*band);
        vec3 textile=mix(vec3(.139,.145,.142),vec3(.243,.254,.244),fall);
        textile+=vec3(.026,.024,.022)*pleat;
        textile=mix(textile,vec3(.51,.522,.492),wing*band);
        inside=mix(inside,textile,cover*(1.-.82*furnished*(1.-wing*band)));
      }
      // Individual lights have slight differences in plane and curvature.
      // Anchor the displacement to the glazing bars, including the high rail.

      vec2 edge=(.5-abs(pane-.5))*size;
      vec2 distortion=vec2(0.);
      if(cap>=0.){
        float count=size.x>2.75?4.:3.;
        float crossbar=cap>0.?1.-cap/size.y:.688;
        float split=.5*crossbar;
        float gridX=pane.x*count;
        if(southStack){
          // W01. Split the glass normal at the actual rails and the
          // narrow flanking sashes. The arched fanlight has two panes.
          crossbar=cap>0.?crossbar:${stackedSash.transom};
          split=crossbar*(cap>0.?.49:${stackedSash.lower});
          if(size.x>4.){
            vec2 post=bayCentre.z>20.?vec2(${frontLights.wing.inner},${frontLights.wing.outer})
                                        :vec2(${frontLights.tower.inner},${frontLights.tower.outer});
            float x=abs(xy.x);
            float sidelight=(x-post.y)/max(.01,size.x*.5-post.y);
            gridX=x<post.x?2.+2.*xy.x/post.x:(xy.x<0.?-sidelight:4.+sidelight);
            float dist=x<post.x?post.x-x:x-post.y;
            edge.x=min(edge.x,max(0.,dist));
          }else if(cap>0. && pane.y>crossbar)gridX*=.5;
        }
        float gridY=pane.y<split?pane.y/split:pane.y<crossbar?1.+(pane.y-split)/(crossbar-split)
                                                              :2.+(pane.y-crossbar)/(1.-crossbar);
        vec2 grids=vec2(gridX,gridY);
        vec2 lightId=floor(grids);
        vec2 bow=fract(grids)-.5;
        vec2 offset=sin(vec2(4.74,8.31)*lightId+lightId.yx*12.34+seed*56.);
        distortion=.0054*offset+.018*bow*(1.-3.7*bow.yx*bow.yx);
        if(readingRoom)distortion*=.16;
        if(teachingBay)distortion*=.31;
      }
      vec3 R=reflect(-V,normalize(N+X*distortion.x+vec3(0.,distortion.y,0.)));
      vec2 st=.5+vec2(-dot(X,R)/3.,R.y*.5)/normalEye;
      // For the long, south-facing classrooms, the far plane is the
      // avenue across the square. Shift the reflection along its sightline.
      if(teachingBay && N.z>.9) {
        float travel=max(42.,113.-world.z);
        st+=vec2(-world.x/3.,(world.y-6.5)*.5)/travel;
      } else st+=vec2(dot(X,world)*.003,(world.y-6.5)*.009);
      vec3 court;
      if(N.z>.5)court=texture2D(south,st).rgb;
      else if(N.z<-.5)court=texture2D(north,st).rgb;
      else if(N.x>.5)court=texture2D(east,st).rgb;
      else court=texture2D(west,st).rgb;
      float fade=smoothstep(.40,.49,max(abs(st.x-.5),abs(st.y-.5)));
      vec3 env=texture2D(sky,vec2(.5+atan(R.z,R.x)*.159155,.5+asin(clamp(R.y,-1.,1.))*.31831)).rgb;
      vec3 reflection=mix(court,env/(.63+env),fade);
      if(mirrorMix>0. && dot(N,mirrorPlane.xyz)>.99 && abs(dot(world,mirrorPlane.xyz)-mirrorPlane.w)<.11){
        vec4 clip=mirrorMatrix*vec4(world,1.);
        vec2 uvMirror=clip.xy/clip.w*.5+.5;
        vec2 margin=min(uvMirror,1.-uvMirror);
        // Slight glass bowing breaks the continuous reflection at each sash.
        uvMirror+=distortion*vec2(-.53,.94)+.00085*sin((pane-.5)*vec2(5.4,6.1)+seed*2.);
        float blur=(readingRoom?-.48:.08)+.37*seed+.53*pow(1.-normalEye,3.);
        vec3 local=texture2D(reflectedCourt,uvMirror,blur).rgb;
        reflection=mix(reflection,local,mirrorMix*smoothstep(0.,.09,min(margin.x,margin.y)));
      }
      // Dirt remains attached to each light as the reflected scene moves.
      // Use real metres for the fall below the head and dust at the gasket.
      vec2 sheet=xy+vec2(seed*3.785,seed*1.911);
      float flecks=texture2D(filmGrain,sheet*1.19).g;
      float runs=texture2D(filmGrain,sheet*vec2(3.65,.26)).g;
      float deposit=exp(-8.*max(0.,pane.y*size.y-.063))+.53*exp(-13.*max(0.,edge.x-.054));
      float weather=clamp(.92-1.64*flecks-.82*runs,0.,.67);
      float dust=(.098*weather+.083*deposit)*(.48+.69*seed)*(1.-smoothstep(9.,42.,length(cameraPosition-world)));
      vec3 veil=vec3(.36,.326,.264)*(.56+.9*flecks);
      reflection=mix(reflection,veil,dust);
      float f=.142+.76*pow(1.-normalEye,4.);
      // A second, faint reflection at the inner pane separates the
      // gasket from the visible room, most noticeably at a grazing angle.
      float film=1.-smoothstep(.015,.076,min(edge.x,edge.y));
      f+=.071*film+.042*seed;
      if(teachingBay){
        // The upper panes see more sky. Within each bay let the room
        // show through front-on without washing out oblique reflections.
        float high=smoothstep(6.,29.,world.y);
        reflection*=mix(vec3(.79,.83,.8),vec3(.92,.984,.965),high);
        f*=mix(.54+.51*fract(seed*23.7),1.,smoothstep(.13,.77,1.-normalEye));
        // The return wings screen the top of the inner court. Resolve
        // the skylight visible below the soffit for each pane.
        float aperture=smoothstep(.09,.56,min(edge.x,edge.y));
        f*=mix(.64,1.,aperture);
      }
      // Keep reflected trees and passers-by, but a nearly head-on view
      // transmits substantially more of the room than a grazing view.
      float coated=.062+.022*seed+.074*film+.82*pow(1.-normalEye,4.);
      float weight=mix(f+.046*seed,coated,furnished);
      vec3 color=mix(inside*vec3(.75,.92,1.),reflection*vec3(.75,.93,1.04),weight);
      if(cap>=0.){
        // Contact shade from the reveal and the projecting stone head.
        float head=size.y*(1.-pane.y);
        if(cap>.0)head-=cap*(1.-sqrt(max(0.,1.-4.*pow(abs(pane.x-.5),2.))));
        float shelter=.18*exp(-8.*max(0.,head))+.14*exp(-12.*edge.x);
        // The inner pane is backed by a dark room even under a bright
        // sky. Strong grazing reflections remain at the edges of the court.
        float clear=1.-smoothstep(.43,.92,normalEye);
        if(readingRoom){
          float fresnel=.243+.45*pow(1.-normalEye,3.)+.066*seed;
          fresnel=mix(fresnel,coated+.026,furnished);
          reflection*=vec3(.96,.873,.741);
          color=mix(inside*vec3(.87,.95,.92),reflection*vec3(.89,.952,.981),fresnel);
          color*=mix(vec3(.86,.91,.94),vec3(1.),clear)*(1.-shelter);
        }else {
          // The tall south bays see the open forecourt and pale stone
          // paving. Preserve darker jambs and the shaded inward returns.
          float south=mainBuilding?smoothstep(.4,.96,N.z):0.;
          vec3 normalTint=mix(vec3(.548,.638,.677),vec3(.875,.968,.945),south);
          if(groundArch){
            float porch=1.-smoothstep(10.4,13.7,abs(bayCentre.x));
            normalTint=mix(vec3(.99,1.02,.978),vec3(.644,.732,.825),porch);
          }
          color*=mix(normalTint,vec3(.96,1.,1.025),clear)*(1.-shelter);
        }
      }
      color=mix(color,veil,dust*.69);
      color*=.54+.46*smoothstep(0.,.18,min(edge.x,edge.y));
      ${
        housing
          ? `
      float haze=1.-exp(-pow(length(cameraPosition-world)*.00061,2.));
      color=mix(color,vec3(.55,.67,.8),haze);
      `
          : ''
      }
      gl_FragColor=vec4(color,1.);
      ${
        clear
          ? `
      if (abs(cap+5.)<.5) {
        // The porch curtain is hung just behind the outer glass. Pleats
        // stay fixed on the rail as the viewer moves past the return.
        float u=xy.x+ray.x*.112;
        float drape=u+.006*sin(4.*xy.y+seed*6.)+.004*sin(u*17.+xy.y*5.);
        float pleat=sin(38.*drape+seed*11.);
        float fold=.81+.135*pleat+.07*sin(79.*drape)-.078*pow(max(0.,-pleat),3.);
        float shade=smoothstep(.016,.14,min(edge.x,edge.y));
        vec3 linen=mix(vec3(.24,.214,.157),vec3(.33,.325,.29),seed)*fold;
        color=mix(linen,reflection,.19+.54*pow(1.-normalEye,3.))*(.55+.45*shade);
        gl_FragColor=vec4(color,1.);
      }
      // These panes have a modelled interior. Blend its
      // radiance through the glass and transition to opaque probes beyond
      // the furniture range. Depth still terminates at the glazing.
      bool clerestory=abs(cap+6.)<.5;
      if(abs(cap+2.)<.5 || clerestory){
        float farView=smoothstep(37.,54.,distance(cameraPosition,world));
        float weight=.125+.77*pow(1.-normalEye,4.)+.028*seed;
        float opacity=mix(weight+.085+.63*dust,1.,farView);
        vec3 coat=reflection*vec3(.77,.89,.98)*weight+vec3(.003,.008,.008)+veil*dust*.63;
        if (clerestory) {
          // A tall light without blinds sees the unsaturated HDR reflection.
          // Preserve the sun instead of flattening it into the LDR probe.
          float glare=max(0.,env.r-1.51);
          float reveal=smoothstep(.008,.068,min(edge.x,edge.y));
          float glow=max(0.,env.r-.46);
          vec3 glint=(glare*vec3(.98,.753,.39)+glow*vec3(.22,.146,.056))*reveal;
          coat+=glint;
          color+=glint;
          opacity=max(opacity,min(.94,glare+.21*glow));
        }
        gl_FragColor=vec4(mix(coat,color,farView)/opacity,opacity);
      }
      `
          : ''
      }
      #include <colorspace_fragment>
    }`,
  })
}

// The marks start at the ends of the actual drip edge. Sample a second,
// anisotropic frequency in world metres to break up repeating brick tiles.
function patch(sample: number[]) {
  const [x, y, w, h] = sample
  return 'vec4(' + [x / 1536, 1 - y / 1024, w / 1536, -h / 1024].join(',') + ')'
}
function weather(
  material: T.MeshStandardMaterial,
  grain: T.Texture,
  entry: T.Texture,
  aerial: T.Texture,
  brick: boolean,
) {
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':weather'
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.uniforms.weatherGrain = { value: grain }
    shader.uniforms.entryTile = { value: entry }
    if (brick) shader.uniforms.northGable = { value: aerial }
    shader.vertexShader =
      'attribute vec3 drip; varying vec3 fall;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n fall=drip;')
    shader.fragmentShader =
      'uniform sampler2D weatherGrain,entryTile,northGable; varying vec3 fall;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 point=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec2 slopeUV=vec2(point.x+point.z,point.y);
      bool libraryWall=abs(point.x)<41.2&&point.z< -47.&&point.z> -79.;
      // P37. Preserve the camera-visible grain and joint spacing within
      // each material. Mirrored repeats and an explicit mip limit keep
      // the atlas gutters and unrelated neighbouring photographs out.
      if(point.z>8.51 && point.z<9.52 && abs(point.x)<24. && point.y<8.91){
        vec4 tile=${brick ? ' ' + patch(atlas.porchBrick) : 'point.y>4.77?' + patch(atlas.lintel) + ':' + patch(atlas.porchAshlar)};
        vec2 scale=${brick ? 'vec2(1.59,1.95)' : 'point.y>4.77?vec2(2.83,.78):vec2(2.21,3.13)'};
        vec2 coords=slopeUV/scale;
        vec2 uvTile=tile.xy+abs(fract(coords*.5)*2.-1.)*tile.zw;
        float footprint=length(fwidth(coords)*tile.zw*vec2(1536.,1024.));
        vec3 sampleColor=textureLod(entryTile,uvTile,clamp(log2(max(1.,footprint)),0.,2.28)).rgb;
        ${
          brick
            ? `diffuseColor.rgb*=vec3(.55)+sampleColor*vec3(4.5,12.,14.);`
            : `
        if(vColor.r>.49 && vColor.r<.54){
          diffuseColor.rgb=mix(diffuseColor.rgb,sampleColor*1.67,.56);
        }else if(point.y>4.77 && abs(point.x)>3.8 && vColor.r>.62){
          diffuseColor.rgb=mix(diffuseColor.rgb,sampleColor*1.82,.48);
        }`
        }
      }
      ${
        brick
          ? `
      if(abs(point.x)<44.7 && abs(point.z-10.)<20.){
        // W01. Two unobstructed vertical strips of the central red piers.
        // Keep image-space window edges out of the brick and retain the
        // mortar normals and the high frequencies of the measured albedo.
        vec2 rel=abs(fract(slopeUV/vec2(3.74,41.8)+.41)*2.-1.);
        vec2 tap=mix(vec2(16.,109.)+vec2(14.,282.)*rel,
                     vec2(109.,127.)+vec2(21.,220.)*rel,step(0.,point.x));
        vec3 kiln=textureLod(entryTile,vec2(tap.x/1536.,1.-tap.y/1024.),.78).rgb;
        float farBrick=smoothstep(3.,43.,length(vViewPosition));
        float lightness=clamp(dot(diffuseColor.rgb,vec3(.9,2.7,2.1)),.48,1.68);
        vec3 fired=kiln*vec3(1.72,1.8,1.64)*(.67+.33*lightness);
        diffuseColor.rgb=mix(diffuseColor.rgb,fired*(1.-.21*step(23.7,abs(point.x))),.29+.22*farBrick);
        // Per-stretcher variation and pale, recessed mortar on the east
        // and west wings. Derive both from the clay scan, not the photo.
        vec2 brickGrid=masonryUV*vec2(5.,14.);
        brickGrid.x+=.5*mod(floor(brickGrid.y),2.);
        float kilnStep=fract(52.982*fract(dot(floor(brickGrid),vec2(.06711056,.00583715))));
        float closeWall=1.-smoothstep(9.,52.,length(vViewPosition));
        float bed=(1.-smoothstep(.246,.456,textureGrad(heightTile,masonryUV,ux,uy).r))*closeWall;
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.87,.814,.77),vec3(1.125,1.18,1.17),kilnStep),closeWall);
        diffuseColor.rgb*=vec3(1.014,1.111,.892);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.325,.246,.186),.59*bed);
      }else if(libraryWall){
        // B05, unobstructed brick on the gable between the oculus and
        // the left-hand raking cornice. Preserve near-field mortar depth.
        vec2 local=abs(fract(slopeUV/vec2(4.36,2.22))*2.-1.);
        vec2 pix=vec2(130.,508.)+local*vec2(51.,28.);
        vec3 fired=textureLod(northGable,vec2(pix.x/1280.,1.-pix.y/720.),0.).rgb;
        // Use the colour of the actual fired clay for each stretcher.
        // The 5-by-14 bond matches the scan. Repeated tiles pick up slightly
        // different iron content, independent of the lighting baked in B05.
        vec2 bond=masonryUV*vec2(5.,14.);
        vec2 kilnId=floor(bond+vec2(.5*mod(floor(bond.y),2.),0.));
        float lottery=fract(52.982*fract(dot(kilnId,vec2(.06711056,.00583715))));
        float nearWall=1.-smoothstep(12.,54.,length(vViewPosition));
        vec3 clay=textureGrad(map,masonryUV,ux,uy).rgb;
        float depth=textureGrad(heightTile,masonryUV,ux,uy).r;
        float joint=(1.-smoothstep(.27,.42,depth))*nearWall;
        vec3 firedTone=clay*vec3(1.64,1.09,.724);
        firedTone*=mix(vec3(1.),mix(vec3(.81,.82,.85),vec3(1.26,1.21,1.16),lottery),nearWall);
        vec3 masonry=mix(firedTone,fired*vec3(1.64,1.82,1.52),.24-.136*nearWall);
        vec3 mortar=vec3(.46,.391,.313)*(.71+1.2*clay.g);
        diffuseColor.rgb=mix(masonry,mortar,.88*joint);
      }`
          : ''
      }
      // Attic cornices and inside corners obscure a large portion of
      // the diffuse hemisphere. Resolve these returns below the metre
      // spacing of the sky probes, independently of the camera position.
      if(abs(point.x)<44.6 && point.z> -9.6 && point.z<29.6){
        float ax=abs(point.x);
        float height=((point.z>9.53 && ax>23.) || ax>35.45)?23.25:37.85;
        // Skylight falls off against the return of the south projection.
        float throat=length(vec2(ax-11.67,point.z-9.));
        float returnAO=exp(-1.78*throat)*smoothstep(9.,10.,point.y);
        float under=height-point.y;
        float eave=step(.0,under)*exp(-1.51*max(0.,under));
        float corner=length(vec2(ax-24.,point.z-9.));
        float recess=exp(-.37*corner)*(1.-smoothstep(21.,24.,point.y));
        float ledge=under-3.65;
        float band=step(.0,ledge)*exp(-2.6*max(0.,ledge));
        diffuseColor.rgb*=(1.-.57*eave-.35*recess-.49*band)*(1.-.49*returnAO);
        ${
          brick
            ? `
        // W01 includes shade. Recover the south-facing clay colours from
        // A17/A18, blending into the lighter wings at the inner returns.
        vec3 wallNormal=normalize(vNormal*mat3(viewMatrix));
        float southFace=smoothstep(.2,.88,wallNormal.z);
        vec3 southClay=mix(vec3(1.89,1.30,2.33),vec3(1.59,1.25,1.84),smoothstep(21.,24.,ax));
        diffuseColor.rgb*=mix(vec3(1.02,1.08,1.01),southClay,southFace);
        `
            : ''
        }
      }
      float mottling=texture2D(weatherGrain,slopeUV/7.63).g;
      float streak=texture2D(weatherGrain,slopeUV*vec2(.81,.075)).g;
      float dust=1.-smoothstep(.18,1.36+mottling,point.y);
      float wet=clamp((.37-mottling)*1.05+(.35-streak)*.49,0.,.37);
      float edge=abs(fall.x)-fall.z;
      float dripLine=exp(-13.*abs(edge-.07))*(.34+1.8*streak);
      float runoff=step(0.,fall.y)*(dripLine*.48*exp(-max(0.,fall.y)*2.1)
        +.49*exp(-max(0.,fall.y)*9.)*(1.-smoothstep(.075,.26,edge)));
      // Water below sill ends and a coarser mineral wash on exposed bays.
      float fluting=texture2D(weatherGrain,slopeUV*vec2(2.92,.181)).r;
      float stains=clamp((.35-fluting)*.94+.62*(.31-mottling),0.,.46);
      if(libraryWall){
        ${
          brick
            ? `
         diffuseColor.rgb*=vec3(1.14,1.18,1.23);
        `
            : `
         vec3 pit=texture2D(weatherGrain,vMapUv*4.13).rgb;
         float soot=texture2D(weatherGrain,slopeUV*vec2(1.83,.19)).g;
         float leak=clamp((.31-soot)*1.71+(.31-streak)*1.08,0.,.44);
         float lip=exp(-4.*abs(point.y-4.4));
         diffuseColor.rgb*=vec3(.986,.952,.91)*(.85+.58*pit.g);
         diffuseColor.rgb*=1.-leak*(.14+.52*lip)-.22*runoff;
        `
        }
      }
      diffuseColor.rgb*=1.-stains*(.32+.79*runoff+.55*dust);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.59,.55),dust)*clamp(1.08-wet-runoff,.43,1.08);
    `,
      )
  }
}

export function facadeMaterials(maps: Maps, mirror: WindowMirror, use?: RoomUse) {
  const brick = new T.MeshStandardMaterial({
    map: maps.faceBrick,
    normalMap: maps.faceNormal,
    roughnessMap: maps.faceArm,
    aoMap: maps.faceArm,
    normalScale: new T.Vector2(0.79, 0.79),
    aoMapIntensity: 1,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 1,
    envMapIntensity: 0.4,
  })
  brick.onBeforeCompile = (shader) => {
    shader.uniforms.heightTile = { value: maps.faceHeight }
    shader.fragmentShader =
      'uniform sampler2D heightTile;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
       vec2 masonryUV=vMapUv;
       vec3 eye=normalize(vViewPosition);
       vec3 N=normalize(vNormal);
       vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
       vec2 ux=dFdx(masonryUV),uy=dFdy(masonryUV);
       // Tangent-space relief of mortar joints. Use explicit gradients
       // so the mip footprint remains stable across neighbouring rays.
       float reach=length(vViewPosition);
       float mortarVisibility=1.;
       if(reach<19.){
         vec3 tangent=normalize(dx*uy.y-dy*ux.y);
         vec3 bitangent=normalize(dy*ux.x-dx*uy.x);
         vec2 shift=vec2(dot(eye,tangent),dot(eye,bitangent))*sign(ux.x*uy.y-ux.y*uy.x);
         shift*=.008*(1.-smoothstep(8.,19.,reach))/max(.27,abs(dot(N,eye)));
         float depth=0.;
         float previousGap=0.;
         for(int j=0;j<9;j++){
            float surface=1.-textureGrad(heightTile,masonryUV,ux,uy).r;
            if(depth>=surface){
              // Interpolate the two hits instead of snapping to a layer.
              float overshoot=depth-surface;
              float f=overshoot/max(.00001,overshoot+previousGap);
              masonryUV+=shift*f/9.;
              depth-=f/9.;
              break;
            }
            previousGap=surface-depth;
            masonryUV-=shift/9.;
            depth+=1./9.;
         }
         #if NUM_DIR_LIGHTS > 0
           // March back toward the actual sun to catch shadows cast by
           // the brick lips on the mortar, below the shadow map resolution.
           vec3 sunRay=directionalLights[0].direction;
           float cosLight=dot(sunRay,N);
           if(cosLight>.035){
             vec2 toSun=vec2(dot(sunRay,tangent),dot(sunRay,bitangent))*sign(ux.x*uy.y-ux.y*uy.x);
             toSun*=.008*depth/max(cosLight,.13);
             float block=0.;
             for(int i=1;i<=5;i++){
               float d=float(i)/5.;
               float field=textureGrad(heightTile,masonryUV+toSun*d,ux,uy).r;
               block=max(block,(depth*(1.-d)+field-1.-.028)*(1.-.55*d));
             }
             mortarVisibility=1.-.71*smoothstep(.01,.21,block)*(1.-smoothstep(7.,19.,reach));
           }
         #endif
       }
       diffuseColor*=textureGrad(map,masonryUV,ux,uy);
     `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
          #include <lights_fragment_end>
          // Cavity response from the same height field as the parallax ray.
          // Include both the upwards skylight lobe and light lost deep in joints.
          float cavity=1.-smoothstep(.17,.69,brickHeight);
          vec3 localN=normal*mat3(viewMatrix);
          if(libraryWall){
            reflectedLight.indirectDiffuse*=vec3(1.21,1.14,1.09);
            vec3 courtN=normal*mat3(viewMatrix);
            float apron=smoothstep(.1,.95,-courtN.z)*smoothstep(63.,77.4,-point.z);
            // Wide, sunlit pavement opposite the stacks fills the shaded
            // elevation. Allow the reveal and inside faces to stay dark.
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.352,.337,.299)*apron*(1.-.26*courtN.y);
          }
          reflectedLight.indirectDiffuse*=(1.-.29*cavity)*clamp(1.+.86*localN.y,.55,1.46);
          reflectedLight.indirectSpecular*=1.-.61*cavity;
          reflectedLight.directDiffuse*=mortarVisibility;
          reflectedLight.directSpecular*=mortarVisibility;
        `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          T.ShaderChunk.roughnessmap_fragment.replace('vRoughnessMapUv', 'masonryUV'),
        )
        .replace('#include <aomap_fragment>', T.ShaderChunk.aomap_fragment.replace('vAoMapUv', 'masonryUV'))
        .replace(
          '#include <normal_fragment_maps>',
          `
        float brickHeight=textureGrad(heightTile,masonryUV,ux,uy).r;
        roughnessFactor=clamp(roughnessFactor-.104*brickHeight+.235*stains+.36*runoff,.44,.96);
        vec3 nBrick=textureGrad(normalMap,masonryUV,ux,uy).xyz*2.-1.;
        nBrick.xy*=normalScale*(libraryWall?.78:1.);
        normal=normalize(tbn*nBrick);
     `,
        )
  }
  const stone = new T.MeshStandardMaterial({
    map: maps.render,
    normalMap: maps.trimNormal,
    normalScale: new T.Vector2(0.32, 0.32),
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.78,
    envMapIntensity: 0.45,
  })
  stone.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 grit=texture2D(map,vMapUv).rgb;
      vec2 chisel=vec2(0.);
      float recess=0.;
      diffuseColor.rgb*=.72+grit*.81;
      if(vColor.r>.49 && vColor.r<.54){
        vec2 coord=vMapUv*2.15;
        vec2 block=coord/vec2(1.17,.54);
        block.x+=.5*mod(floor(block.y),2.);
        vec2 dist=min(fract(block),1.-fract(block))*vec2(1.17,.54);
        float footprint=length(fwidth(coord));
        float line=(1.-smoothstep(.002,.009+footprint*.39,min(dist.x,dist.y)))/(1.+footprint*13.);
        vec2 bevel=1.-smoothstep(vec2(.003),vec2(.018+footprint*.39),dist);
        chisel=sign(fract(block)-.5)*bevel*.42/(1.+footprint*20.);
        recess=line;
        float blockSeed=fract(dot(floor(block),vec2(.831,.316)));
        diffuseColor.rgb*=(1.-.36*line)*(.953+.094*blockSeed);
        diffuseColor.rgb*=1.-.083*max(bevel.x,bevel.y)/(1.+footprint*24.);
      }

   `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
       #include <normal_fragment_maps>
       normal=normalize(normal+tbn*vec3(chisel,0.));
       roughnessFactor=clamp(.51+.43*grit.g+.24*recess+.27*stains,.43,.95);
    `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      if(libraryWall){
        vec3 courtN=normal*mat3(viewMatrix);
        float apron=smoothstep(.1,.95,-courtN.z)*smoothstep(63.,77.4,-point.z);
        float base=1.-smoothstep(4.74,5.26,point.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.356,.323,.303)*apron*(.52+.48*base)*(1.-.22*courtN.y);
      }
    `,
    )
  }
  weather(brick, maps.render, maps.facades, maps.photo, true)
  weather(stone, maps.render, maps.facades, maps.photo, false)
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.29,
    roughness: 0.32,
    envMapIntensity: 0.78,
  })
  // Use the metric size of each face, so a two millimetre roll on an
  // arched rail and a straight extrusion has the same angular width.
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.wearTex = { value: maps.render }
    const vary = 'varying vec2 stockUV;\n'
    shader.vertexShader =
      vary + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstockUV=uv;')
    shader.fragmentShader =
      vary +
      'uniform sampler2D wearTex;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec3 faceDX=dFdx(-vViewPosition),faceDY=dFdy(-vViewPosition);
      vec2 uvX=dFdx(stockUV),uvY=dFdy(stockUV);
      float orientation=sign(uvX.x*uvY.y-uvX.y*uvY.x);
      vec3 along=orientation*(faceDX*uvY.y-faceDY*uvX.y);
      vec3 across=orientation*(faceDY*uvX.x-faceDX*uvY.x);
      vec2 lengths=max(vec2(length(along),length(across)),vec2(1.e-10));
      vec2 widths=lengths/max(abs(uvX.x*uvY.y-uvX.y*uvY.x),1.e-10);
      vec2 local=(stockUV-.5)*widths;
      vec2 gap=.5*widths-abs(local);
      vec2 footprint=max(fwidth(stockUV)*widths,vec2(.0001));
      vec2 roll=sign(local)*clamp((.0027+.5*footprint-gap)/(.0012+footprint),0.,1.);
      roll*=min(vec2(1.),.0027/footprint);
      normal=normalize(normal+.96*(along*roll.x/lengths.x+across*roll.y/lengths.y));
      vec3 at=cameraPosition-vViewPosition*mat3(viewMatrix);
      float enamel=texture2D(wearTex,vec2(at.x+at.z,at.y)*vec2(2.1,.58)).r;
      float oxidation=clamp(.54-enamel,0.,.48);
      float shine=max(abs(roll.x),abs(roll.y));
      float age=smoothstep(.23,.65,vColor.r);
      diffuseColor.rgb*=mix(1.,.93-.46*oxidation,age);
      roughnessFactor=clamp(roughnessFactor+.14*oxidation-.105*shine,.19,.65);
    `,
      )
  }
  return { brick, stone, metal, glass: glass(maps, mirror, use) }
}
