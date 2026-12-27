import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { parcel } from '../campus/binhaiPlan'
import { pattern, type Model } from '../binhai3d/model'
import type { facadeSections } from './facadeSections'
import { type artwork, type Face, type Maps, type Print, entry, framed } from './shopMaterials'

const blue = '#165f97',
  silver = '#b3b8b9',
  seal = '#292b32',
  white = '#e4e4df'
const { x, z, w, d } = parcel
const front = z + d / 2

// One label sheet for cardboard cartons, bank numbers and the pickup
// terminal. Shipping labels carry no addresses, names or tracking codes.
function labels() {
  return pattern(1024, 1024, (c) => {
    c.fillStyle = '#e8e7e2'
    c.fillRect(0, 0, 1024, 1024)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 11; i++) {
        const px = i * 90,
          py = j * 63
        c.fillStyle = i === 5 || j === 5 ? '#205483' : '#e8e7e2'
        c.fillRect(px, py, 90, 63)
        c.fillStyle = i === 5 || j === 5 ? '#e6e8ed' : '#284557'
        c.font = 'bold 36px sans-serif'
        c.fillText(String((5 - j) * 11 + i + 1).padStart(2, '0'), px + 45, py + 32)
      }
    for (let j = 0; j < 4; j++) {
      const px = 4 + 249 * j
      c.fillStyle = '#f6f3eb'
      c.fillRect(px, 392, 242, 167)
      c.fillStyle = '#252526'
      for (let i = 0; i < 67; i++) {
        c.fillRect(px + 10 + 3.35 * i, 403, 1 + ((i * 7 + j) % 3), 41)
      }
      c.fillRect(px + 9, 455, 222, 2)
      c.fillRect(px + 9, 508, 222, 2)
      c.font = 'bold 27px sans-serif'
      c.fillText(['易碎', '轻放', '向上', '防潮'][j], px + 121, 483)
      for (let k = 0; k < 4; k++) c.fillRect(px + 18, 516 + k * 9, 120 + 12 * k, 3)
    }
    c.fillStyle = '#13375b'
    c.fillRect(0, 568, 482, 456)
    c.fillStyle = '#bfddf3'
    c.font = 'bold 48px sans-serif'
    c.fillText('自助取件', 241, 624)
    c.fillRect(63, 676, 351, 2)
    c.fillStyle = '#7096b3'
    for (let i = 0; i < 9; i++) c.fillRect(92 + (i % 3) * 103, 711 + Math.floor(i / 3) * 79, 91, 67)
    c.fillStyle = 'white'
    c.font = 'bold 38px sans-serif'
    for (let i = 0; i < 9; i++) c.fillText(String(i + 1), 138 + (i % 3) * 103, 746 + Math.floor(i / 3) * 79)
    return
  })
}

function racks(f: Face, print: Print, start: number, depth: number, rows: number, face: boolean) {
  const { frameBar: bar, detail, shell } = f
  for (let i = 0; i <= 4; i++) {
    const u = start + (i - 2) * 1.673
    for (const s of [-1, 1]) {
      bar(u, 1.499, depth + s * 0.327, 0.061, 2.891, 0.063, '#506776')
      if (face)
        for (let j = 0; j < 24; j++) detail(u, 0.361 + j * 0.106, depth + 0.361, 0.017, 0.039, 0.006, seal)
    }
  }
  for (let j = 0; j < rows; j++) {
    const y = (rows === 3 ? 0.761 : 0.369) + j * 0.714
    bar(start, y, depth, 6.819, 0.071, 0.748, '#9b9da0')
    bar(start, y, depth + 0.381, 6.818, 0.083, 0.031, '#305375')
    for (let i = 0; i < 12; i++) {
      const seed = i * 3 + j * 17
      const u = start + (i - 5.5) * 0.556
      const h = 0.215 + 0.062 * ((seed * 7) % 6),
        width = 0.392 + 0.026 * (seed % 4)
      const pos = y + 0.036 + h / 2,
        outer = depth + 0.209 + 0.087 * Math.sin(seed * 12.12)
      const tone = ['#b28860', '#bda77f', '#916f4e', '#d0b995', '#b59371'][(seed + j) % 5]
      shell(u, pos, outer - 0.216, width, h, 0.432, tone)
      if (!face) continue
      const tape = (i + j) % 3 === 2 ? '#927043' : '#d6b280'
      detail(u - 0.054, pos, outer + 0.003, 0.052, h, 0.008, tape)
      detail(u - 0.054, pos + h / 2 + 0.002, outer - 0.216, 0.052, 0.007, 0.437, tape)
      detail(u, pos + h / 2 - 0.044, outer + 0.002, width, 0.006, 0.007, '#795e48')
      const sx = 6 + 249 * ((i + j) % 4)
      print('parcelLabels', u + 0.081, pos, outer + 0.011, 0.139, 0.097, [sx, 394, sx + 238, 557])
    }
  }
}

