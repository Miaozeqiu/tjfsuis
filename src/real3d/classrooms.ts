import * as T from 'three'
import { academicGallery } from './academicGallery'
import { facadeSections } from './facadeSections'
import type { Model, XYZ } from '../binhai3d/model'
import type { WindowMirror } from './windowMirror'

type Face = ReturnType<ReturnType<typeof facadeSections>['position']>
const terracotta = '#b57060',
  base = '#88847f',
  ivory = '#dedbd1',
  aluminium = '#d6d7d3',
  gasket = '#303336'

// P19 and P34. Fine red facing tiles and painted concrete catch very
// different highlights. Project in world metres so joints continue across
// window reveals, including the angled bays along the southern arc.
export function cladding(maps: Record<string, T.Texture>, gable = false) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.81,
    envMapIntensity: 0.39,
    vertexColors: gable,
    side: gable ? T.DoubleSide : T.FrontSide,
  })
  mat.customProgramCacheKey = () => 'classroom-tile'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.coat = { value: maps.render }
    shader.uniforms.coatNormal = { value: maps.trimNormal }
    const varyings = 'varying vec3 exterior,faceAxis;\n'
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
      exterior=(instanceMatrix*vec4(position,1.)).xyz;
      faceAxis=normalize(mat3(instanceMatrix)*normal);
      #else
      exterior=position;
      faceAxis=normal;
      #endif
    `,
      )
    shader.fragmentShader =
      'uniform sampler2D coat,coatNormal;\n' +
      varyings +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 across=abs(faceAxis.y)>.6?vec3(1.,0.,0.):vec3(faceAxis.z,0.,-faceAxis.x);
      vec3 along=cross(faceAxis,across);
      vec2 panelCoord=vec2(dot(exterior,across),dot(exterior,along));
      float red=step(.095,diffuseColor.r-diffuseColor.g);
      vec2 scale=mix(vec2(.93,.48),vec2(.232,.076),red);
      vec2 cell=panelCoord/scale;
      float footprint=length(fwidth(panelCoord));
      vec2 local=fract(cell+.5)-.5;
      vec2 edge=(.5-abs(local))*scale;
      float gap=min(edge.x,edge.y);
      float joint=(1.-smoothstep(.0008,.004+.47*footprint,gap))/(1.+35.*footprint);
      float age=texture2D(coat,panelCoord*vec2(.34,.066)).r;
      float grain=texture2D(coat,panelCoord/1.67).g;
      float tint=fract(52.982*fract(dot(floor(cell+.5),vec2(.06711056,.00583715))));
      float splash=mix(.62,1.,smoothstep(.015,.72,exterior.y));
      float grime=(1.-smoothstep(.01,.32,3.95-mod(exterior.y,3.95)))*(.18+.27*age);
      float variation=(tint-.5)*red*.23*(1.-smoothstep(.027,.094,footprint));
      diffuseColor.rgb*=(.663+.51*grain+.61*age+variation)*splash*(1.-grime);
      diffuseColor.rgb*=1.-joint*mix(.45,.40,red);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec2 slope=(texture2D(coatNormal,panelCoord/1.67).xy*2.-1.)*.35;
      slope+=sign(local)*vec2(step(edge.x,edge.y),step(edge.y,edge.x))*joint*.41;
      normal=normalize(normal+mat3(viewMatrix)*(slope.x*across+slope.y*along));
      roughnessFactor=mix(.66,.51,red)+.21*joint+.23*grain+.18*grime;
    `,
        )
  }
  return mat
}

// Local depth zero is the painted outside face. A head, two jambs and
// a sill enclose each pane. The solid building core ends behind them.
function bay(
  f: Face,
  u: number,
  pitch: number,
  y: number,
  height: number,
  width: number,
  sill: number,
  head: number,
  cols: number,
  color: string,
  kind?: 'landing',
) {
  const { shell, detail } = f
  for (const s of [-1, 1])
    shell(u + s * (width + pitch) * 0.25, y + height * 0.5, -0.16, (pitch - width) * 0.5, height, 0.32, color)
  // The stone cap replaces the top of the spandrel. Coplanar top faces
  // otherwise flash red through the pale sill as the view moves sideways.
  const underSill = sill - 0.104
  shell(u, y + underSill * 0.5, -0.16, width, underSill, 0.32, color)
  shell(u, y + (height + head) * 0.5, -0.16, width, height - head, 0.32, color)
  shell(u, y + sill - 0.052, -0.0845, width + 0.16, 0.104, 0.471, ivory)
  detail(u, y + sill - 0.107, 0.125, width + 0.166, 0.019, 0.047, '#77736a')
  shell(u, y + head + 0.059, -0.025, width + 0.22, 0.12, 0.24, ivory)
  detail(u, y + head + 0.121, 0.047, width + 0.23, 0.018, 0.136, '#918980')
  sashWindow(f, u, y + sill, width, head - sill, cols, -0.238, kind)
}

