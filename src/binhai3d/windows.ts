import { reveal, softGlass } from './sashes'
import { reflectionGLSL } from './reflection'
import * as T from 'three'
import type { Model } from './model'

// Coordinates match the wall textures, measured from the bottom-left corner.
export type Opening = { u: number; v: number; w: number; h: number; arch: number; cols: number }
type Pane = {
  x: number
  y: number
  z: number
  angle: number
  w: number
  h: number
  arch: number
  cols: number
  style: number
  offset: number
  span: number
  skyExposure: number
}

export interface WindowFinish {
  court?: ReturnType<typeof import('../real3d/courtWindows').courtWindows>
  south?: {
    lodge: ReturnType<typeof import('../real3d/gatehouse').gatehouses>['lodge']
    finish: (scene: T.Scene) => void
  }
  plaza?: (m: Model) => void
  plantingPlan?: () => import('../real3d/plantingPlan').Survey
  westCourt?: ReturnType<typeof import('../real3d/westCourt').westCourt>
  vines?: (scene: T.Scene, clusters: Array<[number, number, number, number, number, number]>) => void
  forecourt?: (m: Model) => void
  auditorium?: (scene: T.Scene) => void
  basketball?: ReturnType<typeof import('../real3d/basketball').courtEquipment>
  car?: ReturnType<typeof import('../real3d/parkedCars').parkedCars>['add']
  boyu?: typeof import('../real3d/boyu').stonePool
  retail?: ReturnType<typeof import('../real3d/retail').retail>
  dining?: ReturnType<typeof import('../real3d/dining').diningFacades>
  school?: ReturnType<typeof import('../real3d/classrooms').classrooms>
  gym?: ReturnType<typeof import('../real3d/gym').gym>
  stadium?: ReturnType<typeof import('../real3d/stadium').stadium>
  residence?: ReturnType<typeof import('../real3d/residences').residences>
  photo: T.Texture
  main?: T.Texture
  elevations?: ReturnType<typeof import('../real3d/elevations').elevations>
  flower?: (x: number, y: number, z: number) => void
  topiary?: (x: number, z: number) => void
  hedge?: ReturnType<typeof import('../real3d/hedges').clippedHedges>['add']
  branches?: ReturnType<typeof import('../real3d/trees').photoTrees>['plant']
  sky: T.Texture
  reflection: string
  fragment: string
  detail: (scene: T.Scene, key: 'round' | 'ac', x: number, y: number, z: number, yaw: number) => void
}

