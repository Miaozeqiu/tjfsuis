import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type Model, pattern, pi } from '../binhai3d/model'
import { Joinery } from './entrance'

// The inscriptions and their shallow relief share one continuous render
// surface. All coordinates below are distances along the wall, in metres.
export function historyFace(span: number, limit?: number) {
  // Two rows keep the same texel density on either side of the badge
  // without requiring an 8192-pixel texture on smaller devices.
  const map = pattern(4096, 1024, (c) => {
    for (let row = 0; row < 2; row++) {
      c.save()
      c.translate(-4096 * row, 512 * row)
      c.scale(2, 1)
      paint(c)
      c.restore()
    }
  }, limit)
  function paint(c: CanvasRenderingContext2D) {
    const plaster = c.createLinearGradient(0, 0, 0, 512)
    for (const [v, tint] of [
      [0, '#ffffff'],
      [0.12, '#e8dac3'],
      [0.18, '#faefda'],
      [0.74, '#eee3cd'],
      [0.93, '#dfd6c6'],
      [1, '#c1bfb4'],
    ] as const)
      plaster.addColorStop(v, tint)
    c.fillStyle = plaster
    c.fillRect(0, 0, 4096, 512)
    // Uneven vertical runs in the limewash and a darker splash zone.
    let seed = 45
    const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 4600; i++) {
      const y = 512 * roll()
      c.fillStyle = roll() < 0.35 ? '#756e5105' : '#fffffe0b'
      c.fillRect(4096 * roll(), y, 2 + roll() * 7, roll() * 150)
    }
    c.translate(2048, 512)
    c.scale(4096 / span / 100, 1.28)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    function inscription(title: string, u: number, y: number, width: number, size = 23) {
      c.font = 'bold ' + size + 'px "Arial Narrow", Arial, "PingFang SC", sans-serif'
      const x = 100 * u,
        top = -100 * y,
        max = width * 100
      c.save()
      c.translate(x, top)
      c.scale(max / c.measureText(title).width, 1)
      c.shadowColor = 'rgba(47,35,23,0.4)'
      c.shadowBlur = 1.15
      c.shadowOffsetX = 1.65
      c.shadowOffsetY = 1.25
      c.fillStyle = '#645445'
      c.fillText(title, 0.8, 1)
      c.shadowColor = 'transparent'
      c.fillStyle = '#16110d'
      c.fillText(title, 0, 0)
      c.restore()
    }
    // The two separate chronologies flank the clock in the reference.
    // https://xxgk.tjfsu.edu.cn/info/1022/1301.htm
    function milestone(x: number, y: number, year: number, name: string, until?: number, size = 32) {
      const label = 0.185 * name.length
      const w = size / 48
      const centre = until ? x : x + w / 2
      const start = centre - label / 2
      inscription(String(year), start - w / 2 - 0.05, y + size * 0.0036, w, size)
      inscription(name, centre, y + 0.092, label, 19)
      if (until) inscription(String(until), start + label + w / 2 + 0.05, y + size * 0.0036, w, size)
      c.fillStyle = '#261b10'
      c.fillRect(100 * start, -100 * y + 0.5, label * 100, 1.6)
    }
    milestone(-2.69, 2.42, 1921, '天津工商大学时期', 1948, 35)
    milestone(-2.63, 2.1, 1948, '津沽大学时期', 1952, 28)
    milestone(-2.95, 1.79, 1952, '天津师范学院、天津师范大学', 1960, 24)
    milestone(-2.74, 1.43, 1960, '河北大学天津时期', 1970)
    milestone(2.91, 2.63, 1964, '秦皇岛外语专科学校', 1965, 28)
    milestone(2.57, 2.32, 1965, '河北外国语专科学校', 1969, 28)
    milestone(2.92, 2.02, 1969, '天津外国语专科学校', 1974, 26)
    milestone(2.66, 1.65, 1974, '天津外国语学院', 2010, 36)
    milestone(3.12, 1.28, 2010, '天津外国语大学')

    const inscriptions: [string, number, number, number][] = [
      ['Université des langues étrangères de Tianjin', -7.04, 2.82, 5.32],
      ['天津外国語大学', -6.03, 2.45, 1.85],
      ['Тяньжинь гадаад хэлний их сургууль', -9.88, 2.415, 5.17],
      ['천진외국어대학교', -9.72, 2.024, 1.76],
      ['Fremdsprachenuniversität Tianjin', -12.49, 2.024, 3.27],
      ['Tianjin Foreign Studies University', -6.75, 2.04, 3.67],
      ['جامعة تيانجين للدراسات الأجنبية', -15.25, 1.59, 3.43],
      ['Universitas Studi Asing Tianjin', -11.23, 1.59, 3.96],
      ['Universidade de Estudos Estrangeiros de Tianjin', -6.65, 1.59, 4.68],
      ['Тяньцзиньский университет иностранных языков', -16.03, 1.15, 6.81],
      ['Universidad de Estudios Extranjeros de Tianjin', -8.43, 1.23, 6.98],
      ['Trường Đại học Ngoại ngữ Thiên Tân', -18.32, 0.71, 5.82],
      ['Università di Studi Stranieri di Tianjin', -12.15, 0.76, 5.85],
      ['Tianjin Yabancı Diller Üniversitesi', -6.4, 0.78, 4.69],
      ['มหาวิทยาลัยภาษาต่างประเทศเทียนจิน', 7.65, 2.77, 4.09],
      ['थ्येनचिन विदेशी भाषा विश्वविद्यालय', 7.86, 2.37, 4.94],
      ['Tianjin Dil Universiteti', 11.68, 2.31, 2.194],
      ['دانشگاه مطالعات خارجی تیانجین', 6.96, 1.96, 4.63],
      ['Tianjinin vieraiden kielten yliopisto', 11.98, 1.96, 4.578],
      ['Uniwersytet Języków Obcych w Tiencinie', 7.92, 1.55, 6.55],
      ['Universiti Pengajian Bahasa Asing Tianjin', 14.33, 1.54, 5.69],
      ['Universiteit voor Vreemde Talen van Tianjin', 7.46, 1.18, 6.28],
      ['Πανεπιστήμιο Ξένων Γλωσσών της Τιαντζίν', 14.99, 1.17, 7.959],
      ['Universitetet for fremmedspråk i Tianjin', 7.02, 0.76, 5.75],
      ['Chuo Kikuu cha Lugha za Kigeni cha Tianjin', 14.16, 0.76, 7.93],
      ['天津外国语大学', 19.7, 0.76, 2.27],
    ]
    for (const row of inscriptions) inscription(...row)
  }
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function bronzeSeal(c: CanvasRenderingContext2D, ink = '#17140f', relief = '#ffeac0') {
  c.save()
  c.translate(256, 256)
  c.fillStyle = ink
  c.fillRect(-256, -256, 512, 512)
  c.strokeStyle = relief
  c.lineWidth = 6
  for (const r of [249, 183]) {
    c.beginPath()
    c.arc(0, 0, r, 0, pi * 2)
    c.stroke()
  }
  function lettering(text: string, sweep: number, bottom = false) {
    c.font = bottom ? 'bold 40px "Songti SC", serif' : 'bold 32px Arial, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = relief
    for (let j = 0; j < text.length; j++) {
      c.save()
      c.rotate((j / (text.length - 1) - 0.5) * sweep)
      c.fillText(text[j], 0, bottom ? 215 : -215)
      c.restore()
    }
  }
  lettering('TIANJIN FOREIGN STUDIES UNIVERSITY', 3.88)
  lettering('天津外国语大学', -1.86, true)
  // A clock tower with paired piers against a pale enamel centre.
  c.fillStyle = relief
  c.beginPath()
  c.arc(0, 0, 178, 0, pi * 2)
  c.fill()
  c.fillStyle = ink
  c.strokeStyle = ink
  c.lineWidth = 3
  for (let i = 0; i < 8; i++) {
    c.rotate(pi / 4)
    c.fillRect(-1.4, 131, 2.8, 42)
  }
  for (const r of [117, 91]) {
    c.lineWidth = r === 117 ? 21 : 6
    c.beginPath()
    c.arc(0, 3, r, pi * 1.13, pi * 1.87)
    c.stroke()
  }
  c.beginPath()
  c.arc(0, -4, 73, pi, 2 * pi)
  c.lineTo(73, 58)
  c.lineTo(-73, 58)
  c.fill()
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fillRect(91, -5, 17, 48)
    for (let k = 0; k < 4; k++) c.fillRect(76 + k * 3, -43 + 10 * k, 49 - k * 6, 6)
    for (let k = 0; k < 3; k++) c.fillRect(85 - k * 4, 47 + 10 * k, 29 + k * 9, 6)
    c.fillRect(79, 77, 66, 19)
    c.beginPath()
    c.moveTo(0, 65)
    c.lineTo(61, 65)
    c.lineTo(78, 99)
    c.lineTo(0, 99)
    c.fill()
    c.restore()
  }
  c.strokeStyle = relief
  c.lineWidth = 6
  for (const r of [53, 43]) {
    c.beginPath()
    c.arc(0, -7, r, 0, 2 * pi)
    c.stroke()
  }
  c.beginPath()
  c.moveTo(0, -44)
  c.lineTo(0, -7)
  c.lineTo(-25, 11)
  c.stroke()
  c.restore()
}

