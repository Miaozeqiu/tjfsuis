import * as T from 'three'
import type { WindowMirror } from './windowMirror'

// The reveals, bars, fanlights and sills are masonry / joinery meshes.
// Keep just one quad per opening for reflection selection, even on the arch.
export function courtWindows(maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const batch = () => ({
    points: [] as number[],
    uv: [] as number[],
    room: [] as number[],
    indices: [] as number[],
    lights: [] as number[],
  })
  const clock = batch(),
    museum = batch()
  function pane(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    light: number,
    nx: number,
    nz: number,
    divisions?: number,
  ) {
    const { points, uv, room, indices, lights } = divisions ? museum : clock
    const n = points.length / 3
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      points.push(x + (s - 0.5) * w * nz, y + t * h, z - (s - 0.5) * w * nx)
      uv.push(s, t)
      room.push(w, h, radius, light)
      lights.push(divisions ?? 3, divisions ? 1 : 0)
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }

  function finish(scene: T.Scene) {
    if (!clock.points.length && !museum.points.length) return
    const glass = new T.ShaderMaterial({
      uniforms: { ...mirror.uniforms, sky: { value: maps.sky }, plaster: { value: maps.render } },
      vertexShader: `
        attribute vec4 room;
        attribute vec2 profile;
        flat varying vec4 bay;
        flat varying vec2 glazing;
        varying vec3 world;
        flat varying vec3 outward;
        varying vec2 st;
        void main() {
          bay=room;
          glazing=profile;
          world=position;
          outward=normal;
          st=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        flat varying vec4 bay;
        flat varying vec2 glazing;
        varying vec3 world;
        flat varying vec3 outward;
        varying vec2 st;
        uniform sampler2D sky,reflectedCourt,plaster;
        uniform float mirrorMix;
        uniform mat4 mirrorMatrix;
        uniform vec4 mirrorPlane;
        float hash(vec2 p) {
          vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
          v+=dot(v,v.yzx+33.33);
          return fract((v.x+v.y)*v.z);
        }
        void main() {
          vec2 q=st*bay.xy;
          float dx=q.x-.5*bay.x;
          float spring=bay.y-bay.z;
          float edge=st.y*bay.y;
          float head=bay.z>0.?bay.z-length(vec2(dx,max(q.y-spring,0.))):bay.y-q.y;
          if(head<0.)discard;
          float reveal=min(min(edge,head),.5*bay.x-abs(dx));
          vec3 V=normalize(cameraPosition-world);
          vec3 axis=vec3(outward.z,0.,-outward.x);
          float cosine=max(dot(V,outward),.01);
          vec2 surface=vec2(dot(world,axis),world.y);
          vec2 origin=surface-vec2(dx,q.y);
          float seed=hash(floor(origin*4.+.5));
          vec2 cell=vec2(st.x*glazing.x,q.y/max(.62,spring-.6));
          float key=hash(floor(cell)+seed*31.);
          vec2 bow=fract(cell)-.5;
          vec2 slope=.003*vec2(key-.5,seed-.5)+.0046*bow*(1.-3.6*bow.yx*bow.yx);
          vec3 R=reflect(-V,normalize(outward+axis*slope.x+vec3(0.,slope.y,0.)));
          vec3 light=texture2D(sky,vec2(.5+atan(R.z,R.x)*.159155,.5+asin(clamp(R.y,-1.,1.))*.31831)).rgb;
          vec3 reflection=mix(vec3(.087,.099,.097),light/(light+.58),smoothstep(-.14,.24,R.y));
          if(mirrorMix>0. && dot(mirrorPlane.xyz,outward)>.99 && abs(dot(world,outward)-mirrorPlane.w)<.11) {
            vec4 clip=mirrorMatrix*vec4(world,1.);
            vec2 uv=clip.xy/clip.w*.5+.5+vec2(-.63,.91)*slope;
            vec2 margin=min(uv,1.-uv);
            vec3 local=texture2D(reflectedCourt,uv,.15+.55*seed).rgb;
            reflection=mix(reflection,local,mirrorMix*smoothstep(0.,.09,min(margin.x,margin.y)));
          }
          // Recessed linen blinds and the shadow of the head inside the room.
          vec2 back=vec2(dx,q.y)+vec2(-dot(axis,V),-V.y)*(.31+.27*seed)/cosine;
          float fold=.68+.16*sin(31.*back.x+seed)+.09*sin(69.*back.x);
          float curtain=smoothstep(.28+.63*seed,.34+.63*seed,abs(back.x+seed*.29-.145));
          curtain*=1.-smoothstep(.54*bay.x,.56*bay.x,abs(back.x));
          float ceiling=smoothstep(bay.y,bay.y+.21,back.y);
          vec3 inside=mix(vec3(.009,.012,.015),vec3(.076,.071,.058)*fold,curtain);
          inside+=vec3(.011,.009,.006)*ceiling;
          inside*=.62+.71*seed;
          if(glazing.y>.5) {
            // M13/M68. Light fabric behind upper gallery windows, with
            // open, iron-grilled lower lights and the central stair bay.
            float high=smoothstep(4.9,6.15,origin.y);
            float cloth=(.204+.061*seed+.023*key)*(.64+.43*fold);
            float drawn=high*smoothstep(0.,.48,seed+.08);
            float behindBar=.95-.14*cos(6.283185*cell.x);
            vec3 drape=vec3(.91,.942,.89)*cloth*behindBar;
            inside=mix(inside*1.34,drape,drawn*.85+.09);
          }
          float fresnel=.106+.56*pow(1.-cosine,4.);
          float dust=texture2D(plaster,surface*vec2(4.2,.59)).g;
          float soil=(.057+.24*exp(-16.*max(0.,reveal-.047)))*(.17+dust);
          vec3 color=mix(inside,reflection*vec3(.92,.975,1.01),fresnel*(.68+.37*key));
          color=mix(color,vec3(.19,.162,.136),soil);
          color*=(.42+.64*bay.w)*(.52+.48*smoothstep(.045,.215,reveal));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }
      `,
    })
    for (const [name, { points, uv, room, indices, lights }] of [
      ['clock', clock],
      ['museum', museum],
    ] as const) {
      if (!points.length) continue
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setAttribute('room', new T.Float32BufferAttribute(room, 4))
      g.setAttribute('profile', new T.Float32BufferAttribute(lights, 2))
      g.setIndex(indices)
      g.computeVertexNormals()
      mirror.add(g)
      const mesh = new T.Mesh(g, glass)
      mesh.name = name + '-recessed-glass'
      scene.add(mesh)
    }
  }
  return { pane, finish }
}
