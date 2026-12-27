import * as T from 'three'
import { type Model, pi } from '../binhai3d/model'
import { limestone, shade } from './architecture'
import { X, Z } from './layout'

import { poolRow } from '../campus/clockGarden'
import { clockGarden, westernHedge } from '../real3d/clockGarden'
const x = X(45),
  z = Z(poolRow)
function outline<T extends TPath>(p: T, scale = 1) {
  p.moveTo(-8.1 * scale, -2.29 * scale)
  p.lineTo(-3.7 * scale, -2.29 * scale)
  p.quadraticCurveTo(0, -4.13 * scale, 3.7 * scale, -2.29 * scale)
  p.lineTo(8.1 * scale, -2.29 * scale)
  p.quadraticCurveTo(9.13 * scale, 0, 8.1 * scale, 2.29 * scale)
  p.lineTo(3.7 * scale, 2.29 * scale)
  p.quadraticCurveTo(0, 4.13 * scale, -3.7 * scale, 2.29 * scale)
  p.lineTo(-8.1 * scale, 2.29 * scale)
  p.quadraticCurveTo(-9.13 * scale, 0, -8.1 * scale, -2.29 * scale)
  return p
}
type TPath = Pick<CanvasRenderingContext2D, 'lineTo' | 'moveTo' | 'quadraticCurveTo'>

