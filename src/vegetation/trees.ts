import * as T from 'three'
import { type Wind, windGLSL } from './wind'

// Both trunk and foliage sample the same gust at the root. Applying the
// offset in world space keeps rows of differently oriented trees in phase.
const branches = `
${windGLSL}
uniform float uFlutter;
vec3 drift(vec3 p, vec3 base, float phase, float tip) {
  float height=clamp(p.y*.127,0.,1.);
  float angle=dot(base.xz,vec2(.51,-.38));
  vec3 air=gustAt(base.xz);
  float roll=sin(uClock*1.48-angle*.63)+.53*sin(uClock*.86+angle+2.);
  float sway=(.168*roll+.37*(air.x-.24))*height*height;
  float twig=tip*uFlutter*(.54+.6*air.x);
  vec3 tremor=vec3(sin(phase+angle+uClock*(3.9+.27*phase)),
                   cos(phase*3.4+uClock*(4.8+.4*phase)),
                   sin(phase*2.-angle+uClock*4.3));
  return uWind*(vec3(sway,-.26*sway*sway,sway*(air.y-.3))+.048*twig*tremor);
}
`

function sway(cards: boolean) {
  return `
      #include <begin_vertex>
      mat4 trunk=modelMatrix;
      #ifdef USE_INSTANCING
        trunk *= instanceMatrix;
      #endif
      float scaleY=length(trunk[1].xyz);
      vec3 movement=drift(position,trunk[3].xyz,${cards ? 'sprig.x,sprig.y' : '0.,0.'});
      mat3 axes=mat3(trunk);
      vec3 squareScale=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
      transformed += (movement*axes)*scaleY/max(vec3(.0001),squareScale);
  `
}

const treeVaryings = `
varying float vCrownHeight;
varying vec2 vTwig;
varying vec3 vCanopySun;
`

