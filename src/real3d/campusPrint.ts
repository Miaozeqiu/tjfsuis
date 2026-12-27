import { pattern } from '../binhai3d/model'

// Match the UV slots of the stand and shuttle without bundling photographs
// of people, screens or retail artwork. These textures are created once.
export function campusPrint(id: 'P41' | 'G05' | 'G06') {
  return pattern(680, 560, c => {
    const panel = (x: number, y: number, w: number, h: number, fill: string) => {
      c.fillStyle = fill
      c.fillRect(x, y, w, h)
    }
    const type = (text: string, x: number, y: number, size: number, color: string) => {
      c.font = 'bold ' + size + 'px sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = color
      c.fillText(text, x, y)
    }
    const ink = '#163849', cream = '#ffedc0', teal = '#127373', orange = '#e67830'
    if (id === 'P41') {
      panel(0, 0, 680, 560, '#462d29')
      Array.from('校园茶点').forEach((letter, i) => {
        const x = [256, 340, 423, 508][i]
        panel(x - 38, 76, 76, 78, cream)
        type(letter, x, 117, 48, '#692c22')
      })
      type('滨海店', 589, 142, 19, cream)
      for (const x of [91, 556, 448]) {
        const y = x === 448 ? 358 : 243
        panel(x, y, 94, 138, teal)
        type(x === 91 ? '冷饮' : x === 556 ? '热茶' : '今日特选', x + 46, y + 21, 17, cream)
        for (let i = 0; i < 6; i++) {
          panel(x + 10, y + 40 + 12 * i, 30 + (i * 7) % 22, 4, cream)
          panel(x + 70, y + 40 + 12 * i, 12, 4, '#ffa758')
        }
      }
      panel(218, 188, 324, 116, '#ccb693')
      for (let i = 0; i < 7; i++) {
        const x = 222 + i * 46
        panel(x, 197, 40, 96, cream)
        panel(x + 9, 228, 21, 34, [orange, teal, '#994b3c'][i % 3])
        panel(x + 6, 224, 27, 7, ink)
        panel(x + 18, 212, 3, 12, ink)
        panel(x + 9, 272, 21, 4, '#7e563b')
      }
      type('取餐口', 495, 525, 19, cream)
    } else if (id === 'G05') {
      panel(0, 0, 680, 560, '#f5f2dd')
      c.transform(1, -0.22, 0, 1, 393, 104)
      panel(-4, 7, 144, 22, orange)
      type('校园', 66, 56, 32, ink)
      type('配送', 66, 97, 32, ink)
    } else {
      panel(0, 0, 680, 560, ink)
      panel(79, 94, 440, 45, teal)
      type('校园配送', 298, 116, 26, '#ffffff')
      type('请在此取件', 298, 197, 36, cream)
      panel(174, 244, 248, 43, orange)
      type('取件服务', 298, 265, 23, '#fff')
    }
  })
}
