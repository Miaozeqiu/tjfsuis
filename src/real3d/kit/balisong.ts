import * as T from 'three'
import { Parts, extrude, type Profile } from '../kitGeometry'
import { fieldFinish } from './finish'
import type { FieldKit } from './rack'

const steel = 0x828d99,
  ink = 0x151b22,
  graphite = 0x323e48,
  bronze = 0xe19a43
const pin = 0.755

// Each cross-section has a hollow grind, two lands and a narrow polished
// edge. Duplicate the normals at the grind lines to catch the sky separately.
function grind() {
  const section = [
    [-0.43, -1.21, 1.21, 0.217],
    [-0.24, -1.28, 1.28, 0.217],
    [0.13, -1.31, 1.31, 0.217],
    [0.51, -1.25, 1.24, 0.217],
    [0.72, -1.07, 1.12, 0.217],
    [0.93, -1.01, 1.043, 0.212],
    [1.21, -1.114, 1.013, 0.205],
    [1.39, -1.267, 1.004, 0.2],
    [1.565, -1.25, 0.995, 0.198],
    [1.99, -1.141, 0.962, 0.195],
    [2.54, -1.081, 0.919, 0.193],
    [3.27, -1.03, 0.873, 0.187],
    [4.74, -1.041, 0.838, 0.18],
    [5.95, -1.098, 0.813, 0.172],
    [7.05, -1.114, 0.815, 0.164],
    [7.71, -1.058, 0.873, 0.158],
    [8.42, -0.965, 0.982, 0.15],
    [9.07, -0.792, 1.067, 0.134],
    [9.72, -0.554, 1.102, 0.11],
    [10.33, -0.26, 1.043, 0.081],
    [11.03, 0.198, 0.957, 0.056],
    [11.55, 0.63, 0.848, 0.021],
    [11.78, 0.814, 0.818, 0.003],
  ] as const
  const points: number[] = [],
    indices: number[] = [],
    attrs: number[] = []
  function rim(edge: number, spine: number, thickness: number, j: number, side: number) {
    const chase = T.MathUtils.smoothstep(j, 11, 17)
    const taper = T.MathUtils.smoothstep(j, 6, 9)
    return [
      [-0.016 * (1 - taper), 0, 1],
      [0.14 + 0.77 * (1 - taper), 0.051, 1],
      [0.74 + 0.23 * (1 - taper), 0.477 - 0.219 * chase, 0.71],
      [0.991, 0.562 - 0.21 * chase, 0.48],
      [0.991, 0.86 - 0.28 * chase, 0.29],
      [0.99, 0.912 - 0.16 * chase, 0.35],
      [0.37, 1, 0.85],
      [0, 1, 0.93],
    ].map(([x, t, light]) => [side * thickness * x!, T.MathUtils.lerp(edge, spine, t!), light!] as const)
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      for (let j = 0; j < section.length; j++) {
        const [y, a, b, d] = section[j]!
        const profile = rim(a, b, d, j, s)
        const i = points.length / 3
        for (const [x, z, gloss] of [profile[k]!, profile[k + 1]!]) {
          points.push(x, y, z)
          attrs.push(gloss, k / 6, 0)
        }
        if (j)
          indices.push(
            ...(s === 1 ? [i - 2, i, i + 1, i - 2, i + 1, i - 1] : [i - 2, i + 1, i, i - 2, i - 1, i + 1]),
          )
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(attrs, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function tempered(map: T.Texture) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.75,
    roughness: 0.24,
    envMapIntensity: 1.36,
  })
  m.customProgramCacheKey = () => 'tide-steel'
  m.onBeforeCompile = shader => {
    shader.uniforms.grain = { value: map }
    shader.vertexShader =
      'varying vec3 blade;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      blade=position;
    `,
      )
    shader.fragmentShader =
      'varying vec3 blade;\nuniform sampler2D grain;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 p=blade.yz;
        vec4 rake=texture2D(grain,p*vec2(.25,.064));
        float polish=diffuseColor.r;
        float metal=p.x+.65*sin(p.y*3.4+p.x*2.16)+.34*sin(p.y*5.8+p.x);
        float wave=cos(1.72*metal+.88*sin(metal*2.13));
        float contour=sin(16.*metal+6.*sin(p.x*2.08+p.y*1.9)+p.y*7.);
        float bands=smoothstep(.82,.999,contour)*(1.-smoothstep(.16,.8,fwidth(metal)));
        vec3 indigo=vec3(.013,.039,.117);
        vec3 oxide=mix(indigo,vec3(.014,.43,.47),smoothstep(-.86,.92,wave));
        vec3 temper=mix(oxide,vec3(.54,.26,.075),smoothstep(.77,1.,sin(.91*p.x+.48*p.y+.22*wave)));
        temper+=vec3(.193,.297,.292)*bands;
        vec3 satin=vec3(.71,.81,.84);
        vec3 steel=mix(temper,satin,smoothstep(.67,1.,polish));
        float brush=sin(p.x*465.+.42*rake.b)*.038*(1.-smoothstep(.004,.01,fwidth(p.x)));
        diffuseColor.rgb=mix(vec3(.245,.264,.267),steel,smoothstep(.98,1.62,p.x))*(.84+.31*rake.b+brush);
        diffuseColor.rgb+=.16*(1.-rake.a);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=.32-.14*polish+.085*(rake.r-.5);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight+=diffuseColor.rgb*(.31+.32*polish);
        #include <opaque_fragment>
      `,
        )
  }
  return m
}

