import { serviceBays, bayCentre } from '../campus/services'
import { clinic } from './services'
import { awning } from './arcadeDecor'
import { biscuit, enamel } from './enamel'
import { florist, shopfront, shopPaint } from './shopfront'
import { reflectionGLSL } from './reflection'
import * as T from 'three'
import { Model, pattern, pi } from './model'

// The first four bays follow M04. Remaining shop names and displays
// are illustrative, using the sight lines of P32 and the counter in P41.
const row = [
  ...serviceBays.map(([name, color], i) => [name, color, i === 3 ? 'market' : 'phone'] as const),
  ['洗衣', '#398b97', 'care'],
  ['花店', '#b15c75', 'flowers'],
  ['便利店', '#197668', 'market'],
  ['书店', '#3e607d', 'books'],
  ['咖啡', '#513039', 'coffee'],
  ['烘焙', '#b34a37', 'bread'],
  ['鲜果', '#377d58', 'fruit'],
  ['茶饮', '#207b7d', 'coffee'],
] as const
const ivory = '#fff2ce',
  iron = '#303449',
  wood = '#b7683c'
const goods = ['#f7bd42', '#ed7040', '#5eb1ac', '#fff2c2', '#ca4440', '#4d7fa5', '#9ab550']

function fascia(name: string, paint: string, kind: string) {
  return pattern(768, 96, (c) => {
    c.fillStyle = paint
    c.fillRect(0, 0, 768, 96)
    c.strokeStyle = '#ffe8ab'
    c.lineWidth = 2
    c.strokeRect(6, 5, 756, 86)
    c.fillStyle = ivory
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 62px "PingFang SC",sans-serif'
    const letters = [...name]
    const start = 384 - (letters.length - 1) * 50 + 30
    const round = kind === 'coffee'
    for (const [i, text] of letters.entries()) {
      const x = start + i * 100
      if (round) {
        c.fillStyle = '#251d28'
        c.beginPath()
        c.arc(x, 52, 38, 0, pi * 2)
        c.fill()
        c.fillStyle = ivory
        c.beginPath()
        c.arc(x, 48, 38, 0, pi * 2)
        c.fill()
        c.fillStyle = i ? '#196951' : '#c74b26'
        c.font = '900 52px "PingFang SC",sans-serif'
      }
      c.fillText(text, x, 51)
    }
    // Small painted pictograms remain recognisable across the street.
    c.translate(start - 96, 49)
    c.fillStyle = ivory
    c.strokeStyle = ivory
    c.lineWidth = 5
    c.lineCap = 'round'
    const circle = (x: number, y: number, r: number) => {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * pi)
      c.fill()
    }
    if (kind === 'phone') {
      c.beginPath()
      c.roundRect(-15, -25, 30, 50, 6)
      c.stroke()
      circle(0, 16, 2)
      c.fillRect(-6, -19, 12, 3)
    } else if (kind === 'coffee') {
      c.beginPath()
      c.arc(15, 0, 9, 0, 2 * pi)
      c.stroke()
      c.beginPath()
      c.roundRect(-21, -9, 37, 27, 8)
      c.fill()
      for (const x of [-12, 0, 12]) c.fillRect(x - 3, -22, 4, 9)
      c.fillRect(-24, 21, 46, 4)
    } else if (kind === 'books') {
      for (const s of [-1, 1]) {
        c.beginPath()
        c.moveTo(2 * s, -15)
        c.lineTo(25 * s, -22)
        c.lineTo(25 * s, 15)
        c.lineTo(2 * s, 22)
        c.fill()
      }
    } else if (kind === 'bread') {
      for (let j = -1; j <= 1; j++) circle(j * 16, j ? 0 : -7, 14)
      c.fillRect(-25, 1, 50, 14)
    } else if (kind === 'flowers' || kind === 'fruit') {
      for (let i = 0; i < 5; i++) circle(Math.cos(i * 1.257) * 15, Math.sin(i * 1.257) * 15, 10)
      c.fillStyle = '#ffd050'
      circle(0, 0, 9)
    } else {
      c.beginPath()
      c.arc(0, -6, 15, pi, 2 * pi)
      c.stroke()
      c.fillRect(-22, -8, 44, 26)
    }
  })
}

