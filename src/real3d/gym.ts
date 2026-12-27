import * as T from 'three'
import type { View } from '../binhai3d/routes'
import type { Model } from '../binhai3d/model'
import { tennisEntry } from '../binhai3d/tennis'
import { archHeight, lamps, lampRows, hallLight, highWindows, indoor, halos, type GymMaps } from './gymLight'
import { screens, centres, dividers, net, courtSurface } from './courts'
import atlas from './atlas.json'

const red = '#95372e',
  steel = '#bcb9a7',
  ivory = '#eee9d9',
  green = '#677362',
  iron = '#353439'
const Z = -126
const sides = [-1, 1]

// B07. Extrude the same parabola for the exterior skin and the exposed
// structural ribs. Ribs follow the arc, with the standing seams running down it.
function roof(m: Model, maps: GymMaps) {
  const g = new T.PlaneGeometry(66.87, 46.48, 1, 72).rotateX(-Math.PI / 2)
  const { position, normal } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const u = position.getZ(i)
    position.setY(i, archHeight(u))
    const a = Math.atan((11.1 * u) / 529)
    normal.setXYZ(i, 0, Math.cos(a), Math.sin(a))
  }
  const mat = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.26, envMapIntensity: 0.55 })
  const [x, y, w, h] = atlas.tennisMetal
  mat.onBeforeCompile = (s) => {
    s.uniforms.roofPlate = { value: maps.facades }
    s.uniforms.scuff = { value: maps.render }
    s.fragmentShader =
      'uniform sampler2D roofPlate,scuff;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec2 p=pos.xz-vec2(42.,-126.);
      vec2 tc=vec2(abs(fract(p.x/15.)*2.-1.),.5+p.y/46.5);
      vec2 px=vec2(${x}.,${y}.)+tc*vec2(${w}.,${h}.);
      vec3 sheet=textureLod(roofPlate,vec2(px.x/1536.,1.-px.y/1024.),clamp(log2(max(1.,length(fwidth(px)))),0.,2.)).rgb;
      float seam=fract(p.x/.46)-.5, aa=fwidth(p.x)/.46;
      float roll=(1.-smoothstep(.014,.059+aa*.44,abs(seam)))/(1.+aa*7.);
      float streak=texture2D(scuff,p*vec2(.57,.067)).r;
      float sunfade=smoothstep(12.,23.,abs(p.y));
      float variations=fract(sin(floor(p.x/.46)*15.3)*196.24);
      diffuseColor.rgb=mix(vec3(.117,.023,.021),sheet,.63)*(.73+streak*.59+variations*.081+sunfade*.12);
      diffuseColor.rgb*=1.-.26*roll;
      // Contact at the flashing under each row of turbine caps.
      vec2 vent=vec2(mod(p.x-4.,14.)-7.,mod(p.y+6.21,12.42)-6.21);
      float cap=1.-smoothstep(.54,1.7,length(vent));
      diffuseColor.rgb*=1.-.62*cap*step(abs(p.y),17.)*step(abs(p.x-32.),27.);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*vec3(.82*roll*sign(seam)+.065*(streak-.35),0.,0.));
      roughnessFactor=.54+.27*streak-.15*roll;
    `,
        )
  }
  const skin = new T.Mesh(g, mat)
  skin.position.set(75, 0, Z)
  skin.name = 'tennis-vault'
  skin.castShadow = skin.receiveShadow = true
  // Shadow faces must include the back of the roof above the occupied hall.
  mat.shadowSide = T.DoubleSide
  m.scene.add(skin)
  for (const s of sides) {
    const x = 75 + s * 33
    for (let j = 0; j < 36; j++) {
      const a = -23 + (46 * j) / 36,
        b = a + 46 / 36,
        ya = archHeight(a),
        yb = archHeight(b)
      m.quad(
        'solid',
        [
          [x, 9.86, Z + a],
          [x, 9.86, Z + b],
          [x, yb, Z + b],
          [x, ya, Z + a],
        ],
        '#e5ded5',
      )
      m.box(
        x,
        (ya + yb) / 2,
        Z + (a + b) / 2,
        1.04,
        0.23,
        Math.hypot(b - a, yb - ya) + 0.03,
        '#7d2c28',
        0,
        0,
        Math.atan2(ya - yb, b - a),
      )
    }
    m.box(x + s * 0.08, 11.16, Z, 0.25, 3.24, 23.6, '#263135')
    for (let k = -5; k <= 5; k++) m.box(x + s * 0.25, 11.16, Z + k * 2.34, 0.13, 3.28, 0.09, '#687675')
    for (let k = 0; k <= 21; k++)
      m.box(x + s * 0.154, 9.58 + k * 0.15, Z, 0.15, 0.05, 23.5, '#50615d', 0, s * 0.32)
    for (const u of [-1, 1]) m.box(x + s * 0.16, 11.16 + u * 1.64, Z, 0.31, 0.15, 23.85, steel)
  }
  for (let i = 0; i < 4; i++)
    for (const u of [-12.42, 0, 12.42]) {
      const x = 53 + i * 14,
        z = Z + u,
        y = archHeight(u)
      m.box(x, y + 0.04, z, 1.17, 0.082, 1.16, '#692e2b', 0, 0, Math.atan((u * 11.1) / 529))
      m.pole(x, y + 0.23, z, 0.426, 0.65, '#4b3735')
      for (const dy of [0.21, 0.37, 0.53]) m.pole(x, y + dy, z, 0.485, 0.048, '#937b70')
      m.pole(x, y + 0.64, z, 0.551, 0.13, '#ded1bb')
      m.pole(x, y + 0.73, z, 0.46, 0.078, ivory)
    }
}

function shell(m: Model, maps: GymMaps) {
  // A roof silhouette for the minimap, sun and orbit camera. Walking uses
  // the individual wall segments so the west entrance stays open.
  m.blocks.push({ x: 75, z: Z, w: 66, d: 46, h: 15.7, roof: '#743935' })
  const prev = m.boxBatch
  m.boxBatch = 'gym-coat'
  for (const s of sides) {
    const z = Z + s * 22.86,
      x = 75 + s * 32.86
    m.box(75, 5, z, 66, 10, 0.28, red)
    m.obstacles.push({ x: 75, z, w: 66, d: 0.68, h: 10 })
    m.box(75, 9.99, z + s * 0.22, 66.7, 0.31, 0.48, '#6e3128')
    m.box(75, 0.34, z + s * 0.17, 66.1, 0.68, 0.16, '#6b5651')
    for (let j = -5; j <= 5; j++) {
      const px = 75 + j * 6.46
      m.box(px, 4.97, z + s * 0.16, 0.36, 9.94, 0.19, '#ae6152')
      if (j % 2 === 0) {
        m.pole(px, 4.98, z + s * 0.34, 0.082, 9.84, steel)
        for (const y of [0.3, 3.7, 7.3, 9.6]) m.box(px, y, z + s * 0.32, 0.2, 0.072, 0.25, '#634e45')
      }
    }
    const gap = s < 0 ? 2 : 0
    for (const side of sides) {
      const cz = Z + side * (11.5 + gap / 2)
      m.box(x, 5, cz, 0.28, 10, 23 - gap, red)
      m.obstacles.push({ x, z: cz, w: 0.7, d: 23 - gap, h: 10 })
    }
    if (gap) m.box(x, 6.42, Z, 0.28, 7.16, gap * 2, red)
    for (let j = -4; j <= 4; j++) {
      const cz = Z + 3.42 * j
      m.box(x + s * 0.15, 7.56, cz, 0.17, 3.26, 1.27, '#241f22')
      for (let k = 0; k <= 10; k++)
        m.box(x + s * 0.26, 6.02 + 0.304 * k, cz, 0.154, 0.069, 1.21, steel, 0, s * 0.21)
      for (const side of sides) m.box(x + s * 0.24, 7.54, cz + side * 0.63, 0.17, 3.29, 0.061, '#b1a59b')
    }
  }
  roof(m, maps)
  tennisEntry(m)
  m.boxBatch = prev
}

// The P24 wall is lined with radiators and divided by folding blackout curtains.
function lining(m: Model) {
  const box = m.box.bind(m)
  for (const s of sides) {
    const z = Z + s * 22.68
    box(75, 2.45, z, 65.6, 4.72, 0.16, green)
    box(75, 7.42, z, 65.6, 5.22, 0.16, '#dfddcf')
    box(75, 4.84, z, 65.7, 0.086, 0.29, steel)
    box(75, 0.29, z, 65.6, 0.36, 0.33, iron)
    for (let j = -5; j <= 5; j++) {
      const x = 75 + j * 6.46
      box(x, 5.15, z - s * 0.28, 0.42, 10.14, 0.58, steel)
      if (j === 5) continue
      const u = x + 3.23
      if (s > 0 && j === 3) continue
      box(u, 1, z - s * 0.18, 2.65, 0.94, 0.26, '#a5a49e')
      for (let k = -11; k <= 11; k++) box(u + k * 0.11, 1, z - s * 0.33, 0.046, 0.86, 0.058, '#73726d')
      if (j === 4 || j === -5) {
        for (const a of sides)
          for (const y of [2.54, 7.33]) box(u, y, z - s * 0.28, 7.36, 0.087, 0.11, steel, 0, 0.647 * a)
      }
    }
    // P24: dark cover at the side exit and narrow frame, with light visible
    // through the parted fabric. This is a closed door in the walkable plan.
    if (s > 0) {
      const doorX = 97.61
      box(doorX, 1.53, z - 0.3, 1.78, 2.84, 0.29, iron)
      for (const side of sides) {
        box(doorX + side * 0.85, 1.52, z - 0.52, 0.071, 2.86, 0.23, steel)
        for (let j = 0; j < 8; j++)
          box(
            doorX + side * (0.09 + j * 0.1),
            1.5,
            z - 0.59 + 0.04 * (j % 2),
            0.127,
            2.71,
            0.106,
            j % 2 ? '#26242a' : '#171922',
            0,
            side * 0.044,
          )
      }
      box(doorX, 2.91, z - 0.53, 1.86, 0.094, 0.32, steel)
      m.boxBatch = 'gym-pane'
      box(doorX, 2.41, z - 0.496, 0.087, 0.82, 0.025, '#fff2d7')
      m.boxBatch = 'gym-lining'
      m.obstacles.push({ x: doorX, z: z - 0.37, w: 1.9, d: 1.07, h: 2.93 })
    }
    const x = 75 + s * 32.67
    for (const side of sides) {
      const gap = s > 0 ? 0 : 2
      box(x, 2.46, Z + side * (11.4 + gap / 2), 0.14, 4.75, 22.8 - gap, green)
    }
    if (s < 0) box(x, 3.84, Z, 0.14, 2.02, 4, green)
    box(x, 7.48, Z, 0.15, 5.38, 45.5, '#dbd5c1')
    for (let i = -44; i <= 44; i++) {
      const u = i * 0.505,
        h = archHeight(u) - 10.19
      if (h > 0.03) box(x, 10.05 + h / 2, Z + u, 0.156, h, 0.504, '#c9c7b7')
    }
    for (let i = -4; i <= 4; i++) {
      const u = i * 4.82
      const lintel = s < 0 && i === 0 ? 2.9 : 0
      box(
        x - s * 0.26,
        (archHeight(u) + lintel) / 2 - 0.18,
        Z + u,
        0.51,
        archHeight(u) - 0.56 - lintel,
        0.31,
        steel,
      )
      if (lintel) {
        box(x + 0.255, 2.972, Z, 0.53, 0.228, 4.45, steel)
        for (const a of sides) box(x + 0.255, 1.51, Z + a * 2.115, 0.53, 2.94, 0.253, steel)
      }
      if (i === 4) continue
      const cz = Z + u + 2.41
      box(x - s * 0.13, 7.93, cz, 0.14, 6.08, 4.62, ivory)
      m.boxBatch = 'gym-pane'
      box(x - s * 0.225, 9.39, cz, 0.068, 2.67, 4.4, '#ecf6ff')
      for (const a of sides) box(x - s * 0.225, 6.45, cz + a * 1.19, 0.068, 2.68, 1.21, '#e9f0fb')
      m.boxBatch = 'gym-lining'
      for (const a of [-1, 0, 1]) box(x - s * 0.28, 9.39, cz + a * 1.11, 0.065, 2.68, 0.066, steel)
      const closed = i === 0 || i === -1
      for (let a = 0; a < (closed ? 16 : 4); a++) {
        const dx = closed ? Math.sign(i + 0.5) * (-2.31 + a * 0.154) : 1.83 + a * 0.141
        box(
          x - s * (0.52 + 0.049 * Math.sin(a * 3.24)),
          7.63,
          cz + dx,
          0.125,
          7.78,
          0.19,
          a % 2 ? '#353540' : '#282837',
          a % 2 ? 0.42 : -0.48,
        )
      }
      if (s === 1 || Math.abs(cz - Z) > 4) {
        box(x - s * 0.32, 0.98, cz, 0.31, 0.79, 2.46, '#a5a49e')
        for (let j = -10; j <= 10; j++) box(x - s * 0.51, 0.98, cz + 0.11 * j, 0.093, 0.75, 0.042, '#72726e')
      }
    }
  }
}

function trusses(m: Model) {
  for (let i = 0; i < 36; i++) {
    const a = -23 + (46 * i) / 36,
      b = a + 46 / 36
    const y = (archHeight(a) + archHeight(b)) / 2
    const slope = Math.atan2(archHeight(a) - archHeight(b), b - a)
    const cap = Math.hypot(b - a, archHeight(a) - archHeight(b))
    const mid = Z + (a + b) / 2
    m.box(75, y - 0.17, mid, 65.8, 0.1, cap + 0.015, i % 2 ? '#9e9888' : '#b1ac9a', 0, 0, slope)
    m.box(75, y - 0.27, mid, 65.8, 0.11, 0.087, steel)
    // Secondary diagonal steel webs between the arch and the purlins.
    for (const row of lampRows) {
      m.box(row, y - 1.22, mid, 0.078, 0.073, cap + 0.023, ivory, 0, 0, slope)
      m.box(
        row,
        y - 0.74,
        mid,
        0.047,
        0.046,
        Math.hypot(cap, 0.95),
        steel,
        0,
        0,
        slope + (i % 2 ? 1 : -1) * Math.atan(0.95 / cap),
      )
    }
    for (let j = -5; j <= 5; j++) {
      const x = 75 + j * 6.46
      m.box(x, y - 0.58, mid, 0.19, 0.68, cap + 0.02, steel, 0, 0, slope)
      m.box(x, y - 0.92, mid, 0.42, 0.054, cap + 0.035, '#dad5c0', 0, 0, slope)
    }
  }
  for (const x of lampRows)
    for (const u of lamps) {
      const y = archHeight(u) - 1.6,
        z = Z + u
      m.box(x, y + 0.86, z, 0.036, 1.32, 0.041, steel)
      m.box(x, y + 0.22, z, 0.29, 0.28, 0.28, iron)
      m.box(x, y + 0.09, z, 0.42, 0.13, 0.47, '#625e55')
      m.boxBatch = 'gym-lamp'
      m.box(x, y + 0.012, z, 0.35, 0.055, 0.37, '#fff6dc')
      m.boxBatch = 'gym-lining'
    }
}

function seating(m: Model, x: number) {
  // Blue benches and a high chair on the net line in P24.
  const box = m.box.bind(m)
  for (const a of sides) {
    const z = Z + a * 2.1
    box(x, 0.51, z, 0.19, 0.087, 2.45, iron)
    for (const s of sides) {
      box(x, 0.32, z + 0.91 * s, 0.08, 0.43, 0.088, iron)
      box(x, 0.153, z + 0.91 * s, 0.72, 0.076, 0.087, iron)
    }
    box(x + 0.235, 0.816, Z + a * 0.29, 0.038, 1.52, 0.038, ivory, 0, -0.19)
    box(x - 0.235, 0.816, Z + a * 0.29, 0.038, 1.52, 0.038, ivory, 0, 0.19)

    for (const u of [-0.94, -0.34, 0.34, 0.94]) {
      box(x, 0.576, z + u, 0.43, 0.064, 0.436, '#3d9ae4')
      box(x + 0.224, 0.788, z + u, 0.056, 0.404, 0.436, '#318bd8', 0, -0.133)
      box(x + 0.204, 0.931, z + u, 0.049, 0.047, 0.196, '#173150', 0, -0.133)
    }
  }
  for (let i = 1; i <= 5; i++) box(x - 0.389 + 0.051 * i, 0.122 + 0.254 * i, Z, 0.04, 0.032, 0.61, ivory)
  box(x, 1.56, Z, 0.46, 0.051, 0.67, steel)
  box(x + 0.232, 1.76, Z, 0.053, 0.39, 0.67, ivory)
  m.obstacles.push({ x, z: Z, w: 1, d: 6.65, h: 1.96 })
}
const walk: Record<string, number[]> = {
  inside: [45, -141, 98, -117, 5.35],
  truss: [53, -114, 75, -122, 15],
  chairs: [63, -122, 67, -126, 1.5],
  baseline: [76, -109, 76, -145, 3.59],
  curtain: [95, -121, 108, -126, 6.1],
  portal: [38, -126, 55, -126, 2.43],
  return: [46, -122, 33, -126, 1.83],
}
export function gym(maps: GymMaps) {
  const light = hallLight()
  const room = new T.Group()
  room.name = 'indoor-tennis'

  function build(m: Model) {
    shell(m, maps)
    const prev = m.boxBatch
    m.boxBatch = 'gym-lining'
    lining(m)
    trusses(m)
    room.add(halos())
    courtSurface(room, maps, 'inside', light)
    const inside = screens(room, 'gym')
    for (const x of centres) net(m, inside.fabric, x, Z, 12.8, 1.07, 0.11)
    for (const x of dividers) {
      seating(m, x - 0.77)
      inside.fabric(x, Z, 37, 0.115, 2.06, 0.08, false)
      m.box(x, 2.18, Z, 0.021, 0.03, 37, '#27262a')
      m.box(x, 0.149, Z, 0.034, 0.067, 37, iron)
      m.obstacles.push({ x, z: Z, w: 0.072, d: 37, h: 2.18 })
      for (const s of sides) m.box(x, 1.14, Z + s * 18.5, 0.065, 2.11, 0.069, iron)
    }
    // Thin catch net behind the eastern baseline and a sagging cord in each bay.
    for (let i = -4; i < 4; i++) {
      const u = Z + 4.82 * (i + 0.5)
      inside.fabric(105.94, u, 4.82, 0.145, 2.83, 0.146, false)
      m.box(105.94, 1.6, u - 2.41, 0.053, 3.02, 0.051, iron)
      for (let j = 0; j < 12; j++) {
        const t = (j + 0.5) / 12 - 0.5
        m.box(
          105.94,
          2.97 - 0.146 * (1 - 4 * t * t),
          u + t * 4.82,
          0.019,
          0.032,
          0.406,
          iron,
          0,
          0,
          -0.24 * t,
        )
      }
      m.obstacles.push({ x: 106.79, z: u, w: 1.79, d: 4.82, h: 3.16 })
    }
    m.box(105.94, 1.6, Z + 19.28, 0.053, 3.02, 0.051, iron)
    inside.finish()
    m.boxBatch = prev
    m.scene.add(room)
  }
  function finish(scene: T.Scene) {
    // Retain instancing for all radiators, rows of lights, seats and trusses.
    for (const mesh of [...scene.children]) {
      if (!(mesh instanceof T.InstancedMesh)) continue
      const key = mesh.userData.surface
      if (!['gym-lining', 'gym-lamp', 'gym-pane', 'gym-coat', 'gym-glass'].includes(key)) continue
      mesh.material.dispose()
      mesh.name = key
      if (key === 'gym-coat' || key === 'gym-glass') {
        const glass = key === 'gym-glass'
        mesh.material = new T.MeshStandardMaterial({
          roughness: glass ? 0.42 : 0.84,
          metalness: glass ? 0.51 : 0.02,
          envMapIntensity: glass ? 0.32 : 0.34,
        })
        const coat = mesh.material as T.MeshStandardMaterial
        coat.customProgramCacheKey = () => key
        coat.onBeforeCompile = (shader) => {
          shader.uniforms.finishTex = { value: maps.render }
          shader.uniforms.finishN = { value: maps.trimNormal }
          shader.fragmentShader =
            'uniform sampler2D finishTex,finishN;\n' +
            shader.fragmentShader
              .replace(
                '#include <color_fragment>',
                `
            #include <color_fragment>
            vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
            vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))));
            vec2 uv=face.y>.7?p.xz:vec2(face.z>.7?p.x:p.z,p.y);
            float grain=texture2D(finishTex,uv*.5).r;
            float dust=texture2D(finishTex,uv*vec2(.54,.042)).r;
            if(p.x<42.01&&diffuseColor.r>diffuseColor.g*2.)diffuseColor.rgb*=vec3(.59,.51,.47);
            float runoff=texture2D(finishTex,uv*vec2(1.84,.14)).g;
            diffuseColor.rgb*=(.63+.52*grain+.43*dust+.21*runoff)*mix(.57,1.,smoothstep(0.,1.24,p.y));
          `,
              )
              .replace(
                '#include <normal_fragment_maps>',
                `
              vec2 ripple=(texture2D(finishN,uv*.5).xy*2.-1.)*${glass ? '.031' : '.46'};
              vec3 slope=face.y>.7?vec3(ripple.x,0.,ripple.y):(face.z>.7?vec3(ripple,0.):vec3(0.,ripple.y,ripple.x));
              normal=normalize(normal+mat3(viewMatrix)*slope);
              roughnessFactor=${glass ? '.22+.25*runoff' : '.65+.24*grain+.18*dust'};
            `,
              )
        }
        continue
      }
      mesh.material =
        key === 'gym-lining'
          ? indoor(light, maps)
          : key === 'gym-pane'
            ? highWindows(maps.sky)
            : new T.MeshBasicMaterial({ color: new T.Color().setScalar(8.1) })
      mesh.castShadow = false
      room.add(mesh)
    }
  }
  return {
    build,
    light,
    contains(x: number, z: number) {
      return x > 35 && x < 108 && Math.abs(z - Z) < (x < 42 ? 2.3 : 23)
    },
    arrival(view: View, id: string | null) {
      const shot = id ? walk[id] : undefined
      if (view.name !== '网球馆' || !Array.isArray(shot)) return view
      const [x, z, u, v, lookHeight] = shot
      return { ...view, stand: [x, z], lookAt: [u, v], lookHeight } as View
    },
    finish,
    outside(m: Model) {
      const wire = screens(m.scene, 'outdoor')
      courtSurface(m.scene, maps, 'tennis')
      courtSurface(m.scene, maps, 'volleyball')
      return {
        net: (x: number, z: number, w: number, h: number) => net(m, wire.fabric, x, z, w, h, 0.035),
        fence: (x: number, z: number, len: number, alongX: boolean) =>
          wire.fabric(
            x + (alongX ? len / 2 : 0),
            z + (alongX ? 0 : len / 2),
            len,
            0.095,
            3.32,
            0,
            alongX,
            true,
          ),
        finish: wire.finish,
      }
    },
    update(p: T.Vector3) {
      // Only the narrow entrance is open. Keep its vista from the entire approach.
      room.visible =
        (p.x > 41.9 && p.x < 108 && Math.abs(p.z - Z) < 23.1 && p.y < 16.25) ||
        (p.x <= 42 && p.y < 6 && Math.abs(p.z - Z) < 3.1 + (42 - p.x) * 0.66)
    },
    dispose: () => light.dispose(),
  }
}
