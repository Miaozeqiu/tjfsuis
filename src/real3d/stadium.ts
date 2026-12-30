import * as T from 'three'
import { track } from '../campus/binhaiPlan'
import { pattern, type Model } from '../binhai3d/model'
import { mixedSpecular } from './groundFinish'

// B08. Project the large patches of wear back onto the field. The photo
// supplies neither the painted lines nor the shadows of the goal frames.
const pitch = `
  uniform sampler2D turfPhoto, turfTex, asphaltTex, paverTex, turfN, asphaltN, paverN, laneNumbers;
  uniform vec2 pitchSize;
  uniform vec4 oval;
  varying vec2 fieldPos;

  // Integrate a narrow strip over a pixel, even at grazing angles.
  float coverage(float distanceToLine,float halfWidth,float pixel){
    float w=max(.0002,pixel);
    return clamp((halfWidth-abs(distanceToLine))/w+.5,0.,min(1.,2.*halfWidth/w));
  }
  float strip(float d,float halfWidth){return coverage(d,halfWidth,fwidth(d));}
  float boxEdge(vec2 d){ return max(d.x,d.y); }
  float fillEdge(float d){
    return clamp(.5-d/max(.0005,fwidth(d)),0.,1.);
  }
  float football(vec2 q){
    vec2 fromEnd=q-pitchSize;
    float side=boxEdge(fromEnd);
    float lines=max(strip(side,.058),coverage(max(q.y,fromEnd.x),.058,fwidth(fieldPos.y)));
    lines=max(lines,strip(length(q)-8.15,.058));
    lines=max(lines,strip(boxEdge(vec2(q.x-18.,abs(fromEnd.y+7.4)-7.4)),.058));
    lines=max(lines,strip(boxEdge(vec2(q.x-8.24,abs(fromEnd.y+2.5)-2.5)),.058));
    float spot=length(vec2(q.x,fromEnd.y+9.9));
    lines=max(lines,strip(spot-8.15,.058)*fillEdge(fromEnd.y+14.8));
    lines=max(lines,strip(length(fromEnd)-1.,.058)*fillEdge(side));
    return max(lines,fillEdge(min(spot,length(q))-.143));
  }
`
const fieldColor = `
  vec2 p=fieldPos, q=abs(p);
  float radius=length(vec2(p.x,max(0.,q.y-oval.y)));
  float lane=radius-oval.z;
  float rubber=fillEdge(radius-oval.x-.065);
  float turfBorder=boxEdge(q-vec2(33.,48.5));
  float turf=fillEdge(max(turfBorder,lane+.45));
  vec2 uvRubber=p/1.63, uvPaver=p/2.36, uvTurf=p/1.09;
  vec3 grit=texture2D(asphaltTex,uvRubber).rgb;
  vec3 blade=texture2D(turfTex,uvTurf).rgb;
  float cloud=texture2D(turfTex,vec2(p.x-p.y,p.x+p.y)/32.).g;
  float fleck=texture2D(turfTex,p/4.7).g;
  vec3 brick=texture2D(paverTex,uvPaver).rgb;
  // The paving continues behind both semicircles and up to the front steps.
  float band=min(abs(mod(p.x+2.4,4.8)-2.4),abs(mod(p.y+1.4,4.8)-2.4));
  float red=strip(band,.142)*(.61+.57*fleck);
  // Tinted courses interlock around the flag base (6320-3).
  vec2 brickIndex=floor(p*vec2(4.,8.));
  float variation=fract(52.982*fract(dot(brickIndex,vec2(.06711056,.00583715))));
  red=max(red,.51*step(.83,variation)*(1.-smoothstep(.04,.22,length(fwidth(p)))));
  vec3 apron=brick*mix(vec3(1.66,1.35,1.06),vec3(1.21,.50,.42),red)*(.61+1.28*cloud+.35*fleck);
  float groove=strip(radius-oval.x-.19,.028);
  apron*=1.-.61*groove;
  vec2 lid=vec2(p.x-48.,mod(p.y+6.,15.)-7.5);
  float edge=boxEdge(abs(lid)-.36);
  float cover=fillEdge(edge);
  apron=mix(apron,vec3(.21,.204,.18)*(.8+grit.g*1.5),cover);
  apron*=1.-.68*strip(edge,.014);
  float rubberGrain=clamp(.56+grit.g*2.58+fleck*.48,.51,1.49);
  float laneEdge=lane-oval.w*floor(lane/oval.w+.5);
  float stripe=coverage(laneEdge,.028,fwidth(radius))*fillEdge(max(-lane-.06,radius-oval.x-.06));
  float start=strip(q.y-oval.y,.049)*step(0.,p.x)*step(0.,lane);
  float split=strip(q.y-oval.y+5.,.029)*step(-.24,-abs(laneEdge))*step(0.,lane);
  vec2 digits=vec2((p.x-oval.z)/(oval.x-oval.z),1.-(p.y-oval.y-.07)/1.02);
  float label=texture2D(laneNumbers,clamp(digits,.001,.999)).r;
  vec3 rubberColor=mix(vec3(.264,.062,.057),vec3(.406,.134,.098),clamp(.15+cloud,.0,1.));
  rubberColor*=rubberGrain*(.74+cloud*.71+fleck*.29-.12*fillEdge(lane));
  float marking=max(max(stripe,start),max(label,split));
  float join=coverage(lane-.5*oval.w-oval.w*floor(lane/oval.w),.009,fwidth(radius))*step(0.,lane);
  vec3 trackColor=mix(rubberColor*(1.-join*.15),vec3(.74,.62,.53),marking*clamp(.28+fleck*1.28,.32,.85));
  // Homography in metres relative to midfield, from four corners, centre
  // mark and both goal mouths in the 1280 x 720 aerial frame.
  vec2 at=clamp(p,vec2(-31.6,-47.),vec2(31.6,47.));
  vec3 h=vec3(at,1.);
  vec2 source=vec2(dot(h,vec3(1.766376,-9.888484,802.64)),dot(h,vec3(.137061,.335846,303.149)))
    / dot(h,vec3(-.00582314,-.00536959,1.));
  vec2 photoUV=vec2(source.x,720.-source.y)/vec2(1280.,720.);
  vec3 patchTone=textureLod(turfPhoto,photoUV,1.14).rgb;
  vec3 finer=textureLod(turfPhoto,photoUV,.25).rgb;
  patchTone+=clamp(finer-patchTone,vec3(-.042),vec3(.026))*.67;
  float wear=smoothstep(.105,.58,min(patchTone.g,patchTone.b*1.61));
  float brightness=clamp(.09+5.92*patchTone.g,.29,1.52);
  // Longitudinal strips and dark joints between rolls of synthetic turf.
  float seam=coverage(mod(p.x+2.,4.)-2.,.018,fwidth(p.x));
  float roll=fract(sin(floor(p.x*.25)*21.73)*724.14);
  brightness*=(.89+.22*roll)*(1.-.49*seam)*(.73+fleck*.78+cloud*.24);
  float dry=smoothstep(.015,.16,patchTone.r-patchTone.b);
  vec3 fibreColor=mix(vec3(.039,.098,.048),vec3(.132,.15,.052),dry);
  fibreColor=mix(fibreColor,vec3(.20,.211,.184),wear);
  fibreColor*=brightness*clamp(.41+blade.g*1.9+fleck*.6,.32,1.7);
  float white=football(q)*clamp(.09+1.3*fleck+1.18*blade.g-.52*wear,.09,.89);
  vec3 grassColor=mix(fibreColor,vec3(.57,.563,.49),white);
  float trim=max(strip(lane+.23,.225),strip(turfBorder+.23,.228)*turf);
  vec3 field=mix(trackColor,grassColor,turf);
  field=mix(field,vec3(.042,.321,.27)*rubberGrain,trim);
  diffuseColor.rgb=mix(apron,field,rubber);
`
const relief = `
  vec2 bump=mix(texture2D(paverN,uvPaver).xy,texture2D(asphaltN,uvRubber).xy,rubber);
  bump=mix(bump,texture2D(turfN,uvTurf).xy,turf)*2.-1.;
  normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*mix(.53,.86,turf));
  roughnessFactor=mix(mix(.91,.77,cover),mix(.94-.05*marking,.93-.12*wear,turf),rubber);
`