// Use the same cards and alpha-tested map in both modes. Only the normal
// changes when switching from the faceted control to the transferred field.
export function crownMaterial(atlas: T.Texture, wind: Wind, campus = false) {
  const mat = new T.MeshLambertMaterial({
    map: atlas,
    alphaTest: 0.42,
    side: T.DoubleSide,
    alphaToCoverage: false,
  })
  mat.customProgramCacheKey = () => (campus ? 'canopy-campus-1' : 'canopy-studio-1')
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms)
    shader.vertexShader =
      branches +
      treeVaryings +
      `
      uniform float uTransfer;
      attribute vec3 planeNormal;
      attribute vec2 sprig;
    ` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        vec3 objectNormal=normalize(mix(planeNormal,normal,uTransfer));
        vTwig=vec2(sin(sprig.x*11.3),sprig.y);
        vCrownHeight=smoothstep(2.08,7.89,position.y);
        vCanopySun=mat3(viewMatrix)*uSun;
      `,
        )
        .replace('#include <begin_vertex>', sway(true))
    shader.fragmentShader =
      treeVaryings +
      `
      uniform float uTone,uTransmission;
    ` +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal*=faceDirection;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 eye=normalize(vViewPosition);
        float nl=dot(normal,vCanopySun);
        float light=clamp(.49*nl+.382+.181*(vCrownHeight-.51)+.078*vTwig.x+.052*(vTwig.y-.5),0.,1.);
        float middle=smoothstep(.216,.406,light), high=smoothstep(.576,.732,light);
        vec3 cold=vec3(.006,.142,.079), mint=vec3(.044,.516,.13), lemon=vec3(.33,.803,.136);
        vec3 wash=mix(cold,mint,middle);
        wash=mix(wash,lemon,high*.85+.15*light);
        wash=mix(wash,vec3(.734,.985,.194),.667*smoothstep(.807,1.02,light));
        wash*=.77+.36*vCrownHeight;
        vec3 plain=vec3(.126,.596,.205)*(.23+.98*clamp(.12+nl,0.,1.));
        vec3 tint=mix(plain,wash,uTone);
        // Thin leaves on the far side of the sun still transmit warm light.
        float back=pow(max(0.,dot(-eye,vCanopySun)),2.);
        float rim=pow(1.-abs(clamp(dot(normal,eye),-1.,1.)),1.49);
        tint+=uTransmission*vec3(.98,.72,.094)*(.81*back+.014)*(rim+.052)*(.32+.68*vCrownHeight)*smoothstep(-.97,.06,-nl);
        float pattern=min(1.,sampledDiffuseColor.g/max(.35,sampledDiffuseColor.a));
        tint*=.025+1.07*pattern+.097*vTwig.x+.104*vTwig.y;
        #ifdef USE_COLOR
          ${
            campus
              ? `
            vec3 original=vColor.rgb;
            float red=1.-smoothstep(-.03,.069,original.g-original.r);
            vec3 autumn=original*mix(vec3(.34,.385,.526),vec3(1.29,1.32,1.095),light);
            vec3 green=tint*vec3(.665,.568,.602)+original*vec3(.227,.155,.094)*(.32+light);
            green+=vec3(.019,.013,.023)*(.7+light);
            tint=mix(green,autumn*(.49+.65*pattern),red);
          `
              : 'tint*=vColor.rgb;'
          }
        #endif
        outgoingLight=tint;
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}

// The shadow pass must use the same vertex displacement as the colour pass.
export function swayDepth(wind: Wind, atlas?: T.Texture) {
  const mat = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
    map: atlas ?? null,
    alphaTest: atlas ? 0.37 : 0,
  })
  mat.customProgramCacheKey = () => (atlas ? 'twig-depth' : 'bark-depth')
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms)
    shader.vertexShader =
      branches +
      (atlas ? 'attribute vec2 sprig;\n' : '') +
      shader.vertexShader.replace('#include <begin_vertex>', sway(!!atlas))
  }
  return mat
}

export function branchMotion(mat: T.MeshLambertMaterial, wind: Wind) {
  const patch = mat.onBeforeCompile,
    cache = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => cache + ':branch-sway'
  mat.onBeforeCompile = (shader, renderer) => {
    patch.call(mat, shader, renderer)
    Object.assign(shader.uniforms, wind.uniforms)
    shader.vertexShader = branches + shader.vertexShader.replace('#include <begin_vertex>', sway(false))
  }
}

// Tapered rings carried along each branch give the trunk a continuous curve
// and a flared foot instead of intersecting upright cylinders.
export function bark() {
  const V = T.Vector3,
    pos: number[] = [],
    colors: number[] = [],
    inds: number[] = []
  type Knot = [number, number, number, number]
  function limb(knots: Knot[], n: number) {
    const nodes = knots.map(([x, y, z]) => new V(x, y, z))
    const side = new V(1, 0, 0),
      cross = new V()
    for (let j = 0; j < nodes.length; j++) {
      const axis = nodes[Math.min(nodes.length - 1, j + 1)]
        .clone()
        .sub(nodes[Math.max(0, j - 1)])
        .normalize()
      cross.crossVectors(axis, side).normalize()
      side.crossVectors(cross, axis)
      const start = pos.length / 3
      for (let i = 0; i < n; i++) {
        const phase = (i / n) * Math.PI * 2
        const r = knots[j][3] * (1 + 0.064 * Math.cos(phase * 5 - 0.24 * j))
        const point = nodes[j]
          .clone()
          .addScaledVector(side, r * Math.cos(phase))
          .addScaledVector(cross, r * Math.sin(phase))
        pos.push(...point.toArray())
        const color = new T.Color('#834226').lerp(
          new T.Color('#3d2432'),
          T.MathUtils.smoothstep(point.y, 1, 4),
        )
        color.multiplyScalar(0.93 + 0.136 * Math.cos(phase * 9) + 0.071 * Math.sin(phase * 3 + j * 0.66))
        colors.push(color.r, color.g, color.b)
        if (j) {
          const a = start + i,
            b = start + ((i + 1) % n)
          inds.push(a - n, b - n, b, a - n, b, a)
        }
      }
    }
  }
  limb(
    [
      [0, -0.17, 0, 0.636],
      [0.01, 0.29, -0.02, 0.435],
      [0.063, 0.71, -0.014, 0.366],
      [-0.046, 1.74, 0.02, 0.298],
      [-0.072, 2.49, 0.05, 0.272],
      [0.151, 3.14, 0.018, 0.222],
      [0.095, 4.21, 0.065, 0.16],
      [0.48, 5.71, -0.24, 0.051],
      [0.7, 6.68, -0.32, 0.008],
    ],
    19,
  )
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      x = Math.sin(a),
      z = Math.cos(a)
    limb(
      [
        [x * 0.99, -0.085, z * 0.99, 0.07],
        [x * 0.55, 0.039, z * 0.55, 0.149],
        [x * 0.29, 0.19, z * 0.29, 0.235],
        [0.01, 0.61, 0, 0.184],
      ],
      8,
    )
    limb(
      [
        [0, 2.02 + i * 0.19, 0, 0.18],
        [0.45 * x, 2.72 + i * 0.24, 0.37 * z, 0.13],
        [1.26 * x, 3.44 + i * 0.18, 0.93 * z, 0.066],
        [1.71 * x, 4.31 + i * 0.22, 1.13 * z, 0.018],
      ],
      9,
    )
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(inds)
  g.computeVertexNormals()
  return g
}
