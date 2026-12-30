import { campusAsphalt, streetMasonry, wearingCourse } from './roadRelief'
import { avenue, carriageways } from '../campus/perimeter'
import { layPaint, markings } from './markings'
import * as T from 'three'
import Delaunator from 'delaunator'
import { lanes, jetsPlan } from '../campus/binhaiPlan'
import { lakeFloor, shallowGravel } from './shore'
import { MeshFloats } from './meshBuffers'
import type { Model, XYZ } from './model'

// Same centre lines for the map, routing raster, mesh and tyre contact.
export const roads = lanes.map((points, i) => ({
  points,
  // The two dorm rows squeeze the east lane between 11 and 12.
  // The dining halls face a sidewalk beside the main drive.
  w:
    i === 33
      ? 1.42
      : i === 14
        ? 2.28
        : i === 16
          ? 3.76
          : [35, 36, 38, 39].includes(i)
            ? 1.63
            : i <= 2
              ? 10
              : i <= 10
                ? 8
                : i < 24
                  ? 5.8
                  : 3.8,
  // A23/B04: lake walk, and the approach between the courts and the lake.
  drive: (i < 24 && ![5, 11, 14, 19].includes(i)) || i === 29 || i === 37,
}))
roads.push({
  points: avenue,
  w: 21,
  drive: true,
})

for (const [z, w] of carriageways)
  roads.push({
    points: [
      [-256, z],
      [284, z],
    ],
    w,
    drive: true,
  })

export const crossings = [
  // A15–16. Pedestrians under the two canopies cross the transverse
  // lanes at the foot of each garden and at the plaza, not the drive.
  [-9, 165, 1],
  [9, 165, 1],
  [-9, 93, 1],
  [9, 93, 1],
  [0, -99, 0],
  [0, -221, 0],
  [0, -322, 0],
  [-60, 27, 0],
  [60, 27, 0],
  [-60, -78, 0],
  [60, -78, 0],
  [-44, 93, 1],
  [44, 93, 1],
  [-48, -90, 1],
  [49, -90, 1],
  [0, -373, 0],
  [0, -265.8, 0],
  [0, -390.8, 0],
] as const
export const roadPaint = markings(roads, crossings)
let eastPaint: typeof roadPaint | undefined
// The two crossings opposite the classroom entrance are paint only (A13).
// Clip the centre dashes consistently on the plan and the road surface.
export function lanePaint(m: Model) {
  if (!m.finishMaps?.forecourt) return roadPaint
  return (eastPaint ??= markings(roads, [...crossings, [60, -19.6, 0], [60, -7.8, 0]]))
}
const segments = roads
  .filter((r) => r.drive)
  .flatMap(({ points, w }) =>
    points.slice(1).map(([x, z], i) => {
      const [a, b] = points[i]
      const length = Math.hypot(x - a, z - b)
      return {
        a,
        b,
        dx: (x - a) / length,
        dz: (z - b) / length,
        length,
        r: w / 2,
        minX: Math.min(x, a) - w / 2 - 4,
        maxX: Math.max(x, a) + w / 2 + 4,
        minZ: Math.min(z, b) - w / 2 - 4,
        maxZ: Math.max(z, b) + w / 2 + 4,
      }
    }),
  )
const smooth = T.MathUtils.smoothstep
const humps = [
  { x: 27, z: 93, alongX: false, half: 4.5 },
  { x: 0, z: 189.5, alongX: true, half: 4.5 },
  { x: 192, z: -90, alongX: false, half: 3.5 },
  { x: 183, z: -490, alongX: false, half: 3.5 },
]
function rubber(u: number, v: number, half: number) {
  return 0.119 * (1 - smooth(Math.abs(v), 0.065, 0.4)) * (1 - smooth(Math.abs(u), half - 0.28, half))
}