// Recessed bays and windows on existing solid walls share the same jambs,
// aluminium tracks, glass plane and room coordinates.
function sashWindow(
  f: Face,
  u: number,
  bottom: number,
  width: number,
  h: number,
  cols: number,
  depth: number,
  kind?: 'landing',
) {
  const { frameBar, detail, glassPane } = f
  const cy = bottom + h * 0.5
  const sash = depth + 0.04
  for (const s of [-1, 1]) {
    const edge = u + s * (width * 0.5 - 0.042)
    frameBar(edge, cy, sash, 0.084, h, 0.102, aluminium)
    frameBar(u, cy + s * (h * 0.5 - 0.041), sash, width, 0.082, 0.097, aluminium)
    detail(edge - s * 0.055, cy, sash - 0.027, 0.024, h - 0.145, 0.046, gasket)
    detail(u, cy + s * (h * 0.5 - 0.092), sash - 0.022, width - 0.156, 0.021, 0.05, gasket)
  }
  glassPane(u, bottom, width, h, depth, kind)
  const rail = bottom + h - 0.52
  frameBar(u, rail, sash + 0.017, width, 0.078, 0.119, aluminium)
  for (let j = 1; j < cols; j++) {
    const a = u + width * (j / cols - 0.5)
    frameBar(a, cy, sash + 0.008, 0.062, h, 0.091, aluminium)
    detail(a + 0.043, cy, sash - 0.016, 0.024, h - 0.143, 0.048, gasket)
    if (j === 1) {
      detail(a - 0.069, rail - 0.76, sash + 0.084, 0.027, 0.177, 0.032, '#626263')
      detail(a - 0.069, rail - 0.7, sash + 0.059, 0.035, 0.049, 0.06, gasket)
    }
  }
  // Raised sliding tracks and the return flange below the operable sash.
  detail(u, bottom + 0.081, sash + 0.066, width - 0.16, 0.038, 0.074, '#a3a4a0')
  detail(u, rail - 0.047, sash + 0.039, width - 0.16, 0.023, 0.061, '#6c6d6c')
}