export function gardenPlan(c: CanvasRenderingContext2D, surveyed = false) {
  c.save()
  c.translate(x, z)
  // White stone strips and red annuals against the clipped lawn, M05, M60.
  c.fillStyle = '#74974b'
  if (surveyed) {
    // M05, M56 and M60. A continuous lawn ends at the street curb.
    // The west access widens as it approaches the pedimented doorway.
    c.fillStyle = '#94ac59'
    c.beginPath()
    c.moveTo(-18.6, -7.652)
    c.lineTo(25.6, -7.652)
    c.lineTo(25.6, 6.59)
    c.lineTo(14.02, 6.59)
    c.lineTo(12.4, 3.32)
    c.lineTo(9, 2.4)
    c.lineTo(-10.52, 2.4)
    c.lineTo(-13.7, 2.4)
    c.lineTo(-18.6, 2.4)
    c.closePath()
    c.fill()
  } else c.fillRect(-12.84, -6.25, 25.68, 9.1)
  for (const s of [-1, 1]) {
    c.fillStyle = '#7d9e52'
    if (!surveyed) c.fillRect(s * 15.43, -6.14, s * 6.8, 12.23)
    c.fillStyle = '#547033'
    if (!surveyed || s > 0) c.fillRect(s * 9.72, -4.84, s * 1.17, 6.43)
    if (surveyed) continue
    c.strokeStyle = '#ded1b3'
    c.lineWidth = 0.13
    c.beginPath()
    c.moveTo(s * 3.9, -2)
    c.lineTo(s * 5.14, -4.2)
    c.lineTo(s * 8.4, -4.2)
    c.lineTo(s * 9.1, -6.14)
    c.stroke()
  }
  c.fillStyle = '#5796a5'
  c.beginPath()
  outline(c)
  c.fill()
  c.restore()
}
// Segmented lip with a convex centre and much shallower side dishes.
function basin(m: Model, scale: number, y: number, h: number, color: string, clock?: T.IUniform<number>) {
  const shape = outline(new T.Shape(), scale)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h, bevelEnabled: m.soft && !clock, bevelSize: 0.023, bevelThickness: 0.012,
    bevelSegments: 2, curveSegments: 16,
  })
  const material = new T.MeshLambertMaterial({ color })
  if (m.soft && clock) waterSurface(material, clock)
  const mesh = new T.Mesh(geo, material)
  mesh.rotation.x = -pi / 2
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  if (clock) mesh.name = 'clock-court-water'
  m.scene.add(mesh)
}
function bowl(m: Model, u: number, y: number, r: number) {
  const levels = [
    [0, -0.54],
    [0.24, -0.52],
    [0.42, -0.46],
    [0.74, -0.26],
    [0.92, -0.13],
    [1, -0.1],
    [1, 0],
    [0.96, 0.02],
    [0.88, -0.01],
    [0, -0.1],
  ]
  const geometry = new T.LatheGeometry(
    levels.map(([a, b]) => new T.Vector2(a * r, b * r)),
    48,
  )
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: '#d9c7ab', side: T.DoubleSide }))
  mesh.position.set(u, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  m.scene.add(mesh)
  if (m.finishMaps) {
    // The wet neck, upper lip and footing are visible in M56.
    m.pole(u, y - 0.014, z, r * 0.89, 0.02, '#54736d')
    m.pole(u, y - 0.094 * r, z, r * 1.025, 0.043 * r, '#af9c81')
    m.pole(u, y - 0.49 * r, z, r * 0.358, 0.11 * r, '#a59277')
  } else m.pole(u, y - 0.014, z, r * 0.89, 0.02, '#71afb7')
}
export function fountain(m: Model) {
  const garden = !!m.finishMaps?.hedge
  if (garden) clockGarden(m, x, z, outline(new T.Shape()))
  const time = { value: 0.21 }
  basin(m, 1, 0.127, 0.25, shade)
  basin(m, 1.013, 0.375, 0.113, limestone)
  basin(m, 0.97, 0.487, 0.014, m.soft ? '#458e99' : '#6caeb9', time)
  m.obstacles.push({ x, z, w: 16.99, d: 4.83, h: 0.53 }, { x, z, w: 7.6, d: 6.31, h: 0.53 })
  for (const side of [-1, 1]) {
    // Four low hedge segments face the avenue. Leave a gap in the middle.
    for (const off of [2.3, 6.86]) {
      const u = x + side * off
      m.obstacles.push({ x: u, z: z - 5.25, w: 4.05, d: 1.24, h: 0.95 })
      if (garden) continue
      if (m.grove) {
        m.grove.hedge(u, z - 5.25, 4.05, 0.86, 1.36, 0, 0.138)
        continue
      }
      m.box(u, 0.51, z - 5.25, 3.94, 0.57, 1.12, '#406125')
      for (let j = 0; j < 16; j++) {
        m.oval(
          u - 1.73 + j * 0.23,
          0.74,
          z - 5.25 + ((j % 2) - 0.5) * 0.46,
          0.46,
          0.33,
          0.52,
          j % 3 ? '#65943e' : '#6d9135',
          true,
        )
      }
    }
    if (garden) continue
    for (let i = 0; i < 30; i++) {
      const t = i / 29
      const a = x + side * (0.32 + t * 3.55),
        b = z - 3.79 + 0.77 * t * t
      if (m.grove) {
        const yaw = i * 2.4
        const y = 0.48 + 0.044 * Math.sin(yaw)
        m.grove.foliage(a, 0.133, b, 0.298, y - 0.158, yaw)
        m.grove.flower('bloom', a, y, b, 0.119, yaw, 0.74, i % 4 ? '#ef5940' : '#ff9362')
        continue
      }
      m.oval(a, 0.31, b, 0.23, 0.23, 0.24, '#50773b', true)
      m.oval(a, 0.53, b, 0.156, 0.129, 0.147, i % 3 ? '#d62f2d' : '#fb4b45', true)
    }
  }
  m.pole(x, 1.49, z, 0.155, 2.14, limestone)
  bowl(m, x, 1.47, 1.59)
  bowl(m, x, 2.45, 0.75)
  for (const s of [-1, 1]) {
    m.pole(x + s * 6.42, 0.76, z, 0.163, 0.68, shade)
    bowl(m, x + s * 6.42, 1.22, 0.74)
    m.obstacles.push(garden && s < 0 ? westernHedge(x, z)
      : { x: x + s * 10.3, z: z - 1.05, w: 1.96, d: 7.1, h: 0.85 })
    if (garden) continue
    if (m.grove) {
      m.grove.hedge(x + s * 10.3, z - 1.05, 2.07, 0.78, 7.1, 0, 0.138)
      continue
    }
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 46)
      m.oval(
        x + s * 10.3 + 0.57 * r * Math.cos(a),
        0.53,
        z - 1.05 + 3.45 * r * Math.sin(a),
        0.53,
        0.47,
        0.56,
        i % 3 ? '#507239' : '#557d32',
        true,
      )
    }
  }
  return spray(m, time)
}

