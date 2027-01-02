import { floorHeight } from './roads'
import * as T from 'three'
import { Model, pattern, pi } from './model'

// Ochre, coral, honey and cool jade break up the long rows of trees.
const crowns = [
  ['#753955', '#d84c52', '#ff9961'],
  ['#225461', '#4e9a70', '#bcd95b'],
  ['#ae3959', '#fa6060', '#ffbe70'],
  ['#18646d', '#258775', '#8fcd77'],
  ['#a6404c', '#f77b38', '#ffda62'],
  ['#742c58', '#de5472', '#ffa07b'],
  ['#af5336', '#f89527', '#ffe367'],
  ['#425c5d', '#85b446', '#cfe479'],
]
// Different groups of broadleaf trees on the approaches, courts and lakeshore.
const summer = [
  ['#2c4231', '#536c3a', '#94a750'],
  ['#263d32', '#436449', '#81a569'],
  ['#393d22', '#677a30', '#aec35f'],
  ['#233f34', '#436c4c', '#88a861'],
  ['#2b3828', '#5e793c', '#adb85f'],
  ['#293f30', '#487044', '#96b465'],
  ['#423723', '#697133', '#afb656'],
  ['#293e32', '#507241', '#8da956'],
]
const spruce = ['#267060', '#598c49', '#92b53d', '#c4cc43']
const color = (from: string, to: string, t: number) =>
  '#' + new T.Color(from).lerp(new T.Color(to), t).getHexString()

