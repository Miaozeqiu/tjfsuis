import * as T from 'three'
import { basin, shadeAt } from '../campus/boyu'
import type { Model, XYZ } from '../binhai3d/model'

// P16. Segment the coping with radial joints, keeping the outer tread
// concentric all the way round. Vertical levels include the high water line.
export function stonePool(m: Model) {
  const { x, z, r } = basin
  const tau = 2 * Math.PI
  function course(
    cx: number,
    cz: number,
    inner: number,
    outer: number,
    y: number,
    top: number,
    color: string,
    n: number,
    skip = (_i: number) => false,
  ) {
    for (let i = 0; i < n; i++) {
      if (skip(i)) continue
      const seam = outer > 1 ? 0.003 / outer : 0
      const a = (tau * i) / n + seam,
        b = (tau * (i + 1)) / n - seam
      const p = (angle: number, radius: number, h: number): XYZ => [
        cx + Math.sin(angle) * radius,
        h,
        cz + Math.cos(angle) * radius,
      ]
      const edge = Math.min(0.018, (outer - inner) * 0.065)
      const profile = [
        [inner, y],
        [inner, top - edge],
        [inner + edge, top],
        [outer - edge, top],
        [outer, top - edge],
        [outer, y],
      ]
      for (let j = 1; j < profile.length; j++) {
        const [s, u] = profile[j - 1],
          [t, v] = profile[j]
        m.quad('pool-stone', [p(a, s, u), p(b, s, u), p(b, t, v), p(a, t, v)], color)
      }
      if (skip((i + 1) % n) || skip((i + n - 1) % n)) {
        for (const angle of [a, b])
          m.quad(
            'pool-stone',
            [
              p(angle, inner, y),
              p(angle, inner, top - edge),
              p(angle, outer, top - edge),
              p(angle, outer, y),
            ],
            color,
          )
      }
    }
  }
  course(x, z, r - 0.042, r + 0.47, -0.065, 0.263, '#766f67', 96)
  course(x, z, r - 0.076, r + 0.52, 0.255, 0.373, '#beb3a0', 96)
  course(x, z, r + 0.52, r + 0.91, 0.009, 0.062, '#807c73', 96)
  const ends = (i: number) => (i + 4) % 24 < 8
  course(x, z, 10.13, 10.49, 0, 0.384, '#887e72', 96, ends)
  course(x, z, 10.06, 10.57, 0.384, 0.48, '#b7afa3', 96, ends)

  // Smooth, spaced arcs traced from the pool photograph. Keep clear of
  // the rim and avoid intersecting stone caps where two paths converge.
  const placed: { u: number; v: number }[] = []
  function arc(a: number, b: number, pathRadius: number, start: number, end: number, n: number) {
    for (let i = 0; i <= n; i++) {
      const t = start + ((end - start) * i) / n
      const u = a + pathRadius * Math.sin(t),
        v = b + pathRadius * Math.cos(t)
      if (Math.hypot(u, v) > r - 0.43 || placed.some((p) => Math.hypot(u - p.u, v - p.v) < 0.69)) continue
      placed.push({ u, v })
      const radius = 0.305 + 0.014 * Math.cos(37 * i)
      course(x + u, z + v, 0.003, radius, -0.056, 0.183, '#615953', 16)
      course(x + u, z + v, 0, radius + 0.027, 0.176, 0.249, '#a59987', 16)
    }
  }
  arc(1.34, 2.46, 3.73, -0.58, 4.33, 22)
  arc(1.34, 2.46, 2.05, -0.22, 4.31, 11)
  arc(-5.06, -5, 5.19, -0.59, 1.73, 11)

  for (let i = 0; i <= 60; i += 6) {
    for (const v of [-1.58, 1.58]) {
      const p = shadeAt(i, v)
      const block = (y: number, w: number, h: number, d: number, c: string) =>
        m.box(p.x, y, p.z, w, h, d, c, -p.a)
      block(0.108, 0.712, 0.216, 0.708, '#706861')
      block(0.999, 0.652, 0.094, 0.647, '#a49588')
      block(1.062, 0.486, 0.05, 0.482, '#cec0af')
      block(3.288, 0.527, 0.099, 0.51, '#b0a08f')
      block(3.188, 0.433, 0.116, 0.448, '#ad9b8b')
    }
    if (i === 12 || i === 42 || i === 36) continue
    const p = shadeAt(i + 3, 1.58)
    m.box(p.x, 0.206, p.z, 3.46, 0.412, 0.461, '#8d8074', -p.a)
    m.box(p.x, 0.445, p.z, 3.51, 0.078, 0.532, '#cabeb0', -p.a)
    m.finishMaps?.hedge?.(p.x, p.z, 3.37, 0.37, 0.47, -p.a, false, 0.45)
  }
}

export function gardenFinish(maps: Record<string, T.Texture>, pergola: boolean) {
  const mat = new T.MeshStandardMaterial({
    side: pergola ? T.FrontSide : T.DoubleSide,
    vertexColors: !pergola,
    roughness: 0.81,
    envMapIntensity: 0.48,
  })
  mat.customProgramCacheKey = () => (pergola ? 'boyu-oak' : 'boyu-stone')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.cutStone = { value: maps.render }
    shader.uniforms.vein = { value: maps.bark }
    shader.uniforms.grainNormal = { value: maps.trimNormal }
    const common = 'varying vec3 garden,board;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   garden=position;
   board=position;
   #ifdef USE_INSTANCING
    garden=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 scaleM=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 boardM=position*scaleM;
    board=scaleM.x>scaleM.z?boardM.zyx:boardM;
    board.z+=instanceMatrix[3].x*.348;
   #endif
  `,
      )
    shader.fragmentShader =
      common +
      'uniform sampler2D cutStone,vein,grainNormal;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 coords=vec2(garden.x+.524*garden.z,garden.y+.824*garden.z);
    float grain=texture2D(cutStone,coords/.74).r;
    float stain=texture2D(cutStone,coords/2.28).g;
    float wet=1.-smoothstep(.047,.156+.12*stain,garden.y);
    float wood=step(.079,diffuseColor.r-diffuseColor.g)*step(diffuseColor.g,.15);
    vec2 rings=vec2(board.x+board.y+.007*sin(board.z*3.5),board.z);
    float fibre=texture2D(vein,rings*vec2(2.54,.157)).g;
    diffuseColor.rgb*=mix(.67+.96*grain+.64*stain,.71+2.87*fibre+grain,wood)*(1.-.46*wet);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec2 slope=texture2D(grainNormal,coords/.74).xy*2.-1.;
    normal=normalize(normal+vec3(slope*.28,0.));
    roughnessFactor=clamp(.75+grain*.24-.38*wet-.16*wood,.24,.95);
   `,
        )
  }
  return mat
}
