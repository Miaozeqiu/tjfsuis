import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mainLanding, mainPorch } from '../binhai3d/details'
import { lobbyEntry } from '../binhai3d/lobby'
import type { WindowMirror } from './windowMirror'
import { dryStone, mixedSpecular } from './groundFinish'

// P01, P02 and P37. The entrance is transparent in both directions,
// unlike upper-storey rooms which use an interior parallax approximation.
const { width, depth, height } = mainPorch(true)
const floor = 1.14,
  head = 3.49,
  top = height - 0.395,
  paneZ = 9.08
const outside = 3.82,
  passage = lobbyEntry.width / 2,
  leaf = 1.25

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
    const l = side < 0 ? paneZ : paneZ + leaf,
      r = side < 0 ? paneZ + leaf : paneZ
    pos.push(x, floor, l, x, floor, r, x, head, r, x, head, l)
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
        // Both the residue and the bow follow the leaf as it swings open.
        vec3 tangent=vec3(outward.z,0.,-outward.x);
        vec2 local=vec2(dot(world,tangent),world.y);
        float streak=texture2D(residue,local*vec2(2.21,.18)).g;
        float powder=texture2D(residue,local*1.36).g;
        float border=exp(-36.*max(.0,.5-max(abs(paneOffset.x),abs(paneOffset.y))));
        float soil=clamp(.19-.31*streak-.28*powder,.0,.14)+.126*border;
        vec3 R=reflect(-V,normalize(outward+tangent*bow.x+vec3(0.,bow.y,0.)));
        float cosine=clamp(abs(dot(V,outward)),0.,1.);
        // The court photograph stays in world space. A side leaf has no
        // Z normal, but its reflection still spans the entire courtyard.
        const float facing=${north ? '-1.' : '1.'};
        float outside=R.z*facing;
        vec2 st=.5+vec2(-R.x*facing/3.,R.y*.5)/max(.05,outside);
        vec3 pano=texture2D(sky,vec2(.5+atan(R.z,R.x)*.159155,.5+asin(clamp(R.y,-1.,1.))*.31831)).rgb;
        vec3 probe=texture2D(court,clamp(st,0.,1.)).rgb;
        vec3 reflection=mix(probe,pano/(.59+pano),smoothstep(.37,.5,max(abs(st.x-.5),abs(st.y-.5))));
        ${
          north
            ? ''
            : `
          // A ray under the porch can hit its soffit before reaching the
          // sky. This also applies when a phone uses probes without mirrors.
          vec2 hit=world.xz+R.xz*max(.0,${top - 0.072}-world.y)/max(.001,R.y);
          vec2 edge=vec2(${width / 2}-abs(hit.x),${depth / 2}-abs(hit.y-${9 + depth / 2}));
          float soffit=step(.001,R.y)*smoothstep(-.13,.13,min(edge.x,edge.y));
          reflection=mix(reflection,vec3(.31,.286,.239),soffit);
        `
        }
        reflection=mix(vec3(.18,.17,.155),reflection,smoothstep(-.12,.10,outside));
        if(abs(outward.z)>.99 && mirrorMix>.001 && dot(mirrorPlane.xyz,outward)>.99 && abs(dot(world,outward)-mirrorPlane.w)<.1){
          vec4 clip=mirrorMatrix*vec4(world,1.);
          vec2 coord=.5+.5*clip.xy/clip.w;
          vec2 edge=min(coord,1.-coord);
          coord+=bow*vec2(.64,.85)+.00113*sin((panel-.5)*vec2(5.,6.));
          reflection=mix(reflection,texture2D(reflectedCourt,coord,3.7*soil-.51).rgb,
            mirrorMix*smoothstep(0.,.065,min(edge.x,edge.y)));
        }
        float f=${north ? '.238+.658' : '.196+.681'}*pow(1.-cosine,4.);
        float tint=abs(outward.x)>.99?.245:(dot(V,outward)>0.?mix(.39,.68,smoothstep(3.1,4.1,world.y)):.22);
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
    const box = new T.BoxGeometry(w, h, d)
    this.add(box, x, y, z, color)
    return box
  }
  finish(scene: T.Scene, name: string, mat: T.Material) {
    const obj = new T.Mesh(mergeGeometries(this.parts), mat)
    obj.name = name
    // Preserve each emitter centre for the offline collector before
    // discarding the individual cylinders.
    if (name.endsWith('-downlights')) {
      obj.userData.downlights = this.parts.map((part) => {
        part.computeBoundingBox()
        return part.boundingBox!.getCenter(new T.Vector3()).toArray()
      })
    }
    obj.castShadow = obj.receiveShadow = true
    scene.add(obj)
    for (const g of this.parts) g.dispose()
    return obj
  }
}