function lockers(f: Face, print: Print) {
  const { frameBar: bar, shell, detail } = f
  shell(9.85, 1.477, 0.433, 7.192, 2.948, 1.144, '#37414d')
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 6; j++) {
      const a = 6.71 + i * 0.628,
        b = 0.37 + j * 0.428
      if (i === 5 && (j === 2 || j === 3)) continue
      const dark = i === 5 || j === 5
      bar(a, b, 1.027, 0.614, 0.412, 0.076, dark ? blue : '#d9deda')
      bar(a + 0.19, b, 1.069, 0.111, 0.039, 0.024, '#344554')
      detail(a + 0.19, b + 0.017, 1.082, 0.11, 0.009, 0.016, '#b9bab6')
      for (const h of [-0.128, 0.128]) detail(a - 0.288, b + h, 1.073, 0.017, 0.06, 0.017, silver)
      print('parcelLabels', a - 0.192, b + 0.097, 1.072, 0.132, 0.088, [
        i * 90 + 2,
        j * 63 + 2,
        i * 90 + 88,
        j * 63 + 61,
      ])
      if (j === 5)
        for (let k = 0; k < 3; k++)
          detail(a + 0.064, b - 0.116 + 0.036 * k, 1.071, 0.263, 0.013, 0.01, '#193c56')
    }
  bar(9.85, 1.445, 1.051, 0.608, 0.847, 0.107, '#1d2836')
  print('parcelLabels', 9.85, 1.541, 1.108, 0.487, 0.443, [0, 569, 481, 1023])
  bar(9.85, 1.204, 1.116, 0.187, 0.042, 0.041, '#4b6271')
  bar(9.85, 1.178, 1.135, 0.146, 0.021, 0.009, '#879785')
  bar(9.85, 2.755, 1.079, 7.059, 0.058, 0.17, silver)
}

export function parcelInterior(
  m: Model,
  section: ReturnType<typeof facadeSections>,
  decals: ReturnType<typeof artwork>,
  maps: Maps,
) {
  maps.parcelLabels = labels()
  const f = section.position(x, front, 0),
    print = decals.at(x, front, 0)
  const { shell, frameBar: bar, detail } = f
  shell(0, 2.37, -d + 0.183, w, 4.74, 0.366, '#cdcabc')
  shell(0, 4.001, -0.23, w, 1.568, 0.46, '#cccac2')
  shell(0, 0.054, -5.89, 27.62, 0.108, 11.59, '#a49d91')
  shell(0, 3.268, -5.92, 27.861, 0.147, 11.67, '#c4c5b9')
  for (const s of [-1, 1]) {
    const side = section.position(x + (s * w) / 2, z, (s * Math.PI) / 2)
    side.shell(0, 0.75, -0.183, d, 1.5, 0.365, '#cac7bc')
    side.shell(0, 3.949, -0.183, d, 1.706, 0.365, '#cac7bc')
    side.shell(0, 0.277, -0.014, d, 0.554, 0.113, '#737577')
    for (const a of [-1, 1]) side.shell(a * 5.15, 2.34, -0.183, 1.7, 1.867, 0.365, '#c8c6bd')
    framed(side, 0, 1.511, 8.615, 1.596, -0.184, 8)
    side.shell(0, 1.472, -0.043, 8.811, 0.072, 0.434, white)
    shell(s * 10.019, 1.622, -0.187, 7.963, 3.244, 0.374, '#a7a7a4')
    shell(s * 5.985, 1.617, -0.22, 0.225, 3.23, 0.675, white)
    shell(s * 4.112, 0.378, -0.21, 3.527, 0.756, 0.444, '#797c7b')
    framed(f, s * 4.112, 0.756, 3.521, 2.448, -0.161, 3)
    bar(s * 4.112, 1.81, -0.081, 3.42, 0.363, 0.058, blue)
    m.sign(
      x + s * 4.112,
      1.81,
      front - 0.041,
      s > 0 ? '自助取件 →' : '← 寄件服务',
      2.311,
      0.336,
      0,
      '',
      white,
    )
    for (let j = 0; j < 3; j++) racks(f, print, 6.13 * s, -3.28 - 3.24 * j, 4, false)
    for (let j = 0; j < 6; j++) bar(s * 10.799, 1.312, -1.3 - 1.795 * j, 0.129, 2.525, 0.154, '#6a7077')
  }
  entry(f, 0, 4.606, -0.161, 0.109, 3.095, 4)
  bar(0, 1.162, -0.051, 4.566, 0.108, 0.025, blue)
  bar(0, 2.966, -0.057, 4.576, 0.427, 0.174, blue)
  m.sign(x, 2.979, front + 0.038, '快递站', 2.366, 0.428, 0, '', white)
  for (let j = 0; j < 4; j++)
    for (let i = -4; i <= 4; i++) {
      const u = 2.93 * i,
        v = -1.95 - 2.62 * j
      bar(u, 3.081, v, 1.781, 0.123, 0.342, '#767a7d')
      bar(u, 3.011, v, 1.667, 0.044, 0.294, '#fff4d2')
    }
  for (let i = -4; i <= 4; i++) bar(i * 3.06, 1.68, -11.479, 0.1, 3.163, 0.082, '#747777')
  racks(f, print, -9.8, 0.477, 3, true)
  shell(-9.8, 0.51, 1.287, 6.282, 1.016, 0.772, '#b5c0c5')
  shell(-9.8, 1.071, 1.29, 6.42, 0.109, 0.892, blue)
  for (let i = 0; i < 6; i++) {
    const u = -12.4 + 1.04 * i
    bar(u, 0.57, 1.683, 1.028, 0.782, 0.031, '#c3c5c2')
    detail(u, 0.965, 1.691, 1.03, 0.021, 0.055, silver)
  }
  for (const u of [-11.722, -8.038]) {
    bar(u, 1.248, 1.322, 0.075, 0.239, 0.092, seal)
    bar(u, 1.462, 1.324, 0.598, 0.334, 0.058, seal)
    detail(u, 1.462, 1.359, 0.54, 0.288, 0.021, '#364657')
    bar(u + 0.389, 1.177, 1.383, 0.125, 0.112, 0.181, '#37383a')
  }
  lockers(f, print)
  courier(m, decals)
}