function chalk(m: Model, x: number, z: number, text: string) {
  const tile = m.tile('menu-' + text, () =>
    pattern(192, 288, (c) => {
      c.fillStyle = '#254641'
      c.fillRect(0, 0, 192, 288)
      c.strokeStyle = '#d5c49d'
      c.lineWidth = 3
      c.strokeRect(6, 6, 180, 276)
      c.fillStyle = ivory
      c.font = 'bold 31px serif'
      c.textAlign = 'center'
      c.fillText(text, 96, 52)
      c.fillStyle = '#fcbb68'
      c.fillRect(26, 70, 140, 3)
      c.font = '23px serif'
      const items =
        text === '今日茶饮'
          ? ['红茶', '茉莉', '乌龙']
          : text === '今日咖啡'
            ? ['拿铁', '美式', '摩卡']
            : ['吐司', '可颂', '蛋挞']
      items.forEach((v, i) => {
        c.fillText(v, 76, 117 + i * 55)
        c.fillRect(129, 107 + i * 55, 22, 3)
      })
    }),
  )
  m.box(x, 0.77, z, 0.115, 1.19, 0.83, wood)
  m.wall(x - 0.064, z, 0.23, 0.72, 1.07, -pi / 2, tile, '#ffffff')
  for (const s of [-1, 1]) m.box(x + 0.12, 0.65, z + s * 0.37, 0.09, 1.32, 0.083, '#663837', 0, 0.22)
  m.obstacles.push({ x, z, w: 0.38, d: 0.86, h: 1.4 })
}

