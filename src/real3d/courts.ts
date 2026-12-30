import * as T from 'three'
import type { Model } from '../binhai3d/model'
import { sports } from '../campus/sports'
import { indoor, type GymMaps } from './gymLight'
import atlas from './atlas.json'

// Spacing constrained by the high window centre and the three visible
// doubles sidelines in P24. Keep furniture, nets and paint in one frame.
const mid = 76.39,
  pitch = 17
export const centres = [mid - pitch, mid, mid + pitch]
export const dividers = [mid - pitch / 2, mid + pitch / 2]
const markings = `
  // Distance to the outer doubles lines, service boxes and centre marks in metres.
  float rectangle(vec2 v){return max(v.x,v.y);}
  float stripe(float d,float thickness){
    float aa=max(.0002,fwidth(d)*.55);
    return clamp((d+thickness+aa)/(aa*2.),0.,1.)-clamp((d-thickness+aa)/(aa*2.),0.,1.);
  }
  float playLines(vec2 d,bool volley){
    vec2 a=abs(d);
    if(volley){
      float court=rectangle(a-vec2(4.5,9.));
      return max(stripe(court,.029),stripe(min(a.y,abs(a.y-3.)),.026)*step(a.x,4.5));
    }
    float line=stripe(rectangle(a-vec2(5.485,11.885)),.027);
    line=max(line,stripe(a.x-4.115,.025)*step(a.y,11.885));
    line=max(line,stripe(a.y-6.4,.025)*step(a.x,4.115));
    line=max(line,stripe(d.x,.025)*step(a.y,6.4));
    line=max(line,stripe(d.x,.028)*step(abs(a.y-11.83),.064));
    return max(line,stripe(a.y-11.885,.042)*step(a.x,5.485));
  }
`
export function courtSurface(
  scene: T.Object3D,
  maps: GymMaps,
  kind: 'tennis' | 'volleyball' | 'inside',
  light?: T.Data3DTexture,
) {
  const hall = kind === 'inside',
    volley = kind === 'volleyball'
  const q = hall ? { x: 42, z: -149, w: pitch, h: 46, cols: 3, rows: 1 } : sports[kind]
  const w = q.cols * q.w,
    d = q.rows * q.h
  const mat = light
    ? indoor(light, maps, true)
    : new T.MeshPhysicalMaterial({ roughness: 0.9, specularIntensity: 0.13, envMapIntensity: 0.3 })
  const apply = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'acrylic-' + kind
  mat.onBeforeCompile = (sh, r) => {
    apply.call(mat, sh, r)
    sh.uniforms.acrylic = { value: maps.road }
    sh.uniforms.acrylicNormal = { value: maps.roadNormal }
    sh.uniforms.acrylicPhoto = { value: maps.facades }
    const [x, y, pw, ph] = atlas.tennisFloor
    sh.fragmentShader =
      'uniform sampler2D acrylic,acrylicNormal,acrylicPhoto;\n' +
      markings +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=(cameraPosition-vViewPosition*mat3(viewMatrix)).xz;
      vec2 local=mod(p-vec2(${q.x}.,${q.z}.),vec2(${q.w}.,${q.h}.))-vec2(${q.w / 2},${q.h / 2});
      ${hall ? `local.x=p.x-${mid}-clamp(floor((p.x-${mid})/${pitch}.+.5),-1.,1.)*${pitch}.;` : ''}
      float lines=playLines(local,${volley});
      float coarse=texture2D(acrylic,p/6.5).r;
      float grains=texture2D(acrylic,p/1.08).g;
      float wear=texture2D(acrylic,p/23.).g;
      float used=(1.-smoothstep(.15,2.9,abs(abs(local.y)-11.6)))*(1.-smoothstep(2.,5.,abs(local.x)));
      float field=rectangle(abs(local)-${hall ? 'vec2(5.51,11.92)' : volley ? 'vec2(4.52,9.02)' : 'vec2(6.7,13.9)'});
      float colorEdge=1.-smoothstep(-.013,.013,field);
      vec3 base=${
        hall
          ? `
        mix(vec3(.282,.132,.083),vec3(.21,.243,.085),colorEdge);
        vec2 tile=abs(fract(local/vec2(15.,11.))*2.-1.);
        vec2 patchAt=vec2(${x}.,${y}.)+vec2(${pw}.,${ph}.)*tile;
        vec3 tint=textureLod(acrylicPhoto,vec2(patchAt.x/1536.,1.-patchAt.y/1024.),1.).rgb;
        base=mix(base,tint*1.46,.61*colorEdge);
        float shadowNet=1.-smoothstep(.03,.61,abs(local.y));
        float dividerAt=abs(p.x-${mid})-${pitch / 2};
        float dividerShade=1.-smoothstep(.02,.72,abs(dividerAt));
        base*=1.-.24*shadowNet*step(abs(local.x),6.6)-.36*dividerShade*step(abs(local.y),19.);
        vec2 seat=abs(vec2(abs(p.x+.77-${mid})-${pitch / 2},abs(local.y)-1.9));
        base*=1.-.63*(1.-smoothstep(.12,1.1,length(max(seat-vec2(.4,1.3),vec2(0.)))));
      `
          : volley
            ? 'mix(vec3(.37,.087,.056),vec3(.265,.326,.142),colorEdge);'
            : 'mix(vec3(.113,.233,.122),vec3(.009,.093,.224),colorEdge);'
      }
      float flecks=clamp(.59+1.54*coarse+1.77*grains+1.84*wear,.49,1.39);
      ${hall ? 'flecks=mix(.99,flecks,.16);' : ''}
      diffuseColor.rgb=mix(base*(1.+(.16+wear)*used),vec3(.89,.88,.76),lines)*flecks;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec2 grainNormal=texture2D(acrylicNormal,p/1.08).xy-.5;
      normal=normalize(normal+mat3(viewMatrix)*vec3(grainNormal.x,0.,grainNormal.y)*.29);
      // Faded acrylic still has a granular finish at the baselines.
      roughnessFactor=clamp(.9-.038*used+.14*(grains-.13)-.02*lines,.815,.97);
    `,
        )
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(hall ? 66 : w, d).rotateX(-Math.PI / 2), mat)
  mesh.name = kind + '-court'
  mesh.position.set(hall ? 75 : q.x + w / 2, hall ? 0.11 : 0.035, q.z + d / 2)
  mesh.receiveShadow = true
  scene.add(mesh)
}

// Use a continuous woven screen with filtered subpixel coverage. One shared
// draw per group replaces hundreds of thick horizontal and vertical boxes.
export function screens(group: T.Object3D, id: string) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  function fabric(
    x: number,
    z: number,
    span: number,
    base: number,
    h: number,
    sag: number,
    alongX = true,
    fence = false,
  ) {
    const n = sag ? 20 : 1
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        u = span * (t - 0.5),
        fall = 4 * sag * t * (1 - t)
      const k = pos.length / 3
      for (const v of [0, h]) {
        pos.push(x + (alongX ? u : 0), base + v - fall * (v / h), z + (alongX ? 0 : u))
        const step = fence ? 0.061 : 0.044
        uv.push((u + (fence ? v : 0)) / step, (v - (fence ? u : 0)) / step)
        colors.push(...(fence ? [0.024, 0.109, 0.087] : [0.009, 0.013, 0.014]))
      }
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    const mat = new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    })
    Object.assign(mat, { defines: { USE_UV: '' } })
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       vec2 pixel=fwidth(vUv);
       vec2 gap=abs(fract(vUv)-.5);
       vec2 cord=clamp((gap+.034+pixel*.5)/max(pixel,vec2(.001)),0.,1.)-
                 clamp((gap-.034+pixel*.5)/max(pixel,vec2(.001)),0.,1.);
       cord=mix(cord,vec2(.068),smoothstep(.15,.57,pixel));
       diffuseColor.a=1.-(1.-cord.x)*(1.-cord.y);
      `,
      )
    }
    const mesh = new T.Mesh(geo, mat)
    mesh.name = id + '-weave'
    group.add(mesh)
  }
  return { fabric, finish }
}
export type Fabric = ReturnType<typeof screens>['fabric']
export function net(m: Model, fabric: Fabric, x: number, z: number, w: number, h: number, base = 0) {
  const sag = h > 2 ? 0.04 : 0.156,
    height = h > 2 ? 1 : 0.97
  fabric(x, z, w, base + h - height, height, sag)
  for (const s of [-1, 1]) {
    m.box(x + (s * w) / 2, base + h / 2, z, 0.088, h + 0.14, 0.088, '#234241')
    m.box(x + (s * w) / 2, base + 0.05, z, 0.19, 0.1, 0.19, '#343536')
  }
  for (let i = 0; i < 16; i++) {
    const u = (i + 0.5) / 16 - 0.5
    m.box(
      x + w * u,
      base + h - sag * (1 - 4 * u * u),
      z,
      w / 16 + 0.003,
      0.056,
      0.026,
      '#e3dfd1',
      0,
      Math.atan((8 * sag * u) / w),
    )
  }
  m.box(x, base + h - height, z, w, 0.031, 0.021, '#2c2925')
  m.obstacles.push({ x, z, w, d: 0.11, h })
}
