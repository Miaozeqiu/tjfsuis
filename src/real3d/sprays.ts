import * as T from 'three'
import { bladeLighting } from './branchlets'
import { veinField, veinNormal, veinUv } from './leafSurface'

// The baked branch coordinates are in tree units, before the instance's
// height, spread and bearing are applied. Keep every shoot on its twig.
export function droop(x: number, z: number) {
  return 0.56 * Math.max(0, Math.hypot(x, z) - 0.11)
}
const noise = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 47.71 + 3.141) * 3617.79, 1)

const pointed = [[-0.59, 0.64, 0.17], [0, 1, 0.46], [0.59, 0.64, 0.23]]
const cupped = [
  [-0.54, 0.41, 0.09], [-0.48, 0.72, 0.21], [-0.24, 0.98, 0.32],
  [0, 0.94, 0.26], [0.24, 0.98, 0.31], [0.48, 0.72, 0.19], [0.54, 0.41, 0.09],
]

function sprayBand() {
  const pos: number[] = [], rgb: number[] = [], index: number[] = []
  const flex: number[] = [], sockets: number[] = [], ribs: number[] = []
  return { pos, rgb, index, flex, sockets, ribs }
}

function geometry(band: ReturnType<typeof sprayBand>, nested: boolean) {
  const { pos, rgb, index, flex, sockets, ribs } = band
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  if (ribs.length)
    g.setAttribute('rib', new T.Float16BufferAttribute(Uint16Array.from(ribs, T.DataUtils.toHalfFloat), 3))
  g.computeVertexNormals()
  if (nested) {
    // The anchor, tint and flex are local to a single shoot. Normalised
    // values let us store the fold without growing the vertex buffers.
    const normal = g.attributes.normal
    // The tree prototypes fit a unit cube. Preserve authored offsets if
    // a future tree extends further than this fixed-point representation.
    if (pos.every(n => Math.abs(n) <= 1))
      g.setAttribute('position', new T.BufferAttribute(Int16Array.from(pos, n => Math.round(n * 32767)), 3, true))
    g.setAttribute('normal', new T.BufferAttribute(Int8Array.from(normal.array, n => Math.round(n * 127)), 3, true))
    g.setAttribute('color', new T.BufferAttribute(Uint8Array.from(rgb, c => Math.round(c * 127.5)), 3, true))
    g.setAttribute('flex', new T.BufferAttribute(Uint8Array.from(flex, t => Math.round(t * 255)), 1, true))
    const points = Int16Array.from(sockets, n => Math.round(n * 16384))
    g.setAttribute('bud', new T.BufferAttribute(points, 3))
    g.computeBoundingBox()
    // Maximum sway plus the extra reach of the surviving leaf on a strand.
    g.boundingBox!.expandByScalar(.061)
  } else {
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setAttribute('flex', new T.Float32BufferAttribute(flex, 1))
  }
  return g
}