// Mill matching windows right through both scales. The pins, spacers and
// pivot sit between the two halves and move as a single rigid piece.
function handle(data: FieldKit, side: number) {
  const p = new Parts()
  const profile: Profile = [
    [-0.64, 0.18],
    [-0.51, 0.437],
    [-0.27, 0.58],
    [0.22, 0.58],
    [0.5, 0.48],
    [0.65, 0.21],
    [0.655, -0.52],
    [0.549, -0.96],
    [0.548, -1.74],
    [0.64, -3.6],
    [0.66, -6.36],
    [0.589, -8.81],
    [0.504, -10.99],
    [0.547, -11.7],
    [0.67, -12.24],
    [0.609, -12.78],
    [0.27, -12.98],
    [-0.518, -12.97],
    [-0.65, -12.83],
    [-0.62, -11.62],
    [-0.494, -10.18],
    [-0.489, -7.04],
    [-0.546, -4.26],
    [-0.657, -2.59],
    [-0.613, -1.36],
    [-0.686, -0.62],
  ]
  function plate(x: number, tint: number, width: number, scale: number) {
    const form = new T.Shape(profile.map(([d, y]) => new T.Vector2(d * side * scale, y)))
    for (const [a, b, r] of [
      [-2.35, -4.91, 0.233],
      [-6.02, -7.93, 0.272],
      [-9.1, -10.56, 0.203],
    ] as const) {
      const hole = new T.Path()
      hole.absarc(0, a, r, 0, Math.PI, false)
      hole.lineTo(-r, b)
      hole.absarc(0, b, r, Math.PI, 2 * Math.PI, false)
      hole.closePath()
      form.holes.push(hole)
    }
    const geo = extrude(form, width, 0.044).rotateY(Math.PI / 2)
    p.add(geo, tint, x)
  }
  for (const s of [-1, 1]) {
    plate(s * 0.394, steel, 0.191, 1)
    plate(s * 0.597, side === 1 ? 0x115260 : 0x1b394a, 0.153, 0.91)
    p.pin(ink, s * 0.701, 0, 0, 0.486, 0.097, 32)
    p.pin(bronze, s * 0.765, 0, 0, 0.401, 0.06, 32)
    p.pin(graphite, s * 0.809, 0, 0, 0.296, 0.091, 24)
    p.pin(ink, s * 0.859, 0, 0, 0.187, 0.052, 6)
    p.pin(steel, s * 0.876, 0, 0, 0.084, 0.032, 6)
    for (const y of [-1.365, -11.61, -12.476]) {
      p.pin(ink, s * 0.71, y, 0, 0.226, 0.055, 24)
      p.pin(bronze, s * 0.748, y, 0, 0.161, 0.033, 20)
      p.pin(ink, s * 0.763, y, 0, 0.089, 0.035, 6)
    }
    for (let i = 0; i < 4; i++) {
      p.box(i === 1 ? bronze : graphite, s * 0.716, -5.24 - i * 0.112, 0, 0.037, 0.065, 0.876, 0.014, [
        0.192 * side,
        0,
        0,
      ])
      p.box(steel, s * 0.721, -8.341 - i * 0.101, 0, 0.033, 0.052, 0.799, 0.014, [-0.25 * side, 0, 0])
    }
    p.box(bronze, s * 0.719, -2.967, 0.456 * side, 0.036, 1.564, 0.066, 0.015)
  }
  for (const y of [0, -1.365, -11.61, -12.476]) p.pin(graphite, 0, y, 0, 0.32, 0.825)
  p.box(ink, 0, -12.71, 0, 0.76, 0.431, 0.897, 0.108)
  return p.mesh(fieldFinish(data, 'hood'))
}

export function balisong(data: FieldKit) {
  const group = new T.Group(),
    leaf = new T.Group(),
    wing = new T.Group()
  group.name = '蝴蝶刀'
  leaf.name = 'blade-pivot'
  wing.name = 'free-handle'
  const body = handle(data, 1)
  body.position.z = pin
  group.add(body, leaf)
  leaf.position.z = pin
  const blade = new T.Mesh(grind(), tempered(data.patina))
  blade.name = 'blade'
  blade.position.z = -pin
  leaf.add(blade, wing)
  wing.position.z = -pin * 2
  wing.add(handle(data, -1))
  const stop = new Parts()
  stop.pin(bronze, 0, 0.568, pin, 0.193, 1.012, 24)
  stop.pin(ink, 0, 0.568, pin, 0.11, 1.065, 18)
  stop.box(steel, 0, -0.34, pin, 0.35, 0.632, 2.19, 0.143)
  leaf.add(stop.mesh(fieldFinish(data, 'hood')))
  return { group, leaf, wing }
}