export function stadium(maps: Record<string, T.Texture>) {
  function ground(m: Model, halfWidth: number, halfLength: number) {
    const { x, z, r, straight, lanes, laneWidth } = track
    const inner = r - lanes * laneWidth
    maps.numbers = pattern(1024, 128, (c) => {
      c.fillStyle = 'black'
      c.fillRect(0, 0, 1024, 128)
      c.fillStyle = 'white'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 94px sans-serif'
      for (let i = 0; i < lanes; i++) c.fillText(String(i + 1), ((i + 0.5) * 1024) / lanes, 64)
    })
    const mat = new T.MeshStandardMaterial({ roughness: 0.86, envMapIntensity: 0.4 })
    mat.customProgramCacheKey = () => 'binhai-stadium'
    mat.onBeforeCompile = (shader) => {
      for (const [name, value] of Object.entries({
        pitchSize: new T.Vector2(halfWidth, halfLength),
        oval: new T.Vector4(r, straight, inner, laneWidth),
        laneNumbers: maps.numbers,
        turfPhoto: maps.pitch,
        turfTex: maps.grass,
        asphaltTex: maps.road,
        paverTex: maps.paver,
        turfN: maps.grassNormal,
        asphaltN: maps.roadNormal,
        paverN: maps.pavingNormal,
      }))
        shader.uniforms[name] = { value }
      shader.vertexShader =
        'varying vec2 fieldPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfieldPos=position.xz;',
        )
      shader.fragmentShader =
        pitch +
        mixedSpecular(shader.fragmentShader, 'mix(.1,1.,max(turf,cover*(1.-rubber)))')
          .replace('#include <color_fragment>', fieldColor)
          .replace('#include <normal_fragment_maps>', relief)
    }
    const field = new T.Mesh(new T.PlaneGeometry(112, 164).rotateX(-Math.PI / 2), mat)
    field.position.set(x, 0.026, z)
    field.receiveShadow = true
    field.name = 'stadium-floor'
    m.scene.add(field)
  }
  return { ground, goal, details, landing }
}