// Signed distance to the union. At a T junction the through road therefore
// removes both the perpendicular kerb and its gutter.
export function roadMargin(x: number, z: number) {
  let d = 4,
    eastWest = 4,
    northSouth = 4
  for (const s of segments) {
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue
    const u = x - s.a,
      v = z - s.b
    const along = u * s.dx + v * s.dz
    const t = Math.max(0, Math.min(s.length, along))
    const a = u - t * s.dx,
      b = v - t * s.dz
    const dist = Math.sqrt(a * a + b * b) - s.r
    d = Math.min(d, dist)
    // Do not form a corner with the continuation of a dead end.
    const straight = dist + Math.abs(t - along)
    if (Math.abs(s.dx) < 0.16) northSouth = Math.min(northSouth, straight)
    if (Math.abs(s.dz) < 0.16) eastWest = Math.min(eastWest, straight)
  }
  if (eastWest < 1.6 && northSouth < 1.6)
    return Math.min(d, 1.6 - Math.hypot(1.6 - eastWest, 1.6 - northSouth))
  return d
}

function level(x: number, z: number, d: number) {
  if (d >= 3) return 0
  // Raised crossings merge with the footway over a pair of eased aprons.
  let ramp = 0
  for (let i = 0; i < crossings.length; i++) {
    const crossing = crossings[i]
    const a = Math.abs(x - crossing[0]),
      b = Math.abs(z - crossing[1])
    if (a > 8 || b > 8) continue
    const across = crossing[2]
    ramp = Math.max(ramp, (1 - smooth(across ? a : b, 2, 4.4)) * (1 - smooth(across ? b : a, 5.4, 8)))
  }
  if (d >= 0.38) return 0.066 * (1 - smooth(d, 0.38, 2.98))
  const lip = 0.094 - 0.028 * ramp
  if (d >= 0.08) return lip - (lip - 0.066) * smooth(d, 0.31, 0.38)
  // Camber drains towards the gutter. Keep the verge and building thresholds
  // fixed as the carriageway rises and falls on long runs.
  const wave = Math.sin(0.085 * z + 0.046 * x) * Math.cos(0.057 * x - 0.022 * z)
  const crown = smooth(-d, 0.24, 4.9)
  const asphalt = -0.175 + crown * (0.105 + 0.103 * wave) - 0.026 * Math.sin(0.17 * z + 0.21 * x)
  const pavement = asphalt + (0.066 - asphalt) * ramp
  return pavement + (lip - pavement) * smooth(d, -0.035, 0.08)
}

export function streetHeight(x: number, z: number) {
  return level(x, z, roadMargin(x, z))
}

export const squareLevel = 0.095,
  fountainLevel = 0.225
export function floorHeight(x: number, z: number, real = false) {
  const edge = Math.min(33 - Math.abs(x), z - 35.5, 87.6 - z)
  if (edge >= 0) {
    const inset = Math.max(Math.abs(x), Math.abs(z - jetsPlan.z)) - jetsPlan.half
    // The real dry fountain is set flush in the granite. Only the illustrated
    // scene has a raised basin and an approach ramp.
    if (!real && inset < jetsPlan.run)
      return fountainLevel - (fountainLevel - squareLevel) * Math.max(0, inset / jetsPlan.run)
    if (edge >= 0.7) return squareLevel
    // The front edge meets the carriageway at the south side.
    const u = Math.abs(x) > 32.3 ? Math.sign(x) * 33 : x
    const v = z < 36.2 ? 35.5 : z > 86.9 ? 87.6 : z
    const base = streetHeight(u, v)
    return base + ((squareLevel - base) * edge) / 0.7
  }
  if (Math.abs(x) <= 24 && z >= 9 && z <= 30) return 0.032
  let y = streetHeight(x, z)
  for (const h of humps) {
    const a = x - h.x,
      b = z - h.z
    if (Math.abs(a) < 5 && Math.abs(b) < 5) y += rubber(h.alongX ? a : b, h.alongX ? b : a, h.half)
  }
  return y
}

