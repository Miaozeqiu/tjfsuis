import { wayfinding } from './lettering'
import { type Model, pi, pattern } from './model'
import { facade, pottery } from './facade'
import { amber, ivory, enamel } from './enamel'

// Colours belong to the trade, not to the index of the bay in the row.
export function shopPaint(name: string, kind: string) {
  if (name === '茶饮') return '#328376'
  if (name === '咖啡') return '#89412f'
  if (name === '烘焙') return '#ad4931'
  if (name === '花店') return '#a95156'
  if (name === '洗衣') return '#2d7c89'
  if (name === '书店') return '#27556c'
  if (kind === 'phone') return name === '联通营业厅' ? '#b64c3b' : enamel
  return '#317565'
}

const yaw = -pi / 2
const leaf = '#67a653'

// The fascia texture carries only the lettering. A separate shaped
// emblem over the door is legible when looking along the row of shops.
export function shopfront(m: Model, z: number, door: number, name: string, kind: string, paint: string) {
  const { pt, round, pos } = facade(m, 9, z, yaw)
  const cafe = kind === 'coffee',
    food = cafe || kind === 'bread'
  const rim = food || kind === 'books' ? amber : ivory
  const y = 3.65
  const w = name.length >= 4 ? 4.88 : 4.38
  const sign = m.tile('shop-' + name, () =>
    pattern(640, 160, (c) => {
      c.fillStyle = paint
      c.fillRect(0, 0, 640, 160)
      c.font = '119px ' + wayfinding
      c.fillStyle = ivory
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(name, 320, 84, 564)
    }),
  )
  round(0, y, 0.54, 7.59, 1.54, 0.93, rim)
  round(0, y, 0.89, 7.35, 1.29, 0.61, paint)
  const u = -Math.sign(door) * 0.85
  m.wall(...pos(u, 1.21), 3.09, w, 1.11, yaw, sign, '#ffffff')
  const left = door * 0.912
  const { pt: p, round: shape } = facade(m, ...pos(left, 1.19), yaw)
  const disc = (u: number, y: number, d: number, r: number, color: string) =>
    m.disk(...p(u, y, d), r, color, yaw)
  if (kind === 'phone') {
    shape(0, 3.7, 0.04, 0.78, 1.16, 0.28, ivory, -0.12)
    shape(0, 3.77, 0.18, 0.59, 0.84, 0.13, '#66a8b8', -0.12)
    for (const k of [0, 1, 2])
      shape(-0.13 + k * 0.151, 3.62 + k * 0.073, 0.255, 0.08, 0.22 + 0.13 * k, 0.056, ivory)
    return
  }
  // A lower projecting cornice and two brass pegs leave the upper windows
  // free. The plinth attaches the emblem to the building, not to the canvas.
  for (const side of [-1, 1]) m.oval(...pt(u + side * 2.47, 3.67, 1.21), 0.084, 0.084, 0.074, rim, true, yaw)
  if (name === '咖啡') {
    m.oval(...p(0, 3.19, 0.28), 1, 0.115, 1.076, ivory, false, 0)
    pottery(
      m,
      ...p(0, 0, 0.28),
      [
        [0.36, 3.27],
        [0.54, 3.31],
        [0.69, 3.43],
        [0.8, 3.66],
        [0.837, 3.96],
        [0.836, 4.18],
        [0.791, 4.23],
        [0.717, 4.19],
        [0.717, 4.07],
      ],
      ivory,
    )
    m.pole(...p(0, 4.114, 0.28), 0.746, 0.069, '#733828')
    m.arch(...p(0.825, 3.81, 0.28), 0.363, 0.107, ivory, true, yaw)
    m.oval(...p(0.08, 4.16, 0.26), 0.52, 0.127, 0.323, '#ebac6d', false, 0.39)
    for (const k of [-1, 1]) {
      const u = k * 0.208
      shape(u, 4.63, 0.46, 0.112, 0.44, 0.109, ivory, -0.36)
      shape(u + 0.038, 4.96, 0.46, 0.113, 0.35, 0.116, ivory, 0.22)
    }
  } else if (name === '茶饮') {
    shape(0, 3.87, 0.23, 1.03, 1.46, 0.75, '#ffe6ac')
    shape(0, 3.82, 0.26, 1.11, 0.59, 0.82, '#df7b41')
    shape(0.25, 4.91, 0.23, 0.14, 0.91, 0.17, '#d55735', -0.32)
    shape(0, 4.56, 0.23, 1.35, 0.21, 0.97, ivory)
    disc(-0.41, 4.27, 0.81, 0.359, '#9ec540')
    disc(-0.41, 4.27, 0.88, 0.268, '#fff29d')
  } else if (kind === 'bread') {
    for (const i of [-1, 0, 1]) {
      const u = i * 0.51
      m.oval(...p(u, 4 - Math.abs(i) * 0.28, 0.3), 0.54, 0.63, 0.45, '#e6913c', false, 0)
      shape(u, 3.66, 0.29, 0.93, 1.14, 0.85, '#ef9b45')
    }
    shape(0, 3.39, 0.71, 1.93, 0.59, 0.3, '#ffda82')
    for (const j of [-1, 0, 1]) shape(j * 0.44, 3.39, 0.9, 0.12, 0.38, 0.1, '#c87832', -0.37)
  } else if (kind === 'books') {
    for (const k of [-1, 0, 1]) {
      const h = k === 1 ? 1.52 : 1.84
      const u = k === 1 ? 0.59 : k * 0.56,
        tilt = k === 1 ? 0.21 : 0
      shape(u, 3.09 + h / 2, 0.19, 0.5, h, 0.74, [amber, '#d65c3b', '#59afa2'][k + 1], tilt)
      for (const j of [-1, 1])
        shape(u - j * tilt * h * 0.32, 3.09 + h * (0.5 + j * 0.32), 0.571, 0.43, 0.083, 0.07, ivory, tilt)
    }
  } else if (kind === 'flowers') {
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * pi) / 7
      m.oval(...p(Math.cos(a) * 0.595, 4.12 + Math.sin(a) * 0.595, 0.23), 0.39, 0.39, 0.26, ivory, false, 0)
    }
    m.oval(...p(0, 4.12, 0.49), 0.482, 0.482, 0.289, amber, false, 0)
  } else if (kind === 'fruit') {
    m.oval(...p(0, 3.91, 0.17), 0.83, 0.81, 0.78, '#ff9f2e', false, 0)
    m.oval(...p(0.31, 4.67, 0.21), 0.26, 0.19, 0.56, leaf, false, 0)
  } else if (kind === 'care') {
    shape(0, 3.87, 0.14, 1.67, 1.84, 0.64, '#bde5df')
    disc(0, 3.7, 0.51, 0.587, enamel)
    disc(0, 3.7, 0.58, 0.437, '#6da8d5')
    shape(-0.36, 4.51, 0.48, 0.559, 0.142, 0.084, ivory)
    for (const i of [0, 1])
      m.oval(...p(0.61 + 0.28 * i, 4.42 + 0.37 * i, 0.47), 0.17, 0.17, 0.16, ivory, true, 0)
  } else {
    m.arch(...p(0, 4.11, 0.29), 0.48, 0.11, ivory, false, yaw)
    shape(0, 3.68, 0.28, 1.67, 1.11, 0.66, '#ffc156')
    for (const j of [-1, 0, 1]) shape(j * 0.36, 3.68, 0.61, 0.13, 0.61, 0.12, ivory)
  }
}

export function florist(m: Model, x: number, y: number, z: number, index: number) {
  m.pole(x, y + 0.148, z, 0.178, 0.258, '#cb6741')
  m.pole(x, y + 0.266, z, 0.196, 0.071, '#ffc882')
  const h = 0.54 + 0.04 * Math.sin(index * 2.42)
  m.grove?.foliage(x, y + 0.29, z, 0.205, 0.182, index * 1.71)
  m.pole(x, y + (h + 0.29) * 0.5, z, 0.012, h - 0.29, leaf)
  const yaw = -pi / 2 + 0.33 * Math.sin(index * 1.77)
  m.grove?.flower('bloom', x, y + h, z, 0.182, yaw, 1.14, index % 2 ? ivory : '#ff8b73')
}