export type TreeSite = {
  x: number
  z: number
  h: number
  width: number
  angle: number
  index: number
  willow?: boolean
  bloom?: string
  avenue?: boolean
  treePit?: boolean
  form?: { leanX: number; azimuth: number; coverage: number }
}
export class Planting {
  private sites: TreeSite[] = []
  private seed = 3698
  private foliage: number[] = []
  private shadows: number[] = []
  private herbs: number[] = []
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  willow(m: Model, x: number, z: number, size: number) {
    const colors = m.daylight
      ? ['#4c743c', '#739749', '#8fa953', '#a4b95e']
      : ['#92722e', '#d5a134', '#ebbc41', '#f3d668']
    if (!m.finishMaps?.branches) this.contact(x, z, 8 * size, 8 * size)
    if (m.grove) {
      m.grove.tree(x, z, 7.25 * size, 0, undefined, true)
      for (let j = 0; j < 9 * 13; j++) m.rand()
      for (let j = 0; j < 8 + 9 * 12 * 3; j++) this.random()
      return
    }
    if (m.finishMaps?.branches) {
      this.sites.push({
        x,
        z,
        h: 7.25 * size,
        width: 8.4 * size,
        angle: m.rand() * pi * 2,
        index: 2,
        willow: true,
      })
      // Same seeded placement for plants following the lakeside willows.
      for (let j = 1; j < 9 * 13; j++) m.rand()
      for (let j = 0; j < 8 + 9 * 12 * 3; j++) this.random()
      return
    }
    m.pole(x, 2 * size, z, 0.21 * size, 4 * size, '#645246')
    m.pole(x, 0.57 * size, z, 0.222 * size, 1.12 * size, '#dddacc')
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = (i ? 2.2 : 0) * size
      const u = x + Math.cos(a) * r,
        v = z + Math.sin(a) * r,
        y = (i ? 4.5 + this.random() : 5.96) * size
      m.oval(u, y, v, 1.98 * size, 1.54 * size, 1.92 * size, colors[i ? i % 2 : 2], true)
      for (let k = 0; k < 12; k++) {
        const angle = a + (this.random() - 0.5) * 2.6
        const length = (0.87 + this.random() * 1.28) * size
        const radius = (1.36 + this.random() * 0.55) * size
        const px = u + radius * Math.cos(angle),
          pz = v + radius * Math.sin(angle)
        m.oval(px, y + 0.73 * size - length, pz, 0.36 * size, length, 0.43 * size, colors[k % 3], true)
        const tint = new T.Color(colors[1 + (k % 3)])
        for (let j = 0; j < 4; j++) {
          const t = 0.24 + j * 0.44
          this.foliage.push(
            px + 0.3 * size * Math.cos(angle),
            y + size - t * length,
            pz + 0.3 * size * Math.sin(angle),
            0.85 * size,
            tint.r,
            tint.g,
            tint.b,
          )
        }
      }
    }
  }
  crown(
    m: Model,
    x: number,
    y: number,
    z: number,
    b: number,
    index: number,
    h: number,
    colours?: string[] | { leaves: string[]; petals: string },
    avenue = false,
    form?: TreeSite['form'],
  ) {
    // Avenue trees also use a custom leaf palette. Reserve petals for
    // explicitly flowering species, regardless of their foliage colour.
    const blossom = Array.isArray(colours) ? colours : colours?.leaves
    const palette = m.daylight && blossom ? blossom : (m.daylight ? summer : crowns)[index]
    const tones = palette.map((c) => new T.Color(c))
    // Keep the classic placement seed intact. A15 shows both narrow crowns
    // and wide mature trees interspersed along the same avenues.
    const variation = Math.sin(x * 13.71 + z * 16.32)
    if (m.finishMaps) b *= 1.015 + 0.185 * variation
    // Solid crowns already cast a moving shadow. Only paint contact at the roots.
    if (!m.grove && !m.finishMaps?.branches) this.contact(x, z, b * 3.85, b * 3.85)
    if (m.grove) {
      const petals = Array.isArray(colours) ? undefined : colours?.petals
      m.grove.tree(x, z, h, index, blossom?.[2], false, petals)
      this.contact(x, z, h * 0.52, h * 0.52)
      // Keep placement and species stable across scene styles.
      for (let i = 0; i < 7; i++) m.rand()
      for (let i = 0; i < 7 * 47 + 12; i++) this.random()
    } else if (m.finishMaps?.branches) {
      this.sites.push({
        x,
        z,
        h,
        width: b * 2.68,
        angle: m.rand() * pi * 2,
        index,
        bloom: blossom?.[2],
        avenue,
        form,
      })
      // Consume the same random samples as the seven original crown clusters.
      for (let i = 1; i < 7; i++) m.rand()
      for (let i = 0; i < 7 * 47 + 12; i++) this.random()
    } else {
      // Clustered branches and lit leaf sprays follow the same ellipsoid.
      for (let j = 0; j < 7; j++) {
        const a = (j * pi) / 3
        const r = j === 6 ? 0 : b * (0.48 + this.random() * 0.21)
        const u = x + r * Math.cos(a),
          v = z + r * Math.sin(a)
        const extra = m.finishMaps ? 0.18 * Math.sin(x + j * 16.4) + 0.185 * variation : 0
        const high = y + (extra + (j === 6 ? 0.7 : 0.04 + this.random() * 0.32)) * b
        const w = b * (0.54 + this.random() * 0.21)
        const k = T.MathUtils.clamp((high - y) / b + 0.18 + (0.18 * Math.sin(a) - 0.18 * Math.cos(a)), 0, 1)
        m.oval(u, high, v, w, w * (m.daylight ? 1.12 : 0.99), w, color(palette[0], palette[1], k), true)
        for (let i = 0; i < 23; i++) {
          const sy = (2 * (i + 0.5)) / 23 - 1,
            polar = i * 2.39996 + a
          const t = Math.sqrt(1 - sy * sy),
            sx = t * Math.cos(polar),
            sz = t * Math.sin(polar)
          const l = T.MathUtils.clamp(
            k * 0.43 + 0.29 + sy * 0.39 + sz * 0.16 - sx * 0.22 + this.random() * 0.16,
            0,
            1,
          )
          const c = tones[0]
            .clone()
            .lerp(tones[1], Math.min(1, l * 2))
            .lerp(tones[2], Math.max(0, l * 2 - 1))
          this.foliage.push(
            u + w * sx * 0.94,
            high + w * sy * 0.91,
            v + w * sz * 0.94,
            w * (0.86 + this.random() * 0.48),
            c.r,
            c.g,
            c.b,
          )
        }
      }
      for (const s of [-1, 1]) {
        m.pole(x + s * b * 0.24, y - b * 0.48, z, b * 0.044, b * 0.95, '#804336', -s * 0.65)
        m.pole(x, b * 0.32, z + s * 0.13, b * 0.065, b * 0.64, '#74413c', 0, -s * 0.19)
      }
    }
    // Preserve the seed for the following trees when omitting the nine
    // tufts. Each had two placement draws and five blades at three draws each.
    if (m.grove || m.finishMaps?.branches) {
      for (let i = 0; i < 9 * 17; i++) this.random()
      return
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        d = 0.42 + this.random() * 0.89
      this.tuft(x + d * Math.cos(a), z + d * Math.sin(a), 0.14 + this.random() * h * 0.04)
    }
  }
  contact(x: number, z: number, w: number, d: number) {
    this.shadows.push(x, z, w, d)
  }
  tuft(x: number, z: number, h: number) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        s = Math.sin(a),
        c = Math.cos(a),
        r = h * (0.15 + this.random() * 0.43)
      const u = x + s * r,
        v = z + c * r
      const col = new T.Color(spruce[Math.floor(this.random() * 4)])
      this.herbs.push(u, v, h * (0.48 + this.random() * 0.7), s, c, col.r, col.g, col.b)
    }
  }
  flowerbed(m: Model, x: number) {
    const palette = ['#fff0c5', '#ff876e', '#ffbd50', '#ffa587']
    for (let i = 0; i < 135; i++) {
      const z = 41 + 0.306 * i
      const s = Math.sign(x)
      const u = x + (this.random() - 0.5) * 1.7
      this.tuft(x - s * (0.42 + this.random() * 0.29), z, 0.34 + this.random() * 0.29)
      const y = (m.grove ? 0.87 : 0.95) + this.random() * 0.27
      if (m.finishMaps?.flower) {
        m.finishMaps.flower(u, y, z)
        for (let j = 0; j < 6; j++) m.rand()
        continue
      }
      if (m.grove) {
        // Keep the six random draws used for each classic shrub and its
        // blooms. Nothing downstream should change with the planting density.
        const a = m.rand() * 2 * pi
        for (let j = 0; j < 5; j++) m.rand()
        const phase = i * 0.28 + x
        if (Math.sin(phase) + 0.35 * Math.cos(i * 0.63) < 0.32) continue
        const drift = Math.floor(phase / (2 * pi))
        const tint = i % 7 ? palette[((drift % 4) + 4) % 4] : '#fff4dc'
        const px = x + (u - x) * 0.74
        const radius = 0.151 + 0.03 * Math.sin(3.82 * i)
        const yaw = (u < x ? -pi / 2 : pi / 2) + Math.sin(a) * 1.27
        m.grove.foliage(px, 0.7, z, 0.306, 0.266, a)
        m.pole(px, (0.7 + y) / 2, z, 0.012, y - 0.7, '#62803c')
        m.grove.flower('bloom', px, y, z, radius, yaw, 0.66 + 0.29 * Math.cos(a), tint)
        continue
      }
      m.shrub(u, 0.59, z, 0.45, 0.44, 0.43, i % 3 ? '#579340' : '#86b82f', true)
      const col = ['#fff3af', '#ff8178', '#ffba26', '#ff6134'][i % 4]
      for (let j = 0; j < 4; j++)
        m.oval(
          u + Math.cos(j * 1.57) * 0.092,
          y,
          z + Math.sin(j * 1.57) * 0.097,
          0.112,
          0.108,
          0.123,
          col,
          true,
        )
      m.oval(u, y + 0.084, z, 0.095, 0.08, 0.1, '#ffbb35', true)
    }
  }
  finish(m: Model, surface = floorHeight, survey?: import('../real3d/plantingPlan').Survey) {
    m.finishMaps?.branches?.(m.scene, this.sites, survey)
    const shadow = pattern(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, m.soft ? 'rgba(49,40,74,.53)' : 'rgba(48,18,50,.59)')
      g.addColorStop(0.36, m.soft ? 'rgba(54,42,78,.24)' : 'rgba(68,20,48,.28)')
      g.addColorStop(1, m.soft ? 'rgba(65,51,89,0)' : 'rgba(58,23,51,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
    const shade = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: shadow, depthWrite: false, transparent: true }),
      this.shadows.length / 4,
    )
    const o = new T.Object3D()
    for (let i = 0; i < this.shadows.length; i += 4) {
      const [x, z, w, d] = this.shadows.slice(i, i + 4)
      o.position.set(x, surface(x, z) + 0.041, z)
      o.rotation.x = -pi / 2
      o.scale.set(w, d, 1)
      o.updateMatrix()
      shade.setMatrixAt(i / 4, o.matrix)
    }
    m.scene.add(shade)
    const geo = new T.BufferGeometry(),
      verts: number[] = [],
      colors: number[] = []
    for (let i = 0; i < this.herbs.length; i += 8) {
      const [x, z, h, s, c, r, g, b] = this.herbs.slice(i, i + 8)
      verts.push(
        x - c * h * 0.19,
        0,
        z + s * h * 0.19,
        x + s * h * 0.37,
        h,
        z + c * h * 0.37,
        x + c * h * 0.19,
        0,
        z - s * h * 0.19,
      )
      colors.push(r * 0.45, g * 0.41, b * 0.62, r * 1.47, g * 1.23, b, r * 0.61, g * 0.55, b * 0.64)
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const grass = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    grass.receiveShadow = true
    m.scene.add(grass)
    if (!this.foliage.length) return
    const leaves = pattern(128, 128, (c) => {
      const count = m.daylight ? 159 : 78
      for (let j = 0; j < count; j++) {
        const a = j * 2.4,
          r = Math.sqrt(j / count) * 52
        c.fillStyle = ['#fff5dd', '#fffbf3', '#f2d7ca', '#ffe9d9'][j % 4]
        c.beginPath()
        c.ellipse(
          64 + r * Math.sin(a),
          64 + r * Math.cos(a),
          (m.daylight ? 2.2 : 6) + this.random() * (m.daylight ? 2.4 : 6),
          (m.daylight ? 4 : 6) + this.random() * 5,
          a,
          0,
          2 * pi,
        )
        c.fill()
      }
    })
    const mat = new T.MeshBasicMaterial({ map: leaves, alphaTest: 0.45 })
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `
       vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
       float extent=instanceMatrix[0].x*(1.0-smoothstep(84.0,156.0,-mvPosition.z));
       mvPosition.xy+=position.xy*extent;
       gl_Position=projectionMatrix*mvPosition;
     `,
      )
    }
    // The opaque cores carry the canopy at distance. Cull leaf sprays by
    // neighbourhood, including the ones that have shrunk beyond the fog.
    const tiles = new Map<number, number[]>()
    const p = this.foliage
    for (let i = 0; i < p.length; i += 7) {
      const key = Math.floor(p[i] / 64) * 100 + Math.floor(p[i + 2] / 64)
      if (!tiles.has(key)) tiles.set(key, [])
      tiles.get(key)!.push(i)
    }
    o.rotation.set(0, 0, 0)
    const tint = new T.Color()
    for (const indices of tiles.values()) {
      const sprays = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, indices.length)
      indices.forEach((i, j) => {
        o.position.fromArray(p, i)
        o.scale.setScalar(p[i + 3])
        o.updateMatrix()
        sprays.setMatrixAt(j, o.matrix)
        sprays.setColorAt(j, tint.fromArray(p, i + 4))
      })
      sprays.computeBoundingSphere()
      sprays.userData.sprays = true
      m.scene.add(sprays)
    }
  }
}