// Sample both sides of the vertical riser, the gutter, the crown and the back
// of the footway. Triangulating the whole surface avoids overlapping strips.
export function terrain(m: Model, left: number, top: number, width: number, depth: number) {
  const points: number[] = [],
    position: number[] = [],
    uv = new MeshFloats(),
    edge = new MeshFloats()
  const budget = m.budget
  const detailed = !!m.finishMaps?.elevations
  const surfaceY = (x: number, z: number, d = roadMargin(x, z)) => {
    const y = level(x, z, d)
    return detailed ? wearingCourse(x, z, d, y) : y
  }
  const taken = new Set<number>()
  function add(x: number, z: number, intended = 4) {
    x = Math.round(x * 1000) / 1000
    z = Math.round(z * 1000) / 1000
    if (x < left || x > left + width || z < top || z > top + depth) return
    const d = roadMargin(x, z)
    // A sample from another street can sit midway up the kerb. Keep the
    // continuous profile here so triangulation cannot cut a diagonal notch.
    if (Math.abs(d) < 1.18 && Math.abs(d - intended) > 0.015) return
    const key = Math.round(x * 1000) * 1100000 + Math.round(z * 1000)
    if (taken.has(key)) return
    taken.add(key)
    points.push(x, z)
    position.push(x, surfaceY(x, z, d), z)
    uv.push((x - left) / width, 1 - (z - top) / depth)
    edge.push(d)
  }
  for (let z = top; z <= top + depth; z += 10) for (let x = left; x <= left + width; x += 10) add(x, z)
  for (const side of [-1, 1]) {
    for (let i = -16; i <= 16; i++) add(i * 2, side === 1 ? 87 : 36.1)
    for (let i = 0; i < 26; i++) add(side * 32.45, 36.5 + 2 * i)
  }
  for (const { a, b, dx, dz, length, r } of segments) {
    const offsets = [-r * 0.53, -0.56, -0.2, -0.035, 0.0225, 0.08, 0.31, 0.38, 1.58, 3]
    // Keep the kerb profile, crossings and junction refinement on phones.
    // Coarsen only the long runs and the sub-centimetre tyre relief.
    if (detailed && !budget && r <= 5) {
      // Additional cross-sections under both tyre paths and the channel.
      offsets.push(-0.375, -0.3, -0.09, -0.83, -1.16, -2.18, -2.49, -2.79)
    }
    const spacing = budget ? (budget.lite ? 3.6 : 2.4) : detailed && r <= 5 ? 1.1 : 1.75
    const steps = Math.ceil(length / spacing)
    const rows = new Set(Array.from({ length: steps + 1 }, (_, i) => (i * length) / steps))
    for (const [cx, cz, cross] of crossings) {
      if (Math.abs(dx) > 0.5 !== !!cross || Math.abs((cx - a) * dz - (cz - b) * dx) > 1) continue
      const center = (cx - a) * dx + (cz - b) * dz
      for (const h of [-4.4, -3.8, -3.2, -2.6, -2, 2, 2.6, 3.2, 3.8, 4.4])
        if (center + h > 0 && center + h < length) rows.add(center + h)
    }
    // Extra samples at kerb returns prevent a low-poly notch at junctions.
    for (const cross of segments) {
      if (Math.abs(cross.dx * dx + cross.dz * dz) > 0.16) continue
      const u = (cross.a - a) * dz - (cross.b - b) * dx
      const v = cross.dx * dz - cross.dz * dx
      const along = -u / v
      if (along < -r - 2 || along > cross.length + r + 2) continue
      const centre = (cross.a + along * cross.dx - a) * dx + (cross.b + along * cross.dz - b) * dz
      for (const side of [-1, 1]) {
        const t = centre + side * cross.r
        if (t < 0 || t > length) continue
        for (const lateral of [-1, 1]) {
          for (let j = 0; j <= 16; j += budget ? 2 : 1) {
            const angle = (j * Math.PI) / 32
            for (const offset of [-0.56, -0.2, -0.035, 0.0225, 0.08, 0.31, 0.38, 0.75, 1.3]) {
              const h = t + side * (1.6 - (1.6 - offset) * Math.cos(angle))
              const q = lateral * (r + 1.6 - (1.6 - offset) * Math.sin(angle))
              const x = a + h * dx + q * dz,
                z = b + h * dz - q * dx
              add(x, z, offset)
            }
          }
        }
      }
    }
    for (const t of rows) {
      const x = a + t * dx,
        z = b + t * dz
      add(x, z)
      for (const sign of [-1, 1])
        for (const offset of offsets) {
          const u = sign * (r + offset)
          add(x + dz * u, z - dx * u, offset)
        }
    }
    for (const side of [-1, 1]) {
      const t = side < 0 ? 0 : length
      for (let j = 1; j < 16; j += budget?.lite ? 2 : 1) {
        const angle = Math.atan2(dz, dx) + Math.PI * (j / 16 - 0.5)
        for (const d of offsets) {
          add(a + dx * t + side * Math.cos(angle) * (r + d), b + dz * t + side * Math.sin(angle) * (r + d), d)
        }
      }
    }
  }
  if (detailed) lakeFloor(m.scene, add, position)
  // Skew junctions and the ends of cul-de-sacs have no right-angle
  // return. Insert local cross sections only where a face spans the lip.
  let triangles = new Delaunator(points).triangles
  for (let pass = 0; pass < 2; pass++) {
    const first = triangles
    for (let i = 0; i < first.length; i += 3) {
      const a = 3 * first[i],
        b = 3 * first[i + 1],
        c = 3 * first[i + 2]
      const x = (position[a] + position[b] + position[c]) / 3
      const z = (position[a + 2] + position[b + 2] + position[c + 2]) / 3
      const d = roadMargin(x, z)
      const y = (position[a + 1] + position[b + 1] + position[c + 1]) / 3
      if (Math.abs(d) > 1 || Math.abs(level(x, z, d) - y) < (pass === 0 ? 0.045 : 0.06)) continue
      if (pass === 1) add(x, z, d)
      const angle = Math.atan2(
        roadMargin(x, z + 0.01) - roadMargin(x, z - 0.01),
        roadMargin(x + 0.01, z) - roadMargin(x - 0.01, z),
      )
      for (const r of [-0.2, -0.035, 0.0225, 0.08, 0.31, 0.38]) {
        add(x + (r - d) * Math.cos(angle), z + (r - d) * Math.sin(angle), r)
      }
    }
    triangles = new Delaunator(points).triangles
  }
  taken.clear()
  points.length = 0
  // The plaza is a separate raised slab. Remove buried terrain underneath
  // it, keeping an overlap at the apron so its mitred corners stay sealed.
  let kept = 0
  const buried = (i: number) =>
    Math.abs(position[i * 3]) < 32.6 && position[i * 3 + 2] > 36 && position[i * 3 + 2] < 87.1
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2]
    if (buried(a) && buried(b) && buried(c)) continue
    triangles[kept++] = a
    triangles[kept++] = b
    triangles[kept++] = c
  }
  triangles = triangles.subarray(0, kept)
  if (detailed) shallowGravel(m.scene, position, triangles)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', uv.attribute(2))
  g.setAttribute('verge', edge.attribute(1))
  g.setIndex(new T.BufferAttribute(triangles, 1))
  g.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ map: m.materials.get('terrain')! })
  const soft = m.soft
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 roadCoord;\n'
    shader.vertexShader =
      varying +
      'attribute float verge;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      roadCoord=vec3(position.xz,verge);
    `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      ${
        soft
          ? campusAsphalt
          : `
      vec2 p=roadCoord.xy;
      float d=roadCoord.z;
      float aa=max(.006,fwidth(d)*.6);
      float detail=1.-smoothstep(48.,120.,length(vViewPosition));
      vec2 pix=max(fwidth(p),vec2(.004));
      vec2 joints=abs(fract(p/1.25+.5)-.5)*1.25;
      vec2 mask=1.-smoothstep(vec2(.009),.016+pix*.52,joints);
      float cut=max(mask.x,mask.y)*detail;
      float grain=fract(52.982*fract(dot(floor(p*36.),vec2(.06711,.00584))))-.5;
      if(d<.38){
        vec3 tar=mix(vec3(.114,.146,.183),vec3(.167,.188,.207),smoothstep(-3.8,-.4,d));
        tar*=1.+grain*.17*detail;

        float line=(1.-smoothstep(.044,.048+aa,abs(d+.44)))*detail;
        tar=mix(tar,vec3(.91,.79,.59),line*.8);
        tar*=1.-.53*smoothstep(-.34,-.08,d);
        vec3 stone=mix(vec3(.22,.164,.158),vec3(.91,.75,.58),smoothstep(-.02,.087,d));
        stone*=1.-cut*.38;
        diffuseColor.rgb=mix(tar,stone,smoothstep(-.04-aa,-.04+aa,d));
      }else if(d<3.){
        vec2 unit=vec2(.5,.255);
        vec2 uv=p/unit;
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 grout=abs(fract(uv-.5)-.5)*unit;
        vec2 seamAA=1.-smoothstep(vec2(.002),.005+pix*.5,grout);
        float jointsMask=max(seamAA.x,seamAA.y)*(1.-smoothstep(10.,39.,length(vViewPosition)));
        float tone=fract(sin(dot(floor(uv),vec2(13.7,19.1)))*536.1)-.5;
        vec3 brick=vec3(.617,.365,.257)*(1.-.31*jointsMask+tone*.095*detail+grain*.082*detail);
        float seam=smoothstep(.37,.45,d)*(1.-smoothstep(2.65,3.,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,brick,seam);
      }
      `
      }
    `,
      )
  }
  const mesh = new T.Mesh(g, mat)
  mesh.name = 'campus-terrain'
  mesh.receiveShadow = true
  m.scene.add(mesh)
  layPaint(m, soft ? markings(roads, crossings, true) : lanePaint(m), surfaceY)
  if (soft || detailed) streetMasonry(m, segments, roadMargin, surfaceY)
  details(m)
}

