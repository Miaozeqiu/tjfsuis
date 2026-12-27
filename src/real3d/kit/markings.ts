import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One small atlas per viewmodel. Paint chips and print stay attached to the
// part, and each group of legends is a single draw call.
export function markings(rifle: boolean) {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 1024
  const c = sheet.getContext('2d')!
  const white = '#d2ccb6',
    red = '#e56a49',
    ink = '#20201e',
    amber = '#ffc34b'
  const planes: T.BufferGeometry[] = []
  let slot = 0
  function stamp(x: number, y: number, z: number, w: number, h: number, side: number, draw: () => void, tilt = 0) {
    const col = slot % 2,
      row = Math.floor(slot++ / 2)
    c.save()
    c.translate(col * 512 + 4, row * 128 + 4)
    c.beginPath()
    c.rect(0, 0, 504, 120)
    c.clip()
    draw()
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = 'rgba(0,0,0,.42)'
    for (let i = 1; i < 375; i++) {
      c.fillRect(Math.abs(504 * Math.sin(i * 2.709)), 120 * Math.abs(Math.sin(i * i)), (i % 7) + 1, (i % 3) + 1)
    }
    c.restore()
    const plane = new T.PlaneGeometry(w, h)
    const uv = plane.getAttribute('uv')
    for (let i = 0; i < 4; i++) {
      uv.setXY(i, (col * 512 + 4 + uv.getX(i) * 504) / 1024, 1 - (row * 128 + 124 - uv.getY(i) * 120) / 1024)
    }
    plane
      .rotateZ(tilt)
      .rotateY(side * Math.PI * 0.5)
      .translate(x, y, z)
    planes.push(plane)
  }
  function type(str: string, x: number, y: number, size: number, colour = white, max = 491) {
    c.fillStyle = colour
    c.font = 'bold ' + size + 'px Menlo,monospace'
    c.fillText(str, x, y, max)
  }
  function panel(str: string, subtitle: string) {
    c.fillStyle = ink
    c.fillRect(2, 3, 500, 114)
    c.strokeStyle = '#867e68'
    c.lineWidth = 4
    c.strokeRect(5, 4, 494, 111)
    type(str, 22, 49, 39, white, 459)
    type(subtitle, 22, 99, 31, white, 459)
  }
  function serial(n: string) {
    c.fillStyle = white
    c.fillRect(0, 0, 504, 120)
    c.fillStyle = ink
    for (let i = 0; i < 71; i++) c.fillRect(14 + 6.8 * i, 9, 1 + ((i * 57) % 5), 61)
    type(n, 36, 109, 39, ink, 431)
  }
  if (rifle) {
    stamp(-0.937, -3.51, -8.176, 3.667, 1.32, -1, () => {
      type('HK416', 5, 58, 67, white, 274)
      type('A5', 267, 56, 51, white)
      type('DE  •  24    03-7412', 7, 102, 36, white)
    })
    stamp(-0.942, -5.13, -8.42, 3.12, 0.84, -1, () => serial('416   02-032718'))
    stamp(0.942, -4.82, -8.21, 3.3, 0.94, 1, () => panel('R E C E I V E R', 'LOT  •  04    7116'))
    for (const s of [-1, 1])
      stamp(s * 0.991, -2.79, 3.67, 3.32, 0.66, s, () => {
        type('×', 40, 91, 93)
        type('•', 205, 91, 100, red)
        type('•••', 337, 92, 82, red)
      })
    stamp(-3.08, 8.26, -1.4, 3.47, 1.16, -1, () => {
      c.fillStyle = amber
      c.fillRect(4, 7, 98, 103)
      type('!', 30, 93, 93, ink)
      type('VISIBLE LIGHT', 116, 54, 47, white, 373)
      type('CLASS  1  •  OPTIC', 120, 99, 32, white, 370)
    })
    stamp(3.085, 8.07, -1.4, 3.53, 0.91, 1, () => panel('HWS  /  01', 'BLK  9   •  04163'))
    stamp(-3.079, 7.53, -1.67, 2.04, 0.291, -1, () => type('≋  H 1 •  V 2', 18, 104, 81))
    stamp(-5.14, 0.89, -31.996, 2.23, 0.332, -1, () => type('S C O U T   03', 7, 106, 69))
    stamp(0, 5.416, 2.475, 0.482, 0.222, 0, () => type('NV', 30, 111, 144, white))
    stamp(0, 4.229, 2.659, 2.68, 0.274, 0, () => type('−    BRIGHT    +', 17, 93, 64))
  } else {
    stamp(-2.133, 0.153, -0.72, 2.27, 0.67, -1, () => type('MP9', 37, 104, 117, white, 370))
    stamp(-2.128, 0.49, 7.46, 3.49, 0.82, -1, () => panel('CH • 94013', '09    /    01462'))
    stamp(-2.139, -1.48, 1.64, 1.8, 0.44, -1, () => {
      type('S', 45, 99, 103)
      type('F', 370, 99, 103, red)
    })
    stamp(-2.133, 1.709, -6.87, 3.34, 0.51, -1, () => serial('BT   09• 01462'))
    stamp(2.13, 0.52, 8.515, 2.163, 0.671, 1, () => type('CH  •  09', 5, 96, 77))
  }
  const decal = new T.CanvasTexture(sheet)
  decal.colorSpace = T.SRGBColorSpace
  decal.anisotropy = 8
  const mesh = new T.Mesh(
    mergeGeometries(planes),
    new T.MeshStandardMaterial({
      map: decal,
      roughness: 0.66,
      metalness: 0.07,
      transparent: true,
      opacity: 0.91,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  mesh.renderOrder = 3
  return mesh
}