// Fade close foliage along the sightline when driving underneath a canopy.
export function atmosphere(scene: T.Scene) {
  const visited = new Set<T.Material>()
  const vehicle = { value: new T.Vector3(0, -100, 0) }
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const material = obj.material
    if (!(material instanceof T.MeshLambertMaterial) && !material.alphaTest) return
    if (!(obj instanceof T.InstancedMesh) || visited.has(material)) return
    if (!material.flatShading && material.alphaTest !== 0.45 && !obj.userData.plant) return
    visited.add(material)
    const prior = material.onBeforeCompile
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + (obj.userData.plant ? ':leaf-occlusion' : ':canopy-occlusion')
    material.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms, renderer: T.WebGLRenderer) => {
      prior.call(material, shader, renderer)
      if (obj.userData.plant) {
        // Fade only fragments crossing the segment from the camera to
        // the cart. A nearby trunk must not hide an entire tree crown.
        shader.uniforms.vehicle = vehicle
        shader.vertexShader =
          'varying vec3 foliagePosition;\n' +
          shader.vertexShader.replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
          foliagePosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
          )
        shader.fragmentShader =
          'uniform vec3 vehicle; varying vec3 foliagePosition;\n' +
          shader.fragmentShader.replace(
            '#include <alphatest_fragment>',
            `#include <alphatest_fragment>
          if(vehicle.y>0.){
            vec3 ray=vehicle-cameraPosition, toLeaf=foliagePosition-cameraPosition;
            float f=dot(ray,toLeaf)/max(.001,dot(ray,ray));
            if(f>0. && f<1.){
              float offset=length(toLeaf-ray*f);
              float keep=smoothstep(.51+f*.54,1.06+f,offset);
              if(keep<fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296))))discard;
            }
          }`,
          )
      } else {
        shader.uniforms.vehicle = vehicle
        shader.vertexShader =
          'uniform vec3 vehicle;\n' +
          shader.vertexShader.replace(
            '#include <worldpos_vertex>',
            `
          #include <worldpos_vertex>
          vec3 a=(modelMatrix*instanceMatrix[3]).xyz-cameraPosition;
          vec3 b=vehicle-cameraPosition;
          float t=clamp(dot(a,b)/max(dot(b,b),.01),0.,1.);
          if(vehicle.y>0. && t<1. && length(a-b*t)<2.6)gl_Position=vec4(2.,2.,2.,1.);
       `,
          )
      }
    }
  })
  return vehicle.value
}
