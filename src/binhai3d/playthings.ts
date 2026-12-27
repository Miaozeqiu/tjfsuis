import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { parcel } from '../campus/binhaiPlan'
import { sports } from '../campus/sports'
import { surfaceHeight } from './lakeside'
import { pattern } from './model'
import { castLayer } from './portrait'
import type { Paths } from './routes'

function basketball() {
  // Draw the channels in sphere coordinates to keep their width at the poles.
  const map = pattern(512, 256, (c) => {
    const image = c.createImageData(512, 256)
    const channel = [68, 40, 33, 255], amber = [255, 155, 58, 255], red = [235, 97, 28, 255]
    for (let v = 0; v < 256; ++v) {
      const lat = (v + .5) * Math.PI / 256
      const y = Math.cos(lat)
      for (let u = 0; u < 512; ++u) {
        const lon = (u + .5) * Math.PI / 256
        const x = Math.cos(lon) * Math.sin(lat), z = Math.sin(lon) * Math.sin(lat)
        const arc = Math.abs(z) - .24 - .58 * y * y
        const seam = Math.min(Math.abs(x), Math.abs(y), Math.abs(arc))
        image.data.set(seam < .028 ? channel : arc < 0 ? amber : red, 4 * (u + v * 512))
      }
    }
    c.putImageData(image, 0, 0)
  })
  const ball = new T.Mesh(new T.SphereGeometry(.333, 40, 28), new T.MeshStandardMaterial({ map, roughness: .79 }))
  ball.rotation.set(.52, .61, .38)
  return ball
}

function carton() {
  const box = new T.Mesh(
    new RoundedBoxGeometry(.7, .56, .58, 3, .038),
    new T.MeshLambertMaterial({ color: '#da9959' }),
  )
  const tape = new T.Mesh(new RoundedBoxGeometry(.127, .564, .584, 3, .034),
    new T.MeshStandardMaterial({ color: '#f5c683', roughness: .38 }))
  box.add(tape)
  const map = pattern(192, 144, (c) => {
    c.fillStyle = '#fff8de'
    c.fillRect(0, 0, 192, 144)
    c.fillStyle = '#268885'
    c.fillRect(0, 0, 192, 28)
    c.fillStyle = '#493738'
    for (let x = 15; x < 178; x += 6) c.fillRect(x, 96, x % 7 < 3 ? 2 : 5, 34)
    for (const [i, width] of [142, 106, 62].entries()) c.fillRect(16, 42 + i * 16, width, 7)
  })
  const label = new T.Mesh(new T.PlaneGeometry(.234, .174), new T.MeshLambertMaterial({ map }))
  label.position.set(-.184, .08, .291)
  label.rotation.z = -.08
  const lid = label.clone()
  lid.position.set(.164, .283, .038)
  lid.rotation.set(-Math.PI / 2, 0, -.18)
  box.add(label, lid)
  box.rotation.y = -.28
  return box
}

export function playthings(scene: T.Scene, paths: Paths) {
  const ball = basketball(), box = carton()
  const plane = new T.PlaneGeometry(1.49, 1.49).rotateX(-Math.PI / 2)
  const map = pattern(64, 64, (c) => {
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 31)
    gradient.addColorStop(0, '#29192c')
    gradient.addColorStop(.5, '#29192c68')
    gradient.addColorStop(1, '#29192c00')
    c.fillStyle = gradient
    c.fillRect(0, 0, 64, 64)
  })
  function add(kind: 'ball' | 'box', x: number, z: number) {
    const round = kind === 'ball'
    const root = new T.Group()
    const mesh = (round ? ball : box).clone()
    mesh.traverse((part) => part.layers.enable(castLayer))
    const shadow = new T.Mesh(plane, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
    const radius = round ? .333 : .365
    mesh.position.y = round ? radius : .28
    shadow.position.y = .023
    shadow.material.opacity = .62
    if (!paths.free(x, z)) [x, z] = paths.nearest([Math.round(x), Math.round(z)])
    root.name = 'carry-' + kind
    root.position.set(x, surfaceHeight(x, z), z)
    root.add(mesh, shadow)
    scene.add(root)
    return { root, mesh, shadow, round, radius, name: round ? '篮球' : '纸箱' }
  }
  const court = sports.basketball
  return [
    add('ball', .26, 73.66), add('box', 2.5, 74.41),
    add('box', parcel.x + 1.8, parcel.z + parcel.d / 2 + 3.6),
    ...Array.from({ length: court.cols }, (_, i) =>
      add('ball', court.x + court.w * (i + .5), court.z + court.h / 2)),
  ]
}