const trim = '#d8d5c9',
  aluminium = '#cfcbc2',
  seal = '#303637'

// The same through-bolted pull is visible from the hall and the square.
// The two open leaves rotate the entire assembly, including the standoffs.
function pull(frame: Joinery, x: number, z: number, open: boolean) {
  const metal = '#e2e0d5'
  for (const y of [1.963, 2.522]) {
    const stem = new T.CylinderGeometry(0.0135, 0.0135, 0.21, 10, 1, true)
    frame.add(open ? stem.rotateZ(Math.PI / 2) : stem.rotateX(Math.PI / 2), x, y, z, '#a6a39a')
    const boss = new T.CylinderGeometry(0.032, 0.032, 0.037, 14)
    frame.add(open ? boss.rotateZ(Math.PI / 2) : boss.rotateX(Math.PI / 2), x, y, z, metal)
  }
  for (const u of [-0.105, 0.105])
    frame.add(
      new T.CylinderGeometry(0.018, 0.018, 0.671, 14),
      open ? x + u : x,
      2.243,
      open ? z : z + u,
      metal,
    )
}

// The stone plinth ends at 48 cm and the arched sill starts at 70 cm.
// Seat the glazing inside that reveal, with the lower rail proud of the
// upper hinge. A photograph of a complete window would double the frame.
function basement(scene: T.Scene, frame: Joinery, rubber: Joinery) {
  const glass: T.BufferGeometry[] = []
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (35 / 3 + ((i + 0.5) * 35) / 9)
      rubber.box(x, 0.59, 9.04, 1.863, 0.216, 0.093, '#212525')
      for (const u of [-0.903, 0, 0.903]) frame.box(x + u, 0.59, 9.106, 0.039, 0.217, 0.102, '#938f81')
      for (const d of [-1, 1]) {
        const v = x + d * 0.4515
        glass.push(new T.PlaneGeometry(0.871, 0.162).rotateX(-0.173).translate(v, 0.59, 9.114))
        for (const edge of [-1, 1]) {
          const z = 9.114 - edge * 0.014
          rubber.box(v, 0.59 + edge * 0.079, z, 0.866, 0.014, 0.019, seal)
          frame.box(v, 0.59 + edge * 0.095, z, 0.866, 0.026, 0.051, '#adada4')
        }
      }
    }
  const windows = new T.Mesh(
    mergeGeometries(glass),
    new T.MeshStandardMaterial({ color: '#263b43', metalness: 0.12, roughness: 0.21 }),
  )
  windows.name = 'basement-hoppers'
  windows.receiveShadow = true
  scene.add(windows)
  for (const part of glass) part.dispose()
}

