import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A single shared shell and a separate, short-range trim batch. The local
// longitudinal axis is +Z. Vehicle width and length follow parking collisions.
function bodywork() {
  let panes!: T.BufferGeometry
  const shell: T.BufferGeometry[] = [],
    trim: T.BufferGeometry[] = []
  const paint = '',
    glass = '#233440',
    seal = '#161c22',
    chrome = '#b9c0c5'
  function part(g: T.BufferGeometry, tint: string, finish: number, detail = false) {
    const n = g.attributes.position.count
    const c = new T.Color(tint || '#ffffff')
    const surface = new T.BufferAttribute(new Float32Array(n * 4), 4)
    for (let i = 0; i < n; i++) surface.setXYZW(i, c.r, c.g, c.b, tint ? finish : -0.25)
    g.setAttribute('finish', surface)
    g.deleteAttribute('uv')
    ;(detail ? trim : shell).push(g)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    angle = 0,
    detail = true,
  ) {
    part(new T.BoxGeometry(w, h, d).rotateY(angle).translate(x, y, z), c, c === seal ? 0.73 : 0.29, detail)
  }
  function rod(a: number[], b: number[], w: number, c: string, detail = false) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      v = q.clone().sub(p)
    const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize())
    part(
      new T.BoxGeometry(w, v.length() + 0.018, w).applyQuaternion(rot).translate(...p.lerp(q, 0.5).toArray()),
      c,
      0.31,
      detail,
    )
  }
  // Rounded cross sections with sculpted shoulders. Cross the crown from
  // the left sill to the right, then close the underside and the end caps.
  function loft(rows: number[][], tint: string, cabin = false) {
    const p: number[] = [],
      i: number[] = []
    let n = 0
    for (const [z, w, y, bottom] of rows) {
      const d = y - bottom
      const side = cabin
        ? [
            [1, bottom],
            [0.996, bottom + d * 0.09],
            [0.865, y - 0.07],
            [0.816, y - 0.029],
            [0.73, y - 0.01],
          ]
        : [
            [0.93, bottom],
            [0.978, bottom + 0.092 * d],
            [1, bottom + d * 0.48],
            [0.998, y - 0.19 * d],
            [0.969, y - 0.098 * d],
            [0.871, y - 0.04 * d],
            [0.635, y - 0.01 * d],
          ]
      const loop = [
        ...side.map(([a, h]) => [-a * w, h]),
        [0, y],
        ...side.reverse().map(([a, h]) => [a * w, h]),
      ]
      n = loop.length
      const k = p.length / 3
      for (const [x, h] of loop) p.push(x, h, z)
      if (!k) continue
      for (let a = 0; a < n; a++) {
        const u = k + a,
          v = k + ((a + 1) % n)
        i.push(u - n, u, v, v, v - n, u - n)
      }
    }
    const end = p.length / 3 - n
    for (let j = 1; j < n - 1; j++) i.push(0, j, j + 1, end, end + j + 1, end + j)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setIndex(i)
    g.computeVertexNormals()
    if (tint === glass) panes = g
    else part(g, tint, 0.141)
  }
  loft(
    [
      [-2.228, 0.68, 0.837, 0.36],
      [-2.21, 0.775, 0.867, 0.295],
      [-2.11, 0.881, 0.915, 0.25],
      [-1.91, 0.907, 0.949, 0.201],
      [-1.76, 0.921, 0.971, 0.192],
      [-1.692, 0.927, 0.975, 0.468],
      [-1.57, 0.931, 0.981, 0.64],
      [-1.4, 0.934, 0.986, 0.704],
      [-1.23, 0.929, 0.98, 0.642],
      [-1.11, 0.926, 0.969, 0.47],
      [-1.041, 0.921, 0.964, 0.185],
      [-0.62, 0.914, 0.955, 0.173],
      [0.49, 0.918, 0.923, 0.173],
      [1.035, 0.922, 0.911, 0.185],
      [1.11, 0.927, 0.903, 0.47],
      [1.23, 0.93, 0.896, 0.642],
      [1.4, 0.934, 0.891, 0.697],
      [1.57, 0.93, 0.883, 0.64],
      [1.69, 0.923, 0.87, 0.468],
      [1.76, 0.919, 0.852, 0.185],
      [1.95, 0.9, 0.808, 0.211],
      [2.127, 0.874, 0.765, 0.245],
      [2.204, 0.784, 0.735, 0.286],
      [2.23, 0.618, 0.716, 0.323],
    ],
    paint,
  )
  loft(
    [
      [-1.726, 0.796, 0.948, 0.876],
      [-1.439, 0.82, 1.106, 0.889],
      [-1.05, 0.838, 1.355, 0.889],
      [-0.867, 0.84, 1.427, 0.889],
      [-0.662, 0.842, 1.465, 0.875],
      [-0.21, 0.841, 1.49, 0.87],
      [0.236, 0.836, 1.475, 0.856],
      [0.451, 0.834, 1.431, 0.849],
      [0.664, 0.825, 1.314, 0.843],
      [1.18, 0.817, 0.987, 0.82],
      [1.294, 0.795, 0.893, 0.817],
    ],
    glass,
    true,
  )
  loft(
    [
      [-0.96, 0.698, 1.412, 1.372],
      [-0.859, 0.719, 1.45, 1.385],
      [-0.662, 0.729, 1.489, 1.408],
      [-0.21, 0.725, 1.513, 1.427],
      [0.236, 0.751, 1.497, 1.408],
      [0.45, 0.732, 1.459, 1.361],
      [0.524, 0.716, 1.423, 1.357],
    ],
    paint,
    true,
  )
  box(0, 0.248, 0, 1.52, 0.17, 3.89, seal, 0, false)
  for (const s of [-1, 1]) {
    rod([0.824 * s, 0.938, -1.52], [0.706 * s, 1.412, -0.854], 0.102, paint)
    rod([0.81 * s, 0.884, 1.236], [0.689 * s, 1.411, 0.45], 0.072, paint)
    rod([0.844 * s, 0.927, -0.218], [0.715 * s, 1.424, -0.218], 0.091, seal)
    rod([0.844 * s, 0.924, -1.428], [0.843 * s, 0.872, 1.194], 0.024, chrome, true)
    rod([0.921 * s, 0.261, -1.013], [0.921 * s, 0.261, 1.013], 0.055, seal, true)
    rod([0.82 * s, 0.922, 0.793], [0.996 * s, 1.004, 0.834], 0.059, seal, true)
    part(
      new T.SphereGeometry(1, 8, 5).scale(0.127, 0.069, 0.078).translate(1.001 * s, 1.01, 0.845),
      paint,
      0.29,
      true,
    )
    box(0.66 * s, 0.619, 2.204, 0.373, 0.111, 0.071, '#a3b8c8', s * 0.233, false)
    box(0.658 * s, 0.642, 2.245, 0.345, 0.025, 0.015, '#e4f3ff', s * 0.233)
    box(0.644 * s, 0.732, -2.191, 0.427, 0.136, 0.087, '#ae1b20', -s * 0.316, false)
    box(0.645 * s, 0.735, -2.235, 0.391, 0.034, 0.022, '#ec6443', -s * 0.316)
    for (const v of [-1, 1]) {
      box(s * 0.917, 0.784, v * 0.49 - 0.458, 0.027, 0.034, 0.175, chrome)
      const wheel = (r: number, w: number, x: number, tint: string, detail: boolean) =>
        part(
          new T.CylinderGeometry(r, r, w, detail ? 18 : 16)
            .rotateZ(Math.PI / 2)
            .translate(x * s, 0.339, v * 1.4),
          tint,
          tint === seal ? 0.88 : 0.33,
          detail,
        )
      wheel(0.335, 0.207, 0.831, seal, false)
      wheel(0.217, 0.017, 0.937, '#515458', false)
      wheel(0.087, 0.025, 0.951, chrome, true)
      for (let j = 0; j < 5; j++) {
        const a = (j * Math.PI) / 5
        part(
          new T.BoxGeometry(0.024, 0.416, 0.035).rotateX(a).translate(s * 0.95, 0.339, v * 1.4),
          chrome,
          0.23,
          true,
        )
      }
      const ring = new T.TorusGeometry(0.208, 0.013, 4, 16)
        .rotateY(Math.PI / 2)
        .translate(s * 0.951, 0.339, v * 1.4)
      part(ring, chrome, 0.28, true)
    }
    box(0, 0.482, s * 2.236, 0.474, 0.143, 0.023, '#28477a', 0, false)
  }
  box(0, 0.465, 2.226, 0.951, 0.287, 0.043, seal, 0, false)
  for (let i = 0; i < 4; i++) box(0, 0.346 + 0.078 * i, 2.252, 0.899, 0.013, 0.023, '#69747e')
  box(0, 0.481, 2.277, 0.465, 0.137, 0.027, '#28477a')

  // Cabin furniture and dark parcel shelf stay visible through the glass.
  box(0, 0.949, -0.194, 1.565, 0.054, 2.694, '#252b30', 0, false)
  box(0, 0.968, 0.783, 1.464, 0.092, 0.384, '#31373b', 0, false)
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const z = k === 1 ? -0.061 : -0.871
      part(
        new T.BoxGeometry(0.468, 0.338, 0.112).rotateX(-0.172).translate(0.404 * s, 1.058, z),
        '#373738',
        0.78,
      )
      part(
        new T.SphereGeometry(1, 12, 8).scale(0.157, 0.116, 0.077).translate(s * 0.404, 1.246, z - 0.049),
        '#464444',
        0.79,
      )
      for (const j of [-1, 1]) box(0.404 * s + 0.078 * j, 1.154, z - 0.038, 0.013, 0.135, 0.014, chrome)
    }
    // Rubber seals and thin wiper arms standing just off the sloping screen.
    const x = 0.368 * s
    rod([s * 0.691, 1.418, 0.47], [s * 0.727, 1.45, -0.175], 0.065, paint)
    rod([s * 0.727, 1.45, -0.175], [s * 0.706, 1.409, -0.885], 0.065, paint)
    rod([x + 0.22, 0.944, 1.25], [x - 0.146, 1.014, 1.159], 0.016, seal, true)
    rod([x - 0.313, 1.008, 1.178], [x + 0.247, 1.027, 1.151], 0.019, seal, true)
    rod([0.861 * s, 0.925, -1.432], [0.794 * s, 1.109, -1.236], 0.057, paint)
    rod([0.794 * s, 1.109, -1.236], [0.7 * s, 1.397, -0.852], 0.068, paint)
    for (const z of [-1.001, -0.207, 0.925]) {
      rod([0.913 * s, 0.289, z], [0.919 * s, 0.587, z], 0.01, seal, true)
      rod([0.919 * s, 0.587, z], [0.903 * s, 0.857, z], 0.012, seal, true)
    }
    for (const j of [-1, 1]) {
      const a = 0.675 * s + 0.081 * j
      part(
        new T.SphereGeometry(1, 12, 6).scale(0.026, 0.026, 0.012).translate(a, 0.621, 2.26 - 0.019 * j * s),
        '#b6c8cc',
        0.123,
        true,
      )
      part(
        new T.CylinderGeometry(0.035, 0.041, 0.017, 14)
          .rotateX(Math.PI / 2)
          .rotateY(0.233 * s)
          .translate(a, 0.621, 2.249 - 0.019 * j * s),
        '#414c56',
        0.113,
        true,
      )
    }
    box(0.643 * s, 0.372, 2.235, 0.288, 0.107, 0.058, seal, s * 0.27)
    box(0.65 * s, 0.39, 2.265, 0.21, 0.022, 0.024, chrome, s * 0.27)
    box(0.512 * s, 0.607, 2.287, 0.015, 0.071, 0.033, '#ecdfac', s * 0.233)
    box(0.64 * s, 0.392, -2.183, 0.254, 0.052, 0.057, '#942f26', -s * 0.277)
    box(0.757 * s, 0.738, -2.209, 0.095, 0.036, 0.039, '#ffe6cd', -s * 0.316)
  }
  part(new T.TorusGeometry(0.171, 0.017, 7, 19).rotateX(-0.39).translate(0.407, 1.055, 0.51), seal, 0.7, true)
  box(0.407, 1.054, 0.51, 0.155, 0.065, 0.052, seal)
  box(0, 1.331, 0.402, 0.219, 0.066, 0.057, seal)
  box(0, 1.379, 0.402, 0.021, 0.071, 0.023, seal)
  for (const k of [-1, 1]) {
    box(0.169 * k, 0.481, 2.293, 0.016, 0.015, 0.009, chrome)
    box(0.169 * k, 0.482, -2.25, 0.016, 0.015, 0.009, chrome)
  }
  box(0, 0.29, 2.212, 1.24, 0.054, 0.079, seal)
  box(0, 0.623, 2.264, 0.961, 0.022, 0.027, chrome)
  for (let i = -5; i <= 5; i++) box(0.081 * i, 0.482, 2.253, 0.013, 0.25, 0.015, '#292f33')
  return [mergeGeometries(shell), mergeGeometries(trim), panes]
}

