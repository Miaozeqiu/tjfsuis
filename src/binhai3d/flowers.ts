import * as T from 'three'

const { sin, cos, PI } = Math
const V = T.Vector3
const turn = 2.39996323
const ray = (a: number, radius: number, y: number) => new V(sin(a) * radius, y, cos(a) * radius)

export type Flower = 'bloom' | 'rose' | 'tulip'
export type Herb = Flower | 'daisies' | 'foliage' | 'stalk'

// Distance along the petal and half-width at that section, both relative
// to its size. Distant blossoms need fewer sections than a floating lotus.
const round = [
  [0.26, 0.63],
  [0.57, 1],
  [0.82, 0.93],
  [0.958, 0.54],
]
const sections = {
  round,
  rose: round,
  distant: [[0.61, 1.13]],
  orchard: [
    [0.49, 1],
    [0.86, 0.81],
  ],
  wild: [
    [0.39, 0.76],
    [0.78, 1],
    [0.94, 0.62],
  ],
  ray: [
    [0.35, 0.83],
    [0.68, 1],
    [0.88, 0.64],
  ],
  lotus: [
    [0.19, 0.66],
    [0.42, 0.98],
    [0.63, 1],
    [0.83, 0.76],
    [0.949, 0.42],
  ],
}

// Pigment belongs to the petals. The pollen, calyx and leaves keep their
// own colours even when a single batch includes cream and coral blooms.
export function flowerMaterial(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'attribute float pigment;\n' +
    shader.vertexShader.replace(
      '#include <color_vertex>',
      'vColor = color * mix(vec3(1.), instanceColor, pigment);',
    )
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.91,.89,.84),.22);\n#include <opaque_fragment>',
  )
}

// Build each flower once, in local space with its face pointing up.
// Garden flowers are oriented individually. The much smaller meadow
// flowers share a stem-and-leaf cluster and the grass displacement pass.
export class HerbShape {
  private vertices: number[] = []
  private colours: number[] = []
  private pigment: number[] = []
  private indices: number[] = []
  private frame = new T.Matrix4()
  private colour = new T.Color()
  private readonly leafTint: number

  constructor(leafTint = 0) {
    this.leafTint = leafTint
  }

  private point(p: T.Vector3, colour: number, tint = this.leafTint) {
    p.applyMatrix4(this.frame)
    this.vertices.push(p.x, p.y, p.z)
    const { r, g, b } = this.colour.setHex(colour)
    this.colours.push(r, g, b)
    this.pigment.push(tint)
    return this.pigment.length - 1
  }

