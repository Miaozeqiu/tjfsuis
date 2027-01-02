import * as T from 'three'
import { libraryTrees } from './details'
import type { Model } from './model'

const smooth = T.MathUtils.smoothstep
// Distance is measured from the joined road outline, in metres. It gives
// the painted shoulder and rolled curb a continuous return at a T junction.
// Keep the variation broad enough to survive a moving chase camera.
export const campusAsphalt = `
  vec2 p = roadCoord.xy;
  float d = roadCoord.z;
  vec2 pix = max(fwidth(p), vec2(.002));
  float footprint = max(pix.x,pix.y);
  float aa = max(.006,.6*fwidth(d));
  float grain = fract(52.982*fract(dot(floor(p*24.),vec2(.06711,.00584))))-.5;
  grain *= 1.-smoothstep(.018,.061,footprint);
  if(d<3.){
    float edge = smoothstep(-3.6,-.74,d);
    vec3 asphalt = mix(vec3(.143,.169,.207),vec3(.178,.2,.22),edge);
    float variation = sin(p.x*.56+p.y*.17)*cos(p.y*.68-p.x*.142);
    asphalt *= 1.+.066*grain+.033*variation;
    // A lightly burnished running surface, with an unpainted gutter.
    asphalt *= 1.-.058*(1.-smoothstep(.02,.56,abs(d+1.47)));
    float stripe = 1.-smoothstep(.084-aa,.084+aa,abs(d+.64));
    stripe *= 1.-smoothstep(.055,.31,aa);
    asphalt = mix(asphalt,vec3(.95,.817,.629),.91*stripe);
    asphalt *= mix(vec3(1.),vec3(.51,.49,.59),smoothstep(-.49,-.045,d));
    vec3 stone = mix(vec3(.36,.22,.203),vec3(.918,.759,.55),smoothstep(-.035,.105,d));
    stone *= 1.-.12*smoothstep(.32,.47,d);
    vec3 surface = mix(asphalt,stone,smoothstep(-.045-aa,-.045+aa,d));
    // Box-filter the 18 mm recess and its 9 mm sunlit lip against the
    // pixel footprint. Each band stays crisp nearby and loses coverage
    // continuously at grazing angles, without widening into a soft stripe.
    vec2 cell = p/2.45;
    vec2 seam = (fract(cell+.5)-.5)*2.45;
    vec4 span = vec4(.018,.018,.009,.009);
    vec4 pixel = pix.xyxy*1.18;
    vec4 offset = abs(vec4(seam,seam+.0135));
    vec4 cover = clamp(.5*(span+pixel)-offset,vec4(0.),min(span,pixel))/pixel;
    float joint = max(cover.x,cover.y);
    float lip = max(cover.z,cover.w)*(1.-joint);
    float shift = fract(dot(floor(cell),vec2(.317,.439)))-.5;
    float grit = fract(52.982*fract(dot(floor(p*92.),vec2(.06711,.00584))))-.5;
    grit *= 1.-smoothstep(.006,.022,footprint);
    vec3 pavement = vec3(.551,.411,.337)*(1.-.235*joint+.085*lip+.045*shift+.026*grain+.048*grit);
    pavement *= 1.-.18*(1.-smoothstep(.43,.69,d));
    surface = mix(surface,pavement,smoothstep(.421-aa,.421+aa,d));
    diffuseColor.rgb = mix(surface,diffuseColor.rgb,smoothstep(2.84-aa,2.84+aa,d));
  }
`

// Small deviations from the shared walking and driving surface. Decay
// before raised crossings, keeping both ends of each ramp flush.
export function wearingCourse(x: number, z: number, d: number, base: number) {
  if (d >= -0.035 || base >= 0.045) return base
  const weight = 1 - smooth(base, -0.06, 0.045)
  const gutter = 1 - smooth(Math.abs(d + 0.196), 0.035, 0.18)
  const rut = 1 - smooth(Math.abs(Math.abs(d + 1.66) - 0.83), 0.035, 0.31)
  const wave = Math.sin(x * 1.41 + z * 0.58) * Math.sin(z * 1.68 - 0.32 * x)
  return base + weight * (0.008 * wave * smooth(-d, 0.38, 0.82) - 0.016 * rut - 0.024 * gutter)
}

// A bevelled stone with a recessed foot. Use separate face vertices for
// crisp edges, including the short faces visible through the open joints.
function block(w: number, d: number, depth: number, bevel: number) {
  const pos: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    index: number[] = []
  function point(k: number, inset: number, y: number, shade: number) {
    const x = (k % 4 === 0 || k % 4 === 3 ? -1 : 1) * (w / 2 - inset)
    const z = (k % 4 < 2 ? -1 : 1) * (d / 2 - inset)
    pos.push(x, y, z)
    uv.push(x + 0.54 + y, z + 0.43 + y * 0.73)
    rgb.push(shade, shade, shade)
  }
  for (let i = 0; i < 4; i++) {
    point(i, bevel, 0, 1)
  }
  index.push(0, 2, 1, 0, 3, 2)
  for (let i = 0; i < 4; i++) {
    for (const top of [false, true]) {
      const k = pos.length / 3
      for (const j of [i, i + 1]) {
        point(j, 0, top ? -bevel : -depth, top ? 0.81 : 0.43)
        point(j, top ? bevel : 0, top ? 0 : -bevel, top ? 1 : 0.87)
      }
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

type Site = { x: number; y: number; z: number; yaw: number; tint: T.Color; slope?: number }
function stones(m: Model, name: string, g: T.BufferGeometry, sites: Site[]) {
  const mesh = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true }), sites.length)
  mesh.name = name
  mesh.userData.surface = 'street-stone'
  mesh.castShadow = mesh.receiveShadow = true
  const matrix = new T.Matrix4()
  for (const [i, s] of sites.entries()) {
    matrix.makeRotationY(s.yaw)
    if (s.slope) matrix.elements[9] = s.slope
    mesh.setMatrixAt(i, matrix.setPosition(s.x, s.y, s.z))
    mesh.setColorAt(i, s.tint)
  }
  m.scene.add(mesh)
}