// The front and rear screens use the same campus panoramas as building
// windows. Use world-space reflections so turning past a parked vehicle
// changes the apparent skyline. The dashboard is actual geometry.
function windscreens(maps: Record<string, T.Texture>) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: Object.fromEntries(
      ['south', 'north', 'east', 'west', 'sky'].map((k) => [k, { value: maps[k] }]),
    ),
    vertexShader: `
      varying vec3 world, local, facing;
      void main(){
        mat4 model=modelMatrix*instanceMatrix;
        vec3 scales=vec3(length(model[0].xyz),length(model[1].xyz),length(model[2].xyz));
        facing=normalize(mat3(model)*(normal/(scales*scales)));
        local=position;
        world=(model*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D sky,south,north,east,west;
      varying vec3 world, local, facing;
      void main(){
        if(!gl_FrontFacing){
          gl_FragColor=vec4(.019,.035,.041,.53);
        }else{
          vec3 V=normalize(cameraPosition-world);
          vec3 N=normalize(facing);
          float f=pow(1.-clamp(dot(N,V),0.,1.),4.);
          vec3 r=reflect(-V,N);
          vec3 env=texture2D(sky,vec2(.5+atan(r.z,r.x)*.159155,.5+asin(clamp(r.y,-1.,1.))*.31831)).rgb;
          vec2 p=.5+vec2(-r.x*sign(r.z)/3.,r.y*.5)/max(.001,abs(r.z));
          vec2 q=.5+vec2(r.z*sign(r.x)/3.,r.y*.5)/max(.001,abs(r.x));
          vec3 a=r.z>0.?texture2D(south,p).rgb:texture2D(north,p).rgb;
          vec3 b=r.x>0.?texture2D(east,q).rgb:texture2D(west,q).rgb;
          vec3 court=mix(a,b,smoothstep(-.17,.17,abs(r.x)-abs(r.z)));
          vec3 reflection=mix(court,env/(.68+env),smoothstep(.34,.69,abs(r.y)));
          float top=smoothstep(1.31,1.428,local.y);
          float side=smoothstep(.63,.78,abs(local.x));
          float rear=1.-smoothstep(-1.15,-.71,local.z);
          float heat=abs(fract(local.y*26.)-.5);
          float wire=rear*(1.-smoothstep(.017,.036+fwidth(local.y)*13.,heat))*(1.-smoothstep(.005,.018,fwidth(local.y)));
          vec3 tint=vec3(.017,.034,.04)+reflection*vec3(.26,.324,.35)*(.7+1.8*f);
          tint=mix(tint,vec3(.008,.018,.024),.41*top);
          gl_FragColor=vec4(mix(tint,vec3(.17,.088,.042),.46*wire),min(.965,.586+.115*side+.115*rear+.18*top+.5*f));
        }
        #include <colorspace_fragment>
      }
    `,
  })
}