// Profiles of the freestanding metal letters. Local +Z points out towards
// the photographer. The bevel catches the morning sun on the top strokes.
function glyphs() {
  function polygon(points: number[][]) {
    return new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  }
  const i = polygon([
    [0, 0],
    [0.58, 0],
    [0.58, 0.14],
    [0.39, 0.14],
    [0.39, 0.86],
    [0.58, 0.86],
    [0.58, 1],
    [0, 1],
    [0, 0.86],
    [0.19, 0.86],
    [0.19, 0.14],
    [0, 0.14],
  ])
  const heart = new T.Shape()
    .moveTo(0.47, 0)
    .bezierCurveTo(0.35, 0.21, 0, 0.39, 0, 0.71)
    .bezierCurveTo(0, 1.05, 0.3, 1.11, 0.47, 0.86)
    .bezierCurveTo(0.64, 1.11, 0.94, 1.05, 0.94, 0.71)
    .bezierCurveTo(0.94, 0.39, 0.59, 0.21, 0.47, 0)
  const t = polygon([
    [0.28, 0],
    [0.5, 0],
    [0.5, 0.82],
    [0.78, 0.82],
    [0.78, 1],
    [0, 1],
    [0, 0.82],
    [0.28, 0.82],
  ])
  const f = polygon([
    [0, 0],
    [0.22, 0],
    [0.22, 0.4],
    [0.63, 0.4],
    [0.63, 0.58],
    [0.22, 0.58],
    [0.22, 0.82],
    [0.69, 0.82],
    [0.69, 1],
    [0, 1],
  ])
  const s = new T.Shape()
    .moveTo(0.72, 0.72)
    .bezierCurveTo(0.71, 1.13, 0.01, 1.12, 0.01, 0.72)
    .bezierCurveTo(0.01, 0.37, 0.51, 0.47, 0.51, 0.28)
    .bezierCurveTo(0.51, 0.14, 0.23, 0.13, 0.21, 0.31)
    .lineTo(0, 0.31)
    .bezierCurveTo(0, -0.13, 0.74, -0.09, 0.74, 0.28)
    .bezierCurveTo(0.74, 0.64, 0.22, 0.55, 0.22, 0.73)
    .bezierCurveTo(0.22, 0.87, 0.49, 0.87, 0.51, 0.72)
    .closePath()
  const u = new T.Shape()
    .moveTo(0, 1)
    .lineTo(0, 0.35)
    .bezierCurveTo(0, -0.12, 0.77, -0.12, 0.77, 0.35)
    .lineTo(0.77, 1)
    .lineTo(0.55, 1)
    .lineTo(0.55, 0.36)
    .bezierCurveTo(0.55, 0.12, 0.22, 0.12, 0.22, 0.36)
    .lineTo(0.22, 1)
    .closePath()
  return [i, heart, t, f, s, u]
}