export function sprays(source: T.BufferGeometry, willow: boolean, detailed: boolean, density: number, nested: boolean) {
  const petal = detailed ? cupped : pointed
  const p = source.attributes.position
  const V = T.Vector3
  const outer = sprayBand(), inner = sprayBand()
  let band = outer, socket: T.Vector3
  function vertex(v: T.Vector3, tint: number, bend: number, warm = 0) {
    const { pos, rgb, flex, sockets } = band
    if (nested) sockets.push(socket.x, socket.y, socket.z)
    pos.push(v.x, v.y, v.z)
    rgb.push(tint * (1 + 0.12 * warm), tint * (1 - 0.27 * warm), tint * (1 - 0.78 * warm))
    flex.push(bend)
    return flex.length - 1
  }
  const count = p.count / 4
  for (let i = 0; i < count; i++) {
    const start = new V()
      .fromBufferAttribute(p, 4 * i + 1)
      .lerp(new V().fromBufferAttribute(p, 4 * i + 2), 0.5)
    const radial = Math.hypot(start.x, start.z)
    if (willow) {
      if (radial < 0.163 || noise(i) > 0.47 * density) continue
      start.y -= droop(start.x, start.z)
      const length = Math.min(start.y - 0.157, 0.16 + 0.3 * noise(i + 3) + 0.22 * (radial - 0.25))
      const angle = Math.atan2(start.z, start.x) + 0.9 * (noise(i + 4) - 0.5)
      const out = new V(Math.cos(angle), 0, Math.sin(angle)),
        across = new V(-out.z, 0, out.x)
      const at = (t: number) =>
        start
          .clone()
          .addScaledVector(out, 0.045 * (1 - Math.exp(-t * 6)) + 0.013 * t * t)
          .addScaledVector(across, 0.011 * Math.sin(t * 4) * noise(i + 15))
          .add(new V(0, -length * t, 0))
      // Slender flexible green stems. A short outward arch precedes the
      // free hanging section. Stagger the blades around this curved axis.
      band = outer
      for (let k = 0; k <= 8; k++) {
        const t = k / 8,
          a = at(t),
          w = 0.00056 * (1 - 0.68 * t)
        socket = a
        const j = vertex(a.clone().addScaledVector(across, -w), 0.31, t * t, 0.85)
        vertex(a.clone().addScaledVector(across, w), 0.31, t * t, 0.85)
        if (detailed) band.ribs.push(-1, -1, 1, 1, -1, 1)
        if (k) band.index.push(j - 2, j - 1, j, j, j - 1, j + 1)
      }
      const n = Math.round(length * 87)
      for (let k = 0; k < n; k++) {
        const t = (k + 0.3) / n,
          base = at(t),
          phase = k * 2.67 + i,
          size = 0.017 + 0.014 * noise(i + 73 * k)
        const b = t * t,
          tint = 0.55 + 0.46 * noise(6 * i + 17 * k) + 0.2 * t
        const axis = new V(Math.cos(phase), -0.86 - 0.62 * t, Math.sin(phase)).normalize()
        const side = new V(-Math.sin(phase), 0.32 * Math.cos(k), Math.cos(phase))
        const mid = base.clone().addScaledVector(axis, size * 0.42)
        // Keep each pendant, including the last leaf at its tip.
        band = nested && (n - k) % 3 !== 1 ? inner : outer
        socket = base
        const j = vertex(base, tint * 0.68, b)
        vertex(mid.clone().addScaledVector(side, -size * 0.104), tint, b)
        vertex(
          base
            .clone()
            .addScaledVector(axis, size)
            .add(new V(0, -0.004, 0)),
          tint * 1.24,
          b,
        )
        vertex(mid.clone().addScaledVector(side, size * 0.104), tint * 0.8, b)
        if (detailed) band.ribs.push(0, 0, tint, -1, 0.42, tint, 0, 1, tint, 1, 0.42, tint)
        band.index.push(j, j + 1, j + 2, j, j + 2, j + 3)
      }
    } else {
      if (noise(i) > 0.19 * density || (radial < 0.115 && start.y < 0.74)) continue
      const tip = new V().fromBufferAttribute(p, 4 * i).lerp(new V().fromBufferAttribute(p, 4 * i + 3), 0.5)
      const axis = tip.clone().sub(start)
      const up = tip
        .clone()
        .sub(new V(0, 0.57, 0))
        .normalize()
      for (let k = 0; k < 5; k++) {
        const seed = i * 7 + k
        const centre = start.clone().addScaledVector(axis, 0.48 + 0.115 * k)
        const normal = up
          .clone()
          .add(new V(noise(seed) - 0.5, noise(seed + 1) - 0.51, noise(seed + 2) - 0.5))
          .normalize()
        const tangent = new V(0, 0, 1).cross(normal).normalize(),
          side = normal.clone().cross(tangent)
        centre.addScaledVector(tangent, (k % 2 ? 1 : -1) * 0.007)
        const size = detailed ? 0.0037 + 0.0028 * noise(seed + 19) : 0.006 + 0.004 * noise(seed + 19)
        const light = 0.77 + 0.49 * noise(seed + 41)
        band = nested && (k + i) % 3 ? inner : outer
        socket = centre
        const base = vertex(centre, light * 0.8, 0, 1)
        // Five slightly cupped petals sharing a warm centre.
        for (let q = 0; q < 5; q++) {
          const phase = 1.25663706 * q + seed
          for (const [theta, r, h] of petal) {
            const x = size * r * Math.cos(phase + theta),
              y = size * r * Math.sin(phase + theta)
            vertex(
              centre
                .clone()
                .addScaledVector(tangent, x)
                .addScaledVector(side, y)
                .addScaledVector(normal, size * h),
              light * (0.82 + h),
              0,
            )
          }
          const j = base + petal.length * q + 1
          for (let n = 1; n < petal.length; n++) band.index.push(base, j + n - 1, j + n)
        }
      }
    }
  }
  return (nested ? [outer, inner] : [outer]).map(data => geometry(data, nested))
}

// All tree meshes use the same displacement at the attachment point.
// Gravity keeps the bottom of the willow strands hanging in light wind.
export const breeze = `
  vec3 origin=instanceMatrix[3].xyz;
  float phase=dot(origin.xz,vec2(.315,.239))+leafTime*1.78;
  float gust=sin(phase+position.y*5.)+.38*sin(phase*2.3+position.z*17.);
  transformed.xz+=vec2(.007,.003)*gust*position.y*position.y;
`
export function sprayMaterial(
  time: T.IUniform<number>,
  nested: boolean,
  willow = false,
  veins?: T.Texture,
  sun?: T.IUniform<T.Vector2>,
) {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, normalMap: veins ?? null })
  mat.customProgramCacheKey = () => (willow ? 'willow' : 'flower') + (nested ? '-fold' : '')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = time
    shader.vertexShader =
      (nested ? 'attribute vec3 bud; attribute float growth;\n' : '') +
      'attribute float flex; uniform float leafTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      ${nested ? 'transformed=mix(bud/16384.,position,growth);' : ''}
      vec3 rest=transformed;
      ${breeze.replaceAll('position.', 'rest.')}
      transformed.xz+=flex*vec2(.025,.012)*sin(phase*1.17+rest.y*4.+rest.z*5.);
    `,
      )
    if (nested)
      shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=2.;')
    if (willow && veins && sun) {
      shader.uniforms.canopySun = sun
      shader.vertexShader =
        'attribute vec3 rib; varying vec3 bladeUv;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n bladeUv=rib;\n' + veinUv,
        )
      shader.fragmentShader =
        'uniform vec2 canopySun; varying vec3 bladeUv;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          ${veinField}
          float pigment=bladeUv.z*.48;
          float gold=.0;
          vec4 shoot=vec4(0.,0.,0.,.82);
          diffuseColor.rgb*=.86+.24*veins.b;
        `,
          )
          .replace('#include <normal_fragment_maps>', veinNormal)
          .replace('#include <lights_fragment_begin>', bladeLighting)
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      ${nested ? '' : `
      vec2 range=${willow ? 'vec2(72.,95.)' : 'vec2(39.,54.)'};
      if(length(vViewPosition)>range.x){
        float coverage=1.-smoothstep(range.x,range.y,length(vViewPosition));
        if(fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)))>=coverage)discard;
      }`}
      ${willow && veins ? '' : 'outgoingLight+=diffuseColor.rgb*.14;'}
      #include <opaque_fragment>
    `,
    )
  }
  return mat
}
