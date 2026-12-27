import * as T from 'three'
import { type Loop, Parts, enamel, rectangle } from './vehicleParts'
import { campusReflection } from './reflection'
import { pattern, type XYZ } from './model'

const cream = '#fff1ce',
  pearl = '#fff8df',
  tangerine = '#ff8021',
  citrus = '#ffab33'
const seal = '#242538',
  rubber = '#292839',
  ink = '#252736',
  dark = '#141829'
const chrome = '#c3cdd2',
  silver = '#77899b',
  brass = '#f9b345',
  aqua = '#129995'
const sides = [-1, 1]
const tau = 2 * Math.PI
export const halfTrack = 0.951,
  halfWheelbase = 1.093,
  tyreRadius = 0.432

// X across the axle, -Z forward. Each station describes a whole horizontal
// section, including the curve that leads from the wing into the nose.
type Section = [y: number, width: number, front: number, rear: number, radius: number, tint: string]
function coach(p: Parts, rows: Section[], wells = false, gloss = 0.64) {
  p.loft(
    rows.map(([y, w, front, rear, radius, tint]) => {
      const rim = rectangle(w, rear - front, radius, 7, (x, v) => [x, y, (front + rear) * 0.5 - v])
      if (!wells) return { points: rim, tint }
      // Fold the lower edge up into a real wheel opening. The inner ribs sit
      // behind the tyres, leaving room for the front pair to steer.
      const points: Loop = []
      function sample(x: number, z: number) {
        const d = Math.abs(Math.abs(z) - halfWheelbase)
        const lift = Math.sqrt(Math.max(0, 0.519 ** 2 - d * d))
        points.push([x, y + lift * Math.max(0, (1.033 - y) / 0.616), z])
      }
      for (let i = 0; i < rim.length; i++) {
        const [x, , z] = rim[i]
        sample(x, z)
        if (i !== 15 && i !== 31) continue
        const stop = rim[(i + 1) % rim.length][2]
        for (let j = 1; j < 29; j++) sample(x, z + ((stop - z) * j) / 29)
      }
      return { points, tint }
    }),
    gloss,
    !wells,
  )
}

function lowerBody(p: Parts) {
  p.box(0, 0.51, 0, 1.44, 0.54, 3.35, dark, 0.16, 0.04)
  p.box(0, 0.81, 0, 1.55, 0.41, 3.35, rubber, 0.125, 0.04)
  coach(
    p,
    [
      [0.414, 1.809, -1.656, 1.622, 0.245, '#843524'],
      [0.473, 1.913, -1.71, 1.678, 0.254, '#cd4520'],
      [0.631, 1.98, -1.751, 1.716, 0.263, '#f25a18'],
      [0.89, 2.003, -1.765, 1.722, 0.276, '#ff751c'],
      [1.023, 1.996, -1.748, 1.718, 0.285, tangerine],
      [1.103, 1.963, -1.719, 1.698, 0.295, '#ff9124'],
      [1.165, 1.88, -1.622, 1.654, 0.31, '#ff9e29'],
      [1.205, 1.707, -1.46, 1.578, 0.295, citrus],
      [1.218, 1.46, -1.28, 1.383, 0.24, citrus],
    ],
    true,
  )
  // Crown and a rolled lip above the headlights.
  coach(p, [
    [1.117, 1.621, -1.698, -0.68, 0.243, '#a5401c'],
    [1.136, 1.624, -1.704, -0.68, 0.245, '#f17a1e'],
    [1.187, 1.58, -1.636, -0.68, 0.25, citrus],
    [1.242, 1.405, -1.459, -0.68, 0.22, '#ffaf36'],
    [1.266, 1.12, -1.23, -0.73, 0.16, '#ffb439'],
  ])
  p.box(0, 1.193, 0.325, 1.626, 0.055, 2.42, '#573d38', 0.19)
  for (const side of sides) {
    for (const z of [-halfWheelbase, halfWheelbase]) wing(p, side, z)
    emblems(p, side)
    p.box(side * 0.934, 0.433, 0, 0.22, 0.135, 1.15, rubber, 0.044, 0.12)
    p.box(side * 1.024, 0.455, 0, 0.096, 0.08, 0.894, silver, 0.034, 0.46)
    p.box(side * 1.068, 0.463, 0, 0.028, 0.033, 0.739, chrome, 0.015, 0.61)
    // Recessed door cuts follow the slope of the fender and stop at the step.
    for (const sign of sides) {
      const outline: XYZ[] = [
        [side * 0.989, 1.085, sign * 0.718 - 0.061],
        [side * 1.003, 0.934, sign * 0.715 - 0.061],
        [side * 1.004, 0.846, sign * 0.639 - 0.055],
        [side * 0.998, 0.714, sign * 0.536 - 0.042],
        [side * 0.978, 0.522, sign * 0.443 - 0.03],
      ]
      for (let i = 1; i < outline.length; i++) p.rod(outline[i - 1], outline[i], 0.009, '#b5461c', 0.06, 5)
    }
    p.box(side * 1.003, 0.998, 0.42, 0.021, 0.087, 0.253, '#be4617', 0.04)
    p.box(side * 1.023, 1.012, 0.416, 0.061, 0.049, 0.228, cream, 0.022, 0.58)
    p.box(side * 0.988, 1.121, 0.101, 0.023, 0.052, 2.761, cream, 0.026, 0.53)
    p.box(side * 0.996, 1.063, 0.108, 0.014, 0.014, 2.726, '#ffc75a')
    // Side mirrors on short stems.
    p.rod([side * 0.899, 1.235, -0.758], [side * 1.113, 1.363, -0.801], 0.039, ink)
    p.box(side * 1.125, 1.413, -0.813, 0.273, 0.201, 0.155, citrus, 0.08, 0.74, 0, -side * 0.21)
    p.box(side * 1.109, 1.413, -0.743, 0.246, 0.18, 0.046, seal, 0.074, 0.26, 0, -side * 0.21)
    p.box(side * 1.104, 1.414, -0.722, 0.213, 0.149, 0.016, '#81adc0', 0.063, 0.9, 0, -side * 0.21)
  }
}