export function monument(m: Model, rear: number, mid: number) {
  const metal = new Joinery()
  const x = rear + 0.28,
    y = 2.18
  metal.add(new T.CylinderGeometry(0.81, 0.81, 0.15, 64).rotateZ(pi / 2), x, y, mid, '#715234')
  metal.add(new T.TorusGeometry(0.8, 0.027, 6, 64).rotateY(pi / 2), x + 0.077, y, mid, '#f8e1a2')
  metal.finish(
    m.scene,
    'west-court-bronze',
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.53,
      roughness: 0.32,
    }),
  )
  const step = new Joinery()
  for (const [i, h] of [0.126, 0.252].entries()) {
    step.box(rear + 0.67 - i * 0.16, h / 2, mid, 1.06 - i * 0.32, h, 13.02, '#b5afa2')
    step.box(rear + 0.68 - i * 0.16, h - 0.02, mid, 1.09 - i * 0.32, 0.043, 13.04, '#e1decd')
  }
  const blue = '#223367',
    px = rear + 1.57,
    pz = mid + 2.75
  step.box(px, 0.124, pz, 0.62, 0.2, 5.79, blue)
  step.box(px, 0.031, pz, 0.59, 0.06, 5.76, '#212534')
  step.box(px, 0.225, pz, 0.635, 0.028, 5.8, '#747c96')
  step.finish(
    m.scene,
    'west-court-steps',
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
  )
  m.obstacles.push({ x: rear + 0.67, z: mid, w: 1.06, d: 13.04, h: 0.26 })
  m.obstacles.push({ x: px, z: pz, w: 0.62, d: 5.79, h: 1.32 })

  let offset = 2.65,
    heart = 0
  const parts = glyphs().map((shape, index) => {
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 9,
    })
    const color = new T.Color(index === 1 ? '#ce302b' : '#202d6d')
    const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', colors)
    g.scale(1.06, 1.01, 1)
    g.computeBoundingBox()
    const width = g.boundingBox!.max.x - g.boundingBox!.min.x
    g.rotateY(pi / 2).translate(px - 0.11, 0.254, pz + offset)
    if (index === 1) heart = pz + offset - width / 2
    offset -= width + 0.066
    return g
  })
  const letters = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.31,
      metalness: 0.25,
    }),
  )
  letters.name = 'west-court-letters'
  letters.castShadow = letters.receiveShadow = true
  m.scene.add(letters)
  for (const part of parts) part.dispose()

  // Brass roundel, the smaller print on the heart and plinth legend use
  // the same material, with no additional draw call for the two small marks.
  const labels = pattern(1024, 512, (c) => {
    bronzeSeal(c)
    c.save()
    c.translate(540, 8)
    c.scale(0.75, 0.75)
    bronzeSeal(c, '#ce302b', '#fff4d6')
    c.restore()
    c.fillStyle = blue
    c.fillRect(512, 406, 512, 106)
    c.textAlign = 'center'
    c.fillStyle = '#e5e4d7'
    c.font = 'bold 46px "Songti SC", serif'
    c.fillText('天津外国语大学', 768, 459)
    c.font = 'bold 16px Arial'
    c.fillText('TIANJIN FOREIGN STUDIES UNIVERSITY', 768, 483)
  })
  function badge(g: T.BufferGeometry, u: number, v: number, w: number, h: number) {
    const uv = g.attributes.uv
    for (let j = 0; j < uv.count; j++)
      uv.setXY(j, (u + w * uv.getX(j)) / 1024, 1 - (v + h * (1 - uv.getY(j))) / 512)
    return g.rotateY(pi / 2)
  }
  const marks = [
    badge(new T.CircleGeometry(0.79, 64), 0, 0, 512, 512).translate(x + 0.081, y, mid),
    badge(new T.CircleGeometry(0.252, 44), 540, 8, 384, 384).translate(px + 0.13, 0.834, heart),
    badge(new T.PlaneGeometry(0.89, 0.184), 516, 410, 504, 96).translate(px + 0.314, 0.122, heart),
  ]
  const seal = new T.Mesh(
    mergeGeometries(marks),
    new T.MeshStandardMaterial({
      map: labels,
      roughness: 0.64,
      metalness: 0.08,
    }),
  )
  seal.name = 'west-court-seal'
  seal.receiveShadow = true
  m.scene.add(seal)
  for (const mark of marks) mark.dispose()
}
