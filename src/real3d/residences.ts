import * as T from 'three'
import type { WindowMirror } from './windowMirror'
import { facadeSections } from './facadeSections'

type Face = 'court' | 'balcony' | 'gable' | 'slot' | 'stair' | 'exit'
const white = '#f3efe5',
  frame = '#e6e6e1',
  spandrel = '#aba9aa',
  seal = '#393c40',
  rose = '#c78577'

// Wall paint on the residence courts (P20, P39) is much finer than the
// brick courses at the library. Keep the grain continuous across panels.
function renderCoat(maps: Record<string, T.Texture>) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.85,
    normalMap: maps.trimNormal,
    normalScale: new T.Vector2(0.21, 0.21),
    envMapIntensity: 0.39,
  })
  mat.customProgramCacheKey = () => 'residence-render'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.renderMap = { value: maps.render }
    shader.vertexShader =
      'varying vec3 exterior;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      exterior=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 axis=abs(normalize(mat3(instanceMatrix)*normal));
      vNormalMapUv=(axis.y>.6?exterior.xz:vec2(axis.x>.6?exterior.z:exterior.x,exterior.y))/2.6;
    `,
      )
    shader.fragmentShader =
      'uniform sampler2D renderMap;varying vec3 exterior;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vNormalMapUv;
      float grain=texture2D(renderMap,p).g;
      float patina=texture2D(renderMap,p*vec2(.53,.175)).g;
      float course=fract(exterior.y/3.26);
      float weep=(1.-smoothstep(.01,.18,1.-course))*(.035+.087*patina);
      float base=mix(.61,1.,smoothstep(0.,1.24,exterior.y));
      diffuseColor.rgb*=(.75+.66*grain+.24*patina)*base*(1.-weep);
    `,
      )
  }
  return mat
}