// G05–07. The two longitudinal ends carry different equipment. Keep
// the photographed panel cutouts clear of the foreground and number plate.
function courier(m: Model, decals: ReturnType<typeof artwork>) {
  const group = new T.Group()
  group.name = 'parcel-robot'
  const cx = x - 12,
    cz = front + 4.8
  group.position.set(cx, 0, cz)
  const opaque: T.BufferGeometry[] = [],
    reflective: T.BufferGeometry[] = [],
    moulded: T.BufferGeometry[] = []
  const black = '#141921',
    dark = '#262931',
    shell = '#eaeae4'
  function part(geometry: T.BufferGeometry, col: string, batch = moulded) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (g !== geometry) geometry.dispose()
    g.deleteAttribute('uv')
    const n = g.attributes.position.count
    const c = new T.Color(col)
    const colors = new T.BufferAttribute(new Float32Array(n * 3), 3)
    for (let i = 0; i < n; i++) colors.setXYZ(i, c.r, c.g, c.b)
    g.setAttribute('color', colors)
    batch.push(g)
  }
  function box(
    a: number,
    y: number,
    b: number,
    w: number,
    h: number,
    d: number,
    r: number,
    c: string,
    batch = moulded,
  ) {
    const g = r ? new RoundedBoxGeometry(w, h, d, r > 0.12 ? 3 : 1, r) : new T.BoxGeometry(w, h, d)
    part(g.translate(a, y, b), c, batch)
  }
  function disc(
    a: number,
    y: number,
    b: number,
    r: number,
    h: number,
    c: string,
    axis = 'y',
    batch = opaque,
  ) {
    const g = new T.CylinderGeometry(r, r, h, 24)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    part(g.translate(a, y, b), c, batch)
  }
  box(0, 0.347, 0, 2.074, 0.251, 0.986, 0.093, dark, opaque)
  box(0, 0.86, 0, 2.182, 1.104, 1.059, 0.176, shell)
  // Broad polished covers on the front and rear, with white shoulder fillets.
  for (const s of [-1, 1]) {
    box(s * 0.998, 0.838, 0, 0.238, 1.12, 0.779, 0.112, black, reflective)
    box(s * 1.116, 0.737, 0, 0.009, 0.009, 0.756, 0, '#656970')
    box(s * 1.117, 0.506, 0, 0.063, 0.145, 0.226, 0.021, seal, opaque)
    box(s * 1.152, 0.506, 0, 0.019, 0.086, 0.18, 0.013, '#0e1013', reflective)
    box(s * 1.101, 0.246, 0, 0.084, 0.069, 0.924, 0.034, dark, opaque)
    for (const p of [-1, 1]) {
      box(s * 1.113, 0.511, p * 0.299, 0.038, 0.257, 0.102, 0.024, s < 0 ? '#d9dbdc' : '#bf3231')
      box(s * 1.134, 0.504, p * 0.299, 0.018, 0.212, 0.074, 0.013, '#393e47', reflective)
      for (let k = 0; k < 3; k++)
        disc(
          s * 1.151,
          0.436 + 0.069 * k,
          0.299 * p,
          0.023,
          0.014,
          s < 0 ? '#afb7b9' : '#bc4243',
          'x',
          reflective,
        )
      const a = p * 0.714
      disc(a, 0.283, 0.493 * s, 0.279, 0.182, '#141719', 'z')
      disc(a, 0.283, 0.583 * s, 0.192, 0.027, '#353841', 'z')
      disc(a, 0.283, 0.603 * s, 0.163, 0.027, '#1d2025', 'z')
      disc(a, 0.283, 0.622 * s, 0.054, 0.017, silver, 'z')
      for (let j = 0; j < 7; j++) {
        const theta = (j * 2 * Math.PI) / 7
        part(
          new T.BoxGeometry(0.035, 0.131, 0.029)
            .rotateZ(-theta + 0.167)
            .translate(a + 0.107 * Math.sin(theta), 0.283 + 0.107 * Math.cos(theta), s * 0.625),
          dark,
        )
      }
    }
    box(0.087, 0.731, s * 0.531, 1.618, 0.012, 0.006, 0, '#9d9c96')
    box(0.098, 0.977, s * 0.533, 1.588, 0.669, 0.017, 0.008, '#233c55')
    // Reproject the blue door graphic onto four separately framed panels.
    const print = decals.at(cx, cz, s > 0 ? 0 : Math.PI)
    print('G05', s * 0.098, 0.977, 0.546, 1.554, 0.645, [392, 93, 527, 70, 527, 195, 393, 254])
    for (const j of [-1, 0, 1]) box(0.098 + 0.397 * j, 0.977, s * 0.551, 0.008, 0.651, 0.011, 0, '#1a293b')
    for (let j = 0; j < 5; j++)
      box(-0.795, 0.833 + 0.032 * j, 0.53 * s, 0.114, 0.018, 0.014, 0.006, black, opaque)
    box(-0.608, 1.379, s * 0.454, 0.135, 0.029, 0.081, 0.011, '#56a38f')
  }
  box(-1.14, 0.373, 0, 0.105, 0.041, 0.246, 0.02, dark, opaque)
  disc(-1.135, 0.32, 0, 0.068, 0.097, black)
  box(-1.118, 1.164, 0, 0.027, 0.147, 0.45, 0.013, '#171b22', reflective)
  box(1.115, 1.004, 0, 0.048, 0.355, 0.509, 0.022, '#161c2a', reflective)
  decals.at(cx, cz, Math.PI / 2)('G06', 0, 1.005, 1.142, 0.465, 0.281, [79, 95, 516, 94, 492, 315, 88, 315])
  box(-0.637, 1.424, 0, 0.65, 0.065, 0.677, 0.031, black)
  const cap = new T.CylinderGeometry(0.226, 0.378, 0.199, 8).scale(1, 1, 0.918).translate(-0.633, 1.535, 0)
  part(cap, dark)
  box(-0.923, 1.515, 0, 0.083, 0.163, 0.257, 0.033, black, reflective)
  for (const s of [-1, 1]) disc(-0.97, 1.533, s * 0.068, 0.033, 0.034, '#243746', 'x', reflective)
  disc(-0.633, 1.669, 0, 0.172, 0.102, black)
  disc(-0.633, 1.742, 0, 0.118, 0.116, '#bdc1c5')
  disc(-0.633, 1.796, 0, 0.12, 0.023, dark)
  for (const [i, geos] of [opaque, reflective, moulded].entries()) {
    const g = mergeGeometries(geos)
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: [0.74, 0.158, 0.37][i],
      metalness: [0.08, 0.316, 0.139][i],
      envMapIntensity: i === 1 ? 1.53 : 0.64,
    })
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    geos.forEach((g) => g.dispose())
  }
  m.scene.add(group)
}