export function shops(m: Model) {
  if (m.finishMaps?.retail) return m.finishMaps.retail.street(m, row)
  const yaw = -pi / 2
  // Leave a real recess between the glazing and the wall behind the displays.
  m.box(11.36, 3.45, -296, 0.48, 6.9, 128, '#934838')
  m.box(10.12, 5.35, -296, 2.24, 3.1, 128, '#bb574b')
  m.box(9, 6.66, -296, 0.46, 0.48, 128, ivory)
  for (const sign of [-1, 1]) m.box(10.12, 1.91, -296 + sign * 62, 2.24, 3.82, 4, '#ad5244')
  if (m.soft) {
    // Separate the retail street into storefronts instead of one long
    // ribbon of glass. The jambs belong to the same bays as the doors.
    m.round(8.91, 6.61, -296, 1.62, 0.87, 121.5, ivory)
    m.round(8.87, 6.98, -296, 1.73, 0.37, 121.8, enamel)
    for (let i = 0; i < 15; i++) {
      const z = bayCentre(i)
      m.round(8.92, 5.21, z, 0.69, 2.73, 8.07, i % 3 === 0 ? biscuit : '#d9835d')
      if (i === 8 || i === 5 || i === 9 || i === 13) {
        m.opening(8.52, z, 4.33, 5.18, 1.76, yaw, 0, 3)
        for (const side of [-1, 1]) m.box(8.29, 5.13, z + 1.06 * side, 0.31, 1.65, 0.16, ivory)
      } else for (const side of [-1, 1]) m.opening(8.52, z + 1.826 * side, 4.375, 2.48, 1.584, yaw, 0, 2)
      m.round(8.71, 3.52, z - 4, 0.83, 6.66, 0.522, ivory)
      m.round(8.67, 0.49, z - 4, 0.95, 0.98, 0.665, enamel)
    }
  } else {
    m.wall(8.965, -296, 4.12, 120, 1.91, yaw, 'glass', '#ffffff', 45)
    for (let j = 0; j <= 45; j++) m.box(8.92, 5.08, -356 + (j * 120) / 45, 0.23, 2.11, 0.106, ivory)
    for (const y of [4.05, 6.1]) m.box(8.9, y, -296, 0.42, 0.147, 120.2, ivory)
  }
  const windows = new T.Group()
  windows.name = 'shop-glass'
  const pane = new T.MeshBasicMaterial({
    map: m.reflection,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
  })
  pane.onBeforeCompile = (shader) => {
    const data = 'varying vec2 windowUV; varying vec3 eye;\n'
    shader.vertexShader =
      data +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      windowUV=uv;
      eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      data +
      (m.finishMaps?.reflection ?? reflectionGLSL) +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 slope = -eye.zy / max(-eye.x, .4);
      vec3 reflection = reflectedView(map, slope, -1.570796);
      float glint=abs(fract((eye.z-.41*eye.y)/max(-eye.x,.4)*1.85)-.5);
      float shine=${m.soft ? '.43*(1.-smoothstep(.018,.16,glint))' : '(1.-smoothstep(.035,.059,glint))+.8*(1.-smoothstep(.008,.014,abs(glint-.106)))'};
      diffuseColor.rgb=mix(reflection,vec3(1.,.965,.9),shine);
      diffuseColor.a=.095+shine*.20+.09*windowUV.y;
    `,
      )
  }
  m.scene.add(windows)
  clinic(m)
  for (const [i, [name, color, kind]] of row.entries()) {
    const z = bayCentre(i)
    const paint = m.soft ? shopPaint(name, kind) : color
    const leftDoor = i % 4 === 0 || i % 4 === 3
    const door = leftDoor ? -2.61 : 2.61
    const display = leftDoor ? 1.04 : -1.04
    const cafe = kind === 'coffee'
    const trim = m.soft && name === '茶饮' ? '#60ab8a' : cafe ? '#fa743a' : paint
    const box = (u: number, y: number, x: number, w: number, h: number, d: number, col: string, tilt = 0) =>
      m.box(x, y, z + u, d, h, w, col, 0, tilt)
    const glass = (u: number, y: number, w: number, h: number) => {
      const sheet = new T.Mesh(new T.PlaneGeometry(w, h), pane)
      sheet.position.set(8.98, y, z + u)
      sheet.rotation.y = yaw
      windows.add(sheet)
    }
    box(0, 1.68, 11.09, 7.98, 3.35, 0.15, '#573435')
    box(0, 0.088, 10, 7.94, 0.175, 2.62, '#c68c67')
    box(0, 3.02, 9.93, 7.92, 0.17, 2.92, wood)
    box(-3.97, 1.95, 9.94, 0.23, 3.9, 2.43, ivory)
    if (m.soft) {
      shopfront(m, z, door, name, kind, paint)
      box(display, 0.36, 8.8, 5.38, 0.52, 0.44, trim)
      box(display, 0.93, 8.71, 5.45, 0.159, 0.68, ivory)
      for (const side of [-1, 1]) {
        box(door + side * 0.941, 1.59, 8.86, 0.163, 2.84, 0.22, paint)
        box(door + side * 0.152, 1.31, 8.69, 0.092, 0.71, 0.12, '#ffc36e')
      }
    } else {
      const sign = m.tile('shop-' + name, () => fascia(name, paint, kind))
      box(0, 3.52, 8.79, 7.9, 0.96, 0.58, paint)
      box(0, 3.985, 8.72, 7.98, 0.085, 0.8, ivory)
      m.wall(8.478, z, 3.062, 7.83, 0.9, yaw, sign, '#ffffff')
    }
    // Fascia lighting, drop lights and projecting canvas awnings.
    box(0, 3.046, 8.48, 7.52, 0.044, 0.081, '#ffe199')
    if (i % 3 !== 0 || cafe || (m.soft && kind === 'bread')) {
      if (m.soft) {
        if (kind === 'books' || kind === 'care' || kind === 'phone') {
          box(display, 2.86, 8.28, 5.52, 0.25, 1.43, paint)
          box(display, 2.94, 7.62, 5.64, 0.17, 0.32, ivory)
        } else awning(m, 8.17, 3.11, z + display, yaw, 5.59, kind === 'bread' ? '#e4a64a' : trim)
      } else {
        for (let j = 0; j < 19; j++) {
          const u = (j - 9) * 0.4
          const col = j % 2 === 0 ? trim : ivory
          box(u, 2.916, 8.32, 0.401, 0.072, 1.33, col, 0.208)
          box(u, 2.698, 7.68, 0.397, 0.173, 0.074, col)
        }
      }
      if (!m.soft) for (const s of [-1, 1]) box(s * 3.67, 2.56, 8.32, 0.068, 0.069, 1.42, iron, 0.37)
    }
    for (const u of [-2.6, 0, 2.6]) {
      box(u, 2.83, 9.54, 0.024, 0.45, 0.024, iron)
      m.pole(9.54, 2.61, z + u, 0.227, 0.135, paint)
      m.pole(9.54, 2.524, z + u, 0.19, 0.07, '#ffe992')
    }
    // Door reveal, inset panels and paired pulls.
    for (const s of [-1, 1]) {
      box(door + s * 0.975, 1.54, 9, 0.112, 2.87, 0.27, trim)
      if (!m.soft) {
        box(door + s * 0.117, 1.31, 8.79, 0.041, 0.63, 0.098, ivory)
        box(door + s * 0.082, 1.31, 8.86, 0.053, 0.75, 0.05, iron)
      }
      box(display + s * 2.63, 1.54, 9, 0.121, 2.87, 0.27, ivory)
    }
    box(door, 0.406, 8.98, 1.95, 0.49, 0.12, trim)
    box(door, 1.55, 8.9, 0.066, 2.79, 0.1, ivory)
    box(door, 2.394, 8.914, 1.9, 0.078, 0.13, ivory)
    box(door, 0.125, 8.65, 2.03, 0.126, 0.59, '#efc5a0')
    box(door, 0.2, 9.5, 1.68, 0.035, 0.93, iron)
    glass(door, 1.784, 1.91, 2.27)
    box(display, 0.52, 9, 5.26, 0.855, 0.22, trim)
    box(display, 0.961, 8.937, 5.38, 0.1, 0.52, ivory)
    box(display, 2.406, 8.935, 5.28, 0.083, 0.14, ivory)
    if (!cafe) glass(display, 1.96, 5.18, 1.92)
    for (const s of [-1, 1]) box(display + s * 0.88, 1.963, 8.9, 0.071, 1.94, 0.15, ivory)
    if (cafe) {
      box(display, 2.45, 8.94, 5.18, 0.913, 0.092, '#f5d99c')
      box(display, 1.99, 8.877, 5.23, 0.08, 0.13, wood)
      box(display, 0.99, 8.61, 5.29, 0.117, 0.74, wood)
      if (m.soft) {
        for (let k = -6; k <= 6; k++)
          box(display + k * 0.395, 0.521, 8.531, 0.381, 0.739, 0.132, k % 2 ? '#ba643b' : '#ca7144')
        box(display, 0.964, 8.43, 5.53, 0.195, 1.02, '#f0b371')
        box(display, 0.152, 8.51, 5.28, 0.22, 0.29, paint)
      } else {
        box(display - 1.61, 0.554, 8.716, 1.09, 0.659, 0.38, '#e7dfc9')
        m.disk(8.516, 0.553, z + display - 1.76, 0.251, iron, yaw)
        m.disk(8.455, 0.553, z + display - 1.76, 0.056, ivory, yaw)
        for (let k = 0; k < 10; k++)
          box(display - 1.76, 0.36 + k * 0.044, 8.459, 0.459, 0.014, 0.018, '#aca9a1')
      }
      for (const u of [-0.49, 0, 0.49]) {
        m.pole(8.64, 1.202, z + display + u, 0.104, 0.289, ivory)
        m.pole(8.64, 1.207, z + display + u, 0.11, 0.123, paint)
        m.pole(8.64, 1.35, z + display + u, 0.118, 0.046, iron)
      }
      for (let k = 0; k < 4; k++) {
        box(display + 0.86, 1.086 + k * 0.066, 8.7, 0.35, 0.051, 0.27, '#fce5b9')
      }
      box(display - 1.73, 1.3, 9.38, 1.11, 0.65, 0.54, iron)
      box(display - 1.73, 1.58, 9.37, 1.21, 0.112, 0.6, '#d7ccc6')
    }
    if (cafe || kind === 'bread')
      chalk(
        m,
        7.86,
        z + display + 1.77,
        m.soft && name === '茶饮' ? '今日茶饮' : cafe ? '今日咖啡' : '今日烘焙',
      )
    // The merchandise is behind the window so its parallax follows the camera.
    for (let j = 0; j < 3; j++) {
      const u = display + 1.72 * (j - 1)
      const x = cafe ? 10.61 : 9.68
      if (m.soft && kind === 'flowers') {
        for (let k = 0; k < 2; k++) {
          const y = 0.994 + 0.744 * k
          box(u, y, x, 1.67, 0.092, 0.78, '#e8a964')
          for (let t = -1; t <= 1; t++) florist(m, x - 0.08, y, z + u + t * 0.54, k + j + t)
        }
        florist(m, 8.67, 1.01, z + u + 0.26, j)
        continue
      }
      if (kind === 'phone') {
        box(u, 1.02, x, 1.74, 0.84, 0.94, ivory)
        box(u, 1.47, x, 1.72, 0.08, 1, paint)
        box(u, 1.69, x, 0.15, 0.44, 0.15, iron)
        box(u, 1.98, x, 1.07, 0.66, 0.12, iron)
        box(u, 1.98, x - 0.07, 0.96, 0.55, 0.04, j === 1 ? '#499197' : '#83acbe')
        box(u, 1.8, x - 0.092, 0.96, 0.04, 0.02, ivory)
        for (let i = 0; i < 3; i++) box(u - 0.35, 2.11 - i * 0.06, x - 0.1, 0.19, 0.023, 0.012, ivory)
        continue
      }
      if (name === '洗衣') {
        box(u, 1.537, x, 1.479, 1.45, 0.89, '#e1e7df')
        m.disk(x - 0.48, 1.494, z + u, 0.492, iron, yaw)
        m.disk(x - 0.54, 1.494, z + u, 0.378, '#52788d', yaw)
        box(u + 0.336, 2.098, x - 0.48, 0.47, 0.111, 0.091, iron)
        continue
      }
      if (cafe && j > 0) {
        box(u, 1.635, x, 1.56, 1.29, 0.09, wood)
        box(u, 1.635, x - 0.065, 1.49, 1.21, 0.059, '#284238')
        for (let line = 0; line < 5; line++)
          box(
            u - 0.11,
            1.19 + 0.21 * line,
            x - 0.108,
            0.65 + 0.29 * Math.sin(line),
            0.032,
            0.029,
            line % 2 ? ivory : '#ffd580',
          )
        continue
      }
      for (const s of [-1, 1]) box(u + s * 0.81, 1.391, x, 0.087, 2.28, 0.51, wood)
      for (let k = 0; k < 3; k++) {
        const y = 0.981 + k * 0.461
        box(u, y, x, 1.67, 0.071, 0.58, '#e8a964')
        if (kind === 'books') {
          for (let t = 0; t < 12; t++) {
            const pos = u + (t - 5.5) * 0.124,
              h = 0.249 + 0.032 * ((j + k * 4 + t * 7) % 5)
            const col = goods[(k + t * 3 + j) % goods.length]
            box(pos, y + 0.038 + h / 2, x, 0.11, h, 0.32, col)
            box(pos, y + 0.093, x - 0.163, 0.081, 0.024, 0.012, ivory)
          }
          continue
        }
        for (let t = 0; t < 7; t++) {
          const pos = u + (t - 3) * 0.211,
            a = (t * 5 + k * 3 + j + i) % 7
          const h = 0.207 + 0.027 * a
          const col = goods[a]
          if (kind === 'bread' || kind === 'fruit' || kind === 'flowers') {
            if (kind === 'flowers') m.pole(x, y + 0.13, z + pos, 0.089, 0.177, '#9c4f31')
            m.oval(
              x,
              y + (kind === 'flowers' ? 0.294 : 0.159),
              z + pos,
              0.18,
              0.116,
              0.105,
              kind === 'bread' ? (a % 2 ? '#ffac3c' : '#eb7736') : col,
              true,
              a,
            )
          } else {
            box(pos, y + 0.04 + h / 2, x, 0.176, h, 0.32, col)
            box(pos, y + 0.14, x - 0.164, 0.134, 0.047, 0.019, ivory)
          }
        }
      }
    }
    for (let k = 0; k < 4; k++) box(door, 0.9 + 0.489 * k, 10.86, 1.89, 0.061, 0.28, wood)
    const pot = z + (leftDoor ? -3.56 : 3.56)
    m.pole(8.38, 0.264, pot, 0.255, 0.5, '#bb5635')
    m.pole(8.38, 0.49, pot, 0.289, 0.096, '#f09959')
    for (let j = 0; j < 6; j++) {
      const a = j * 1.047
      m.oval(
        8.38 + 0.127 * Math.cos(a),
        0.711 + 0.03 * j,
        pot + 0.127 * Math.sin(a),
        0.176,
        i % 2 ? 0.39 : 0.23,
        0.169,
        j % 2 ? '#83b348' : '#4b913b',
        true,
        a,
      )
    }
  }
  m.obstacles.push({ x: 8.62, z: -296, w: 0.76, d: 120, h: 3.2 })
  m.box(9.94, 1.95, -235.97, 2.43, 3.9, 0.23, ivory)
}
