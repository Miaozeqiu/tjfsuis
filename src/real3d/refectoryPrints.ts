import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pattern, pi } from '../binhai3d/model'

type Pen = CanvasRenderingContext2D
function board(c: Pen) {
  c.fillStyle = '#e99b10'
  c.fillRect(1664, 0, 384, 600)
  c.strokeStyle = '#351d10'
  c.lineWidth = 7
  c.strokeRect(1671, 7, 370, 586)
  c.beginPath()
  c.arc(1856, 144, 102, 0, pi * 2)
  c.fillStyle = '#f8f9ed'
  c.fill()
  c.strokeStyle = '#c21c24'
  c.lineWidth = 19
  c.stroke()
  c.fillStyle = '#191e23'
  c.font = 'bold 121px Arial'
  c.fillText('30', 1856, 154)
  c.fillRect(1698, 272, 316, 99)
  c.fillRect(1766, 444, 180, 128)
  c.font = 'bold 47px "PingFang SC",sans-serif'
  c.fillText('您的速度', 1856, 410)
  c.fillStyle = '#59ffe9'
  c.font = 'bold 62px "PingFang SC",sans-serif'
  c.fillText('减速慢行', 1856, 325)
  c.lineWidth = 12
  c.strokeStyle = '#2de4c8'
  c.strokeRect(1873, 463, 53, 88)
  c.fillStyle = 'rgba(10,22,22,.43)'
  for (let y = 276; y < 574; y += 6) if (y < 371 || y > 445) c.fillRect(1698, y, 316, 1.9)
}

// Small illustrations on the wind porch. All signs share the same atlas.
function poster(c: Pen, index: number) {
  c.save()
  c.translate(128 + index * 256, 814)
  c.fillStyle = ['#f2ba4c', '#4cb2bd', '#e98a66', '#f4cb48', '#69b89c', '#e8a6a2', '#59adbe', '#f1d267'][
    index
  ]
  c.fillRect(-122, -201, 244, 402)
  const words = [
    '光盘行动',
    '一粥一饭',
    '文明用餐',
    '拒绝浪费',
    '爱惜粮食',
    '粒粒皆辛苦',
    '健康饮食',
    '按需取餐',
  ]
  c.fillStyle = '#3f3530'
  c.font = 'bold 38px "PingFang SC",sans-serif'
  c.fillText(words[index], 0, -144, 218)
  c.beginPath()
  c.ellipse(5, 124, 88, 12, 0, 0, pi * 2)
  c.fillStyle = '#352e2529'
  c.fill()
  c.rotate(((index % 3) - 1) * 0.19)
  c.strokeStyle = '#483629'
  c.lineWidth = 6
  c.lineCap = 'round'
  c.beginPath()
  for (const s of [-1, 1]) {
    c.moveTo(s * 22, 69)
    c.lineTo(s * 33, 117)
    c.lineTo(s * 51, 114)
    c.moveTo(s * 64, 34)
    c.lineTo(s * 101, s * 38)
  }
  c.stroke()
  c.fillStyle = '#fff8db'
  c.beginPath()
  c.ellipse(0, -2, 65, 89, 0, 0, pi * 2)
  c.fill()
  c.stroke()
  c.fillStyle = '#44352d'
  for (const s of [-1, 1]) {
    c.beginPath()
    c.arc(22 * s, -28, 7, 0, pi * 2)
    c.fill()
  }
  c.beginPath()
  c.arc(0, -6, 14, 0.22, pi - 0.22)
  c.stroke()
  c.beginPath()
  c.moveTo(-78, 34)
  c.bezierCurveTo(-62, 114, 62, 114, 78, 34)
  c.closePath()
  c.fillStyle = index % 2 ? '#638596' : '#c86447'
  c.fill()
  c.stroke()
  c.restore()
}

export function refectoryPrints(scene: T.Scene, east: number, z: number, limit?: number) {
  const atlas = pattern(2048, 1024, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#b94b2a'
    c.font = '900 201px "PingFang SC","Microsoft YaHei",sans-serif'
    c.strokeStyle = '#ca5933'
    c.lineWidth = 4
    for (const [i, glyph] of [...'学生一食堂'].entries()) {
      c.strokeText(glyph, 170 + i * 323, 164)
      c.fillText(glyph, 170 + i * 323, 164)
    }
    c.fillStyle = '#06533d'
    c.fillRect(0, 322, 541, 276)
    c.fillStyle = '#ffe068'
    c.font = 'bold 105px "Kaiti SC","STKaiti",serif'
    c.fillText('二 楼', 270, 395)
    c.fillText('清真餐厅', 270, 520)
    board(c)
    for (let i = 0; i < 8; i++) poster(c, i)
  }, limit)
  atlas.wrapS = atlas.wrapT = T.ClampToEdgeWrapping
  const parts: T.BufferGeometry[] = []
  function print(
    x: number,
    y: number,
    v: number,
    yaw: number,
    width: number,
    height: number,
    u: number,
    top: number,
    w: number,
    h: number,
    tint = '#ffffff',
  ) {
    const g = new T.PlaneGeometry(width, height).rotateY(yaw).translate(x, y, v)
    const uv = g.attributes.uv
    const paint = new T.Color(tint)
    const rgb = new T.BufferAttribute(new Float32Array(12), 3)
    for (let j = 0; j < 4; j++) {
      uv.setXY(j, (u + uv.getX(j) * w) / 2048, 1 - (top + (1 - uv.getY(j)) * h) / 1024)
      rgb.setXYZ(j, paint.r, paint.g, paint.b)
    }
    g.setAttribute('color', rgb)
    parts.push(g)
  }
  let count = 0
  return {
    title() {
      for (let j = 0; j <= 4; j++)
        print(
          east + 1.266 + j * 0.012,
          5.59,
          z,
          pi / 2,
          5.69,
          1.086,
          1,
          0,
          1639,
          314,
          j === 4 ? '#ffffff' : '#84634e',
        )
    },
    landing(u: number) {
      print(east + 1.637, 3.495, z - u, pi / 2, 2.193, 1.196, 4, 326, 533, 268)
    },
    poster(u: number, pitch: number, d: number) {
      print(east + d, 1.68, z - u, pi / 2, pitch - 0.108, 1.19, 10 + 256 * (count++ % 8), 618, 236, 393)
    },
    radar(x: number, y: number, v: number, yaw: number) {
      print(x + Math.sin(yaw) * 0.052, y, v + Math.cos(yaw) * 0.052, yaw, 1.088, 1.703, 1666, 2, 380, 596)
    },
    finish() {
      const mesh = new T.Mesh(
        mergeGeometries(parts),
        new T.MeshStandardMaterial({ map: atlas, vertexColors: true, alphaTest: 0.38, roughness: 0.66 }),
      )
      mesh.name = 'first-refectory-signs'
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
      for (const part of parts) part.dispose()
    },
  }
}
