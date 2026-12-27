import * as T from 'three'
import { type Wind, randomSource } from './wind'
import { grassWindGLSL } from './grassWind'
import { distantMaterial } from './distance'

// The distant field uses the same gust volume and root coordinates as
// the strands. It stays in register when the geometry tapers away.
export const turfGLSL =
  grassWindGLSL +
  `
vec3 turf(vec2 xz,float distanceToEye,float range) {
  float farField=smoothstep(.17,.92,distanceToEye/range);
  Meadow m=grassAt(xz);
  float wave=m.crest;
  vec2 d=vec2(cos(m.lay),sin(m.lay));
  // Two scales of short strokes along the lie of the turf. At a grazing
  // angle a single screen pixel covers many metres along the view ray.
  // Limit the mip level so the perpendicular detail survives on hillsides.
  vec2 q=mat2(.927,.375,-.375,.927)*(xz+(.083*wave+.091*m.growth)*d);
  float mip=clamp(.36+log2(max(1.,distanceToEye*.067)),.36,2.3);
  vec4 broad=textureLod(uFlowMap,q*vec2(.086,.252),mip);
  vec4 fine=textureLod(uFlowMap,(q+.038*d)*vec2(.346,.95),mip+.49);
  float strokes=(broad.w-.5)*.48+(broad.r-.5)*.24+(fine.g-.5)*.41+(fine.w-.5)*.49;
  strokes+=.076*smoothstep(.57,.71,fine.g);
  vec3 carpet=meadowTint(wave);
  return carpet*(.847+.18*farField+strokes*(.37+.49*farField));
}
`

const { sin, cos } = Math
export function terrain(x: number, z: number) {
  const d = Math.sqrt(x * x + z * z)
  const low =
    0.28 * sin(0.49 * x + 0.23 * z) + 0.23 * cos(0.51 * z - 0.13 * x) + 0.16 * sin(0.59 * x - 0.31 * z)
  const hills =
    0.66 +
    0.88 * sin(0.187 * x + 0.12 * z) +
    1.31 * cos(0.243 * z - 0.031 * x) +
    0.37 * cos(0.34 * x - 0.23 * z)
  return low * T.MathUtils.smoothstep(d, 1, 4) + hills * T.MathUtils.smoothstep(d, 4.5, 18)
}