export function entrance(scene: T.Scene, maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const stone = new Joinery(),
    frame = new Joinery(),
    rubber = new Joinery(),
    lights = new Joinery()
  vestibule(scene, maps, mirror)
  // Fully open central pair. Narrow intermediate jambs on the six doors
  // stop below the transoms and leave the same passage as navigation.
  for (const side of [-1, 1]) {
    const hinge = side * (passage + 0.042)
    for (const offset of [0.049, leaf - 0.026]) {
      frame.box(hinge, (head + floor) / 2, paneZ + offset, 0.073, head - floor, 0.065, aluminium)
      rubber.box(hinge, (head + floor) / 2, paneZ + offset, 0.046, head - floor, 0.091, seal)
    }
    for (const y of [floor + 0.083, 2.27, head - 0.052]) {
      const h = y < 1.3 ? 0.134 : 0.071
      frame.box(hinge, y, paneZ + 0.636, 0.067, h, leaf - 0.105, aluminium)
      rubber.box(hinge, y, paneZ + 0.636, 0.046, h + 0.019, leaf - 0.118, seal)
    }
    for (const y of [floor + 0.125, head - 0.144])
      frame.add(
        new T.CylinderGeometry(0.024, 0.024, 0.163, 12),
        hinge - side * 0.035,
        y,
        paneZ + 0.082,
        '#87887f',
      )
    pull(frame, hinge, paneZ + leaf - 0.152, true)
    for (let j = 0; j < 4; j++) {
      const x = side * (passage + ((outside - passage) * j) / 3)
      frame.box(x, (head + floor) / 2, paneZ, 0.075, head - floor, 0.137, aluminium)
      rubber.box(x, (head + floor) / 2, paneZ, 0.098, head - floor, 0.084, seal)
      if (j === 3) continue
      const u = x + (side * (outside - passage)) / 6
      for (const y of [floor + 0.083, 2.27, head - 0.095]) {
        const h = y < 1.3 ? 0.134 : 0.071
        frame.box(u, y, paneZ, 0.769, h, 0.093, y < 1.3 ? '#969487' : aluminium)
        rubber.box(u, y, paneZ, 0.757, h + 0.02, 0.069, seal)
      }
      pull(frame, u + side * (j === 1 ? -0.28 : 0.28), paneZ, false)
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
    rubber.box(x, (top + head) / 2, paneZ, 0.072, top - head, 0.066, seal)
  }
  for (let j = 0; j <= 4; j++) {
    const y = head + (j * (top - head)) / 4
    frame.box(0, y, paneZ, 7.68, j === 0 ? 0.104 : 0.054, 0.136, aluminium)
    rubber.box(0, y, paneZ, 7.62, j === 0 ? 0.123 : 0.075, 0.087, seal)
  }
  // Continuous header and grooved threshold over the granite/marble joint.
  frame.box(0, head + 0.032, paneZ, 7.638, 0.14, 0.191, '#b8b6ac')
  rubber.box(0, head - 0.042, paneZ, 7.615, 0.012, 0.17, seal)
  frame.box(0, floor + 0.004, paneZ - 0.049, 7.62, 0.013, 0.236, '#9b9b8f')
  for (let i = 0; i < 4; i++)
    rubber.box(0, floor + 0.011, paneZ - 0.13 + i * 0.044, 7.604, 0.003, 0.012, seal)
  stone.box(0, 6.72, 6.1, 7.8, 3.71, 0.21, '#a59884')
  stone.box(0, 8.51, 7.56, 7.64, 0.1, 3.06, trim)
  for (let i = -3; i <= 3; i++) {
    for (const z of [6.72, 7.99, 10.6, 14.1, 17.6]) {
      const inner = z < 9
      const x = i * (inner ? 1.028 : 2.86),
        y = inner ? 8.45 : top - 0.083
      frame.add(new T.CylinderGeometry(0.145, 0.136, 0.023, 20), x, y, z, aluminium)
      frame.add(new T.CylinderGeometry(0.118, 0.124, 0.012, 20, 1, true), x, y - 0.016, z, '#5c5953')
      lights.add(new T.CylinderGeometry(0.104, 0.104, 0.013, 20), x, y - 0.011, z, '#fffae7')
    }
  }
  portico(stone, rubber)
  basement(scene, frame, rubber)
  const inserts = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 })
  rubber.finish(scene, 'entrance-gaskets', inserts).castShadow = false
  entranceFinish(scene, maps, 'entrance', stone, frame, lights)
}

