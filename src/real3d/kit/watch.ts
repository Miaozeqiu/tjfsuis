import * as T from 'three'
import { Parts } from '../kitGeometry'

// The case, chapter ring and buttons share one finish. Only the dial
// needs to change, once per second on frames that are already being drawn.
export function chronometer() {
  const face = document.createElement('canvas')
  face.width = face.height = 384
  const c = face.getContext('2d')!
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const dial = new T.Mesh(
    new T.CircleGeometry(1.744, 64),
    new T.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: 0.35,
      metalness: 0.14,
      roughness: 0.27,
    }),
  )
  const casework = new Parts()
  const iron = 0x252826,
    polished = 0x626361,
    black = 0x101315,
    amber = 0xbb5a22
  casework.barrel(iron, 0, 0, 0, 2.36, 0.94, 2.36, 16)
  casework.ring(black, 0, -0.52, 1.68, 2.31, 0.135, 0.033)
  casework.ring(0x484b43, 0, -0.635, 1.884, 2.24, 0.091, 0.033)
  casework.ring(black, 0, -0.656, 1.74, 1.91, 0.135, 0.018)
  casework.ring(polished, 0, -0.691, 1.758, 1.814, 0.081, 0.009)
  for (const s of [-1, 1]) {
    casework.box(iron, 0, s * 2.075, 0.109, 2.49, 0.81, 0.723, 0.11)
    for (const k of [-1, 1]) {
      casework.box(iron, s * 1.313, k * 1.817, 0.088, 0.43, 1.653, 0.995, 0.139, [0, 0, s * k * 0.112])
      casework.pin(black, s * 1.461, k * 2.212, 0.061, 0.234, 0.126, 12)
      casework.pin(polished, s * 1.532, k * 2.212, 0.061, 0.166, 0.049, 12)
      casework.box(iron, s * 2.11, k * 0.841, 0.071, 0.494, 0.792, 0.803, 0.121, [0, 0, s * k * 0.235])
      casework.pin(s * k < 0 ? 0x484d49 : amber, s * 2.347, k * 0.812, 0.085, 0.252, 0.266, 16)
      casework.pin(black, s * 2.478, k * 0.812, 0.085, 0.161, 0.029, 12)
    }
  }
  for (let j = 0; j < 60; j++) {
    const a = (j * Math.PI) / 30,
      sn = Math.sin(a),
      cs = Math.cos(a)
    const hash = j % 5 === 0
    casework.box(
      j === 0 ? amber : hash ? 0xbabfaf : 0x161916,
      2.076 * sn,
      2.076 * cs,
      -0.715,
      hash ? 0.111 : 0.058,
      hash ? 0.222 : 0.124,
      0.059,
      0.006,
      [0, 0, -a],
    )
    if (j % 15 === 7 || j % 15 === 8) {
      const x = 2.088 * sn,
        y = 2.088 * cs
      casework.barrel(polished, x, y, -0.739, 0.118, 0.061, 0.117, 8)
      casework.barrel(black, x, y, -0.773, 0.069, 0.018, 0.069, 6)
    }
  }
  const watch = new T.Group()
  const bezel = casework.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.63 }))
  bezel.castShadow = bezel.receiveShadow = true
  dial.position.z = 0.56
  watch.add(bezel, dial)
  watch.position.set(0, 3.644, 5.84)
  watch.rotation.set(-Math.PI * 0.5, 0, -0.83)
  let last = -1
  const digits = (n: number) => ('0' + n).slice(-2)
  const accent = '#ffa13c',
    pale = '#dee8cf'
  function tick() {
    const second = Math.floor(Date.now() / 1000)
    if (second === last) return
    last = second
    const time = new Date(second * 1000)
    c.resetTransform()
    c.fillStyle = '#0d181a'
    c.fillRect(0, 0, 384, 384)
    c.translate(192, 192)
    for (let i = 0; i < 60; i++) {
      c.rotate(Math.PI / 30)
      c.fillStyle = i % 5 === 4 ? pale : '#616f68'
      if (i % 5 === 4) c.fillRect(-6, -180, 12, 27)
      else c.fillRect(-2, -180, 4, 11)
    }
    c.textAlign = 'center'
    c.fillStyle = '#85a699'
    c.font = 'bold 27px monospace'
    c.fillText(
      ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][time.getDay()]! +
        '   ' +
        digits(time.getMonth() + 1) +
        '/' +
        digits(time.getDate()),
      0,
      -68,
    )
    c.fillStyle = pale
    c.font = 'bold 96px monospace'
    c.fillText(digits(time.getHours()) + ':' + digits(time.getMinutes()), 0, 32, 292)
    c.font = 'bold 45px monospace'
    c.fillStyle = accent
    c.fillText(digits(time.getSeconds()), 0, 104)
    c.lineWidth = 8
    c.strokeStyle = accent
    c.beginPath()
    c.arc(0, 0, 150, -Math.PI * 0.5, Math.PI * (time.getSeconds() / 30 - 0.5))
    c.stroke()
    const gradient = c.createLinearGradient(-55, -158, 37, 76)
    gradient.addColorStop(0, 'rgba(173,207,255,.24)')
    gradient.addColorStop(1, 'rgba(78,114,166,0)')
    c.fillStyle = gradient
    c.fillRect(-192, -192, 384, 384)
    map.needsUpdate = true
  }
  tick()
  return { watch, tick }
}