// A tubular goal frame with a net on the back, both ends and the roof.
// The net uses continuous UVs measured in cells, with slack between ties.
function goal(m: Model, a: number, b: number, dx: number, dz: number, w: number, h: number, depth: number) {
  const offset = new T.Vector3(a, 0.032, b)
  const yaw = Math.atan2(dx, dz)
  const metal = new T.MeshStandardMaterial({ color: 0xe6e2d9, roughness: 0.47, metalness: 0.25 })
  const frame = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 12), metal, 11)
  const o = new T.Object3D()
  let n = 0
  function tube(x: number, y: number, z: number, r: number, length: number, axis: string) {
    o.position.set(x, y, z)
    o.rotation.set(axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0)
    o.scale.set(r, length, r)
    o.updateMatrix()
    frame.setMatrixAt(n++, o.matrix)
  }
  tube(0, h, 0, 0.058, w + 0.096, 'x')
  tube(0, h, depth, 0.03, w + 0.05, 'x')
  tube(0, 0.04, depth, 0.04, w + 0.06, 'x')
  for (const s of [-1, 1]) {
    const x = (s * w) / 2
    tube(x, h / 2, 0, 0.058, h, 'y')
    tube(x, h / 2, depth, 0.032, h, 'y')
    tube(x, h, depth / 2, 0.032, depth, 'z')
    tube(x, 0.04, depth / 2, 0.04, depth, 'z')
  }
  frame.name = 'stadium-goal'
  frame.castShadow = frame.receiveShadow = true
  frame.rotation.y = yaw
  frame.position.copy(offset)
  m.scene.add(frame)
  const coords: number[] = [],
    cells: number[] = [],
    indices: number[] = []
  function mesh(width: number, height: number, point: (u: number, v: number, sag: number) => number[]) {
    const first = coords.length / 3
    for (let j = 0; j <= 8; j++)
      for (let i = 0; i <= 16; i++) {
        const u = i / 16,
          v = j / 8,
          sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI)
        coords.push(...point(u, v, sag))
        cells.push(Math.round(width / 0.133) * u, Math.round(height / 0.133) * v)
        const k = first + j * 17 + i
        if (i < 16 && j < 8) indices.push(k, k + 1, k + 17, k + 17, k + 1, k + 18)
      }
  }
  mesh(w, h, (u, v, s) => [(u - 0.5) * w, h * v - 0.081 * s, depth + 0.18 * s])
  mesh(w, depth, (u, v, s) => [(u - 0.5) * w, h - 0.129 * s, v * depth])
  for (const side of [-1, 1])
    mesh(depth, h, (u, v, s) => [side * (w / 2 + 0.067 * s), v * h - 0.062 * s, depth * u])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(cells, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const netMat = new T.MeshLambertMaterial({
    color: 0xeae8d9,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  netMat.forceSinglePass = true
  netMat.customProgramCacheKey = () => 'stadium-net'
  netMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 knot;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nknot=uv;')
    shader.fragmentShader =
      'varying vec2 knot;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec2 delta=abs(fract(knot+.5)-.5);
      vec2 fw=max(fwidth(knot),vec2(.001));
      vec2 cord=clamp((.019-delta)/fw+.5,vec2(0.),min(vec2(1.),.038/fw));
      cord=mix(cord,vec2(.038),smoothstep(.4,1.,fw));
      diffuseColor.a*=1.-(1.-cord.x)*(1.-cord.y);
    `,
      )
  }
  const net = new T.Mesh(g, netMat)
  net.name = 'stadium-net'
  net.position.copy(offset)
  net.rotation.y = yaw
  net.receiveShadow = true
  m.scene.add(net)
  m.obstacles.push({ x: a + depth * dx, z: b + depth * dz, w: dx ? 0.12 : w, d: dx ? w : 0.12, h })
}

function details(m: Model) {
  // P11 and 5838-3: inset vents, pale parapets and railings on the sloped ends.
  const grey = '#a7abb0',
    white = '#e4e5e3',
    steel = '#caced0'
  for (const s of [-1, 1]) {
    for (const t of [28.7, 40.3, 54.6]) {
      const b = -296 + s * t
      m.box(27.64, 0.51, b, 0.05, 0.48, 0.71, '#4c4944')
      for (let i = 0; i < 6; i++) m.box(27.68, 0.32 + i * 0.071, b, 0.045, 0.026, 0.674, '#848483', 0, -0.27)
    }
    // Low hoods cast a shadow across the walkway, with short returns
    // on either side of the two access tunnels.
    for (const [a, c] of [
      [20, 22.93],
      [25, 33],
      [35, 46],
      [48, 59.84],
    ]) {
      const centre = -296 + s * (a + c) * 0.5
      m.box(27.69, 1.045, centre, 0.58, 0.22, c - a, white)
      m.box(27.78, 0.89, centre, 0.33, 0.09, c - a, '#74777a')
    }
    const mouth = -296 + 17 * s
    m.box(20.72, 3.16, mouth, 0.5, 0.29, 4.52, grey)
    m.box(21.12, 2.96, mouth, 1.09, 0.14, 4.42, '#63666a')
    for (const j of [-1, 1]) {
      m.box(20.75, 1.5, mouth + j * 2.07, 0.47, 3, 0.18, grey)
      m.box(21.18, 1.49, mouth + j * 2.13, 1.02, 2.99, 0.14, '#76797b')
      if (s > 0) m.box(26.24, 1.39, -296 + j * 2.08, 0.38, 2.78, 0.14, '#78787a')
    }
    const b = -296 + 24 * s
    m.box(18.74, 4.6, b, 15.46, 0.46, 0.27, white, 0, -0.373)
    m.box(18.74, 5.33, b, 15.46, 0.059, 0.059, steel, 0, -0.373)
    for (let j = 0; j <= 16; j++) m.box(25.9 - j * 0.895, 2.28 + j * 0.35, b, 0.047, 0.54, 0.047, steel)
    const aisle = -296 + s * 11.36
    m.box(23.02, 2.58, aisle, 6.6, 1.01, 0.15, grey, 0, -0.373)
    m.box(23.02, 3.93, aisle, 6.6, 0.058, 0.058, steel, 0, -0.373)
    for (let j = 0; j < 17; j++) m.box(26 - j * 0.37, 2.305 + j * 0.145, aisle, 0.032, 0.93, 0.032, steel)
    // Brackets and shadow line under the deck.
    m.box(29.7, 2.79, -296 + s * 6.59, 0.23, 0.29, 8.83, grey)
    m.box(29.72, 2.63, -296 + s * 6.59, 0.1, 0.056, 8.8, '#676668')
    for (const j of [2.44, 10.78]) m.box(29.7, 1.38, -296 + s * j, 0.22, 2.76, 0.25, grey)
  }
}

// P11 and B09. Paired short flights descend parallel to the track,
// leaving the front of each landing enclosed by a triangular cheek.
function landing(m: Model, b: number, lift: number) {
  const grey = '#85898e',
    white = '#e3e4df',
    steel = '#c7cacc'
  const x = 28.54,
    width = 1.86,
    run = 2.17,
    half = 0.94
  m.box(x, lift / 2, b, width, lift, 2 * half, grey)
  m.box(x, lift, b, width + 0.04, 0.085, 2 * half, white)
  const outer = x + width / 2
  for (const side of [-1, 1]) {
    const edge = b + side * half
    for (let j = 0; j < 7; j++) {
      const z = edge + (side * (j + 0.5) * run) / 7,
        rise = (lift * (7 - j)) / 8
      m.box(x, rise / 2, z, width, rise, run / 7, grey)
      m.box(x, rise, z, width + 0.034, 0.047, run / 7 + 0.013, '#bfc0c1')
    }
    const slope = side * Math.atan2(lift, run)
    for (const u of [outer - 0.045, x - width / 2 + 0.069]) {
      m.box(
        u,
        lift * 0.5 + 0.96,
        edge + (side * run) / 2,
        0.047,
        0.051,
        Math.hypot(run, lift),
        steel,
        0,
        0,
        slope,
      )
      for (let j = 0; j <= 7; j++)
        m.box(u, lift * (1 - j / 7) + 0.48, edge + (side * j * run) / 7, 0.035, 0.96, 0.035, steel)
    }
    const bottom: [number, number, number] = [outer + 0.024, 0.035, edge + side * run]
    const a: [number, number, number] = [outer + 0.024, 0.035, edge]
    const top: [number, number, number] = [outer + 0.024, lift, edge]
    m.quad('solid', [a, bottom, [outer + 0.024, 0.064, edge + side * (run - 0.01)], top], white)
    m.box(
      outer + 0.01,
      lift * 0.5,
      edge + (side * run) / 2,
      0.082,
      0.065,
      Math.hypot(run, lift),
      white,
      0,
      0,
      slope,
    )
  }
  m.box(outer - 0.045, lift + 0.96, b, 0.049, 0.057, half * 2, steel)
  for (let i = -3; i <= 3; i++) m.box(outer - 0.045, lift + 0.48, b + i * 0.237, 0.032, 0.96, 0.032, steel)
  m.box(outer + 0.025, lift / 2, b, 0.066, lift, half * 2, white)
  m.obstacles.push({ x, z: b, w: width, d: 2 * (run + half), h: lift })
}
