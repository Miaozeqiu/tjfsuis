import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import atlas from './atlas.json'
import { mainPorch } from '../binhai3d/details'
import { lobbyEntry } from '../binhai3d/lobby'
import type { WindowMirror } from './windowMirror'

// P01, P02 and P37. The entrance is transparent in both directions,
// unlike upper-storey rooms which use an interior parallax approximation.
const { width, depth, height } = mainPorch(true)
const floor = 1.14,
  head = 3.49,
  top = height - 0.395,
  paneZ = 9.08
const outside = 3.82,
  passage = lobbyEntry.width / 2

function vestibule(scene: T.Scene, maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const pos: number[] = [],
    uv: number[] = [],
    room: number[] = [],
    indices: number[] = []
  const pane = (l: number, r: number, b: number, t: number) => {
    const start = pos.length / 3
    pos.push(l, b, paneZ, r, b, paneZ, r, t, paneZ, l, t, paneZ)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    for (let i = 0; i < 4; i++) room.push(r - l, t - b, 0, 0)
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  for (let i = 0; i < 8; i++) {
    const x = ((i - 4) * outside) / 4
    for (let j = 0; j < 4; j++)
      pane(x, x + outside / 4, head + ((top - head) * j) / 4, head + ((top - head) * (j + 1)) / 4)
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = (side === 1 ? passage : -outside) + ((outside - passage) * i) / 3
      pane(x, x + (outside - passage) / 3, floor, head)
    }
  for (const side of [-1, 1]) {
    const x = side * (passage + 0.042)
    const start = pos.length / 3
    pos.push(x, floor, paneZ, x, floor, paneZ + 1.25, x, head, paneZ + 1.25, x, head, paneZ)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    // These leaves are perpendicular to the front plane. Use the probe
    // instead of competing with the entrance for a reflected camera.
    for (let i = 0; i < 4; i++) room.push(0, head - floor, 1, 0)
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  glazing(scene, maps, mirror, { pos, uv, room, indices }, false)
}

export function glazing(
  scene: T.Scene,
  maps: Record<string, T.Texture>,
  mirror: WindowMirror,
  panes: { pos: number[]; uv: number[]; room: number[]; indices: number[] },
  north: boolean,
) {
  const { pos, uv, room, indices } = panes
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('room', new T.Float32BufferAttribute(room, 4))
  g.setIndex(indices)
  g.computeVertexNormals()
  mirror.add(g)
  const mat = new T.ShaderMaterial({
    uniforms: {
      ...mirror.uniforms,
      residue: { value: maps.render },
      court: { value: north ? maps.north : maps.south },
      sky: { value: maps.sky },
    },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 outward; varying vec2 panel; varying vec3 world;
      void main(){
        outward=normal; panel=uv;
        world=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D court,sky,reflectedCourt,residue;
      uniform mat4 mirrorMatrix;
      uniform vec4 mirrorPlane;
      uniform float mirrorMix;
      varying vec3 world, outward; varying vec2 panel;
      void main(){
        vec3 V=normalize(cameraPosition-world);
        vec2 paneOffset=panel-.5;
        vec2 bow=.013*paneOffset*(1.-3.7*paneOffset.yx*paneOffset.yx);
        float streak=texture2D(residue,world.xy*vec2(2.21,.18)).g;
        float powder=texture2D(residue,world.xy*1.36).g;
        float border=exp(-36.*max(.0,.5-max(abs(paneOffset.x),abs(paneOffset.y))));
        float soil=clamp(.19-.31*streak-.28*powder,.0,.14)+.126*border;
        vec3 R=reflect(-V,normalize(outward+vec3(bow,0.)));
        float cosine=abs(dot(V,outward));
        vec2 st=.5+vec2(-R.x*sign(outward.z)/3.,R.y*.5)/max(.05,cosine);
        vec3 pano=texture2D(sky,vec2(.5+atan(R.z,R.x)*.159155,.5+asin(R.y)*.31831)).rgb;
        vec3 probe=texture2D(court,clamp(st,0.,1.)).rgb;
        vec3 reflection=mix(probe,pano/(.59+pano),smoothstep(.37,.5,max(abs(st.x-.5),abs(st.y-.5))));
        if(dot(V,outward)<0.)reflection=vec3(.22,.21,.2);
        if(abs(outward.z)>.99 && mirrorMix>.001 && dot(mirrorPlane.xyz,outward)>.99 && abs(dot(world,outward)-mirrorPlane.w)<.1){
          vec4 clip=mirrorMatrix*vec4(world,1.);
          vec2 coord=.5+.5*clip.xy/clip.w;
          vec2 edge=min(coord,1.-coord);
          coord+=bow*vec2(.64,.85)+.00113*sin((panel-.5)*vec2(5.,6.));
          reflection=mix(reflection,texture2D(reflectedCourt,coord,3.7*soil-.51).rgb,
            mirrorMix*smoothstep(0.,.065,min(edge.x,edge.y)));
        }
        float f=.238+.658*pow(1.-cosine,4.);
        float tint=dot(V,outward)>0.?mix(.39,.68,smoothstep(3.1,4.1,world.y)):.22;
        vec3 filterColor=mix(vec3(.011,.036,.046),vec3(.20,.195,.163),soil);
        tint+=soil*.63;
        reflection*=vec3(.78,.97,1.04);
        float alpha=f+tint*(1.-f);
        gl_FragColor=vec4((reflection*f+filterColor*(1.-f)*tint)/alpha,alpha);
        #include <colorspace_fragment>
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(g, mat)
  mesh.name = north ? 'library-glazing' : 'lobby-glazing'
  scene.add(mesh)
}

// Batch pieces by finish, retaining metre-scale grain on the face and the
// return of every stair tread and on the curved profile of each column.
export class Joinery {
  parts: T.BufferGeometry[] = []
  add(g: T.BufferGeometry, x: number, y: number, z: number, color: string) {
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv
    const c = new T.Color(color),
      colors = []
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) + x,
        b = p.getY(i) + y,
        d = p.getZ(i) + z
      if (g.type === 'BoxGeometry')
        uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? d : a) / 2.25, (Math.abs(n.getY(i)) > 0.5 ? d : b) / 2.25)
      else uv.setXY(i, uv.getX(i) * 1.45, b / 2.25)
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    this.parts.push(g.translate(x, y, z))
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    this.add(new T.BoxGeometry(w, h, d), x, y, z, color)
  }
  finish(scene: T.Scene, name: string, mat: T.Material) {
    const obj = new T.Mesh(mergeGeometries(this.parts), mat)
    obj.name = name
    // Preserve each emitter centre for the offline collector before
    // discarding the individual cylinders.
    if (name.endsWith('-downlights')) {
      obj.userData.downlights = this.parts.map(part => {
        part.computeBoundingBox()
        return part.boundingBox!.getCenter(new T.Vector3()).toArray()
      })
    }
    obj.castShadow = obj.receiveShadow = true
    scene.add(obj)
    for (const g of this.parts) g.dispose()
  }
}

export function entrance(scene: T.Scene, maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const stone = new Joinery(),
    frame = new Joinery(),
    lights = new Joinery()
  const trim = '#d8d5c9',
    aluminium = '#cfcbc2',
    seal = '#394648'
  vestibule(scene, maps, mirror)
  // Fully open central pair. Narrow intermediate jambs on the six doors
  // stop below the transoms and leave the same passage as navigation.
  for (const side of [-1, 1]) {
    const hinge = side * (passage + 0.042)
    for (const offset of [0.025, 1.24])
      frame.box(hinge, (head + floor) / 2, paneZ + offset, 0.073, head - floor, 0.065, aluminium)
    for (const y of [floor + 0.073, 2.27, head - 0.04])
      frame.box(hinge, y, paneZ + 0.63, 0.072, y < 1.3 ? 0.14 : 0.075, 1.25, aluminium)
    for (const y of [2.03, 2.53]) frame.box(hinge + side * 0.045, y, paneZ + 1.16, 0.125, 0.034, 0.034, seal)
    frame.box(hinge + side * 0.112, 2.28, paneZ + 1.16, 0.04, 0.68, 0.044, seal)
    for (let j = 0; j < 4; j++) {
      const x = side * (passage + ((outside - passage) * j) / 3)
      frame.box(x, (head + floor) / 2, paneZ, 0.075, head - floor, 0.137, aluminium)
      frame.box(x + side * 0.041, (head + floor) / 2, paneZ + 0.015, 0.017, head - floor, 0.063, seal)
      if (j === 3) continue
      const u = x + (side * (outside - passage)) / 6
      frame.box(u, 2.27, paneZ, 0.86, 0.071, 0.093, aluminium)
      frame.box(u, 1.209, paneZ, 0.86, 0.138, 0.099, '#969487')
      for (const y of [2.07, 2.43]) frame.box(u + side * 0.294, y, paneZ + 0.087, 0.036, 0.035, 0.143, seal)
      frame.box(u + side * 0.294, 2.25, paneZ + 0.161, 0.034, 0.448, 0.036, trim)
    }
    // Side returns and upper gallery behind the curtain wall.
    stone.box(side * 3.94, 6.68, 7.66, 0.24, 3.9, 3.03, '#c3b6a5')
    stone.box(side * 3.903, 4.67, 8.86, 0.15, 7.61, 0.62, trim)
    stone.box(side * 3.927, 4.46, 8.47, 0.27, 0.84, 0.85, trim)
    frame.box(side * 3.81, 4.85, paneZ, 0.104, 7.42, 0.232, trim)
  }
  for (let j = -3; j <= 3; j++) {
    const x = (j * outside) / 4
    frame.box(x, (top + head) / 2, paneZ, 0.05, top - head, 0.128, aluminium)
    frame.box(x + 0.032, (top + head) / 2, paneZ + 0.023, 0.014, top - head, 0.044, seal)
  }
  for (let j = 0; j <= 4; j++) {
    const y = head + (j * (top - head)) / 4
    frame.box(0, y, paneZ, 7.68, j === 0 ? 0.104 : 0.054, 0.136, aluminium)
    frame.box(0, y - 0.037, paneZ + 0.016, 7.62, 0.017, 0.046, seal)
  }
  stone.box(0, 6.72, 6.1, 7.8, 3.71, 0.21, '#a59884')
  stone.box(0, 8.51, 7.56, 7.64, 0.1, 3.06, trim)
  const end = 9 + depth
  for (let i = -3; i <= 3; i++) {
    for (const z of [6.72, 7.99, 10.6, 14.1, 17.6]) {
      const inner = z < 9
      const x = i * (inner ? 1.028 : 2.86),
        y = inner ? 8.45 : top - 0.083
      frame.add(new T.CylinderGeometry(0.126, 0.126, 0.025, 20), x, y, z, seal)
      lights.add(new T.CylinderGeometry(0.105, 0.105, 0.025, 20), x, y - 0.011, z, '#fffae7')
    }
  }
  // Smooth turned shafts and stepped capitals. The reference photograph
  // shows a very light, painted underside with flush recessed fittings.
  stone.box(0, top - 0.036, 9 + depth / 2, width - 0.07, 0.072, depth - 0.03, '#fff9ef')
  for (const side of [-1, 1])
    for (const offset of [0.9, 2.33]) {
      const x = side * (width / 2 - offset),
        z = end - 0.91
      const profile = [
        [0.573, 1.24],
        [0.59, 1.31],
        [0.57, 1.37],
        [0.496, 1.43],
        [0.486, 1.58],
        [0.454, height - 1.04],
        [0.497, height - 0.96],
        [0.55, height - 0.93],
        [0.551, height - 0.86],
        [0.51, height - 0.83],
        [0.62, height - 0.73],
        [0.665, height - 0.61],
        [0.67, height - 0.5],
      ]
      stone.add(
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          48,
        ),
        x,
        0,
        z,
        '#fffbee',
      )
      stone.box(x, 0.62, z, 1.18, 1.28, 1.18, '#ad9e8b')
      stone.box(x, height - 0.43, z, 1.37, 0.32, 1.37, trim)
    }
  // Seven 16 cm risers. Stop each stone just short of its neighbour.
  for (let step = 0; step < 7; step++) {
    const y = ((step + 1) * floor) / 7,
      front = end + 1 - step * 0.45
    const back = step === 6 ? 9 : front - 0.456
    const span = width - 1.2
    stone.box(0, (y - 0.033) / 2, (front + back) / 2, span, y - 0.033, front - back, '#868b8b')
    for (let j = 0; j < 16; j++) {
      const w = span / 16,
        x = (j - 7.5) * w
      stone.box(
        x,
        y - 0.019,
        (front + back) / 2 + 0.013,
        w - 0.006,
        0.038,
        front - back + 0.018,
        (j + step) % 3 ? '#b5b9b7' : '#a9afad',
      )
      if (step < 6) frame.box(x, y + 0.001, front - 0.047, w - 0.014, 0.003, 0.026, '#817973')
    }
  }
  // Low inward-tilting basement windows, between the plinth and the arched sills.
  const hoppers: T.BufferGeometry[] = []
  const [sx, sy, sw, sh] = atlas.basement
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (35 / 3 + ((i + 0.5) * 35) / 9)
      frame.box(x, 0.682, 9.042, 1.84, 0.347, 0.09, '#3e3934')
      const glass = new T.PlaneGeometry(1.76, 0.296)
      const uv = glass.attributes.uv
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, (sx + sw * uv.getX(j)) / 1536, 1 - (sy + sh * (1 - uv.getY(j))) / 1024)
      hoppers.push(glass.rotateX(-0.31).translate(x, 0.68, 9.145))
      for (const y of [0.506, 0.853]) stone.box(x, y, 9.132, 1.95, 0.059, 0.267, '#c9bba5')
      frame.box(x, 0.68, 9.19, 0.041, 0.334, 0.037, trim)
    }
  const hoppersMesh = new T.Mesh(
    mergeGeometries(hoppers),
    new T.MeshStandardMaterial({ map: maps.facades, roughness: 0.46 }),
  )
  hoppersMesh.name = 'basement-hoppers'
  hoppersMesh.receiveShadow = true
  scene.add(hoppersMesh)
  entranceFinish(scene, maps, 'entrance', stone, frame, lights)
}

