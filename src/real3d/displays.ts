import * as T from 'three'
import { pattern, type Model } from '../binhai3d/model'
import { Joinery } from './entrance'

// P36 establishes a four-panel lightbox with an inward-facing return.
// The small print isn't legible. These are new posters using the campus
// photographs, composed once per scene, with a separate reflective cover.
function posters(maps: Record<string, T.Texture>, s: number) {
  return pattern(1536, 768, (c) => {
    c.fillStyle = '#d5ebe5'
    c.fillRect(0, 0, 1536, 768)
    const images = s > 0 ? [maps.main, maps.crown] : [maps.crown, maps.main]
    const labels = s > 0 ? ['阅新广场', '映清湖'] : ['映清湖', '阅新广场']
    for (let i = 0; i < 2; i++) {
      c.save()
      c.translate(i * 768, 0)
      if (maps.P36) c.drawImage(maps.P36.image, i === 0 ? 0 : 357, 0, 640, 282, 0, 0, 768, 384)
      else c.drawImage(images[1 - i].image, 0, 0, 768, 384)
      const band = c.createLinearGradient(0, 0, 0, 178)
      band.addColorStop(0, '#f9fffe')
      band.addColorStop(1, '#f9fffe00')
      c.fillStyle = band
      c.fillRect(0, 0, 768, 178)
      c.font = 'bold 55px serif'
      c.fillStyle = '#16374b'
      c.fillText((s > 0 ? ['德业竞进', '中外求索'] : ['天津外国语大学', '滨海校区'])[i], 42, 79)
      c.fillStyle = i ? '#3d8992' : '#286779'
      c.fillRect(0, 384, 768, 384)
      c.drawImage(images[i].image, 24, 409, 502, 331)
      c.fillStyle = '#efffee'
      c.font = 'bold 43px serif'
      c.fillText(labels[i], 548, 558, 184)
      c.fillRect(551, 590, 144, 3)
      c.font = '22px serif'
      c.fillText('天外 · 滨海', 550, 645)
      c.restore()
    }
  })
}
export function displays(m: Model, maps: Record<string, T.Texture>) {
  // Solve the width and height separately against the two visible returns
  // in P36. The post centres, glazing, frame and hit box use the same fit.
  const sx = 0.55, sy = 0.688
  const steel = new Joinery()
  const cover = new T.MeshStandardMaterial({
    roughness: 0.106,
    metalness: 0.078,
    transparent: true,
    depthWrite: false,
    color: '#749191',
    opacity: 0.117,
    envMapIntensity: 1.43,
  })
  for (const side of [-1, 1]) {
    const x = side * 10.88,
      z = 136.1,
      a = -side * 0.702,
      c = Math.cos(a),
      s = Math.sin(a)
    const loc = (u: number, d: number) => [x + c * u + s * d, z - s * u + c * d]
    function bar(u: number, y: number, d: number, w: number, h: number, t: number, col: string) {
      const [ax, az] = loc(u * sx, d)
      steel.add(new T.BoxGeometry(w * sx, h * sy, t).rotateY(a), ax, y * sy, az, col)
    }
    const enamel = '#247876',
      rim = '#a6b3aa'
    bar(0, 2.075, 0, 5.22, 2.537, 0.176, '#3d5452')
    bar(0, 3.409, 0, 5.55, 0.121, 0.53, enamel)
    bar(0, 3.469, 0.014, 5.574, 0.041, 0.532, rim)
    for (const j of [-1, 1]) {
      const u = 2.541 * j
      bar(u, 1.739, 0.012, 0.111, 3.422, 0.207, enamel)
      bar(u, 0.203, 0, 0.266, 0.391, 0.313, '#737873')
      bar(u, 1.943, 0.116, 0.036, 2.712, 0.024, rim)
      bar(0, 2.075 + j * 1.24, 0.103, 5.077, 0.074, 0.112, enamel)
      for (const b of [-1, 1]) {
        bar(u * 0.961, 2.075 + b * 1.078, 0.132, 0.056, 0.133, 0.057, '#444e49')
        bar(u * 0.517, 2.075 + b * 1.18, 0.144, 2.394, 0.02, 0.025, rim)
      }
    }
    for (const d of [-0.119, 0.131]) {
      bar(0, 2.075, d, 5.069, 0.075, 0.041, enamel)
      bar(0, 2.075, d, 0.082, 2.397, 0.047, enamel)
    }
    const paper = new T.MeshStandardMaterial({
      map: posters(maps, side),
      roughness: 0.733,
      envMapIntensity: 0.42,
    })
    for (const [offset, material, name] of [
      [0.092, paper, 'prints'],
      [0.123, cover, 'glazing'],
    ] as const) {
      const [u, v] = loc(0, offset)
      const panel = new T.Mesh(new T.PlaneGeometry(5.024 * sx, 2.45 * sy), material)
      panel.name = 'garden-' + name + '-' + side
      panel.rotation.y = a
      panel.position.set(u, 2.075 * sy, v)
      panel.receiveShadow = true
      m.scene.add(panel)
    }
    m.obstacles.push({ x, z, w: 5.22 * sx, d: 0.236, h: 3.43 * sy, yaw: a })
  }
  steel.finish(
    m.scene,
    'garden-frames',
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.374,
      metalness: 0.45,
      envMapIntensity: 0.92,
    }),
  )
}
