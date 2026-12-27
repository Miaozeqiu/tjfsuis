import * as T from 'three'

// P26 and P46 document two room finishes, but not the exact seat plan.
// Use a single continuous interior per floor, visible from all elevations.
// World coordinates inside each hall are relative to the building centre.
export function refectory(z: number, roof: number) {
  const boxes: { matrix: T.Matrix4; color: T.Color }[] = []
  const obj = new T.Object3D()
  function box(
    x: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    c: string,
    angle = 0,
    light = 1,
  ) {
    obj.position.set(x, y, v)
    obj.rotation.y = angle
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    boxes.push({ matrix: obj.matrix.clone(), color: new T.Color(c).multiplyScalar(light) })
  }
  box(0, 0.035, 0, 45.35, 0.075, 17.69, '#a49883')
  box(0, 4.34, 0, 45.35, 0.21, 17.69, '#ccc1b1')
  box(0, roof - 0.16, 0, 45.35, 0.24, 17.69, '#d8d5c9')
  for (const floor of [0.075, 4.445]) {
    const height = (floor > 1 ? roof - 0.28 : 4.235) - floor
    const y = floor + height
    for (let i = -4; i <= 4; i++) {
      const x = 5 * i
      box(x, y - 0.194, 0, 0.29, 0.388, 17.72, '#e3dbcd')
      for (const s of [-1, 1]) {
        box(x, floor + height / 2, s * 3.64, 0.49, height, 0.49, '#e8dfce')
        box(x, floor + 0.165, s * 3.64, 0.51, 0.33, 0.51, '#736c61')
      }
    }
    for (const v of [-3.64, 3.64]) box(0, y - 0.226, v, 45, 0.451, 0.37, '#e3dacb')
    for (let i = -4; i < 4; i++) {
      for (const v of [-6.11, 0, 6.11]) {
        const a = i * 5 + 2.5
        box(a, y - 0.32, v, 0.039, 0.642, 0.039, '#878988')
        if (floor > 1) {
          for (let j = 0; j < 6; j++) {
            const t = (j * Math.PI) / 3
            box(
              a + 0.74 * Math.sin(t),
              y - 0.642,
              v + 0.74 * Math.cos(t),
              0.89,
              0.052,
              0.051,
              '#ffffec',
              t,
              2.34,
            )
          }
        } else {
          box(a, y - 0.64, v, 1.52, 0.11, 0.248, '#797b7c')
          box(a, y - 0.714, v, 1.446, 0.049, 0.19, '#fff7de', 0, 2.9)
        }
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const v = s * (1.97 + j * 2.54)
          for (const k of [-1, 1]) {
            const x = i * 5 + 2.5 + k * 1.049
            box(x, floor + 0.772, v, 1.58, 0.066, 0.722, '#e8d6b6')
            box(x, floor + 0.7, v, 1.427, 0.08, 0.53, '#534d44')
            for (const side of [-1, 1]) {
              box(x + side * 0.55, floor + 0.331, v, 0.069, 0.664, 0.133, '#3d3c3a')
              box(x + side * 0.55, floor + 0.048, v, 0.076, 0.095, 1.44, '#454447')
              if (floor > 1) {
                box(x, floor + 0.432, v + side * 0.651, 1.47, 0.072, 0.34, '#c99760')
              } else
                for (const p of [-1, 1]) {
                  box(x + p * 0.36, floor + 0.438, v + side * 0.638, 0.425, 0.072, 0.417, '#ee6326')
                  box(x + p * 0.36, floor + 0.622, v + side * 0.826, 0.418, 0.36, 0.052, '#ed5721')
                }
              box(x + side * 0.55, floor + 0.245, v + side * 0.656, 0.096, 0.34, 0.082, '#494546')
              box(x, floor + 0.37, v + side * 0.656, 1.22, 0.079, 0.104, '#454447')
            }
          }
        }
      }
    }
    // Serving counter along the kitchen wall, set back from the west bays.
    box(-21.23, floor + 0.54, 0, 1.29, 1.08, 16.24, '#787f80')
    box(-21.13, floor + 1.11, 0, 1.62, 0.11, 16.4, '#c9caca')
    for (let i = -4; i <= 4; i++) box(-21.55, floor + 1.89, 1.93 * i, 0.075, 1.6, 0.083, '#494e50')
    box(-21.61, floor + 2.74, 0, 0.58, 0.39, 16.17, '#7a6b5c')
  }
  // Diffuse bounce under the floor slab with more daylight near the two
  // long rows of windows. Keep the fluorescent luminaires in HDR.
  const mat = new T.MeshBasicMaterial()
  mat.customProgramCacheKey = () => 'dining-indirect'
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 localHall,hallN;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   localHall=(instanceMatrix*vec4(position,1.)).xyz;
   hallN=normalize(mat3(instanceMatrix)*normal);`,
      )
    shader.fragmentShader =
      'varying vec3 localHall,hallN;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   if(diffuseColor.r<1.3){
    float windowLight=exp(-.33*max(0.,min(8.8-abs(localHall.z),22.6-localHall.x)));
    float y=localHall.y-(localHall.y>4.38?4.445:.075);
    float direction=.77+.22*hallN.y+.12*hallN.z*sign(localHall.z);
    vec2 grid=abs(mod(vec2(localHall.x,abs(localHall.z)-1.97)+vec2(2.5,1.27),vec2(5.,2.54))-vec2(2.5,1.27));
    float under=1.-smoothstep(.26,1.27,length(vec2(abs(grid.x-1.46),grid.y)));
    float occlusion=1.-.59*under*(1.-smoothstep(.01,.7,y))*step(1.04,abs(localHall.z))*step(abs(localHall.x),20.);
    vec2 col=vec2(grid.x,abs(abs(localHall.z)-3.64));
    float corners=smoothstep(.22,1.,length(col));
    vec2 seam=abs(fract(localHall.xz/.657)-.5);
    float grout=(1.-smoothstep(.002,.011+length(fwidth(localHall.xz)),min(seam.x,seam.y)));
    if(y<.012){
     occlusion*=mix(.47,1.,corners)*(1.-.24*grout);
     occlusion*=.63+.37*smoothstep(.0,1.47,8.87-abs(localHall.z));
    }
    float strip=exp(-2.*abs(grid.x-2.5)-1.26*abs(abs(localHall.z)-6.1));
    diffuseColor.rgb*=direction*occlusion*(.135+windowLight*vec3(.38,.41,.47)+.156*strip);
   }`,
      )
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, boxes.length)
  mesh.position.set(-38, 0, z)
  mesh.name = 'dining-interior-' + z
  boxes.forEach(({ matrix, color }, i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
  })
  return mesh
}
