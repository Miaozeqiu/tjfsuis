import * as T from 'three'
import type { FirstPerson } from '../firstPerson'
import { armSlot, belt, gearSlots } from '../strafe'
import { Parts } from '../kitGeometry'
import { balisong } from './balisong'
import { fixedGrips } from './matchArms'
import { fieldFinish } from './finish'
import type { FieldKit } from './rack'

// Fixed presentation transforms in centimetres. The optional side view
// is used only in the local file picker, never as an inspection clip.
function mountPose(rig: T.Group, camera: T.PerspectiveCamera, item: number, aspect: number, side: boolean) {
  const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.44, 1.19)
  const fit = 1 - narrow * 0.516
  if (item === 0) {
    rig.position.set(side ? 5 : 11.68 * fit, side ? 0.5 - narrow * 4 : -12.24, side ? -43 - narrow * 8 : -37.5)
    rig.rotation.set(
      side ? 0.22 + narrow * 0.63 : 0.147,
      side ? 1.38 - narrow * 0.25 : 0.267 * fit,
      side ? -0.19 : -0.121,
      'YXZ',
    )
  } else if (item === 1) {
    rig.position.set(side ? 5 : 9.21 * fit, side ? 0.62 - narrow : -8.77, side ? -31 - narrow * 7 : -34.72)
    rig.rotation.set(side ? 0.225 + 0.28 * narrow : 0.159, side ? 1.41 : 0.286 * fit, side ? -0.2 : -0.094, 'YXZ')
  } else {
    rig.position.set(
      side ? 0 : 12.17 * fit - narrow * 2.15,
      side ? -1 : -8.882 + narrow * 1.725,
      side ? -31.5 - narrow * 5.2 : -35.08 - narrow * 2.4,
    )
    rig.rotation.set(side ? 0.98 : 0.587, side ? 0.13 : -0.061 * fit, side ? 1.42 : 1.318 - narrow * 0.17, 'YXZ')
  }
  camera.aspect = aspect
  camera.fov = 55.73 + narrow * (side ? (item === 0 ? 31 : 22) : 10.24)
  camera.updateProjectionMatrix()
}

function sights(slide: T.Mesh, frame: T.Mesh, data: FieldKit) {
  const rear = new Parts(),
    front = new Parts()
  for (const side of [-1, 1]) {
    rear.barrel(0x292c30, 0.595 * side, 2.39, -3.586, 0.171, 0.101)
    rear.barrel(0x9beed4, 0.595 * side, 2.39, -3.641, 0.088, 0.039)
  }
  front.barrel(0x161819, 0, 2.357, 16.337, 0.122, 0.139)
  front.barrel(0xfbc76a, 0, 2.357, 16.267, 0.086, 0.025)
  slide.add(rear.mesh(fieldFinish(data, 'hood')))
  frame.add(front.mesh(fieldFinish(data, 'hood')))
}

export function competition(scene: T.Object3D, rig: T.Group, camera: T.PerspectiveCamera, data: FieldKit) {
  const parts = data.parts!
  const steel = fieldFinish(data, 'walnut'),
    gold = fieldFinish(data, 'eagle')
  const rifle = new T.Group(),
    pistol = new T.Group()
  const long = new T.Mesh(data.long, steel),
    short = new T.Mesh(data.short, gold)
  const mag = new T.Mesh(data.magazine, fieldFinish(data, 'blued'))
  const clip = new T.Mesh(parts.pistolMag, gold)
  const bolt = new T.Mesh(parts.bolt, steel),
    slide = new T.Mesh(parts.slide, gold)
  mag.name = 'rifle-magazine'
  clip.name = 'pistol-magazine'
  bolt.name = 'bolt'
  slide.name = 'slide'
  sights(slide, short, data)
  rifle.add(long, mag, bolt)
  pistol.add(short, clip, slide)
  const knife = balisong(data)
  const items = [rifle, pistol, knife.group]
  const actors = belt.map(id => data.personal.get(armSlot(id)))
  const slots = items.map((stock, i) => {
    const id = belt[i]!
    const slot = new T.Group()
    slot.name = id
    const custom = data.personal.get(id)
    stock.traverse(o => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true
    })
    if (custom) slot.add(custom.mount(stock, !!actors[i]))
    stock.visible = !custom
    stock.name = ''
    slot.add(stock)
    rig.add(slot)
    return slot
  })
  const defaults = new T.Group()
  const grips = actors.every(Boolean) ? undefined : fixedGrips(defaults, data)
  scene.add(defaults)
  for (const actor of actors) if (actor) rig.add(actor.root)
  return (w: FirstPerson, aspect: number) => {
    const index = gearSlots.indexOf(w.match.item)
    const character = actors[index]
    defaults.visible = !character
    for (let i = 0; i < slots.length; i++) {
      slots[i]!.visible = i === index
      const actor = actors[i]
      if (actor) actor.root.visible = i === index
    }
    const current = slots[index]!
    const local = data.personal.get(w.match.item)
    if (character?.rig.anchor !== '@integrated') local?.pose(w.match)
    if (character) {
      rig.position.set(0, 0, 0)
      rig.quaternion.identity()
      character.pose(w.match)
      character.frame(camera, aspect, current, !!local)
    } else {
      const side = !!w.preview?.side
      mountPose(rig, camera, index, aspect, side)
      grips!(rig, w.match.item, side)
    }
    return false
  }
}
