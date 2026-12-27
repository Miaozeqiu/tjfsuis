import * as T from 'three'
import { Joinery } from './entrance'
import { gateStone, inscriptions } from './gateStone'

type Vec = [number, number, number]
const alloy = '#cccac2',
  iron = '#454d4d',
  dark = '#293035'
class Structure extends Joinery {
  rod(a: Vec, b: Vec, r: number, c = alloy) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b)
    const diff = to.sub(from)
    const mid = from.addScaledVector(diff, 0.5)
    const up = new T.Vector3(0, 1, 0)
    const q = new T.Quaternion().setFromUnitVectors(up, diff.clone().normalize())
    this.add(new T.CylinderGeometry(r, r, diff.length(), 10).applyQuaternion(q), mid.x, mid.y, mid.z, c)
  }
}

// Four uninterrupted fabric panels are stretched from the perimeter
// frame to each mast. Corners and seam lines share exact vertices.
function cloth(scene: T.Scene, metal: Structure, maps: Record<string, T.Texture>) {
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    tone: number[] = []
  const membrane = (x: number, z: number) => {
    const corners = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ]
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = corners[k],
        [x2, z2] = corners[(k + 1) % 4]
      const point = (a: number, t: number): Vec => {
        const span = (x1 + (x2 - x1) * a) * t,
          depth = (z1 + (z2 - z1) * a) * t
        const y = 3.665 + 1.46 * Math.pow(1 - t, 2.47) + 0.057 * Math.cos(a * 2 * Math.PI) * t
        return [x + span * 1.511, y, z + depth * 2.735]
      }
      for (let i = 0; i <= 18; i++) {
        const t = 0.034 + (0.966 * i) / 18
        for (let j = 0; j <= 12; j++) {
          const a = j / 12
          const id = pos.length / 3
          pos.push(...point(a, t))
          uv.push(a, t)
          const c = new T.Color(k % 2 ? '#99c5cf' : '#286383')
          tone.push(c.r, c.g, c.b)
          if (i && j) index.push(id - 14, id - 1, id, id - 14, id, id - 13)
        }
        if (i) metal.rod(point(0, t - 0.966 / 18), point(0, t), 0.022)
      }
      for (let j = 0; j < 12; j++) metal.rod(point(j / 12, 1), point((j + 1) / 12, 1), 0.029)
      const p = point(0, 1)
      metal.rod([p[0], 3.412, p[2]], p, 0.051)
      metal.rod([p[0], 3.414, p[2]], [x, 4.927, z], 0.028)
    }
    metal.rod([x, 3.46, z], [x, 5.385, z], 0.054)
    metal.add(new T.CylinderGeometry(0.067, 0.138, 0.091, 20), x, 5.014, z, alloy)
    metal.add(new T.SphereGeometry(0.089, 16, 10), x, 5.433, z, '#b2986e')
    metal.box(x, 3.408, z, 0.091, 0.124, 5.425, alloy)
    for (const s of [-1, 1]) {
      metal.box(x, 3.449, z + s * 2.722, 3.024, 0.153, 0.116, alloy)
      metal.box(x + s * 1.508, 3.449, z, 0.095, 0.145, 5.398, alloy)
    }
  }
  for (const s of [-1, 1]) for (const a of [6.51, 9.53]) membrane(s * a, 186)
  const g = new T.BufferGeometry()
  for (const [key, attr] of Object.entries({ position: pos, color: tone, uv }))
    g.setAttribute(key, new T.Float32BufferAttribute(attr, key === 'uv' ? 2 : 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.687,
    envMapIntensity: 0.54,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fabric = { value: maps.render }
    shader.vertexShader =
      'varying vec2 fold;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfold=uv;')
    shader.fragmentShader =
      'uniform sampler2D fabric;varying vec2 fold;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float margin=min(min(fold.x,1.-fold.x)*fold.y,1.-fold.y);
    float binding=1.-smoothstep(.019,.028,margin);
    float stitch=1.-smoothstep(.001,.003+fwidth(margin),abs(margin-.034));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.823,.81,.771),binding);
    diffuseColor.rgb*=(.82+.5*texture2D(fabric,fold*vec2(fold.y*3.,2.)).g)*(1.-.36*stitch);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if(!gl_FrontFacing)outgoingLight+=diffuseColor.rgb*.26;
      #include <opaque_fragment>
    `,
        )
  }
  const mesh = new T.Mesh(g, mat)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.name = 'south-fabric'
  scene.add(mesh)
}

// A14. Arched translucent sheets behind the names, held between rolled
// ribs. Split at the middle of each span to retain a slight overlap.
function arcade(scene: T.Scene, metal: Structure) {
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (const s of [-1, 1]) {
    const center = s * 19.69
    const at = (u: number, j: number): Vec => {
      const a = Math.PI * (j / 24 - 0.5)
      return [center + u, 2.6 + 1.01 * Math.cos(a), 183.12 + 2.19 * Math.sin(a)]
    }
    for (let k = -4; k <= 4; k++) {
      const u = k * 2.1
      if (k % 2 === 0) {
        for (const v of [-1, 1]) {
          const z = 183.11 + v * 2.01
          metal.box(center + u, 1.33, z, 0.117, 2.66, 0.117, iron)
          metal.box(center + u, 0.094, z, 0.253, 0.169, 0.23, iron)
          metal.rod([center + u, 2.173, z], [center + u, 2.638, z - v * 0.594], 0.042, iron)
        }
        metal.box(center + u, 2.589, 183.12, 0.105, 0.113, 4.49, iron)
      }
      for (let j = 0; j < 24; j++) {
        metal.rod(at(u, j), at(u, j + 1), 0.036, iron)
        if (k === 4) continue
        const id = pos.length / 3
        pos.push(...at(u, j), ...at(u, j + 1), ...at(u + 2.1, j + 1), ...at(u + 2.1, j))
        uv.push(0, j / 24, 0, (j + 1) / 24, 1, (j + 1) / 24, 1, j / 24)
        index.push(id, id + 1, id + 2, id, id + 2, id + 3)
      }
    }
    for (const j of [0, 6, 12, 18, 24]) metal.rod(at(-8.41, j), at(8.41, j), 0.034, iron)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const material = new T.MeshStandardMaterial({
    color: '#377386',
    roughness: 0.291,
    metalness: 0.119,
    transparent: true,
    opacity: 0.754,
    side: T.DoubleSide,
    envMapIntensity: 0.67,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 panel;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanel=uv;')
    shader.fragmentShader =
      'varying vec2 panel;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float stripe=fract(panel.x*113.);
    float rib=(1.-smoothstep(.03,.19,abs(stripe-.5)))*(1.-smoothstep(.001,.006,fwidth(panel.x)));
    diffuseColor.rgb*=.94+rib*.47;
   `,
      )
  }
  const cover = new T.Mesh(g, material)
  cover.name = 'south-vault'
  cover.receiveShadow = true
  scene.add(cover)
}