export function parkedCars(maps: Record<string, T.Texture>) {
  type Car = { matrix: T.Matrix4; color: T.Color }
  const cells = new Map<string, Car[]>(),
    nearby: { mesh: T.InstancedMesh; box: T.Box3 }[] = []
  function add(x: number, z: number, paint: string, yaw: number) {
    const key = Math.floor(x / 46) + ':' + Math.floor(z / 46)
    const list = cells.get(key) ?? []
    const matrix = new T.Matrix4().makeRotationY(yaw)
    const height = 0.972 + 0.047 * Math.sin(6 * x + z)
    matrix
      .scale(new T.Vector3(0.981 + 0.019 * Math.cos(z + 2 * x), height, 0.958 + 0.031 * Math.sin(x - z)))
      .setPosition(x, 0.018, z)
    list.push({ matrix, color: new T.Color(paint) })
    cells.set(key, list)
  }
  function finish(scene: T.Scene) {
    if (!cells.size) return
    const model = bodywork(),
      screens = windscreens(maps)
    const mat = new T.MeshStandardMaterial({ roughness: 0.27, metalness: 0.33, envMapIntensity: 1.51 })
    mat.customProgramCacheKey = () => 'vehicle-coating'
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute vec4 finish; varying vec4 coating;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoating=finish;')
      shader.fragmentShader =
        'varying vec4 coating;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
     #include <color_fragment>
     if(coating.w>0.)diffuseColor.rgb=coating.rgb;
    `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n roughnessFactor=abs(coating.w);',
          )
          .replace(
            '#include <metalnessmap_fragment>',
            '#include <metalnessmap_fragment>\n metalnessFactor=coating.w>.6?.02:coating.w<0.?.43:.29;',
          )
    }
    for (const [key, cars] of cells)
      model.forEach((geometry, i) => {
        const mesh = new T.InstancedMesh(geometry, i === 2 ? screens : mat, cars.length)
        cars.forEach(({ matrix, color }, k) => {
          mesh.setMatrixAt(k, matrix)
          if (i !== 2) mesh.setColorAt(k, color)
        })
        mesh.name = 'parked-' + ['body-', 'trim-', 'glass-'][i] + key
        mesh.receiveShadow = true
        mesh.castShadow = i !== 1
        mesh.computeBoundingSphere()
        scene.add(mesh)
        if (i === 1) nearby.push({ mesh, box: new T.Box3().setFromObject(mesh) })
      })
    cells.clear()
  }
  return {
    add,
    finish,
    update(camera: T.Camera) {
      for (const { mesh, box } of nearby)
        mesh.visible = box.distanceToPoint(camera.position) < (mesh.visible ? 43 : 38)
    },
  }
}