function wing(p: Parts, side: number, z: number) {
  // A rolled orange shoulder and a charcoal arch with a return under the
  // fender. The continuous section is swept over the circular wheel well.
  const sections: [number, number, string][] = [
    [0.718, 0.494, dark],
    [1.05, 0.494, dark],
    [1.117, 0.506, ink],
    [1.136, 0.532, '#363344'],
    [1.135, 0.565, '#454354'],
    [1.107, 0.584, '#373645'],
    [1.068, 0.592, '#342531'],
    [1.061, 0.599, '#d24c17'],
    [1.049, 0.614, tangerine],
    [1.011, 0.638, '#ff9124'],
    [0.939, 0.643, tangerine],
  ]
  const g = new T.BufferGeometry()
  const points: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const n = sections.length
  const steps = 26
  for (let i = 0; i <= steps; i++) {
    const a = -0.073 + (i / steps) * (Math.PI + 0.146)
    for (const [x, r, c] of sections) {
      points.push(side * x, tyreRadius + r * Math.sin(a), z + r * Math.cos(a))
      colors.push(...new T.Color(c).toArray())
    }
    if (i)
      for (let j = 0; j < n - 1; j++) {
        const k = i * n + j
        if (side > 0) indices.push(k - n, k, k + 1, k - n, k + 1, k - n + 1)
        else indices.push(k - n, k + 1, k, k - n, k - n + 1, k + 1)
      }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  p.add(g, '', 0.15)
}

// One outward-facing wheel. Mirror it as a mesh so both sides share buffers.
function wheel() {
  const p = new Parts()
  p.lathe(
    'x',
    0,
    0,
    0,
    [
      [-0.165, 0.255, dark],
      [-0.187, 0.319, seal],
      [-0.18, 0.382, rubber],
      [-0.139, 0.419, '#353340'],
      [-0.081, 0.425, '#302f3c'],
      [0.081, 0.425, '#302f3c'],
      [0.139, 0.419, '#353340'],
      [0.178, 0.387, '#3b3844'],
      [0.188, 0.344, '#2e2c37'],
      [0.179, 0.301, '#20202c'],
      [0.153, 0.268, dark],
    ],
    0.045,
    40,
  )
  for (let i = 0; i < 30; i++) {
    const a = (tau * i) / 30
    p.box(0, 0.421 * Math.cos(a), 0.421 * Math.sin(a), 0.255, 0.022, 0.056, '#3d3a48', 0, 0.024, a)
  }
  p.lathe(
    'x',
    0,
    0,
    0,
    [
      [0.171, 0.277, dark],
      [0.193, 0.308, ink],
      [0.201, 0.303, '#827776'],
      [0.205, 0.294, cream],
      [0.207, 0.268, pearl],
      [0.198, 0.253, '#ad8464'],
      [0.194, 0.24, '#dcaf84'],
      [0.21, 0.186, cream],
      [0.218, 0.163, cream],
    ],
    0.42,
    36,
  )
  for (let i = 0; i < 8; i++) {
    const angle = (tau * i) / 8
    const hole = new T.SphereGeometry(1, 8, 5)
      .scale(0.009, 0.029, 0.052)
      .translate(0.207, 0.218, 0)
      .rotateX(angle)
    p.add(hole, seal, 0.06)
  }
  p.lathe(
    'x',
    0,
    0,
    0,
    [
      [0.215, 0.15, '#966249'],
      [0.228, 0.145, tangerine],
      [0.238, 0.128, citrus],
      [0.241, 0.105, '#ec711d'],
      [0.247, 0.092, ink],
      [0.252, 0.068, rubber],
      [0.258, 0.061, chrome],
      [0.259, 0.057, cream],
    ],
    0.55,
    24,
  )
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5
    p.rod(
      [0.23, 0.117 * Math.cos(a), 0.117 * Math.sin(a)],
      [0.25, 0.117 * Math.cos(a), 0.117 * Math.sin(a)],
      0.0155,
      silver,
      0.6,
      6,
    )
  }
  return p.geometry()
}