  // Connect successive cross sections along the vein. A single point at
  // either end avoids zero-area triangles at the root and rounded tip.
  private bridge(a: number[], b: number[], closed = false) {
    const n = Math.max(a.length, b.length)
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n
      if (a.length > 1) this.indices.push(a[i], b[i % b.length], a[j])
      if (b.length > 1) this.indices.push(a[j % a.length], b[i], b[j])
    }
  }

  // Stand the edges above the centre crease. Close the underside on the
  // larger blooms so they still have a rounded silhouette at eye level.
  petals(
    count: number,
    angle: number,
    start: number,
    end: number,
    width: number,
    base: number,
    rise: number,
    style: keyof typeof sections,
    tint = 1,
  ) {
    const rose = style === 'rose'
    const lotus = style === 'lotus'
    const thick = rose || style === 'round'
    const bend = lotus ? -0.34 : rose ? 0.51 : 0.27
    const root = lotus ? 0xffd486 : rose ? 0xc86c24 : 0xf59b46
    for (let i = 0; i < count; i++) {
      const a = angle + (2 * PI * i) / count
      const outward = ray(a, 1, 0)
      const across = ray(a + PI / 2, 1, 0)
      const length = (end - start) * (1 + 0.05 * cos(i * 3.8 + angle))
      const pitch = rise + 0.061 * sin(4.3 * i + angle)
      const at = (t: number, side: number, lift: number) => {
        const curve = t * (1 + bend * (1 - t))
        const reach = length * (lotus ? t * (1.54 - 0.54 * t) : t)
        const radius = start + reach - (rose ? 0.34 * width * side * side : 0)
        const p = outward.clone().multiplyScalar(radius)
        p.addScaledVector(across, width * (side + (rose ? 0.45 : 0.1) * t * t))
        p.y = base + pitch * curve + lift + side * width * (rose ? 0.22 : 0.11)
        return p
      }
      let row = [this.point(at(0, 0, 0), root, lotus ? 0 : tint)]
      for (const [t, w] of sections[style]) {
        const colour = lotus ? 0xfff9f7 : t < 0.4 ? (rose ? 0xf5a649 : 0xffdcaa) : 0xfffdf4
        const crease = lotus ? 0xfff3e7 : t < 0.45 ? 0xffc278 : 0xfff3dc
        const strength = lotus ? tint * Math.sqrt(t) : tint
        const rim = width * (lotus ? 0.36 : rose ? 0.23 : 0.16) * w
        const next = [
          this.point(at(t, -w, rim), colour, strength),
          this.point(at(t, 0, 0), crease, strength),
          this.point(at(t, w, rim), colour, strength),
        ]
        if (thick) next.push(this.point(at(t, 0, -width * 0.27 * w), 0xf2cdb0, tint))
        this.bridge(row, next, thick)
        row = next
      }
      this.bridge(row, [this.point(at(1, 0, rose ? -0.015 : 0.014), 0xffffff, tint)], thick)
    }
  }

  // Orchard blossoms share the crown's transform and its sight-line fade.
  // A smaller companion on some of the same twigs breaks up the spacing.
  orchard(p: T.Vector3, normal: T.Vector3, r: number, spin: number) {
    const facing = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), normal)
    this.frame.compose(p, facing, new V(r, r, r))
    this.petals(5, spin, 0.13, 1, 0.435, 0, 0.26, 'orchard')
    this.centre(0.225, 0.29, 5)
  }

  // Interleave two whorls of three petals around a hollow cup. The outer
  // whorl opens out near the rim, the taller inner whorl curls inwards.
  tulip() {
    for (let i = 0; i < 6; i++) {
      const inner = i % 2
      const angle = (i * PI) / 3
      const height = 1.43 + 0.17 * inner + 0.086 * cos(4 * i)
      let row = [this.point(ray(angle, 0.09, -0.073), 0xb94425, 1)]
      for (const [t, span, radius] of [
        [0.19, 0.93, 0.63],
        [0.45, 1.17, 0.9],
        [0.68, 1.1, 0.96],
        [0.89, 0.79, 0.93],
      ]) {
        const next = []
        for (const s of [-1, -0.5, 0, 0.5, 1]) {
          const r = radius * (1 - 0.18 * inner) + 0.054 * s
          const p = ray(angle + span * s + 0.16 * t, r, height * t + 0.065 * s)
          next.push(this.point(p, t < 0.3 ? 0xf78452 : t < 0.7 ? 0xffe0b4 : 0xfff9ee, 1))
        }
        this.bridge(row, next)
        row = next
      }
      this.bridge(row, [this.point(ray(angle + 0.19, inner ? 0.68 : 1, height), 0xffffff, 1)])
    }
    this.centre(0.43, 0.81, 7)
  }

  centre(r: number, h: number, n: number, seeds = false) {
    let row = [this.point(new V(0, -0.16, 0), 0x70803b)]
    const rings = [
      [1, 0.07, seeds ? 0xac5a28 : 0xe48124],
      [0.83, h * 0.82, seeds ? 0x955127 : 0xffb426],
    ]
    if (n > 6) {
      rings.unshift([0.77, -0.075, 0x879944])
      rings.push([0.54, h, seeds ? 0x683921 : 0xffd458])
    }
    for (const [radius, y, colour] of rings) {
      const next = []
      for (let i = 0; i < n; i++) {
        const a = (-i * 2 * PI) / n
        next.push(this.point(ray(a, radius * r, y), colour))
      }
      this.bridge(row, next, true)
      row = next
    }
    this.bridge(row, [this.point(new V(0, h + 0.025, 0), seeds ? 0x814122 : 0xffeb84)], true)
  }

  // One folded blade. A broad base and a lowered tip give the sunflower
  // leaves a different profile from the smaller upright pot foliage.
  leaf(
    root: T.Vector3,
    a: number,
    reach: number,
    width: number,
    height: number,
    drop: number,
    style: 'pot' | 'tall' | 'wild' | 'distant' = 'pot',
  ) {
    const along = ray(a, reach, 0)
    const across = ray(a + PI / 2, width, 0)
    let row = [this.point(root.clone(), 0x446037)]
    // The tall stems are scaled vertically at planting time. Compensate
    // along the midrib so the blade stays shallow at full height.
    const fold = width * (style === 'tall' ? 0.21 : 1)
    const profile =
      style === 'distant' ? [0.62] : style === 'wild' ? [0.42, 0.76] : style === 'tall' ? [0.2, 0.46, 0.72, 0.9] : [0.28, 0.57, 0.85]
    for (const t of profile) {
      const w = Math.pow(sin(t * PI), 0.62)
      const next = []
      for (const side of [-1, 0, 1]) {
        const p = root
          .clone()
          .addScaledVector(along, t)
          .addScaledVector(across, side * w)
        p.y += t * (height - drop * t) + fold * w * (0.22 - 0.31 * side * side + side * 0.17 * sin(a))
        next.push(this.point(p, t < 0.4 ? 0x537b37 : side ? 0x71a043 : 0x8bad4a))
      }
      this.bridge(row, next)
      row = next
    }
    const tip = root.clone().add(along)
    tip.y += height - drop
    this.bridge(row, [this.point(tip, 0xb6cc61)])
  }

  stem(root: T.Vector3, end: T.Vector3, r: number, tall: boolean) {
    const n = tall ? 6 : 4
    const mid = (t: number) => {
      const p = root.clone().lerp(end, t)
      if (tall) p.x += 0.14 * sin(t * PI)
      return p
    }
    let row: number[] = []
    for (const t of tall ? [0, 0.33, 0.66, 1] : [0, 1]) {
      const next = []
      for (let i = 0; i < n; i++) {
        const p = mid(t).add(ray((-2 * PI * i) / n, r * (1 - t * 0.32), 0))
        next.push(this.point(p, t < 0.1 ? 0x4e7534 : 0x8da642))
      }
      if (row.length) this.bridge(row, next, true)
      row = next
    }
    if (tall) {
      for (let i = 0; i < 5; i++) {
        const t = 0.16 + i * 0.114
        this.leaf(
          mid(t),
          i * turn,
          1.29 - t * 0.74,
          0.47 - t * 0.21,
          0.29 - t * 0.11,
          0.314 - t * 0.14,
          'tall',
        )
      }
    }
  }

  meadow() {
    for (let i = 0; i < 3; i++) {
      const a = turn * i
      const r = [0.112, 0.081, 0.066][i]
      const foot = ray(a, 0.125 * i, -0.026)
      const neck = foot.clone().add(ray(a, 0.074 + 0.04 * i, [0.476, 0.345, 0.399][i]))
      this.stem(foot, neck, 0.013, false)
      for (const side of [-1, 1]) {
        const start = foot.clone().lerp(neck, 0.34 + side * 0.11)
        this.leaf(start, a + side * 1.29, 0.104, 0.039, 0.142, 0.076, 'wild')
      }
      this.frame.makeRotationFromEuler(new T.Euler(0.64 + 0.23 * i, a, i * 0.35, 'YXZ'))
      this.frame.scale(new V(r, r, r)).setPosition(neck)
      this.petals(5, i * 0.67, 0.14, 1, 0.43, 0, 0.303, 'wild', i === 2 ? 0.21 : 1)
      this.centre(0.299, 0.28, 6)
      this.frame.identity()
    }
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    g.setAttribute('pigment', new T.Float32BufferAttribute(this.pigment, 1))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

export function flowerShape(kind: Herb | 'sunflower' | 'seedhead' | 'lotus') {
  const shape = new HerbShape(kind === 'foliage' || kind === 'stalk' ? 1 : 0)
  if (kind === 'daisies') shape.meadow()
  else if (kind === 'foliage') {
    for (let i = 0; i < 8; i++) {
      const t = i / 8
      shape.leaf(new V(), i * turn, 1.1 - t * 0.61, 0.34 - t * 0.08, 1.2 + 0.19 * sin(5 * i), 0.98 - t * 0.94)
    }
  } else if (kind === 'stalk') {
    shape.stem(new V(), new V(0, 1, 0), 0.084, true)
  } else if (kind === 'tulip') {
    shape.tulip()
  } else if (kind === 'lotus') {
    shape.petals(8, 0.13, 0.08, 1, 0.293, -0.02, 0.411, 'lotus')
    shape.petals(7, 0.51, 0.06, 0.784, 0.254, 0.02, 0.696, 'lotus', 0.89)
    shape.petals(6, 0.07, 0.04, 0.485, 0.216, 0.08, 0.81, 'lotus', 0.62)
    shape.centre(0.235, 0.578, 12)
  } else if (kind === 'rose') {
    shape.petals(5, 0, 0.08, 1, 0.5, -0.1, 0.45, 'rose')
    shape.petals(5, 0.59, 0.04, 0.72, 0.384, -0.04, 0.65, 'rose')
    shape.petals(3, 1.42, 0.01, 0.38, 0.31, 0.01, 0.77, 'rose')
    shape.centre(0.216, 0.47, 7)
  } else if (kind === 'sunflower' || kind === 'seedhead') {
    if (kind === 'sunflower') {
      shape.petals(14, 0, 0.33, 1, 0.169, 0.005, 0.072, 'ray')
      shape.petals(11, 0.18, 0.32, 0.79, 0.151, 0.04, 0.15, 'ray')
    }
    shape.centre(0.453, 0.215, 16, true)
  } else {
    shape.petals(6, 0, 0.135, 1, 0.367, 0, 0.25, 'round')
    shape.centre(0.301, 0.269, 10)
  }
  return shape
}

// Once only a few pixels across, keep the six separate petal tips,
// yellow centre and leaf folds. The material and planted pose stay put.
export function distantHerb(foliage: boolean) {
  const shape = new HerbShape(foliage ? 1 : 0)
  if (foliage) {
    for (let i = 0; i < 6; i++) {
      const t = i / 6
      shape.leaf(new V(), i * turn, 1.13 - t * 0.6, 0.462, 1.23 + 0.19 * sin(5 * i), 0.97 - t, 'distant')
    }
  } else {
    shape.petals(6, 0, 0.11, 1, 0.381, 0, 0.252, 'distant')
    shape.centre(0.298, 0.264, 5)
  }
  return shape.geometry()
}