// Launch position, time of flight and drop size stay on the GPU. Update
// just the clock, and only while the spray is in the camera frustum.
function spray(m: Model, time: T.IUniform<number>) {
  const data: number[] = [],
    stream: number[] = [],
    spouts: number[] = [],
    flow: number[] = []
  function arc(
    u: number,
    y: number,
    h: number,
    count: number,
    r: number,
    spread: number,
    n: number,
    size: number,
    fall: number,
  ) {
    const flight = (Math.sqrt(h) + Math.sqrt(h + y - fall)) * Math.sqrt(2 / 9.81)
    for (let i = 0; i < count; i++) {
      const angle = (2 * pi * i) / count
      for (let k = 0; k < n; k++) {
        const a = angle + (m.rand() - 0.5) * 0.064
        const reach = r + spread * m.rand()
        data.push(u, y, Math.cos(a) * reach, Math.sin(a) * reach)
        const jitter = 0.96 + m.rand() * 0.08
        const speed = Math.sqrt(2 * 9.81 * h) * (0.97 + 0.05 * m.rand())
        // Solve the return time after jittering speed: each impact now
        // meets the water at the radius used by the ripple shader.
        const duration = m.finishMaps
          ? (speed + Math.sqrt(speed * speed + 19.62 * (y - fall))) / 9.81
          : flight * jitter
        stream.push(duration, speed, k / n + m.rand() * 0.02, size * (0.65 + 0.54 * m.rand()))
        // Each continuous jet follows one of its actual drops all the way
        // to the splash radius. Reuse its trajectory and the spray clock.
        if (m.finishMaps && k === 0) {
          spouts.push(u, y, Math.cos(a) * reach, Math.sin(a) * reach)
          flow.push(duration, speed, angle * 6.73 + h, size)
        }
      }
    }
  }
  if (m.finishMaps) {
    // M56: a low veil over the upper dish and a broad arc falling into
    // the pool. Keep the outer jets inside the narrowest part of the lip.
    // A fine central jet (M05) has a longer flight than the lower spray.
    // Both land inside the raised bowl, not on the lower water plane.
    arc(0, 2.45, 5.48, 14, 0.042, 0.291, 122, 0.018, 2.445)
    arc(0, 2.45, 1.48, 15, 0.17, 0.44, 60, 0.016, 2.445)
    arc(0, 2.45, 0.94, 55, 2.24, 0.38, 68, 0.018, 0.501)
    arc(0, 1.5, 0.78, 44, 2.12, 0.14, 30, 0.013, 0.501)
    for (const s of [-1, 1]) {
      arc(s * 6.42, 1.22, 1.287, 9, 0.043, 0.216, 49, 0.015, 1.21)
      arc(s * 6.42, 1.22, 0.54, 16, 1.04, 0.24, 34, 0.012, 0.501)
    }
  } else {
    arc(0, 2.44, 4.36, 17, 0.17, 0.59, 79, 0.026, 1.47)
    arc(0, 2.38, 0.24, 29, 1, 0.31, 20, 0.024, 1.48)
    arc(0, 1.48, 0.71, 67, 2.14, 0.32, 29, 0.015, 0.48)
    for (const s of [-1, 1]) arc(s * 6.42, 1.2, 0.49, 12, 0.14, 0.56, 25, 0.017, 0.49)
  }
  const g = new T.PlaneGeometry(1, 1)
  g.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(data), 4))
  g.setAttribute('pulse', new T.InstancedBufferAttribute(new Float32Array(stream), 4))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time },
    vertexShader: `
   attribute vec4 origin,pulse;
   uniform float time;
   varying vec2 q;
   void main(){
    float t=fract(time/pulse.x+pulse.z)*pulse.x;
    vec3 p=vec3(origin.x+origin.z*t/pulse.x,origin.y+t*(pulse.y-4.905*t),origin.w*t/pulse.x);
    vec3 v=vec3(origin.z/pulse.x,pulse.y-9.81*t,origin.w/pulse.x);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec2 tangent=(modelViewMatrix*vec4(v,0.)).xy;
    vec2 d=normalize(tangent+vec2(.001));
    eye.xy+=pulse.w*(2.0*position.x*vec2(d.y,-d.x)+(2.5+length(tangent))*position.y*d);
    q=uv*2.-1.;
    gl_Position=projectionMatrix*eye;
   }`,
    fragmentShader: `
   varying vec2 q;
   void main(){
    float a=1.-smoothstep(.05,1.,dot(q,q));
    gl_FragColor=vec4(${m.finishMaps ? '.79,.891,.966,.447' : '.76,.945,1.,.71'}*a);
    #include <colorspace_fragment>
   }`,
  })
  const mesh = new T.InstancedMesh(g, material, data.length / 4)
  mesh.position.set(x, 0, z)
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 3, 0), 8.21)
  mesh.name = 'clock-court-spray'
  m.scene.add(mesh)
  if (spouts.length) addJets(m, spouts, flow, time)
  const projection = new T.Matrix4(),
    clip = new T.Frustum()
  return (dt: number, camera: T.Camera) => {
    time.value += dt
    if (camera.position.distanceToSquared(mesh.position) > 125 * 125) return false
    return clip
      .setFromProjectionMatrix(
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      .intersectsObject(mesh)
  }
}