// Every pane, seal and pillar is sampled from the same tapered cabin.
function cabin(p: Parts, glass: Parts) {
  const corner = 0.204
  const bottom = 1.181,
    height = 0.756
  function section(t: number) {
    return {
      half: 0.936 - 0.105 * t,
      front: -1.021 + 0.326 * t,
      back: 1.608 - 0.147 * t,
      y: bottom + height * t,
    }
  }
  const rims = [0, 1].map((t) => {
    const { half, front, back, y } = section(t)
    return rectangle(half * 2, back - front, corner, 6, (x, v) => [x, y, (front + back) * 0.5 - v])
  })
  // Rounded, load-bearing pillars. Interior lining darkens the reveal.
  for (let q = 0; q < 4; q++) {
    const columns = rims.map((rim) => rim.slice(7 * q, 7 * q + 7))
    p.loft(
      columns.map((points) => ({ points, tint: cream })),
      0.47,
      false,
    )
  }
  // Each frame is a continuous lip with the window recessed inside it.
  function pane(side: number, end: boolean, from: number, to: number) {
    const w = 2 * (to - from)
    const map = (u: number, v: number, relief: number): XYZ => {
      const { half, front, back, y } = section(0.5 + v / height)
      const f = (from + to) * 0.5 + u / 2
      if (end) return [side * f * (half - corner), y, side === 1 ? back + relief : front - relief]
      return [side * (half + relief), y, (back + front) * 0.5 - side * f * ((back - front) * 0.5 - corner)]
    }
    const panel = (gap: number, r: number, depth: number, tint: string, scale = 1) => ({
      tint,
      points: rectangle((w - 2 * gap) * scale, (height - 2 * gap) * scale, r * scale, 6, (u, v) =>
        map(u, v, depth),
      ),
    })
    const sx = end ? 1.35 : 0.93
    p.loft(
      [
        panel(0.0, 0.001, 0, cream),
        panel(0.037 * sx, 0.111, 0.013, pearl),
        panel(0.052 * sx, 0.1, 0.006, cream),
        panel(0.066 * sx, 0.097, -0.017, '#a57551'),
        panel(0.066 * sx, 0.094, -0.016, seal),
        panel(0.082 * sx, 0.086, -0.013, '#303440'),
        panel(0.097 * sx, 0.077, -0.029, dark),
        panel(0.097 * sx, 0.077, -0.059, ink),
      ],
      0.31,
      false,
    )
    const pane = glass.loft(
      [
        panel(0.096 * sx, 0.078, -0.037, '#132535'),
        panel(0.096 * sx, 0.078, -0.025, '#274e61', 0.94),
        panel(0.096 * sx, 0.078, -0.012, '#30617a', 0.72),
        panel(0.096 * sx, 0.078, -0.005, '#396b82', 0.43),
      ],
      1,
      'top',
    )
    // Use the same smooth curvature across all triangles, including the
    // flat centre fan. Otherwise sky reflections break at the ring joins.
    const { position, normal } = pane.attributes
    const n = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      const { half } = section((y - bottom) / height)
      const v = (y - bottom) / height - 0.5
      if (end) n.set((0.14 * x) / (half - corner), (side > 0 ? 0.147 : 0.326) / height + 0.29 * v, side)
      else n.set(side, 0.105 / height + 0.29 * v, 0.135 * (z - 0.27) + 0.013 * side)
      n.normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  for (const s of sides) {
    pane(s, true, -1, 1)
    pane(s, false, -1, -s * 0.09)
    pane(s, false, -s * 0.09, 1)
  }
  coach(p, [
    [1.152, 1.826, -1.012, 1.6, 0.221, '#b75820'],
    [1.177, 1.893, -1.051, 1.63, 0.233, brass],
    [1.211, 1.896, -1.049, 1.63, 0.232, cream],
    [1.242, 1.843, -1.006, 1.59, 0.224, cream],
  ])
  coach(p, [
    [1.873, 1.689, -0.767, 1.498, 0.217, '#9a673f'],
    [1.901, 1.777, -0.833, 1.575, 0.261, '#ddaa6f'],
    [1.924, 1.827, -0.855, 1.594, 0.263, cream],
    [1.956, 1.856, -0.867, 1.602, 0.291, pearl],
    [1.992, 1.832, -0.86, 1.59, 0.293, cream],
    [2.036, 1.714, -0.812, 1.544, 0.279, cream],
    [2.075, 1.49, -0.701, 1.419, 0.243, '#fff4cf'],
    [2.089, 1.25, -0.55, 1.265, 0.21, cream],
  ])
  p.box(0, 1.265, -0.756, 1.595, 0.151, 0.386, '#3e3840', 0.075, 0.03)
  p.box(0, 1.309, 1.188, 1.574, 0.11, 0.54, '#302934', 0.044, 0.03)
  for (const s of sides) {
    for (const z of [0.024, 0.926]) {
      p.box(s * 0.414, 1.328, z, 0.624, 0.354, 0.214, '#553742', 0.121, 0.024, -0.143)
      p.box(s * 0.414, 1.527, z + 0.052, 0.386, 0.243, 0.183, '#956242', 0.101, 0.05, -0.143)
    }
    // Two short sweep arms follow the rake of the windscreen.
    const x = s * 0.332
    p.rod([x - 0.198, 1.254, -1.011], [x + 0.06, 1.337, -0.966], 0.014, seal)
    p.rod([x - 0.215, 1.312, -0.979], [x + 0.224, 1.367, -0.95], 0.016, ink)
  }
  p.add(new T.TorusGeometry(0.172, 0.022, 6, 24).rotateX(-0.62).translate(-0.425, 1.385, -0.459), ink, 0.14)
  p.rod([-0.421, 1.385, -0.459], [-0.421, 1.29, -0.69], 0.041, seal)
  p.rod([0, 1.892, -0.562], [0, 1.775, -0.611], 0.021, seal)
  p.box(0, 1.754, -0.61, 0.388, 0.09, 0.055, ink, 0.04, 0.12)
  // Rear wiper follows the glass, with the spindle fixed in the sill.
  p.lathe(
    'z',
    -0.041,
    1.255,
    1.599,
    [
      [0, 0.051, ink],
      [0.034, 0.048, seal],
      [0.039, 0.031, silver],
    ],
    0.32,
    14,
  )
  p.rod([-0.042, 1.259, 1.622], [0.138, 1.399, 1.593], 0.017, ink)
  p.rod([-0.187, 1.435, 1.585], [0.454, 1.353, 1.604], 0.018, seal)
}

function glazing(sky: T.Texture) {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity: 0.865,
    side: T.DoubleSide,
    shininess: 85,
    specular: 0x465462,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.campusSky = { value: sky }
    shader.vertexShader =
      'varying float level;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlevel=position.y;')
    shader.fragmentShader =
      'uniform sampler2D campusSky; varying float level;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float edge = pow(1.-clamp(dot(eye,normal),.0,1.),2.);
        vec2 uv = vec2(.5 + atan(ray.x,ray.z)*.159155,.39+ray.y*.68);
        vec3 reflected = texture2D(campusSky,uv,1.).rgb;
        float skyLight = smoothstep(-.45,.52,ray.y);
        float height = smoothstep(1.24,1.82,level);
        outgoingLight = .26*outgoingLight + vec3(.006,.019,.042) +
            (.15 + .19*edge) * reflected * vec3(.63,.91,1.) +
            vec3(.013,.084,.116)*skyLight*height;
        float sweep=ray.x*.57+ray.z*.47+.22*ray.y;
        float stripe=1.-smoothstep(.019,.035,abs(sweep-.276));
        stripe+=1.-smoothstep(.004,.013,abs(sweep-.332));
        outgoingLight+=stripe*vec3(.041,.065,.078)*(.28+.72*height);
        outgoingLight*=.72+.28*height;
        diffuseColor.a += .12*edge;
        #include <opaque_fragment>
      `,
      )
  }
  return mat
}

function bumpers(p: Parts) {
  for (const sign of sides) {
    const rows: Section[] = [
      [0.305, 1.819, 1.561, 1.836, 0.124, dark],
      [0.338, 2.039, 1.536, 1.877, 0.149, seal],
      [0.424, 2.113, 1.537, 1.894, 0.156, '#333445'],
      [0.523, 2.107, 1.533, 1.884, 0.159, '#434357'],
      [0.559, 2.012, 1.549, 1.841, 0.141, '#494452'],
      [0.566, 1.951, 1.581, 1.825, 0.12, ink],
    ]
    if (sign < 0) for (const row of rows) [row[2], row[3]] = [-row[3], -row[2]]
    coach(p, rows, false, 0.16)
    const z = (depth: number) => depth * sign
    p.box(0, 0.377, z(1.868), 0.926, 0.208, 0.109, chrome, 0.07, 0.64)
    p.box(0, 0.424, z(1.92), 0.753, 0.043, 0.016, pearl, 0.015, 0.52)
    for (let i = -2; i <= 2; i++) p.box(i * 0.133, 0.354, z(1.925), 0.079, 0.052, 0.016, '#667281', 0.025)
    for (const s of sides) {
      p.box(0.571 * s, 0.454, z(1.846), 0.109, 0.283, 0.129, seal, 0.039, 0.14)
      p.box(0.799 * s, 0.432, z(1.88), 0.224, 0.081, 0.042, dark, 0.038, 0.28)
      p.box(0.799 * s, 0.437, z(1.902), 0.163, 0.045, 0.025, sign < 0 ? '#ffe997' : '#ee5335', 0.021, 0.78)
      // End returns bridge the wheel arches into the bumper.
      p.box(0.968 * s, 0.512, z(1.623), 0.227, 0.234, 0.201, ink, 0.085, 0.1)
    }
  }
}

// A small enamel compass appears on the grille and on both doors.
function compass(p: Parts, point: XYZ, radius: number, yaw: number) {
  const shape = new T.Shape()
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    const r = radius * (i % 2 ? 0.31 : 1)
    const x = r * Math.cos(a),
      y = r * Math.sin(a)
    if (!i) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  p.add(new T.ShapeGeometry(shape).rotateY(yaw).translate(...point), pearl, 0.3)
}
function emblems(p: Parts, s: number) {
  const z = -0.072,
    y = 0.792
  for (const [offset, r, col] of [
    [0.996, 0.152, '#bf531d'],
    [1.004, 0.147, cream],
    [1.013, 0.122, aqua],
  ] as const) {
    p.rod([s * 0.972, y, z], [s * offset, y, z], r, col, 0.31, 28)
  }
  compass(p, [s * 1.016, y, z], 0.105, (s * Math.PI) / 2)
  for (const side of sides)
    for (let i = 0; i < 2; i++) {
      p.box(
        s * 1.001,
        y + 0.016 - i * 0.05,
        z + side * (0.239 - 0.022 * i),
        0.012,
        0.025,
        0.135 - 0.041 * i,
        cream,
        0.011,
        0.18,
      )
    }
}
function nose(p: Parts, beams: Parts) {
  p.box(0, 0.86, -1.736, 1.759, 0.563, 0.142, '#b14c22', 0.245, 0.42)
  p.box(0, 0.866, -1.762, 1.75, 0.537, 0.144, cream, 0.246, 0.53)
  p.box(0, 0.85, -1.833, 0.907, 0.342, 0.068, dark, 0.155, 0.16)
  for (let j = -1; j <= 1; j++)
    p.box(0, 0.85 + j * 0.085, -1.87, 0.737 - Math.abs(j) * 0.046, 0.028, 0.023, '#6e7883', 0.012, 0.55)
  for (const s of sides) {
    const x = 0.603 * s
    p.lathe(
      'z',
      x,
      0.875,
      -1.805,
      [
        [-0.09, 0.199, ink],
        [-0.08, 0.218, seal],
        [-0.055, 0.23, '#555464'],
        [-0.022, 0.231, seal],
        [0.012, 0.205, ink],
      ],
      0.54,
      32,
    )
    p.lathe(
      'z',
      x,
      0.875,
      -1.895,
      [
        [-0.03, 0.153, '#fff0b0'],
        [-0.024, 0.173, chrome],
        [-0.017, 0.188, pearl],
        [-0.011, 0.193, silver],
        [0.015, 0.19, silver],
      ],
      0.82,
      32,
    )
    beams.lathe(
      'z',
      x,
      0.875,
      -1.925,
      [
        [-0.026, 0.067, '#ffffee'],
        [-0.019, 0.12, '#fff9c5'],
        [-0.004, 0.155, '#ffd777'],
        [0.009, 0.154, '#f6c16b'],
      ],
      0.65,
      32,
    )
    p.box(s * 0.582, 0.61, -1.771, 0.21, 0.071, 0.062, '#a2371e', 0.031)
    beams.box(s * 0.582, 0.614, -1.806, 0.163, 0.042, 0.027, '#ffba37', 0.02)
  }
  p.lathe(
    'z',
    0,
    0.87,
    -1.883,
    [
      [-0.019, 0.102, brass],
      [-0.014, 0.11, cream],
      [0.02, 0.107, chrome],
    ],
    0.8,
    24,
  )
  p.lathe(
    'z',
    0,
    0.87,
    -1.909,
    [
      [-0.004, 0.086, aqua],
      [0.011, 0.087, '#13515b'],
    ],
    0.53,
    24,
  )
  compass(p, [0, 0.87, -1.918], 0.076, Math.PI)
  // Inlaid pinstripes follow the changing pitch of the bonnet.
  for (const s of sides) {
    const stripe: XYZ[] = [
      [0.278 * s, 1.187, -1.637],
      [0.278 * s, 1.243, -1.46],
      [0.278 * s, 1.267, -1.23],
      [0.278 * s, 1.267, -1.003],
    ]
    for (let j = 1; j < stripe.length; j++) {
      const a = stripe[j - 1],
        b = stripe[j]
      p.box(
        a[0],
        (a[1] + b[1]) / 2 + 0.003,
        (a[2] + b[2]) / 2,
        0.076,
        0.009,
        Math.hypot(b[2] - a[2], b[1] - a[1]) + 0.002,
        cream,
        0,
        0.27,
        -Math.atan2(b[1] - a[1], b[2] - a[2]),
      )
    }
  }
}

function tailgate(p: Parts, brake: Parts, reverse: Parts) {
  // Inset tailgate, painted lip above the number plate, and chromed pull.
  p.box(0, 0.856, 1.698, 1.037, 0.575, 0.086, '#a5381f', 0.114, 0.31)
  p.box(0, 0.86, 1.717, 1.012, 0.549, 0.083, tangerine, 0.103, 0.61)
  p.box(0, 1.058, 1.767, 0.651, 0.093, 0.106, '#bd4518', 0.041, 0.39)
  p.box(0, 1.086, 1.784, 0.689, 0.071, 0.121, citrus, 0.032, 0.67)
  p.box(0, 1.041, 1.814, 0.281, 0.043, 0.034, ink, 0.017, 0.27)
  p.box(0, 0.825, 1.765, 0.764, 0.296, 0.059, '#a64621', 0.057)
  p.box(0, 0.836, 1.786, 0.724, 0.267, 0.06, seal, 0.047)
  p.box(0, 0.837, 1.811, 0.684, 0.226, 0.035, cream, 0.027, 0.5)
  p.box(0, 1.895, 1.555, 0.582, 0.088, 0.096, '#892e32', 0.044)
  brake.box(0, 1.898, 1.603, 0.508, 0.047, 0.029, '#c3121b', 0.019)
  for (const s of sides) {
    const x = 0.708 * s
    p.box(x, 0.857, 1.701, 0.361, 0.497, 0.126, '#992822', 0.174, 0.24, 0, s * 0.076)
    p.box(x, 0.867, 1.737, 0.337, 0.476, 0.099, cream, 0.165, 0.48, 0, s * 0.076)
    p.box(x, 0.875, 1.771, 0.298, 0.429, 0.08, seal, 0.139, 0.21, 0, s * 0.076)
    p.lathe(
      'z',
      x,
      0.925,
      1.811,
      [
        [-0.021, 0.138, ink],
        [0.005, 0.148, '#732131'],
        [0.028, 0.143, '#972231'],
        [0.039, 0.133, '#ff6c49'],
        [0.044, 0.124, '#e31f23'],
        [0.038, 0.106, '#83162c'],
      ],
      0.67,
      28,
    )
    brake.lathe(
      'z',
      x,
      0.925,
      1.847,
      [
        [0, 0.109, '#8c1119'],
        [0.016, 0.095, '#e32a1c'],
        [0.02, 0.085, '#ff5532'],
        [0.024, 0.068, '#c90f1a'],
        [0.027, 0.034, '#ed2820'],
      ],
      0.62,
      28,
    )
    p.add(
      new T.SphereGeometry(1, 12, 6)
        .scale(0.036, 0.012, 0.007)
        .rotateZ(-0.43)
        .translate(x - 0.031, 0.988, 1.872),
      '#ffa599',
      0.57,
    )
    reverse.box(x, 0.734, 1.813, 0.162, 0.061, 0.046, '#ffffff', 0.029)
  }
}

function license(body: T.Group) {
  const plate = pattern(384, 128, (c) => {
    c.fillStyle = '#fff1c7'
    c.fillRect(0, 0, 384, 128)
    c.textAlign = 'center'
    c.fillStyle = '#282a3d'
    c.font = '900 82px system-ui,sans-serif'
    c.fillText('TFSU 01', 192, 94, 319)
    for (const x of [10, 374]) {
      c.beginPath()
      c.arc(x, 65, 5, 0, tau)
      c.fill()
    }
  })
  const badge = new T.Mesh(new T.PlaneGeometry(0.632, 0.195), new T.MeshBasicMaterial({ map: plate }))
  badge.position.set(0, 0.836, 1.832)
  body.add(badge)
}
// Bent roof rails, slatted deck, strapped travel case and a rolled blanket.
function luggage(p: Parts) {
  const leather = '#78412e',
    hide = '#9c4a22',
    mint = '#2bc5b3',
    marine = '#0c7276'
  const deck = 2.17,
    centre = 0.745
  for (const s of sides) {
    for (const z of [-0.211, 0.958]) {
      p.box(s * 0.641, 2.084, z, 0.172, 0.102, 0.17, seal, 0.04, 0.15)
      p.box(s * 0.641, 2.124, z, 0.121, 0.085, 0.121, silver, 0.028, 0.47)
    }
    p.box(s * 0.721, 2.158, 0.361, 0.064, 0.065, 1.664, seal, 0.022)
    p.box(0, 2.136, 0.361 + s * 0.58, 1.552, 0.071, 0.122, ink, 0.024)
    const line: XYZ[] = [
      [s * 0.741, 2.139, -0.448],
      [s * 0.741, 2.22, -0.397],
      [s * 0.741, 2.242, -0.324],
      [s * 0.741, 2.242, 1.051],
      [s * 0.741, 2.22, 1.126],
      [s * 0.741, 2.139, 1.176],
    ]
    for (let j = 1; j < line.length; j++) p.rod(line[j - 1], line[j], 0.028, '#3b4051', 0.45)
    p.rod([s * 0.74, 2.152, 0.368], [s * 0.74, 2.243, 0.368], 0.028, seal, 0.21)
  }
  for (let i = 0; i < 6; i++)
    p.box(0, deck - 0.017, -0.306 + i * 0.265, 1.421, 0.034, 0.186, '#96552e', 0.015, 0.15)

  // The bands follow a rounded rectangle in the YZ plane. Their bottom
  // lies just inside the case so there is no air gap under the luggage.
  p.box(0, deck + 0.103, centre, 1.304, 0.21, 0.69, '#0a8c89', 0.081, 0.35)
  p.box(0, deck + 0.2, centre, 1.327, 0.052, 0.71, marine, 0.025, 0.28)
  p.box(0, deck + 0.273, centre, 1.311, 0.163, 0.693, mint, 0.081, 0.43)
  for (let j = -2; j <= 2; j++)
    p.box(j * 0.147, deck + 0.353, centre, 0.062, 0.024, 0.463, '#4bd5bd', 0.026, 0.38)
  for (const s of sides) {
    const x = s * 0.467
    const bands: [number, number, string][] = [
      [-0.047, -0.008, leather],
      [-0.047, 0.008, leather],
      [-0.038, 0.015, hide],
      [0.038, 0.015, leather],
      [0.047, 0.008, leather],
      [0.047, -0.008, leather],
    ]
    p.loft(
      bands.map(([u, d, tint]) => ({
        tint,
        points: rectangle(0.708 + 2 * d, 0.366 + 2 * d, 0.082 + d, 4, (v, t) => [
          x + u,
          deck + 0.175 + t,
          centre - v,
        ]),
      })),
      0.14,
      false,
    )
    p.box(x, 2.354, 1.116, 0.128, 0.103, 0.037, brass, 0.021, 0.75)
    p.box(x, 2.357, 1.139, 0.072, 0.052, 0.014, leather, 0.008, 0.2)
    p.box(x, 2.366, 1.15, 0.016, 0.048, 0.012, cream)
    p.box(s * 0.167, 2.324, 1.101, 0.081, 0.114, 0.048, brass, 0.026, 0.68)
    p.rod([s * 0.167, 2.324, 1.114], [s * 0.167, 2.324, 1.173], 0.023, leather)
  }
  p.box(0, 2.324, 1.171, 0.369, 0.065, 0.055, leather, 0.028, 0.27)

  const y = deck + 0.207,
    z = 0.032
  const red = '#d9443a',
    coral = '#f56247'
  p.lathe(
    'x',
    0,
    y,
    z,
    [
      [-0.672, 0.189, red],
      [-0.657, 0.211, coral],
      [-0.613, 0.217, coral],
      [0.613, 0.217, coral],
      [0.657, 0.211, coral],
      [0.672, 0.189, red],
    ],
    0.028,
    32,
  )
  for (const s of sides) {
    for (const [x, w, col, r] of [
      [0.241, 0.045, cream, 0.219],
      [0.192, 0.012, cream, 0.22],
      [0.568, 0.027, brass, 0.219],
      [0.445, 0.087, leather, 0.228],
    ] as const) {
      p.lathe(
        'x',
        s * x,
        y,
        z,
        [
          [-w / 2, r, col],
          [w / 2, r, col],
        ],
        0.062,
        28,
        false,
      )
    }
    p.box(s * 0.445, y + 0.023, z - 0.222, 0.111, 0.082, 0.029, brass, 0.021, 0.58)
    p.box(s * 0.445, y + 0.023, z - 0.239, 0.066, 0.036, 0.015, leather, 0.01, 0.17)
    // The two ends show real continuous fabric spirals.
    const seam = []
    for (let j = 0; j <= 48; j++) {
      const a = j * 0.296,
        r = 0.014 + (0.167 * j) / 48
      seam.push(new T.Vector3(s * 0.676, y + Math.sin(a) * r, z + Math.cos(a) * r))
    }
    p.add(new T.TubeGeometry(new T.CatmullRomCurve3(seam), 48, 0.013, 5, false), '#ffbc70', 0.05)
  }
}
export function rover(body: T.Group, sky: T.Texture = campusReflection(), shadowLayer?: number) {
  const p = new Parts(),
    glass = new Parts()
  const paint = enamel()
  lowerBody(p)
  cabin(p, glass)
  const beams = new Parts(),
    brake = new Parts(),
    reverse = new Parts()
  nose(p, beams)
  tailgate(p, brake, reverse)
  bumpers(p)
  license(body)
  luggage(p)
  beams.mesh(body, 'rover-lamps', new T.MeshBasicMaterial({ vertexColors: true }))
  const red = new T.MeshPhongMaterial({ vertexColors: true, shininess: 23, specular: 0xffa893 })
  const white = new T.MeshBasicMaterial()
  brake.mesh(body, 'stop-lights', red)
  reverse.mesh(body, 'reverse-lights', white)
  const coachwork = p.mesh(body, 'rover-coach', paint)
  if (shadowLayer !== undefined) {
    const shell = new T.Mesh(p.silhouette(coachwork.geometry, 0.12), new T.MeshDepthMaterial())
    shell.layers.set(shadowLayer)
    shell.name = 'rover-shadow'
    body.add(shell)
  }
  glass.mesh(body, 'rover-glass', glazing(sky))
  const tyre = new T.Mesh(wheel(), paint)
  tyre.receiveShadow = true
  return {
    tyre,
    signals(stop: boolean, backing: boolean) {
      red.emissive.setHex(stop ? 0xff481b : 0x820516)
      white.color.setHex(backing ? 0xfffce3 : 0xafa79d)
    },
  }
}