// Removable rubber sections at the gates, with tapered ends and reflectors.
// Use the same tyre profile as floorHeight to avoid a bump at the joins.
function details(m: Model) {
  for (const { x, z, alongX, half } of humps) {
    const pt = (u: number, v: number): XYZ => {
      const px = x + (alongX ? u : v),
        pz = z + (alongX ? v : u)
      return [px, floorHeight(px, pz) + 0.012, pz]
    }
    const v = [-0.4, -0.31, -0.23, -0.14, -0.065, 0.065, 0.14, 0.23, 0.31, 0.4]
    for (let i = 0; i < 4 * half; i++) {
      const u = -half + i * 0.5
      const cuts = [u, u + 0.02, u + 0.25, u + 0.48, u + 0.5]
      for (let j = 1; j < v.length; j++)
        for (let k = 1; k < cuts.length; k++) {
          const a = cuts[k - 1],
            b = cuts[k],
            c = v[j - 1],
            d = v[j]
          const col = i % 2 === 0 && k > 1 && k < 4 ? '#ffb326' : '#34303d'
          const quad: [XYZ, XYZ, XYZ, XYZ] = [pt(a, d), pt(b, d), pt(b, c), pt(a, c)]
          if (!alongX) quad.reverse()
          m.quad('paving-inlay', quad, col)
        }
      const [px, y, pz] = pt(u + 0.25, 0)
      m.box(
        px,
        y + 0.005,
        pz,
        alongX ? 0.175 : 0.086,
        0.018,
        alongX ? 0.086 : 0.175,
        i % 2 ? '#ffeab8' : '#765433',
      )
    }
  }
  // Short drainage grilles sit below the stone lip in the gutter.
  for (const [x, z] of [
    [0, 193],
    [0, 172],
    [0, 145],
    [0, 117],
    [-60, 72],
    [60, 72],
    [-60, 15],
    [60, 15],
    [0, -123],
    [0, -232],
    [0, -346],
  ]) {
    const r = z > 0 ? 5 : 4
    for (const side of [-1, 1]) {
      const u = x + side * (r - 0.207)
      const y = streetHeight(u, z)
      m.box(u, y + 0.005, z, 0.36, 0.046, 1.08, '#302f40')
      for (const sign of [-1, 1]) m.box(u + sign * 0.166, y + 0.035, z, 0.037, 0.04, 1.08, '#787379')
      for (let i = -5; i <= 5; i++) m.box(u, y + 0.03, z + i * 0.1, 0.31, 0.027, 0.05, '#67636a')
    }
  }
}