// M05. The water leaving the nozzle is still connected where the finer
// droplets catch the light. A single instanced strip per nozzle follows
// the ballistic arc. Sub-pixel streams lose opacity instead of flickering.
function addJets(m: Model, spouts: number[], flow: number[], time: T.IUniform<number>) {
  const g = new T.PlaneGeometry(1, 1, 1, 32)
  g.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(spouts), 4))
  g.setAttribute('jet', new T.InstancedBufferAttribute(new Float32Array(flow), 4))
  const mat = new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 origin, jet;
      varying vec4 ribbon;
      void main(){
        float t=uv.y*jet.x;
        vec3 p=vec3(origin.x+origin.z*uv.y,origin.y+t*(jet.y-4.905*t),origin.w*uv.y);
        vec3 v=vec3(origin.z/jet.x,jet.y-9.81*t,origin.w/jet.x);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vec2 tangent=(modelViewMatrix*vec4(v,0.)).xy;
        vec2 normal=normalize(vec2(tangent.y,-tangent.x)+vec2(.0001));
        float w=jet.w*(1.35-.46*uv.y);
        float width=max(w,-eye.z*.00205/projectionMatrix[1][1]);
        eye.xy+=normal*width*(uv.x*2.-1.);
        ribbon=vec4(uv.x*2.-1.,uv.y,t+jet.z,w/width);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform float time;
      varying vec4 ribbon;
      void main(){
        float t=ribbon.z-time;
        float core=1.-smoothstep(.14,1.,abs(ribbon.x));
        float glint=.66+.21*sin(t*39.)+.13*sin(t*74.);
        float broken=mix(1.,glint,smoothstep(.04,.68,ribbon.y));
        float alpha=core*ribbon.w*(.15+.29*glint)*broken;
        gl_FragColor=vec4(.85,.927,.993,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const jets = new T.InstancedMesh(g, mat, spouts.length / 4)
  jets.name = 'clock-court-jets'
  jets.position.set(x, 0, z)
  jets.boundingSphere = new T.Sphere(new T.Vector3(0, 3, 0), 8.21)
  m.scene.add(jets)
}

// The local coordinates are in metres. Ripple trains start at the
// measured landing bands of the lower ring and the two small dishes.
// Use the spray's clock, so pausing also freezes its crests.
function waterSurface(material: T.MeshLambertMaterial, clock: T.IUniform<number>) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sprayTime = clock
    shader.vertexShader = 'varying vec2 pool;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n pool=position.xy;',
    )
    shader.fragmentShader = 'uniform float sprayTime; varying vec2 pool;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 q=pool;
        float t=sprayTime;
        float big=length(q);
        float side=length(vec2(abs(q.x)-6.42,q.y));
        float drift=sin(q.x*1.57+.49*t)+.49*cos(q.y*3.31-.78*t);
        float coarse=sin(q.y*5.2+drift*2.5+t*1.3)+.46*cos(q.x*4.6-4.2*q.y-t*1.6);
        float band=min(abs(big-2.29),abs(side-.49))+.038*coarse;
        float plane=1.-smoothstep(.032,.158,max(fwidth(q.x),fwidth(q.y)));
        float rings=sin(band*32.-t*7.3);
        float glare=smoothstep(.62,1.,rings)*exp(-2.14*abs(band))*(.31+.69*plane);
        float foam=(1.-smoothstep(.02,.22,abs(band)))*(.54+.29*coarse)*plane;
        float slope=max(0.,dot(normal,normalize(vViewPosition)));
        float fresnel=.095+.46*pow(1.-slope,3.);
        vec3 sky=mix(vec3(.155,.34,.47),vec3(.62,.834,.97),
                     smoothstep(-.78,1.24,coarse*.23+drift*.14+q.y*.37));
        outgoingLight*=.985+.034*coarse+.032*rings*plane;
        outgoingLight=mix(outgoingLight,sky,fresnel);
        outgoingLight+=vec3(.44,.73,.74)*(.31*glare+.26*foam);
        #include <opaque_fragment>
      `)
  }
}