export function hillside(group: T.Group, wind: Wind, trees: T.Texture, compact: boolean) {
  const geometry = new T.PlaneGeometry(126, 126, 336, 336).rotateX(-Math.PI / 2)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, terrain(p.getX(i), p.getZ(i)))
  geometry.computeVertexNormals()
  const mat = new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms)
    shader.vertexShader =
      'varying vec2 meadowXZ;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmeadowXZ=position.xz;')
    shader.fragmentShader =
      'varying vec2 meadowXZ;\n' +
      turfGLSL +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 pasture=turf(meadowXZ,length(vViewPosition),${compact ? '26.' : '33.'});
      float ring=smoothstep(23.,61.,length(meadowXZ));
      vec3 lit=clamp(outgoingLight,vec3(.19),vec3(1.4));
      outgoingLight=mix(pasture*lit,vec3(.077,.266,.166)*lit,ring);
      #include <opaque_fragment>
    `,
      )
  }
  const ground = new T.Mesh(geometry, mat)
  ground.receiveShadow = true
  group.add(ground)
  const random = randomSource(917)
  // The light, blue-green ridges form a wraparound horizon, visible in any orbit.
  for (let j = 0; j < 3; j++) {
    const radius = 50 + j * 16
    const ridge = new T.CylinderGeometry(radius, radius + 5, 1, 240, 1, true)
    const positions = ridge.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const a = Math.atan2(positions.getZ(i), positions.getX(i))
      const y =
        1.9 +
        j * 3.4 +
        2.6 * sin(4 * a + 0.68 + j * 1.47) +
        1.67 * cos(a * 7 - j) +
        0.75 * sin(16 * a - 0.5) +
        0.27 * sin(29 * a)
      positions.setY(i, positions.getY(i) > 0 ? y : -12)
    }
    const slope = new T.Mesh(
      ridge,
      new T.MeshBasicMaterial({ side: T.BackSide, color: ['#498956', '#338984', '#489093'][j] }),
    )
    group.add(slope)
  }
  const grove = new T.InstancedMesh(new T.PlaneGeometry(1, 1), distantMaterial(trees), 144)
  let filled = 0
  const matrix = new T.Matrix4()
  for (let j = 0; j < 23; j++) {
    const a = 2.4 * j - 0.45
    const count = 2 + Math.floor(random() * 5)
    for (let k = 0; k < count; k++) {
      const phase = a + 0.065 * k
      const r = 29 + random() * 15,
        x = r * cos(phase),
        z = r * sin(phase)
      const h = 2 + random() * 4.87
      matrix.makeScale(h * (0.73 + 0.43 * random()), h, 1).setPosition(x, terrain(x, z) + h * 0.438 - 0.09, z)
      grove.setMatrixAt(filled, matrix)
      grove.setColorAt(
        filled++,
        new T.Color().setRGB(0.55 + 0.45 * random(), 0.64 + 0.29 * random(), 0.75 + 0.43 * random()),
      )
    }
  }
  grove.count = filled
  grove.name = 'horizon-trees'
  group.add(grove)
}

export function horizon() {
  const sky = new T.Mesh(
    new T.SphereGeometry(132, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { uNight: { value: 0 } },
      vertexShader: `
      varying vec3 vRay;
      void main(){
        vRay=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float uNight;
      varying vec3 vRay;
      float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float noise(vec2 x){
        vec2 p=floor(x),f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+vec2(1)),f.x),f.y);
      }
      vec3 day(vec3 d){
        float altitude=max(0.,d.y);
        vec3 sky=mix(vec3(.73,.95,.98),vec3(.012,.303,.854),1.-exp(-altitude*5.1));
        vec2 q=d.xz/max(.055,altitude+.052);
        vec2 r=q*vec2(1.21,.93)+vec2(1.1,.0);
        float n=noise(r)*.55+noise(r*2.33)*.24+noise(r*5.2)*.125+noise(r*11.1)*.055+noise(r*23.6)*.03;
        n+=.017*sin(8.*r.x+7.*r.y);
        float mask=smoothstep(.58,.64,n)*smoothstep(.031,.14,altitude)*(1.-smoothstep(.25,.57,altitude));
        float core=smoothstep(.535,.683,n+.084*sin(q.y*2.64));
        sky=mix(sky,mix(vec3(.573,.822,.933),vec3(1.,.975,.86),core),mask*.88);
        return sky;
      }
      vec3 night(vec3 d){
        float a=atan(d.x,-d.z);
        vec3 low=vec3(.028,.011,.071),high=vec3(.003,.004,.045);
        vec3 sky=mix(low,high,smoothstep(-.58,.02,d.y+.05*sin(5.*a)));
        sky+=vec3(.011,.016,.074)*exp(-pow(abs(d.y+.164)*4.85,2.));
        sky+=vec3(.055,.015,.018)*exp(-pow(abs(d.y+.32+.028*sin(3.5*a))*10.,2.));
        sky*=1.-.81*smoothstep(.37,.89,-d.y);
        vec2 s=vec2(a*23.,d.y*23.);
        float seed=hash(floor(s));
        float radius=length(fract(s)-.22-.59*vec2(seed,hash(floor(s)+.45)));
        float stars=(1.-smoothstep(.009,.018+.028*seed,radius))*step(.845,seed);
        sky+=vec3(1.,.87,.59)*stars*(.22+seed*.52);
        return sky;
      }
      void main(){
        vec3 ray=normalize(vRay);
        gl_FragColor=vec4(uNight>.5?night(ray):day(ray),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.renderOrder = -1
  sky.frustumCulled = false
  return sky
}