function lane(s: number, metal: Structure, lights: Joinery) {
  for (const a of [6.24, 9.76]) {
    const x = a * s
    metal.box(x, 0.093, 186, 0.391, 0.164, 1.457, dark)
    metal.box(x, 0.557, 186, 0.348, 0.861, 1.373, '#86969e')
    metal.box(x, 0.968, 186, 0.389, 0.087, 1.394, dark)
    metal.box(x, 1.034, 186, 0.407, 0.061, 1.448, '#b4c2c4')
    for (const k of [-1, 1]) {
      metal.box(x, 0.528, 186 + k * 0.693, 0.318, 0.687, 0.021, '#a9b4b5')
      metal.box(x, 0.873, 186 + k * 0.699, 0.252, 0.066, 0.02, dark)
      lights.box(x, 0.879, 186 + k * 0.711, 0.116, 0.015, 0.007, '#87ffca')
      metal.box(x + k * 0.18, 0.542, 186, 0.019, 0.639, 1.279, '#879394')
      for (const y of [0.282, 0.659, 0.815]) metal.box(x + k * 0.185, y, 186, 0.022, 0.041, 1.285, dark)
      for (const j of [-1, 1]) metal.box(x + k * 0.19, 0.554, 186 + j * 0.587, 0.023, 0.684, 0.02, iron)
    }
    metal.rod([x, 1.04, 186.39], [x, 1.238, 186.39], 0.041, iron)
    metal.add(new T.BoxGeometry(0.208, 0.298, 0.057).rotateX(-0.21), x, 1.322, 186.412, dark)
    metal.add(new T.BoxGeometry(0.173, 0.239, 0.01).rotateX(-0.21), x, 1.322, 186.448, '#354950')
    lights.add(new T.BoxGeometry(0.119, 0.012, 0.01).rotateX(-0.21), x, 1.249, 186.47, '#9cdfdb')
  }
  for (const a of [7.48, 8, 8.52]) {
    metal.box(a * s, 3.33, 188.626, 0.203, 0.115, 0.255, iron)
    lights.box(a * s, 3.27, 188.626, 0.16, 0.019, 0.215, '#fff4db')
  }
}
export function gateFinish(scene: T.Scene, maps: Record<string, T.Texture>) {
  const stone = new Joinery(),
    metal = new Structure(),
    lights = new Joinery()
  inscriptions(scene, maps, stone, metal)
  cloth(scene, metal, maps)
  arcade(scene, metal)
  for (const s of [-1, 1]) lane(s, metal, lights)
  // Fit the two lane controllers inside the existing island clearance.
  for (const z of [176.2, 185.85]) {
    metal.box(0, 0.313, z, 0.817, 0.119, 0.957, iron)
    for (const s of [-1, 1]) {
      metal.box(0, 1.119, z + s * 0.471, 0.684, 0.294, 0.026, dark)
      metal.box(0, 1.39, z + s * 0.459, 0.703, 0.028, 0.029, iron)
      for (let i = -6; i <= 6; i++) lights.box(i * 0.029, 1.11, z + s * 0.489, 0.019, 0.029, 0.008, '#98dd87')
      metal.box(0.381 * s, 0.618, z, 0.024, 0.471, 0.681, '#a7a8a3')
      metal.box(0.399 * s, 0.65, z + 0.21, 0.021, 0.093, 0.031, iron)
      for (let i = 0; i < 5; i++)
        metal.box(0.395 * s, 0.493 + i * 0.036, z - 0.121, 0.014, 0.017, 0.233, iron)
      for (const k of [-1, 1]) metal.box(0.378 * s, 1.296, z + 0.455 * k, 0.048, 0.343, 0.044, iron)
    }
  }
  stone.finish(scene, 'south-stone', gateStone(maps))
  metal.finish(
    scene,
    'south-alloy',
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.48,
      roughness: 0.367,
      envMapIntensity: 0.82,
    }),
  )
  lights.finish(scene, 'south-lights', new T.MeshBasicMaterial({ vertexColors: true }))
}