type Segment = { a: number; b: number; dx: number; dz: number; length: number; r: number }
type Field = (x: number, z: number) => number
export function streetMasonry(m: Model, segments: Segment[], margin: Field, height: Field) {
  const kerbs: Site[] = [],
    bricks: Site[] = []
  const seen = new Set<string>()
  const pitch = m.soft ? 2.16 : 1.2
  const line = m.soft ? 0.171 : 0.144
  for (const { a, b, dx, dz, length, r } of segments) {
    if (r > 5 || length < 6) continue
    // The distance field removes branch roads and curved junction returns.
    // Leave the existing accessible, lowered kerbs at raised crossings.
    for (const side of [-1, 1]) {
      const nx = dz * side,
        nz = -dx * side
      for (let t = pitch / 2; t <= length - pitch / 2 + 0.02; t += pitch) {
        const x = a + t * dx + (r + line) * nx,
          z = b + t * dz + (r + line) * nz
        if (x < -246 || x > 245 || z < -587 || z > 202) continue
        const clear = (u: number) => {
          const px = x + u * dx,
            pz = z + u * dz
          return Math.abs(margin(px, pz) - line) < 0.005 && height(px - 0.33 * nx, pz - 0.33 * nz) < -0.135
        }
        if (!clear(-pitch / 2) || !clear(pitch / 2) || !clear(0)) continue
        const key = Math.round(x * 5) + ',' + Math.round(z * 5)
        if (seen.has(key)) continue
        seen.add(key)
        if (m.soft) {
          // A warm end stone marks the approach to a junction or ramp.
          const end = !clear(-pitch) || !clear(pitch)
          const tint = new T.Color(end ? '#f3af44' : '#f7d9ab')
          kerbs.push({ x, z, y: 0.138, yaw: Math.atan2(-dz, dx), tint })
          continue
        }
        const tint = new T.Color('#b1a99c').multiplyScalar(0.92 + 0.11 * Math.sin(25.62 * t + z))
        kerbs.push({ x, z, y: 0.11 + 0.002 * Math.sin(14.4 * t), yaw: Math.atan2(-dz, dx), tint })
      }
    }
  }
  if (m.soft) {
    // Only stones that survived the crossing and junction cutouts can
    // support a paw. Use the same rotated footprints as the visible mesh.
    const w = pitch - 0.024, d = 0.546
    for (const { x, z, y, yaw } of kerbs) m.kerbs.push({ x, z, w, d, h: y, yaw })
    return stones(m, 'campus-kerbs', block(w, d, 0.37, 0.078), kerbs)
  }
  stones(m, 'cut-kerbs', block(1.186, 0.386, 0.35, 0.024), kerbs)

  // Stretcher bond with a pale soldier band on the library forecourt.
  // Shear the top plane to the local footway gradient without opening
  // cracks under the downhill ends. Keep both tree pits and drains clear.
  for (let j = 0; j < 11; j++) {
    const z = -85.497 + j * 0.222
    const slope = (height(24, z + 0.111) - height(24, z - 0.111)) / 0.222
    for (let i = -104; i <= 104; i++) {
      const x = (i + (j % 2) * 0.5) * 0.444
      if (margin(x, z) < 0.46 || Math.abs(x) > 46.18) continue
      if (libraryTrees.some(([tx, tz]) => Math.abs(x - tx) < 0.95 && Math.abs(z - tz) < 0.86)) continue
      const tint = new T.Color(j === 2 ? '#c3aa94' : (i * 17 + j * 13) % 5 === 0 ? '#a77162' : '#b58071')
      tint.multiplyScalar(0.96 + 0.11 * Math.sin(i * 53.1 + j * 7.7))
      bricks.push({ x, y: height(x, z) + 0.014, z, yaw: 0, tint, slope })
    }
  }
  stones(m, 'library-pavers', block(0.439, 0.217, 0.042, 0.006), bricks)

  // Recessed open grates in the drainage course on the library road.
  for (const x of [-39, -23, -8, 8, 23, 39])
    for (const side of [-1, 1]) {
      const z = -90 + side * 3.79
      if (Math.abs(margin(x, z) + 0.21) > 0.01) continue
      const y = height(x, z)
      m.box(x, y - 0.014, z, 0.87, 0.032, 0.323, '#272421')
      for (const edge of [-1, 1]) {
        m.box(x, y + 0.01, z + edge * 0.151, 0.906, 0.056, 0.037, '#635d53')
        m.box(x + edge * 0.434, y + 0.01, z, 0.038, 0.052, 0.31, '#575348')
      }
      for (let k = -6; k <= 6; k++) m.box(x + 0.065 * k, y + 0.017, z, 0.031, 0.032, 0.277, '#756e60')
    }
}