export class Windows {
  private panes: Pane[] = []
  wall(
    m: Model,
    x: number,
    z: number,
    base: number,
    w: number,
    h: number,
    angle: number,
    key: string,
    cols: number,
    rows: number,
    skyExposure: number,
    panes?: Opening[],
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const opening = (
      u: number,
      v: number,
      width: number,
      height: number,
      arch: number,
      count: number,
      style: number,
    ) => {
      const a = x + c * u,
        b = z - s * u
      this.panes.push({
        x: a + s * 0.026,
        y: base + v + height / 2,
        z: b + c * 0.026,
        angle,
        w: width,
        h: height,
        arch,
        cols: count,
        style,
        offset: u,
        span: w,
        skyExposure,
      })
      if (style >= 2) return
      if (m.soft) {
        m.sash(a + s * 0.053, base + v + height / 2, b + c * 0.053, width, height, arch, angle)
        const lip = reveal(width, height)
        const stone = (y: number, w: number, h: number, depth: number, tint: string) =>
          m.box(a + s * depth * 0.42, base + v + y, b + c * depth * 0.42, w, h, depth, tint, angle)
        stone(-0.45 * lip, width + 3.86 * lip, lip, 2.81 * lip, '#ecd9c4')
        if (!arch && height > 1.48 && style === 0) {
          stone(height + lip, width + 3.65 * lip, 0.94 * lip, 2.32 * lip, '#ecd8c1')
        } else if (arch >= 0.35 * width && height >= 2.35) {
          stone(height + 0.71 * lip, 2.56 * lip, 2.45 * lip, 1.88 * lip, '#f7e5cc')
        }
        return
      }
      // Give the frame a real reveal and a projecting drip edge. Reuse the
      // existing instance batches so a row of sills doesn't add draw calls.
      const extra = m.finishMaps ? 0.112 : 0
      const lip = 0.086 + extra / 2
      m.box(a + s * lip, base + v - 0.052, b + c * lip, width + 0.24, 0.105, 0.275 + extra, '#f3debb', angle)
      const jamb = height - arch
      for (const side of [-1, 1]) {
        const d = side * (width / 2 + 0.015)
        m.box(
          a + c * d + s * (0.05 + extra / 2),
          base + v + jamb * 0.5,
          b - s * d + c * (0.05 + extra / 2),
          0.077,
          jamb,
          0.114 + extra,
          '#e8dbcb',
          angle,
        )
      }
      if (!arch)
        m.box(
          a + s * (0.051 + extra / 2),
          base + v + height + 0.022,
          b + c * (0.051 + extra / 2),
          width + 0.18,
          0.083,
          0.139 + extra,
          '#fce6c6',
          angle,
        )
    }
    const layout = panes ?? (m.materials.get(key)?.userData.openings as Opening[] | undefined)
    if (layout) {
      for (const o of layout) opening(o.u - w / 2, o.v, o.w, o.h, o.arch, o.cols, 0)
      return
    }
    if (key === 'entrance') {
      for (let i = 0; i < cols; i++) opening(w * ((i + 0.5) / cols - 0.5), 0, w / cols, h, 0, 1, 3)
      return
    }
    if (key === 'glass') {
      const n = Math.max(1, Math.round(cols))
      for (let i = 0; i < n; i++)
        for (let j = 0; j < rows; j++) {
          opening(
            w * ((i + 0.5) / n - 0.5),
            (h * j) / rows,
            w / n,
            h / rows,
            0,
            Math.max(1, Math.round(w / n / 1.06)),
            2,
          )
        }
      return
    }
    if (!['bay', 'balcony', 'residence'].includes(key) || Math.abs(x) > 235 || z > 210 || z < -715) return
    const span = w / cols,
      level = h / rows,
      flat = key === 'residence',
      inset = key === 'balcony'
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const sill = inset ? 76 : 44
        const center = (i + 0.5) * span - w / 2
        const width = (span * (flat ? 170 : inset ? 182 : 136)) / 256
        opening(
          center,
          j * level + (sill / 256) * level,
          m.soft ? width * (inset ? 0.92 : flat ? 0.85 : 0.84) : width,
          (level * (206 - sill)) / 256,
          0,
          3,
          flat || inset ? 1 : 0,
        )
        // A few top-hung transoms are ajar, hinged along the lintel.
        if (!m.soft && (flat || inset) && j > 0 && (i * 7 + j * 11 + Math.floor(x)) % 6 === 0) {
          const u = center + width / 3
          const y = base + j * level + (level * 206) / 256
          const frame = (
            offset: number,
            drop: number,
            d: number,
            w: number,
            h: number,
            depth: number,
            tint: string,
          ) =>
            m.box(
              x + (u + offset) * c + d * s,
              y - drop,
              z - (u + offset) * s + d * c,
              w,
              h,
              depth,
              tint,
              angle,
              0,
              -0.47,
            )
          frame(0, 0.199, 0.162, width / 3, 0.43, 0.047, '#95b3de')
          for (const sign of [-1, 1])
            frame(sign * (width / 6 - 0.023), 0.199, 0.171, 0.046, 0.457, 0.081, '#f7e5c1')
          frame(0, 0.392, 0.268, width / 3, 0.052, 0.086, '#ffebce')
        }
      }
  }
  finish(scene: T.Scene, map: T.Texture, finish?: WindowFinish, soft = false) {
    const g = new T.PlaneGeometry(1, 1)
    const frame: number[] = []
    const mat = new T.MeshBasicMaterial({ map })
    mat.onBeforeCompile = (shader) => {
      if (finish) {
        shader.uniforms.campusPhoto = { value: finish.photo }
        if (finish.main) shader.uniforms.mainPhoto = { value: finish.main }
      }
      const vary =
        'varying float mainBlock; varying vec2 lobby; varying vec2 panel; varying vec3 localEye; varying vec4 frame; varying float seed; varying float bearing; varying float style; varying float sky;\n'
      shader.vertexShader =
        vary +
        'attribute vec2 entranceSpan; attribute vec4 opening; attribute float family; attribute float skyExposure;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        panel=uv;
        lobby=entranceSpan;
        frame=opening;
        style=family;
        sky=skyExposure;
        vec3 p=instanceMatrix[3].xyz;
        mainBlock=step(abs(p.x),45.)*step(abs(p.z-10.),20.);
        vec3 eye=cameraPosition-p;
        localEye=vec3(dot(eye,normalize(instanceMatrix[0].xyz)),eye.y,dot(eye,instanceMatrix[2].xyz));
        bearing=atan(instanceMatrix[2].x,instanceMatrix[2].z);
        // Nearby scenery moves along the facade. Adjacent panes share
        // a horizon, whereas two parallel buildings see different trees.
        vec2 outward=instanceMatrix[2].xz;
        float setback=dot(p.xz,outward);
        bearing+=.020*dot(p.xz,vec2(outward.y,-outward.x))+.56*sin(setback*.065);
        seed=fract(sin(dot(p,vec3(7.83,29.19,15.13)))*4375.85);
      `,
        )
      shader.fragmentShader =
        vary +
        (finish ? 'uniform sampler2D campusPhoto;\n' : '') +
        (finish?.main ? 'uniform sampler2D mainPhoto;\n' : '') +
        (finish?.reflection ?? reflectionGLSL) +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec2 size=frame.xy;
        vec2 q=panel*size;
        vec2 fromEye=(panel-.5)*size-localEye.xy;
        vec2 slope=fromEye/max(.3,localEye.z);
        float edge=min(min(q.x,size.x-q.x),min(q.y,size.y-q.y));
        float cap=frame.z;
        float count=frame.w;
        float reach=length(localEye);
        vec2 aa=max(vec2(.002),.63*fwidth(q));
        float close=1.-smoothstep(${soft ? '14.,54.' : '32.,120.'},reach);
        if(cap>0. && q.y>size.y-cap){
          vec2 arc=vec2((panel.x-.5)*2.,(q.y-size.y+cap)/max(.001,cap));
          edge=min(edge,(1.-length(arc))*cap);
          if(edge<0.) discard;
        }
        // Curtains sit just behind the glass. Interior fittings move more
        // than the cloth when the viewer walks past a window.
        vec2 inset=panel+.13*slope/size;
        vec2 room=panel+.56*slope/size;
        float light=step(.89,seed);
        vec3 inside=mix(vec3(.054,.063,.118),vec3(.23,.255,.34),seed);
        if(style<1.5){
          bool dorm=style>.5;
          inside=mix(inside,vec3(.91,.57,.28)*(.75+.23*clamp(room.y,0.,1.)),light);
          float fixture=(1.-smoothstep(.008,.017,abs(room.y-.81)))*step(abs(room.x-.5),.24);
          inside+=fixture*vec3(.7,.45,.19)*close*light;
          float blind=step(dorm?.82:.58,fract(seed*13.))*step(.49+.43*fract(seed*9.),inset.y);
          vec3 cloth=mix(vec3(.46,.49,.65),vec3(.95,.806,.62),fract(seed*19.));
          float hem=min(inset.x,1.-inset.x);
          float spread=(dorm?.50:.24)*fract(seed*8.)+abs(inset.y-.38)*.093;
          float curtain=1.-smoothstep(spread,spread+.014,hem);
          float pleat=.88+.12*sin(inset.x*72.)*close;
          inside=mix(inside,cloth*pleat,curtain*.89);
          inside=mix(inside,vec3(.74,.68,.58)*(.92+.08*sin(inset.y*116.)*close),blind);
        }else{
          // Continuous lobby and clerestory glazing, with a recessed light strip.
          light=0.;
          inside=mix(vec3(.058,.066,.133),vec3(.156,.204,.327),smoothstep(.19,.91,room.y));
          inside*=.67+.55*seed;
          inside+=vec3(.6,.41,.19)*(1.-smoothstep(.005,.014,abs(room.y-.88)))*close;
        }
        // A single recessed vestibule spans all the doors. Trace in metres
        // from the pane to the first inner surface, so the floor, lamps and
        // far doorway line up across mullions as the camera moves past.
        bool entry=style>2.5 && size.y>2.1 && lobby.y>1.35;
        if(entry && reach<56.){
          vec2 face=vec2(lobby.x+q.x-size.x*.5,q.y);
          float halfW=lobby.y+.38;
          float H=size.y+.18;
          float depth=clamp(halfW*1.32,3.1,5.35);
          vec2 limit=vec2(halfW-sign(slope.x)*face.x, H*.5-sign(slope.y)*(face.y-H*.5));
          vec2 travel=limit/max(abs(slope),vec2(.0001));
          float d=min(depth,min(travel.x,travel.y));
          vec2 hit=face+d*slope;
          vec3 hall;
          if(d>=depth-.001){
            // Dark second set of doors, with sidelights and a lit transom.
            float u=abs(hit.x);
            hall=mix(vec3(.19,.14,.12),vec3(.38,.33,.28),hit.y/H);
            if(u<1.22 && hit.y<2.38){
              hall=mix(vec3(.02,.029,.054),vec3(.065,.095,.135),hit.y/H);
              if(u<.037 || u>1.16 || hit.y>2.31 || abs(hit.y-1.89)<.03)hall=vec3(.18,.145,.12);
            }else if(abs(hit.y-1.)<.07||hit.y<.19)hall*=.4;
            if(u<.32&&abs(hit.y-2.52)<.084)hall=vec3(.14,.64,.42);
          }else if(travel.y<travel.x){
            vec2 tiles=abs(fract(vec2(hit.x,d)/.72+.5)-.5);
            float seam=1.-smoothstep(.009,.026,min(tiles.x,tiles.y));
            if(slope.y<0.){
              hall=mix(vec3(.29,.24,.21),vec3(.085,.07,.068),.58*seam);
              if(abs(hit.x)>halfW-.28)hall*=.45;
              if(abs(hit.x)<lobby.y*.81&&d<.94)hall=vec3(.143,.034,.028);
            }else{
              hall=vec3(.27,.235,.20)*(1.-.21*seam);
              vec2 lamp=abs(fract(vec2(hit.x,d)/1.8+vec2(.5,0.))-.5);
              hall+=vec3(1.4,1.21,.83)*(1.-smoothstep(.09,.122,max(lamp.x*.56,lamp.y)));
            }
          }else{
            hall=mix(vec3(.09,.058,.046),vec3(.36,.29,.23),smoothstep(.91,1.03,hit.y));
            if(abs(d-depth*.55)<.74 && abs(hit.y-1.57)<.49)hall*=vec3(.27,.49,.65);
          }
          hall*=mix(vec3(.77,.95,1.13),vec3(1.14,1.,.85),.5+.5*sin(bearing*2.))*(1.-.32*d/depth);
          inside=mix(inside,hall,1.-smoothstep(32.,56.,reach));
        }
        vec3 outside=reflectedView(map,slope,bearing+.020*(q.x-size.x*.5));
        float grazing=1.-inversesqrt(1.+dot(slope,slope));
        float silver=fract(seed*57.);
        float reflection=entry?.245:style>1.5?.39:(style>.5?.22:.30);
        reflection=clamp(reflection+.16*silver+.25*grazing-.17*light,.12,.83);
        vec3 color=mix(inside,outside,reflection);
        float streak=abs(fract(atan(slope.x,1.)*2.1-.66*slope.y+.51)-.5);
        color+=(entry?.23:.63)*vec3(.195,.198,.21)*(1.-smoothstep(.012,.056,streak))*close;
        color*=.64+.36*smoothstep(.005,.15,min(q.x,size.y-q.y));
        // Overhangs occlude bright sky and ceiling light. Preserve a
        // stronger reflection at grazing angles, including inside porches.
        color*=mix(sky,1.,grazing*.57);
        float bar=abs(fract(panel.x*count+.5)-.5)*size.x/count;
        float crossbar=abs(q.y-size.y*(style>2.5?.77:.712));
        if(style<.5)crossbar=abs(fract(panel.y*(size.y>4.?5.:3.)+.5)-.5)*size.y/(size.y>4.?5.:3.);
        if(cap>0.)crossbar=min(crossbar,abs(q.y-size.y+cap));
        vec2 blades=vec2(bar,crossbar);
        vec2 grid=1.-smoothstep(vec2(.014),vec2(.025)+aa,blades);
        float metal=max(max(grid.x,grid.y),1.-smoothstep(.026,.051+aa.x,edge));
        vec3 trim=style>1.5?vec3(.65,.595,.51):vec3(.79,.70,.55);
        color=mix(color,trim*mix(.5,1.,sky),metal*clamp(1.17-max(aa.x,aa.y)*3.6,.21,1.));
        ${finish?.fragment ?? ''}
        ${soft ? softGlass : ''}
        diffuseColor.rgb=color;
      `,
        )
    }
    const mesh = new T.InstancedMesh(g, mat, this.panes.length)
    const matrix = new T.Matrix4()
    this.panes.forEach(({ x, y, z, angle, w, h, arch, cols }, i) => {
      matrix
        .makeRotationY(angle)
        .scale(new T.Vector3(w, h, 1))
        .setPosition(x, y, z)
      mesh.setMatrixAt(i, matrix)
      frame.push(w, h, arch, cols)
    })
    g.setAttribute(
      'entranceSpan',
      new T.InstancedBufferAttribute(
        new Float32Array(this.panes.flatMap((p) => [p.offset, p.span * 0.5])),
        2,
      ),
    )
    g.setAttribute('opening', new T.InstancedBufferAttribute(new Float32Array(frame), 4))
    g.setAttribute(
      'family',
      new T.InstancedBufferAttribute(new Float32Array(this.panes.map((p) => p.style)), 1),
    )
    g.setAttribute(
      'skyExposure',
      new T.InstancedBufferAttribute(new Float32Array(this.panes.map((p) => p.skyExposure)), 1),
    )
    mesh.name = 'campus-windows'
    scene.add(mesh)
    this.panes.length = 0
  }
}
