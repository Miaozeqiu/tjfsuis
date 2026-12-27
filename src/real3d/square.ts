import * as T from 'three'
import type { Model, XYZ } from '../binhai3d/model'
import { squareLevel } from '../binhai3d/roads'

const rowX = 27.7,
  first = 41.6,
  gap = 3.1,
  count = 7,
  leg = 1.414

// One continuous piece of cloth per face. Share normals along the tension
// curve, split only at the four sewn ribs and the hanging hem.
function canvasRoof() {
  const p: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    indices: number[] = []
  const n = 16,
    span = 1.49
  for (let face = 0; face < 4; face++) {
    const c = Math.cos((face * Math.PI) / 2),
      s = Math.sin((face * Math.PI) / 2)
    function vertex(u: number, t: number, hem = 0) {
      const a = span * u
      const d = span * t
      const fold = t * t - u * u
      const ripple = Math.sin(31 * u + face) * 0.008 * fold * t
      const y = 2.36 + 0.87 * (1 - t) ** 1.44 - 0.057 * fold - 0.07 * t * (1 - t) + ripple
      p.push(a * c + d * s, y - hem * (0.29 + 0.019 * fold), d * c - a * s)
      uv.push(a, 1.74 * t + 0.29 * hem)
      const shade = (0.91 + 0.09 * Math.abs(c)) * (hem ? 0.82 : 1) * (t === Math.abs(u) ? 0.89 : 1)
      rgb.push(shade, shade, shade)
    }
    let last = p.length / 3
    vertex(0, 0)
    for (let i = 1; i <= n; i++) {
      const start = p.length / 3
      for (let j = 0; j <= i; j++) vertex((2 * j - i) / n, i / n)
      for (let j = 0; j < i; j++) {
        indices.push(last + j, start + j, start + j + 1)
        if (j < i - 1) indices.push(last + j, start + j + 1, last + j + 1)
      }
      last = start
    }
    for (const h of [0, 1]) {
      const start = p.length / 3
      for (let j = 0; j <= n; j++) vertex((2 * j - n) / n, 1, h)
      if (h)
        for (let j = 0; j < n; j++)
          indices.push(last + j, start + j, start + j + 1, last + j, start + j + 1, last + j + 1)
      last = start
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function shelters(m: Model) {
  const sites: XYZ[] = [
    [16.9, 0.032, 12.2],
    [19.96, 0.032, 12.2],
  ]
  for (const s of [-1, 1])
    for (let i = 0; i < count; i++) sites.push([s * rowX, squareLevel, first + i * gap])
  const fabric = new T.MeshStandardMaterial({
    color: '#245294',
    roughness: 0.92,
    side: T.DoubleSide,
    vertexColors: true,
    envMapIntensity: 0.28,
  })
  // UVs are in metres. Fade the woven threads before they become sub-pixel.
  fabric.customProgramCacheKey = () => 'blue-twill'
  fabric.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 clothUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n clothUV=uv;')
    shader.fragmentShader =
      'varying vec2 clothUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float widthM=max(.0001,length(fwidth(clothUV)));
      float edge=min(abs(clothUV.y-1.74),2.03-clothUV.y);
      float rib=abs(abs(clothUV.x)-1.49*min(1.,clothUV.y/1.74));
      float seam=1.-smoothstep(.006,.014+.54*widthM,min(edge,rib));
      vec2 weave=sin(1256.64*clothUV);
      float tension=clothUV.x/(.22+min(1.74,clothUV.y));
      float fold=sin(47.*tension+1.9*clothUV.y)+.5*sin(81.*tension+3.2*clothUV.y);
      float turn=smoothstep(1.735,1.745,clothUV.y);
      diffuseColor.rgb*=1.-.28*seam/(1.+widthM*32.)+
        .068*weave.x*weave.y*(1.-smoothstep(.001,.005,widthM))+
        (.039+.057*turn)*fold*smoothstep(.12,.8,clothUV.y)*(1.-smoothstep(.02,.10,widthM));
    `,
      )
  }
  fabric.shadowSide = T.DoubleSide
  const roofs = new T.InstancedMesh(canvasRoof(), fabric, sites.length)
  roofs.name = 'square-canvas'
  roofs.castShadow = roofs.receiveShadow = true
  sites.forEach(([x, base, z], i) => {
    roofs.setMatrixAt(i, new T.Matrix4().makeTranslation(x, base, z))
    for (const s of [-1, 1]) {
      m.box(x + s * leg, base + 2.21, z, 0.04, 0.045, 2 * leg, '#868a88')
      m.box(x, base + 2.21, z + s * leg, 2 * leg, 0.045, 0.04, '#868a88')
      for (const t of [-1, 1]) {
        const a = x + s * leg,
          b = z + t * leg
        m.box(a, base + 1.16, b, 0.044, 2.32, 0.044, '#c3c6c4')
        m.box(a, base + 0.056, b, 0.188, 0.112, 0.19, '#5b6061')
        m.obstacles.push({ x: a, z: b, w: 0.13, d: 0.13, h: 2.3 })
      }
    }
  })
  m.scene.add(roofs)
}

// Open-sided roofs are absent from the skyline volume. Estimate the lost
// sky over the stone separately from the directional sun. The small feet
// are below the shadow texel footprint at grazing angles.
export function squareShade(mat: T.MeshStandardMaterial) {
  const prior = mat.onBeforeCompile
  const key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + '-square'
  mat.onBeforeCompile = (shader, r) => {
    prior.call(mat, shader, r)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `
      #include <aomap_fragment>
      vec2 sq=vec2(abs(photoCoord.x),photoCoord.z);
      if(sq.x>21.){
        float strip=abs(sq.x-${rowX});
        float row=clamp(floor((sq.y-${first})/${gap}+.5),0.,${count - 1}.);
        float along=abs(sq.y-(${first}+row*${gap}));
        float tents=(1.-smoothstep(.55,4.85,strip))*(1.-smoothstep(.1,4.21,along));
        float arbor=(1.-smoothstep(.35,5.7,abs(sq.x-31.25)))*(1.-smoothstep(18.,22.8,abs(sq.y-61.)));
        vec2 foot=abs(vec2(strip,along)-${leg})-vec2(.094,.095);
        float pedestal=length(max(foot,0.));
        float post=42.+4.22*clamp(floor((sq.y-42.)/4.22+.5),0.,9.);
        float column=length(max(abs(vec2(abs(sq.x-31.25)-1.41,sq.y-post))-.16,0.));
        float contact=max(.73*exp(-pedestal*11.),.72*exp(-column*6.5));
        float shade=(1.-.52*tents)*(1.-.57*arbor);
        #ifdef CAMPUS_SURFACE_ATLAS
          // Canvas and pergolas already occlude rays in the static bake.
          shade=mix(shade,1.,surfaceLight.a);
        #endif
        reflectedLight.indirectDiffuse*=shade;
        reflectedLight.indirectSpecular*=shade*shade;
        reflectedLight.directDiffuse*=1.-contact;
        reflectedLight.indirectDiffuse*=1.-contact;
        reflectedLight.directSpecular*=1.-contact;
        reflectedLight.indirectSpecular*=1.-contact;
      }
    `,
    )
  }
}