export function entranceFinish(
  scene: T.Scene,
  maps: Record<string, T.Texture>,
  prefix: string,
  stone: Joinery,
  frame: Joinery,
  lights: Joinery,
) {
  const plaster = new T.MeshStandardMaterial({
    map: maps.render,
    normalMap: maps.trimNormal,
    normalScale: new T.Vector2(0.14, 0.14),
    roughness: 0.61,
    vertexColors: true,
  })
  plaster.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor.rgb*=.82+.61*texture2D(map,vMapUv).rgb;',
    )
  }
  if (prefix === 'library' || prefix === 'entrance') {
    const library = prefix === 'library'
    const finish = plaster.onBeforeCompile
    plaster.customProgramCacheKey = () => prefix + '-granite'
    plaster.onBeforeCompile = (shader, renderer) => {
      finish.call(plaster, shader, renderer)
      shader.uniforms.aggregate = { value: maps.road }
      shader.vertexShader =
        'varying vec3 stairPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n stairPoint=position;',
        )
      shader.fragmentShader =
        'varying vec3 stairPoint; uniform sampler2D aggregate;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
        #include <color_fragment>
        // P37. The landing shares the granite courses of the stairs.
        // Keep the cut joints in world units on the long upper slab.
        float polish=0.;
        if(stairPoint.y<=1.145 && ${library ? 'stairPoint.z<=-65.41' : 'stairPoint.z>=8.99'}){
          vec2 floorUV=${library ? 'vec2(stairPoint.x,-stairPoint.z-52.48)' : 'stairPoint.xz'};
          vec2 courses=vec2(floorUV.x/${library ? '1.425' : '1.4'},(floorUV.y-17.62)/.86);
          vec2 gap=abs(fract(courses-.5)-.5)*vec2(1.4,.86);
          float footprint=length(fwidth(floorUV));
          float joint=min(gap.x,mix(1.,gap.y,1.-step(17.62,floorUV.y)));
          float grout=(1.-smoothstep(.002,.008+.48*footprint,joint))/(1.+23.*footprint);
          float fleck=clamp(texture2D(aggregate,vMapUv*3.5).g*4.,0.,1.);
          float stoneSeed=fract(dot(floor(courses),vec2(.387,.736)));
          float shelter=1.-smoothstep(9.,18.8,floorUV.y);
          float track=1.-smoothstep(1.3,4.2,abs(floorUV.x));
          float exposed=1.-smoothstep(.0,.11,joint);
          polish=track*.24+.126-.12*exposed+.085*(fleck-.4);
          polish*=abs((normalize(vNormal)*mat3(viewMatrix)).y);
          diffuseColor.rgb*=(.76+.41*fleck+.084*stoneSeed)*(1.-.58*grout-.062*exposed);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.58,.65),shelter);
        }
      `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n roughnessFactor-=polish;',
          )
    }
  }
  stone.finish(scene, prefix + '-stone', plaster)
  frame.finish(
    scene,
    prefix + '-frames',
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.49 }),
  )
  lights.finish(
    scene,
    prefix + '-downlights',
    new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.2, 2.16, 2.13) }),
  )
}
