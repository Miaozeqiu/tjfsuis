import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { randomSource } from './wind'
import { terrain } from './land'

const tau = Math.PI * 2

// Bake the still life into a single draw. Only the lamp glass and airborne
// motes use light-emitting materials.
function props(group: T.Group) {
  const pieces: T.BufferGeometry[] = []
  function add(geometry: T.BufferGeometry, hex: string) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry
    geo.deleteAttribute('uv')
    const color = new T.Color(hex)
    const a = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i)
    geo.setAttribute('color', new T.BufferAttribute(a, 3))
    pieces.push(geo)
  }
  function pot(x: number, y: number, z: number, r: number, b: number, h: number, col: string) {
    add(new T.CylinderGeometry(r, b, h, r > 1 ? 96 : 12).translate(x, y, z), col)
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(pieces), new T.MeshLambertMaterial({ vertexColors: true }))
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    for (const piece of pieces) piece.dispose()
    pieces.length = 0
  }
  return { add, pot, finish }
}

function glow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const brush = c.getContext('2d')!
  const g = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [p, col] of [
    [0, '#fffce5ff'],
    [0.14, '#ffeb9aa8'],
    [0.4, '#ffb65948'],
    [0.66, '#ff79451a'],
    [1, '#ff6d3b00'],
  ] as const)
    g.addColorStop(p, col)
  brush.fillStyle = g
  brush.fillRect(0, 0, 128, 128)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function moonGarden(group: T.Group) {
  const random = randomSource(413)
  const { add, pot, finish } = props(group)
  pot(0, -0.12, 0, 5.85, 5.89, 0.24, '#8fbd71')
  pot(0, -0.265, 0, 5.89, 5.88, 0.06, '#ce8b49')
  pot(0, -0.457, 0, 5.86, 5.72, 0.332, '#543837')
  pot(0, -0.63, 0, 5.73, 5.64, 0.048, '#ce8640')
  pot(0, -0.721, 0, 5.58, 5.46, 0.14, '#291c32')
  for (let i = 0; i < 542; i++) {
    const a = i * 2.3999632,
      r = 5.77 * Math.sqrt(random())
    if (r < 0.85) continue
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    const h = 0.085 + 0.14 * random()
    if (i % 6 === 0) {
      pot(x, h * 0.45, z, 0.013, 0.014, h, '#5f8244')
      add(
        new T.IcosahedronGeometry(0.037 + random() * 0.033, 0).scale(1, 0.95, 0.8).translate(x, h, z),
        ['#ffd980', '#f5e2cf', '#ffad81', '#f3a593'][(i % 7) % 4],
      )
    } else {
      add(
        new T.ConeGeometry(0.024 + 0.02 * random(), h, 4).rotateZ(0.37 * random()).translate(x, h * 0.43, z),
        ['#426f47', '#a7bf56', '#d1d260', '#386442', '#728d38'][i % 5],
      )
    }
  }
  for (const [x, z, s] of [
    [-3.7, 2.01, 0.53],
    [-3.27, 2.36, 0.28],
    [3.89, 0.37, 0.637],
    [3.23, 0.65, 0.32],
    [-1.1, -3.95, 0.41],
    [1.92, 4.13, 0.277],
    [-3.3, -2.621, 0.256],
  ]) {
    add(
      new T.DodecahedronGeometry(s, 0)
        .scale(1.2, 0.765, 1)
        .rotateY(random() * tau)
        .translate(x, s * 0.22, z),
      '#b38b82',
    )
  }
  const x = -3.07,
    z = 2.75,
    m = x + 0.386
  pot(x, 0.79, z, 0.037, 0.063, 1.58, '#33233c')
  pot(x, 0.155, z, 0.082, 0.134, 0.34, '#483042')
  pot(x, 0.361, z, 0.075, 0.076, 0.09, '#f1a64e')
  add(new T.BoxGeometry(0.63, 0.069, 0.071).translate(x + 0.184, 1.547, z), '#593c34')
  pot(m, 1.44, z, 0.015, 0.015, 0.24, '#392537')
  pot(m, 1.328, z, 0.031, 0.172, 0.176, '#bb6541')
  pot(m, 1.228, z, 0.174, 0.17, 0.029, '#f5af55')
  pot(m, 0.965, z, 0.13, 0.102, 0.051, '#a9593e')
  finish()
  const bulb = new T.Mesh(new T.SphereGeometry(0.112, 15, 10), new T.MeshBasicMaterial({ color: '#fff7c5' }))
  bulb.position.set(m, 1.108, z)
  bulb.scale.y = 1.38
  group.add(bulb)
  const star = new T.Sprite(
    new T.SpriteMaterial({ map: glow(), transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  )
  star.position.copy(bulb.position)
  star.scale.setScalar(2.83)
  group.add(star)
  const light = new T.PointLight('#ffbd6f', 7.75, 5.34, 1.74)
  light.position.copy(bulb.position)
  group.add(light)
}

export function daisies(group: T.Group) {
  const random = randomSource(905)
  const { add, pot, finish } = props(group)
  for (const [cx, cz, n] of [
    [-2.41, 1.6, 9],
    [2.48, 1.17, 8],
    [4.09, 4.6, 12],
    [-4.9, 5.87, 11],
    [1.33, 7.56, 7],
    [-6.91, 0.41, 8],
    [5.65, -1.7, 9],
    [-0.4, 0.76, 4],
  ]) {
    for (let j = 0; j < n; j++) {
      const x = cx + random() * 1.6 - 0.8,
        z = cz + random() * 1.62 - 0.82
      const h = 0.49 + random() * 0.19,
        size = 0.061 + random() * 0.041
      const y = terrain(x, z) + h,
        tilt = 0.52 + random() * 0.62
      pot(x, y - 0.5 * h, z, 0.008, 0.013, h, '#6a9f39')
      for (let k = 0; k < 7; k++) {
        const a = (k * tau) / 7
        add(
          new T.SphereGeometry(size, 6, 3)
            .scale(0.64, 0.296, 0.385)
            .rotateZ(0.19)
            .translate(0.69 * size, 0, 0)
            .rotateY(a)
            .rotateX(tilt)
            .translate(x, y, z),
          j % 3 === 1 ? '#ffc02b' : '#fff9de',
        )
      }
      add(
        new T.IcosahedronGeometry(0.51 * size, 0)
          .scale(1, 0.6, 1)
          .translate(0, 0.146 * size, 0)
          .rotateX(tilt)
          .translate(x, y, z),
        '#ff9822',
      )
    }
  }
  finish()
}

export function motes() {
  const rng = randomSource(77)
  const geometry = new T.BufferGeometry()
  const points = Float32Array.from({ length: 3 * 151 }, () => rng())
  geometry.setAttribute('position', new T.BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDusk: { value: 0 }, uWind: { value: 0 } },
    vertexShader: `
      uniform float uTime,uDusk,uWind;
      varying float twinkle;
      void main(){
        float t=uTime*(.1+position.z*.244);
        vec3 pt=vec3((position.x-.5)*22.,.22+position.z*7.4,(position.y-.5)*15.);
        pt.x+=sin(t+pt.z)*.71+uWind*1.13*sin(.89*t+pt.y);
        pt.y+=.33*sin(3.*t+pt.x)+.11*cos(.57*uTime+pt.z);
        twinkle=(.25+.75*pow(.5+.5*sin(t*4.6+pt.z),3.))*mix(.58,1.,uDusk);
        vec4 eye=modelViewMatrix*vec4(pt,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((25.+75.*uDusk)*(.4+twinkle)/max(.4,-eye.z),1.,15.);
      }`,
    fragmentShader: `
      varying float twinkle;
      void main(){
        float r=length(gl_PointCoord-.5);
        float alpha=(1.-smoothstep(.03,.173,r))+.52*pow(max(0.,1.-2.*r),2.);
        gl_FragColor=vec4(1.,.91,.51,alpha*twinkle);
      }`,
  })
  const swarm = new T.Points(geometry, material)
  swarm.frustumCulled = false
  return swarm
}