function portico(stone: Joinery, rubber: Joinery) {
  // Smooth turned shafts and stepped capitals. The reference photograph
  // shows a very light, painted underside with flush recessed fittings.
  stone.box(0, top - 0.036, 9 + depth / 2, width - 0.07, 0.072, depth - 0.03, '#fff9ef')
  for (const side of [-1, 1]) {
    plinth(stone, side)
    for (const offset of [0.9, 2.33]) {
      const x = side * (width / 2 - offset),
        z = mainLanding.plinthZ
      const profile = [
        [0.593, 1.236],
        [0.596, 1.283],
        [0.577, 1.304],
        [0.535, 1.312],
        [0.527, 1.333],
        [0.547, 1.35],
        [0.549, 1.372],
        [0.533, 1.395],
        [0.502, 1.411],
        [0.488, 1.452],
        [0.486, 1.58],
        [0.454, height - 1.04],
        [0.479, height - 1.018],
        [0.479, height - 0.988],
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
      stone.box(x, 1.123, z, 1.218, 0.177, 1.218, '#d2c7b2')
      stone.box(x, 1.22, z, 1.264, 0.056, 1.264, '#eae2cd')
      stone.box(x, height - 0.43, z, 1.37, 0.32, 1.37, trim)
    }
  }
  // The middle four treads span only the clear width between the plinths.
  // Keep the joints aligned with the 1.4 m courses of the upper landing.
  const w = mainLanding.edge / 8
  const slabs = new Set<T.BufferGeometry>()
  for (let step = 0; step < 7; step++) {
    const y = ((step + 1) * floor) / 7,
      front = mainLanding.front - step * mainLanding.tread
    const back = step === 6 ? 9 : front - 0.456
    const skip = step >= 2 && step < 6 ? 2 : 0
    const span = (16 - 2 * skip) * w + (step < 2 ? 2 * mainLanding.extension : 0)
    stone.box(0, (y - 0.033) / 2, (front + back) / 2, span, y - 0.033, front - back, '#73736e')
    for (let j = skip; j < 16 - skip; j++) {
      // The two lowest treads extend past the face of each plinth until
      // they meet the sloping cheek. Don't leave a slot open to the paving.
      const extra = step < 2 && (j === 0 || j === 15) ? mainLanding.extension : 0
      const x = (j - 7.5) * w + (Math.sign(j - 7.5) * extra) / 2
      const tile = w + extra
      const slab = stone.box(
        x,
        y - 0.019,
        (front + back) / 2 + 0.013,
        tile - 0.006,
        0.038,
        front - back + 0.018,
        (j + step) % 3 ? '#b5b9b7' : '#a9afad',
      )
      slabs.add(slab)
      stone.box(x, y - 0.105, front - 0.006, tile - 0.006, 0.116, 0.029, '#a5a49c')
      if (step !== 6 || (j >= 2 && j < 14))
        for (const inset of [0.036, 0.073])
          rubber.box(x, y + 0.0006, front - inset, tile - 0.032, 0.002, 0.013, '#817c71')
    }
  }
  // Tag the granite before merging. A low plinth cap and the riser
  // share this draw but must not inherit the landing's grid and wear.
  for (const part of stone.parts) {
    const mask = new Uint8Array(part.getAttribute('position').count)
    if (slabs.has(part)) mask.fill(1)
    part.setAttribute('stairSlab', new T.BufferAttribute(mask, 1))
  }
}

// P37. Coursed facing returns along the landing. The raking coping next
// to each pair of columns is a solid cheek, not a texture on the stair.
function plinth(stone: Joinery, side: number) {
  const { plinthZ: z, edge, back } = mainLanding
  const run = back - 9
  const ashlar = '#c1b8a8'
  for (let i = 0; i < 6; i++) {
    const pitch = run / 6,
      u = 9 + (i + 0.5) * pitch
    for (const y of [0.366, 0.816]) stone.box(side * edge, y, u, 0.091, 0.445, pitch - 0.006, ashlar)
    stone.box(side * edge, 1.088, u, 0.158, 0.102, pitch - 0.004, '#d3cebf')
  }
  stone.box(side * edge, 0.088, 9 + run / 2, 0.131, 0.112, run, '#897e71')
  const axis = side * mainLanding.plinthX
  stone.box(axis, 0.48, z, 3.34, 0.947, 2.26, '#85796b')
  for (let i = -1; i <= 1; i++) {
    const x = axis + i * 1.111
    for (const y of [0.293, 0.704]) stone.box(x, y, z, 1.105, 0.405, 2.301, ashlar)
    stone.box(x + i * 0.024, 0.995, z, 1.13, 0.104, 2.373, '#ded6c3')
  }
  stone.box(axis, 0.927, z, 3.37, 0.045, 2.335, '#b2a38e')
  stone.box(axis, 0.097, z, 3.379, 0.144, 2.346, '#928476')
  stone.box(side * 11.639, 0.592, back, 0.902, 1.164, 0.227, ashlar)
  const length = mainLanding.front - back
  for (const cap of [false, true]) {
    const g = new T.BoxGeometry(cap ? mainLanding.copingWidth : 0.297, 1, length)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = mainLanding.copingTop - 0.082 - (p.getZ(i) / length + 0.5) * mainLanding.drop
      p.setY(i, cap ? y + (p.getY(i) + 0.5) * 0.082 : p.getY(i) > 0 ? y : 0.02)
    }
    g.computeVertexNormals()
    stone.add(g, side * mainLanding.cheekX, 0, back + length / 2, cap ? '#ded6c3' : ashlar)
  }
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
    // The entrance batches also contain columns, soffits and door reveals.
    // Only upward-facing treads and landings below the lobby sill are paving.
    shader.fragmentShader = mixedSpecular(
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
          diffuseColor.rgb*=.82+.61*texture2D(map,vMapUv).rgb;
          float height=(cameraPosition-vViewPosition*mat3(viewMatrix)).y;
          float tread=step(height,1.145)*step(.9,(normalize(vNormal)*mat3(viewMatrix)).y);
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,${dryStone.roughness},tread);
          `,
        ),
      `mix(1.,${dryStone.specularIntensity},tread)`,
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
        (library ? '' : 'attribute float stairSlab;\n') +
        'varying vec4 stairPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n stairPoint=vec4(position,${library ? '1.' : 'stairSlab'});`,
        )
      shader.fragmentShader =
        'varying vec4 stairPoint; uniform sampler2D aggregate;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
        #include <color_fragment>
        // P37. The landing shares the granite courses of the stairs.
        // Keep the cut joints in world units on the long upper slab.
        float treadWear=0.;
        if(tread>.5 && ${library ? 'stairPoint.z<=-65.41' : 'stairPoint.w>.5'}){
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
          treadWear=.04*track-.035*exposed+.04*(fleck-.4);
          diffuseColor.rgb*=(.76+.41*fleck+.084*stoneSeed)*(1.-.58*grout-.062*exposed);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.58,.65),shelter);
        }
      `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n roughnessFactor-=treadWear*tread;',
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