export function classrooms(maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const sections = facadeSections(maps, mirror, 'classroom', () => cladding(maps))
  // Third building. The west hall and east gallery have solid existing
  // wall meshes. Bring the surround forward, leaving the arched roof lights
  // on their original non-classroom material.
  function inset(x: number, z: number, y: number, w: number, h: number, yaw: number, cols: number) {
    const face = sections.position(x, z, yaw)
    for (const side of [-1, 1])
      face.shell(side * (w / 2 + 0.036), y + h / 2, 0.106, 0.079, h, 0.25, ivory)
    face.shell(0, y - 0.052, 0.142, w + 0.24, 0.105, 0.387, ivory)
    face.shell(0, y + h + 0.022, 0.106, w + 0.18, 0.083, 0.25, ivory)
    sashWindow(face, 0, y, w, h, cols, 0.026)
  }
  function wall(
    x: number,
    z: number,
    yaw: number,
    length: number,
    count: number,
    door: boolean,
    outer: boolean,
  ) {
    const f = sections.position(x, z, yaw)
    const pitch = length / count,
      level = 3.95
    // Paired classroom windows with a wider interval at structural piers.
    for (let j = 0; j < 4; j++) {
      const y = level * j
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * pitch - length * 0.5
        if (door && !j && Math.abs(u) < 3.69) {
          f.shell(u, level * 0.5, -0.16, pitch, level, 0.32, terracotta)
          continue
        }
        const nearDoor = door && !j && Math.abs(u) < 5
        const wide = outer && Math.abs(u) < 7
        const pair = nearDoor || (i === count - 1 && count % 2) ? 0 : (i % 2 === 0 ? 1 : -1) * 0.31
        const width = nearDoor ? 1.84 : wide ? 2.8 : 2.33
        const clear = pitch - 2 * Math.abs(pair)
        if (pair)
          f.shell(
            u - Math.sign(pair) * (pitch * 0.5 - Math.abs(pair)),
            y + level * 0.5,
            -0.16,
            2 * Math.abs(pair),
            level,
            0.32,
            terracotta,
          )
        bay(f, u + pair, clear, y, level, width, 0.96, 3.14, wide ? 4 : 3, terracotta)
        if (j && !wide && (i + 2 * j) % 4 === 0) f.ac(u + pair + 0.36, y + 0.49, 0.271)
      }
      if (j) {
        f.shell(0, y - 0.059, 0.054, length + 0.16, 0.132, 0.24, ivory)
        f.detail(0, y - 0.147, 0.04, length, 0.041, 0.156, '#7c6659')
      }
    }
    for (const u of [-1, 1].map((k) => k * (length / 2 - 0.45))) {
      f.shell(u, 7.92, 0.093, 0.083, 15.71, 0.094, '#c1bab0')
      for (let j = 0; j < 8; j++) f.detail(u, 0.53 + j * 1.97, 0.088, 0.119, 0.04, 0.138, '#76695d')
    }
    if (door) {
      // The central tile panel ends just behind the glazed entrance.
      f.glassPane(0, 0.109, 5.86, 3.21, 0.115, true)
      for (let i = -2; i <= 2; i++) {
        f.frameBar(i * 1.465, 1.72, 0.189, 0.105, 3.24, 0.154, aluminium)
        f.detail(i * 1.465 - 0.061, 1.72, 0.149, 0.02, 3.22, 0.066, gasket)
      }
      for (const [y, h] of [
        [0.185, 0.17],
        [1.108, 0.045],
        [2.58, 0.106],
        [3.264, 0.113],
      ]) {
        f.frameBar(0, y, 0.178, 5.93, h, 0.13, aluminium)
      }
      for (const s of [-1, 1]) {
        f.shell(s * (length + 5.91) * 0.25, 0.285, 0.019, (length - 5.91) / 2, 0.57, 0.082, '#716962')
        f.frameBar(s * 0.148, 1.224, 0.368, 0.049, 0.82, 0.048, '#b6a583')
        for (const y of [0.889, 1.559]) f.frameBar(s * 0.148, y, 0.281, 0.057, 0.063, 0.17, '#8f846d')
        f.shell(s * 2.991, 1.681, 0.136, 0.164, 3.33, 0.358, ivory)
        f.frameBar(s * 1.78, 3.283, 1.534, 1.05, 0.053, 0.224, aluminium)
      }
      f.shell(0, 0.071, 0.354, 6.16, 0.131, 0.72, '#a6a098')
      f.detail(0, 0.142, 0.51, 5.99, 0.013, 0.169, '#585859')
    } else f.shell(0, 0.285, 0.019, length, 0.57, 0.082, '#716962')
    f.shell(0, 15.72, 0.103, length + 0.35, 0.218, 0.443, ivory)
    f.shell(0, 15.47, 0.069, length + 0.18, 0.26, 0.236, '#945547')
  }
  function gable(x: number, z: number, yaw: number, shift: number) {
    const f = sections.position(x, z, yaw)
    // The single narrow opening in the gable is perpendicular to the
    // classroom windows. Do not project a second room through the end wall.
    for (let j = 0; j < 4; j++)
      bay(f, shift, 3.68, 3.95 * j, 3.95, 1.72, 1.02, 3.04, 2, terracotta, 'landing')
    for (const s of [-1, 1]) {
      const w = 6 - 1.84 - s * shift
      f.shell(s * (6 - w * 0.5), 7.9, -0.16, w, 15.8, 0.32, terracotta)
    }
    f.shell(0, 0.285, 0.019, 12, 0.57, 0.082, '#716962')
  }
  function low(x: number, z: number, yaw: number, length: number, count: number, curved = false) {
    const f = sections.position(x, z, yaw)
    const pitch = length / count
    for (let i = 0; i < count; i++) {
      const u = pitch * (i + 0.5) - length * 0.5
      bay(f, u, pitch, 0, 4.46, pitch * (curved ? 0.79 : 0.64), 1.1, 3.4, curved ? 5 : 4, base)
      bay(f, u, pitch, 4.46, 3.82, pitch * (curved ? 0.74 : 0.62), 0.78, 2.91, curved ? 5 : 4, terracotta)
    }
    f.shell(0, 0.18, 0.022, length, 0.36, 0.11, '#655e59')
    f.shell(0, 7.93, 0.066, length, 0.126, 0.29, ivory)
  }
  function plinth(x: number, z: number, yaw: number, length: number, n: number) {
    const f = sections.position(x, z, yaw)
    const pitch = length / n
    for (let i = 0; i < n; i++)
      bay(f, (i + 0.5) * pitch - length / 2, pitch, 0, 4.78, pitch * 0.59, 0.99, 3.58, 3, '#a29f9a')
  }
  // B02. Only the upper half of the round parapet projects past
  // the coping. Its lower half must not cross the top-floor windows.
  function crown(m: Model, x: number, y: number, z: number, r: number, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const pt = (u: number, v: number, d: number): XYZ => [x + c * u + s * d, y + v, z - s * u + c * d]
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 20,
        b = ((i + 1) * Math.PI) / 20
      const p = (a: number, d: number) => pt(r * Math.cos(a), r * Math.sin(a), d)
      for (const d of [-0.46, -0.035])
        m.quad('classroom-tile', [pt(0, 0, d), p(a, d), p(b, d), pt(0, 0, d)], '#9b5043')
      m.quad('classroom-tile', [p(a, -0.46), p(b, -0.46), p(b, -0.035), p(a, -0.035)], '#a36259')
    }
  }
  function northGallery(m: Model, x: number, z: number, length: number, height: number) {
    academicGallery(m, maps, sections.position(x, z, Math.PI), x, z, length, height)
  }
  return { wall, gable, low, plinth, crown, inset, northGallery, finish: sections.finish, update: sections.update }
}