export function residences(maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const batches = facadeSections(maps, mirror, 'residence', () => renderCoat(maps))
  function position(x: number, z: number, yaw: number, opening?: [number, number, number, number]) {
    const { shell, detail, frameBar, glassPane, ac } = batches.position(x, z, yaw, opening)
    // Each reveal has genuine side, head and sill faces. No backing
    // rectangle behind the sash, even at the furthest viewing distance.
    function window(u: number, y: number, pitch: number, level: number, kind: Face, trim: string) {
      const narrow = kind === 'slot' || kind === 'stair'
      const balcony = kind === 'balcony'
      const door = kind === 'exit'
      const gable = kind === 'gable'
      const width = narrow
        ? pitch * 0.76
        : door
          ? 1.03
          : Math.min(balcony ? 2.49 : 2.28, pitch * (gable ? 0.72 : balcony ? 0.714 : 0.649))
      const sill = door || balcony ? 0.185 : narrow ? 0.98 : gable ? 0.72 : 0.89
      const base = y + sill,
        head = y + (narrow ? 2.53 : 2.735)
      const h = head - base,
        mid = (base + head) / 2
      const half = (pitch - width) / 2
      const depth = balcony ? 0.159 : 0.207
      for (const sign of [-1, 1])
        shell(u + sign * (width + half) * 0.5, y + level * 0.5, -0.145, half, level, 0.29, trim)
      shell(
        u,
        y + sill * 0.5,
        -0.145,
        width,
        sill,
        0.29,
        gable ? '#797985' : kind === 'court' ? spandrel : trim,
      )
      shell(u, (head + y + level) * 0.5, -0.145, width, y + level - head, 0.29, trim)
      if (kind === 'court') {
        for (const sign of [-1, 1])
          shell(u + sign * (pitch - 0.28) * 0.5, y + level * 0.5, 0.047, 0.28, level, 0.095, white)
        shell(u, y + 0.057, 0.046, pitch, 0.114, 0.129, white)
      }
      glassPane(u, base, width, h, -depth)
      const sash = -depth + 0.042
      for (const sign of [-1, 1]) {
        const edge = u + sign * (width / 2 - 0.047)
        frameBar(edge, mid, sash, 0.094, h, 0.12, frame)
        frameBar(u, mid + (sign * (h - 0.084)) / 2, sash, width, 0.086, 0.119, frame)
        detail(edge - sign * 0.054, mid, sash - 0.025, 0.019, h, 0.053, seal)
        detail(u, mid + sign * (h * 0.5 - 0.093), sash - 0.032, width, 0.02, 0.05, seal)
      }
      const rail = head - (narrow ? 0.32 : balcony ? 0.66 : 0.51)
      frameBar(u, rail, sash + 0.018, width, 0.067, 0.09, frame)
      const n = door || narrow ? 1 : gable || balcony ? 2 : 3
      for (let k = 1; k < n; k++) {
        const post = u + width * (k / n - 0.5)
        frameBar(post, mid, sash + 0.011, 0.061, h, 0.093, frame)
        detail(post + 0.04, mid, sash - 0.009, 0.018, h, 0.043, seal)
      }
      if (balcony) {
        // P47 and P48 viewed from the room, two upper lights, a centre
        // stile and solid white lower panels on the pair of opening leaves.
        const latch = u
        for (const side of [-1, 1]) {
          const c = u + side * width * 0.25
          frameBar(c, y + 0.537, sash + 0.007, width * 0.5 - 0.099, 0.654, 0.056, '#d6d6ce')
          frameBar(c, y + 0.88, sash + 0.017, width * 0.5 - 0.064, 0.073, 0.109, frame)
          detail(c, y + 0.83, sash + 0.041, width * 0.5 - 0.111, 0.019, 0.023, '#a4a5a2')
          detail(c, rail - 0.055, sash + 0.033, width * 0.5 - 0.114, 0.015, 0.022, seal)
        }
        detail(latch - 0.064, y + 1.23, sash + 0.112, 0.034, 0.235, 0.043, '#a6a6a0')
        for (const dy of [1.13, 1.33]) detail(latch - 0.064, y + dy, sash + 0.069, 0.036, 0.036, 0.087, seal)
      }
      shell(u, base - 0.045, -0.038, width + 0.13, 0.09, 0.385, '#dcdad0')
      detail(u, base - 0.089, 0.125, width + 0.144, 0.02, 0.029, '#868579')
      if (!balcony && y < 0.1 && !door) {
        const count = Math.ceil(width / 0.145)
        for (let k = 0; k < count; k++)
          detail(u + width * ((k + 0.5) / count - 0.5), mid, 0.017, 0.024, h, 0.028, '#51535a')
        for (const v of [0.21, 0.68, 0.96]) detail(u, base + v * h, 0.024, width, 0.032, 0.051, '#4f5355')
      }
    }

    return { window, ac, shell, detail }
  }
  function wall(
    x: number,
    z: number,
    base: number,
    width: number,
    rows: number,
    cols: number,
    yaw: number,
    kind: Face,
    paint = rose,
    depth = 0,
  ) {
    const local = position(x, z, yaw),
      pitch = width / cols,
      level = 3.26
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5) * pitch - width / 2
      for (let j = 0; j < rows; j++) {
        const y = base + j * level
        const bay = depth > 0 ? position(x, z, yaw, [x + u, y, z + depth, (pitch - 0.39) * 0.5]) : local
        bay.window(u, y, pitch, level, kind, paint)
        if (kind === 'court') {
          local.ac(u - 0.21, y + 0.481, 0.275)
          if ((i + j) % 3 === 1) {
            local.detail(u + 0.28, y + 0.34, 0.271, 0.17, 0.045, 0.048, '#c9bda5')
            local.detail(u + 0.35, y + 0.34, 0.15, 0.046, 0.046, 0.305, '#dcd7c7')
            local.detail(u + 0.35, y + 0.528, 0.022, 0.046, 0.396, 0.045, '#e6ddce')
          }
        }
      }
      if (kind === 'court' && (i % 4 === 0 || i === cols - 1)) {
        const at = u + (i === cols - 1 ? 1 : -1) * (pitch * 0.5 - 0.115)
        const height = rows * level
        local.shell(at, base + height * 0.5, 0.177, 0.083, height, 0.095, '#d1c8ba')
        for (let j = 0; j < rows; j++)
          local.detail(at, base + j * level + 1.21, 0.161, 0.113, 0.065, 0.147, '#57514d')
      }
    }
  }
  function end(
    x: number,
    z: number,
    s: number,
    rows: number,
    body: string,
    lattice: boolean,
    lakeside: boolean,
  ) {
    const h = rows * 3.26,
      yaw = (s * Math.PI) / 2
    const local = position(x, z, yaw)
    const band = (l: number, r: number) =>
      local.shell((-s * (l + r)) / 2, h / 2, -0.146, r - l, h, 0.292, body)
    if (lattice) {
      band(-7, -6.85)
      band(-2.45, 3.66)
      band(6.04, 7)
    } else {
      const offset = lakeside ? 0.32 : 5.75
      if (lakeside) band(-7, offset - 0.81)
      else {
        band(-7, -1.27)
        band(-0.27, offset - 0.81)
        wall(x, z - 0.77, 0, 1, rows, 1, yaw, 'stair', body)
      }
      band(offset + 0.81, 7)
      wall(x, z + offset, 0, 1.62, rows, 1, yaw, 'exit', body)
    }
  }
  // P09: the two outer bays have a continuous white return with smaller
  // square apertures. The attic remains barred, above the top band.
  function lattice(x: number, z: number, width: number, h: number, n: number) {
    const front = position(x, z + 7, 0)
    const pitch = width / n
    for (const side of [-1, 1]) {
      const edge = (side * width) / 2,
        mid = edge - (side * pitch) / 2
      const height = h - 3.26
      front.shell(edge - side * 0.31, h * 0.5, 0.023, 0.83, h, 0.19, '#915c55')
      front.shell(edge - side * 0.75, height * 0.5, 0.165, 0.11, height, 0.149, '#d1c1af')
      for (let row = 0; row < height / 3.26 - 0.1; row++) {
        const y = row * 3.26
        for (const s of [-1, 1])
          front.shell(mid + s * pitch * 0.377, y + 1.63, 0.214, pitch * 0.255, 3.26, 0.18, white)
        front.shell(mid, y + 0.576, 0.214, pitch * 0.5, 1.152, 0.18, white)
        front.shell(mid, y + 3, 0.214, pitch * 0.5, 0.52, 0.18, white)
        front.detail(mid, y + 1.14, 0.327, pitch * 0.515, 0.061, 0.139, '#d1c9b9')
      }
      front.shell(edge - side * 0.38, h * 0.5, 0.224, 0.087, h, 0.092, '#cec3b6')
      for (let j = 0; j < 6; j++)
        front.detail(edge - side * 0.38, j * 3.26 + 1.53, 0.208, 0.139, 0.053, 0.188, seal)
    }
  }
  return { wall, position, end, lattice, finish: batches.finish, update: batches.update }
}
